<?php

namespace WHMCS\Module\Addon\CloudonProjects;

use WHMCS\Database\Capsule;

require_once __DIR__ . '/Db.php';

/**
 * ΣΚΟΥΝΤΗΜΑΤΑ ΠΡΟΣ ΤΟΝ ΠΕΛΑΤΗ (08/12/2026).
 *
 * Μαζεύει ό,τι ο χειριστής ΟΦΕΙΛΕΙ να κάνει προς έναν πελάτη σήμερα ή έχει ξεχάσει:
 *   comm   follow-up επικοινωνίας πελάτη (Επικοινωνίες, χωρίς lead)
 *   lead   «επόμενη ενέργεια» lead που ήρθε
 *   offer  follow-up προσφοράς που ήρθε
 *   nofup  προσφορά που στάλθηκε, ο πελάτης δεν απάντησε και ΔΕΝ υπάρχει follow-up
 *   ltask  εργασία CRM (lead) που λήγει/έληξε
 *
 * Πώς ειδοποιεί — ΧΩΡΙΣ να ξαναγίνει ο χείμαρρος της 26/10 (μία συσκευή-ξύπνημα ανά εργασία):
 *   · ΕΝΑ push ανά άνθρωπο ανά «ώρα σκουντήματος» (προεπιλογή 09:00 και 15:00), με όλα μαζί
 *     μέσα και σύνδεσμο στη «Μέρα μου». Το απόγευμα ξαναχτυπά μόνο αν έμειναν ανοιχτά.
 *   · Εργάσιμες μόνο (Δευ–Παρ). Τίποτα αν δεν εκκρεμεί τίποτα.
 *   · Κλιμάκωση: όταν κάτι μείνει N ημέρες εκπρόθεσμο (ρύθμιση, 0 = όχι), ο επικεφαλής της
 *     ομάδας του χειριστή το μαθαίνει ΜΙΑ φορά (μόνο καμπανάκι, όχι συσκευή).
 */
class Nudge
{
    private static function setting($k)
    {
        return Capsule::table('tbladdonmodules')->where('module', 'cloudonprojects')->where('setting', $k)->value('value');
    }

    public static function enabled()
    {
        $v = self::setting('nudge_on');
        return $v === null || $v === 'on';
    }

    /** Ώρες σκουντήματος, π.χ. «9,15» → [9, 15]. */
    public static function hours()
    {
        $raw = (string) (self::setting('nudge_hours') ?? '');
        $h = array_values(array_unique(array_filter(array_map('intval', preg_split('/[^0-9]+/', $raw) ?: []),
            function ($x) { return $x >= 7 && $x <= 20; })));
        sort($h);
        return $h ?: [9, 15];
    }

    /** Μετά από πόσες ημέρες καθυστέρησης ενημερώνεται ο επικεφαλής (0 = ποτέ). */
    public static function escDays()
    {
        $v = self::setting('nudge_esc_days');
        return $v === null || $v === '' ? 3 : max(0, min(30, (int) $v));
    }

    private static function cli($id)
    {
        static $c = [];
        $id = (int) $id;
        if (!$id) { return ''; }
        if (!isset($c[$id])) {
            $r = Capsule::table('tblclients')->where('id', $id)->first(['companyname', 'firstname', 'lastname']);
            $c[$id] = $r ? html_entity_decode($r->companyname ?: trim($r->firstname . ' ' . $r->lastname), ENT_QUOTES, 'UTF-8') : '';
        }
        return $c[$id];
    }

    /**
     * Ό,τι εκκρεμεί προς πελάτες, ανά χειριστή: [adminId => [item, …]].
     * item = [k, id, who, what, due, days (>0 = εκπρόθεσμο τόσες ημέρες), url]
     */
    public static function items($onlyAdmin = 0)
    {
        $today = date('Y-m-d');
        $t0 = strtotime($today);
        $days = function ($d) use ($t0) { return (int) round(($t0 - strtotime(substr((string) $d, 0, 10))) / 86400); };
        $out = [];
        $add = function ($aid, array $it) use (&$out, $onlyAdmin) {
            $aid = (int) $aid;
            if ($aid <= 0 || ($onlyAdmin && $aid !== (int) $onlyAdmin)) { return; }
            $out[$aid][] = $it;
        };

        foreach (Db::pendingClientFollowups($today) as $i) {
            $add($i->admin_id, ['k' => 'comm', 'id' => (int) $i->id, 'who' => self::cli($i->clientid) ?: 'Πελάτης',
                'what' => (string) ($i->followup_note ?: $i->summary), 'due' => (string) $i->followup_date,
                'days' => $days($i->followup_date), 'url' => '/project/#/comms/' . (int) $i->id]);
        }
        foreach (Capsule::table('mod_cpm_leads')->whereNotIn('stage', ['won', 'lost'])->whereNotNull('next_action')
                     ->where('next_action', '<=', $today)->get() as $l) {
            $add($l->assignee ?: $l->created_by, ['k' => 'lead', 'id' => (int) $l->id, 'who' => (string) ($l->company ?: $l->contact),
                'what' => (string) ($l->next_note ?: 'επόμενη ενέργεια lead'), 'due' => (string) $l->next_action,
                'days' => $days($l->next_action), 'url' => '/project/#/crm/' . (int) $l->id]);
        }
        foreach (Capsule::table('mod_cpm_offers')->whereNotIn('stage', ['accepted', 'lost'])->get() as $o) {
            if (in_array((string) $o->reply, ['yes', 'no'], true)) { continue; }
            $who = self::cli($o->clientid) ?: (string) $o->title;
            $fd = (string) ($o->followup_date ?? '');
            if ($fd !== '' && strpos($fd, '0000') !== 0) {
                if ($fd <= $today) {
                    $add($o->assignee ?: $o->created_by, ['k' => 'offer', 'id' => (int) $o->id, 'who' => $who,
                        'what' => 'follow-up προσφοράς' . ($o->followup_note ? ': ' . $o->followup_note : ' «' . mb_substr((string) $o->title, 0, 50) . '»'),
                        'due' => $fd, 'days' => $days($fd), 'url' => '/project/#/offers/' . (int) $o->id]);
                }
            } elseif ($o->sent_at && !$o->reply && $days($o->sent_at) >= 3) {
                $add($o->assignee ?: $o->created_by, ['k' => 'nofup', 'id' => (int) $o->id, 'who' => $who,
                    'what' => 'στάλθηκε πριν ' . $days($o->sent_at) . ' ημ., καμία απάντηση και κανένα follow-up',
                    'due' => (string) $o->sent_at, 'days' => 0, 'url' => '/project/#/offers/' . (int) $o->id]);
            }
        }
        foreach (Capsule::table('mod_cpm_lead_tasks as t')->join('mod_cpm_leads as l', 'l.id', '=', 't.lead_id')
                     ->where('t.done', 0)->whereNotNull('t.due_date')->where('t.due_date', '<=', $today)
                     ->get(['t.id', 't.title', 't.due_date', 't.assignee', 't.created_by', 't.lead_id', 'l.company', 'l.contact']) as $t) {
            $add($t->assignee ?: $t->created_by, ['k' => 'ltask', 'id' => (int) $t->id, 'who' => (string) ($t->company ?: $t->contact),
                'what' => (string) $t->title, 'due' => (string) $t->due_date, 'days' => $days($t->due_date),
                'url' => '/project/#/crm/' . (int) $t->lead_id]);
        }
        /* Ενεργοί μόνο· πιο εκπρόθεσμα πρώτα. */
        $active = array_flip(array_map('intval', Capsule::table('tbladmins')->where('disabled', 0)->pluck('id')->all()));
        foreach ($out as $aid => &$list) {
            if (!isset($active[$aid])) { unset($out[$aid]); continue; }
            usort($list, function ($a, $b) { return $b['days'] <=> $a['days']; });
        }
        unset($list);
        return $out;
    }

    /** Μία φορά ανά (είδος, αναφορά, παραλήπτης, ημέρα) — UNIQUE index = η πραγματική εγγύηση. */
    private static function claim($kind, $ref, $adminId, $day, $dry)
    {
        $q = Capsule::table('mod_cpm_nudge_log')->where('kind', $kind)->where('ref_id', (int) $ref)
            ->where('admin_id', (int) $adminId)->where('day', $day);
        if ($q->exists()) { return false; }
        if ($dry) { return true; }
        try {
            Capsule::table('mod_cpm_nudge_log')->insert(['kind' => $kind, 'ref_id' => (int) $ref, 'admin_id' => (int) $adminId,
                'day' => $day, 'created_at' => date('Y-m-d H:i:s')]);
        } catch (\Throwable $e) {
            return false;
        }
        return true;
    }

    private static function leadersOf($adminId)
    {
        if (!Capsule::schema()->hasTable('mod_cpm_team_members')) { return []; }
        return array_values(array_filter(array_map('intval', Capsule::table('mod_cpm_team_members as m')
            ->join('mod_cpm_team_members as l', 'l.team_id', '=', 'm.team_id')
            ->where('m.admin_id', (int) $adminId)->where('l.is_leader', 1)->distinct()->pluck('l.admin_id')->all()),
            function ($l) use ($adminId) { return $l !== (int) $adminId; }));
    }

    public static function line(array $it)
    {
        $when = $it['k'] === 'nofup' ? '' : ($it['days'] > 0 ? ' (εκπρόθεσμο ' . $it['days'] . ' ημ.)' : ' (σήμερα)');
        return '- ' . mb_substr($it['who'], 0, 50) . ': ' . mb_substr($it['what'], 0, 90) . $when;
    }

    /** Από το pulse (κάθε 10΄, 08–20). Επιστρέφει πόσες ειδοποιήσεις έφυγαν (ή θα έφευγαν με $dry). */
    public static function run($dry = false, $force = false)
    {
        if (!self::enabled() || (!$force && (int) date('N') >= 6)) { return 0; }
        $h = (int) date('G');
        $slots = array_values(array_filter(self::hours(), function ($s) use ($h) { return $h >= $s; }));
        if (!$slots && !$force) { return 0; }
        $slot = $slots ? max($slots) : 0;
        $day = date('Y-m-d');
        $n = 0;
        $all = self::items();
        foreach ($all as $aid => $list) {
            if (!$list || !self::claim('sum', $slot, $aid, $day, $dry)) { continue; }
            $over = count(array_filter($list, function ($x) { return $x['days'] > 0; }));
            $title = 'Πελάτες: ' . count($list) . (count($list) === 1 ? ' ενέργεια σε περιμένει' : ' ενέργειες σε περιμένουν')
                . ($over ? ' (' . $over . ' εκπρόθεσμ' . ($over === 1 ? 'η' : 'ες') . ')' : '');
            $body = implode("\n", array_map([self::class, 'line'], array_slice($list, 0, 6)))
                . (count($list) > 6 ? "\n… και " . (count($list) - 6) . ' ακόμη' : '');
            if ($dry) { echo "[$aid] $title\n$body\n\n"; }
            else { Db::pushNotification($aid, 'followup', $title, '/project/#/myday', $body, true); }
            $n++;
        }
        /* Κλιμάκωση στον επικεφαλής: όταν περάσει το όριο (και μέσα σε μία εβδομάδα — όχι ολόκληρο
           το ιστορικό την πρώτη μέρα). Μία φορά ανά στοιχείο, μόνο καμπανάκι. */
        $esc = self::escDays();
        if ($esc > 0) {
            foreach ($all as $aid => $list) {
                foreach ($list as $it) {
                    if ($it['k'] === 'nofup' || $it['days'] < $esc || $it['days'] > $esc + 7) { continue; }
                    foreach (self::leadersOf($aid) as $ld) {
                        if (!self::claim('esc-' . $it['k'], $it['id'], $ld, '2000-01-01', $dry)) { continue; }
                        $t = 'Εκκρεμεί ενέργεια προς πελάτη: ' . mb_substr($it['who'], 0, 50) . ' — '
                            . Db::adminName($aid) . ', ' . $it['days'] . ' ημ. καθυστέρηση';
                        if ($dry) { echo "[esc→$ld] $t\n"; }
                        else { Db::pushNotification($ld, 'followup', $t, $it['url'], mb_substr($it['what'], 0, 300), false); }
                        $n++;
                    }
                }
            }
        }
        return $n;
    }
}

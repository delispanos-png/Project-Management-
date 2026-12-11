<?php
/**
 * ΟΡΙΣΜΟΙ — μία πηγή για κάθε έννοια που μετριέται σε πολλές οθόνες (12/12/2026).
 *
 * Αιτία: κάθε κύκλωμα μετρούσε «το ίδιο πράγμα» με δικό του κανόνα (π.χ. «Χωρίς ανάθεση» 19 / 13 / 48,
 * «tickets μου» 34 ενώ κρατούσε 4) — και ο χρήστης έπαψε να εμπιστεύεται τα νούμερα.
 * ΚΑΝΟΝΑΣ: νέα οθόνη που μετρά tickets / εργασίες / χρόνο / κλήσεις ανά άνθρωπο ΠΑΙΡΝΕΙ τον ορισμό από εδώ.
 * Φύλακας: projectmanagement/dev-check-defs.py.
 */

namespace WHMCS\Module\Addon\CloudonProjects;

use WHMCS\Database\Capsule;

class Defs
{
    /** Ticket «ανοιχτό» = όχι Closed / Cancelled / Resolved («Ολοκληρωμένα»: περιμένουμε 5 ημέρες τον πελάτη). */
    const TK_NOT_OPEN = ['Closed', 'Cancelled', 'Resolved'];

    /** Φάσεις ανοιχτής εργασίας. Ακυρωμένο / Ολοκληρώθηκε = κλειστή. */
    const OPEN_PHASES = ['wait', 'work', 'after'];

    /** SQL: ανοιχτό ticket (alias του tbltickets). */
    public static function tkOpenSql($t = 'tbltickets')
    {
        return "($t.status NOT IN ('Closed', 'Cancelled', 'Resolved') AND COALESCE($t.merged_ticket_id, 0) = 0)";
    }

    /** SQL: κάτοχος εργασίας (κανόνας της μπάλας): μπάλα, αλλιώς ανάθεση. */
    public static function holderSql($k = 'k')
    {
        return "COALESCE(NULLIF($k.action_user, 0), $k.assignee, 0)";   // ball-rule: ok
    }

    /**
     * Ποιος ΚΡΑΤΑ κάθε ανοιχτό ticket: η πιο πρόσφατη ανοιχτή εργασία του, μπάλα αλλιώς ανάθεση.
     * ΠΟΤΕ το tbltickets.flag — αυτό = ποιος απαντά στον πελάτη (μόνο υπεύθυνοι tickets), άλλος ρόλος.
     * @return array ticketid => admin id (0 = κανείς)
     */
    public static function tkHolders()
    {
        static $map = null;
        if ($map !== null) { return $map; }
        $map = [];
        $rows = Capsule::table('mod_cpm_tasks as k')->join('mod_cpm_statuses as s', 's.id', '=', 'k.status_id')
            ->join('tbltickets as t', 't.id', '=', 'k.ticketid')
            ->whereIn('s.phase', self::OPEN_PHASES)->whereRaw(self::tkOpenSql('t'))
            ->orderBy('k.id')->get(['k.ticketid', 'k.action_user', 'k.assignee']);
        foreach ($rows as $r) {
            $map[(int) $r->ticketid] = (int) ($r->action_user ?: $r->assignee);   // ball-rule: ok
        }
        return $map;
    }

    /** Ανοιχτά tickets που κρατά ο $adminId. */
    public static function tkMine($adminId)
    {
        $o = [];
        foreach (self::tkHolders() as $tid => $h) { if ($h === (int) $adminId) { $o[] = $tid; } }
        return $o;
    }

    /** SQL: το ticket το κρατά κάποιος (για «Χωρίς ανάθεση» = NOT αυτό). */
    public static function tkHeldSql($t = 'tbltickets')
    {
        return "EXISTS (SELECT 1 FROM mod_cpm_tasks hk JOIN mod_cpm_statuses hs ON hs.id = hk.status_id
            WHERE hk.ticketid = $t.id AND hs.phase IN ('wait', 'work', 'after')
            AND (COALESCE(hk.action_user, 0) > 0 OR COALESCE(hk.assignee, 0) > 0))";   // ball-rule: ok
    }

    /** SQL: το ticket περιμένει ΕΜΑΣ (όχι τον πελάτη). Ο ορισμός ζει στο Db::tkOursSql. */
    public static function tkOursSql($t = 'tbltickets')
    {
        return Db::tkOursSql($t);
    }

    /** Χαμένη κλήση = ΕΙΣΕΡΧΟΜΕΝΗ που δεν απαντήθηκε (όχι εξερχόμενη που δεν σήκωσαν). */
    public static function missedCallSql($c = '')
    {
        $p = $c !== '' ? $c . '.' : '';
        return "({$p}direction = 'in' AND {$p}answered = 0)";
    }
}

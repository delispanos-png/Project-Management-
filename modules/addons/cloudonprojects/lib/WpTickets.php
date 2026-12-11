<?php
/**
 * Tickets του WordPress (Awesome Support, cloudon.gr) ↔ WHMCS ↔ CloudOn Projects — 10/12/2026.
 *
 * ΑΠΟΦΑΣΕΙΣ ΤΟΥ ΧΡΗΣΤΗ (10/12/2026):
 *  - Κάθε νέο ticket του WordPress ανοίγει ticket στο WHMCS: Open, ΧΩΡΙΣ ανάθεση (τον χειριστή τον βάζει
 *    ο project manager), προτεραιότητα Medium (στο WP σχεδόν όλα είναι «Urgent»).
 *  - Ο πελάτης παίρνει email ΜΟΝΟ από το WordPress — το WHMCS δεν στέλνει τίποτα για αυτά (EmailPreSend).
 *  - Άγνωστος πελάτης (email όχι στο WHMCS) → ticket «επισκέπτη», τον δένει ο project manager. Ποτέ αυτόματος πελάτης.
 *  - Ο αριθμός του WP μπαίνει στο πεδίο «Ticket — παλιά πλατφόρμα» της εργασίας (mod_cpm_tasks.ticket_ref).
 *    Αν οι συνάδελφοι είχαν ήδη ανοίξει εργασία με αυτόν τον αριθμό, δένουμε ΕΚΕΙΝΗ (όχι διπλή).
 *
 * ΡΟΗ (κάθε 2΄, crons/wp_tickets.php):
 *  WP → WHMCS: νέα tickets · απαντήσεις πελάτη (Customer-Reply) · απαντήσεις συναδέλφων γραμμένες στο WP · κλεισίματα.
 *  WHMCS → WP: κάθε απάντηση διαχειριστή (PM, admin WHMCS, υπενθυμίσεις) → απάντηση «CloudOn Support Team» · κλείσιμο.
 *  Βρόχος δεν γίνεται: κάθε απάντηση που πέρασε από τη μία πλευρά γράφεται στο mod_cpm_wp_replies και δεν ξαναγυρίζει.
 *
 * @package WHMCS\Module\Addon\CloudonProjects
 */

namespace WHMCS\Module\Addon\CloudonProjects;

use WHMCS\Database\Capsule;

class WpTickets
{
    const URL = 'https://cloudon.gr/wp-json/cloudon/v1/';
    const ADMIN_URL = 'https://cloudon.gr/wp-admin/post.php?action=edit&post=';
    /** Τμήμα WP → τμήμα WHMCS. */
    const DEPTS = ['Technical Support' => 2, 'Accounting' => 3, 'Sales' => 1];
    const PRODUCT_FIELD = 152;          // custom field «Προϊόν» του Support Department
    const PRODUCT_FIELD_DEPT = 2;

    /** Τρέχει εισαγωγή από το WP: το EmailPreSend κόβει κάθε email όσο είναι true. */
    public static $importing = false;
    /** Δέσιμο με υπάρχουσα εργασία — το διαβάζει το hook TicketOpen. */
    public static $linkTask = null;

    public static function install()
    {
        $s = Capsule::schema();
        if (!$s->hasTable('mod_cpm_wp_tickets')) {
            $s->create('mod_cpm_wp_tickets', function ($t) {
                $t->unsignedInteger('wp_id')->primary();
                $t->unsignedInteger('ticket_id')->unique();
                $t->unsignedInteger('task_id')->nullable();
                $t->string('email', 190)->nullable();
                $t->boolean('closed_wp')->default(0);
                $t->dateTime('created_at');
            });
        }
        if (!$s->hasTable('mod_cpm_wp_replies')) {
            $s->create('mod_cpm_wp_replies', function ($t) {
                $t->increments('id');
                $t->unsignedInteger('wp_id')->nullable()->unique();         // ID απάντησης στο WP
                $t->unsignedInteger('reply_id')->nullable()->unique();      // tblticketreplies.id
                $t->unsignedInteger('ticket_id')->index();
                $t->string('dir', 4);                                       // in = WP→WHMCS, out = WHMCS→WP
                $t->dateTime('created_at');
            });
        }
        if (!$s->hasTable('mod_cpm_wp_ratings')) {                    // 👍/👎 από το email ολοκλήρωσης (10/12/2026)
            $s->create('mod_cpm_wp_ratings', function ($t) {
                $t->unsignedInteger('wp_id')->primary();
                $t->unsignedInteger('ticket_id')->nullable()->index();
                $t->unsignedInteger('task_id')->nullable()->index();
                $t->unsignedInteger('admin_id')->nullable()->index();   // ποιος είχε την εργασία όταν βαθμολογήθηκε
                $t->unsignedInteger('product_id')->nullable()->index();
                $t->string('value', 4);                                  // up | down
                $t->text('comment')->nullable();
                $t->dateTime('rated_at');                                // GMT, από το WP
                $t->dateTime('created_at');
                $t->dateTime('updated_at');
            });
        }
        if (!$s->hasColumn('mod_cpm_wp_tickets', 'cust_state')) {
            $s->table('mod_cpm_wp_tickets', function ($t) { $t->string('cust_state', 12)->nullable(); });   // τι βλέπει ο πελάτης στο WP
        }
    }

    /* ───────────────────────── ρυθμίσεις / κλήσεις ───────────────────────── */

    public static function cfg($k, $def = '')
    {
        $v = Capsule::table('tbladdonmodules')->where('module', 'cloudonprojects')->where('setting', $k)->value('value');
        return $v === null ? $def : (string) $v;
    }

    public static function setCfg($k, $v)
    {
        Capsule::table('tbladdonmodules')->updateOrInsert(['module' => 'cloudonprojects', 'setting' => $k], ['value' => (string) $v]);
    }

    public static function call($path, array $body = [], $timeout = 40)
    {
        $secret = self::cfg('wp_bridge_secret');
        if (strlen($secret) < 32) { throw new \RuntimeException('Λείπει το κλειδί της γέφυρας WP'); }
        $json = json_encode($body, JSON_UNESCAPED_UNICODE);
        $ts = time();
        $ch = curl_init(self::URL . $path);
        curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $json, CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => $timeout, CURLOPT_HTTPHEADER => ['Content-Type: application/json',
                'X-Cloudon-Ts: ' . $ts, 'X-Cloudon-Sig: ' . hash_hmac('sha256', $ts . '.' . $json, $secret)]]);
        $raw = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);
        $j = is_string($raw) ? json_decode($raw, true) : null;
        if ($code !== 200 || !is_array($j) || empty($j['ok'])) {
            throw new \RuntimeException('WP ' . $path . ' HTTP ' . $code . ($err ? ' ' . $err : '') . ' ' . mb_substr((string) $raw, 0, 160));
        }
        return $j;
    }

    public static function isMapped($ticketId)
    {
        return Capsule::table('mod_cpm_wp_tickets')->where('ticket_id', (int) $ticketId)->exists();
    }

    /* ───────────────────────── βοηθητικά ───────────────────────── */

    /** HTML του Awesome Support → απλό κείμενο για το WHMCS. */
    public static function text($html)
    {
        $h = (string) $html;
        $h = preg_replace('~<\s*br\s*/?>~i', "\n", $h);
        $h = preg_replace('~<\s*li[^>]*>~i', "\n- ", $h);
        $h = preg_replace('~</\s*(p|div|li|h[1-6]|tr|ul|ol|table|blockquote)\s*>~i', "\n", $h);
        $h = preg_replace('~<a\s[^>]*href=["\']([^"\']+)["\'][^>]*>(.*?)</a>~is', '$2 ($1)', $h);
        $t = html_entity_decode(strip_tags($h), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $t = preg_replace("/[ \t]+\n/", "\n", str_replace("\r", '', $t));
        return trim(preg_replace("/\n{3,}/", "\n\n", $t));
    }

    /** Κείμενο του WHMCS → HTML για το WordPress. */
    public static function html($text)
    {
        return nl2br(htmlspecialchars(trim((string) $text), ENT_QUOTES, 'UTF-8'));
    }

    /** Ποιος είναι στο WHMCS ο πελάτης με αυτό το email: [clientid, contactid] ή [0,0]. */
    public static function client($email)
    {
        $e = mb_strtolower(trim((string) $email));
        if ($e === '') { return [0, 0]; }
        $c = Capsule::table('tblclients')->whereRaw('LOWER(email)=?', [$e])->orderBy('id')->value('id');
        if ($c) { return [(int) $c, 0]; }
        $u = Capsule::table('tblusers')->whereRaw('LOWER(email)=?', [$e])->value('id');
        if ($u) {
            $c = Capsule::table('tblusers_clients')->where('auth_user_id', (int) $u)->orderBy('owner', 'desc')->value('client_id');
            if ($c) { return [(int) $c, 0]; }
        }
        $ct = Capsule::table('tblcontacts')->whereRaw('LOWER(email)=?', [$e])->orderBy('id')->first(['id', 'userid']);
        return $ct ? [(int) $ct->userid, (int) $ct->id] : [0, 0];
    }

    /**
     * Συνημμένα WP → WHMCS. ΜΟΝΟ τύποι που δέχεται το WHMCS (TicketAllowedFileTypes): αλλιώς το AddTicket
     * αποτυγχάνει και η γέφυρα σκαλώνει κάθε κύκλο στο ίδιο ticket. Ό,τι μένει έξω (τύπος ή >15MB)
     * γράφεται ως σημείωση στο μήνυμα — το αρχείο υπάρχει στο WordPress.
     */
    private static function files(array $files, &$notes = '')
    {
        static $ok = null;
        if ($ok === null) {
            $ok = array_filter(array_map(function ($x) { return strtolower(ltrim(trim($x), '.')); },
                explode(',', (string) Capsule::table('tblconfiguration')->where('setting', 'TicketAllowedFileTypes')->value('value'))));
        }
        $out = []; $left = [];
        foreach ($files as $f) {
            $name = (string) ($f['name'] ?? 'file');
            $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
            if (!empty($f['b64']) && in_array($ext, $ok, true)) { $out[] = ['name' => $name, 'data' => (string) $f['b64']]; }
            else { $left[] = $name; }
        }
        $notes = $left ? "\n\n[Συνημμένα μόνο στο WordPress: " . implode(', ', $left) . ']' : '';
        return $out;
    }

    private static function supportAdmin()
    {
        return self::cfg('ticket_alias_admin', 'support') ?: 'support';
    }

    /** Συνημμένο ticket: S3 του WHMCS (ticket_attachments), αλλιώς ο τοπικός attachmentsnew (εκεί γράφει το PM). */
    private static function attachment($fn, $attDir)
    {
        try {
            $fs = \Storage::ticketAttachments();
            if ($fs->has($fn)) { return (string) $fs->read($fn); }
        } catch (\Throwable $e) {
        }
        $path = $attDir . '/' . basename($fn);
        return is_file($path) ? (string) file_get_contents($path) : null;
    }

    private static function lastReplyId($ticketId)
    {
        return (int) Capsule::table('tblticketreplies')->where('tid', (int) $ticketId)->max('id');
    }

    /* ───────────────────────── WP → WHMCS ───────────────────────── */

    /** Ένα νέο ticket του WP → ticket WHMCS (+ εργασία μέσω του hook TicketOpen). Επιστρέφει ticket id. */
    public static function import(array $w)
    {
        $wpId = (int) $w['id'];
        $ex = Capsule::table('mod_cpm_wp_tickets')->where('wp_id', $wpId)->value('ticket_id');
        if ($ex) { return (int) $ex; }
        $a = $w['author'] ?? [];
        [$cid, $ctid] = self::client($a['email'] ?? '');
        $dept = self::DEPTS[$w['department'] ?? ''] ?? 2;
        $msg = self::text($w['html'] ?? '');
        if ($msg === '') { $msg = '(χωρίς κείμενο)'; }
        $name = trim(($a['first'] ?? '') . ' ' . ($a['last'] ?? '')) ?: ($a['name'] ?? '') ?: ($a['email'] ?? 'Πελάτης WordPress');
        $p = ['deptid' => $dept, 'subject' => mb_substr((string) $w['title'], 0, 250) ?: ('Ticket WordPress #' . $wpId),
            'message' => $msg, 'priority' => 'Medium', 'markdown' => false, 'noemail' => true, 'admin' => false];
        if ($cid) { $p['clientid'] = $cid; if ($ctid) { $p['contactid'] = $ctid; } }
        else { $p['name'] = $name; $p['email'] = (string) ($a['email'] ?? ''); }
        if ($dept === self::PRODUCT_FIELD_DEPT && !empty($w['product'])) {
            $p['customfields'] = base64_encode(serialize([self::PRODUCT_FIELD => (string) $w['product']]));
        }
        $att = self::files($w['files'] ?? [], $attNote);
        if ($att) { $p['attachments'] = base64_encode(json_encode($att)); }
        if ($attNote) { $p['message'] .= $attNote; }

        /* Εργασία που άνοιξαν ήδη οι συνάδελφοι με αυτόν τον αριθμό → δένεται αυτή (όχι διπλή). */
        $task = self::findTask($wpId)['live'];
        self::$linkTask = ['wp' => $wpId, 'task' => $task];
        self::$importing = true;
        try {
            $r = localAPI('OpenTicket', $p);
        } finally {
            self::$importing = false;
        }
        $link = self::$linkTask;
        self::$linkTask = null;
        if (($r['result'] ?? '') !== 'success' || empty($r['id'])) {
            throw new \RuntimeException('OpenTicket WP #' . $wpId . ': ' . ($r['message'] ?? 'άγνωστο σφάλμα'));
        }
        $tid = (int) $r['id'];
        Capsule::table('tbltickets')->where('id', $tid)->update(['flag' => 0]);     // κανείς — τον βάζει ο project manager
        $taskId = (int) Capsule::table('mod_cpm_tasks')->where('ticketid', $tid)->orderBy('id')->value('id');
        /* Προϊόν που δήλωσε ο πελάτης (υποχρεωτικό στη φόρμα από 10/12/2026) → προϊόν της εργασίας, αν δεν έχει ήδη. */
        $pid = (int) ($w['product_pid'] ?? 0);
        if ($taskId && $pid && Capsule::table('mod_cpm_products')->where('id', $pid)->exists()) {
            Capsule::table('mod_cpm_tasks')->where('id', $taskId)->whereNull('product_id')->update(['product_id' => $pid]);
        }
        if ($taskId) {      // το πεδίο γράφεται μόνο αν είναι κενό — ό,τι έγραψαν οι συνάδελφοι μένει
            Capsule::table('mod_cpm_tasks')->where('id', $taskId)->where(function ($q) { $q->whereNull('ticket_ref')->orWhere('ticket_ref', ''); })
                ->update(['ticket_ref' => (string) $wpId]);
        }
        Capsule::table('mod_cpm_wp_tickets')->insert(['wp_id' => $wpId, 'ticket_id' => $tid, 'task_id' => $taskId ?: null,
            'email' => mb_substr((string) ($a['email'] ?? ''), 0, 190), 'closed_wp' => 0, 'created_at' => date('Y-m-d H:i:s')]);
        if ($taskId && class_exists(__NAMESPACE__ . '\\Db')) {
            Db::logActivity($taskId, null, 'auto', 'Ticket WordPress #' . $wpId . ' → WHMCS #' . ($r['tid'] ?? $tid)
                . (!empty($link['task']) ? ' (δέθηκε στην υπάρχουσα εργασία)' : ''));
        }
        return $tid;
    }

    /** Αριθμοί WP μέσα στο πεδίο «Ticket — παλιά πλατφόρμα» (π.χ. «90777», «86630_86749», «8945189941» = δύο κολλητοί). */
    public static function refNumbers($ref)
    {
        $out = [];
        preg_match_all('/\d+/', (string) $ref, $m);
        foreach ($m[0] as $d) {
            foreach ((strlen($d) > 5 && strlen($d) % 5 === 0) ? str_split($d, 5) : [$d] as $x) { $out[] = (int) $x; }
        }
        return $out;
    }

    /** Εργασία με αυτόν τον αριθμό WP στο πεδίο: live = ανοιχτή χωρίς ticket WHMCS· done = μόνο κλεισμένες/ακυρωμένες. */
    public static function findTask($wpId)
    {
        $wpId = (int) $wpId;
        $closed = Db::statusIds(['done', 'cancel']);
        $live = 0; $done = [];
        foreach (Capsule::table('mod_cpm_tasks')->where('ticket_ref', 'like', '%' . $wpId . '%')->orderBy('id')
                ->get(['id', 'ticketid', 'status_id']) as $t) {
            if (!in_array($wpId, self::refNumbers(Capsule::table('mod_cpm_tasks')->where('id', $t->id)->value('ticket_ref')), true)) { continue; }
            if (in_array((int) $t->status_id, $closed, true)) { $done[] = (int) $t->id; continue; }
            if (!$live && !$t->ticketid) { $live = (int) $t->id; }
        }
        return ['live' => $live, 'done' => $done];
    }

    /** Ημερομηνία GMT του WP → τοπική ώρα του WHMCS. */
    private static function localDate($gmt)
    {
        $ts = strtotime((string) $gmt . ' UTC');
        return $ts ? date('Y-m-d H:i:s', $ts) : null;
    }

    /**
     * Μαζική εισαγωγή όσων tickets ήταν ΑΝΟΙΧΤΑ στο WP πριν τη γέφυρα (10/12/2026, απόφαση χρήστη):
     * με όλο το ιστορικό και τις αρχικές ημερομηνίες· δένεται η ανοιχτή εργασία που έχει τον αριθμό στο πεδίο.
     * Αν η μόνη εργασία είναι Ολοκληρωμένη/Ακυρωμένη, ΔΕΝ εισάγεται — αναφέρεται για απόφαση.
     */
    public static function backfill($go = false, $only = 0)
    {
        self::install();
        $rep = ['linked' => [], 'new' => [], 'done_only' => [], 'mapped' => 0, 'errors' => []];
        $ids = $only ? [(int) $only] : self::call('open')['ids'];
        foreach ($ids as $wpId) {
            if (Capsule::table('mod_cpm_wp_tickets')->where('wp_id', $wpId)->exists()) { $rep['mapped']++; continue; }
            $f = self::findTask($wpId);
            if (!$f['live'] && $f['done']) { $rep['done_only'][$wpId] = $f['done']; continue; }
            $rep[$f['live'] ? 'linked' : 'new'][$wpId] = $f['live'];
            if (!$go) { continue; }
            try {
                $j = self::call('ticket', ['id' => $wpId, 'replies' => true], 120);
                $tid = self::import($j['ticket']);
                $d = $j['ticket']['date_gmt'] ?? '';
                if ($d && ($loc = self::localDate($d))) {
                    Capsule::table('tbltickets')->where('id', $tid)->update(['date' => $loc, 'lastreply' => $loc]);
                }
                foreach ($j['replies'] as $r) {
                    $rid = self::importReply($r);
                    if ($rid && ($loc = self::localDate($r['date_gmt'] ?? ''))) {
                        Capsule::table('tblticketreplies')->where('id', $rid)->update(['date' => $loc]);
                        Capsule::table('tbltickets')->where('id', $tid)->update(['lastreply' => $loc]);
                    }
                }
                Capsule::table('tbltickets')->where('id', $tid)->update(['flag' => 0]);
            } catch (\Throwable $e) {
                $rep['errors'][] = 'WP #' . $wpId . ': ' . $e->getMessage();
            }
        }
        return $rep;
    }

    /** Απάντηση γραμμένη στο WP (πελάτη ή συναδέλφου) → WHMCS. */
    public static function importReply(array $r)
    {
        $wpRid = (int) $r['id'];
        if (Capsule::table('mod_cpm_wp_replies')->where('wp_id', $wpRid)->exists()) { return 0; }
        $tid = (int) Capsule::table('mod_cpm_wp_tickets')->where('wp_id', (int) $r['ticket'])->value('ticket_id');
        if (!$tid) { return 0; }                     // ticket που δεν πέρασε (παλιό) — αγνοείται
        $msg = self::text($r['html'] ?? '');
        $att = self::files($r['files'] ?? [], $attNote);
        $msg .= $attNote;
        if ($msg === '' && !$att) { $msg = '(κενή απάντηση)'; }
        $p = ['ticketid' => $tid, 'message' => $msg !== '' ? $msg : '(συνημμένο)', 'markdown' => false, 'noemail' => true];
        if ($att) { $p['attachments'] = base64_encode(json_encode($att)); }
        if (!empty($r['customer']) || empty($r['author']['agent'])) {
            $t = Capsule::table('tbltickets')->where('id', $tid)->first(['userid', 'contactid', 'name', 'email']);
            if ($t && (int) $t->userid) { $p['clientid'] = (int) $t->userid; if ((int) $t->contactid) { $p['contactid'] = (int) $t->contactid; } }
            else { $p['name'] = $t->name ?? ''; $p['email'] = $t->email ?? ''; }
        } else {
            $p['adminusername'] = self::supportAdmin();
        }
        self::$importing = true;
        try {
            $res = localAPI('AddTicketReply', $p);
        } finally {
            self::$importing = false;
        }
        if (($res['result'] ?? '') !== 'success') {
            throw new \RuntimeException('AddTicketReply WP απάντηση #' . $wpRid . ': ' . ($res['message'] ?? ''));
        }
        $rid = self::lastReplyId($tid);
        Capsule::table('mod_cpm_wp_replies')->insert(['wp_id' => $wpRid, 'reply_id' => $rid ?: null, 'ticket_id' => $tid,
            'dir' => 'in', 'created_at' => date('Y-m-d H:i:s')]);
        return $rid;
    }

    /* ───────────────────────── WHMCS → WP ───────────────────────── */

    /** Απαντήσεις διαχειριστών σε δεμένα tickets που δεν έχουν πάει ακόμη στο WP. */
    public static function pushReplies(&$res)
    {
        $since = (int) self::cfg('wp_push_after_reply', '0');
        $map = Capsule::table('mod_cpm_wp_tickets')->pluck('wp_id', 'ticket_id')->all();
        if (!$map) { return; }
        $rows = Capsule::table('tblticketreplies')->whereIn('tid', array_keys($map))->where('id', '>', $since)
            ->where('admin', '<>', '')->orderBy('id')->limit(30)->get(['id', 'tid', 'message', 'attachment']);
        $attDir = dirname(__DIR__, 4) . '/attachmentsnew';
        foreach ($rows as $row) {
            if (Capsule::table('mod_cpm_wp_replies')->where('reply_id', (int) $row->id)->exists()) {
                self::setCfg('wp_push_after_reply', $row->id);
                continue;                                    // ήρθε ΑΠΟ το WP — δεν ξαναγυρίζει
            }
            $files = [];
            foreach (array_filter(explode('|', (string) $row->attachment)) as $fn) {
                $data = self::attachment($fn, $attDir);
                if ($data !== null && strlen($data) <= 15728640) {
                    $files[] = ['name' => preg_replace('/^[^_]+_/', '', $fn), 'b64' => base64_encode($data)];
                }
            }
            $j = self::call('reply', ['ticket' => (int) $map[$row->tid], 'html' => self::html($row->message), 'files' => $files]);
            Capsule::table('mod_cpm_wp_replies')->insert(['wp_id' => (int) $j['reply'], 'reply_id' => (int) $row->id,
                'ticket_id' => (int) $row->tid, 'dir' => 'out', 'created_at' => date('Y-m-d H:i:s')]);
            self::setCfg('wp_push_after_reply', $row->id);
            $res['out']++;
        }
    }

    /**
     * Το WHMCS είναι ο MASTER της κατάστασης για τα δεμένα tickets (απόφαση χρήστη 10/12/2026):
     * Closed στο WHMCS → κλείνει στο WP· ξανάνοιξε στο WHMCS → ξανανοίγει στο WP.
     * Τρέχει αμέσως από το hook αλλαγής κατάστασης και, για ασφάλεια, σε κάθε κύκλο (pushCloses).
     * Επιστρέφει 'close' / 'reopen' / ''.
     */
    public static function pushState($ticketId, $timeout = 15)
    {
        $m = Capsule::table('mod_cpm_wp_tickets')->where('ticket_id', (int) $ticketId)->first();
        if (!$m) { return ''; }
        $st = (string) Capsule::table('tbltickets')->where('id', (int) $ticketId)->value('status');
        if ($st === 'Closed' && !$m->closed_wp) {
            self::call('close', ['ticket' => (int) $m->wp_id], $timeout);
            Capsule::table('mod_cpm_wp_tickets')->where('wp_id', $m->wp_id)->update(['closed_wp' => 1]);
            return 'close';
        }
        if ($st !== 'Closed' && $st !== '' && $m->closed_wp) {
            self::call('reopen', ['ticket' => (int) $m->wp_id], $timeout);
            Capsule::table('mod_cpm_wp_tickets')->where('wp_id', $m->wp_id)->update(['closed_wp' => 0]);
            return 'reopen';
        }
        return '';
    }

    /** Ό,τι δεν πρόλαβε να φύγει από το hook (WP εκτός, timeout) → σε κάθε κύκλο. */
    public static function pushCloses(&$res)
    {
        $ids = Capsule::table('mod_cpm_wp_tickets as w')->join('tbltickets as t', 't.id', '=', 'w.ticket_id')
            ->where(function ($q) {
                $q->where(function ($a) { $a->where('w.closed_wp', 0)->where('t.status', 'Closed'); })
                  ->orWhere(function ($b) { $b->where('w.closed_wp', 1)->where('t.status', '<>', 'Closed'); });
            })->limit(30)->pluck('w.ticket_id');
        foreach ($ids as $tid) {
            $a = self::pushState($tid, 40);
            if ($a === 'close') { $res['closed_out']++; }
        }
    }

    /**
     * ΕΦΑΠΑΞ εξίσωση (10/12/2026, για τα tickets που υπήρχαν ήδη): κλειστό στο WP + ανοιχτό στο WHMCS → κλείνει στο WHMCS·
     * κλειστό στο WHMCS + ανοιχτό στο WP → κλείνει στο WP. ΔΕΝ τρέχει στον κύκλο — από εδώ και πέρα master είναι το WHMCS.
     */
    public static function reconcileOnce($go = false)
    {
        $rep = ['whmcs_closed' => [], 'wp_closed' => [], 'errors' => []];
        $rows = Capsule::table('mod_cpm_wp_tickets as w')->join('tbltickets as t', 't.id', '=', 'w.ticket_id')
            ->get(['w.wp_id', 'w.ticket_id', 't.tid', 't.status']);
        $byWp = [];
        foreach ($rows as $r) { $byWp[(int) $r->wp_id] = $r; }
        foreach (array_chunk(array_keys($byWp), 400) as $chunk) {
            foreach ((array) self::call('states', ['ids' => $chunk])['states'] as $wpId => $wst) {
                $r = $byWp[(int) $wpId];
                try {
                    if ($wst === 'closed' && $r->status !== 'Closed') {
                        $rep['whmcs_closed'][$wpId] = $r->tid;
                        if ($go) {
                            self::$importing = true;
                            try { localAPI('UpdateTicket', ['ticketid' => (int) $r->ticket_id, 'status' => 'Closed']); }
                            finally { self::$importing = false; }
                            Capsule::table('mod_cpm_wp_tickets')->where('wp_id', (int) $wpId)->update(['closed_wp' => 1]);
                        }
                    } elseif ($wst === 'open' && $r->status === 'Closed') {
                        $rep['wp_closed'][$wpId] = $r->tid;
                        if ($go) {
                            self::call('close', ['ticket' => (int) $wpId]);
                            Capsule::table('mod_cpm_wp_tickets')->where('wp_id', (int) $wpId)->update(['closed_wp' => 1]);
                        }
                    }
                } catch (\Throwable $e) {
                    $rep['errors'][] = 'WP #' . $wpId . ': ' . $e->getMessage();
                }
            }
        }
        return $rep;
    }

    /** Κύρια λίστα προϊόντων του PM (κορυφαία, ενεργά) → φόρμα του WordPress. Ανά ώρα από τον κύκλο ή αμέσως (force). */
    /**
     * Η κατάσταση ΟΠΩΣ ΤΗ ΒΛΕΠΕΙ Ο ΠΕΛΑΤΗΣ στο WordPress (10/12/2026) — τέσσερις λέξεις αντί για 15 εσωτερικές:
     *   received = Ελήφθη (νέο, κανείς δεν το ανέλαβε/απάντησε) · progress = Σε εξέλιξη
     *   waiting  = Περιμένουμε εσάς (Answered — τρέχει ο κανόνας 5 ημερών) · done = Ολοκληρώθηκε
     * Πηγή = WHMCS (master)· στέλνονται μόνο όσα άλλαξαν (cust_state).
     */
    public static function custState($t, $hasAdminReply)
    {
        $st = (string) $t->status;
        if ($st === 'Closed' || $st === 'Resolved') { return 'done'; }   // Resolved: ολοκληρώθηκε, κλείνει σε 5 ημέρες
        if ($st === 'Answered') { return 'waiting'; }
        if ($st === 'Open' && !(int) $t->flag && !$hasAdminReply) { return 'received'; }
        return 'progress';
    }

    public static function pushLabels(array &$res = [])
    {
        $rows = Capsule::table('mod_cpm_wp_tickets as w')->join('tbltickets as t', 't.id', '=', 'w.ticket_id')
            ->get(['w.wp_id', 'w.ticket_id', 'w.cust_state', 't.status', 't.flag']);
        if (!$rows->count()) { return 0; }
        $replied = array_flip(Capsule::table('tblticketreplies')->whereIn('tid', $rows->pluck('ticket_id')->all())
            ->where('admin', '<>', '')->distinct()->pluck('tid')->all());
        $items = [];
        foreach ($rows as $r) {
            $c = self::custState($r, isset($replied[$r->ticket_id]));
            if ($c !== (string) $r->cust_state) { $items[(int) $r->wp_id] = $c; }
        }
        if (!$items) { return 0; }
        $sent = 0;
        foreach (array_chunk($items, 200, true) as $chunk) {
            $j = self::call('labels', ['items' => $chunk]);
            foreach ((array) ($j['set'] ?? []) as $wpId) {
                Capsule::table('mod_cpm_wp_tickets')->where('wp_id', (int) $wpId)->update(['cust_state' => $chunk[$wpId] ?? null]);
                $sent++;
            }
        }
        $res['labels'] = $sent;
        return $sent;
    }

    /**
     * Βαθμολογίες πελατών (WP → PM). Δρομέας wp_ratings_at (GMT του WP). Ανά αίτημα ΜΙΑ γραμμή (ο πελάτης
     * μπορεί να αλλάξει γνώμη ή να προσθέσει σχόλιο)· κάθε αλλαγή γράφεται και στο ιστορικό της εργασίας.
     * Ο υπεύθυνος (admin_id) κρατιέται από την ΠΡΩΤΗ βαθμολογία — αυτός είχε την εργασία όταν έκλεισε.
     */
    public static function pullRatings(array &$res = [])
    {
        $since = self::cfg('wp_ratings_at', '2000-01-01 00:00:00');
        $j = self::call('ratings', ['since' => $since]);
        $n = 0;
        foreach ((array) ($j['ratings'] ?? []) as $x) {
            $wpId = (int) $x['wp_id'];
            $val = in_array($x['value'] ?? '', ['up', 'down'], true) ? $x['value'] : '';
            $cmt = trim(preg_replace('/[\x{10000}-\x{10FFFF}]/u', '', (string) ($x['comment'] ?? '')));   // utf8mb3: όχι emoji
            $at = (string) $x['at'];
            if ($val !== '') {
                $map = Capsule::table('mod_cpm_wp_tickets')->where('wp_id', $wpId)->first(['ticket_id', 'task_id']);
                $task = ($map && $map->task_id) ? Capsule::table('mod_cpm_tasks')->where('id', $map->task_id)->first(['assignee', 'product_id']) : null;
                $old = Capsule::table('mod_cpm_wp_ratings')->where('wp_id', $wpId)->first();
                $now = date('Y-m-d H:i:s');
                $row = ['ticket_id' => $map->ticket_id ?? null, 'task_id' => $map->task_id ?? null, 'value' => $val,
                    'comment' => $cmt !== '' ? $cmt : null, 'rated_at' => $at, 'updated_at' => $now];
                if ($old) {
                    Capsule::table('mod_cpm_wp_ratings')->where('wp_id', $wpId)->update($row);
                } else {
                    Capsule::table('mod_cpm_wp_ratings')->insert($row + ['wp_id' => $wpId,
                        'admin_id' => ($task && $task->assignee) ? (int) $task->assignee : null,
                        'product_id' => ($task && $task->product_id) ? (int) $task->product_id : null, 'created_at' => $now]);
                }
                $changed = !$old || $old->value !== $val || (string) $old->comment !== $cmt;
                if ($changed && $map && $map->task_id) {
                    Db::logActivity((int) $map->task_id, null, 'rating',
                        'Βαθμολογία πελάτη: ' . ($val === 'up' ? 'Θετική (λύθηκε)' : 'Αρνητική (δεν λύθηκε)') . ($cmt !== '' ? ' — «' . $cmt . '»' : ''));
                }
                $n++;
            }
            if ($at > $since) { $since = $at; self::setCfg('wp_ratings_at', $since); }
        }
        $res['ratings'] = $n;
        return $n;
    }

    public static function syncProducts($force = false)
    {
        $last = (int) self::cfg('wp_products_at', '0');
        if (!$force && time() - $last < 3600) { return null; }
        /* Μόνο όσα σημειώθηκαν «Στη φόρμα WordPress» (Ρυθμίσεις → Προϊόντα), με τη σειρά της λίστας. */
        $items = Capsule::table('mod_cpm_products')->where('active', 1)->where('wp_show', 1)->whereNull('parent_id')
            ->orderBy('sort')->orderBy('id')->get(['id', 'name', 'wp_name', 'sort'])
            ->map(function ($r) { return ['pid' => (int) $r->id, 'name' => trim((string) ($r->wp_name ?: $r->name)), 'sort' => (int) $r->sort]; })->all();
        if (!$items) { return null; }
        $j = self::call('products', ['items' => $items]);
        self::setCfg('wp_products_at', time());
        return $j;
    }

    /* ───────────────────────── ο κύκλος ───────────────────────── */

    public static function sync()
    {
        $res = ['tickets' => 0, 'in' => 0, 'out' => 0, 'closed_in' => 0, 'closed_out' => 0, 'errors' => []];
        if (self::cfg('wp_sync', 'off') !== 'on') { return $res; }
        self::install();
        $afterT = (int) self::cfg('wp_after_ticket', '0');
        $afterR = (int) self::cfg('wp_after_reply', '0');
        $closedSince = '';                                   // δεν ζητάμε κλεισίματα από το WP
        if (!$afterT || !$afterR) { throw new \RuntimeException('Λείπουν οι αρχικοί δρομείς wp_after_ticket / wp_after_reply'); }

        for ($round = 0; $round < 5; $round++) {
            $j = self::call('feed', ['after_ticket' => $afterT, 'after_reply' => $afterR, 'closed_since' => $closedSince, 'limit' => 20]);
            foreach ($j['tickets'] as $w) {
                try { self::import($w); $res['tickets']++; }
                catch (\Throwable $e) { $res['errors'][] = $e->getMessage(); break 2; }   // σταματά εδώ: ξανά στον επόμενο κύκλο
                $afterT = (int) $w['id'];
                self::setCfg('wp_after_ticket', $afterT);
            }
            foreach ($j['replies'] as $r) {
                if ((int) $r['ticket'] > $afterT) { break; }    // το ticket του δεν έχει περάσει ακόμη
                try { if (self::importReply($r)) { $res['in']++; } }
                catch (\Throwable $e) { $res['errors'][] = $e->getMessage(); break 2; }
                $afterR = (int) $r['id'];
                self::setCfg('wp_after_reply', $afterR);
            }
            /* Κλείσιμο ΜΕΣΑ στο WordPress ΔΕΝ περνά στο WHMCS (απόφαση χρήστη 10/12/2026): το WP δίνει μόνο
               νέα tickets και νέες απαντήσεις· κατάσταση και κανόνες (π.χ. αυτόματο κλείσιμο 5 ημερών) ορίζονται
               στο WHMCS / project management και πηγαίνουν προς το WP. */
            if (count($j['tickets']) < 20 && count($j['replies']) < 40) { break; }
        }
        try { self::pushReplies($res); } catch (\Throwable $e) { $res['errors'][] = 'push: ' . $e->getMessage(); }
        try { self::pushCloses($res); } catch (\Throwable $e) { $res['errors'][] = 'close: ' . $e->getMessage(); }
        try { self::syncProducts(); } catch (\Throwable $e) { $res['errors'][] = 'products: ' . $e->getMessage(); }
        try { self::pushLabels($res); } catch (\Throwable $e) { $res['errors'][] = 'labels: ' . $e->getMessage(); }
        try { self::pullRatings($res); } catch (\Throwable $e) { $res['errors'][] = 'ratings: ' . $e->getMessage(); }
        return $res;
    }
}

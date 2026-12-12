<?php
/**
 * Email → Tickets (11/12/2026, Παναγιώτης: «να διαβάζουμε το ticket@cloudon.gr και ό,τι γράψει
 * ο πελάτης να ανοίγει ticket στο project management»).
 *
 * Διαβάζει ΕΝΑ γραμματοκιβώτιο μέσω IMAP (στοιχεία στις Ρυθμίσεις του PM, ο κωδικός
 * κρυπτογραφημένος με το pm_vault_key — ίδιο με GoodDay token):
 *   - νέο email                          → νέο ticket (το hook TicketOpen φτιάχνει και την εργασία)
 *   - θέμα με [Ticket ID: 123456] από τον
 *     ίδιο πελάτη                         → απάντηση πελάτη στο υπάρχον ticket (χωρίς το παλιό quote)
 *   - αυτόματα / spam / δικά μας          → αγνοούνται (μένουν στο INBOX όπως ήταν)
 * Ό,τι περάσει μαρκάρεται αναγνωσμένο και μεταφέρεται στον φάκελο «Imported».
 * Κάθε μήνυμα καταγράφεται ΜΙΑ φορά (mod_cpm_mail_import, μοναδικό Message-ID).
 * Το WHMCS δέχεται ένα mailbox ανά τμήμα και το Support διαβάζει ήδη το κουτί του 3CX —
 * γι' αυτό ξεχωριστός αναγνώστης. Cron: crons/mail_tickets.php κάθε 2΄.
 */
namespace WHMCS\Module\Addon\CloudonProjects;

use WHMCS\Database\Capsule;

require_once __DIR__ . '/WpTickets.php';

class MailTickets
{
    const MAX_PER_RUN = 25;
    const MAX_ATT = 10 * 1024 * 1024;     // ανά συνημμένο
    const MAX_TRIES = 3;
    const DONE_FOLDER = 'Imported';

    public static function cfg($k, $def = '')
    {
        $v = Capsule::table('tbladdonmodules')->where('module', 'cloudonprojects')->where('setting', $k)->value('value');
        return $v === null || $v === '' ? $def : (string) $v;
    }

    private static function setCfg($k, $v)
    {
        $q = Capsule::table('tbladdonmodules')->where('module', 'cloudonprojects')->where('setting', $k);
        if ($q->exists()) { $q->update(['value' => $v]); }
        else { Capsule::table('tbladdonmodules')->insert(['module' => 'cloudonprojects', 'setting' => $k, 'value' => $v]); }
    }

    /** Ο κωδικός: ίδια κρυπτογράφηση με το cnp_vault_enc του api.php. */
    private static function password()
    {
        $blob = self::cfg('mailtk_pass');
        $key = base64_decode(self::cfg('pm_vault_key'));
        $raw = base64_decode($blob);
        if ($blob === '' || !$key || strlen($raw) < 28) { return ''; }
        $p = openssl_decrypt(substr($raw, 28), 'aes-256-gcm', $key, OPENSSL_RAW_DATA, substr($raw, 0, 12), substr($raw, 12, 16));
        return $p === false ? '' : $p;
    }

    public static function install()
    {
        $s = Capsule::schema();
        if (!$s->hasTable('mod_cpm_mail_import')) {
            $s->create('mod_cpm_mail_import', function ($t) {
                $t->increments('id');
                $t->string('msgid', 190)->unique();
                $t->string('from_email', 190)->nullable();
                $t->string('subject', 250)->nullable();
                $t->string('status', 10);            // ticket | reply | skip | error
                $t->unsignedInteger('ticket_id')->nullable();
                $t->unsignedTinyInteger('tries')->default(0);
                $t->string('note', 250)->nullable();
                $t->dateTime('created_at');
                $t->dateTime('updated_at');
            });
        }
    }

    private static function server()
    {
        $host = trim(self::cfg('mailtk_host'));
        $port = (int) self::cfg('mailtk_port', '993');
        $sec = self::cfg('mailtk_sec', 'ssl');
        $flags = ['ssl' => '/imap/ssl', 'ssl-nv' => '/imap/ssl/novalidate-cert', 'tls' => '/imap/tls', 'none' => '/imap/notls'][$sec] ?? '/imap/ssl';
        return '{' . $host . ':' . $port . $flags . '}';
    }

    /** @return resource|\IMAP\Connection */
    private static function open(&$err = '')
    {
        if (!function_exists('imap_open')) { $err = 'Λείπει η επέκταση IMAP της PHP'; return null; }
        $user = trim(self::cfg('mailtk_user'));
        $pass = self::password();
        if (self::cfg('mailtk_host') === '' || $user === '' || $pass === '') { $err = 'Συμπλήρωσε server, χρήστη και κωδικό'; return null; }
        imap_timeout(IMAP_OPENTIMEOUT, 15);
        imap_timeout(IMAP_READTIMEOUT, 30);
        $m = @imap_open(self::server() . 'INBOX', $user, $pass, 0, 1);
        if (!$m) {
            $e = imap_errors() ?: [];
            $err = 'Η σύνδεση απέτυχε' . ($e ? ': ' . end($e) : '');
            if (stripos($err, 'certificate') !== false) { $err .= ' — δοκίμασε «SSL χωρίς έλεγχο πιστοποιητικού»'; }
            return null;
        }
        imap_errors(); imap_alerts();
        return $m;
    }

    /** Δοκιμή σύνδεσης για τις Ρυθμίσεις. */
    public static function test()
    {
        $m = self::open($err);
        if (!$m) { return ['ok' => false, 'msg' => $err]; }
        $st = imap_status($m, self::server() . 'INBOX', SA_MESSAGES | SA_UNSEEN);
        imap_close($m);
        return ['ok' => true, 'msg' => 'Συνδέθηκε — στο INBOX ' . (int) ($st->messages ?? 0) . ' μηνύματα, ' . (int) ($st->unseen ?? 0) . ' αδιάβαστα'];
    }

    /** Τελευταίες εισαγωγές για την οθόνη ρυθμίσεων. */
    public static function recent($n = 8)
    {
        if (!Capsule::schema()->hasTable('mod_cpm_mail_import')) { return []; }
        return array_map(function ($r) {
            return ['at' => $r->updated_at, 'from' => (string) $r->from_email, 'subject' => (string) $r->subject,
                'status' => $r->status, 'note' => (string) $r->note,
                'tid' => $r->ticket_id ? (string) Capsule::table('tbltickets')->where('id', $r->ticket_id)->value('tid') : null,
                'ticketId' => $r->ticket_id ? (int) $r->ticket_id : null];
        }, Capsule::table('mod_cpm_mail_import')->orderBy('id', 'desc')->limit($n)->get()->all());
    }

    /** Ένας κύκλος. $force = από το κουμπί «Εισαγωγή τώρα» (τρέχει και με τον διακόπτη κλειστό). */
    public static function run($force = false)
    {
        $rep = ['ticket' => 0, 'reply' => 0, 'skip' => 0, 'error' => 0, 'msgs' => []];
        if (!$force && self::cfg('mailtk_on') !== 'on') { return $rep; }
        self::install();
        /* Από πότε: στην πρώτη ενεργοποίηση, τα ΑΔΙΑΒΑΣΤΑ των τελευταίων 7 ημερών (μάλλον αναπάντητα)·
           ό,τι παλαιότερο ή ήδη διαβασμένο από άνθρωπο δεν αγγίζεται. */
        $since = self::cfg('mailtk_since');
        if ($since === '') { $since = date('Y-m-d', strtotime('-7 days')); self::setCfg('mailtk_since', $since); }
        $m = self::open($err);
        if (!$m) { $rep['error']++; $rep['msgs'][] = $err; return $rep; }
        try {
            $uids = imap_search($m, 'UNSEEN SINCE "' . date('j-M-Y', strtotime($since)) . '"', SE_UID) ?: [];
            sort($uids);
            $moved = false;
            foreach (array_slice($uids, 0, self::MAX_PER_RUN) as $uid) {
                $r = self::one($m, (int) $uid);
                $rep[$r['status']] = ($rep[$r['status']] ?? 0) + 1;
                if ($r['status'] === 'error') { $rep['msgs'][] = $r['note']; }
                if (in_array($r['status'], ['ticket', 'reply'], true)) {
                    imap_setflag_full($m, (string) $uid, '\\Seen', ST_UID);
                    $moved = self::moveDone($m, (int) $uid) || $moved;
                }
            }
            if ($moved) { imap_expunge($m); }
        } finally {
            imap_close($m);
            imap_errors(); imap_alerts();
        }
        return $rep;
    }

    private static function moveDone($m, $uid)
    {
        static $box = null;
        if ($box === null) {
            $box = '';
            $list = imap_getmailboxes($m, self::server(), '*') ?: [];
            $delim = $list ? $list[0]->delimiter : '.';
            $want = 'INBOX' . $delim . self::DONE_FOLDER;
            $names = array_map(function ($x) { return substr($x->name, strpos($x->name, '}') + 1); }, $list);
            if (in_array($want, $names, true) || @imap_createmailbox($m, imap_utf7_encode(self::server() . $want))) {
                @imap_subscribe($m, self::server() . $want);
                $box = $want;
            }
        }
        return $box !== '' && @imap_mail_move($m, (string) $uid, $box, CP_UID);
    }

    /** Ένα μήνυμα → ticket / απάντηση / παράλειψη. */
    private static function one($m, $uid)
    {
        $rawH = (string) imap_fetchheader($m, $uid, FT_UID);
        $h = imap_rfc822_parse_headers($rawH);
        $msgid = trim((string) ($h->message_id ?? ''));
        if ($msgid === '') { $msgid = 'uid-' . $uid . '-' . md5($rawH); }
        $msgid = mb_substr($msgid, 0, 190);
        $from = $h->from[0] ?? null;
        $email = $from && isset($from->mailbox, $from->host) ? mb_strtolower($from->mailbox . '@' . $from->host) : '';
        $name = $from && isset($from->personal) ? self::dec($from->personal) : '';
        $subject = trim(self::dec((string) ($h->subject ?? ''))) ?: '(χωρίς θέμα)';

        $row = Capsule::table('mod_cpm_mail_import')->where('msgid', $msgid)->first();
        if ($row && ($row->status !== 'error' || $row->tries >= self::MAX_TRIES)) {
            return ['status' => 'skip', 'note' => 'ήδη'];
        }
        $save = function ($status, $tid = null, $note = '') use ($row, $msgid, $email, $subject) {
            $d = ['from_email' => mb_substr($email, 0, 190), 'subject' => mb_substr($subject, 0, 250), 'status' => $status,
                'ticket_id' => $tid, 'note' => mb_substr($note, 0, 250), 'updated_at' => date('Y-m-d H:i:s')];
            if ($row) { Capsule::table('mod_cpm_mail_import')->where('id', $row->id)->update($d + ['tries' => $row->tries + 1]); }
            else { Capsule::table('mod_cpm_mail_import')->insert($d + ['msgid' => $msgid, 'tries' => 1, 'created_at' => date('Y-m-d H:i:s')]); }
            return ['status' => $status, 'note' => $note];
        };

        if ($why = self::skipReason($rawH, $email)) { return $save('skip', null, $why); }

        try {
            $parts = ['plain' => '', 'html' => '', 'att' => []];
            $st = imap_fetchstructure($m, $uid, FT_UID);
            self::walk($m, $uid, $st, '', $parts);
            $body = trim($parts['plain']) !== '' ? $parts['plain'] : WpTickets::text($parts['html']);
            $body = trim(preg_replace("/\n{3,}/", "\n\n", str_replace("\r", '', $body)));
            [$att, $attNote] = self::attachments($parts['att']);

            /* Απάντηση σε υπάρχον ticket; Μόνο αν το θέμα έχει τον αριθμό ΚΑΙ γράφει ο ίδιος πελάτης. */
            $tk = null;
            if (preg_match('/\[Ticket ID:\s*(\d{4,})\]/i', $subject, $mm) || preg_match('/(?:\bTicket|Αίτημα|Αιτημα)\s*#?\s*(\d{6})\b/iu', $subject, $mm)) {
                $tk = Capsule::table('tbltickets')->where('tid', $mm[1])->first(['id', 'userid', 'contactid', 'email']);
                if ($tk && !self::sameCustomer($tk, $email)) { $tk = null; }
            }
            [$cid, $ctid] = WpTickets::client($email);
            if ($tk) {
                $msg = self::stripQuote($body);
                if ($msg === '' && !$att) { $msg = '(κενή απάντηση)'; }
                $p = ['ticketid' => (int) $tk->id, 'message' => ($msg !== '' ? $msg : '(συνημμένο)') . $attNote, 'markdown' => false];
                if ((int) $tk->userid) { $p['clientid'] = (int) $tk->userid; if ((int) $tk->contactid) { $p['contactid'] = (int) $tk->contactid; } }
                else { $p['name'] = $name ?: $email; $p['email'] = $email; }
                if ($att) { $p['attachments'] = base64_encode(json_encode($att)); }
                $r = localAPI('AddTicketReply', $p);
                if (($r['result'] ?? '') !== 'success') { throw new \RuntimeException('AddTicketReply: ' . ($r['message'] ?? '')); }
                return $save('reply', (int) $tk->id);
            }

            $p = ['deptid' => (int) self::cfg('mailtk_dept', '2') ?: 2, 'subject' => mb_substr($subject, 0, 250),
                'message' => mb_substr($body !== '' ? $body : '(χωρίς κείμενο)', 0, 60000) . $attNote,
                'priority' => 'Medium', 'markdown' => false, 'admin' => false,
                /* Επιβεβαίωση (με τον αριθμό ticket) μόνο σε γνωστούς πελάτες — όχι σε κάθε άγνωστο/spam. */
                'noemail' => !$cid];
            if ($cid) { $p['clientid'] = $cid; if ($ctid) { $p['contactid'] = $ctid; } }
            else { $p['name'] = $name ?: $email; $p['email'] = $email; }
            if ($att) { $p['attachments'] = base64_encode(json_encode($att)); }
            $r = localAPI('OpenTicket', $p);
            if (($r['result'] ?? '') !== 'success' || empty($r['id'])) { throw new \RuntimeException('OpenTicket: ' . ($r['message'] ?? 'άγνωστο σφάλμα')); }
            return $save('ticket', (int) $r['id']);
        } catch (\Throwable $e) {
            return $save('error', null, $e->getMessage());
        }
    }

    /** Αυτόματα, bounces, spam, λίστες, δικά μας συστήματα → όχι ticket (αποφυγή βρόχων). */
    private static function skipReason($rawH, $email)
    {
        if ($email === '' || strpos($email, '@') === false) { return 'χωρίς αποστολέα'; }
        if (preg_match('/^(mailer-daemon|postmaster|no-?reply|do-?not-?reply|donotreply|bounce[s]?)@/i', $email)) { return 'αυτόματο/bounce'; }
        $own = array_filter(array_map('strtolower', [self::cfg('mailtk_user'),
            (string) Capsule::table('tblticketdepartments')->where('id', (int) self::cfg('mailtk_dept', '2'))->value('email')]));
        if (in_array($email, $own, true) || preg_match('/^pbx-[a-z0-9-]+@cloudon\.gr$/i', $email)) { return 'δικό μας σύστημα'; }
        if (preg_match('/^X-Spam-Flag:\s*YES/mi', $rawH)) { return 'spam'; }
        if (preg_match('/^Auto-Submitted:\s*(?!no\b)\S+/mi', $rawH)) { return 'αυτόματη απάντηση'; }
        if (preg_match('/^Precedence:\s*(bulk|junk|list)/mi', $rawH)) { return 'μαζικό'; }
        if (preg_match('/^(List-Unsubscribe|X-Autoreply|X-Autorespond):/mi', $rawH)) { return 'newsletter/αυτόματο'; }
        return '';
    }

    private static function sameCustomer($tk, $email)
    {
        if ($email !== '' && mb_strtolower((string) $tk->email) === $email) { return true; }
        [$cid] = WpTickets::client($email);
        return $cid && $cid === (int) $tk->userid;
    }

    /** Κόβει το παλιό μήνυμα που παραθέτει το πρόγραμμα email στις απαντήσεις. */
    private static function stripQuote($t)
    {
        $lines = explode("\n", $t);
        $out = [];
        foreach ($lines as $i => $l) {
            $s = trim($l);
            if (preg_match('/^(On|Στις|Am|Le|El)\b.{5,200}(wrote|έγραψε|schrieb|a écrit|escribió)\s*:?$/iu', $s)
                || preg_match('/^-{2,}\s*(Original Message|Αρχικό μήνυμα|Forwarded message|Προωθημένο μήνυμα)/iu', $s)
                || (preg_match('/^(From|Από|Sent|Εστάλη):\s/iu', $s) && $i > 0 && trim($lines[$i - 1]) === '')
                || preg_match('/^_{10,}$/', $s)) {
                break;
            }
            if (strpos($s, '>') === 0) { continue; }
            $out[] = $l;
        }
        return trim(implode("\n", $out));
    }

    /** Διασχίζει το MIME δέντρο: κείμενο (plain/html) + συνημμένα. */
    private static function walk($m, $uid, $p, $sec, array &$acc)
    {
        if (!empty($p->parts)) {
            foreach ($p->parts as $i => $sub) {
                $n = $sec === '' ? (string) ($i + 1) : $sec . '.' . ($i + 1);
                self::walk($m, $uid, $sub, $n, $acc);
            }
            return;
        }
        $params = [];
        foreach (array_merge((array) ($p->parameters ?? []), (array) ($p->dparameters ?? [])) as $x) {
            if (is_object($x)) { $params[strtolower($x->attribute)] = $x->value; }
        }
        $fname = $params['filename'] ?? $params['name'] ?? ($params['filename*'] ?? '');
        if ($fname !== '') { $fname = self::dec(preg_replace("/^[\w-]+''/", '', rawurldecode($fname))); }
        $isAtt = (isset($p->disposition) && strtolower($p->disposition) === 'attachment') || $fname !== '';
        $data = imap_fetchbody($m, $uid, $sec === '' ? '1' : $sec, FT_UID | FT_PEEK);
        $enc = (int) ($p->encoding ?? 0);
        if ($enc === ENCBASE64) { $data = base64_decode($data); }
        elseif ($enc === ENCQUOTEDPRINTABLE) { $data = quoted_printable_decode($data); }
        $sub = strtolower((string) ($p->subtype ?? ''));
        if (!$isAtt && (int) $p->type === TYPETEXT && in_array($sub, ['plain', 'html'], true)) {
            $cs = $params['charset'] ?? 'UTF-8';
            if (strcasecmp($cs, 'UTF-8') !== 0) { $data = @mb_convert_encoding($data, 'UTF-8', $cs) ?: $data; }
            $acc[$sub] .= ($acc[$sub] !== '' ? "\n" : '') . $data;
        } elseif ($isAtt) {
            $acc['att'][] = ['name' => $fname ?: ('συνημμένο-' . (count($acc['att']) + 1)), 'data' => $data];
        }
    }

    /** Επιτρεπτοί τύποι/μέγεθος του WHMCS· ό,τι μείνει έξω αναφέρεται στο κείμενο. */
    private static function attachments(array $files)
    {
        $ok = array_filter(array_map(function ($x) { return strtolower(ltrim(trim($x), '.')); },
            explode(',', (string) Capsule::table('tblconfiguration')->where('setting', 'TicketAllowedFileTypes')->value('value'))));
        $out = []; $left = [];
        foreach ($files as $f) {
            $ext = strtolower(pathinfo($f['name'], PATHINFO_EXTENSION));
            if (in_array($ext, $ok, true) && strlen($f['data']) <= self::MAX_ATT) {
                $out[] = ['name' => $f['name'], 'data' => base64_encode($f['data'])];
            } else {
                $left[] = $f['name'];
            }
        }
        return [$out, $left ? "\n\n[Συνημμένα που δεν πέρασαν (τύπος/μέγεθος) — υπάρχουν στο email: " . implode(', ', $left) . ']' : ''];
    }

    private static function dec($s)
    {
        $s = (string) $s;
        if (strpos($s, '=?') === false) { return $s; }
        $d = @iconv_mime_decode($s, ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8');
        return $d !== false ? $d : $s;
    }
}

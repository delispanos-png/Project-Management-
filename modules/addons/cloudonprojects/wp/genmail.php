<?php
if (PHP_SAPI !== 'cli') { exit; }
/**
 * Γεννήτρια του mu-plugin cloudon-pm-mail.php: τα email του Awesome Support με το ΙΔΙΟ πλαίσιο
 * (EmailGlobalHeader/Footer/EmailCSS) και το ίδιο ύφος σώματος με τα templates του WHMCS (23/10/2026).
 * Τρέχει: php genmail.php > cloudon-pm-mail.php, μετά αντιγραφή στο httpdocs/wp-content/mu-plugins/
 */
require '/var/www/vhosts/cloudon.gr/my.cloudon.gr/init.php';
use WHMCS\Database\Capsule as C;

$g = function ($k) { return html_entity_decode((string) C::table('tblconfiguration')->where('setting', $k)->value('value'), ENT_QUOTES | ENT_HTML5, 'UTF-8'); };
$css = $g('EmailCSS');
$head = str_replace('[EmailCSS]', $css, $g('EmailGlobalHeader'));
$foot = $g('EmailGlobalFooter');
$map = ['{$charset}' => 'utf-8', '{$company_domain}' => 'https://cloudon.gr/', '{$company_name}' => 'Cloud On',
    '{$whmcs_url}submitticket.php' => 'https://cloudon.gr/submit-ticket/',
    '{$whmcs_url}clientarea.php' => 'https://cloudon.gr/my-tickets/',
    '{$whmcs_url}' => 'https://my.cloudon.gr/'];
$head = strtr($head, $map);
$foot = strtr($foot, $map);
$foot = str_replace('Ο λογαριασμός μου / My Account', 'Τα αιτήματά μου / My tickets', $foot);
if (preg_match('/\{\$/', $head . $foot)) { fwrite(STDERR, "ΑΝΕΠΙΛΥΤΕΣ μεταβλητές WHMCS\n"); exit(1); }
$frame = $head . '{content}' . $foot;

$code = <<<'PHP'
<?php
defined('ABSPATH') || exit;
/**
 * Plugin Name: CloudOn — email tickets στο ύφος του WHMCS
 * Description: Τα email του Awesome Support (νέο αίτημα, απάντηση, κλείσιμο) με το ίδιο πλαίσιο και ύφος
 *              με τα email του WHMCS (my.cloudon.gr). ΠΑΡΑΓΕΤΑΙ από wp/genmail.php — αντίγραφο στο repo
 *              modules/addons/cloudonprojects/wp/cloudon-pm-mail.php. Τα κείμενα στις ρυθμίσεις του Awesome Support
 *              ΔΕΝ χρησιμοποιούνται πια για αυτές τις περιπτώσεις (10/12/2026).
 */

const CLOUDON_MAIL_FRAME = __FRAME__;

/** Ελληνικά, εκτός αν το αίτημα είναι γραμμένο χωρίς ελληνικά (ίδιος κανόνας με το αυτόματο κλείσιμο του PM). */
function cloudon_mail_lang($postId)
{
    $p = get_post((int) $postId);
    $tid = $p && $p->post_type === 'ticket_reply' ? (int) $p->post_parent : (int) $postId;
    $t = get_post($tid);
    $txt = $t ? $t->post_title . ' ' . wp_strip_all_tags($t->post_content) : '';
    return preg_match_all('/\p{Greek}/u', $txt) >= 10 || !$t ? 'el' : 'en';
}

function cloudon_mail_rows(array $rows)
{
    $h = '<table cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;margin:4px 0 20px;font-size:14px">';
    foreach ($rows as $k => $v) {
        $h .= '<tr><td style="padding:9px 12px;border-bottom:1px solid #e4ebf1;color:#5a6b7b;width:42%;vertical-align:top">' . $k
            . '</td><td style="padding:9px 12px;border-bottom:1px solid #e4ebf1;color:#0b2740;font-weight:600">' . $v . '</td></tr>';
    }
    return $h . '</table>';
}

function cloudon_mail_btn($label)
{
    return '<p style="margin:22px 0 8px"><a class="btn" href="{ticket_url}" style="display:inline-block;background:#0067a5;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:9px;font-weight:600;font-size:15px">' . $label . '</a></p>';
}

function cloudon_mail_note($t)
{
    return '<p style="margin:18px 0 0;color:#5a6b7b;font-size:13px">' . $t . '</p>';
}

function cloudon_mail_h2($t)
{
    return '<h2 style="color:#0b2740;font-size:20px;line-height:1.3;margin:0 0 14px">' . $t . '</h2>';
}

/** [θέμα, σώμα] ανά περίπτωση. Οι ετικέτες {…} τις συμπληρώνει το Awesome Support. */
function cloudon_mail_tpl($case, $lang)
{
    $el = $lang === 'el';
    $msgBox = '<div style="margin:0 0 20px;padding:14px 16px;background:#f4f7fa;border-left:3px solid #0097e4;border-radius:6px">{message}</div>{attachments}';
    $hello = $el ? '<p style="margin:0 0 15px">Αγαπητέ/ή {client_name},</p>' : '<p style="margin:0 0 15px">Dear {client_name},</p>';
    $howReply = $el ? 'Για να απαντήσετε ή να προσθέσετε πληροφορίες, πατήστε «Προβολή αιτήματος».'
                    : 'To reply or add information, click “View request”.';
    $btn = cloudon_mail_btn($el ? 'Προβολή αιτήματος' : 'View request');
    $num = $el ? 'Αριθμός αιτήματος' : 'Request number';
    $sub = $el ? 'Θέμα' : 'Subject';
    switch ($case) {
        case 'submission_confirmation':
            return [$el ? 'Λάβαμε το αίτημά σας — #{ticket_id}' : 'We have received your request — #{ticket_id}',
                cloudon_mail_h2($el ? 'Λάβαμε το αίτημά σας' : 'We have received your request') . $hello
                . '<p style="margin:0 0 15px">' . ($el ? 'Το αίτημά σας καταχωρήθηκε και θα σας απαντήσουμε το συντομότερο.'
                    : 'Your request has been registered and we will get back to you as soon as possible.') . '</p>'
                . cloudon_mail_rows([$num => '#{ticket_id}', $sub => '{ticket_title}']) . $btn . cloudon_mail_note($howReply)];
        case 'agent_reply':
            return [$el ? 'Απάντηση στο αίτημά σας — #{ticket_id}' : 'Reply to your request — #{ticket_id}',
                $msgBox . cloudon_mail_rows([$num => '#{ticket_id}', $sub => '{ticket_title}']) . $btn
                . cloudon_mail_note($el ? 'Για να απαντήσετε, πατήστε «Προβολή αιτήματος».' : 'To reply, click “View request”.')];
        case 'ticket_closed':
        case 'ticket_closed_agent':
            return [$el ? 'Το αίτημά σας έκλεισε — #{ticket_id}' : 'Your request has been closed — #{ticket_id}',
                cloudon_mail_h2($el ? 'Το αίτημά σας έκλεισε' : 'Your request has been closed') . $hello
                . '<p style="margin:0 0 15px">' . ($el ? 'Το αίτημά σας ολοκληρώθηκε και έκλεισε.' : 'Your request has been completed and closed.') . '</p>'
                . cloudon_mail_rows([$num => '#{ticket_id}', $sub => '{ticket_title}']) . '{cl_rating}'
                . cloudon_mail_note($el ? 'Αν χρειάζεστε ακόμη βοήθεια, <a href="{ticket_url}" style="color:#0067a5">απαντήστε στο αίτημα</a> και θα ανοίξει ξανά με όλο το ιστορικό του.'
                    : 'If you still need help, <a href="{ticket_url}" style="color:#0067a5">reply to the request</a> and it will reopen with its full history.')];
        /* προς την ομάδα (support@) — ίδιο πλαίσιο, ελληνικά */
        case 'client_reply':
            return ['Νέα απάντηση πελάτη — #{ticket_id} {ticket_title}',
                cloudon_mail_h2('Νέα απάντηση πελάτη') . '<p style="margin:0 0 15px">{author_name} ({client_email}) απάντησε:</p>' . $msgBox
                . cloudon_mail_rows([$num => '#{ticket_id}', $sub => '{ticket_title}'])
                . cloudon_mail_note('Η απάντηση περνά αυτόματα στο project management — εκεί απαντάτε.')];
        case 'ticket_closed_client':
            return ['Ο πελάτης έκλεισε το αίτημα — #{ticket_id}',
                cloudon_mail_h2('Ο πελάτης έκλεισε το αίτημα') . cloudon_mail_rows([$num => '#{ticket_id}', $sub => '{ticket_title}', 'Πελάτης' => '{client_name} ({client_email})'])];
        case 'new_ticket_assigned':
        case 'new_ticket_assigned_secondary':
        case 'new_ticket_assigned_tertiary':
            return ['Νέο αίτημα WordPress — #{ticket_id} {ticket_title}',
                cloudon_mail_h2('Νέο αίτημα') . '<p style="margin:0 0 15px">{client_name} ({client_email}):</p>' . $msgBox
                . cloudon_mail_rows([$num => '#{ticket_id}', $sub => '{ticket_title}'])
                . cloudon_mail_note('Το αίτημα περνά αυτόματα στο project management χωρίς ανάθεση.')];
    }
    return null;
}

add_filter('wpas_email_notifications_pre_fetch_subject', function ($v, $postId, $case) {
    $t = cloudon_mail_tpl($case, cloudon_mail_lang($postId));
    return $t ? $t[0] : $v;
}, 20, 3);

add_filter('wpas_email_notifications_pre_fetch_content', function ($v, $postId, $case) {
    $lang = cloudon_mail_lang($postId);
    $t = cloudon_mail_tpl($case, $lang);
    if (!$t) { return $v; }
    /* 👍/👎 στο email ολοκλήρωσης (cloudon-ticket-rating.php)· χωρίς το plugin, απλώς φεύγει η ετικέτα. */
    $rate = function_exists('cloudon_rate_block') ? cloudon_rate_block((int) $postId, $lang === 'el') : '';
    return str_replace('{cl_rating}', $rate, $t[1]);
}, 20, 3);

/* Πλαίσιο: κρατάμε το σώμα ΠΡΙΝ το template του Awesome Support και το βάζουμε στο δικό μας. */
add_filter('wpas_email_notification_body_before_template', function ($body, $case) {
    $GLOBALS['cloudon_mail_body'] = cloudon_mail_tpl($case, 'el') ? $body : null;
    return $body;
}, 20, 2);

add_filter('wpas_email_notification_body_after_template', function ($body, $case) {
    $raw = $GLOBALS['cloudon_mail_body'] ?? null;
    $GLOBALS['cloudon_mail_body'] = null;
    if ($raw === null) { return $body; }
    /* η δική μας εκδοχή χωρίς τις \ που βάζει το AS πριν το stripslashes */
    return str_replace('{content}', $raw, CLOUDON_MAIL_FRAME);
}, 20, 2);
PHP;

echo str_replace('__FRAME__', var_export($frame, true), $code);

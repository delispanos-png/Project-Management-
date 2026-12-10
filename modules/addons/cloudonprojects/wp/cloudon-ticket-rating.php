<?php
/**
 * Plugin Name: CloudOn — βαθμολογία αιτήματος
 * Description: 👍/👎 και σχόλιο από το email «Το αίτημά σας έκλεισε». Η γέφυρα το φέρνει στο PM (εργασία + μέτρηση ανά άνθρωπο/προϊόν).
 *
 * Πηγή: my.cloudon.gr/modules/addons/cloudonprojects/wp/cloudon-ticket-rating.php → mu-plugins (αντιγραφή).
 *
 * Ασφάλεια: ο σύνδεσμος φέρει υπογραφή HMAC (μυστικό της γέφυρας) ανά αίτημα — κανείς δεν βαθμολογεί ξένο.
 * Ψεύτικα κλικ: τα συστήματα email (Safe Links κ.λπ.) ανοίγουν τους συνδέσμους αυτόματα. Γι' αυτό το GET ΔΕΝ
 * γράφει τίποτα· η ψήφος καταγράφεται με POST από τον browser του πελάτη μόλις φορτώσει η σελίδα.
 */
defined('ABSPATH') || exit;

function cloudon_rate_sig($id)
{
    return substr(hash_hmac('sha256', (int) $id . '|rate', (string) get_option('cloudon_pm_bridge_secret', '')), 0, 24);
}

function cloudon_rate_url($id, $v)
{
    return add_query_arg(['cl_rate' => (int) $id . '.' . cloudon_rate_sig($id), 'v' => $v === 'down' ? 'down' : 'up'], home_url('/'));
}

/** Το μπλοκ του email (ετικέτα {cl_rating} στο πρότυπο ολοκλήρωσης). Emoji ως HTML entities. */
function cloudon_rate_block($id, $el)
{
    $b = 'display:inline-block;margin:4px 5px;padding:11px 22px;border-radius:9px;text-decoration:none;font-weight:600;font-size:15px;';
    return '<div style="margin:22px 0 8px;padding:18px 16px;border:1px solid #e2e9f3;border-radius:10px;text-align:center;background:#f8fafc">'
        . '<p style="margin:0 0 12px;font-weight:700;color:#0b2740;font-size:16px">' . ($el ? 'Λύθηκε το θέμα σας;' : 'Was your issue resolved?') . '</p>'
        . '<a href="' . esc_url(cloudon_rate_url($id, 'up')) . '" style="' . $b . 'background:#10b981;color:#ffffff">&#128077; ' . ($el ? 'Ναι, λύθηκε' : 'Yes, resolved') . '</a>'
        . '<a href="' . esc_url(cloudon_rate_url($id, 'down')) . '" style="' . $b . 'background:#ffffff;color:#b42318;border:1px solid #f1c0bb">&#128078; ' . ($el ? 'Όχι ακόμη' : 'Not yet') . '</a>'
        . '<p style="margin:12px 0 0;color:#5a6b7b;font-size:12.5px">' . ($el ? 'Ένα κλικ αρκεί — μας βοηθά να γινόμαστε καλύτεροι.' : 'One click is enough — it helps us improve.') . '</p></div>';
}

function cloudon_rate_ticket()
{
    $tok = (string) ($_REQUEST['cl_rate'] ?? '');
    if (!preg_match('/^(\d+)\.([a-f0-9]{24})$/', $tok, $m)) { return null; }
    if (!hash_equals(cloudon_rate_sig($m[1]), $m[2])) { return null; }
    $p = get_post((int) $m[1]);
    return ($p && $p->post_type === 'ticket') ? $p : null;
}

/** Αποθήκευση· _cloudon_rating_at = πότε άλλαξε (η γέφυρα φέρνει όσα άλλαξαν μετά τον δρομέα της). */
function cloudon_rate_save($id, $v, $comment = null)
{
    if ($v === 'up' || $v === 'down') { update_post_meta($id, '_cloudon_rating', $v); }
    if ($comment !== null) {
        update_post_meta($id, '_cloudon_rating_comment', mb_substr(sanitize_textarea_field($comment), 0, 2000));
    }
    update_post_meta($id, '_cloudon_rating_at', current_time('mysql', true));
}

add_action('template_redirect', function () {
    if (!isset($_REQUEST['cl_rate'])) { return; }
    $p = cloudon_rate_ticket();
    $isPost = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST';
    if ($isPost) {
        nocache_headers();
        if (!$p) { wp_send_json(['ok' => false], 403); }
        $v = (string) ($_POST['v'] ?? '');
        cloudon_rate_save($p->ID, in_array($v, ['up', 'down'], true) ? $v : '', isset($_POST['comment']) ? (string) wp_unslash($_POST['comment']) : null);
        wp_send_json(['ok' => true]);
    }
    if (!$p) { wp_safe_redirect(home_url('/')); exit; }
    nocache_headers();
    header('X-Robots-Tag: noindex, nofollow');
    $el = function_exists('cloudon_lang') ? cloudon_lang() !== 'en' : true;
    if (function_exists('cloudon_mail_lang')) { $el = cloudon_mail_lang($p->ID) === 'el'; }
    $v = ($_GET['v'] ?? '') === 'down' ? 'down' : 'up';
    $T = $el ? [
        'up' => 'Ευχαριστούμε! Χαιρόμαστε που λύθηκε.', 'down' => 'Λυπούμαστε που δεν λύθηκε πλήρως.',
        'ask_up' => 'Θέλετε να μας πείτε κάτι ακόμη; (προαιρετικό)', 'ask_down' => 'Τι δεν πήγε καλά; Το σχόλιό σας το διαβάζει η ομάδα μας. (προαιρετικό)',
        'send' => 'Αποστολή σχολίου', 'sent' => 'Ευχαριστούμε — το σχόλιό σας καταγράφηκε.', 'saving' => 'Καταγραφή…',
        'change' => 'Αλλάξατε γνώμη;', 'yes' => 'Ναι, λύθηκε', 'no' => 'Όχι ακόμη',
        'reopen' => 'Αν το πρόβλημα συνεχίζεται, <a href="%s">απαντήστε στο αίτημα</a> και θα ανοίξει ξανά με όλο το ιστορικό του.',
        'err' => 'Δεν καταγράφηκε — δοκιμάστε ξανά.', 'req' => 'Αίτημα', 'title' => 'Η γνώμη σας'] : [
        'up' => 'Thank you! We are glad it is resolved.', 'down' => 'We are sorry it is not fully resolved.',
        'ask_up' => 'Anything else you would like to tell us? (optional)', 'ask_down' => 'What went wrong? Our team reads every comment. (optional)',
        'send' => 'Send comment', 'sent' => 'Thank you — your comment was recorded.', 'saving' => 'Saving…',
        'change' => 'Changed your mind?', 'yes' => 'Yes, resolved', 'no' => 'Not yet',
        'reopen' => 'If the problem persists, <a href="%s">reply to the request</a> and it will reopen with its full history.',
        'err' => 'Not recorded — please try again.', 'req' => 'Request', 'title' => 'Your feedback'];
    $tok = (int) $p->ID . '.' . cloudon_rate_sig($p->ID);
    $old = (string) get_post_meta($p->ID, '_cloudon_rating_comment', true);
    add_filter('pre_get_document_title', function () use ($T) { return $T['title'] . ' — CloudOn'; });
    get_header();
    ?>
<section class="cl-rate-wrap">
  <div class="cl-rate" data-v="<?php echo esc_attr($v); ?>">
    <div class="cl-rate-ico" aria-hidden="true"><?php echo $v === 'up' ? '&#128077;' : '&#128078;'; ?></div>
    <h1 class="cl-rate-h"><?php echo esc_html($T[$v]); ?></h1>
    <p class="cl-rate-sub"><?php echo esc_html($T['req'] . ' #' . $p->ID . ' · ' . html_entity_decode(get_the_title($p), ENT_QUOTES, 'UTF-8')); ?></p>
    <p class="cl-rate-status" id="clRateSt"><?php echo esc_html($T['saving']); ?></p>
    <form id="clRateForm" class="cl-rate-form">
      <label for="clRateC"><?php echo esc_html($T[$v === 'up' ? 'ask_up' : 'ask_down']); ?></label>
      <textarea id="clRateC" rows="4" maxlength="2000"><?php echo esc_textarea($old); ?></textarea>
      <button type="submit" class="cl-rate-btn"><?php echo esc_html($T['send']); ?></button>
    </form>
    <?php if ($v === 'down') : ?>
      <p class="cl-rate-note"><?php echo wp_kses(sprintf($T['reopen'], esc_url(get_permalink($p))), ['a' => ['href' => []]]); ?></p>
    <?php endif; ?>
    <p class="cl-rate-switch"><?php echo esc_html($T['change']); ?>
      <a href="<?php echo esc_url(cloudon_rate_url($p->ID, 'up')); ?>">&#128077; <?php echo esc_html($T['yes']); ?></a> ·
      <a href="<?php echo esc_url(cloudon_rate_url($p->ID, 'down')); ?>">&#128078; <?php echo esc_html($T['no']); ?></a></p>
  </div>
</section>
<style>
.cl-rate-wrap{padding:140px 20px 80px;display:flex;justify-content:center}
.cl-rate{max-width:560px;width:100%;background:var(--c-surface,#fff);border:1px solid var(--c-line,#E2E9F3);border-radius:24px;padding:36px 32px;text-align:center;box-shadow:var(--sh-2,0 10px 28px rgba(11,18,32,.08))}
.cl-rate-ico{font-size:44px;line-height:1;margin-bottom:12px}
.cl-rate-h{font-size:26px;line-height:1.25;margin:0 0 8px;color:var(--c-ink,#0B1220)}
.cl-rate-sub{margin:0 0 6px;color:var(--c-ink-3,#5E6D86);font-size:14px}
.cl-rate-status{margin:0 0 20px;font-size:13px;color:var(--c-ink-3,#5E6D86);min-height:18px}
.cl-rate-status.ok{color:#0a7a55}.cl-rate-status.err{color:#b42318}
.cl-rate-form{text-align:left;display:grid;gap:10px}
.cl-rate-form label{font-weight:700;font-size:14px;color:var(--c-ink,#0B1220)}
.cl-rate-form textarea{width:100%;border:1px solid var(--c-line,#E2E9F3);border-radius:12px;padding:12px 14px;font:inherit;font-size:15px;background:var(--c-surface,#fff);color:var(--c-ink,#0B1220);resize:vertical}
.cl-rate-form textarea:focus{outline:0;border-color:var(--c-brand,#2E9BFF);box-shadow:0 0 0 4px color-mix(in srgb,var(--c-brand,#2E9BFF) 18%,transparent)}
.cl-rate-btn{justify-self:end;border:0;border-radius:999px;padding:12px 24px;font-weight:700;font-size:15px;color:#fff;cursor:pointer;background:var(--g-brand,linear-gradient(135deg,#2E9BFF,#12B5AC))}
.cl-rate-note{margin:18px 0 0;font-size:14px;color:var(--c-ink-2,#4C5C78)}
.cl-rate-switch{margin:22px 0 0;font-size:13px;color:var(--c-ink-3,#5E6D86)}
@media (max-width:600px){.cl-rate-wrap{padding:110px 14px 50px}.cl-rate{padding:28px 20px}.cl-rate-btn{justify-self:stretch}}
</style>
<script>
(function () {
  var T = <?php echo wp_json_encode(['ok' => $T['saving'], 'sent' => $T['sent'], 'err' => $T['err']], JSON_UNESCAPED_UNICODE); ?>;
  var tok = <?php echo wp_json_encode($tok); ?>, v = <?php echo wp_json_encode($v); ?>, st = document.getElementById('clRateSt');
  function send(extra) {
    var fd = new FormData(); fd.append('cl_rate', tok); fd.append('v', v);
    if (extra !== undefined) { fd.append('comment', extra); }
    return fetch(location.pathname + '?cl_rate=' + encodeURIComponent(tok), {method: 'POST', body: fd, credentials: 'same-origin'})
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) { throw 0; } return j; });
  }
  /* η ψήφος καταγράφεται ΜΟΝΟ από browser (όχι από σαρωτές συνδέσμων του email) */
  send().then(function () { st.textContent = '✓'; st.className = 'cl-rate-status ok'; })
        .catch(function () { st.textContent = T.err; st.className = 'cl-rate-status err'; });
  document.getElementById('clRateForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var c = document.getElementById('clRateC').value;
    send(c).then(function () { st.textContent = T.sent; st.className = 'cl-rate-status ok'; })
           .catch(function () { st.textContent = T.err; st.className = 'cl-rate-status err'; });
  });
})();
</script>
    <?php
    get_footer();
    exit;
}, 1);

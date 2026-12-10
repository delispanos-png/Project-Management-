<?php
/**
 * Plugin Name: CloudOn — φόρμα νέου αιτήματος
 * Description: Διάταξη, εμφάνιση και ελληνικά κείμενα της φόρμας tickets του Awesome Support (cloudon.gr/submit-ticket).
 *
 * Πηγή: my.cloudon.gr/modules/addons/cloudonprojects/wp/cloudon-ticket-form.php → mu-plugins (αντιγραφή).
 * ΜΟΝΟ εμφάνιση: οι τιμές που υποβάλλονται (ids όρων) δεν αλλάζουν, άρα ούτε η γέφυρα προς WHMCS.
 *
 * Διάταξη (10/12/2026, απόφαση χρήστη): Προϊόν · Τμήμα · Προτεραιότητα σε μία σειρά πάνω,
 * από κάτω Θέμα, Περιγραφή, Συνημμένα, Υποβολή.
 */
defined('ABSPATH') || exit;

/** Γλώσσα όπως την αποφασίζει το ΘΕΜΑ (cloudon_lang: ελληνικά, αγγλικά κάτω από /en/) — ΟΧΙ το WPML,
    που έχει προεπιλογή «en» και θα έβγαζε αγγλικά στην ελληνική σελίδα. */
function cloudon_tf_el()
{
    if (function_exists('cloudon_lang')) { return cloudon_lang() !== 'en'; }
    return strpos((string) ($_SERVER['REQUEST_URI'] ?? ''), '/en/') !== 0;
}

function cloudon_tf_front()
{
    return !is_admin() && !(defined('REST_REQUEST') && REST_REQUEST) && !wp_doing_cron() && !wp_doing_ajax();
}

/* Σειρά πεδίων: τα τρία «σε ποιον/τι/πόσο» πρώτα. Το AS ταξινομεί κατά order (θέμα -2, περιγραφή -1). */
add_filter('wpas_add_field', function ($o) {
    $n = $o['name'] ?? '';
    if ($n === 'product')         { $o['args']['order'] = -5; $o['args']['desc'] = ''; }
    if ($n === 'department')      { $o['args']['order'] = -4; }
    if ($n === 'ticket_priority') { $o['args']['order'] = -3; }
    return $o;
}, 30);

/* Τμήμα & προτεραιότητα: ελληνικά ονόματα και λογική σειρά ΜΟΝΟ στη δημόσια φόρμα.
   Κλειδί = term_id (ids του cloudon.gr). Στο wp-admin και στη γέφυρα (REST) μένουν όπως είναι. */
const CLOUDON_TF_TERMS = [
    21 => [1, 'Τεχνική υποστήριξη', 'Technical Support'],
    23 => [2, 'Λογιστήριο', 'Accounting'],
    22 => [3, 'Πωλήσεις', 'Sales'],
    40 => [1, 'Κανονική', 'Normal'],
    55 => [2, 'Μεσαία', 'Medium'],
    54 => [3, 'Επείγουσα — σταμάτησε η δουλειά', 'Urgent — work has stopped'],
];

add_filter('get_terms', function ($terms, $taxonomies, $args) {
    if (!cloudon_tf_front() || !is_array($terms) || !empty($args['object_ids'])) { return $terms; }
    if (!array_intersect(['department', 'ticket_priority'], (array) $taxonomies)) { return $terms; }
    $el = cloudon_tf_el();
    foreach ($terms as $i => $t) {
        if (!is_object($t) || !isset(CLOUDON_TF_TERMS[$t->term_id])) { continue; }
        $c = clone $t;                                    // ποτέ αλλαγή στο αντικείμενο της cache
        $c->name = CLOUDON_TF_TERMS[$t->term_id][$el ? 1 : 2];
        $terms[$i] = $c;
    }
    return $terms;
}, 30, 3);

/* Το AS ταξινομεί με το term meta «term_order» αν υπάρχει — το δίνουμε χωρίς εγγραφή στη βάση. */
add_filter('get_term_metadata', function ($v, $id, $key) {
    if ($key === 'term_order' && isset(CLOUDON_TF_TERMS[$id]) && cloudon_tf_front()) { return [CLOUDON_TF_TERMS[$id][0]]; }
    return $v;
}, 30, 3);

add_filter('gettext', function ($t, $orig, $domain) {
    if ($domain !== 'awesome-support') { return $t; }
    $el = cloudon_tf_el();
    switch ($orig) {
        case 'Logout': return $el ? 'Αποσύνδεση' : $t;
        case 'Please select': return $el ? 'Επιλέξτε…' : 'Please select…';
        case 'You can upload up to %1$d files (maximum %2$d MB each) of the following types: %3$s':
            return $el ? 'Έως %1$d αρχεία, μέχρι %2$d MB το καθένα — εικόνες, PDF, έγγραφα Office, ήχος/βίντεο, ZIP.'
                       : 'Up to %1$d files, %2$d MB each — images, PDF, Office documents, audio/video, ZIP.';
    }
    return $t;
}, 30, 3);

/* Editor περιγραφής: καθαρό περιεχόμενο, χωρίς γραμμή κατάστασης, με placeholder. */
add_filter('tiny_mce_before_init', function ($init, $id) {
    if ($id !== 'wpas-message' || is_admin()) { return $init; }
    $init['statusbar'] = false;
    $init['content_style'] = 'body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:15px;line-height:1.6;'
        . 'margin:0;padding:12px 14px;color:#0B1220;background:#fff}'
        . 'body.cl-empty::before{content:attr(data-placeholder);position:absolute;left:14px;right:14px;top:12px;color:#8A98B2;pointer-events:none}'
        . 'body.cl-dark{color:#F2F6FF;background:#111726}p{margin:0 0 .7em}a{color:#2E9BFF}';
    return $init;
}, 30, 2);

function cloudon_tf_on_form_page()
{
    $p = get_queried_object();
    return $p instanceof WP_Post && has_shortcode((string) $p->post_content, 'ticket-submit');
}

add_action('wp_head', function () {
    if (!cloudon_tf_on_form_page()) { return; }
    ?>
<style id="cloudon-ticket-form">
.wpas-submit-ticket{--tf-r:12px;--tf-ring:0 0 0 4px color-mix(in srgb,var(--c-brand,#2E9BFF) 18%,transparent)}
.wpas-submit-ticket .wpas-ticket-buttons-top{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:26px}
.wpas-submit-ticket .wpas-ticket-buttons-top .wpas-btn{border:1px solid var(--c-line,#E2E9F3);background:var(--c-surface,#fff);color:var(--c-ink-2,#4C5C78);
  border-radius:var(--r-full,999px);padding:7px 14px;font-size:13px;font-weight:600;line-height:1.2;text-decoration:none;box-shadow:none;transition:.15s}
.wpas-submit-ticket .wpas-ticket-buttons-top .wpas-btn:hover{border-color:var(--c-brand,#2E9BFF);color:var(--c-brand,#2E9BFF)}
.wpas-submit-ticket .wpas-link-logout{margin-left:auto}
.wpas-submit-ticket .wpas-submission-form-inside-after-subject{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px 16px;
  width:auto;max-width:none;padding:0;margin:0 0 20px}
.wpas-submit-ticket .wpas-submission-form-inside-after-subject>.wpas-form-group{grid-column:1/-1;margin:0}
.wpas-submit-ticket #wpas_product_wrapper,.wpas-submit-ticket #wpas_department_wrapper,.wpas-submit-ticket #wpas_ticket_priority_wrapper{grid-column:auto}
.wpas-submit-ticket #wpas_warningmessage_wrapper{display:none}
.wpas-submit-ticket #wpas_title_wrapper{padding-top:20px;border-top:1px solid var(--c-line,#E2E9F3)}
.wpas-submit-ticket .wpas-form-group>label{display:block;margin:0 0 7px;font-size:13px;font-weight:700;letter-spacing:.01em;color:var(--c-ink,#0B1220)}
.wpas-submit-ticket .wpas-form-group:has([required])>label::after{content:" *";color:var(--c-bad,#FF5A5F)}
.wpas-submit-ticket .wpas-form-control:not(textarea){width:100%;height:auto;min-height:48px;line-height:1.4;padding:12px 14px;font-size:15px;
  color:var(--c-ink,#0B1220);background-color:var(--c-surface,#fff);border:1px solid var(--c-line,#E2E9F3);border-radius:var(--tf-r);
  box-shadow:var(--sh-1,none);transition:border-color .15s,box-shadow .15s}
.wpas-submit-ticket select.wpas-form-control{appearance:none;-webkit-appearance:none;padding-right:42px;cursor:pointer;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%238A98B2' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat:no-repeat;background-position:right 16px center}
.wpas-submit-ticket select.wpas-form-control:invalid{color:var(--c-ink-3,#5E6D86)}
.wpas-submit-ticket .wpas-form-control:hover{border-color:color-mix(in srgb,var(--c-brand,#2E9BFF) 45%,var(--c-line,#E2E9F3))}
.wpas-submit-ticket .wpas-form-control:focus{outline:0;border-color:var(--c-brand,#2E9BFF);box-shadow:var(--tf-ring)}
.wpas-submit-ticket .wpas-form-control::placeholder{color:var(--c-ink-3,#8A98B2)}
/* editor */
.wpas-submit-ticket .wp-editor-wrap,.wpas-submit-ticket .wpas-submit-ticket-wysiwyg{border:0!important;background:transparent!important}
.wpas-submit-ticket .wp-editor-container{border:1px solid var(--c-line,#E2E9F3)!important;border-radius:var(--tf-r);overflow:hidden;
  background:var(--c-surface,#fff);transition:border-color .15s,box-shadow .15s}
.wpas-submit-ticket .wp-editor-container:focus-within{border-color:var(--c-brand,#2E9BFF)!important;box-shadow:var(--tf-ring)}
.wpas-submit-ticket .mce-tinymce,.wpas-submit-ticket .mce-panel{border:0!important;box-shadow:none!important;background:transparent!important}
.wpas-submit-ticket .mce-toolbar-grp{background:var(--c-surface-2,#F2F6FC)!important;border:0!important;border-bottom:1px solid var(--c-line,#E2E9F3)!important;padding:6px 8px!important}
.wpas-submit-ticket .mce-toolbar .mce-btn-group{padding:0 4px!important;margin:0!important;border:0!important}
.wpas-submit-ticket .mce-toolbar .mce-btn-group+.mce-btn-group{border-left:1px solid var(--c-line,#E2E9F3)!important;margin-left:4px!important;padding-left:8px!important}
.wpas-submit-ticket .mce-btn{background:transparent!important;border:0!important;box-shadow:none!important;border-radius:8px!important;margin:0 1px!important}
.wpas-submit-ticket .mce-btn button{background:transparent!important;border:0!important;box-shadow:none!important;border-radius:8px!important;
  width:34px!important;height:34px!important;min-height:0!important;padding:0!important;margin:0!important;display:flex!important;align-items:center;justify-content:center;transform:none!important}
.wpas-submit-ticket .mce-btn .mce-ico{color:var(--c-ink-2,#4C5C78)!important;font-size:18px!important;width:18px!important;height:18px!important;line-height:18px!important}
.wpas-submit-ticket .mce-btn:hover{background:var(--c-surface,#fff)!important;box-shadow:var(--sh-1)!important}
.wpas-submit-ticket .mce-btn:hover .mce-ico,.wpas-submit-ticket .mce-btn.mce-active .mce-ico{color:var(--c-brand,#2E9BFF)!important}
.wpas-submit-ticket .mce-btn.mce-active{background:color-mix(in srgb,var(--c-brand,#2E9BFF) 14%,transparent)!important}
.wpas-submit-ticket .mce-edit-area{border:0!important}
.wpas-submit-ticket .mce-edit-area iframe{min-height:220px}
/* συνημμένα */
.wpas-submit-ticket #wpas_files_wrapper{margin:0 0 24px}
.wpas-submit-ticket .dropzone{border:1.5px dashed color-mix(in srgb,var(--c-brand,#2E9BFF) 35%,var(--c-line,#E2E9F3))!important;border-radius:14px!important;
  background:var(--c-surface-2,#F2F6FC)!important;min-height:0!important;padding:22px 16px!important;cursor:pointer;transition:.15s}
.wpas-submit-ticket .dropzone:hover,.wpas-submit-ticket .dropzone.dz-drag-hover{border-color:var(--c-brand,#2E9BFF)!important;background:color-mix(in srgb,var(--c-brand,#2E9BFF) 7%,var(--c-surface,#fff))!important}
.wpas-submit-ticket .dropzone .dz-message{margin:0!important;color:var(--c-ink-2,#4C5C78);font-size:14px;display:flex;align-items:center;justify-content:center;gap:10px}
.wpas-submit-ticket .dropzone .dz-message::before{content:"";width:22px;height:22px;flex:none;background:var(--c-brand,#2E9BFF);
  -webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48'/%3E%3C/svg%3E") center/contain no-repeat;
  mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48'/%3E%3C/svg%3E") center/contain no-repeat}
.wpas-submit-ticket .dropzone .dz-message b{color:var(--c-brand,#2E9BFF)}
.wpas-submit-ticket .wpas-help-block{margin:8px 0 0;font-size:12.5px;color:var(--c-ink-3,#5E6D86)}
/* υποβολή */
.wpas-submit-ticket button[name="wpas-submit"]{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:var(--r-full,999px);
  padding:14px 30px;font-size:15px;font-weight:700;color:#fff;background:var(--g-brand,linear-gradient(135deg,#2E9BFF,#12B5AC));
  box-shadow:0 8px 22px color-mix(in srgb,var(--c-brand,#2E9BFF) 35%,transparent);cursor:pointer;transition:transform .15s,box-shadow .15s}
.wpas-submit-ticket button[name="wpas-submit"]::after{content:"→";font-size:17px;line-height:1}
.wpas-submit-ticket button[name="wpas-submit"]:hover{transform:translateY(-1px);box-shadow:0 12px 28px color-mix(in srgb,var(--c-brand,#2E9BFF) 45%,transparent)}
@media (max-width:760px){
  .wpas-submit-ticket .wpas-submission-form-inside-after-subject{grid-template-columns:1fr;gap:16px}
  .wpas-submit-ticket button[name="wpas-submit"]{width:100%;justify-content:center}
  .wpas-submit-ticket .mce-btn button{width:30px!important;height:32px!important}
  .wpas-submit-ticket .mce-toolbar .mce-btn-group{padding:0 2px!important}
  .wpas-submit-ticket .mce-toolbar .mce-btn-group+.mce-btn-group{margin-left:2px!important;padding-left:4px!important}
  .wpas-submit-ticket .mce-toolbar-grp{padding:4px!important}
}
</style>
    <?php
}, 99);

add_action('wp_footer', function () {
    if (!cloudon_tf_on_form_page()) { return; }
    $el = cloudon_tf_el();
    $L = $el
        ? ['title' => 'π.χ. Δεν εκτυπώνονται οι συνταγές από το PharmacyOne',
           'msg' => 'Περιγράψτε τι συμβαίνει: τι κάνατε, τι εμφανίστηκε στην οθόνη, από πότε…',
           'drop' => 'Σύρετε αρχεία εδώ ή <b>πατήστε για επιλογή</b>', 'privacy' => 'Απόρρητο']
        : ['title' => 'e.g. Prescriptions do not print from PharmacyOne',
           'msg' => 'Describe what happens: what you did, what appeared on screen, since when…',
           'drop' => 'Drop files here or <b>click to choose</b>', 'privacy' => 'Privacy'];
    ?>
<script id="cloudon-ticket-form-js">
(function () {
  var L = <?php echo wp_json_encode($L, JSON_UNESCAPED_UNICODE); ?>;
  function pre(id, val) { var s = document.getElementById(id); if (s && !s.value && s.querySelector('option[value="' + val + '"]')) { s.value = val; } }
  function boot() {
    var f = document.getElementById('wpas-new-ticket'); if (!f) { return; }
    pre('wpas_department', '21');            /* Τεχνική υποστήριξη — 92% των αιτημάτων */
    pre('wpas_ticket_priority', '40');       /* Κανονική */
    var t = document.getElementById('wpas_title'); if (t && !t.placeholder) { t.placeholder = L.title; }
    var ta = document.getElementById('wpas-message'); if (ta && !ta.placeholder) { ta.placeholder = L.msg; }
    document.querySelectorAll('.wpas-submit-ticket .wpas-btn').forEach(function (b) {
      if (b.textContent.trim() === 'Privacy') { b.textContent = L.privacy; }
    });
    var dz = function () { var m = document.querySelector('.wpas-submit-ticket .dz-message span'); if (m && m.getAttribute('data-cl') !== '1') { m.innerHTML = L.drop; m.setAttribute('data-cl', '1'); } };
    dz(); setTimeout(dz, 800);
  }
  /* Editor: placeholder + χρώματα ανάλογα με το θέμα (φωτεινό/σκούρο) */
  function wireMce(ed) {
    if (!ed || ed.id !== 'wpas-message') { return; }
    var body = function () { return ed.getBody && ed.getBody(); };
    var sync = function () {
      var b = body(); if (!b) { return; }
      b.setAttribute('data-placeholder', L.msg);
      var txt = (b.textContent || '').trim();
      b.classList.toggle('cl-empty', !txt && !b.querySelector('img,li,hr'));
      b.classList.toggle('cl-dark', document.documentElement.getAttribute('data-theme') === 'dark');
    };
    ed.on('init keyup change SetContent input focus blur NodeChange', sync);
    new MutationObserver(sync).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
    sync();
  }
  if (window.tinymce) {
    if (tinymce.get('wpas-message')) { wireMce(tinymce.get('wpas-message')); }
    tinymce.on('AddEditor', function (e) { wireMce(e.editor); });
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();
</script>
    <?php
}, 99);

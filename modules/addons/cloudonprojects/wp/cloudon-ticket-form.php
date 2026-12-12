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

/* Ίδια ονόματα και στις στήλες Τμήμα/Προτεραιότητα της λίστας «Τα αιτήματά μου» και της κεφαλίδας αιτήματος. */
add_filter('get_the_terms', function ($terms, $postId, $tax) {
    if (!cloudon_tf_front() || !is_array($terms) || !in_array($tax, ['department', 'ticket_priority'], true)) { return $terms; }
    $el = cloudon_tf_el();
    foreach ($terms as $i => $t) {
        if (is_object($t) && isset(CLOUDON_TF_TERMS[$t->term_id])) {
            $c = clone $t; $c->name = explode(' — ', CLOUDON_TF_TERMS[$t->term_id][$el ? 1 : 2])[0]; $terms[$i] = $c;   // σύντομο
        }
    }
    return $terms;
}, 30, 3);

/* Ημερομηνία αιτήματος στο front-end: 10/12/2026 14:05 αντί για «December 10, 2026». */
add_filter('get_the_date', function ($d, $fmt, $post) {
    $post = get_post($post);
    if (!$post || $post->post_type !== 'ticket' || !cloudon_tf_front()) { return $d; }
    if ($fmt === get_option('time_format')) { return wp_date('H:i', get_post_timestamp($post)); }
    if ($fmt !== '' && $fmt !== get_option('date_format')) { return $d; }        // μηχανικές μορφές (datetime=…) ως έχουν
    return wp_date(cloudon_tf_el() ? 'd/m/Y' : 'M j, Y', get_post_timestamp($post));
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
        case 'Open a ticket': return $el ? 'Νέο αίτημα' : $t;
        case 'Any status': return $el ? 'Όλες οι καταστάσεις' : $t;
        case 'Search tickets...': return $el ? 'Αναζήτηση αιτημάτων…' : $t;
        case 'Clear Filter': return $el ? 'Καθαρισμός' : $t;
        case 'Title': return ($el && cloudon_tf_front()) ? 'Τίτλος' : $t;
        case 'Please select': return $el ? 'Επιλέξτε…' : 'Please select…';
        case 'You can upload up to %1$d files (maximum %2$d MB each) of the following types: %3$s':
            return $el ? 'Έως %1$d αρχεία, μέχρι %2$d MB το καθένα — εικόνες, PDF, έγγραφα Office, βίντεο, ZIP. Στιγμιότυπο οθόνης: πατήστε Ctrl+V οπουδήποτε στη φόρμα.'
                       : 'Up to %1$d files, %2$d MB each — images, PDF, Office documents, video, ZIP. Screenshot: press Ctrl+V anywhere in the form.';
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
.wpas-submit-ticket .cl-tf-dup{grid-column:1/-1;padding:12px 16px;border-radius:12px;font-size:14px;line-height:1.5;
  background:color-mix(in srgb,#f59e0b 10%,var(--c-surface,#fff));border:1px solid color-mix(in srgb,#f59e0b 40%,var(--c-line,#E2E9F3));color:var(--c-ink,#0B1220)}
.wpas-submit-ticket .cl-tf-dup ul{margin:6px 0;padding-left:18px}
.wpas-submit-ticket .cl-tf-dup li span{color:var(--c-ink-3,#5E6D86);font-size:12.5px}
.wpas-submit-ticket .cl-tf-dup small{color:var(--c-ink-2,#4C5C78)}
.cl-tf-toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,20px);opacity:0;z-index:99999;background:#0B1220;color:#fff;
  padding:10px 18px;border-radius:999px;font-size:14px;box-shadow:0 10px 30px rgba(0,0,0,.25);transition:.25s}
.cl-tf-toast.on{opacity:1;transform:translate(-50%,0)}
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
           'drop' => 'Σύρετε αρχεία εδώ ή <b>πατήστε για επιλογή</b>', 'privacy' => 'Απόρρητο',
           'dup1' => 'Έχετε ήδη ανοιχτό αίτημα για', 'dupN' => 'Έχετε ήδη ανοιχτά αιτήματα για',
           'dupHint' => 'Αν αφορά το ίδιο θέμα, απαντήστε εκεί — έτσι δεν ξεκινά από την αρχή.', 'pasted' => 'Το στιγμιότυπο προστέθηκε στα συνημμένα',
           'dz' => ['dictRemoveFile' => 'Αφαίρεση', 'dictCancelUpload' => 'Ακύρωση', 'dictFileTooBig' => 'Το αρχείο είναι πολύ μεγάλο ({{filesize}} MB) — έως {{maxFilesize}} MB.',
                    'dictInvalidFileType' => 'Αυτός ο τύπος αρχείου δεν επιτρέπεται.', 'dictMaxFilesExceeded' => 'Έχετε φτάσει το μέγιστο πλήθος αρχείων.',
                    'dictResponseError' => 'Το ανέβασμα απέτυχε — δοκιμάστε ξανά.']]
        : ['title' => 'e.g. Prescriptions do not print from PharmacyOne',
           'msg' => 'Describe what happens: what you did, what appeared on screen, since when…',
           'drop' => 'Drop files here or <b>click to choose</b>', 'privacy' => 'Privacy',
           'dup1' => 'You already have an open request for', 'dupN' => 'You already have open requests for',
           'dupHint' => 'If it is the same issue, reply there — so it does not start from scratch.', 'pasted' => 'Screenshot added to attachments'];
    $L['open'] = cloudon_tf_open_tickets();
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
    var dz = function () {
      var m = document.querySelector('.wpas-submit-ticket .dz-message span'); if (m && m.getAttribute('data-cl') !== '1') { m.innerHTML = L.drop; m.setAttribute('data-cl', '1'); }
      var zone = document.getElementById('dropzone-files');
      if (zone && zone.dropzone && L.dz) { Object.assign(zone.dropzone.options, L.dz); }
    };
    dz(); setTimeout(dz, 800);
    f.addEventListener('paste', onPaste);
    var ps = document.getElementById('wpas_product');
    if (ps) { ps.addEventListener('change', dup); dup(); }
  }
  /* Επικόλληση στιγμιότυπου ΟΠΟΥΔΗΠΟΤΕ στη φόρμα (το AS το δέχεται μόνο με το ποντίκι πάνω στη ζώνη). */
  function addFiles(items) {
    var zone = document.getElementById('dropzone-files'), dzi = zone && zone.dropzone, n = 0;
    if (!dzi || zone.classList.contains('wpas-mouse-hover')) { return 0; }      /* εκεί το χειρίζεται ήδη το AS */
    for (var k = 0; k < items.length; k++) {                                    /* κείμενο (π.χ. από Word/Excel) → κανονική επικόλληση */
      if (items[k].kind === 'string' && /^text\/(plain|html)/.test(items[k].type)) { return 0; }
    }
    for (var i = 0; i < items.length; i++) {
      if (items[i].kind === 'file') {
        var fl = items[i].getAsFile();
        if (fl) {
          if (!fl.name || fl.name === 'image.png') {
            var ext = (fl.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
            var d = new Date(), z2 = function (x) { return ('0' + x).slice(-2); };
            var ts = d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate()) + '-' + z2(d.getHours()) + z2(d.getMinutes()) + z2(d.getSeconds());
            try { fl = new File([fl], 'stigmiotypo-' + ts + '.' + ext, {type: fl.type}); } catch (e) {}
          }
          dzi.addFile(fl); n++;
        }
      }
    }
    if (n) { toast(L.pasted); }
    return n;
  }
  function onPaste(e) {
    var cd = e.clipboardData || (e.originalEvent && e.originalEvent.clipboardData);
    if (cd && addFiles(cd.items || [])) { e.preventDefault(); }
  }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'cl-tf-toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.classList.add('on'); }, 10);
    setTimeout(function () { t.classList.remove('on'); setTimeout(function () { t.remove(); }, 300); }, 2600);
  }
  /* Ανοιχτό αίτημα για το ίδιο προϊόν → υπενθύμιση (όχι εμπόδιο) */
  function esc(x) { var d = document.createElement('div'); d.textContent = x; return d.innerHTML; }
  function dup() {
    var ps = document.getElementById('wpas_product'), box = document.getElementById('cl-tf-dup');
    var list = (L.open || []).filter(function (o) { return ps.value && o.terms.indexOf(+ps.value) >= 0; });
    if (!list.length) { if (box) { box.remove(); } return; }
    if (!box) {
      box = document.createElement('div'); box.id = 'cl-tf-dup'; box.className = 'cl-tf-dup';
      var after = document.getElementById('wpas_ticket_priority_wrapper') || ps.closest('.wpas-form-group');
      after.parentNode.insertBefore(box, after.nextSibling);
    }
    var name = ps.options[ps.selectedIndex].text;
    box.innerHTML = '<b>' + esc(list.length > 1 ? L.dupN : L.dup1) + ' ' + esc(name) + ':</b><ul>' +
      list.slice(0, 3).map(function (o) {
        return '<li><a href="' + esc(o.url) + '">' + esc(o.title) + '</a> <span>#' + o.id + ' · ' + esc(o.date) + ' · ' + esc(o.state) + '</span></li>';
      }).join('') + '</ul><small>' + esc(L.dupHint) + '</small>';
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
    ed.on('paste', function (e) { var cd = e.clipboardData; if (cd && addFiles(cd.items || [])) { e.preventDefault(); } });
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

/* ───────────── Κατάσταση για τον πελάτη (10/12/2026) ─────────────
   Τέσσερις λέξεις αντί για τις ~15 εσωτερικές καταστάσεις του Awesome Support. Πηγή: το WHMCS μέσω της
   γέφυρας (meta _cloudon_state)· για αιτήματα που δεν πέρασαν από τη γέφυρα, από το ίδιο το WP. */
function cloudon_tf_state($postId)
{
    $st = (string) get_post_meta($postId, '_cloudon_state', true);
    if ($st !== '') { return $st; }
    if (function_exists('wpas_get_ticket_status') && wpas_get_ticket_status($postId) === 'closed') { return 'done'; }
    $last = get_posts(['post_type' => 'ticket_reply', 'post_parent' => $postId, 'post_status' => ['read', 'unread'],
        'numberposts' => 1, 'orderby' => 'ID', 'order' => 'DESC']);
    if (!$last) { return 'received'; }
    return ((int) $last[0]->post_author === (int) get_post_field('post_author', $postId)) ? 'progress' : 'waiting';
}

function cloudon_tf_state_label($st)
{
    $el = cloudon_tf_el();
    $L = ['received' => [$el ? 'Ελήφθη' : 'Received', '#2E9BFF'],
          'progress' => [$el ? 'Σε εξέλιξη' : 'In progress', '#8B5CF6'],
          'waiting'  => [$el ? 'Περιμένουμε εσάς' : 'Waiting for you', '#E08A00'],
          'done'     => [$el ? 'Ολοκληρώθηκε' : 'Resolved', '#10B981']];
    return $L[$st] ?? $L['progress'];
}

function cloudon_tf_status($name, $postId)
{
    [$label, $color] = cloudon_tf_state_label(cloudon_tf_state($postId));
    echo '<span class="wpas-label cl-state" style="--st:' . esc_attr($color) . '">' . esc_html($label) . '</span>';
}

/* Μόνο στο front-end: λίστα «Τα αιτήματά μου» και κεφαλίδα του αιτήματος. Το wp-admin μένει ως έχει. */
add_filter('wpas_tickets_list_columns', function ($cols) {
    if (!is_admin() && isset($cols['status'])) { $cols['status']['callback'] = 'cloudon_tf_status'; }
    return $cols;
}, 30);
add_filter('wpas_tickets_details_columns_callbacks', function ($cb) {
    if (!is_admin() && isset($cb['status'])) { $cb['status'] = 'cloudon_tf_status'; }
    return $cb;
}, 30);

/* «Περιμένουμε εσάς» → σαφής οδηγία πάνω από το αίτημα (ο κανόνας των 5 ημερών). */
add_action('wpas_frontend_ticket_content_before', function ($postId) {
    if (cloudon_tf_state($postId) !== 'waiting') { return; }
    $el = cloudon_tf_el();
    echo '<div class="cl-tf-wait"><b>' . esc_html($el ? 'Περιμένουμε την απάντησή σας.' : 'We are waiting for your reply.') . '</b> '
        . esc_html($el ? 'Απαντήστε παρακάτω για να συνεχίσουμε. Χωρίς απάντηση σε 5 ημέρες το αίτημα κλείνει αυτόματα — αν χρειαστεί, απαντάτε και ανοίγει ξανά.'
                       : 'Reply below so we can continue. Without a reply in 5 days the request closes automatically — reply any time to reopen it.')
        . '</div>';
}, 5);

/* Ανοιχτά αιτήματα του πελάτη (για την υπενθύμιση διπλού αιτήματος στη φόρμα). */
function cloudon_tf_open_tickets()
{
    $uid = get_current_user_id();
    if (!$uid) { return []; }
    $out = [];
    foreach (get_posts(['post_type' => 'ticket', 'author' => $uid, 'post_status' => 'any', 'numberposts' => 30,
            'meta_key' => '_wpas_status', 'meta_value' => 'open', 'orderby' => 'ID', 'order' => 'DESC']) as $p) {
        $terms = wp_get_post_terms($p->ID, 'product', ['fields' => 'ids']);
        if (is_wp_error($terms) || !$terms) { continue; }
        $out[] = ['id' => (int) $p->ID, 'title' => html_entity_decode(get_the_title($p), ENT_QUOTES, 'UTF-8'), 'url' => get_permalink($p),
                  'date' => get_the_date('d/m/Y', $p), 'terms' => array_map('intval', $terms),
                  'state' => cloudon_tf_state_label(cloudon_tf_state($p->ID))[0]];
    }
    return $out;
}

/* Στυλ κατάστασης/οδηγίας σε ΟΛΕΣ τις σελίδες πελάτη του ticketing (λίστα, αίτημα, φόρμα). */
add_action('wp_head', function () {
    $q = get_queried_object();
    $isTicket = is_singular('ticket');
    $isPage = $q instanceof WP_Post && preg_match('/\[(ticket-submit|tickets)\b/', (string) $q->post_content);
    if (!$isTicket && !$isPage) { return; }
    echo '<style id="cloudon-ticket-states">'
       . '.wpas-label.cl-state{display:inline-flex;align-items:center;gap:6px;background:color-mix(in srgb,var(--st) 13%,transparent)!important;'
       . 'color:color-mix(in srgb,var(--st) 80%,var(--c-ink,#0B1220))!important;border:1px solid color-mix(in srgb,var(--st) 35%,transparent);'
       . 'border-radius:999px;padding:3px 10px 3px 8px;font-size:12.5px;font-weight:700;white-space:nowrap;line-height:1.4}'
       . '.wpas-label.cl-state::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--st)}'
       . '.wpas .wpas-ticket-buttons-top{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:22px}'
       . '.wpas .wpas-ticket-buttons-top .wpas-btn{border:1px solid var(--c-line,#E2E9F3);background:var(--c-surface,#fff);color:var(--c-ink-2,#4C5C78);'
       . 'border-radius:999px;padding:7px 14px;font-size:13px;font-weight:600;line-height:1.2;text-decoration:none;box-shadow:none;transition:.15s}'
       . '.wpas .wpas-ticket-buttons-top .wpas-btn:hover{border-color:var(--c-brand,#2E9BFF);color:var(--c-brand,#2E9BFF)}'
       . '.wpas .wpas-ticket-buttons-top .wpas-link-logout{margin-left:auto}'
       . '#wpas_ticketlist_filters .wpas-form-control{min-height:44px;height:auto;border-radius:12px;border:1px solid var(--c-line,#E2E9F3);'
       . 'background-color:var(--c-surface,#fff);color:var(--c-ink,#0B1220);font-size:14.5px;padding:10px 14px}'
       . '#wpas_ticketlist_filters .wpas-form-control:focus{outline:0;border-color:var(--c-brand,#2E9BFF);box-shadow:0 0 0 4px color-mix(in srgb,var(--c-brand,#2E9BFF) 18%,transparent)}'
       . '.cl-tf-wait{margin:0 0 18px;padding:14px 16px;border-radius:12px;font-size:14.5px;line-height:1.55;color:var(--c-ink,#0B1220);'
       . 'background:color-mix(in srgb,#E08A00 10%,var(--c-surface,#fff));border:1px solid color-mix(in srgb,#E08A00 40%,var(--c-line,#E2E9F3))}'
       . '</style>';
}, 98);

/* «Privacy» (όνομα από ρύθμιση του AS, όχι μετάφραση) → «Απόρρητο» σε λίστα και αίτημα. */
add_action('wp_footer', function () {
    $q = get_queried_object();
    if (!cloudon_tf_el() || !(is_singular('ticket') || ($q instanceof WP_Post && has_shortcode((string) $q->post_content, 'tickets')))) { return; }
    echo "<script>document.querySelectorAll('.wpas .wpas-btn').forEach(function(b){if(b.textContent.trim()==='Privacy'){b.textContent='Απόρρητο';}});</script>";
}, 99);

/* ───────────── Απομακρυσμένη βοήθεια (RustDesk) — 10/12/2026, απόφαση χρήστη ─────────────
   Κάτω από όλα τα πεδία (και τα συνημμένα), πάνω από το κουμπί υποβολής. Ο σύνδεσμος δίνει το CloudOn Remote (RustDesk) ΗΔΗ ρυθμισμένο με τον
   δικό μας server (remote.cloudon.gr + κλειδί στο όνομα αρχείου) — ο πελάτης δεν ρυθμίζει τίποτα.
   Ο κωδικός σύνδεσης ΠΟΤΕ μέσα στο αίτημα· μόνο το ID. */
const CLOUDON_TF_REMOTE_URL = 'https://remote.cloudon.gr/download/CloudOn-Remote.exe';

function cloudon_tf_remote_html()
{
    $el = cloudon_tf_el();
    $ico = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
         . '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>';
    return '<div class="cl-tf-remote">'
       . '<div class="cl-tf-remote-ico">' . $ico . '</div>'
       . '<div class="cl-tf-remote-body">'
       . '<b>' . esc_html($el ? 'Απομακρυσμένη βοήθεια' : 'Remote assistance') . '</b>'
       . '<p>' . esc_html($el
            ? 'Για να μπορεί ο τεχνικός μας να συνδεθεί στον υπολογιστή σας και να σας βοηθήσει άμεσα, προτείνουμε να κατεβάσετε και να εγκαταστήσετε το CloudOn Remote (RustDesk).'
            : 'So that our technician can connect to your computer and help you right away, we recommend downloading and installing CloudOn Remote (RustDesk).') . '</p>'
       . '<p class="cl-tf-remote-tip">' . esc_html($el
            ? 'Μετά την εγκατάσταση, γράψτε στο αίτημα τον αριθμό «ID» που εμφανίζει το πρόγραμμα. Τον κωδικό θα σας τον ζητήσει ο τεχνικός τη στιγμή της σύνδεσης — μην τον γράφετε στο αίτημα.'
            : 'After installing, write the “ID” number shown by the program in your request. The technician will ask for the password when connecting — do not write it in the request.') . '</p>'
       . '</div>'
       . '<a class="cl-tf-remote-btn" href="' . esc_url(CLOUDON_TF_REMOTE_URL) . '" rel="nofollow">'
       . '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>'
       . esc_html($el ? 'Λήψη για Windows' : 'Download for Windows') . '</a>'
       . '</div>';
}

/* ───────────── Αίτημα με email (ticket@cloudon.gr) — 11/12/2026, απόφαση χρήστη ─────────────
   Το ticket@ το διαβάζει το PM κάθε 2΄ (MailTickets): νέο email = νέο αίτημα. «Ticket #123456» /
   «Αίτημα #123456» στο θέμα = συμπλήρωση σε υπάρχον. Επιβεβαίωση φεύγει μόνο σε δηλωμένα email. */
const CLOUDON_TF_MAIL = 'ticket@cloudon.gr';

function cloudon_tf_mail_html()
{
    $el = cloudon_tf_el();
    $ico = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
         . '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/></svg>';
    $mail = '<b class="cl-tf-mail-addr">' . esc_html(CLOUDON_TF_MAIL) . '</b>';
    return '<div class="cl-tf-remote cl-tf-mail">'
       . '<div class="cl-tf-remote-ico">' . $ico . '</div>'
       . '<div class="cl-tf-remote-body">'
       . '<b>' . esc_html($el ? 'Προτιμάτε email;' : 'Prefer email?') . '</b>'
       . '<p>' . ($el
            ? 'Στείλτε email στο ' . $mail . ': στο θέμα το πρόβλημα με λίγα λόγια, στο κείμενο τι συμβαίνει (και στιγμιότυπα, αν έχετε). Γίνεται αυτόματα αίτημα σε λίγα λεπτά.'
            : 'Email ' . $mail . ': the problem in a few words as the subject, the details in the message (plus screenshots, if any). It becomes a request automatically within minutes.') . '</p>'
       . '<p class="cl-tf-remote-tip">' . esc_html($el
            ? 'Στείλτε από το email που έχετε δηλώσει σε εμάς για να πάρετε αμέσως τον αριθμό του αιτήματος. Συμπλήρωση σε υπάρχον αίτημα: γράψτε στο θέμα π.χ. «Αίτημα #123456».'
            : 'Send from the email address registered with us to get your request number right away. To add to an existing request, put e.g. “Ticket #123456” in the subject.') . '</p>'
       . '</div>'
       . '<a class="cl-tf-remote-btn" href="mailto:' . esc_attr(CLOUDON_TF_MAIL) . '">'
       . '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>'
       . esc_html($el ? 'Στείλτε email' : 'Send an email') . '</a>'
       . '</div>';
}

/* Τα δύο πλαίσια (RustDesk + email) ΔΙΠΛΑ-ΔΙΠΛΑ (11/12/2026): ο πελάτης τα βλέπει χωρίς να κατέβει πολύ.
   Κάτω από τα πεδία & τα συνημμένα (AS: 10), ακριβώς πάνω από την Υποβολή. */
add_action('wpas_submission_form_inside_before_submit', function () {
    echo '<div class="cl-tf-help">' . cloudon_tf_remote_html() . cloudon_tf_mail_html() . '</div>';
}, 99);

add_action('wp_head', function () {
    if (!cloudon_tf_on_form_page()) { return; }
    echo '<style id="cloudon-ticket-remote">'
       . '.cl-tf-remote{display:grid;grid-template-columns:auto 1fr auto;gap:14px;align-items:center;margin:4px 0 24px;padding:16px 18px;border-radius:14px;'
       . 'background:color-mix(in srgb,var(--c-brand,#2E9BFF) 6%,var(--c-surface,#fff));border:1px solid color-mix(in srgb,var(--c-brand,#2E9BFF) 25%,var(--c-line,#E2E9F3))}'
       . '.cl-tf-remote-ico{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;color:var(--c-brand,#2E9BFF);'
       . 'background:color-mix(in srgb,var(--c-brand,#2E9BFF) 14%,transparent)}'
       . '.cl-tf-remote-body b{display:block;font-size:15px;color:var(--c-ink,#0B1220);margin:0 0 3px}'
       . '.cl-tf-remote-body p{margin:0;font-size:13.5px;line-height:1.5;color:var(--c-ink-2,#4C5C78)}'
       . '.cl-tf-remote-body p.cl-tf-remote-tip{margin-top:6px;font-size:12.5px;color:var(--c-ink-3,#5E6D86)}'
       . '.cl-tf-remote-btn{display:inline-flex;align-items:center;gap:8px;white-space:nowrap;padding:11px 18px;border-radius:999px;font-weight:700;font-size:14px;'
       . 'text-decoration:none!important;color:var(--c-brand,#2E9BFF)!important;background:var(--c-surface,#fff);border:1.5px solid var(--c-brand,#2E9BFF);transition:.15s}'
       . '.cl-tf-remote-btn:hover{background:var(--c-brand,#2E9BFF);color:#fff!important}'
       . '.cl-tf-mail-addr{display:inline!important;font-size:inherit!important;margin:0!important;color:var(--c-brand,#2E9BFF)!important;user-select:all}'
       . '.cl-tf-help{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:4px 0 24px;align-items:stretch}'
       . '.cl-tf-help .cl-tf-remote{margin:0;grid-template-columns:auto 1fr;align-items:start;grid-template-rows:1fr auto}'
       . '.cl-tf-help .cl-tf-remote-btn{grid-column:1/-1;justify-content:center;margin-top:4px}'
       . '@media (max-width:900px){.cl-tf-help{grid-template-columns:1fr}}'
       . '@media (max-width:760px){.cl-tf-remote{grid-template-columns:auto 1fr}.cl-tf-remote-btn{grid-column:1/-1;justify-content:center}}'
       . '</style>';
}, 99);

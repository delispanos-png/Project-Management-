<?php
defined('ABSPATH') || exit;
/**
 * Plugin Name: CloudOn PM bridge (Awesome Support ↔ WHMCS / CloudOn Projects)
 * Description: Υπογεγραμμένα (HMAC) endpoints για τον συγχρονισμό των tickets του Awesome Support με το WHMCS. 10/12/2026.
 *
 * ΓΙΑΤΙ ΔΙΚΟ ΜΑΣ ΚΑΙ ΟΧΙ ΤΟ REST API ΤΟΥ AWESOME SUPPORT: εκείνο είναι κλειστό και θα
 * άνοιγε όλα τα tickets στο διαδίκτυο με κωδικούς χρηστών. Εδώ υπάρχουν ΜΟΝΟ οι 4 κινήσεις
 * που χρειάζεται ο συγχρονισμός, και δέχονται ΜΟΝΟ αιτήματα υπογεγραμμένα με το κοινό μυστικό
 * (option cloudon_pm_bridge_secret ↔ WHMCS tbladdonmodules wp_bridge_secret).
 *
 * Κινήσεις:  POST /wp-json/cloudon/v1/feed   — νέα tickets / απαντήσεις / κλεισίματα μετά από δρομείς
 *            POST /wp-json/cloudon/v1/reply  — απάντηση ως «CloudOn Support Team» (στέλνει το email του WP)
 *            POST /wp-json/cloudon/v1/close  — κλείσιμο από agent (στέλνει το email κλεισίματος)
 *            POST /wp-json/cloudon/v1/ticket — ένα ticket (για σύνδεση παλιών)
 * Όλα POST: το nginx microcache κρατά GET για λίγα δευτερόλεπτα.
 */

if (!defined('ABSPATH')) { exit; }

const CLOUDON_PM_AGENT = 1767;            // «CloudOn Support Team» — ο κοινός λογαριασμός των απαντήσεων
const CLOUDON_PM_MAX_FILE = 15728640;     // 15MB ανά συνημμένο

function cloudon_pm_auth(WP_REST_Request $r)
{
    $secret = (string) get_option('cloudon_pm_bridge_secret', '');
    if (strlen($secret) < 32) { return new WP_Error('cloudon_off', 'bridge not configured', ['status' => 503]); }
    $ts = (int) $r->get_header('x-cloudon-ts');
    $sig = (string) $r->get_header('x-cloudon-sig');
    if (!$ts || abs(time() - $ts) > 300) { return new WP_Error('cloudon_ts', 'stale', ['status' => 401]); }
    $calc = hash_hmac('sha256', $ts . '.' . $r->get_body(), $secret);
    if (!hash_equals($calc, $sig)) { return new WP_Error('cloudon_sig', 'bad signature', ['status' => 401]); }
    return true;
}

function cloudon_pm_files($parentId)
{
    $out = []; $seen = [];
    foreach (get_children(['post_parent' => (int) $parentId, 'post_type' => 'attachment', 'numberposts' => 20, 'orderby' => 'ID', 'order' => 'ASC']) as $a) {
        $path = get_attached_file($a->ID);
        if (!$path || !is_readable($path)) { continue; }
        /* Το Awesome Support γράφει ΔΥΟ εγγραφές συνημμένου για το ίδιο αρχείο σε κάθε νέο ticket
           (από Νοέμβριο 2026) — στέλνουμε το αρχείο μία φορά (11/12/2026). */
        if (isset($seen[$path])) { continue; }
        $seen[$path] = 1;
        $size = filesize($path);
        $row = ['id' => $a->ID, 'name' => basename($path), 'mime' => $a->post_mime_type, 'size' => $size];
        if ($size <= CLOUDON_PM_MAX_FILE) { $row['b64'] = base64_encode(file_get_contents($path)); }
        $out[] = $row;
    }
    return $out;
}

function cloudon_pm_terms($postId, $tax)
{
    $t = wp_get_post_terms($postId, $tax, ['fields' => 'names']);
    return (is_array($t) && $t) ? (string) $t[0] : '';
}

/** id του προϊόντος στην κύρια λίστα του PM (mod_cpm_products) — term meta cloudon_pid. */
function cloudon_pm_product_pid($postId)
{
    $t = wp_get_post_terms($postId, 'product', ['fields' => 'ids']);
    return (is_array($t) && $t) ? ((int) get_term_meta((int) $t[0], 'cloudon_pid', true) ?: null) : null;
}

/* ── Προϊόν στη φόρμα νέου αιτήματος (10/12/2026, απόφαση χρήστη) ──
   ΥΠΟΧΡΕΩΤΙΚΟ και ΠΡΩΤΟ (πριν από θέμα/περιγραφή): ο πελάτης λέει πρώτα για ποιο προϊόν και μετά τον λόγο.
   Ο έλεγχος γίνεται και στον server από το Awesome Support (check_required_fields). */
add_filter('wpas_add_field', function ($o) {
    if (($o['name'] ?? '') === 'product') {
        $o['args']['required'] = true;
        $o['args']['order'] = -3;
        $o['args']['desc'] = 'Επιλέξτε για ποιο προϊόν/υπηρεσία αφορά το αίτημα.';
    }
    return $o;
}, 20);

/* Φόρμα tickets: το AS δίνει σταθερό ύψος 34px και το θέμα padding 12px → το κείμενο κοβόταν. */
add_action('wp_head', function () {
    echo '<style id="cloudon-wpas-fix">.wpas .wpas-form-control:not(textarea){height:auto;min-height:48px;line-height:1.4}</style>';
}, 99);

add_filter('gettext', function ($t, $orig, $domain) {
    if ($domain !== 'awesome-support') { return $t; }
    if ($orig === 'The field %s is required.') { return 'Το πεδίο %s είναι υποχρεωτικό.'; }
    return $t;
}, 20, 3);

/* Η λίστα προϊόντων ακολουθεί την κύρια λίστα του PM: όσα δεν είναι σε αυτήν κρύβονται από τη φόρμα
   (μένουν στα παλιά αιτήματα)· σειρά = σειρά του PM. */
add_filter('get_terms', function ($terms, $taxonomies, $args) {
    if (is_admin() || !in_array('product', (array) $taxonomies, true) || !is_array($terms)) { return $terms; }
    if (!empty($args['object_ids']) || (defined('REST_REQUEST') && REST_REQUEST)) { return $terms; }   // προϊόν ΥΠΑΡΧΟΝΤΟΣ αιτήματος / γέφυρα: όπως είναι
    $out = [];
    foreach ($terms as $t) {
        if (!is_object($t)) { return $terms; }                       // fields=ids/names — δεν αγγίζουμε
        if (get_term_meta($t->term_id, 'cloudon_hidden', true)) { continue; }
        $out[] = $t;
    }
    usort($out, function ($a, $b) {
        return ((int) get_term_meta($a->term_id, 'cloudon_sort', true) <=> (int) get_term_meta($b->term_id, 'cloudon_sort', true))
            ?: strcmp($a->name, $b->name);
    });
    return $out;
}, 20, 3);

function cloudon_pm_user($uid)
{
    $u = get_userdata((int) $uid);
    if (!$u) { return ['id' => (int) $uid, 'email' => '', 'first' => '', 'last' => '', 'name' => '']; }
    return ['id' => (int) $u->ID, 'email' => (string) $u->user_email, 'first' => (string) $u->first_name,
        'last' => (string) $u->last_name, 'name' => (string) $u->display_name,
        'agent' => user_can($u->ID, 'edit_ticket')];
}

function cloudon_pm_ticket_row($p)
{
    return [
        'id' => (int) $p->ID, 'date' => $p->post_date, 'date_gmt' => $p->post_date_gmt,
        'title' => html_entity_decode((string) $p->post_title, ENT_QUOTES, 'UTF-8'), 'html' => (string) $p->post_content,
        'author' => cloudon_pm_user($p->post_author),
        'product' => cloudon_pm_terms($p->ID, 'product'), 'product_pid' => cloudon_pm_product_pid($p->ID),
        'department' => cloudon_pm_terms($p->ID, 'department'),
        'priority' => cloudon_pm_terms($p->ID, 'ticket_priority'), 'channel' => cloudon_pm_terms($p->ID, 'ticket_channel'),
        'state' => (string) get_post_meta($p->ID, '_wpas_status', true), 'status' => $p->post_status,
        'files' => cloudon_pm_files($p->ID),
    ];
}

add_action('rest_api_init', function () {
    $perm = 'cloudon_pm_auth';

    register_rest_route('cloudon/v1', '/feed', ['methods' => 'POST', 'permission_callback' => $perm,
        'callback' => function (WP_REST_Request $r) {
            global $wpdb;
            $j = (array) $r->get_json_params();
            $afterT = (int) ($j['after_ticket'] ?? 0);
            $afterR = (int) ($j['after_reply'] ?? 0);
            $closedSince = (string) ($j['closed_since'] ?? '');
            $lim = min(50, max(1, (int) ($j['limit'] ?? 20)));
            /* Όριο ΟΓΚΟΥ ανά δόση (συνημμένα έως 5×10MB/αίτημα από 10/12/2026): πάνω από ~40MB base64 η δόση κόβεται·
               τα υπόλοιπα έρχονται στον επόμενο γύρο (οι δρομείς του WHMCS προχωρούν μόνο όσο εισάγουν). Πάντα ≥1. */
            $budget = 40 * 1048576; $used = 0;
            $weigh = function ($files) { $n = 0; foreach ((array) $files as $f) { $n += strlen($f['b64'] ?? ''); } return $n; };
            $tickets = [];
            foreach ($wpdb->get_results($wpdb->prepare(
                "SELECT * FROM {$wpdb->posts} WHERE post_type='ticket' AND ID>%d AND post_status NOT IN ('trash','auto-draft','draft') ORDER BY ID ASC LIMIT %d", $afterT, $lim)) as $p) {
                $row = cloudon_pm_ticket_row($p);
                $w = $weigh($row['files'] ?? []);
                if ($tickets && $used + $w > $budget) { break; }
                $used += $w; $tickets[] = $row;
            }
            $replies = [];
            if ($used < $budget) foreach ($wpdb->get_results($wpdb->prepare(
                "SELECT r.*, t.post_author AS t_author FROM {$wpdb->posts} r JOIN {$wpdb->posts} t ON t.ID=r.post_parent
                 WHERE r.post_type='ticket_reply' AND r.ID>%d AND r.post_status IN ('read','unread') ORDER BY r.ID ASC LIMIT %d", $afterR, $lim * 2)) as $p) {
                $files = cloudon_pm_files($p->ID);
                $w = $weigh($files);
                if (($tickets || $replies) && $used + $w > $budget) { break; }
                $used += $w;
                $replies[] = ['id' => (int) $p->ID, 'ticket' => (int) $p->post_parent, 'date_gmt' => $p->post_date_gmt,
                    'html' => (string) $p->post_content, 'author' => cloudon_pm_user($p->post_author),
                    'customer' => ((int) $p->post_author === (int) $p->t_author), 'files' => $files];
            }
            $closed = [];
            if ($closedSince !== '') {
                $closed = array_map('intval', $wpdb->get_col($wpdb->prepare(
                    "SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key='_ticket_closed_on_gmt' AND meta_value>=%s", $closedSince)));
                $closed = array_values(array_filter($closed, function ($id) { return get_post_meta($id, '_wpas_status', true) === 'closed'; }));
            }
            return ['ok' => true, 'now_gmt' => current_time('mysql', true), 'tickets' => $tickets, 'replies' => $replies, 'closed' => $closed];
        }]);

    register_rest_route('cloudon/v1', '/ticket', ['methods' => 'POST', 'permission_callback' => $perm,
        'callback' => function (WP_REST_Request $r) {
            $p = get_post((int) ($r->get_json_params()['id'] ?? 0));
            if (!$p || $p->post_type !== 'ticket') { return new WP_Error('cloudon_nf', 'not found', ['status' => 404]); }
            $out = ['ok' => true, 'ticket' => cloudon_pm_ticket_row($p)];
            if (!empty($r->get_json_params()['replies'])) {          // όλο το ιστορικό (μαζική εισαγωγή ανοιχτών)
                $out['replies'] = [];
                foreach (get_posts(['post_type' => 'ticket_reply', 'post_parent' => $p->ID, 'post_status' => ['read', 'unread'],
                        'numberposts' => -1, 'orderby' => 'ID', 'order' => 'ASC']) as $x) {
                    $out['replies'][] = ['id' => (int) $x->ID, 'ticket' => (int) $p->ID, 'date_gmt' => $x->post_date_gmt,
                        'html' => (string) $x->post_content, 'author' => cloudon_pm_user($x->post_author),
                        'customer' => ((int) $x->post_author === (int) $p->post_author), 'files' => cloudon_pm_files($x->ID)];
                }
            }
            return $out;
        }]);

    /* Κατάσταση (open/closed) για λίστα tickets — το WP είναι ο master της κατάστασης για τα δεμένα. */
    register_rest_route('cloudon/v1', '/states', ['methods' => 'POST', 'permission_callback' => $perm,
        'callback' => function (WP_REST_Request $r) {
            $out = [];
            foreach (array_slice(array_map('intval', (array) ($r->get_json_params()['ids'] ?? [])), 0, 500) as $id) {
                $p = get_post($id);
                $out[$id] = (!$p || $p->post_type !== 'ticket' || $p->post_status === 'trash') ? 'gone' : (string) get_post_meta($id, '_wpas_status', true);
            }
            return ['ok' => true, 'states' => (object) $out];
        }]);

    /* Κύρια λίστα προϊόντων από το PM → όροι «product» (ταύτιση με term meta cloudon_pid). */
    register_rest_route('cloudon/v1', '/products', ['methods' => 'POST', 'permission_callback' => $perm,
        'callback' => function (WP_REST_Request $r) {
            $items = (array) ($r->get_json_params()['items'] ?? []);
            if (!$items) { return new WP_Error('cloudon_empty', 'empty list', ['status' => 400]); }
            /* Η κατηγορία ΑΚΟΛΟΥΘΕΙ το προϊόν του PM (cloudon_pid): αλλαγή ονόματος εκεί =
               μετονομασία εδώ, άρα και στα υπάρχοντα tickets που την έχουν (απόφαση 10/12/2026).
               Tickets ΧΩΡΙΣ προϊόν δεν αγγίζονται ποτέ. Αν δύο όροι έχουν το ίδιο pid,
               κρατιέται αυτός με τα περισσότερα tickets. */
            $byPid = []; $byName = [];
            foreach (get_terms(['taxonomy' => 'product', 'hide_empty' => false]) as $t) {
                $byName[mb_strtolower(trim($t->name))] = $t;
                $tp = (int) get_term_meta($t->term_id, 'cloudon_pid', true);
                if ($tp && (!isset($byPid[$tp]) || $t->count > $byPid[$tp]->count)) { $byPid[$tp] = $t; }
            }
            $keep = []; $made = 0; $renamed = 0; $pos = 0;
            foreach ($items as $it) {
                $pid = (int) ($it['pid'] ?? 0); $name = trim((string) ($it['name'] ?? ''));
                if (!$pid || $name === '') { continue; }
                $k = mb_strtolower($name);
                if (isset($byPid[$pid])) {
                    $tid = $byPid[$pid]->term_id;
                    if ($byPid[$pid]->name !== $name) {
                        $u = wp_update_term($tid, 'product', ['name' => $name]);
                        if (!is_wp_error($u)) { $renamed++; }
                    }
                } elseif (isset($byName[$k])) { $tid = $byName[$k]->term_id; }
                else {
                    $res = wp_insert_term($name, 'product');
                    if (is_wp_error($res)) { continue; }
                    $tid = $res['term_id']; $made++;
                }
                if (in_array((int) $tid, $keep, true)) { continue; }   // ίδιο όνομα με προηγούμενο: κρατά το πρώτο
                update_term_meta($tid, 'cloudon_pid', $pid);
                $pos += 10;
                update_term_meta($tid, 'cloudon_sort', $pos);
                update_term_meta($tid, 'term_order', $pos);      // σειρά στη φόρμα του Awesome Support
                delete_term_meta($tid, 'cloudon_hidden');
                $keep[] = (int) $tid;
            }
            $hidden = 0;
            foreach (get_terms(['taxonomy' => 'product', 'hide_empty' => false, 'fields' => 'ids']) as $tid) {
                if (!in_array((int) $tid, $keep, true)) {
                    update_term_meta($tid, 'cloudon_hidden', 1); delete_term_meta($tid, 'term_order'); $hidden++;
                }
            }
            return ['ok' => true, 'shown' => count($keep), 'created' => $made, 'renamed' => $renamed, 'hidden' => $hidden];
        }]);

    /* Κατάσταση για τον ΠΕΛΑΤΗ (received/progress/waiting/done) από το WHMCS → post meta _cloudon_state.
       Μόνο εμφάνιση στο front-end (cloudon-ticket-form.php)· δεν αγγίζει τις καταστάσεις του Awesome Support. */
    register_rest_route('cloudon/v1', '/labels', ['methods' => 'POST', 'permission_callback' => $perm,
        'callback' => function (WP_REST_Request $r) {
            $ok = ['received', 'progress', 'waiting', 'done']; $set = [];
            foreach ((array) ($r->get_json_params()['items'] ?? []) as $id => $st) {
                $p = get_post((int) $id);
                if (!$p || $p->post_type !== 'ticket' || !in_array($st, $ok, true)) { continue; }
                update_post_meta($p->ID, '_cloudon_state', $st);
                $set[] = (int) $p->ID;
            }
            return ['ok' => true, 'set' => $set];
        }]);

    /* Βαθμολογίες πελατών (cloudon-ticket-rating.php) που άλλαξαν μετά το «since» (GMT). */
    register_rest_route('cloudon/v1', '/ratings', ['methods' => 'POST', 'permission_callback' => $perm,
        'callback' => function (WP_REST_Request $r) {
            global $wpdb;
            $since = (string) ($r->get_json_params()['since'] ?? '');
            $rows = $wpdb->get_results($wpdb->prepare(
                "SELECT post_id, meta_value AS at FROM {$wpdb->postmeta} WHERE meta_key='_cloudon_rating_at' AND meta_value>%s ORDER BY meta_value ASC LIMIT 200",
                $since));
            $out = [];
            foreach ($rows as $x) {
                $out[] = ['wp_id' => (int) $x->post_id, 'at' => (string) $x->at,
                    'value' => (string) get_post_meta($x->post_id, '_cloudon_rating', true),
                    'comment' => (string) get_post_meta($x->post_id, '_cloudon_rating_comment', true)];
            }
            return ['ok' => true, 'ratings' => $out];
        }]);

    /* Ανοιχτά tickets (μαζική εισαγωγή όσων ήταν ανοιχτά πριν τη γέφυρα). */
    register_rest_route('cloudon/v1', '/open', ['methods' => 'POST', 'permission_callback' => $perm,
        'callback' => function (WP_REST_Request $r) {
            global $wpdb;
            $ids = $wpdb->get_col("SELECT p.ID FROM {$wpdb->posts} p JOIN {$wpdb->postmeta} m ON m.post_id=p.ID AND m.meta_key='_wpas_status'
                WHERE p.post_type='ticket' AND m.meta_value='open' AND p.post_status NOT IN ('trash','auto-draft','draft') ORDER BY p.ID");
            return ['ok' => true, 'ids' => array_map('intval', $ids)];
        }]);

    register_rest_route('cloudon/v1', '/reply', ['methods' => 'POST', 'permission_callback' => $perm,
        'callback' => function (WP_REST_Request $r) {
            $j = (array) $r->get_json_params();
            $tid = (int) ($j['ticket'] ?? 0);
            $p = get_post($tid);
            if (!$p || $p->post_type !== 'ticket') { return new WP_Error('cloudon_nf', 'not found', ['status' => 404]); }
            $html = (string) ($j['html'] ?? '');
            if (trim(wp_strip_all_tags($html)) === '' && empty($j['files'])) { return new WP_Error('cloudon_empty', 'empty', ['status' => 400]); }
            wp_set_current_user(CLOUDON_PM_AGENT);
            /* Η απάντηση ως ο κοινός agent → το Awesome Support στέλνει ΜΟΝΟ του το email «agent reply» στον πελάτη.
               Τα αρχεία δένονται στην απάντηση αμέσως μετά, στον φάκελο του ticket (ίδιο σχήμα με το Awesome Support). */
            $rid = wpas_add_reply(['post_content' => wp_kses_post($html), 'post_status' => 'read'], $tid, CLOUDON_PM_AGENT);
            if (!$rid || is_wp_error($rid)) { return new WP_Error('cloudon_fail', 'reply failed', ['status' => 500]); }
            $saved = 0;
            if (!empty($j['files']) && is_array($j['files'])) {
                $up = wp_upload_dir();
                $sub = '/awesome-support/ticket_' . md5($tid . NONCE_SALT);
                $dir = $up['basedir'] . $sub;
                if (!is_dir($dir)) { wp_mkdir_p($dir); }
                foreach ($j['files'] as $f) {
                    $data = base64_decode((string) ($f['b64'] ?? ''), true);
                    if ($data === false || strlen($data) > CLOUDON_PM_MAX_FILE) { continue; }
                    $name = sanitize_file_name((string) ($f['name'] ?? 'file'));
                    $name = wp_unique_filename($dir, $name);
                    if (file_put_contents($dir . '/' . $name, $data) === false) { continue; }
                    $type = wp_check_filetype($name);
                    $aid = wp_insert_attachment(['post_mime_type' => $type['type'] ?: 'application/octet-stream',
                        'post_title' => $name, 'post_status' => 'inherit', 'guid' => $up['baseurl'] . $sub . '/' . $name],
                        $dir . '/' . $name, $rid);
                    if ($aid && !is_wp_error($aid)) { $saved++; }
                }
            }
            return ['ok' => true, 'reply' => (int) $rid, 'files' => $saved];
        }]);

    register_rest_route('cloudon/v1', '/close', ['methods' => 'POST', 'permission_callback' => $perm,
        'callback' => function (WP_REST_Request $r) {
            $tid = (int) ($r->get_json_params()['ticket'] ?? 0);
            $p = get_post($tid);
            if (!$p || $p->post_type !== 'ticket') { return new WP_Error('cloudon_nf', 'not found', ['status' => 404]); }
            if (get_post_meta($tid, '_wpas_status', true) === 'closed') { return ['ok' => true, 'already' => true]; }
            wp_set_current_user(CLOUDON_PM_AGENT);
            $ok = wpas_close_ticket($tid, CLOUDON_PM_AGENT);
            return ['ok' => (bool) $ok];
        }]);

    /* Ξανάνοιγμα (το WHMCS είναι ο master της κατάστασης — απόφαση χρήστη 10/12/2026). */
    register_rest_route('cloudon/v1', '/reopen', ['methods' => 'POST', 'permission_callback' => $perm,
        'callback' => function (WP_REST_Request $r) {
            $tid = (int) ($r->get_json_params()['ticket'] ?? 0);
            $p = get_post($tid);
            if (!$p || $p->post_type !== 'ticket') { return new WP_Error('cloudon_nf', 'not found', ['status' => 404]); }
            if (get_post_meta($tid, '_wpas_status', true) !== 'closed') { return ['ok' => true, 'already' => true]; }
            wp_set_current_user(CLOUDON_PM_AGENT);
            wpas_reopen_ticket($tid);
            return ['ok' => get_post_meta($tid, '_wpas_status', true) === 'open'];
        }]);
});

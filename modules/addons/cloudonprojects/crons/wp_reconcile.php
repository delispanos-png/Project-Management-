<?php
/**
 * ΕΦΑΠΑΞ εξίσωση κατάστασης WordPress ↔ WHMCS για τα δεμένα tickets (10/12/2026).
 *   php wp_reconcile.php      → αναφορά
 *   php wp_reconcile.php go   → εκτέλεση
 */
if (PHP_SAPI !== 'cli') { exit; }
require dirname(__DIR__, 4) . '/init.php';
require_once dirname(__DIR__) . '/lib/WpTickets.php';
use WHMCS\Module\Addon\CloudonProjects\WpTickets;

$go = ($argv[1] ?? '') === 'go';
$r = WpTickets::reconcileOnce($go);
echo ($go ? 'ΕΚΤΕΛΕΣΗ' : 'ΑΝΑΦΟΡΑ'), "\n";
echo 'Κλειστά στο WP, ανοιχτά στο WHMCS → κλείνουν στο WHMCS: ', count($r['whmcs_closed']), "\n";
foreach ($r['whmcs_closed'] as $w => $t) { echo "  WP #$w ↔ WHMCS #$t\n"; }
echo 'Κλειστά στο WHMCS, ανοιχτά στο WP → κλείνουν στο WP: ', count($r['wp_closed']), "\n";
foreach ($r['wp_closed'] as $w => $t) { echo "  WP #$w ↔ WHMCS #$t\n"; }
foreach ($r['errors'] as $e) { echo "ΣΦΑΛΜΑ: $e\n"; }

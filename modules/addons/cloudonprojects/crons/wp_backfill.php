<?php
/**
 * Μαζική εισαγωγή των ΑΝΟΙΧΤΩΝ tickets του WordPress που υπήρχαν πριν τη γέφυρα (10/12/2026).
 *   php wp_backfill.php            → μόνο αναφορά (τι θα γίνει)
 *   php wp_backfill.php go         → εκτέλεση
 *   php wp_backfill.php go 90777   → ένα μόνο ticket
 */
if (PHP_SAPI !== 'cli') { exit; }
require dirname(__DIR__, 4) . '/init.php';
require_once dirname(__DIR__) . '/lib/WpTickets.php';
use WHMCS\Module\Addon\CloudonProjects\WpTickets;

$go = ($argv[1] ?? '') === 'go';
$r = WpTickets::backfill($go, (int) ($argv[2] ?? 0));
echo ($go ? 'ΕΚΤΕΛΕΣΗ' : 'ΑΝΑΦΟΡΑ'), "\n";
echo 'Δένονται σε υπάρχουσα εργασία: ', count($r['linked']), "\n";
foreach ($r['linked'] as $w => $t) { echo "  WP #$w → εργασία #$t\n"; }
echo 'Νέα εργασία (χωρίς ανάθεση): ', count($r['new']), "\n";
foreach ($r['new'] as $w => $t) { echo "  WP #$w\n"; }
echo 'ΔΕΝ εισάγονται (εργασία ήδη Ολοκληρωμένη/Ακυρωμένη): ', count($r['done_only']), "\n";
foreach ($r['done_only'] as $w => $t) { echo "  WP #$w → εργασία #" . implode(', #', $t) . "\n"; }
echo 'Ήδη συνδεδεμένα: ', $r['mapped'], "\n";
foreach ($r['errors'] as $e) { echo "ΣΦΑΛΜΑ: $e\n"; }

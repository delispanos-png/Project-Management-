<?php
/**
 * Συγχρονισμός tickets WordPress (Awesome Support) ↔ WHMCS — lib/WpTickets.php (10/12/2026).
 *
 * Cron (/etc/cron.d/cloudonprojects):
 *   *\/2 * * * *  cloudon.gr_chbouao8z8 flock -n /tmp/cpm-wp.lock …/php crons/wp_tickets.php
 * Ενεργό μόνο με τη ρύθμιση wp_sync = on. Γράφει μόνο όταν κάτι έγινε.
 */
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
define('WHMCS', true);
require __DIR__ . '/../../../../init.php';
require_once __DIR__ . '/../lib/Db.php';
require_once __DIR__ . '/../lib/WpTickets.php';

use WHMCS\Module\Addon\CloudonProjects\WpTickets;

try {
    $r = WpTickets::sync();
} catch (\Throwable $e) {
    echo '[' . date('Y-m-d H:i:s') . '] ΣΦΑΛΜΑ: ' . $e->getMessage() . "\n";
    exit(1);
}
if ($r['tickets'] || $r['in'] || $r['out'] || $r['closed_in'] || $r['closed_out'] || $r['errors']) {
    echo '[' . date('Y-m-d H:i:s') . '] νέα ' . $r['tickets'] . ' · απαντήσεις από WP ' . $r['in'] . ' · προς WP ' . $r['out']
        . ' · κλεισίματα από WP ' . $r['closed_in'] . ' · προς WP ' . $r['closed_out']
        . ($r['errors'] ? ' · σφάλματα: ' . implode(' | ', $r['errors']) : '') . "\n";
}

<?php
/**
 * Email → Tickets — lib/MailTickets.php (11/12/2026).
 * Cron (/etc/cron.d/cloudonprojects): κάθε 2΄. Ενεργό μόνο με τη ρύθμιση mailtk_on = on.
 * Γράφει στο log μόνο όταν κάτι έγινε.
 */
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
define('WHMCS', true);
require __DIR__ . '/../../../../init.php';
require_once __DIR__ . '/../lib/Db.php';
require_once __DIR__ . '/../lib/WpTickets.php';
require_once __DIR__ . '/../lib/MailTickets.php';

use WHMCS\Module\Addon\CloudonProjects\MailTickets;

try {
    $r = MailTickets::run();
} catch (\Throwable $e) {
    echo '[' . date('Y-m-d H:i:s') . '] ΣΦΑΛΜΑ: ' . $e->getMessage() . "\n";
    exit(1);
}
if ($r['ticket'] || $r['reply'] || $r['error']) {
    echo '[' . date('Y-m-d H:i:s') . '] νέα tickets ' . $r['ticket'] . ' · απαντήσεις ' . $r['reply'] . ' · αγνοήθηκαν ' . $r['skip']
        . ($r['error'] ? ' · σφάλματα: ' . implode(' | ', $r['msgs']) : '') . "\n";
}

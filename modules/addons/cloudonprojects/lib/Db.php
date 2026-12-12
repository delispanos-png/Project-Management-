<?php
/**
 * CloudOn Project Manager — data layer.
 *
 * Tables:
 *   mod_cpm_projects  — projects (linked to WHMCS client and/or support department)
 *   mod_cpm_statuses  — task statuses = Kanban columns (manageable, ordered)
 *   mod_cpm_tasks     — tasks (optionally linked to a WHMCS ticket)
 *   mod_cpm_comments  — discussion / analysis on a task
 *   mod_cpm_activity  — audit stream (who did what, when) per task
 *
 * @package WHMCS\Module\Addon\CloudonProjects
 */

namespace WHMCS\Module\Addon\CloudonProjects;

use WHMCS\Database\Capsule;

class Db
{
    /* ------------------------------------------------------------------ */
    /* Schema (1.1)                                                       */
    /* ------------------------------------------------------------------ */

    public static function install()
    {
        $s = Capsule::schema();
        require_once __DIR__ . '/Catalog.php';

        if (!$s->hasTable('mod_cpm_projects')) {
            $s->create('mod_cpm_projects', function ($t) {
                $t->increments('id');
                $t->string('kind', 10)->default('dept');       // dept=λειτουργικό | client=έργο πελάτη
                $t->decimal('budget', 10, 2)->nullable();      // προϋπολογισμός έργου €
                $t->decimal('est_hours', 7, 1)->nullable();    // εκτίμηση ωρών
                $t->date('start_date')->nullable();
                $t->date('due_date')->nullable();
                $t->integer('offer_id')->unsigned()->nullable(); // γέννηση από προσφορά
                $t->string('name', 120);
                $t->integer('clientid')->unsigned()->nullable()->index(); // WHMCS client
                $t->integer('deptid')->unsigned()->nullable()->index();   // support department
                $t->string('color', 7)->default('#0097e4');
                $t->text('descr')->nullable();
                $t->string('status', 12)->default('active');              // active | archived
                $t->tinyInteger('client_visible')->default(1);            // ορατό στο client portal (5.2)
                $t->timestamp('created_at')->nullable();
                $t->timestamp('updated_at')->nullable();
            });
        }
        if (!$s->hasColumn('mod_cpm_projects', 'client_visible')) {
            $s->table('mod_cpm_projects', function ($t) {
                $t->tinyInteger('client_visible')->default(1);
            });
        }
        if (!$s->hasColumn('mod_cpm_projects', 'parent_id')) {
            $s->table('mod_cpm_projects', function ($t) {
                $t->integer('parent_id')->unsigned()->nullable()->index(); // ιεραρχία (υπο-project)
                $t->string('pstatus', 20)->nullable();                     // Νέο|Σε εξέλιξη|Σε αναμονή|Ολοκληρωμένο
                $t->string('health', 10)->nullable();                      // green|yellow|red
            });
        }

        if (!$s->hasTable('mod_cpm_statuses')) {
            $s->create('mod_cpm_statuses', function ($t) {
                $t->increments('id');
                $t->string('title', 60);
                $t->string('color', 7)->default('#8291a9');
                $t->integer('sort')->default(0);
                $t->tinyInteger('is_done')->default(0);
            });
        }
        // seed default board columns once
        if (Capsule::table('mod_cpm_statuses')->count() === 0) {
            Capsule::table('mod_cpm_statuses')->insert([
                ['title' => 'Backlog',       'color' => '#8291a9', 'sort' => 1, 'is_done' => 0],
                ['title' => 'Σε εξέλιξη',    'color' => '#0097e4', 'sort' => 2, 'is_done' => 0],
                ['title' => 'Έλεγχος',       'color' => '#e0a020', 'sort' => 3, 'is_done' => 0],
                ['title' => 'Ολοκληρώθηκε',  'color' => '#1f9d57', 'sort' => 4, 'is_done' => 1],
            ]);
        }

        if (!$s->hasTable('mod_cpm_tasks')) {
            $s->create('mod_cpm_tasks', function ($t) {
                $t->increments('id');
                $t->integer('project_id')->unsigned()->index();
                $t->string('title', 200);
                $t->text('descr')->nullable();
                $t->integer('status_id')->unsigned()->index();
                $t->tinyInteger('priority')->default(0);                 // 0 normal, 1 high, 2 critical
                $t->integer('assignee')->unsigned()->nullable()->index(); // tbladmins.id
                $t->integer('ticketid')->unsigned()->nullable()->index(); // tbltickets.id
                $t->date('due_date')->nullable();
                $t->integer('sort')->default(0);
                $t->integer('created_by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
                $t->timestamp('updated_at')->nullable();
                $t->timestamp('completed_at')->nullable();
            });
        }

        if (!$s->hasColumn('mod_cpm_tasks', 'action_user')) {
            $s->table('mod_cpm_tasks', function ($t) {
                $t->integer('action_user')->unsigned()->nullable()->index(); // «η μπάλα»: ποιος πρέπει να κινηθεί
                $t->date('schedule_date')->nullable();                       // προγραμματισμός ημέρας (≠ deadline)
                $t->integer('type_id')->unsigned()->nullable();              // τύπος task
                $t->integer('estimate_minutes')->unsigned()->nullable();     // εκτίμηση χρόνου
            });
        }

        /* Ειδοποιήσεις αναστολής που έχουν σταλεί: ποιος πελάτης, ποιες υπηρεσίες,
           για ποια ημερομηνία και με ποιο ticket. Χωρίς αυτό δεν ξέρεις αν ο
           πελάτης προειδοποιήθηκε πριν του κόψεις υπηρεσία. */
        if (!$s->hasTable('mod_cpm_suspend_notices')) {
            $s->create('mod_cpm_suspend_notices', function ($t) {
                $t->increments('id');
                $t->integer('client_id')->unsigned()->index();
                $t->integer('ticket_id')->unsigned()->nullable();
                $t->string('services', 500)->nullable();
                $t->date('suspend_date')->nullable();
                $t->integer('admin_id')->unsigned();
                $t->timestamp('created_at')->nullable();
            });
        }

        /* «Τι γίνεται;» (check-in) από επικεφαλή προς τον άνθρωπο μιας εργασίας/έργου
           που ξεπέρασε την εκτίμηση: ζει στο mod_cpm_help (kind=checkin) και θέλει
           έργο (όταν δεν είναι εργασία) και την απάντηση «όλα καλά / θέλω βοήθεια». */
        if ($s->hasTable('mod_cpm_help')) {
            if (!$s->hasColumn('mod_cpm_help', 'project_id')) {
                $s->table('mod_cpm_help', function ($t) { $t->integer('project_id')->unsigned()->nullable()->after('task_id'); });
            }
            if (!$s->hasColumn('mod_cpm_help', 'answer')) {
                $s->table('mod_cpm_help', function ($t) { $t->string('answer', 12)->nullable(); $t->string('answer_note', 500)->nullable(); });
            }
        }

        /* Η εργασία μπορεί να δένει με συγκεκριμένη προσφορά (όχι μόνο «αφορά προσφορά»). */
        if (!$s->hasColumn('mod_cpm_tasks', 'offer_id')) {
            $s->table('mod_cpm_tasks', function ($t) { $t->integer('offer_id')->unsigned()->nullable()->index(); });
        }
        /* Απλός αριθμός/κωδικός προσφοράς που πληκτρολογείται (π.χ. CLD-2026-2600005) —
           χωρίς να «μπλέξει» ολόκληρη η προσφορά. */
        /* Εσωτερική εργασία (R&D / βελτίωση / διαδικασία) — δεν κρέμεται σε πελάτη. */
        if (!$s->hasColumn('mod_cpm_tasks', 'internal')) {
            $s->table('mod_cpm_tasks', function ($t) { $t->tinyInteger('internal')->default(0); });
        }
        if (!$s->hasColumn('mod_cpm_tasks', 'offer_ref')) {
            $s->table('mod_cpm_tasks', function ($t) { $t->string('offer_ref', 40)->nullable(); });
        }
        /* Υποεργασίες: μια εργασία μπορεί να σπάσει σε κομμάτια που ανατίθενται και
           χρονομετρούνται ΞΕΧΩΡΙΣΤΑ — σε αντίθεση με το checklist, που είναι απλή λίστα
           ελέγχων. ΕΝΑ επίπεδο μόνο (δες cnp: η υποεργασία δεν γίνεται γονιός), ώστε να
           μη φτιάχνονται δέντρα που κανείς δεν παρακολουθεί. */
        if (!$s->hasColumn('mod_cpm_tasks', 'parent_id')) {
            $s->table('mod_cpm_tasks', function ($t) { $t->unsignedInteger('parent_id')->nullable()->index(); });
        }

        /* Αντιδράσεις (👍 ✅ 👀 …) σε ενέργειες της συζήτησης μιας εργασίας. Ο κωδικός
           είναι λέξη (up/ok/eyes/…), όχι emoji — η βάση είναι utf8mb3. */
        if (!$s->hasTable('mod_cpm_check_react')) {
            $s->create('mod_cpm_check_react', function ($t) {
                $t->increments('id');
                $t->integer('check_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned();
                $t->string('code', 12);
                $t->timestamp('created_at')->nullable();
                $t->unique(['check_id', 'admin_id', 'code']);
            });
        }

        /* Υπενθυμίσεις εξόφλησης που στάλθηκαν από τα «Ανοιχτά υπόλοιπα»: σε ποιον,
           για ποια παραστατικά, πόσα χρωστούσε τότε, από ποιο κανάλι. Έτσι φαίνεται
           «ειδοποιήθηκε στις …» και δεν στέλνουμε δύο φορές την ίδια μέρα. */
        if (!$s->hasTable('mod_cpm_pay_reminders')) {
            $s->create('mod_cpm_pay_reminders', function ($t) {
                $t->increments('id');
                $t->integer('client_id')->unsigned()->index();
                $t->string('invoices', 500)->nullable();
                $t->decimal('amount', 12, 2)->default(0);
                $t->string('channel', 12)->default('email');
                $t->integer('ticket_id')->unsigned()->nullable();
                $t->integer('admin_id')->unsigned();
                $t->timestamp('created_at')->nullable();
            });
        }

        /* Τι αποφασίσαμε χειροκίνητα για κάθε υπηρεσία με ληξιπρόθεσμη οφειλή.
           Όσο ο αυτοματισμός καλύπτει μόνο ένα μέρος των υπηρεσιών, η απόφαση
           παίρνεται από άνθρωπο και πρέπει να μένει ίχνος ποιος και πότε. */
        if (!$s->hasTable('mod_cpm_suspend_actions')) {
            $s->create('mod_cpm_suspend_actions', function ($t) {
                $t->increments('id');
                $t->integer('service_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned();
                $t->string('action', 12);          // suspended | skipped | paid
                $t->string('note', 200)->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }

        /* Επικοινωνία δεμένη σε ΠΡΟΣΦΟΡΑ, όχι μόνο σε lead/πελάτη: το νήμα
           «τηλεφώνησα → έστειλα → ξαναμίλησα» ανήκει στη συγκεκριμένη προσφορά. */
        if (!$s->hasColumn('mod_cpm_interactions', 'offer_id')) {
            $s->table('mod_cpm_interactions', function ($t) {
                $t->integer('offer_id')->unsigned()->nullable()->index();
            });
        }

        /* Παρακολούθηση προσφοράς: πότε στάλθηκε, αν απάντησαν, πότε ξαναχτυπάμε.
           Τα δύο πρώτα έρχονται από το WHMCS quote όταν υπάρχει· εδώ κρατάμε και
           όσα δόθηκαν εκτός συστήματος (τηλέφωνο, email με το χέρι). */
        if (!$s->hasColumn('mod_cpm_offers', 'sent_at')) {
            $s->table('mod_cpm_offers', function ($t) {
                $t->date('sent_at')->nullable();            // πότε φύγει στον πελάτη
                $t->date('replied_at')->nullable();         // πότε απάντησε
                $t->string('reply', 12)->nullable();        // yes | no | thinking
                $t->date('followup_date')->nullable();      // πότε ξαναχτυπάμε
                $t->string('followup_note', 200)->nullable();
                $t->date('followup_done_on')->nullable();   // πότε έγινε το τελευταίο follow-up
            });
        }

        if (!$s->hasColumn('mod_cpm_projects', 'manager_id')) {
            $s->table('mod_cpm_projects', function ($t) {
                $t->integer('manager_id')->unsigned()->nullable();  // υπεύθυνος έργου (κλιμάκωση προθεσμιών)
            });
        }

        /* Ποια ειδοποίηση προθεσμίας έχει ήδη σταλεί σε ποιον. Χωρίς αυτό ο
           cron των 10΄ θα έστελνε την ίδια προειδοποίηση 144 φορές τη μέρα. */
        if (!$s->hasTable('mod_cpm_deadline_alerts')) {
            $s->create('mod_cpm_deadline_alerts', function ($t) {
                $t->increments('id');
                $t->string('kind', 12);            // task | project | sla
                $t->integer('ref_id')->unsigned();
                $t->string('level', 16);           // t-3 | t-1 | t0 | over
                $t->integer('admin_id')->unsigned();
                $t->date('sent_on');
                $t->timestamp('created_at')->nullable();
                $t->unique(['kind', 'ref_id', 'level', 'admin_id', 'sent_on'], 'cpm_dl_once');
            });
        }

        if (!$s->hasColumn('mod_cpm_tasks', 'completed_note')) {
            $s->table('mod_cpm_tasks', function ($t) {
                $t->text('completed_note')->nullable();                 // δυο λόγια για το πώς έκλεισε
                $t->integer('completed_by')->unsigned()->nullable();    // ποιος την έκλεισε
            });
        }

        /* ── Τμήμα ανά εργασία ───────────────────────────────────────────────
           Το έργο ανήκει στον ΠΕΛΑΤΗ· η κάθε εργασία του ανατίθεται σε ένα
           DEPARTMENT — πού απευθύνεται το αίτημα. Τα departments είναι
           αυτά του WHMCS (`tblticketdepartments`), τα ίδια που βλέπει ο πελάτης
           όταν ανοίγει ticket· δεν κρατάμε δεύτερο μητρώο.

           Ιστορικό: τον Αύγουστο 2026 δοκιμάστηκε ξεχωριστός πίνακας
           `mod_cpm_units`. Ήταν διπλοεγγραφή — καταργήθηκε την ίδια μέρα και οι
           αναθέσεις μεταφέρθηκαν στο `dept_id`. */
        /* ── Εργασία χωρίς έργο ──────────────────────────────────────────────
           Το «έργο» είναι δουλειά που παραδίδεται σε πελάτη. Μια εργασία από
           ticket δεν είναι μέρος έργου — ανήκει μόνο σε department. Μέχρι τώρα
           το `project_id` ήταν NOT NULL, οπότε υπήρχαν τρία ψευτο-έργα
           (Support/Sales/Accounting Department) σκέτα δοχεία. Τα καταργούμε. */
        if ($s->hasColumn('mod_cpm_tasks', 'project_id')) {
            $col = Capsule::select("SHOW COLUMNS FROM mod_cpm_tasks LIKE 'project_id'");
            if ($col && $col[0]->Null === 'NO') {
                Capsule::statement('ALTER TABLE mod_cpm_tasks MODIFY project_id INT(10) UNSIGNED NULL');
                /* Οι εργασίες των ψευτο-έργων κρατούν το department τους και
                   χάνουν το έργο· μετά τα ψευτο-έργα σβήνονται. */
                $ghosts = Capsule::table('mod_cpm_projects')->where('kind', 'dept')
                    ->whereNull('clientid')->pluck('id')->all();
                if ($ghosts) {
                    Capsule::table('mod_cpm_tasks')->whereIn('project_id', $ghosts)
                        ->update(['project_id' => null]);
                    foreach (['mod_cpm_project_members', 'mod_cpm_project_teams', 'mod_cpm_project_todos',
                                 'mod_cpm_project_shares', 'mod_cpm_snapshots', 'mod_cpm_worknote',
                                 'mod_cpm_recurring', 'mod_cpm_expenses', 'mod_cpm_fields',
                                 'mod_cpm_todos', 'mod_cpm_share_comments'] as $tb) {
                        if (Capsule::schema()->hasTable($tb)) {
                            Capsule::table($tb)->whereIn('project_id', $ghosts)->delete();
                        }
                    }
                    Capsule::table('mod_cpm_projects')->whereIn('id', $ghosts)->delete();
                }
            }
        }

        /* ── Τα «Παράπονα» πήγαν από τους Πελάτες στην Υποστήριξη (22/09/2026) ──
           Ο κανόνας είναι «ενότητα μενού = περιοχή δικαιωμάτων με το ίδιο όνομα».
           Μετονομάζουμε τα ΑΠΟΘΗΚΕΥΜΕΝΑ κλειδιά, αλλιώς όποιος είχε το δικαίωμα θα το
           έχανε σιωπηλά — η οθόνη θα εξαφανιζόταν χωρίς να το καταλάβει κανείς. */
        $cxFix = function ($v) {
            $a = array_filter(array_map('trim', explode(',', (string) $v)));
            $out = [];
            foreach ($a as $k) {
                if ($k === 'clients.complaints') { $k = 'support.complaints'; }
                elseif ($k === 'clients.complaints.edit') { $k = 'support.complaints.edit'; }
                elseif ($k === 'clients.complaints.delete') { $k = 'support.complaints.delete'; }
                if (!in_array($k, $out, true)) { $out[] = $k; }
            }
            return implode(',', $out);
        };
        if ($s->hasColumn('mod_cpm_teams', 'areas')) {
            foreach (Capsule::table('mod_cpm_teams')->get(['id', 'areas']) as $tm) {
                $nw = $cxFix($tm->areas);
                if ($nw !== (string) $tm->areas) {
                    Capsule::table('mod_cpm_teams')->where('id', $tm->id)->update(['areas' => $nw]);
                }
            }
        }
        if ($s->hasTable('mod_cpm_prefs')) {
            foreach (Capsule::table('mod_cpm_prefs')->where('pref', 'areas')->get() as $pr) {
                $nw = $cxFix($pr->value);
                if ($nw !== (string) $pr->value) {
                    Capsule::table('mod_cpm_prefs')->where('id', $pr->id)->update(['value' => $nw]);
                }
            }
        }

        /* ── Σπάσιμο του κυκλώματος «Διοίκηση» σε τρία ───────────────────────
           Ήταν όλα-ή-τίποτα: για να δώσεις KPI σε έναν project manager, έδινες
           και οικονομικά και ρυθμίσεις. Έγινε reports / finance / admin.
           Όποιος είχε το παλιό `admin` παίρνει και τα τρία, ώστε να μη χάσει
           πρόσβαση από τη μετάπτωση. */
        if ($s->hasColumn('mod_cpm_teams', 'areas')) {
            foreach (Capsule::table('mod_cpm_teams')->get(['id', 'areas']) as $tm) {
                $a = array_filter(array_map('trim', explode(',', (string) $tm->areas)));
                if (in_array('admin', $a, true) && !in_array('reports', $a, true)) {
                    $a = array_values(array_unique(array_merge($a, ['reports', 'finance'])));
                    Capsule::table('mod_cpm_teams')->where('id', $tm->id)
                        ->update(['areas' => implode(',', $a)]);
                }
            }
        }
        if ($s->hasTable('mod_cpm_prefs')) {
            foreach (Capsule::table('mod_cpm_prefs')->where('pref', 'areas')->get() as $pr) {
                $a = array_filter(array_map('trim', explode(',', (string) $pr->value)));
                if (in_array('admin', $a, true) && !in_array('reports', $a, true)) {
                    $a = array_values(array_unique(array_merge($a, ['reports', 'finance'])));
                    Capsule::table('mod_cpm_prefs')->where('id', $pr->id)
                        ->update(['value' => implode(',', $a)]);
                }
            }
        }

        /* ── Έγκριση λογιστηρίου πριν το κλείσιμο ────────────────────────────
           Εργασία με χρεώσιμο χρόνο δεν κλείνει μόνο από τον τεχνικό: αν κλείσει
           πριν το λογιστήριο δει τι θα τιμολογηθεί, ο χρόνος χάνεται σιωπηλά. */
        if (!$s->hasColumn('mod_cpm_tasks', 'billing_ok')) {
            $s->table('mod_cpm_tasks', function ($t) {
                $t->tinyInteger('billing_ok')->default(0);
                $t->integer('billing_ok_by')->unsigned()->nullable();
                $t->timestamp('billing_ok_at')->nullable();
            });
        }

        /* ── Πρότυπα υλοποίησης ──────────────────────────────────────────────
           Κάθε υλοποίηση (π.χ. «στήσιμο e-shop») έχει τα ίδια βήματα κάθε φορά.
           Τα γράφουμε ΜΙΑ φορά ως πρότυπο, με υπεύθυνο, ομάδα, εκτίμηση και
           checklist ελέγχου ανά βήμα, και τα κλωνοποιούμε σε πελάτη όταν
           ξεκινά η δουλειά. Οι ημερομηνίες μπαίνουν ως ΜΕΡΕΣ ΜΕΤΑ ΤΗΝ ΕΝΑΡΞΗ,
           ώστε το ίδιο πρότυπο να δουλεύει σε οποιαδήποτε ημερομηνία. */
        if (!$s->hasTable('mod_cpm_templates')) {
            $s->create('mod_cpm_templates', function ($t) {
                $t->increments('id');
                $t->string('name', 140);
                $t->text('descr')->nullable();
                $t->string('color', 7)->default('#0090dd');
                $t->decimal('budget', 10, 2)->nullable();       // ενδεικτικό budget έργου
                $t->tinyInteger('active')->default(1);
                $t->integer('created_by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_template_steps')) {
            $s->create('mod_cpm_template_steps', function ($t) {
                $t->increments('id');
                $t->integer('template_id')->unsigned()->index();
                $t->integer('sort')->default(0);
                $t->string('title', 200);
                $t->text('descr')->nullable();                  // λεπτομέρειες του βήματος
                $t->integer('dept_id')->unsigned()->nullable(); // ομάδα που το εκτελεί
                $t->integer('assignee')->unsigned()->nullable();// προτεινόμενος υπεύθυνος
                $t->integer('off_start')->default(0);           // ημέρες από την έναρξη
                $t->integer('off_due')->default(0);             // ημέρες → λήξη
                $t->integer('off_deadline')->nullable();        // ημέρες → σκληρό deadline
                $t->integer('est_minutes')->unsigned()->nullable();
                $t->tinyInteger('prio')->default(0);
                $t->text('checks')->nullable();                 // έλεγχοι, ένας ανά γραμμή
            });
        }
        /* Ιδιωτικές σημειώσεις του υπεύθυνου έργου — δεν τις βλέπουν οι εμπλεκόμενοι. */
        if (!$s->hasColumn('mod_cpm_projects', 'pm_notes')) {
            $s->table('mod_cpm_projects', function ($t) {
                $t->text('pm_notes')->nullable();
                $t->integer('template_id')->unsigned()->nullable();  // από ποιο πρότυπο γεννήθηκε
            });
        }

        /* ── Modules: δικά μας προϊόντα με checklist παράδοσης ─────────────────
           Ένα module είναι δικό μας προϊόν/υποδομή (PharmacyOne, e-shop, VPS
           setup…) που για να παραδοθεί σε πελάτη χρειάζεται συγκεκριμένα βήματα.
           Τα βήματα ζουν στο mod_cpm_template_steps. Το έργο ενός πελάτη
           περιλαμβάνει ΠΟΛΛΑ modules· κάθε εργασία του ξέρει από ποιο module
           προήλθε, ώστε στο έργο το checklist να ανοίγει κάτω από το module του.
           Το product_id δένει το module με το προϊόν του WHMCS που το πουλά. */
        if (!$s->hasColumn('mod_cpm_templates', 'product_id')) {
            $s->table('mod_cpm_templates', function ($t) {
                $t->integer('product_id')->unsigned()->nullable();   // tblproducts.id
                $t->string('category', 60)->nullable();               // ελεύθερη ομαδοποίηση
            });
        }
        if (!$s->hasTable('mod_cpm_project_modules')) {
            $s->create('mod_cpm_project_modules', function ($t) {
                $t->increments('id');
                $t->integer('project_id')->unsigned()->index();
                $t->integer('template_id')->unsigned();               // το module
                $t->integer('added_by')->unsigned()->nullable();
                $t->timestamp('added_at')->nullable();
                $t->unique(['project_id', 'template_id']);
            });
        }
        if (!$s->hasColumn('mod_cpm_tasks', 'module_id')) {
            $s->table('mod_cpm_tasks', function ($t) {
                $t->integer('module_id')->unsigned()->nullable();    // mod_cpm_templates.id
            });
        }

        /* ── Checklist παράδοσης του module ──────────────────────────────────
           Πέρα από τους ελέγχους κάθε βήματος, το module έχει τη ΔΙΚΗ ΤΟΥ λίστα
           ενεργειών παράδοσης (εγκατάσταση, παραμετροποίηση, διασυνδέσεις…).
           Όταν ανατεθεί σε έργο, γίνεται μία εργασία «Παράδοση: <module>» με
           αυτά ως checklist — και η εργασία ΔΕΝ κλείνει όσο μένει έστω ένα
           ατσέκαρο. Έτσι η παράδοση είναι απαιτητή, όχι προαιρετική. */
        if (!$s->hasColumn('mod_cpm_templates', 'checks')) {
            $s->table('mod_cpm_templates', function ($t) {
                $t->text('checks')->nullable();      // ένας έλεγχος ανά γραμμή
            });
        }
        if (!$s->hasColumn('mod_cpm_tasks', 'is_delivery')) {
            $s->table('mod_cpm_tasks', function ($t) {
                $t->tinyInteger('is_delivery')->default(0);
            });
        }

        /* ── Ομάδα ⇄ department (πολλά-προς-πολλά) ───────────────────────────
           Δύο διαφορετικοί άξονες που μπερδεύονταν:
             DEPARTMENT = πού απευθύνεται το αίτημα (Support / Sales / Accounting)
             ΟΜΑΔΑ      = ειδικότητα ανθρώπων (Accountants, DevOps, R&D, Analysts…)
           Ένα department εξυπηρετείται από ΠΟΛΛΕΣ ομάδες, και μία ομάδα μπορεί
           να εξυπηρετεί ΠΟΛΛΑ departments. Χωρίς αυτόν τον πίνακα η ομάδα
           αναγκαζόταν να είναι αντίγραφο του department. */
        if (!$s->hasTable('mod_cpm_team_depts')) {
            $s->create('mod_cpm_team_depts', function ($t) {
                $t->increments('id');
                $t->integer('team_id')->unsigned();
                $t->integer('dept_id')->unsigned();     // tblticketdepartments.id
                $t->unique(['team_id', 'dept_id']);
            });
        }

        /* ── Δικαιώματα μέσω ομάδας ──────────────────────────────────────────
           Ο χειριστής ανήκει σε ομάδες· η ομάδα κρατάει τα δικαιώματα σε
           κυκλώματα του προγράμματος (πωλήσεις, υποστήριξη, έργα, HR,
           διοίκηση). Έτσι η πρόσβαση ορίζεται μία φορά ανά ρόλο, όχι
           χειριστή-χειριστή. Το προσωπικό pref `areas` παραμένει ως έξτρα. */
        if (!$s->hasColumn('mod_cpm_teams', 'areas')) {
            $s->table('mod_cpm_teams', function ($t) {
                $t->string('areas', 160)->nullable();   // csv: sales,support,projects,hr,admin
            });
        }

        if (!$s->hasColumn('mod_cpm_tasks', 'dept_id')) {
            $s->table('mod_cpm_tasks', function ($t) {
                $t->integer('dept_id')->unsigned()->nullable(); // tblticketdepartments.id
            });
        }
        if ($s->hasTable('mod_cpm_units')) {
            if ($s->hasColumn('mod_cpm_tasks', 'unit_id')) {
                foreach (Capsule::table('mod_cpm_units')->whereNotNull('whmcs_did')
                             ->get(['id', 'whmcs_did']) as $u) {
                    Capsule::table('mod_cpm_tasks')->where('unit_id', $u->id)
                        ->whereNull('dept_id')->update(['dept_id' => (int) $u->whmcs_did]);
                }
                $s->table('mod_cpm_tasks', function ($t) { $t->dropColumn('unit_id'); });
            }
            $s->drop('mod_cpm_units');
        }
        /* Όσες εργασίες δεν έχουν ακόμη department το παίρνουν από το ticket
           τους ή από το project τους. */
        if (Capsule::table('mod_cpm_tasks')->whereNull('dept_id')->exists()) {
            foreach (Capsule::table('mod_cpm_tasks')->whereNull('dept_id')
                         ->get(['id', 'ticketid', 'project_id']) as $t) {
                $did = $t->ticketid
                    ? Capsule::table('tbltickets')->where('id', $t->ticketid)->value('did') : null;
                if (!$did && $t->project_id) {
                    $did = Capsule::table('mod_cpm_projects')->where('id', $t->project_id)->value('deptid');
                }
                if ($did) {
                    Capsule::table('mod_cpm_tasks')->where('id', $t->id)->update(['dept_id' => (int) $did]);
                }
            }
        }

        if (!$s->hasColumn('mod_cpm_tasks', 'start_date')) {
            $s->table('mod_cpm_tasks', function ($t) {
                $t->date('start_date')->nullable(); // Gantt: έναρξη εργασίας (μπάρα start→due)
            });
        }

        if (!$s->hasTable('mod_cpm_task_types')) {
            $s->create('mod_cpm_task_types', function ($t) {
                $t->increments('id');
                $t->string('name', 60);
                $t->string('icon', 40)->default('fa-tasks');
                $t->string('color', 7)->default('#8291a9');
                $t->tinyInteger('req_assignee')->default(0);
                $t->tinyInteger('req_due')->default(0);
                $t->tinyInteger('req_estimate')->default(0);
                $t->integer('sort')->default(0);
            });
        }
        if (Capsule::table('mod_cpm_task_types')->count() === 0) {
            Capsule::table('mod_cpm_task_types')->insert([
                ['name' => 'Εργασία',           'icon' => 'fa-tasks',        'color' => '#8291a9', 'req_assignee' => 0, 'req_due' => 0, 'req_estimate' => 0, 'sort' => 1],
                ['name' => 'Bug',               'icon' => 'fa-bug',          'color' => '#d92d3a', 'req_assignee' => 0, 'req_due' => 0, 'req_estimate' => 0, 'sort' => 2],
                ['name' => 'Επίσκεψη πελάτη',   'icon' => 'fa-briefcase',    'color' => '#0097e4', 'req_assignee' => 1, 'req_due' => 1, 'req_estimate' => 1, 'sort' => 3],
                ['name' => 'Εργασία onsite',    'icon' => 'fa-truck',        'color' => '#e0a020', 'req_assignee' => 1, 'req_due' => 1, 'req_estimate' => 0, 'sort' => 4],
                ['name' => 'Νέα δυνατότητα',    'icon' => 'fa-bolt',         'color' => '#7b5cd6', 'req_assignee' => 0, 'req_due' => 0, 'req_estimate' => 0, 'sort' => 5],
                ['name' => 'Ιδέα',              'icon' => 'fa-lightbulb',    'color' => '#1f9d57', 'req_assignee' => 0, 'req_due' => 0, 'req_estimate' => 0, 'sort' => 6],
                ['name' => 'Support ticket',    'icon' => 'fa-life-ring',    'color' => '#16a2a2', 'req_assignee' => 0, 'req_due' => 0, 'req_estimate' => 0, 'sort' => 7],
            ]);
        }

        if (!$s->hasTable('mod_cpm_comments')) {
            $s->create('mod_cpm_comments', function ($t) {
                $t->increments('id');
                $t->integer('task_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned()->nullable();
                $t->text('comment');
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasColumn('mod_cpm_comments', 'to_admin')) {
            $s->table('mod_cpm_comments', function ($t) {
                $t->integer('to_admin')->nullable(); // «προς»: null=όλοι, -1=διαχειριστές, id=άτομο (SIGNED)
            });
        }

        if (!$s->hasTable('mod_cpm_watchers')) {
            $s->create('mod_cpm_watchers', function ($t) {
                $t->increments('id');
                $t->integer('task_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned()->index();
                $t->unique(['task_id', 'admin_id']);
            });
        }

        /* Αποθηκευμένα views της Λίστας tasks (5/10/2026): config ως JSON με «v» (έκδοση). */
        if (!$s->hasTable('mod_cpm_views')) {
            $s->create('mod_cpm_views', function ($t) {
                $t->increments('id');
                $t->integer('owner_id')->unsigned()->index();
                $t->string('name', 80);
                $t->string('scope', 10)->default('mine');   // mine | public
                $t->text('config');
                $t->timestamp('created_at')->nullable();
                $t->timestamp('updated_at')->nullable();
            });
        }
        /* (16/10/2026) πρότυπα views + κοινή χρήση με την ομάδα (scope 'team'). */
        if (!$s->hasColumn('mod_cpm_views', 'is_template')) {
            $s->table('mod_cpm_views', function ($t) { $t->tinyInteger('is_template')->default(0); });
        }
        /* (16/10/2026) ο δημιουργός δίνει δικαίωμα αλλαγής σε συγκεκριμένους (",3,9,") */
        /* Σε ποια οθόνη ανήκει το view: 'list' (Λίστα tasks) ή 'feed' (Εισερχόμενα), 23/10/2026. */
        if ($s->hasTable('mod_cpm_views') && !$s->hasColumn('mod_cpm_views', 'entity')) {
            $s->table('mod_cpm_views', function ($t) { $t->string('entity', 12)->default('list')->index(); });
        }
        if (!$s->hasColumn('mod_cpm_views', 'editors')) {
            $s->table('mod_cpm_views', function ($t) { $t->string('editors', 255)->nullable(); });
        }

        /* Chat μέσα στο Meet (2/10/2026): ανά δωμάτιο, μένει για όποιον μπει αργότερα. */
        if (!$s->hasTable('mod_cpm_rtc_chat')) {
            $s->create('mod_cpm_rtc_chat', function ($t) {
                $t->increments('id');
                $t->string('room', 40)->index();
                $t->string('peer', 16);
                $t->string('name', 60);
                $t->integer('admin_id')->unsigned()->nullable();
                $t->text('body');
                $t->timestamp('created_at')->nullable();
            });
        }

        /* Καταστάσεις που ΔΕΝ μετρούν για υπέρβαση εκτίμησης (2/10/2026): η εργασία περιμένει
           κάτι εκτός του χειριστή (επόμενο update, testing). Ο χρόνος γράφεται κανονικά. */
        if (!$s->hasColumn('mod_cpm_statuses', 'no_overrun')) {
            $s->table('mod_cpm_statuses', function ($t) { $t->tinyInteger('no_overrun')->default(0); });
            Capsule::table('mod_cpm_statuses')->whereIn('title', ['Σε επόμενο update', 'Δοκιμή-Testing'])->update(['no_overrun' => 1]);
        }

        /* «Περιμένει τον πελάτη» (11/12/2026): η ΜΟΝΗ στήλη όπου ένα ticket θεωρείται στα χέρια του πελάτη
           — και μόνο τότε κλείνει αυτόματα. Κάθε άλλη ανοιχτή εργασία = το ticket είναι σε εμάς. Βλ. tkOursSql. */
        if (!$s->hasColumn('mod_cpm_statuses', 'cust_wait')) {
            $s->table('mod_cpm_statuses', function ($t) { $t->tinyInteger('cust_wait')->default(0); });
            Capsule::table('mod_cpm_statuses')->where('title', 'Αναμονή από πελάτη')->update(['cust_wait' => 1]);
        }

        /* Μεγάλα μηνύματα στις εργασίες (30/9/2026): TEXT = 64KB ≈ 32.000 ελληνικοί χαρακτήρες. */
        try {
            Capsule::statement('ALTER TABLE mod_cpm_checklist MODIFY title MEDIUMTEXT');
            Capsule::statement('ALTER TABLE mod_cpm_comments MODIFY comment MEDIUMTEXT');
        } catch (\Throwable $e) { }

        /* Επαναλαμβανόμενες (30/9/2026): άτομα, τμήμα, ώρες, βήματα· έργο προαιρετικό.
           Κάθε εργασία ξέρει από ποιον κανόνα/ημέρα βγήκε και αν έμεινε «δεν έγινε». */
        foreach (['people' => 'string', 'dept_id' => 'int', 'steps' => 'text', 'start_time' => 'time',
                  'end_time' => 'time', 'created_by' => 'int'] as $rc => $rt) {
            if (!$s->hasColumn('mod_cpm_recurring', $rc)) {
                $s->table('mod_cpm_recurring', function ($t) use ($rc, $rt) {
                    if ($rt === 'string') { $t->string($rc, 255)->default(''); }
                    elseif ($rt === 'text') { $t->text($rc)->nullable(); }
                    elseif ($rt === 'time') { $t->string($rc, 5)->nullable(); }
                    else { $t->integer($rc)->unsigned()->nullable(); }
                });
            }
        }
        foreach (['rec_id' => 'int', 'rec_date' => 'date', 'rec_missed' => 'tiny'] as $rc => $rt) {
            if (!$s->hasColumn('mod_cpm_tasks', $rc)) {
                $s->table('mod_cpm_tasks', function ($t) use ($rc, $rt) {
                    if ($rt === 'int') { $t->integer($rc)->unsigned()->nullable()->index(); }
                    elseif ($rt === 'date') { $t->date($rc)->nullable(); }
                    else { $t->tinyInteger($rc)->default(0); }
                });
            }
        }

        /* Συνεργάτες εργασίας (29/9/2026): δουλεύουν ΜΑΖΙ με τον κάτοχο της μπάλας,
           με δικό τους χρονόμετρο. Η μπάλα μένει σε έναν· ο συνεργάτης βλέπει την
           εργασία και γράφει τον χρόνο του, που μετρά στο δικό του admin_id. */
        if (!$s->hasTable('mod_cpm_task_collabs')) {
            $s->create('mod_cpm_task_collabs', function ($t) {
                $t->increments('id');
                $t->integer('task_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned()->index();
                $t->integer('added_by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
                $t->unique(['task_id', 'admin_id']);
            });
        }

        if (!$s->hasTable('mod_cpm_reminders')) {
            $s->create('mod_cpm_reminders', function ($t) {
                $t->increments('id');
                $t->integer('task_id')->unsigned()->nullable()->index();
                $t->integer('admin_id')->unsigned()->index();
                $t->dateTime('remind_at');
                $t->string('note', 200)->nullable();
                $t->tinyInteger('sent')->default(0);
                $t->timestamp('created_at')->nullable();
            });
        }

        if (!$s->hasTable('mod_cpm_expenses')) {
            $s->create('mod_cpm_expenses', function ($t) {
                $t->increments('id');
                $t->integer('project_id')->unsigned()->index();
                $t->string('descr', 200);
                $t->decimal('amount', 12, 2);
                $t->date('spent_at');
                $t->integer('admin_id')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }

        /* Ποιος έγραψε κάθε ενέργεια. Χωρίς αυτό, σε εργασία που περνά από τρία
           χέρια κανείς δεν ξέρει ποιος δήλωσε τι — και η «Παράδοση» που γράφει
           βήματα εκ μέρους σου το κάνει ακόμη πιο αδιαφανές. */
        foreach ([['created_by', 'int'], ['created_at', 'ts']] as [$cc, $tt]) {
            if ($s->hasTable('mod_cpm_checklist') && !$s->hasColumn('mod_cpm_checklist', $cc)) {
                $s->table('mod_cpm_checklist', function ($t) use ($cc, $tt) {
                    if ($tt === 'int') { $t->integer($cc)->unsigned()->nullable(); }
                    else { $t->timestamp($cc)->nullable(); }
                });
            }
        }

        /* Ώρα έναρξης/λήξης εργασίας. Οι ημερομηνίες μένουν DATE όπως ήταν —
           όλα τα ερωτήματα και οι συγκρίσεις συνεχίζουν να δουλεύουν — και η
           ώρα είναι ΠΡΟΑΙΡΕΤΙΚΗ διευκρίνιση. Χωρίς ώρα, η εργασία πιάνει όλη
           την ημέρα· αυτό χρειάζεται ο έλεγχος διαθεσιμότητας. */
        foreach (['start_time', 'due_time'] as $tc) {
            if ($s->hasTable('mod_cpm_tasks') && !$s->hasColumn('mod_cpm_tasks', $tc)) {
                $s->table('mod_cpm_tasks', function ($t) use ($tc) { $t->time($tc)->nullable(); });
            }
        }

        /* Ιστορικό αναπρογραμματισμών έργου. Οι ημερομηνίες γράφονταν από πάνω
           χωρίς ίχνος: κανείς δεν μάθαινε ότι ένα έργο μετατέθηκε, ούτε πόσες
           φορές. Κάθε αλλαγή έναρξης/παράδοσης καταγράφεται εδώ. */
        if (!$s->hasTable('mod_cpm_reschedules')) {
            $s->create('mod_cpm_reschedules', function ($t) {
                $t->increments('id');
                $t->integer('project_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned()->index();   // ποιος το μετέθεσε
                $t->date('old_start')->nullable();
                $t->date('new_start')->nullable();
                $t->date('old_due')->nullable();
                $t->date('new_due')->nullable();
                $t->integer('days')->default(0);                // μετατόπιση παράδοσης σε ημέρες (+ = πίσω)
                $t->string('reason', 500)->nullable();
                $t->timestamp('created_at')->nullable()->index();
            });
        }

        if (!$s->hasTable('mod_cpm_snapshots')) {
            $s->create('mod_cpm_snapshots', function ($t) {
                $t->increments('id');
                $t->integer('project_id')->unsigned()->index();
                $t->date('snap_date');
                $t->integer('open_n')->default(0);
                $t->integer('done_n')->default(0);
                $t->unique(['project_id', 'snap_date']);
            });
        }

        if (!$s->hasTable('mod_cpm_timelogs')) {
            $s->create('mod_cpm_timelogs', function ($t) {
                $t->increments('id');
                $t->integer('task_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned()->index();
                $t->integer('minutes')->default(0);          // πραγματικός χρόνος εργασίας
                $t->integer('charged_minutes')->default(0);  // τι αφαιρέθηκε από προαγορά (0 = μη χρεώσιμο)
                $t->tinyInteger('billable')->default(0);
                $t->integer('sc_userid')->unsigned()->nullable();     // πελάτης που χρεώθηκε (supportcontracts)
                $t->integer('sc_worklog_id')->unsigned()->nullable(); // αντίστοιχη εγγραφή στο SC worklog (για αναίρεση)
                $t->string('note', 255)->nullable();
                $t->tinyInteger('running')->default(0);
                $t->dateTime('started_at')->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }

        if (!$s->hasTable('mod_cpm_checklist')) {
            $s->create('mod_cpm_checklist', function ($t) {
                $t->increments('id');
                $t->integer('task_id')->unsigned()->index();
                $t->string('title', 200);
                $t->tinyInteger('done')->default(0);
                $t->integer('sort')->default(0);
            });
        }

        if (!$s->hasTable('mod_cpm_recurring')) {
            $s->create('mod_cpm_recurring', function ($t) {
                $t->increments('id');
                $t->integer('project_id')->unsigned()->index();
                $t->string('title', 200);
                $t->text('descr')->nullable();
                $t->tinyInteger('priority')->default(0);
                $t->integer('assignee')->unsigned()->nullable();
                $t->string('freq', 10)->default('monthly');   // daily | weekly | monthly | yearly
                $t->integer('every')->default(1);             // κάθε N περιόδους
                $t->date('next_run');
                $t->integer('due_days')->default(0);          // due_date = δημιουργία + N ημέρες (0 = χωρίς)
                $t->tinyInteger('active')->default(1);
                $t->date('last_run')->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }

        if (!$s->hasTable('mod_cpm_fields')) {
            $s->create('mod_cpm_fields', function ($t) {
                $t->increments('id');
                $t->integer('project_id')->unsigned()->index();
                $t->string('label', 60);
                $t->string('type', 10)->default('text');      // text | select | date
                $t->text('options')->nullable();              // για select: μία επιλογή ανά γραμμή
                $t->integer('sort')->default(0);
            });
        }

        if (!$s->hasTable('mod_cpm_field_values')) {
            $s->create('mod_cpm_field_values', function ($t) {
                $t->increments('id');
                $t->integer('task_id')->unsigned()->index();
                $t->integer('field_id')->unsigned()->index();
                $t->text('value')->nullable();
                $t->unique(['task_id', 'field_id']);
            });
        }

        if (!$s->hasTable('mod_cpm_offers')) {
            $s->create('mod_cpm_offers', function ($t) {
                $t->increments('id');
                $t->string('title', 200);
                $t->integer('clientid')->unsigned()->nullable()->index();
                $t->integer('quoteid')->unsigned()->nullable()->index();  // tblquotes.id
                $t->decimal('amount', 12, 2)->nullable();                  // χειροκίνητο· αν υπάρχει quote υπερισχύει το total του
                $t->string('stage', 12)->default('new');                   // new|draft|sent|accepted|lost
                $t->integer('assignee')->unsigned()->nullable();
                $t->date('expected_close')->nullable();
                $t->text('descr')->nullable();
                $t->integer('created_by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
                $t->timestamp('updated_at')->nullable();
                $t->timestamp('closed_at')->nullable();
            });
        }

        if (!$s->hasTable('mod_cpm_leads')) {
            $s->create('mod_cpm_leads', function ($t) {
                $t->increments('id');
                $t->string('company', 120)->nullable();
                $t->string('contact', 120)->nullable();       // πρόσωπο επικοινωνίας
                $t->string('email', 120)->nullable();
                $t->string('phone', 40)->nullable();
                $t->string('source', 60)->nullable();          // πηγή (σύσταση, site, κλήση…)
                $t->string('stage', 12)->default('target');    // target|contacted|interested|offer|won|lost
                $t->decimal('value', 10, 2)->nullable();       // εκτιμώμενη αξία deal (pipeline)
                $t->string('lost_reason', 190)->nullable();    // αιτία απώλειας (στάδιο lost)
                $t->integer('assignee')->unsigned()->nullable();
                $t->integer('clientid')->unsigned()->nullable(); // WHMCS client μετά τη μετατροπή
                $t->date('next_action')->nullable();           // επόμενο follow-up
                $t->string('next_note', 200)->nullable();
                $t->text('descr')->nullable();
                $t->integer('created_by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
                $t->timestamp('updated_at')->nullable();
                $t->timestamp('closed_at')->nullable();
            });
        }
        /* (08/12/2026) Πότε και από ποιον ανατέθηκε — για την ειδοποίηση και για το «νέο lead σε
           σένα» στη Μέρα μου (μέχρι να του βάλει follow-up). */
        if ($s->hasTable('mod_cpm_leads') && !$s->hasColumn('mod_cpm_leads', 'assigned_at')) {
            $s->table('mod_cpm_leads', function ($t) {
                $t->dateTime('assigned_at')->nullable();
                $t->integer('assigned_by')->unsigned()->nullable();
            });
        }
        /* Ανάθεση προσφοράς (08/12/2026): πότε/από ποιον + ack_at = ο υπεύθυνος την κίνησε. */
        if ($s->hasTable('mod_cpm_offers') && !$s->hasColumn('mod_cpm_offers', 'assigned_at')) {
            $s->table('mod_cpm_offers', function ($t) {
                $t->dateTime('assigned_at')->nullable();
                $t->integer('assigned_by')->unsigned()->nullable();
                $t->dateTime('ack_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_teams')) {
            $s->create('mod_cpm_teams', function ($t) {
                $t->increments('id');
                $t->string('name', 80);
                $t->string('color', 7)->default('#0097e4');
                $t->text('descr')->nullable();
                $t->integer('sort')->default(0);
            });
        }
        if (!$s->hasTable('mod_cpm_team_members')) {
            $s->create('mod_cpm_team_members', function ($t) {
                $t->increments('id');
                $t->integer('team_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned()->index();
                $t->string('role_title', 60)->nullable();  // π.χ. «Τεχνικός», «Υπεύθυνος πωλήσεων»
                $t->tinyInteger('is_leader')->default(0);
                $t->unique(['team_id', 'admin_id']);
            });
        }
        if (!$s->hasTable('mod_cpm_project_teams')) {
            $s->create('mod_cpm_project_teams', function ($t) {
                $t->increments('id');
                $t->integer('project_id')->unsigned()->index();
                $t->integer('team_id')->unsigned()->index();
                $t->unique(['project_id', 'team_id']);
            });
        }

        /* ΣΤΟΧΟΙ ΑΝΑ ΕΙΔΟΣ (08/12/2026): ελεύθερα είδη (RxVision, PharmacyOne, …), ανεξάρτητα από το WHMCS.
           Πωλήσεις = αποδεκτές προσφορές (offers.item_id ή λέξεις στον τίτλο). */
        if (!$s->hasTable('mod_cpm_target_items')) {
            $s->create('mod_cpm_target_items', function ($t) {
                $t->increments('id');
                $t->string('name', 120);
                $t->string('color', 7)->default('#0097e4');
                $t->string('keywords', 255)->nullable();      // λέξεις αναγνώρισης στις γραμμές leads (κόμμα)
                $t->string('whmcs_pids', 255)->nullable();    // προαιρετικά: tblproducts.id με κόμμα
                $t->tinyInteger('active')->default(1);
                $t->integer('sort')->default(0);
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_item_targets')) {
            $s->create('mod_cpm_item_targets', function ($t) {
                $t->increments('id');
                $t->integer('item_id')->unsigned();
                $t->integer('admin_id')->unsigned()->default(0);   // 0 = εταιρικός στόχος
                $t->decimal('target_units', 10, 2)->default(0);
                $t->decimal('target_value', 12, 2)->default(0);
                $t->timestamp('created_at')->nullable();
                $t->unique(['item_id', 'admin_id']);
            });
        }
        /* Είδος στόχου ανά προσφορά (08/12/2026): οι πωλήσεις των στόχων έρχονται ΜΟΝΟ από τις προσφορές. */
        if ($s->hasTable('mod_cpm_offers') && !$s->hasColumn('mod_cpm_offers', 'item_id')) {
            $s->table('mod_cpm_offers', function ($t) { $t->integer('item_id')->unsigned()->nullable(); });
        }
        if (!$s->hasTable('mod_cpm_product_targets')) {
            $s->create('mod_cpm_product_targets', function ($t) {
                $t->increments('id');
                $t->integer('product_id')->unsigned(); // tblproducts.id
                $t->integer('admin_id')->unsigned()->default(0);
                $t->integer('target_units')->default(0);         // στόχος τεμαχίων / μήνα
                $t->decimal('target_value', 12, 2)->default(0);  // στόχος € / μήνα (0 = χωρίς)
                $t->timestamp('created_at')->nullable();
                            $t->unique(['product_id', 'admin_id']);
            });
        }

        if (!$s->hasTable('mod_cpm_people')) {
            $s->create('mod_cpm_people', function ($t) {
                $t->increments('id');
                $t->string('name', 120);
                $t->string('email', 120)->nullable();
                $t->string('phone', 40)->nullable();
                $t->string('title', 80)->nullable();          // ρόλος: «Ιδιοκτήτης», «Λογιστήριο»…
                $t->integer('lead_id')->unsigned()->nullable()->index();
                $t->integer('clientid')->unsigned()->nullable()->index();
                $t->text('notes')->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_lead_fields')) {
            $s->create('mod_cpm_lead_fields', function ($t) {
                $t->increments('id');
                $t->string('label', 60);
                $t->string('type', 10)->default('text');       // text | select | date
                $t->text('options')->nullable();
                $t->integer('sort')->default(0);
            });
        }
        if (!$s->hasTable('mod_cpm_lead_values')) {
            $s->create('mod_cpm_lead_values', function ($t) {
                $t->increments('id');
                $t->integer('lead_id')->unsigned()->index();
                $t->integer('field_id')->unsigned()->index();
                $t->text('value')->nullable();
                $t->unique(['lead_id', 'field_id']);
            });
        }

        if (!$s->hasTable('mod_cpm_chat')) {
            $s->create('mod_cpm_chat', function ($t) {
                $t->increments('id');
                $t->string('channel', 20)->index();              // 'team' ή 'd<min>-<max>' (DM)
                $t->integer('admin_id')->unsigned();
                $t->text('body')->nullable();
                $t->string('filename', 190)->nullable();         // συνημμένο (προαιρετικό)
                $t->string('stored', 60)->nullable();             // legacy local (pre-Storage)
                $t->integer('storage_id')->unsigned()->nullable(); // → mod_cpm_storage (S3/local)
                $t->string('mime', 120)->nullable();
                $t->integer('size')->unsigned()->nullable();
                $t->dateTime('created_at');
            });
        }
        if ($s->hasTable('mod_cpm_chat') && !$s->hasColumn('mod_cpm_chat', 'deleted_at')) {
            $s->table('mod_cpm_chat', function ($t) { $t->dateTime('deleted_at')->nullable(); $t->integer('deleted_by')->unsigned()->nullable(); });
        }
        if ($s->hasTable('mod_cpm_chat_reads') && !$s->hasColumn('mod_cpm_chat_reads', 'updated_at')) {
            $s->table('mod_cpm_chat_reads', function ($t) { $t->dateTime('updated_at')->nullable(); });
        }
        if ($s->hasTable('mod_cpm_chat') && !$s->hasColumn('mod_cpm_chat', 'reply_to')) {
            $s->table('mod_cpm_chat', function ($t) { $t->integer('reply_to')->unsigned()->nullable(); $t->dateTime('react_at')->nullable(); });
        }
        /* Αλληλογραφία αιτημάτων (21/9/2026): κάθε αίτημα «σε ζητούν» έχει νήμα απαντήσεων,
           ώστε τίποτα να μη χάνεται όταν κλείσει το popup. */
        /* Κάρτες διαχείρισης «Daily Driver» (22/9/2026): η ουρά αποφάσεων των PM. */
        if (!$s->hasTable('mod_cpm_cards')) {
            $s->create('mod_cpm_cards', function ($t) {
                $t->increments('id');
                $t->date('day')->index();
                $t->integer('owner_id')->unsigned()->default(0)->index();   // 0 = κοινή δεξαμενή «αζήτητα»
                $t->string('kind', 30)->index();
                $t->tinyInteger('sev')->default(0);                          // 0 πληροφορία, 1 προσοχή, 2 κρίσιμο
                $t->integer('weight')->default(0);                           // μέσα στην ίδια σοβαρότητα: πόσο «καίει» (π.χ. ημέρες καθυστέρησης)
                $t->string('ref_type', 20)->default('none');
                $t->integer('ref_id')->unsigned()->default(0);
                $t->string('title', 255);
                $t->text('body')->nullable();
                $t->string('acts', 190)->nullable();
                $t->string('state', 12)->default('open')->index();           // open|done|snoozed|dismissed
                $t->dateTime('due_at')->nullable();
                $t->dateTime('snooze_until')->nullable();
                $t->integer('resolved_by')->unsigned()->nullable();
                $t->dateTime('resolved_at')->nullable();
                $t->string('resolve_note', 255)->nullable();
                $t->dateTime('escalated_at')->nullable();
                $t->integer('help_id')->unsigned()->nullable();   // «ρώτα τον Χ» → αίτημα· η απάντηση κλείνει την κάρτα
                $t->dateTime('created_at');
            });
        }
        if ($s->hasTable('mod_cpm_cards') && !$s->hasColumn('mod_cpm_cards', 'weight')) {
            $s->table('mod_cpm_cards', function ($t) { $t->integer('weight')->default(0); });
        }
        if (!$s->hasTable('mod_cpm_help_msgs')) {
            $s->create('mod_cpm_help_msgs', function ($t) {
                $t->increments('id');
                $t->integer('help_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned();
                $t->text('body');
                $t->dateTime('created_at');
            });
        }
        if (!$s->hasTable('mod_cpm_chat_react')) {
            $s->create('mod_cpm_chat_react', function ($t) {
                $t->increments('id');
                $t->integer('msg_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned();
                $t->string('code', 12);
                $t->dateTime('created_at');
            });
        }
        if ($s->hasTable('mod_cpm_chat') && !$s->hasColumn('mod_cpm_chat', 'edited_at')) {
            $s->table('mod_cpm_chat', function ($t) { $t->dateTime('edited_at')->nullable(); });
        }
        if (!$s->hasTable('mod_cpm_chat_reads')) {
            $s->create('mod_cpm_chat_reads', function ($t) {
                $t->integer('admin_id')->unsigned();
                $t->string('channel', 20);
                $t->integer('last_id')->unsigned()->default(0);
                $t->primary(['admin_id', 'channel']);
            });
        }
        if (!$s->hasTable('mod_cpm_ticket_cats')) {
            $s->create('mod_cpm_ticket_cats', function ($t) {
                $t->increments('id');
                $t->string('kind', 6);                      // area (περιοχή/προϊόν) | cause (ρίζα/επίλυση)
                $t->string('name', 80);
                $t->string('color', 9)->default('#0090dd');
                $t->integer('sort')->default(0);
                $t->index(['kind', 'sort']);
            });
        }
        if (!$s->hasTable('mod_cpm_ticket_class')) {
            $s->create('mod_cpm_ticket_class', function ($t) {
                $t->integer('ticketid')->unsigned()->primary();
                $t->integer('area_id')->unsigned()->nullable()->index();
                $t->integer('cause_id')->unsigned()->nullable()->index();
                $t->text('note')->nullable();                    // περιγραφή λύσης (rich HTML)
                $t->integer('classified_by')->unsigned()->nullable();
                $t->dateTime('classified_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_events')) {
            $s->create('mod_cpm_events', function ($t) {
                $t->increments('id');
                $t->string('kind', 14)->default('meeting');      // meeting|appointment|leave|other
                $t->string('title', 255);
                $t->dateTime('start_dt')->index();
                $t->dateTime('end_dt');
                $t->boolean('all_day')->default(false);
                $t->string('attendees', 190)->default('');       // ',2,9,' — συμμετέχοντες admins
                $t->integer('clientid')->unsigned()->nullable(); // ραντεβού με πελάτη
                $t->string('location', 190)->nullable();
                $t->text('notes')->nullable();
                $t->integer('created_by')->unsigned();
                $t->timestamp('created_at')->nullable();
            });
        }
        /* Σύσκεψη: «με ποιον» και «πώς» είναι δύο ξεχωριστές ερωτήσεις — μια
           συνάντηση με πελάτη μπορεί να γίνει εξίσου στα γραφεία μας ή σε κλήση.
           Το location μένει η λεπτομέρεια (σύνδεσμος, τηλέφωνο ή διεύθυνση). */
        if (!$s->hasColumn('mod_cpm_events', 'scope')) {
            $s->table('mod_cpm_events', function ($t) {
                $t->string('scope', 10)->nullable();   // internal | client
                $t->string('mode', 10)->nullable();    // onsite | video | phone
                $t->string('place', 10)->nullable();   // office | client | other  (μόνο για onsite)
            });
        }
        /* Σκοπός: γιατί γίνεται η σύσκεψη. Χρησιμεύει και στην αναφορά αργότερα
           («πόσες εκπαιδεύσεις κάναμε», «πόσα τεχνικά ζητήματα βγήκαν σε meeting»). */
        if (!$s->hasColumn('mod_cpm_events', 'purpose')) {
            $s->table('mod_cpm_events', function ($t) {
                $t->string('purpose', 20)->nullable();
            });
        }
        /* Ποια δυνατή ειδοποίηση σύσκεψης έχει ήδη σκάσει σε ποιον — ώστε η
           πρόσκληση και η υπενθύμιση να εμφανιστούν ΜΙΑ φορά, όχι σε κάθε σφυγμό. */
        /* Πού ήταν πριν ολοκληρωθεί — για να επιστρέφει ΕΚΕΙ με το «Ξανάνοιγμα»,
           όχι στο Backlog. Μια εργασία «Προς τιμολόγηση» που έκλεισε κατά λάθος
           δεν πρέπει να ξαναρχίζει από την αρχή του κύκλου. */
        if (!$s->hasColumn('mod_cpm_tasks', 'prev_status_id')) {
            $s->table('mod_cpm_tasks', function ($t) {
                $t->integer('prev_status_id')->unsigned()->nullable();
            });
        }
        /* CloudOn Agent — κόστος ανά άνθρωπο με ΙΣΧΥ ΑΠΟ ημερομηνία.
           Το module είχε ΕΝΑ γενικό cost_per_hour για όλη την εταιρεία· έτσι μια
           αύξηση μισθού ξαναέγραφε αναδρομικά το κόστος όλων των παλιών κλήσεων.
           Με valid_from, το ιστορικό μένει σωστό. */
        if (!$s->hasTable('mod_cpm_cost_rates')) {
            $s->create('mod_cpm_cost_rates', function ($t) {
                $t->increments('id');
                $t->integer('admin_id')->unsigned()->index();
                $t->decimal('cost_per_hour', 10, 2)->default(0);
                $t->date('valid_from')->index();
                $t->string('note', 160)->nullable();
                $t->integer('created_by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
                $t->unique(['admin_id', 'valid_from'], 'rate_once_per_day');
            });
        }
        /* Ο χάρτης του τηλεφωνικού κέντρου: DN → χειριστής CloudOn.
           ΔΕΝ είναι δεύτερο directory χρηστών — δείχνει στο tbladmins.
           matched_by: πώς προέκυψε η αντιστοίχιση. Το 'manual' ΔΕΝ το πειράζει
           ποτέ ο συγχρονισμός, αλλιώς κάθε νύχτα θα έσβηνε τη δουλειά του
           διαχειριστή. */
        if (!$s->hasTable('mod_cpm_pbx_map')) {
            $s->create('mod_cpm_pbx_map', function ($t) {
                $t->increments('id');
                $t->string('dn', 20)->unique();               // 203, 807, 805…
                $t->string('dn_type', 12)->index();           // extension | queue | ringgroup
                $t->string('display_name', 120)->nullable();
                $t->string('email', 160)->nullable();
                $t->integer('admin_id')->unsigned()->nullable()->index();
                $t->string('matched_by', 8)->default('none'); // email | manual | none
                $t->tinyInteger('active')->default(1);        // υπάρχει ακόμη στο PBX;
                $t->dateTime('synced_at')->nullable();
            });
        }
        /* ───────────────── Ο ΤΗΛΕΦΩΝΙΚΟΣ ΚΑΤΑΛΟΓΟΣ ─────────────────
           Δικός ΜΑΣ κατάλογος, με καρτέλα ανά επαφή. Ο κατάλογος του 3CX δεν
           αρκεί: κρατά όνομα και τρία τηλέφωνα, τίποτα άλλο — ούτε διεύθυνση,
           ούτε ΑΦΜ, ούτε σημειώσεις, ούτε ποιος τον καταχώρησε.

           Η ροή είναι ΜΙΑΣ ΚΑΤΕΥΘΥΝΣΗΣ: εδώ είναι η αλήθεια, και από εδώ
           ενημερώνεται το τηλεφωνικό κέντρο. Το 3CX διαβάζεται ΜΟΝΟ την πρώτη
           φορά, για να γεμίσει ο κατάλογος με ό,τι έχει ήδη καταχωρήσει η
           ομάδα. Αν γράφαμε και προς τις δύο, θα κερδίζε πάντα ο τελευταίος
           που πάτησε αποθήκευση — και κανείς δεν θα ήξερε ποιος. */
        if (!$s->hasTable('mod_cpm_book')) {
            $s->create('mod_cpm_book', function ($t) {
                $t->increments('id');
                $t->string('kind', 8)->default('company');    // company | person
                $t->string('company', 160)->nullable();
                $t->string('first', 60)->nullable();
                $t->string('last', 60)->nullable();
                $t->string('title', 80)->nullable();          // θέση
                $t->string('email', 120)->nullable();
                $t->string('website', 160)->nullable();
                $t->string('vat', 20)->nullable();            // ΑΦΜ
                $t->string('tax_office', 60)->nullable();     // ΔΟΥ
                $t->string('address', 200)->nullable();
                $t->string('city', 80)->nullable();
                $t->string('postcode', 12)->nullable();
                $t->string('country', 40)->nullable();
                $t->string('tags', 160)->nullable();
                $t->text('notes')->nullable();
                /* Η σύνδεση με πελάτη WHMCS είναι ΠΡΟΑΙΡΕΤΙΚΗ: πολλοί στον
                   κατάλογο είναι προμηθευτές ή υποψήφιοι, όχι πελάτες. */
                $t->integer('clientid')->unsigned()->nullable()->index();
                /* Η ταυτότητα της επαφής στο 3CX, για να ξέρουμε τι να
                   ενημερώσουμε αντί να δημιουργήσουμε διπλή. */
                $t->integer('pbx_id')->unsigned()->nullable()->index();
                $t->dateTime('pbx_at')->nullable();           // πότε στάλθηκε
                $t->string('pbx_error', 200)->nullable();     // γιατί δεν στάλθηκε
                $t->tinyInteger('to_pbx')->default(1);        // να φαίνεται στα τηλέφωνα;
                $t->integer('created_by')->unsigned()->nullable();
                $t->integer('updated_by')->unsigned()->nullable();
                $t->dateTime('created_at')->nullable();
                $t->dateTime('updated_at')->nullable();
            });
        }
        /* Η ΠΑΡΑΚΟΛΟΥΘΗΣΗ: κατάσταση, υπεύθυνος, επόμενη κίνηση. Χωρίς αυτά ο
           κατάλογος είναι λίστα ονομάτων· με αυτά ξέρεις τι εκκρεμεί και σε
           ποιον. */
        foreach ([
            'status'      => "varchar(16) NULL DEFAULT 'active'",   // active|inactive (η σχέση πήγε στο `rel`)
            'owner_id'    => 'int(10) unsigned NULL',               // ποιος το παρακολουθεί
            'next_at'     => 'date NULL',                           // επόμενη επαφή
            'next_note'   => 'varchar(200) NULL',
            'last_call_at' => 'datetime NULL',                      // υπολογίζεται από τις κλήσεις
            /* ΔΡΟΜΟΛΟΓΗΣΗ ΚΑΤΑ ΠΕΛΑΤΗ (20/09/2026): τι έχει από εμάς και αν
               καλύπτεται από υποστήριξη — με αυτά το κέντρο στέλνει την κλήση
               κατευθείαν στη σωστή ουρά. Βλ. Pbx3cx/Route.php. */
            'products'      => 'varchar(160) NULL',                 // softone,pharmacyone,3cx,…
            'support_cover' => 'tinyint(4) NULL',                   // 1 καλύπτεται · 0 όχι · NULL άγνωστο
            'route_dn'      => 'varchar(8) NULL',                   // «πάντα σε» ουρά (υπερισχύει)
            /* ΤΙ ΜΑΣ ΕΙΝΑΙ (20/09/2026). Η «κατάσταση» έμπλεκε δύο εντελώς
               διαφορετικά πράγματα: αν η επαφή είναι ενεργή (Ενεργός/Ανενεργός)
               ΚΑΙ τι σχέση έχει μαζί μας (Υποψήφιος/Προμηθευτής). Έτσι μια
               φαρμακαποθήκη με την οποία απλώς συνεργαζόμαστε δεν χωρούσε
               πουθενά, και ο προμηθευτής έδειχνε «προϊόντα που έχει από εμάς».
               Η σχέση ζει πια σε δική της στήλη. */
            'rel'           => 'varchar(10) NULL',                  // client|supplier|partner|prospect
            /* Τμήμα της επαφής — υπάρχει στο 3CX, το κρατάμε για να μη χάνεται (20/09/2026). */
            'department'    => 'varchar(80) NULL',
        ] as $col => $def) {
            if (!$s->hasColumn('mod_cpm_book', $col)) {
                Capsule::statement('ALTER TABLE mod_cpm_book ADD COLUMN `' . $col . '` ' . $def);
            }
        }
        /* Το δίχτυ ασφαλείας της ρεσεψιόν: μία γραμμή ανά ηχογράφηση του 902 —
           τι αποφασίσαμε (ticket/linked/human/empty/spam/none) και ποιο ticket. */
        if (!$s->hasTable('mod_cpm_ai_calls')) {
            $s->create('mod_cpm_ai_calls', function ($t) {
                $t->unsignedInteger('recording_id')->primary();
                $t->dateTime('started_at');
                $t->string('e164', 24)->nullable();
                $t->unsignedInteger('book_id')->nullable();
                $t->string('decision', 12);
                $t->string('reason', 200)->nullable();
                $t->unsignedInteger('ticket_id')->nullable();
                $t->dateTime('created_at');
            });
        }
        /* Οι αποφάσεις δρομολόγησης — πρώτα σκιώδεις (applied=0), για να
           ελεγχθεί ο κατάλογος με πραγματικές κλήσεις πριν αγγίξουμε το 3CX. */
        if (!$s->hasTable('mod_cpm_pbx_route_log')) {
            $s->create('mod_cpm_pbx_route_log', function ($t) {
                $t->increments('id');
                $t->string('e164', 24);
                $t->unsignedInteger('book_id')->nullable();
                $t->string('mode', 12);
                $t->string('decision', 12);
                $t->string('dn', 8);
                $t->string('reason', 200)->nullable();
                $t->tinyInteger('applied')->default(0);
                $t->string('history_id', 64)->nullable();
                $t->dateTime('created_at');
                $t->index('history_id', 'ix_rhist');
                $t->index('created_at', 'ix_rat');
            });
        }
        /* ΠΟΙΟΣ ΣΗΚΩΣΕ: άνθρωπος, η AI ρεσεψιόν, ή κανείς.
           Πριν υπήρχαν δύο μόνο καταστάσεις και η AI έπεφτε στις «αναπάντητες» —
           κλήσεις που απαντήθηκαν κανονικά, συζητήθηκαν και έγιναν ticket
           εμφανίζονταν ως χαμένες. Ο χρόνος της AI μένει ΧΩΡΙΣΤΑ από τον χρόνο
           της ομάδας: δεν είναι ώρα ανθρώπου και δεν πρέπει να τη φουσκώνει. */
        foreach ([
            'handled'    => "varchar(8) NULL",   // human | ai | (κενό = κανείς)
            'ai_seconds' => 'int(10) unsigned NOT NULL DEFAULT 0',
        ] as $col => $def) {
            if (!$s->hasColumn('mod_cpm_calls', $col)) {
                Capsule::statement('ALTER TABLE mod_cpm_calls ADD COLUMN `' . $col . '` ' . $def);
            }
        }
        /* Η κλήση δείχνει στην καρτέλα του καταλόγου — μία πηγή αναγνώρισης. */
        if (!$s->hasColumn('mod_cpm_calls', 'book_id')) {
            Capsule::statement('ALTER TABLE mod_cpm_calls ADD COLUMN `book_id` int(10) unsigned NULL');
            Capsule::statement('ALTER TABLE mod_cpm_calls ADD INDEX `ix_cbook` (`book_id`)');
        }
        if (!$s->hasColumn('mod_cpm_interactions', 'book_id')) {
            Capsule::statement('ALTER TABLE mod_cpm_interactions ADD COLUMN `book_id` int(10) unsigned NULL');
            Capsule::statement('ALTER TABLE mod_cpm_interactions ADD INDEX `ix_book` (`book_id`)');
        }

        /* Τα τηλέφωνα ξεχωριστά: μια επαφή έχει κεντρικό, κινητό υπευθύνου,
           fax και όσα ακόμη χρειαστεί. Σε στήλες δεν θα χωρούσαν ποτέ. */
        if (!$s->hasTable('mod_cpm_book_phones')) {
            $s->create('mod_cpm_book_phones', function ($t) {
                $t->increments('id');
                $t->integer('book_id')->unsigned()->index();
                $t->string('e164', 24)->index();              // κανονικοποιημένο
                $t->string('raw', 40)->nullable();            // όπως το έγραψαν
                $t->string('label', 20)->default('main');     // main|mobile|work|fax|other
                $t->integer('sort')->default(0);
                $t->unique(['book_id', 'e164'], 'uq_book_phone');
            });
        }
        /* ΕΥΕΛΙΞΙΑ: πεδία που ορίζει ο ίδιος ο διαχειριστής, χωρίς κώδικα.
           Κάθε εταιρεία θέλει να κρατά κάτι δικό της — ώρες λειτουργίας, κωδικό
           συνεργάτη, αριθμό άδειας. Αν τα βάζαμε σε στήλες, κάθε νέα απαίτηση
           θα ήταν καινούργια έκδοση. */
        if (!$s->hasTable('mod_cpm_book_fields')) {
            $s->create('mod_cpm_book_fields', function ($t) {
                $t->increments('id');
                $t->string('fkey', 40)->unique();             // σταθερό κλειδί
                $t->string('label', 80);
                $t->string('ftype', 12)->default('text');     // text|textarea|number|date|select|check|url
                $t->string('options', 400)->nullable();       // για select, χωρισμένα με |
                $t->string('hint', 160)->nullable();
                $t->integer('sort')->default(0);
                $t->tinyInteger('active')->default(1);
                $t->tinyInteger('in_list')->default(0);       // να φαίνεται στη λίστα;
            });
        }
        if (!$s->hasTable('mod_cpm_book_values')) {
            $s->create('mod_cpm_book_values', function ($t) {
                $t->increments('id');
                $t->integer('book_id')->unsigned()->index();
                $t->integer('field_id')->unsigned()->index();
                $t->text('value')->nullable();
                $t->unique(['book_id', 'field_id'], 'uq_book_value');
            });
        }

        /* Αριθμοί που ΞΕΡΟΥΜΕ ότι δεν ανήκουν σε πελάτη: προμηθευτές, τράπεζες,
           τηλεπωλήσεις. Χωρίς αυτό, ο ίδιος άγνωστος αριθμός ζητάει ταύτιση
           κάθε φορά που καλεί — και κάποιοι καλούν 300 φορές τον χρόνο. */
        if (!$s->hasTable('mod_cpm_phone_skip')) {
            $s->create('mod_cpm_phone_skip', function ($t) {
                $t->increments('id');
                $t->string('e164', 24)->unique();
                $t->string('label', 80)->nullable();          // «ΔΕΗ», «τηλεπωλήσεις»…
                $t->integer('admin_id')->unsigned()->nullable();
                $t->dateTime('created_at')->nullable();
            });
        }
        /* Οι κλήσεις. Κλειδί ταυτότητας: το historyid του 3CX — έτσι η ίδια
           κλήση να έρθει δέκα φορές, μία γραμμή θα υπάρχει.
           ΔΕΝ αποθηκεύεται ηχογράφηση (απόφαση 19/09/2026) — μόνο μεταδεδομένα. */
        if (!$s->hasTable('mod_cpm_calls')) {
            $s->create('mod_cpm_calls', function ($t) {
                $t->increments('id');
                $t->string('history_id', 40)->unique();      // historyid — idempotency
                $t->string('call_id', 40)->nullable()->index();
                $t->string('direction', 8)->nullable();       // in | out | internal
                $t->dateTime('started_at')->index();
                $t->dateTime('answered_at')->nullable();
                $t->dateTime('ended_at')->nullable();
                $t->integer('ring_seconds')->unsigned()->default(0);
                $t->integer('talk_seconds')->unsigned()->default(0);
                $t->tinyInteger('answered')->default(0);
                $t->string('reason', 40)->nullable();          // reason-terminated
                $t->string('from_no', 40)->nullable();
                $t->string('to_no', 40)->nullable();
                $t->string('from_dn', 20)->nullable()->index();
                $t->string('to_dn', 20)->nullable()->index();
                $t->string('final_dn', 20)->nullable();
                $t->string('other_e164', 24)->nullable()->index();  // ο «άλλος», κανονικοποιημένος
                $t->integer('admin_id')->unsigned()->nullable()->index();
                $t->integer('clientid')->unsigned()->nullable()->index();
                $t->string('client_match', 10)->nullable();    // contact|whmcs|manual|none
                $t->decimal('pbx_cost', 10, 4)->nullable();    // bill-cost από τον πάροχο
                $t->integer('interaction_id')->unsigned()->nullable()->index();
                $t->text('raw')->nullable();                   // η ωμή γραμμή, για επανεπεξεργασία
                $t->timestamp('created_at')->nullable();
            });
        }
        /* Η ΚΑΤΑΓΡΑΦΗ ΤΟΥ AGENT — τι έγινε στην κλήση, και αν χρεώνεται.
           Το AI μπορεί να προτείνει· ο άνθρωπος αποφασίζει και υπογράφει. */
        if (!$s->hasColumn('mod_cpm_calls', 'summary')) {
            $s->table('mod_cpm_calls', function ($t) {
                $t->string('summary', 500)->nullable();      // τι ζήτησε / τι έγινε
                $t->string('category', 20)->nullable();      // support|technical|training|...
                $t->string('bill_status', 12)->nullable();   // billable|free|contract|internal|warranty
                $t->string('bill_reason', 255)->nullable();  // ΓΙΑΤΙ — υποχρεωτικό όταν χρεώνεται
                $t->integer('logged_by')->unsigned()->nullable();
                $t->dateTime('logged_at')->nullable();
                $t->tinyInteger('followup')->default(0);
            });
        }
        /* Τεχνικό ημερολόγιο διασύνδεσης — debugging χωρίς δεύτερο σύστημα. */
        if (!$s->hasTable('mod_cpm_pbx_log')) {
            $s->create('mod_cpm_pbx_log', function ($t) {
                $t->increments('id');
                $t->string('channel', 16)->index();       // auth | xapi | ws | sync
                $t->string('status', 10);                 // ok | error | retry
                $t->string('message', 500);
                $t->dateTime('created_at')->index();
            });
        }
        if (!$s->hasTable('mod_cpm_event_alerts')) {
            $s->create('mod_cpm_event_alerts', function ($t) {
                $t->increments('id');
                $t->integer('event_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned()->index();
                $t->string('kind', 10);                          // invite | soon | nudge
                $t->dateTime('sent_at');
                $t->unique(['event_id', 'admin_id', 'kind'], 'ev_alert_once');
            });
        }
        if (!$s->hasTable('mod_cpm_kb')) {
            $s->create('mod_cpm_kb', function ($t) {
                $t->increments('id');
                $t->string('title', 255);                        // βάση γνώσης: συχνά προβλήματα & λύσεις
                $t->string('keywords', 500)->default('');
                $t->mediumText('solution');
                $t->string('tags', 190)->default('');
                $t->integer('area_id')->unsigned()->default(0);   // κύριο προϊόν (mod_cpm_ticket_cats kind=area)
                $t->string('rel_areas', 190)->default('');        // συναφή προϊόντα (comma ids)
                $t->string('source_url', 500)->default('');       // εισαγωγή από τεκμηρίωση προμηθευτή
                $t->integer('uses')->unsigned()->default(0);
                $t->integer('created_by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
                $t->timestamp('updated_at')->nullable();
                $t->index('area_id', 'idx_area');
            });
        }
        if (!$s->hasTable('mod_cpm_project_todos')) {
            $s->create('mod_cpm_project_todos', function ($t) {
                $t->increments('id');
                $t->integer('project_id')->unsigned()->index();  // παραδοτέα/TODO του έργου
                $t->string('title', 255);
                $t->integer('sort')->default(0);
                $t->integer('done_by')->unsigned()->nullable();
                $t->timestamp('done_at')->nullable();
                $t->integer('created_by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_project_shares')) {
            $s->create('mod_cpm_project_shares', function ($t) {
                $t->increments('id');
                $t->integer('project_id')->unsigned()->unique();  // δημόσιο link πελάτη (ένα ανά έργο)
                $t->string('token', 48)->unique();
                $t->timestamp('expires_at')->nullable();          // null = μέχρι το κλείσιμο του έργου
                $t->boolean('can_comment')->default(0);
                $t->boolean('revoked')->default(0);
                $t->integer('views')->unsigned()->default(0);
                $t->timestamp('last_view')->nullable();
                $t->integer('created_by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_share_comments')) {
            $s->create('mod_cpm_share_comments', function ($t) {
                $t->increments('id');
                $t->integer('project_id')->unsigned()->index();   // μηνύματα πελάτη από το δημόσιο link
                $t->string('author', 90)->default('');
                $t->text('body');
                $t->boolean('from_team')->default(0);             // 0=πελάτης, 1=ομάδα (απάντηση)
                $t->integer('admin_id')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_client_remote')) {
            $s->create('mod_cpm_client_remote', function ($t) {
                $t->integer('clientid')->unsigned()->primary();  // 📇 αποθηκευμένο RustDesk ID ανά πελάτη
                $t->string('rustdesk_id', 20);
                $t->string('label', 120)->default('');
                $t->integer('updated_by')->unsigned()->nullable();
                $t->timestamp('updated_at')->nullable();
            });
        }
        /* Σκουντήματα προς τον πελάτη (Nudge.php) — μία φορά ανά είδος/αναφορά/παραλήπτη/ημέρα. */
        if (!$s->hasTable('mod_cpm_nudge_log')) {
            $s->create('mod_cpm_nudge_log', function ($t) {
                $t->increments('id');
                $t->string('kind', 16);
                $t->integer('ref_id')->unsigned();
                $t->integer('admin_id')->unsigned();
                $t->date('day');
                $t->timestamp('created_at')->nullable();
                $t->unique(['kind', 'ref_id', 'admin_id', 'day'], 'nudge_once');
            });
        }
        /* Νήμα σημειώσεων ανά επικοινωνία CRM (08/12/2026). */
        if (!$s->hasTable('mod_cpm_interaction_notes')) {
            $s->create('mod_cpm_interaction_notes', function ($t) {
                $t->increments('id');
                $t->integer('interaction_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned()->nullable();
                $t->text('body');
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_lead_tasks')) {
            $s->create('mod_cpm_lead_tasks', function ($t) {
                $t->increments('id');
                $t->integer('lead_id')->unsigned()->index();     // CRM εργασίες/δραστηριότητες ανά lead
                $t->string('title', 200);
                $t->string('kind', 12)->default('todo');
                $t->date('due_date')->nullable()->index();
                $t->integer('assignee')->unsigned()->nullable()->index();
                $t->boolean('done')->default(0);
                $t->timestamp('done_at')->nullable();
                $t->integer('created_by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_lead_products')) {
            $s->create('mod_cpm_lead_products', function ($t) {
                $t->increments('id');
                $t->integer('lead_id')->unsigned()->index();     // CRM γραμμές προϊόντων deal → αυτόματη αξία
                $t->integer('product_id')->unsigned()->nullable();
                $t->string('name', 150);
                $t->decimal('qty', 10, 2)->default(1);
                $t->decimal('unit_price', 12, 2)->default(0);
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_campaigns')) {
            $s->create('mod_cpm_campaigns', function ($t) {
                $t->increments('id');
                $t->string('name', 150);                         // CRM καμπάνιες
                $t->string('channel', 16)->default('email');     // email/phone/event/social/ads/other
                $t->string('status', 12)->default('draft');      // draft/active/done
                $t->decimal('budget', 12, 2)->default(0);
                $t->string('goal', 190)->default('');
                $t->date('start_date')->nullable();
                $t->date('end_date')->nullable();
                $t->text('notes')->nullable();
                $t->integer('created_by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_campaign_leads')) {
            $s->create('mod_cpm_campaign_leads', function ($t) {
                $t->increments('id');
                $t->integer('campaign_id')->unsigned()->index(); // σύνδεση leads ↔ καμπάνιας
                $t->integer('lead_id')->unsigned()->index();
                $t->timestamp('added_at')->nullable();
                $t->unique(['campaign_id', 'lead_id']);
            });
        }
        if (!$s->hasTable('mod_cpm_vault')) {
            $s->create('mod_cpm_vault', function ($t) {
                $t->increments('id');
                $t->integer('admin_id')->unsigned()->index();    // ιδιωτικό ανά χειριστή (admin βλέπει όλα)
                $t->string('descr', 150);
                $t->string('kind', 20)->default('other');        // τύπος εξοπλισμού
                $t->string('username', 150)->default('');
                $t->text('password_enc');                        // AES-256-GCM (iv+tag+ciphertext, base64)
                $t->string('ips', 300)->default('');             // μία ή περισσότερες
                $t->string('url', 300)->default('');
                $t->string('location', 150)->default('');        // τοποθεσία
                $t->integer('client_id')->unsigned()->nullable();// WHMCS πελάτης
                $t->string('purpose', 200)->default('');         // ή χρήση
                $t->boolean('shared')->default(0)->index();      // κοινή (ομάδας) vs προσωπική
                $t->timestamp('created_at')->nullable();
                $t->timestamp('updated_at')->nullable();
            });
        }
        /* ── Θυρίδα: ΟΜΑΔΕΣ και ΔΙΚΑ ΤΟΥΣ ΠΕΔΙΑ (23/10/2026) ───────────────────────────────
           Ομάδα (π.χ. «Skroutz») = κοινά στοιχεία για όλους (merchant URL…) + ΠΡΟΤΥΠΟ πεδίων για
           κάθε καταχώρηση (api-key, client_id, client_secret…) + ποια βασικά πεδία χρησιμοποιεί.
           Ευαίσθητα πεδία: κρυπτογραφημένα όπως ο κωδικός (AES-256-GCM, cnp_vault_enc). */
        if (!$s->hasTable('mod_cpm_vault_groups')) {
            $s->create('mod_cpm_vault_groups', function ($t) {
                $t->increments('id');
                $t->string('name', 80)->unique();
                $t->string('color', 9)->default('#0090dd');
                $t->string('builtins', 120)->default('username,password,ips,url,location');
                $t->text('fields_json')->nullable();   // πρότυπο: [{k,label,type,secret}]
                $t->text('info_json')->nullable();     // κοινά: [{k,label,type,secret,value(μη ευαίσθητα)}]
                $t->text('info_enc')->nullable();      // κοινά ευαίσθητα: enc(JSON {k: τιμή})
                $t->integer('created_by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
                $t->timestamp('updated_at')->nullable();
            });
        }
        /* Ονόματα βασικών πεδίων ΑΝΑ ΟΜΑΔΑ: στο SoftOne το «User» λέγεται «Serial Number» (23/10/2026). */
        if ($s->hasTable('mod_cpm_vault_groups') && !$s->hasColumn('mod_cpm_vault_groups', 'labels_json')) {
            $s->table('mod_cpm_vault_groups', function ($t) { $t->text('labels_json')->nullable(); });
        }
        if ($s->hasTable('mod_cpm_vault') && !$s->hasColumn('mod_cpm_vault', 'group_id')) {
            $s->table('mod_cpm_vault', function ($t) {
                $t->integer('group_id')->unsigned()->nullable()->index();
                $t->text('fields_json')->nullable();   // ΔΙΚΑ της πεδία, πέρα από το πρότυπο της ομάδας
                $t->text('extra_json')->nullable();    // τιμές μη ευαίσθητων πεδίων {k: τιμή}
                $t->text('extra_enc')->nullable();     // τιμές ευαίσθητων: enc(JSON {k: τιμή})
            });
            /* Ο ελεύθερος «τύπος» ήταν ήδη άτυπη ομάδα (SoftOne ×6, Skroutz…) — γίνεται πραγματική. */
            foreach (Capsule::table('mod_cpm_vault')->select('kind')->distinct()->pluck('kind') as $kn) {
                $kn = trim((string) $kn);
                if ($kn === '' || in_array(mb_strtolower($kn), ['άλλο', 'other'], true)) { continue; }
                $gid = Capsule::table('mod_cpm_vault_groups')->where('name', $kn)->value('id')
                    ?: Capsule::table('mod_cpm_vault_groups')->insertGetId(['name' => mb_substr($kn, 0, 80),
                        'created_at' => date('Y-m-d H:i:s'), 'updated_at' => date('Y-m-d H:i:s')]);
                Capsule::table('mod_cpm_vault')->where('kind', $kn)->update(['group_id' => $gid]);
            }
        }
        if (!$s->hasTable('mod_cpm_cv_jobs')) {
            $s->create('mod_cpm_cv_jobs', function ($t) {
                $t->increments('id');
                $t->integer('wp_id')->unsigned()->nullable()->index();  // αγγελία (wp-job-openings)
                $t->string('title', 190);
                $t->text('descr')->nullable();
                $t->text('skills')->nullable();                  // απαιτούμενες δεξιότητες
                $t->string('location', 120)->default('');
                $t->string('emptype', 40)->default('');          // τύπος απασχόλησης
                $t->string('title_en', 190)->nullable();         // αγγλική έκδοση
                $t->text('descr_en')->nullable();
                $t->text('skills_en')->nullable();
                $t->string('emptype_en', 40)->nullable();
                $t->string('image', 190)->nullable();            // cover εικόνα (preset stem ή '')
                $t->mediumText('descr_json')->nullable();        // δομημένες ενότητες (editor source, el+en)
                $t->boolean('active')->default(1);
                $t->timestamp('created_at')->nullable();
            });
        }
        // Γενικό μητρώο αρχείων (storage abstraction: local | s3) — για όλα τα modules
        if (!$s->hasTable('mod_cpm_storage')) {
            $s->create('mod_cpm_storage', function ($t) {
                $t->increments('id');
                $t->string('module', 40)->default('');        // cv, project, ticket, chat…
                $t->string('ref_type', 40)->default('');       // λογική οντότητα (π.χ. cv, task, message)
                $t->integer('ref_id')->unsigned()->default(0);
                $t->string('driver', 10)->default('local');    // local | s3
                $t->string('bucket', 120)->default('');
                $t->string('storage_key', 400);                // σχετικό key/path στο storage
                $t->string('orig_name', 255)->default('');
                $t->string('mime', 120)->default('');
                $t->unsignedBigInteger('size')->default(0);
                $t->string('kind', 20)->default('file');       // file | image | video | audio | doc
                $t->integer('uploaded_by')->unsigned()->default(0);
                $t->text('meta')->nullable();                  // json (π.χ. duration, dimensions)
                $t->timestamp('created_at')->nullable();
                $t->index(['module', 'ref_type', 'ref_id']);
                $t->index('driver');
            });
        }
        if (!$s->hasTable('mod_cpm_cv')) {
            $s->create('mod_cpm_cv', function ($t) {
                $t->increments('id');
                $t->string('source', 8)->default('wp');          // wp | form | manual
                $t->integer('wp_id')->unsigned()->nullable()->unique();
                $t->string('name', 150);
                $t->string('email', 150)->default('');
                $t->string('phone', 50)->default('');
                $t->integer('job_id')->unsigned()->nullable()->index();
                $t->string('job_title', 190)->default('');
                $t->text('letter')->nullable();
                $t->string('cv_stored', 140)->default('');
                $t->string('cv_name', 190)->default('');
                $t->string('cv_mime', 90)->default('');
                $t->integer('cv_storage_id')->unsigned()->nullable();    // → mod_cpm_storage (S3 migration)
                $t->string('photo', 140)->default('');            // headshot thumbnail (face detection)
                $t->integer('photo_storage_id')->unsigned()->nullable();
                $t->string('status', 12)->default('new');         // new/review/shortlist/interview/rejected/hired
                $t->tinyInteger('rating')->default(0);
                $t->integer('ai_score')->nullable();              // co-pilot 0-100
                $t->text('ai_json')->nullable();
                $t->string('ai_model', 40)->default('');          // ποιο μοντέλο αξιολόγησε
                $t->boolean('notified')->default(0);              // dedupe ειδοποίησης high-interest
                $t->text('interview_json')->nullable();           // ερωτήσεις + απαντήσεις συνέντευξης
                $t->text('interview_eval')->nullable();           // AI αξιολόγηση συνέντευξης
                $t->dateTime('interview_at')->nullable();         // προγραμματισμένη συνέντευξη
                $t->integer('assignee')->unsigned()->nullable()->index();
                $t->text('notes')->nullable();
                $t->timestamp('applied_at')->nullable();
                $t->timestamp('created_at')->nullable();
                $t->timestamp('updated_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_cv_comms')) {
            $s->create('mod_cpm_cv_comms', function ($t) {
                $t->increments('id');
                $t->integer('cv_id')->unsigned()->index();       // ιστορικό επικοινωνίας υποψηφίου
                $t->string('kind', 16)->default('email');        // email/note/interview
                $t->string('subject', 190)->default('');
                $t->text('body')->nullable();
                $t->integer('by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_library')) {
            $s->create('mod_cpm_library', function ($t) {
                $t->increments('id');
                $t->integer('admin_id')->unsigned()->index();    // ιδιωτική βιβλιοθήκη χειριστή
                $t->string('kind', 8)->default('note');          // note/link/file
                $t->string('title', 200);
                $t->string('category', 80)->default('')->index();
                $t->string('tags', 200)->default('');
                $t->text('body')->nullable();
                $t->string('url', 500)->default('');
                $t->string('stored', 120)->default('');
                $t->string('filename', 200)->default('');
                $t->integer('size')->unsigned()->default(0);
                $t->boolean('pinned')->default(0);
                $t->date('expires_at')->nullable();              // λήξη (συμβόλαιο/άδεια → alert)
                $t->boolean('shared')->default(0)->index();      // κοινό για την ομάδα
                $t->boolean('exp_notified')->default(0);
                $t->timestamp('created_at')->nullable();
                $t->timestamp('updated_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_todos')) {
            $s->create('mod_cpm_todos', function ($t) {
                $t->increments('id');
                $t->integer('admin_id')->unsigned()->index();    // προσωπικό πλάνο ανά project
                $t->integer('project_id')->unsigned()->default(0)->index();
                $t->string('text', 300);
                $t->boolean('done')->default(0);
                $t->integer('sort')->default(0);
                $t->timestamp('done_at')->nullable();
                $t->dateTime('remind_at')->nullable();           // υπενθύμιση με ώρα → καμπανάκι
                $t->boolean('remind_sent')->default(0);
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_worknote')) {
            $s->create('mod_cpm_worknote', function ($t) {
                $t->increments('id');
                $t->integer('admin_id')->unsigned();             // «πού έμεινα» ανά project
                $t->integer('project_id')->unsigned()->default(0);
                $t->text('note')->nullable();
                $t->timestamp('updated_at')->nullable();
                $t->unique(['admin_id', 'project_id']);
            });
        }
        if (!$s->hasTable('mod_cpm_prefs')) {
            $s->create('mod_cpm_prefs', function ($t) {
                $t->increments('id');
                $t->integer('admin_id')->unsigned();
                $t->string('pref', 40);                          // προσωπικές προτιμήσεις χρήστη
                $t->string('value', 190)->default('');
                $t->unique(['admin_id', 'pref']);
            });
        }
        if (!$s->hasTable('mod_cpm_deps')) {
            $s->create('mod_cpm_deps', function ($t) {
                $t->increments('id');
                $t->integer('task_id')->unsigned()->index();     // αυτό το task…
                $t->integer('depends_on')->unsigned()->index();  // …μπλοκάρεται από αυτό
                $t->unique(['task_id', 'depends_on']);
            });
        }
        if (!$s->hasTable('mod_cpm_files')) {
            $s->create('mod_cpm_files', function ($t) {
                $t->increments('id');
                $t->integer('task_id')->unsigned()->index();
                $t->string('filename', 190);
                $t->string('stored', 60);
                $t->integer('size')->unsigned()->default(0);
                $t->integer('admin_id')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }

        if (!$s->hasTable('mod_cpm_canned')) {
            $s->create('mod_cpm_canned', function ($t) {
                $t->increments('id');
                $t->string('title', 80);
                $t->text('body');
                $t->integer('sort')->default(0);
            });
        }

        if (!$s->hasTable('mod_cpm_automations')) {
            $s->create('mod_cpm_automations', function ($t) {
                $t->increments('id');
                $t->string('name', 120);
                $t->string('trigger', 20);            // task_status | ticket_status | lead_stage | sla_breach
                $t->string('tvalue', 60)->nullable(); // π.χ. status id / status name / stage key
                $t->string('action', 20);             // assign_task|ball|set_prio|notify|assign_ticket|escalate
                $t->string('avalue', 60)->nullable(); // π.χ. admin id / prio
                $t->tinyInteger('active')->default(1);
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_auto_log')) {
            $s->create('mod_cpm_auto_log', function ($t) {
                $t->increments('id');
                $t->integer('auto_id')->unsigned()->index();
                $t->string('ref', 64)->index();       // dedupe: π.χ. sla:ticketid
                $t->timestamp('created_at')->nullable();
            });
        }

        if (!$s->hasTable('mod_cpm_notifications')) {
            $s->create('mod_cpm_notifications', function ($t) {
                $t->increments('id');
                $t->integer('admin_id')->unsigned()->index();  // παραλήπτης
                $t->string('type', 20)->default('info');       // assign|comment|done|due|recurring|info
                $t->string('title', 255);
                $t->string('url', 255)->nullable();
                $t->tinyInteger('is_read')->default(0);
                $t->timestamp('created_at')->nullable();
            });
        }

        if (!$s->hasTable('mod_cpm_project_members')) {
            $s->create('mod_cpm_project_members', function ($t) {
                $t->increments('id');
                $t->integer('project_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned()->index();
                $t->unique(['project_id', 'admin_id']);
            });
        }

        if (!$s->hasTable('mod_cpm_interactions')) {
            $s->create('mod_cpm_interactions', function ($t) {
                $t->increments('id');
                $t->integer('lead_id')->unsigned()->nullable()->index();
                $t->integer('clientid')->unsigned()->nullable()->index();
                $t->string('kind', 10)->default('call');       // call|email|meeting|note
                $t->string('summary', 255);
                $t->text('detail')->nullable();
                $t->integer('admin_id')->unsigned()->nullable();
                $t->dateTime('happened_at');
                $t->date('followup_date')->nullable();          // εκκρεμής επόμενη ενέργεια
                $t->string('followup_note', 200)->nullable();
                $t->tinyInteger('followup_done')->default(0);
                $t->timestamp('created_at')->nullable();
            });
        }

        if (!$s->hasColumn('mod_cpm_offers', 'lead_id')) {
            $s->table('mod_cpm_offers', function ($t) {
                $t->integer('lead_id')->unsigned()->nullable()->index();
            });
        }

        if (!$s->hasTable('mod_cpm_activity')) {
            $s->create('mod_cpm_activity', function ($t) {
                $t->increments('id');
                $t->integer('task_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned()->nullable();
                $t->string('action', 40);
                $t->string('detail', 255)->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }

        /* ── Προσφορές με δομημένη κοστολόγηση ──
           Η προσφορά PharmacyOne δεν είναι ένα ποσό: είναι μια **ρύθμιση**
           (users, υποκαταστήματα, modules, εκπτώσεις) από την οποία βγαίνει το
           ποσό και το έγγραφο. Κρατάμε τη ρύθμιση ώστε να ξανανοίγει και να
           αναθεωρείται, αντί να ξαναγράφεται από την αρχή. */
        foreach (['kind' => 'str', 'config' => 'text'] as $col => $kind) {
            if ($s->hasTable('mod_cpm_offers') && !$s->hasColumn('mod_cpm_offers', $col)) {
                $s->table('mod_cpm_offers', function ($t) use ($col, $kind) {
                    $kind === 'text' ? $t->text($col)->nullable()
                                     : $t->string($col, 20)->default('plain');
                });
            }
        }
        /* ── Παράπονα πελατών ──
           Δεν είναι ticket (αίτημα) ούτε επικοινωνία (καταγραφή επαφής): είναι
           **δυσαρέσκεια**, με δικό της κύκλο ζωής — ανοιχτό, σε χειρισμό,
           λυμένο — και δικό της απολογισμό. Γι' αυτό έχει δικό της μητρώο,
           συνδεδεμένο όμως με ό,τι το γέννησε (κλήση, ticket, έργο). */
        if (!$s->hasTable('mod_cpm_complaints')) {
            $s->create('mod_cpm_complaints', function ($t) {
                $t->increments('id');
                $t->integer('clientid')->unsigned()->nullable()->index();
                $t->integer('lead_id')->unsigned()->nullable();
                $t->string('contact', 120)->nullable();      // ποιος παραπονέθηκε ονομαστικά
                $t->string('category', 16)->default('other');
                $t->tinyInteger('severity')->default(2);     // 1 ήπιο · 2 σοβαρό · 3 κρίσιμο
                $t->string('summary', 255);
                $t->text('detail')->nullable();
                $t->string('source', 12)->default('call');   // πώς έφτασε σε εμάς
                $t->integer('ticketid')->unsigned()->nullable();
                $t->integer('task_id')->unsigned()->nullable();
                $t->integer('project_id')->unsigned()->nullable();
                $t->integer('interaction_id')->unsigned()->nullable();
                $t->string('status', 10)->default('open')->index();   // open|progress|resolved|rejected
                $t->integer('owner_id')->unsigned()->nullable()->index();
                $t->integer('created_by')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
                $t->timestamp('updated_at')->nullable();
                $t->integer('resolved_by')->unsigned()->nullable();
                $t->timestamp('resolved_at')->nullable();
                $t->text('resolution')->nullable();
                $t->string('cause', 120)->nullable();        // τι το προκάλεσε — για το μοτίβο
                $t->tinyInteger('informed')->default(0);     // γύρισε κάποιος στον πελάτη;
            });
        }
        /* ── Ζήτα βοήθεια ──
           Ένας εμπλεκόμενος ζητά ζωντανά τη βοήθεια συναδέλφου: «κάλεσέ με, θέλω
           να το συζητήσουμε». Δεν είναι task ούτε ticket — είναι μια επείγουσα
           προσωπική έκκληση που πρέπει να «κάνει μπαμ» στην οθόνη του παραλήπτη.
           seen_at = πότε ειδοποιήθηκε δυνατά (ώστε να μη ξαναχτυπήσει το popup). */
        if (!$s->hasTable('mod_cpm_help')) {
            $s->create('mod_cpm_help', function ($t) {
                $t->increments('id');
                $t->integer('from_admin')->unsigned()->index();
                $t->integer('to_admin')->unsigned()->index();
                $t->integer('task_id')->unsigned()->nullable();   // προαιρετικό «κομμάτι»
                $t->string('kind', 8)->default('help');           // help|voice
                $t->text('message');
                $t->string('status', 10)->default('open')->index();  // open|done
                $t->timestamp('seen_at')->nullable();
                $t->timestamp('done_at')->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }
        /* ── Push notifications (Web Push / VAPID) ──
           Συνδρομές συσκευών ανά χρήστη· μια ειδοποίηση φεύγει σε όλες τις
           ενεργές του συσκευές, ώστε να τον βρίσκει και με κλειστή εφαρμογή. */
        if (!$s->hasTable('mod_cpm_push_subs')) {
            $s->create('mod_cpm_push_subs', function ($t) {
                $t->increments('id');
                $t->integer('admin_id')->unsigned()->index();
                $t->string('endpoint', 500)->unique();
                $t->string('p256dh', 200);
                $t->string('auth', 100);
                $t->string('ua', 160)->nullable();
                $t->timestamp('created_at')->nullable();
                $t->timestamp('used_at')->nullable();
            });
        }
        if ($s->hasTable('mod_cpm_help') && !$s->hasColumn('mod_cpm_help', 'kind')) {
            $s->table('mod_cpm_help', function ($t) { $t->string('kind', 8)->default('help')->after('task_id'); });
        }
        /* ── Ψευδώνυμο απάντησης ticket ──
           Όταν μια απάντηση φεύγει προς τον πελάτη «ως Support Team» (δημόσιο
           λογαριασμός), η απάντηση καταγράφεται στο WHMCS με τον λογαριασμό-
           ψευδώνυμο. Κρατάμε εδώ ΠΟΙΟΣ πραγματικά την έγραψε, ώστε η εσωτερική
           απόδοση να μη χάνεται — ο πελάτης βλέπει «Support Team», η ομάδα
           βλέπει το πραγματικό όνομα. */
        if (!$s->hasTable('mod_cpm_ticket_alias')) {
            $s->create('mod_cpm_ticket_alias', function ($t) {
                $t->increments('id');
                $t->integer('reply_id')->unsigned()->index();   // tblticketreplies.id
                $t->integer('tid')->unsigned()->index();        // tbltickets.id
                $t->integer('real_admin_id')->unsigned();       // ποιος όντως απάντησε
                $t->timestamp('created_at')->nullable();
            });
        }
        /* ── Απορριφθέντα quotes (tombstone) ──
           Τα WHMCS quotes είναι η πηγή αλήθειας και το adoptQuotes() τα
           υιοθετεί ξανά σε κάθε φόρτωση. Όταν ο χρήστης ΔΙΑΓΡΑΨΕΙ μια προσφορά
           που ήταν δεμένη σε quote, δεν φτάνει να σβήσουμε την καρτέλα — θα
           ξαναεμφανιζόταν στο «Νέα». Κρατάμε εδώ ποια quotes «βγήκαν από το
           pipeline» ώστε το adoptQuotes να τα αγνοεί. Το ίδιο το WHMCS quote
           ΔΕΝ πειράζεται (λογιστική ακεραιότητα). */
        if (!$s->hasTable('mod_cpm_offer_dismissed')) {
            $s->create('mod_cpm_offer_dismissed', function ($t) {
                $t->increments('id');
                $t->integer('quoteid')->unsigned()->unique();   // tblquotes.id
                $t->integer('admin_id')->unsigned()->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }
        /* ── Σχόλια/ερωτήσεις προσφοράς (πελάτης ↔ ομάδα) ──
           Νήμα πάνω στην προσφορά: ο πελάτης ρωτά από το portal, η ομάδα απαντά
           από το PM. by_type ξεχωρίζει ποιος έγραψε· τα read_* για «αδιάβαστα». */
        if (!$s->hasTable('mod_cpm_offer_comments')) {
            $s->create('mod_cpm_offer_comments', function ($t) {
                $t->increments('id');
                $t->integer('offer_id')->unsigned()->index();
                $t->integer('quoteid')->unsigned()->index();     // για γρήγορο lookup από το portal
                $t->string('by_type', 8);                        // 'client' | 'admin'
                $t->integer('by_id')->unsigned()->nullable();    // client id ή admin id
                $t->text('body');
                $t->timestamp('created_at')->nullable();
                $t->timestamp('read_by_client_at')->nullable();
                $t->timestamp('read_by_team_at')->nullable();
            });
        }
        /* Οι σημειώσεις χειρισμού: τι έγινε, πότε, από ποιον. */
        if (!$s->hasTable('mod_cpm_complaint_notes')) {
            $s->create('mod_cpm_complaint_notes', function ($t) {
                $t->increments('id');
                $t->integer('complaint_id')->unsigned()->index();
                $t->integer('admin_id')->unsigned()->nullable();
                $t->string('kind', 12)->default('note');     // note|status|assign|resolve|informed
                $t->text('body')->nullable();
                $t->timestamp('created_at')->nullable();
            });
        }
        /* ── Καταγραφή κλήσης ──
           Ο πίνακας επικοινωνιών κρατούσε μόνο «σε ποιον» και «τι». Για να
           καταχωρείς μια κλήση σε δεκαπέντε δευτερόλεπτα χρειάζεται και ο
           αριθμός (συχνά ο καλών δεν είναι καν στο μητρώο), η κατεύθυνση, η
           διάρκεια, και το τι βγήκε από αυτήν — εργασία ή ticket. */
        foreach (['phone' => 'str40', 'caller' => 'str120', 'direction' => 'str4',
                  'minutes' => 'int', 'task_id' => 'int', 'ticketid' => 'int'] as $col => $kind) {
            if ($s->hasTable('mod_cpm_interactions') && !$s->hasColumn('mod_cpm_interactions', $col)) {
                $s->table('mod_cpm_interactions', function ($t) use ($col, $kind) {
                    if ($kind === 'int') { $t->integer($col)->unsigned()->nullable(); }
                    elseif ($kind === 'str4') { $t->string($col, 4)->nullable(); }   // in | out
                    elseif ($kind === 'str40') { $t->string($col, 40)->nullable(); }
                    else { $t->string($col, 120)->nullable(); }
                });
            }
        }
        /* ── Λεπτομερή δικαιώματα: χρειάζονται χώρο ──
           Το `areas` κρατούσε ως 160 χαρακτήρες, αρκετοί για 8 κλειδιά ενοτήτων.
           Τώρα κρατά και κλειδιά δυνατοτήτων («projects.board»), που είναι
           δεκάδες — αλλιώς η λίστα κοβόταν σιωπηλά και χάνονταν δικαιώματα. */
        if ($s->hasColumn('mod_cpm_teams', 'areas')) {
            try {
                Capsule::statement('ALTER TABLE mod_cpm_teams MODIFY areas TEXT NULL');
            } catch (\Throwable $e) {
            }
        }
        if ($s->hasColumn('mod_cpm_prefs', 'value')) {
            try {
                Capsule::statement('ALTER TABLE mod_cpm_prefs MODIFY value TEXT NULL');
            } catch (\Throwable $e) {
            }
        }
        /* Πρότυπα δικαιωμάτων: ονομασμένα πακέτα που γεμίζουν γρήγορα τα
           κουτάκια μιας ομάδας. ΔΕΝ είναι δεύτερο μητρώο — τα δικαιώματα
           εξακολουθούν να ζουν πάνω στην ομάδα. */
        if (!$s->hasTable('mod_cpm_perm_presets')) {
            $s->create('mod_cpm_perm_presets', function ($t) {
                $t->increments('id');
                $t->string('name', 60);
                $t->string('descr', 200)->nullable();
                $t->text('caps')->nullable();
                $t->integer('sort')->default(0);
                $t->timestamp('created_at')->nullable();
            });
        }
        /* ── Κάλυψη χρόνου (προαγορά ή προσφορά) ──
           Ο χρεώσιμος χρόνος πρέπει να προέρχεται από κάπου: είτε από την
           προαγορά του πελάτη, είτε από εγκεκριμένη προσφορά που καλύπτει
           συγκεκριμένο έργο. Ό,τι δεν καλύπτεται μένει «ακάλυπτο» και από εκεί
           βγαίνει η επόμενη προσφορά — δεν βυθίζουμε την προαγορά σε αρνητικό,
           γιατί το αρνητικό υπόλοιπο κρύβει το τι πρέπει να τιμολογηθεί. */
        if ($s->hasTable('mod_cpm_offers') && !$s->hasColumn('mod_cpm_offers', 'covered_minutes')) {
            $s->table('mod_cpm_offers', function ($t) {
                $t->integer('covered_minutes')->unsigned()->nullable();  // πόσο χρόνο καλύπτει η προσφορά
            });
        }
        /* Χρονόμετρο που έκλεισε ΤΟ ΣΥΣΤΗΜΑ (αποσύνδεση) — όχι ο άνθρωπος. Μετρά ως χρόνος,
           αλλά φαίνεται χωριστά: είναι ανεπιβεβαίωτος (12/12/2026, ήταν 15% του μήνα). */
        if ($s->hasTable('mod_cpm_timelogs') && !$s->hasColumn('mod_cpm_timelogs', 'auto_closed')) {
            $s->table('mod_cpm_timelogs', function ($t) { $t->tinyInteger('auto_closed')->default(0); });
            Capsule::table('mod_cpm_timelogs')->where('note', 'like', '%έκλεισε αυτόματα%')->update(['auto_closed' => 1]);
        }
        foreach (['cover' => 'str', 'cover_offer_id' => 'int', 'cover_minutes' => 'int'] as $col => $kind) {
            if ($s->hasTable('mod_cpm_timelogs') && !$s->hasColumn('mod_cpm_timelogs', $col)) {
                $s->table('mod_cpm_timelogs', function ($t) use ($col, $kind) {
                    $kind === 'int' ? $t->integer($col)->unsigned()->nullable()
                                    : $t->string($col, 10)->nullable();   // prepaid | offer | none
                });
            }
        }
        /* ── Μετάπτωση δικαιωμάτων στις ενότητες του μενού (μία φορά) ──
           Το `sales` λεγόταν «Πωλήσεις» και κρατούσε CRM + προσφορές, ενώ το
           «Πελάτης 360°» κρεμόταν από το `support`. Στο μενού είναι πια μία
           ενότητα, «Πελάτες», άρα ένα δικαίωμα: `clients`. Όποιος είχε είτε
           `sales` είτε `support` το παίρνει, για να μη χάσει κανείς την
           καρτέλα πελάτη που έβλεπε χθες. Τρέχει μία φορά και σφραγίζεται,
           αλλιώς κάθε install θα ξαναέδινε ό,τι αφαίρεσε ο διαχειριστής. */
        $seal = Capsule::table('tbladdonmodules')->where('module', 'cloudonprojects')
            ->where('setting', 'areas_menu_v2')->value('value');
        if ($seal !== 'done') {
            $fix = function ($raw) {
                $k = array_filter(array_map('trim', explode(',', (string) $raw)));
                if (in_array('sales', $k, true) || in_array('support', $k, true)) {
                    $k[] = 'clients';
                }
                $k = array_diff($k, ['sales']);
                $order = ['clients', 'support', 'projects', 'reports', 'finance', 'hr', 'admin'];
                return implode(',', array_values(array_intersect($order, array_unique($k))));
            };
            if (Capsule::schema()->hasColumn('mod_cpm_teams', 'areas')) {
                foreach (Capsule::table('mod_cpm_teams')->get(['id', 'areas']) as $tm) {
                    $nw = $fix($tm->areas);
                    if ($nw !== (string) $tm->areas) {
                        Capsule::table('mod_cpm_teams')->where('id', $tm->id)->update(['areas' => $nw]);
                    }
                }
            }
            if (Capsule::schema()->hasTable('mod_cpm_prefs')) {
                foreach (Capsule::table('mod_cpm_prefs')->where('pref', 'areas')->get() as $pr) {
                    $nw = $fix($pr->value);
                    if ($nw !== (string) $pr->value && trim((string) $pr->value) !== '') {
                        Capsule::table('mod_cpm_prefs')->where('id', $pr->id)->update(['value' => $nw]);
                    }
                }
            }
            Capsule::table('tbladdonmodules')->insert(['module' => 'cloudonprojects',
                'setting' => 'areas_menu_v2', 'value' => 'done']);
        }

        /* Ένας πελάτης δεν έχει ένα τηλέφωνο και ένα email: έχει λογιστήριο, τεχνικό,
           ιδιοκτήτη — και συχνά υποκαταστήματα με δικά τους στοιχεία. Το WHMCS κρατά
           ένα ζευγάρι· εδώ κρατάμε όσα χρειάζεται η καθημερινή δουλειά. */
        if (!$s->hasTable('mod_cpm_client_contacts')) {
            $s->create('mod_cpm_client_contacts', function ($t) {
                $t->increments('id');
                $t->integer('clientid')->unsigned()->index();
                $t->integer('branch_id')->unsigned()->nullable()->index();   // ανήκει σε υποκατάστημα
                $t->string('kind', 8)->default('phone');      // phone | email
                $t->string('value', 160);
                $t->string('label', 60)->nullable();          // «λογιστήριο», «τεχνικός», …
                $t->integer('sort')->default(0);
                $t->timestamp('created_at')->nullable();
            });
        }
        if (!$s->hasTable('mod_cpm_client_branches')) {
            $s->create('mod_cpm_client_branches', function ($t) {
                $t->increments('id');
                $t->integer('clientid')->unsigned()->index();
                $t->string('name', 120);
                $t->string('address', 200)->nullable();
                $t->string('city', 80)->nullable();
                $t->string('note', 300)->nullable();
                $t->tinyInteger('active')->default(1);
                $t->integer('sort')->default(0);
                $t->timestamp('created_at')->nullable();
            });
        }

        /* «Ακυρωμένο»: εργασία που δεν θα γίνει ποτέ. Μετράει ως κλειστή (δεν κρέμεται
           στις ανοιχτές) αλλά ξεχωρίζει από το «Ολοκληρώθηκε» στις αναφορές. */
        if ($s->hasTable('mod_cpm_statuses')
            && !Capsule::table('mod_cpm_statuses')->where('title', 'Ακυρωμένο')->exists()) {
            Capsule::table('mod_cpm_statuses')->insert(['title' => 'Ακυρωμένο',
                'color' => '#8595ac', 'sort' => 10, 'is_done' => 1]);
        }

        /* ΦΑΣΗ ΚΑΤΑΣΤΑΣΗΣ (20/09/2026). Μέχρι τώρα κάθε οθόνη μάντευε τι σημαίνει μια
           κατάσταση από τη σειρά της ή από σκληρά ids (2 = «σε εξέλιξη»), και το
           «Ακυρωμένο» μετρούσε ως ολοκληρωμένο παντού. Η φάση το λέει ρητά:
           wait (Backlog, Ανατέθηκε, αναμονές) · work (Σε εξέλιξη) · after (Έλεγχος,
           Δοκιμή, Προς τιμολόγηση — η δουλειά τελείωσε, περιμένει άλλον) · done · cancel.
           Η is_done μένει ως παράγωγο (done ή cancel) για τον παλιό κώδικα. */
        if ($s->hasTable('mod_cpm_statuses') && !$s->hasColumn('mod_cpm_statuses', 'phase')) {
            Capsule::statement('ALTER TABLE mod_cpm_statuses ADD COLUMN `phase` varchar(8) NULL');
        }
        if ($s->hasTable('mod_cpm_statuses') && Capsule::table('mod_cpm_statuses')->whereNull('phase')->exists()) {
            $guess = function ($title, $isDone) {
                $t = mb_strtolower((string) $title);
                if (preg_match('/ακυρ|cancel/u', $t)) { return 'cancel'; }
                if ($isDone) { return 'done'; }
                if (preg_match('/εξέλιξ|progress|doing/u', $t)) { return 'work'; }
                if (preg_match('/έλεγχ|δοκιμ|test|review|τιμολ|invoice|bill|qa/u', $t)) { return 'after'; }
                return 'wait';
            };
            foreach (Capsule::table('mod_cpm_statuses')->whereNull('phase')->get() as $st) {
                Capsule::table('mod_cpm_statuses')->where('id', $st->id)->update(['phase' => $guess($st->title, (int) $st->is_done)]);
            }
            /* Μία φορά: οι τελικές στο τέλος, οι υπόλοιπες στη λογική σειρά της ροής. */
            $order = ['wait' => 0, 'work' => 1, 'after' => 2, 'done' => 3, 'cancel' => 4];
            $rows = Capsule::table('mod_cpm_statuses')->get()->all();
            usort($rows, function ($a, $b) use ($order) {
                /* Backlog πάντα πρώτο, «Ανατέθηκε» δεύτερο· μετά ό,τι λέει η φάση και η παλιά σειρά. */
                $w = function ($r) use ($order) {
                    $t = mb_strtolower($r->title);
                    $pre = strpos($t, 'backlog') !== false ? -2 : (preg_match('/ανατέθ|assigned/u', $t) ? -1 : 0);
                    return [$order[$r->phase] ?? 0, $pre, (int) $r->sort];
                };
                return $w($a) <=> $w($b);
            });
            $i = 1;
            foreach ($rows as $r) { Capsule::table('mod_cpm_statuses')->where('id', $r->id)->update(['sort' => $i++]); }
        }

        /* Οι «Ενέργειες» δέχονται πλέον πολλές γραμμές και κώδικα — το varchar(200)
           έκοβε ένα stack trace στη μέση. */
        if ($s->hasTable('mod_cpm_checklist')) {
            $col = Capsule::select("SHOW COLUMNS FROM mod_cpm_checklist LIKE 'title'");
            if ($col && stripos($col[0]->Type, 'varchar') !== false) {
                Capsule::statement('ALTER TABLE mod_cpm_checklist MODIFY title TEXT NOT NULL');
            }
        }

        /* ── Χρεώνεται ο χρόνος αυτής της εργασίας; ──────────────────────────
           Το κουτάκι «Χρεώσιμο» έπαιρνε πάντα προεπιλογή «ναι, αφού υπάρχει πελάτης»
           και ΞΑΝΑΓΥΡΝΟΥΣΕ σε «ναι» σε κάθε ξαναχτίσιμο της καρτέλας: ο χειριστής το
           ξετσέκαρε και δεν έμενε ποτέ (αναφορά 15/9/2026). Η απόφαση ανήκει στην
           ΕΡΓΑΣΙΑ — υπάρχει δουλειά που δεν χρεώνεται ποτέ (καλή θέληση, δικό μας
           λάθος, καλυμμένη από συμβόλαιο). NULL = αυτόματο (πελάτης → ναι). */
        if (!$s->hasColumn('mod_cpm_tasks', 'bill_default')) {
            $s->table('mod_cpm_tasks', function ($t) {
                $t->tinyInteger('bill_default')->nullable();   // null=αυτόματο, 0=ποτέ, 1=πάντα
            });
        }

        /* ── Αριθμός ticket από την ΠΑΛΙΑ πλατφόρμα ──────────────────────────
           Το `ticketid` είναι και μένει ΞΕΝΟ ΚΛΕΙΔΙ στο tbltickets.id του WHMCS.
           Αν βάζαμε εκεί έναν αριθμό παλιάς πλατφόρμας, θα «κούμπωνε» σε άσχετο
           ticket του WHMCS (το 4821 της παλιάς = το ticket 4821 του WHMCS) και η
           εργασία θα εμφάνιζε ξένο πελάτη, ξένο SLA, ξένη συνομιλία. Γι' αυτό
           χωριστό πεδίο, κείμενο: είναι ΑΝΑΦΟΡΑ, όχι σύνδεσμος. */
        if (!$s->hasColumn('mod_cpm_tasks', 'ticket_ref')) {
            $s->table('mod_cpm_tasks', function ($t) {
                $t->string('ticket_ref', 40)->nullable()->index();   // π.χ. «4821» της παλιάς πλατφόρμας
            });
        }

        /* Ίδιος λόγος με τις «Ενέργειες»: μια σημείωση ολοκλήρωσης μπορεί κάλλιστα να
           ξεπεράσει τους 500 χαρακτήρες — και τότε κοβόταν σιωπηλά. */
        if ($s->hasColumn('mod_cpm_tasks', 'completed_note')) {
            $col = Capsule::select("SHOW COLUMNS FROM mod_cpm_tasks LIKE 'completed_note'");
            if ($col && stripos($col[0]->Type, 'varchar') !== false) {
                Capsule::statement('ALTER TABLE mod_cpm_tasks MODIFY completed_note TEXT NULL');
            }
        }

        /* Η ραχοκοκαλιά πελάτης → προϊόν → τμήμα → έργο. Δες lib/Catalog.php. */
        Catalog::install();

        /* Άνθρωποι, ρόλοι και ειδικότητες — το έδαφος της δεξαμενής. Δες lib/Pool.php. */
        Pool::install();

        /* Εισερχόμενα: τι ήρθε σε μένα, από ποιον, πότε, αν το είδα. Δες lib/Inbox.php. */
        Inbox::install();
        /* Δεύτερη γραμμή ειδοποίησης (Windows/κινητό): «ποιος, τι, απόσπασμα» — 23/10/2026. */
        if ($s->hasTable('mod_cpm_notifications') && !$s->hasColumn('mod_cpm_notifications', 'body')) {
            $s->table('mod_cpm_notifications', function ($t) { $t->string('body', 255)->nullable(); });
        }
        /* (23/10/2026 β) Ολόκληρο το μήνυμα που συνόδευσε τη μπάλα — όχι 255 χαρακτήρες. */
        if ($s->hasColumn('mod_cpm_notifications', 'body')) {
            $bc = Capsule::select("SHOW COLUMNS FROM mod_cpm_notifications LIKE 'body'");
            if ($bc && stripos($bc[0]->Type, 'varchar') !== false) { Capsule::statement('ALTER TABLE mod_cpm_notifications MODIFY body TEXT NULL'); }
        }
        /* (26/10/2026) Ποιες ειδοποιήσεις ξύπνησαν συσκευή (pushed) και ως ποια έχει δείξει ΚΑΘΕ συσκευή
           (last_notif_id): στο άνοιγμα του PC έρχονταν δεκάδες «ξυπνήματα» και το καθένα έδειχνε ξανά
           την τελευταία. Τώρα κάθε ειδοποίηση φαίνεται μία φορά ανά συσκευή. */
        if ($s->hasTable('mod_cpm_notifications') && !$s->hasColumn('mod_cpm_notifications', 'pushed')) {
            $s->table('mod_cpm_notifications', function ($t) { $t->tinyInteger('pushed')->default(0); });
        }
        if ($s->hasTable('mod_cpm_push_subs') && !$s->hasColumn('mod_cpm_push_subs', 'last_notif_id')) {
            $s->table('mod_cpm_push_subs', function ($t) { $t->integer('last_notif_id')->unsigned()->default(0); });
            Capsule::statement('UPDATE mod_cpm_push_subs s SET last_notif_id = (SELECT COALESCE(MAX(id), 0) FROM mod_cpm_notifications)');
        }

        /* ΤΙ ΕΓΙΝΕ ΜΕ ΤΗ ΣΥΣΚΕΨΗ ΟΤΑΝ ΠΕΡΑΣΕ Η ΩΡΑ ΤΗΣ. Χωρίς αυτό, στο end_dt
           ο χειριστής γινόταν αυτόματα «διαθέσιμος» ενώ η σύσκεψη συνεχιζόταν —
           και όποιος τον έψαχνε νόμιζε ότι είναι ελεύθερος. */
        if ($s->hasTable('mod_cpm_events') && !$s->hasColumn('mod_cpm_events', 'outcome')) {
            $s->table('mod_cpm_events', function ($t) {
                $t->string('outcome', 10)->nullable();        // done — όταν έφυγαν ΟΛΟΙ
                $t->timestamp('outcome_at')->nullable();
                $t->integer('outcome_by')->unsigned()->nullable();
                $t->smallInteger('extended_min')->default(0);
            });
        }

        /* Η ΕΚΒΑΣΗ ΕΙΝΑΙ ΑΤΟΜΙΚΗ, ΟΧΙ ΤΗΣ ΣΥΣΚΕΨΗΣ. Σε σύσκεψη με πέντε άτομα
           δύο μπορεί να έχουν φύγει και τρεις να συνεχίζουν. Αν η απάντηση
           κρατιόταν πάνω στη σύσκεψη, ο πρώτος που απαντά θα την έκλεινε για
           όλους — και η παράταση θα κρατούσε «σε σύσκεψη» ακόμη κι όποιον έχει
           ήδη βγει. Η προγραμματισμένη ώρα (events.end_dt) μένει ΤΟ ΠΛΑΝΟ και
           δεν πειράζεται· εδώ ζει η πραγματικότητα του καθενός. */
        if ($s->hasTable('mod_cpm_event_rsvp') && !$s->hasColumn('mod_cpm_event_rsvp', 'until_dt')) {
            $s->table('mod_cpm_event_rsvp', function ($t) {
                $t->dateTime('until_dt')->nullable();         // η ΔΙΚΗ ΤΟΥ ώρα λήξης
                $t->dateTime('left_at')->nullable();          // πότε βγήκε
                $t->string('outcome', 10)->nullable();        // done
                $t->timestamp('outcome_at')->nullable();
                $t->smallInteger('extended_min')->default(0);
            });
        }

        /* ΠΟΥ ΑΝΗΚΕΙ Ο ΧΡΟΝΟΣ ΤΗΣ ΚΛΗΣΗΣ. Ο χρόνος ομιλίας μετριέται μόνος του,
           αλλά χωρίς απόδοση είναι ανώνυμος όγκος: ξέρεις ότι μίλησε δύο ώρες,
           δεν ξέρεις σε τι. Ο πελάτης υπάρχει ήδη στην κλήση· λείπουν η εργασία
           και το έργο, και το «τι ήταν» (category — υπήρχε αλλά κενό σε 15.986). */
        if ($s->hasTable('mod_cpm_calls') && !$s->hasColumn('mod_cpm_calls', 'task_id')) {
            $s->table('mod_cpm_calls', function ($t) {
                $t->integer('task_id')->unsigned()->nullable()->index();
                $t->integer('project_id')->unsigned()->nullable()->index();
            });
        }

        /* ΜΙΑ λίστα προϊόντων για tickets, τηλεφωνικό κατάλογο και ρόλους.
           Επαναλήψιμο και ακίνδυνο: ό,τι ήδη ταιριάζει το αφήνει ήσυχο. */
        Catalog::unify(false);
    }

    /* ------------------------------------------------------------------ */
    /* Projects (1.3)                                                     */
    /* ------------------------------------------------------------------ */

    public static function projects($includeArchived = false)
    {
        $q = Capsule::table('mod_cpm_projects')->orderBy('name');
        if (!$includeArchived) {
            $q->where('status', 'active');
        }
        return $q->get();
    }

    public static function project($id)
    {
        return Capsule::table('mod_cpm_projects')->where('id', (int) $id)->first();
    }

    public static function saveProject($id, array $data)
    {
        $now = date('Y-m-d H:i:s');
        $data['updated_at'] = $now;
        if ($id) {
            Capsule::table('mod_cpm_projects')->where('id', (int) $id)->update($data);
            return (int) $id;
        }
        $data['created_at'] = $now;
        return (int) Capsule::table('mod_cpm_projects')->insertGetId($data);
    }

    /** Project for a support department (for auto-tasks). */
    public static function projectForDept($deptid)
    {
        return Capsule::table('mod_cpm_projects')
            ->where('deptid', (int) $deptid)->where('status', 'active')
            ->orderBy('id')->first();
    }

    /* ------------------------------------------------------------------ */
    /* Statuses (1.4)                                                     */
    /* ------------------------------------------------------------------ */

    /** Οι φάσεις μιας κατάστασης — η ΜΟΝΗ ερμηνεία του «τι σημαίνει» μια στήλη. */
    const PHASES = ['wait' => 'Αναμονή (δεν έχει ξεκινήσει ή περιμένει)', 'work' => 'Σε εξέλιξη (δουλεύεται τώρα)',
        'after' => 'Μετά την εργασία (έλεγχος, δοκιμή, τιμολόγηση)', 'done' => 'Ολοκληρωμένο', 'cancel' => 'Ακυρωμένο (δεν θα γίνει)'];

    /** Όλες οι καταστάσεις, τελικές πάντα στο τέλος. */
    public static function statuses()
    {
        return Capsule::table('mod_cpm_statuses')
            ->orderByRaw("CASE phase WHEN 'done' THEN 1 WHEN 'cancel' THEN 2 ELSE 0 END")->orderBy('sort')->get();
    }

    /** Ids καταστάσεων μιας ή περισσότερων φάσεων. Ποτέ κενό: [0] για να μην σπάει το whereIn. */
    public static function statusIds($phases)
    {
        $ids = Capsule::table('mod_cpm_statuses')->whereIn('phase', (array) $phases)->pluck('id')->all();
        return array_map('intval', $ids) ?: [0];
    }

    /**
     * ΣΕ ΠΟΙΟΝ ΕΙΝΑΙ ΤΟ TICKET (11/12/2026) — ΕΝΑΣ κανόνας για λίστα, καρτέλες, αριθμούς και αυτόματο κλείσιμο.
     * Σε εμάς, αν: (α) το τελευταίο μήνυμα είναι του πελάτη, Ή (β) έχει ανοιχτή εργασία που ΔΕΝ είναι σε στήλη
     * «περιμένει πελάτη» (cust_wait). Μια ενημέρωση προς τον πελάτη («το προωθήσαμε») δεν δίνει πια τη μπάλα σε αυτόν.
     * @param string $t alias/όνομα του tbltickets στο query
     */
    public static function tkOursSql($t = 'tbltickets')
    {
        return "(COALESCE((SELECT r.admin FROM tblticketreplies r WHERE r.tid = $t.id ORDER BY r.id DESC LIMIT 1), '') = ''"
            . " OR EXISTS (SELECT 1 FROM mod_cpm_tasks k JOIN mod_cpm_statuses s ON s.id = k.status_id"
            . " WHERE k.ticketid = $t.id AND s.is_done = 0 AND s.cust_wait = 0))";
    }

    /** Κλειστές = ολοκληρωμένες + ακυρωμένες (ό,τι έλεγε παλιά η is_done). */
    public static function closedStatusIds() { return self::statusIds(['done', 'cancel']); }

    /** Η κατάσταση «Ολοκληρώθηκε» — μία, ΟΧΙ το «Ακυρωμένο». */
    public static function doneStatusId()
    {
        return (int) (Capsule::table('mod_cpm_statuses')->where('phase', 'done')->orderBy('sort')->value('id')
            ?: Capsule::table('mod_cpm_statuses')->where('is_done', 1)->orderBy('sort')->value('id'));
    }

    /** Τελείωσε η δουλειά ΠΑΝΩ στην εργασία σε αυτή την κατάσταση; (after, done, cancel) */
    public static function statusEndsWork($id)
    {
        $st = self::status($id);
        return $st ? in_array((string) $st->phase, ['after', 'done', 'cancel'], true) : false;
    }

    public static function firstStatusId()
    {
        return (int) Capsule::table('mod_cpm_statuses')->orderBy('sort')->value('id');
    }

    public static function status($id)
    {
        return Capsule::table('mod_cpm_statuses')->where('id', (int) $id)->first();
    }

    /* ------------------------------------------------------------------ */
    /* Tasks (1.5)                                                        */
    /* ------------------------------------------------------------------ */

    public static function task($id)
    {
        return Capsule::table('mod_cpm_tasks')->where('id', (int) $id)->first();
    }

    public static function taskForTicket($ticketid)
    {
        return Capsule::table('mod_cpm_tasks')->where('ticketid', (int) $ticketid)->first();
    }

    /**
     * Ποιοι λείπουν μια ημέρα: σήμανση «Άδεια» (kind='leave') στο ημερολόγιο.
     * Το κύκλωμα αδειών καταργήθηκε (22/10/2026 — οι άδειες ζουν σε εξωτερικό σύστημα).
     * @return array [admin_id => 'Άδεια']
     */
    public static function awayOn($date)
    {
        $out = [];
        foreach (Capsule::table('mod_cpm_events')->where('kind', 'leave')
                ->where('start_dt', '<=', $date . ' 23:59:59')->where('end_dt', '>=', $date . ' 00:00:00')
                ->pluck('attendees') as $att) {
            foreach (array_filter(array_map('intval', explode(',', (string) $att))) as $aid) { $out[$aid] = 'Άδεια'; }
        }
        return $out;
    }

    public static function saveTask($id, array $data, $adminId = null)
    {
        $now = date('Y-m-d H:i:s');
        $data['updated_at'] = $now;
        if ($id) {
            Capsule::table('mod_cpm_tasks')->where('id', (int) $id)->update($data);
            if (array_key_exists('assignee', $data)) { self::syncTicketFlag((int) $id); }
            return (int) $id;
        }
        $data['created_at'] = $now;
        $data['created_by'] = $adminId ? (int) $adminId : null;
        /* Κάθε εργασία ανατίθεται σε ένα department. Αν δεν δηλώθηκε, τη
           βγάζουμε από το ticket που τη γέννησε — αλλιώς από το department του
           project. Χωρίς αυτό μένει «αζήτητη» και δεν τη μετράει καμία ομάδα. */
        if (empty($data['dept_id'])) {
            $did = null;
            if (!empty($data['ticketid'])) {
                $did = Capsule::table('tbltickets')->where('id', (int) $data['ticketid'])->value('did');
            }
            if (!$did && !empty($data['project_id'])) {
                $did = Capsule::table('mod_cpm_projects')->where('id', (int) $data['project_id'])->value('deptid');
            }
            if ($did) { $data['dept_id'] = (int) $did; }
        }
        if (empty($data['sort'])) {
            $data['sort'] = 1 + (int) Capsule::table('mod_cpm_tasks')
                ->where('project_id', (int) ($data['project_id'] ?? 0))->max('sort');
        }
        /* ΚΑΜΙΑ ΕΡΓΑΣΙΑ ΧΩΡΙΣ ΚΑΤΑΣΤΑΣΗ (23/09/2026).
           Η δημιουργία από καταγραφή κλήσης δεν περνούσε status_id, οπότε η εργασία
           γεννιόταν με 0 — κατάσταση που δεν υπάρχει. Αποτέλεσμα: χωρίς πινακίδα,
           έξω από κάθε φίλτρο κατάστασης, και αόρατη στο board. Βρέθηκαν δύο τέτοιες.
           Η προεπιλογή μπαίνει ΕΔΩ, στο ένα σημείο απ' όπου περνούν όλες οι
           δημιουργίες, αντί να τη θυμάται κάθε νέο σημείο ξεχωριστά. */
        if (empty($data['status_id'])) {
            $data['status_id'] = (int) Capsule::table('mod_cpm_statuses')
                ->orderBy('sort')->orderBy('id')->value('id');
        }
        $newId = (int) Capsule::table('mod_cpm_tasks')->insertGetId($data);
        if (!empty($data['assignee']) && !empty($data['ticketid'])) { self::syncTicketFlag($newId); }
        return $newId;
    }

    /**
     * ΚΑΝΑΛΙ ticket (11/12/2026): από πού ήρθε — mail (ticket@, MailTickets), ai (AI ρεσεψιόν 3CX),
     * web (φόρμα WordPress ή περιοχή πελάτη WHMCS), phone (καταχώρηση κλήσης από συνάδελφο), team (άνοιξε συνάδελφος/σύστημα).
     * @return array [ticket id => κανάλι]
     */
    public static function ticketChannels(array $ids)
    {
        $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
        if (!$ids) { return []; }
        $sch = Capsule::schema();
        $set = function ($tbl, $col, $where = null) use ($ids, $sch) {
            if (!$sch->hasTable($tbl)) { return []; }
            $q = Capsule::table($tbl)->whereIn($col, $ids);
            if ($where) { $where($q); }
            return array_flip(array_map('intval', $q->pluck($col)->all()));
        };
        $manual = $sch->hasTable('mod_cpm_ticket_channel')     // ticket που πέρασε συνάδελφος εκ μέρους του πελάτη
            ? Capsule::table('mod_cpm_ticket_channel')->whereIn('ticket_id', $ids)->pluck('ch', 'ticket_id')->all() : [];
        $ai = $set('mod_cpm_ai_calls', 'ticket_id');
        $mail = $set('mod_cpm_mail_import', 'ticket_id', function ($q) { $q->where('status', 'ticket'); });
        $wp = $set('mod_cpm_wp_tickets', 'ticket_id');
        $out = [];
        foreach (Capsule::table('tbltickets')->whereIn('id', $ids)->get(['id', 'title', 'admin', 'ipaddress',
                     Capsule::raw('LEFT(message, 40) AS msg')]) as $t) {
            $id = (int) $t->id;
            if (isset($manual[$id])) { $out[$id] = $manual[$id] === 'other' ? 'team' : $manual[$id]; }
            elseif (isset($ai[$id]) || preg_match('/^(Ρεσεψιόν:|Αίτημα από ρεσεψιόν)/u', (string) $t->title)) { $out[$id] = 'ai'; }
            elseif (isset($mail[$id])) { $out[$id] = 'mail'; }
            elseif (isset($wp[$id])) { $out[$id] = 'web'; }
            elseif ((string) $t->admin === '' && (string) $t->ipaddress !== '') { $out[$id] = 'web'; }
            elseif (mb_strpos((string) $t->msg, 'Τηλεφωνική επικοινωνία') === 0) { $out[$id] = 'phone'; }
            else { $out[$id] = 'team'; }
        }
        return $out;
    }

    /** Καταγράφει κανάλι + ποιος πέρασε ticket εκ μέρους του πελάτη. */
    public static function ticketChannelSet($ticketId, $ch, $byAdmin)
    {
        $sch = Capsule::schema();
        if (!$sch->hasTable('mod_cpm_ticket_channel')) {
            $sch->create('mod_cpm_ticket_channel', function ($t) {
                $t->unsignedInteger('ticket_id')->primary();
                $t->string('ch', 10);
                $t->unsignedInteger('by_admin')->nullable();
                $t->dateTime('created_at');
            });
        }
        Capsule::table('mod_cpm_ticket_channel')->updateOrInsert(['ticket_id' => (int) $ticketId],
            ['ch' => (string) $ch, 'by_admin' => (int) $byAdmin ?: null, 'created_at' => date('Y-m-d H:i:s')]);
    }

    /** Ποιος συνάδελφος πέρασε το ticket εκ μέρους του πελάτη (ή null). */
    public static function ticketChannelBy($ticketId)
    {
        if (!Capsule::schema()->hasTable('mod_cpm_ticket_channel')) { return null; }
        $id = (int) Capsule::table('mod_cpm_ticket_channel')->where('ticket_id', (int) $ticketId)->value('by_admin');
        return $id ? self::adminName($id) : null;
    }

    /** Οι υπεύθυνοι tickets — οι ΜΟΝΟΙ που απαντούν στον πελάτη (ρύθμιση ticket_managers). */
    public static function ticketManagers()
    {
        static $ids = null;
        if ($ids === null) {
            $raw = Capsule::table('tbladdonmodules')->where('module', 'cloudonprojects')->where('setting', 'ticket_managers')->value('value');
            $ids = array_values(array_filter(array_map('intval', preg_split('/[,\s]+/', (string) ($raw ?? '2,3,10,20')))));
        }
        return $ids;
    }

    /**
     * ΔΥΟ ΡΟΛΟΙ (11/12/2026, Παναγιώτης): ανάθεση ticket = ΠΟΙΟΣ ΑΠΑΝΤΑ ΣΤΟΝ ΠΕΛΑΤΗ (μόνο αυτός),
     * υπεύθυνος εργασίας = ποιος το κάνει τεχνικά. Συνήθως είναι ο ίδιος, γι' αυτό:
     * όταν το ticket δεν έχει χειριστή και ο υπεύθυνος της εργασίας είναι από όσους απαντούν
     * σε πελάτες, γίνεται και χειριστής του ticket. ΔΕΝ αλλάζει ποτέ χειριστή που υπάρχει ήδη —
     * αυτός αλλάζει μόνο ρητά, από το «ανάθεση» του ticket. Απευθείας στη βάση: όχι email
     * ανάθεσης από το WHMCS, όχι ξανά το hook TicketFlagged. Μόνο ανοιχτά tickets.
     */
    public static function syncTicketFlag($taskId)
    {
        try {
            $t = Capsule::table('mod_cpm_tasks')->where('id', (int) $taskId)->first(['ticketid', 'assignee']);
            if (!$t || !(int) $t->ticketid || !in_array((int) $t->assignee, self::ticketManagers(), true)) { return; }
            Capsule::table('tbltickets')->where('id', (int) $t->ticketid)->where('status', '<>', 'Closed')
                ->where(function ($w) { $w->whereNull('flag')->orWhere('flag', 0); })
                ->update(['flag' => (int) $t->assignee]);
        } catch (\Throwable $e) { /* η ανάθεση του ticket δεν χαλάει την αποθήκευση της εργασίας */ }
    }

    /** Δίχτυ (pulse): ό,τι κάνει η syncTicketFlag, για εργασίες που άλλαξαν χωρίς saveTask. */
    public static function fillTicketFlags()
    {
        return Capsule::table('tbltickets as t')->join('mod_cpm_tasks as k', 'k.ticketid', '=', 't.id')
            ->where('t.status', '<>', 'Closed')->where(function ($w) { $w->whereNull('t.flag')->orWhere('t.flag', 0); })
            ->whereIn('k.assignee', self::ticketManagers())
            ->update(['t.flag' => Capsule::raw('k.assignee')]);
    }

    /** Tasks of a project grouped by status_id (for the board). */
    public static function board($projectId)
    {
        $out = [];
        $rows = Capsule::table('mod_cpm_tasks')->where('project_id', (int) $projectId)
            ->orderBy('sort')->orderBy('id')->get();
        foreach ($rows as $t) {
            $out[(int) $t->status_id][] = $t;
        }
        return $out;
    }

    /** Filtered task list (1.7 / 1.8). */
    public static function tasksFiltered(array $f, $limit = 300)
    {
        $q = Capsule::table('mod_cpm_tasks as t')
            ->leftJoin('mod_cpm_projects as p', 'p.id', '=', 't.project_id')
            /* Ο πελάτης έρχεται από το έργο — κι αν δεν έχει έργο, από το ticket που τη γέννησε (30/9/2026). */
            ->leftJoin('tbltickets as tk', 'tk.id', '=', 't.ticketid')
            ->select('t.*', 'p.name as project_name', 'p.color as project_color', 'p.clientid', 'tk.userid as tk_client');
        if (!empty($f['id']))         { $q->where('t.id', (int) $f['id']); }   // αναζήτηση με #αριθμό
        /* υποεργασίες συγκεκριμένων γονικών (δέντρο στη Λίστα, 16/10/2026) */
        if (!empty($f['parent_in']) && is_array($f['parent_in'])) { $q->whereIn('t.parent_id', array_map('intval', $f['parent_in'])); }
        if (!empty($f['project_id'])) { $q->where('t.project_id', (int) $f['project_id']); }
        if (!empty($f['status_id']))  { $q->where('t.status_id', (int) $f['status_id']); }
        if (!empty($f['assignee']))   { $q->where('t.assignee', (int) $f['assignee']); }
        /* Ο πελάτης κρέμεται στο έργο· ο δημιουργός είναι αυτός που άνοιξε την εργασία. */
        if (!empty($f['client'])) {
            $q->where(function ($w) use ($f) {
                $w->where('p.clientid', (int) $f['client'])
                  ->orWhere(function ($x) use ($f) { $x->where(function ($y) { $y->whereNull('p.clientid')->orWhere('p.clientid', 0); })
                      ->where('tk.userid', (int) $f['client']); });
            });
        }
        if (!empty($f['creator']))    { $q->where('t.created_by', (int) $f['creator']); }
        if (!empty($f['product'])) {
            $q->where(function ($w) use ($f) {
                $w->where('t.product_id', (int) $f['product'])->orWhere('p.product_id', (int) $f['product']);
            });
        }
        if (!empty($f['dept']))       { $q->where('t.dept_id', (int) $f['dept']); }
        if (isset($f['priority']) && $f['priority'] !== '') { $q->where('t.priority', (int) $f['priority']); }
        if (!empty($f['q'])) {
            $like = '%' . str_replace(['%', '_'], ['\%', '\_'], $f['q']) . '%';
            $q->where(function ($w) use ($like) {
                $w->where('t.title', 'like', $like)->orWhere('t.descr', 'like', $like);
            });
        }
        if (!empty($f['open_only'])) {
            $done = Capsule::table('mod_cpm_statuses')->where('is_done', 1)->pluck('id')->all();
            if ($done) { $q->whereNotIn('t.status_id', $done); }
        }
        /* Πότε δημιουργήθηκε / πότε ολοκληρώθηκε — «Λίστα tasks» (28/9/2026): δεν
           υπήρχε τρόπος να βρεις τι έκλεισε ή τι ανοίχτηκε σε συγκεκριμένη
           ημερομηνία, μόνο κατάσταση/χειριστή/έργο. */
        if (!empty($f['created_from'])) { $q->where('t.created_at', '>=', $f['created_from'] . ' 00:00:00'); }
        if (!empty($f['created_to']))   { $q->where('t.created_at', '<=', $f['created_to'] . ' 23:59:59'); }
        if (!empty($f['done_from']))    { $q->where('t.completed_at', '>=', $f['done_from'] . ' 00:00:00'); }
        if (!empty($f['done_to']))      { $q->where('t.completed_at', '<=', $f['done_to'] . ' 23:59:59'); }
        // περιορισμένος agent: μόνο μέλος-projects Ή δικές του αναθέσεις
        /* «ΔΙΚΑ ΜΟΥ» ΣΤΟΝ SERVER, ΟΧΙ ΜΟΝΟ ΣΤΗΝ ΟΘΟΝΗ (23/09/2026).
           Η Λίστα φιλτράριζε τα ξένα στον browser: ο server έστελνε 61 εργασίες
           και η οθόνη έκρυβε τις 49. Ό,τι κρύβεται μόνο στην οθόνη, κάποια στιγμή
           ξαναφαίνεται — αρκεί ένα νέο σημείο που ξεχνά το φίλτρο. Ο κανόνας της
           μπάλας μπαίνει εδώ, στο ίδιο ερώτημα. */
        if (!empty($f['mine_only'])) {
            $mid = (int) $f['mine_only'];
            $q->where(function ($w) use ($mid) {
                $w->where('t.action_user', $mid)
                  ->orWhere(function ($x) use ($mid) {
                      $x->where('t.assignee', $mid)
                        ->where(function ($y) { $y->whereNull('t.action_user')->orWhere('t.action_user', 0); });
                  });
            });
        }
        if (!empty($f['restrict_admin'])) {
            $aid = (int) $f['restrict_admin'];
            $vis = self::visibleProjectIds($aid);
            if ($vis !== null) {
                /* Η ΜΠΑΛΑ ΔΙΝΕΙ ΟΡΑΤΟΤΗΤΑ. Το `canSeeTask` το έλεγε ήδη: όποιος
                   κρατά τη μπάλα βλέπει την εργασία. Το ερώτημα της λίστας όμως
                   κοίταζε μόνο «ορατό έργο Ή ανάδοχος» — οπότε όταν περνούσες τη
                   μπάλα σε κάποιον εκτός του έργου (π.χ. στο λογιστήριο για
                   τιμολόγηση), η εργασία ΕΞΑΦΑΝΙΖΟΤΑΝ: ο ανάδοχος δεν την είχε
                   πια ως δική του, ο νέος κάτοχος δεν την έβλεπε καθόλου, και
                   κανείς δεν την κρατούσε. Μετρήθηκαν 16 τέτοιες (22/09/2026). */
                /* ΙΔΙΟΙ ΚΑΝΟΝΕΣ ΜΕ ΤΟ canSeeTask (28/9/2026): ό,τι μπορείς να ανοίξεις
                   πρέπει και να το βρίσκεις στη λίστα. Έλειπαν ο επιβλέπων, όποιος
                   ρωτήθηκε, και οι εργασίες χωρίς έργο του department της ομάδας σου. */
                $myDepts = Capsule::table('mod_cpm_team_depts as td')
                    ->join('mod_cpm_team_members as m', 'm.team_id', '=', 'td.team_id')
                    ->where('m.admin_id', $aid)->pluck('td.dept_id')->all();
                $q->where(function ($w) use ($vis, $aid, $myDepts) {
                    $w->where('t.assignee', $aid)
                      ->orWhere('t.action_user', $aid)
                      ->orWhere('t.created_by', $aid)
                      ->orWhereIn('t.id', function ($s) use ($aid) {
                          $s->select('task_id')->from('mod_cpm_help')->where('to_admin', $aid)->whereNotNull('task_id');
                      });
                    if (Capsule::schema()->hasTable('mod_cpm_task_collabs')) {
                        $w->orWhereIn('t.id', function ($s) use ($aid) {
                            $s->select('task_id')->from('mod_cpm_task_collabs')->where('admin_id', $aid);
                        });
                    }
                    if ($vis) { $w->orWhereIn('t.project_id', $vis); }
                    /* επικεφαλής ομάδας → εργασίες των μελών του (ίδιο με canSeeTask) */
                    $led = self::ledMemberIds($aid);
                    if ($led) { $w->orWhereIn('t.assignee', $led)->orWhereIn('t.action_user', $led); }
                    if ($myDepts) {
                        $w->orWhere(function ($x) use ($myDepts) {
                            $x->whereNull('t.project_id')->whereIn('t.dept_id', $myDepts);
                        });
                    }
                });
            }
        }
        return $q->orderByRaw('t.priority DESC')->orderBy('t.due_date')->orderBy('t.id', 'desc')
            ->limit($limit)->get();
    }

    public static function moveTask($id, $statusId, $adminId = null, $note = null)
    {
        $t = self::task($id);
        if (!$t) { return false; }
        $new = self::status($statusId);
        if (!$new) { return false; }
        $upd = ['status_id' => (int) $statusId, 'updated_at' => date('Y-m-d H:i:s')];
        $upd['completed_at'] = $new->is_done ? date('Y-m-d H:i:s') : null;
        if ($new->is_done) {
            $note = trim((string) $note);
            if ($note !== '') { $upd['completed_note'] = $note; }   // TEXT — χωρίς κόψιμο
            $upd['completed_by'] = $adminId ? (int) $adminId : null;
            /* Η «μπάλα» καθαρίζει: κλεισμένη εργασία δεν πρέπει να ζητάει
               ενέργεια από κανέναν — αλλιώς μένει στο «Η μπάλα σε εμένα». */
            $upd['action_user'] = null;
        } else {
            // Ξανάνοιξε: το σημείωμα ολοκλήρωσης δεν ισχύει πια.
            $upd['completed_note'] = null;
            $upd['completed_by'] = null;
        }
        Capsule::table('mod_cpm_tasks')->where('id', (int) $id)->update($upd);
        if ($new->is_done) { self::closeTodosFor($t); }
        $old = self::status($t->status_id);
        self::logActivity($id, $adminId, 'status', ($old->title ?? '?') . ' → ' . $new->title
            . (!empty($upd['completed_note']) ? ' — ' . $upd['completed_note'] : ''));
        // automations: task μπήκε σε status
        if (!class_exists(Auto::class)) {
            require_once __DIR__ . '/Auto.php';
        }
        Auto::run('task_status', ['taskId' => (int) $id, 'statusId' => (int) $statusId]);
        try { self::syncTicketFromTask((int) $id); } catch (\Throwable $e) {
            if (function_exists('logActivity')) { logActivity('CPM: συγχρονισμός ticket από εργασία #' . (int) $id . ' απέτυχε — ' . $e->getMessage()); }
        }
        return true;
    }

    /** true όσο η κατάσταση ticket αλλάζει ΑΠΟ εργασία — να μην ξαναγυρίσει (hooks.php). */
    public static $tkSyncing = false;

    /**
     * ΜΙΑ ΚΑΤΑΣΤΑΣΗ (11/12/2026, απόφαση χρήστη): ο χειριστής αλλάζει ΜΟΝΟ την εργασία· η κατάσταση του
     * ticket στο WHMCS ακολουθεί. Ολοκληρώθηκε → Resolved (5 ημέρες → Closed) · Ακυρωμένο → Closed · «περιμένει πελάτη» (cust_wait) → Answered ·
     * οποιαδήποτε άλλη ανοιχτή → In Progress (το Customer-Reply μένει: ο πελάτης έγραψε τελευταίος).
     * Τα email στον πελάτη τα αποφασίζει ο ΥΠΑΡΧΩΝ κανόνας του WHMCS/hooks (ticket_status_email) — εδώ τίποτα.
     */
    public static function syncTicketFromTask($taskId)
    {
        if (self::$tkSyncing) { return null; }
        $t = self::task($taskId);
        if (!$t || !(int) $t->ticketid) { return null; }
        $s = self::status($t->status_id);
        $cur = (string) Capsule::table('tbltickets')->where('id', (int) $t->ticketid)->value('status');
        if (!$s || $cur === '') { return null; }
        /* Customer-Reply ΜΕΝΕΙ (εκτός από κλείσιμο): ο πελάτης έγραψε τελευταίος — ακόμη κι αν η εργασία έμεινε
           σε «Αναμονή από πελάτη», δεν του λέμε «περιμένουμε εσάς» (11/12/2026). Η απάντησή μας το αλλάζει. */
        /* Ολοκληρώθηκε → «Resolved» = καρτέλα «Ολοκληρωμένα»: περιμένει 5 ημέρες μήπως απαντήσει ο πελάτης,
           μετά κλείνει (TicketIdle). Ακυρωμένο → κλείνει αμέσως. (11/12/2026, απόφαση χρήστη) */
        if (!empty($s->is_done)) { $want = (($s->phase ?? '') === 'cancel') ? 'Closed' : 'Resolved'; }
        elseif ($cur === 'Customer-Reply') { $want = 'Customer-Reply'; }
        elseif (!empty($s->cust_wait)) { $want = 'Answered'; }
        else { $want = 'In Progress'; }
        if ($cur === $want) { return null; }
        $who = (string) (Capsule::table('tbladdonmodules')->where('module', 'cloudonprojects')
            ->where('setting', 'ticket_alias_admin')->value('value') ?: 'support');
        self::$tkSyncing = true;
        try {
            $r = localAPI('UpdateTicket', ['ticketid' => (int) $t->ticketid, 'status' => $want], $who);
            if (($r['result'] ?? '') !== 'success') { return null; }
            /* WordPress: κλείσιμο/ξανάνοιγμα αμέσως (αλλιώς ο κύκλος των 2΄ το πιάνει). */
            if (class_exists(__NAMESPACE__ . '\\WpTickets')) {
                try { WpTickets::pushState((int) $t->ticketid); } catch (\Throwable $e) { }
            }
        } finally {
            self::$tkSyncing = false;
        }
        return $want;
    }

    /**
     * Κλείνει τα προσωπικά «θα κάνω» που είχαν φτιαχτεί από αυτή την εργασία
     * (todo_seed τα δημιουργεί με τον ίδιο τίτλο). Χωρίς αυτό, η εργασία
     * ολοκληρώνεται αλλά συνεχίζει να κρέμεται στο πλάνο του χρήστη.
     */
    public static function closeTodosFor($t)
    {
        $title = mb_strtolower(mb_substr((string) $t->title, 0, 300));
        if ($title === '') { return; }
        Capsule::table('mod_cpm_todos')
            ->where('project_id', (int) $t->project_id)->where('done', 0)
            ->whereRaw('LOWER(text) = ?', [$title])
            ->update(['done' => 1, 'done_at' => date('Y-m-d H:i:s')]);
    }

    public static function deleteTask($id)
    {
        /* Εισαγωγή GoodDay: φεύγει μαζί με την εργασία (ιστορικό + φάκελος) — ίδια διάρκεια ζωής. */
        if (class_exists(__NAMESPACE__ . '\\GoodDayImport')) { GoodDayImport::forgetTask((int) $id); }
        /* To-do λίστες της εργασίας (25/11/2026) — οι υποεργασίες στις οποίες έδειχναν μένουν. */
        if (!class_exists(__NAMESPACE__ . '\\Todo') && is_file(__DIR__ . '/Todo.php')) { require_once __DIR__ . '/Todo.php'; }
        if (class_exists(__NAMESPACE__ . '\\Todo')) { Todo::forget((int) $id); }
        Capsule::table('mod_cpm_comments')->where('task_id', (int) $id)->delete();
        Capsule::table('mod_cpm_activity')->where('task_id', (int) $id)->delete();
        // Τα timelogs σβήνονται μόνο από το CPM — ό,τι έχει ήδη περαστεί/χρεωθεί
        // στο supportcontracts ΜΕΝΕΙ (η εργασία έγινε· διαγραφή task ≠ επιστροφή χρέωσης).
        Capsule::table('mod_cpm_timelogs')->where('task_id', (int) $id)->delete();
        Capsule::table('mod_cpm_checklist')->where('task_id', (int) $id)->delete();
        Capsule::table('mod_cpm_field_values')->where('task_id', (int) $id)->delete();
        Capsule::table('mod_cpm_tasks')->where('id', (int) $id)->delete();
    }

    /* ------------------------------------------------------------------ */
    /* Time logs (2.1) — timer + manual                                   */
    /* ------------------------------------------------------------------ */

    public static function timelog($id)
    {
        return Capsule::table('mod_cpm_timelogs')->where('id', (int) $id)->first();
    }

    /** Ο τρέχων (running) timer του admin — max ένας ανά admin. */
    public static function runningTimer($adminId)
    {
        return Capsule::table('mod_cpm_timelogs')
            ->where('admin_id', (int) $adminId)->where('running', 1)->first();
    }

    /**
     * Start timer. Σταματά αυτόματα όποιον άλλον timer τρέχει για τον admin
     * (GoodDay-style). Returns ['id' => new timer id, 'stopped' => [entry ids]].
     */
    public static function startTimer($taskId, $adminId)
    {
        $stopped = [];
        $other = self::runningTimer($adminId);
        if ($other) {
            self::stopTimer($other->id);
            self::updateTimelog($other->id, ['note' => trim(($other->note ? $other->note . ' ' : '') . '(auto-stop)')]);
            $stopped[] = (int) $other->id;
        }
        $id = (int) Capsule::table('mod_cpm_timelogs')->insertGetId([
            'task_id'    => (int) $taskId,
            'admin_id'   => (int) $adminId,
            'running'    => 1,
            'billable'   => 0,
            'started_at' => date('Y-m-d H:i:s'),
            'created_at' => date('Y-m-d H:i:s'),
        ]);
        return ['id' => $id, 'stopped' => $stopped];
    }

    /** Stop timer: υπολογίζει λεπτά (min 1), κλείνει την εγγραφή. Returns row ή null. */
    public static function stopTimer($logId)
    {
        $l = self::timelog($logId);
        if (!$l || !$l->running) {
            return null;
        }
        $mins = max(1, (int) round((time() - strtotime($l->started_at)) / 60));
        Capsule::table('mod_cpm_timelogs')->where('id', (int) $logId)
            ->update(['running' => 0, 'minutes' => $mins, 'created_at' => date('Y-m-d H:i:s')]);
        return self::timelog($logId);
    }

    /** Χειροκίνητη καταχώρηση χρόνου. Returns entry id. */
    public static function addTime($taskId, $adminId, $minutes, $billable, $note = '')
    {
        return (int) Capsule::table('mod_cpm_timelogs')->insertGetId([
            'task_id'    => (int) $taskId,
            'admin_id'   => (int) $adminId,
            'minutes'    => max(1, (int) $minutes),
            'billable'   => $billable ? 1 : 0,
            'note'       => mb_substr((string) $note, 0, 255),
            'running'    => 0,
            'created_at' => date('Y-m-d H:i:s'),
        ]);
    }

    public static function updateTimelog($id, array $data)
    {
        Capsule::table('mod_cpm_timelogs')->where('id', (int) $id)->update($data);
    }

    public static function deleteTimelog($id)
    {
        Capsule::table('mod_cpm_timelogs')->where('id', (int) $id)->delete();
    }

    public static function timelogsForTask($taskId)
    {
        return Capsule::table('mod_cpm_timelogs')
            ->where('task_id', (int) $taskId)->orderBy('id', 'desc')->get();
    }

    /** Σύνολο λεπτών εργασίας ενός task (χωρίς running). */
    public static function taskMinutes($taskId)
    {
        return (int) Capsule::table('mod_cpm_timelogs')
            ->where('task_id', (int) $taskId)->where('running', 0)->sum('minutes');
    }

    /** Map task_id → λεπτά, για όλα τα tasks ενός project (board chips, 1 query). */
    public static function minutesByTask($projectId)
    {
        $rows = Capsule::table('mod_cpm_timelogs as l')
            ->join('mod_cpm_tasks as t', 't.id', '=', 'l.task_id')
            ->where('t.project_id', (int) $projectId)->where('l.running', 0)
            ->groupBy('l.task_id')
            ->selectRaw('l.task_id, SUM(l.minutes) as m')->get();
        $out = [];
        foreach ($rows as $r) {
            $out[(int) $r->task_id] = (int) $r->m;
        }
        return $out;
    }

    /** Map task_id → λεπτά για συγκεκριμένα task ids (list view). */
    public static function minutesForTasks(array $ids)
    {
        if (!$ids) {
            return [];
        }
        $rows = Capsule::table('mod_cpm_timelogs')->whereIn('task_id', $ids)
            ->where('running', 0)->groupBy('task_id')
            ->selectRaw('task_id, SUM(minutes) as m')->get();
        $out = [];
        foreach ($rows as $r) {
            $out[(int) $r->task_id] = (int) $r->m;
        }
        return $out;
    }

    /** Καταχωρήσεις περιόδου με task/project info (tab «Χρόνος», 2.4). */
    /**
     * Οι timer που ΤΡΕΧΟΥΝ αυτή τη στιγμή. Η αναφορά χρόνου μετράει μόνο κλεισμένες
     * εγγραφές (running = 0) — σωστό για τη χρέωση, αλλά έκρυβε τη δουλειά που γίνεται
     * τώρα: για να φανεί έπρεπε ο συνάδελφος να σταματήσει τον χρόνο. Τα επιστρέφουμε
     * χωριστά, ώστε τα καταχωρημένα σύνολα να μένουν ακριβώς όπως είναι.
     */
    public static function runningTimers(array $f = [])
    {
        $q = Capsule::table('mod_cpm_timelogs as l')
            ->join('mod_cpm_tasks as t', 't.id', '=', 'l.task_id')
            ->leftJoin('mod_cpm_projects as p', 'p.id', '=', 't.project_id')
            ->leftJoin('mod_cpm_products as pr', 'pr.id', '=', 'p.product_id')
            ->select('l.id', 'l.admin_id', 'l.task_id', 'l.started_at', 'l.note',
                't.title as task_title', 'p.id as project_id', 'p.name as project_name',
                'p.color as project_color', 'p.clientid', 'pr.name as product_name')
            ->where('l.running', 1);
        if (!empty($f['project_id'])) { $q->where('t.project_id', (int) $f['project_id']); }
        if (!empty($f['admin_id']))   { $q->where('l.admin_id', (int) $f['admin_id']); }
        self::deptFilter($q, $f);
        return $q->orderBy('l.started_at')->get();
    }

    public static function timeReport($from, $to, array $f = [])
    {
        $q = Capsule::table('mod_cpm_timelogs as l')
            ->join('mod_cpm_tasks as t', 't.id', '=', 'l.task_id')
            ->leftJoin('mod_cpm_projects as p', 'p.id', '=', 't.project_id')
            ->leftJoin('mod_cpm_products as pr', 'pr.id', '=', 'p.product_id')
            ->leftJoin('tbltickets as tk', 'tk.id', '=', 't.ticketid')
            /* Πελάτης του χρόνου = του έργου, αλλιώς του συμβολαίου υποστήριξης (sc_userid),
               αλλιώς του ticket — ίδιο με τη χρέωση. Πριν: μόνο του έργου (12/12/2026). */
            ->select('l.*', 't.title as task_title', 't.ticketid', 'p.id as project_id',
                'p.name as project_name', 'p.color as project_color',
                Capsule::raw('COALESCE(NULLIF(p.clientid, 0), NULLIF(l.sc_userid, 0), NULLIF(tk.userid, 0)) as clientid'),
                'p.kind as project_kind', 'pr.name as product_name')
            ->where('l.running', 0)
            ->whereBetween('l.created_at', [$from . ' 00:00:00', $to . ' 23:59:59']);
        if (!empty($f['project_id'])) { $q->where('t.project_id', (int) $f['project_id']); }
        if (!empty($f['admin_id']))   { $q->where('l.admin_id', (int) $f['admin_id']); }
        self::deptFilter($q, $f);
        return $q->orderBy('l.id', 'desc')->get();
    }

    /**
     * Φίλτρο τμήματος. Η εργασία κρατά δικό της dept_id (π.χ. όταν γεννήθηκε από
     * ticket)· αν δεν έχει, μετράει το τμήμα του ΕΡΓΟΥ της. Χωρίς το COALESCE, οι
     * εργασίες μέσα σε έργα δεν θα εμφανίζονταν ποτέ σε αναφορά τμήματος.
     */
    private static function deptFilter($q, array $f)
    {
        if (empty($f['dept_id'])) { return; }
        $d = (int) $f['dept_id'];
        $q->whereRaw('COALESCE(t.dept_id, p.deptid) = ?', [$d]);
    }

    /**
     * Τι άλλο έγινε στην περίοδο, πέρα από καταγεγραμμένο χρόνο: ολοκληρώσεις,
     * αλλαγές κατάστασης, σχόλια, αναθέσεις. Χωρίς αυτό, μια μέρα χωρίς χρονόμετρο
     * φαίνεται άδεια — ενώ μπορεί να έκλεισαν πέντε εργασίες.
     */
    public static function activityReport($from, $to, array $f = [])
    {
        $q = Capsule::table('mod_cpm_activity as a')
            ->join('mod_cpm_tasks as t', 't.id', '=', 'a.task_id')
            ->leftJoin('mod_cpm_projects as p', 'p.id', '=', 't.project_id')
            ->select('a.id', 'a.admin_id', 'a.action', 'a.detail', 'a.created_at', 'a.task_id',
                't.title as task_title', 'p.name as project_name', 'p.color as project_color', 'p.clientid')
            ->whereBetween('a.created_at', [$from . ' 00:00:00', $to . ' 23:59:59']);
        if (!empty($f['project_id'])) { $q->where('t.project_id', (int) $f['project_id']); }
        if (!empty($f['admin_id']))   { $q->where('a.admin_id', (int) $f['admin_id']); }
        self::deptFilter($q, $f);
        return $q->orderBy('a.id', 'desc')->limit(5000)->get();   // ήταν 400: μια εβδομάδα έχει ~1.800 — κοβόταν σιωπηλά (28/9/2026)
    }

    /** Εργασίες που ΟΛΟΚΛΗΡΩΘΗΚΑΝ στην περίοδο — το πιο καθαρό «τι παρέδωσε». */
    public static function completedReport($from, $to, array $f = [])
    {
        $q = Capsule::table('mod_cpm_tasks as t')
            ->leftJoin('mod_cpm_projects as p', 'p.id', '=', 't.project_id')
            ->select('t.id', 't.title', 't.completed_at', 't.completed_by', 't.completed_note',
                't.ticketid', 't.ticket_ref', 'p.name as project_name', 'p.color as project_color', 'p.clientid')
            ->whereNotNull('t.completed_at')
            ->whereBetween('t.completed_at', [$from . ' 00:00:00', $to . ' 23:59:59'])->whereNotIn('t.status_id', Db::statusIds(['cancel']));
        if (!empty($f['project_id'])) { $q->where('t.project_id', (int) $f['project_id']); }
        if (!empty($f['admin_id']))   { $q->where('t.completed_by', (int) $f['admin_id']); }
        self::deptFilter($q, $f);
        return $q->orderByDesc('t.completed_at')->limit(300)->get();
    }

    /* ------------------------------------------------------------------ */
    /* Checklist (3.2)                                                    */
    /* ------------------------------------------------------------------ */

    public static function checklist($taskId)
    {
        return Capsule::table('mod_cpm_checklist')->where('task_id', (int) $taskId)
            ->orderBy('sort')->orderBy('id')->get();
    }

    public static function addCheckItem($taskId, $title, $byAdminId = 0)
    {
        $sort = 1 + (int) Capsule::table('mod_cpm_checklist')->where('task_id', (int) $taskId)->max('sort');
        $id = (int) Capsule::table('mod_cpm_checklist')->insertGetId([
            /* Το βήμα κρατά ό,τι γράφτηκε: ένα stack trace ή ένα JSON δεν έχει νόημα
               κομμένο στους 200 χαρακτήρες. Το ανώτατο όριο μπαίνει στο API. */
            'task_id' => (int) $taskId, 'title' => $title, 'done' => 0, 'sort' => $sort,
            'created_by' => (int) $byAdminId ?: null,
            'created_at' => date('Y-m-d H:i:s'),
        ]);
        Inbox::fromMessage($taskId, $byAdminId, $title);
        return $id;
    }

    public static function toggleCheckItem($id)
    {
        $it = Capsule::table('mod_cpm_checklist')->where('id', (int) $id)->first();
        if (!$it) {
            return null;
        }
        Capsule::table('mod_cpm_checklist')->where('id', (int) $id)->update(['done' => $it->done ? 0 : 1]);
        return $it;
    }

    public static function deleteCheckItem($id)
    {
        Capsule::table('mod_cpm_checklist')->where('id', (int) $id)->delete();
    }

    /** Map task_id → [done, total] για όλα τα tasks ενός project (board chips). */
    /**
     * Πόσα συνημμένα έχει κάθε εργασία ενός έργου (ζητούμενο + ενέργειες μαζί).
     * Χωρίς αυτό, ένα αρχείο φαινόταν μόνο αν άνοιγες την εργασία ΚΑΙ άνοιγες το
     * κλειστό «Συνημμένα» — δηλαδή πρακτικά ποτέ.
     */
    /**
     * Ο ΟΡΑΤΟΣ αριθμός ticket ανά εργασία ενός έργου. Το tbltickets.id είναι εσωτερικό
     * κλειδί· ο αριθμός που ξέρουν όλοι είναι το `tid`. Χωρίς αυτόν ο χειριστής βλέπει
     * «ticket» χωρίς να ξέρει ποιο, και δεν μπορεί να ιεραρχήσει.
     */
    public static function ticketNumbers($projectId)
    {
        $rows = Capsule::table('mod_cpm_tasks as t')
            ->join('tbltickets as k', 'k.id', '=', 't.ticketid')
            ->where('t.project_id', (int) $projectId)
            ->get(['t.id as task_id', 'k.tid']);
        $out = [];
        foreach ($rows as $r) { $out[(int) $r->task_id] = (string) $r->tid; }
        return $out;
    }

    public static function attachmentCounts($projectId)
    {
        $rows = Capsule::table('mod_cpm_storage as s')
            ->join('mod_cpm_tasks as t', 't.id', '=', 's.ref_id')
            ->where('s.module', 'task')->whereIn('s.ref_type', ['task', 'check'])
            ->where('t.project_id', (int) $projectId)
            ->groupBy('s.ref_id')
            ->selectRaw('s.ref_id as task_id, COUNT(*) as n')->get();
        $out = [];
        foreach ($rows as $r) { $out[(int) $r->task_id] = (int) $r->n; }
        return $out;
    }

    public static function checklistProgress($projectId)
    {
        $rows = Capsule::table('mod_cpm_checklist as c')
            ->join('mod_cpm_tasks as t', 't.id', '=', 'c.task_id')
            ->where('t.project_id', (int) $projectId)
            ->groupBy('c.task_id')
            ->selectRaw('c.task_id, SUM(c.done) as d, COUNT(*) as n')->get();
        $out = [];
        foreach ($rows as $r) {
            $out[(int) $r->task_id] = [(int) $r->d, (int) $r->n];
        }
        return $out;
    }

    /* ------------------------------------------------------------------ */
    /* Recurring tasks (3.3)                                              */
    /* ------------------------------------------------------------------ */

    public static function recurring($id)
    {
        return Capsule::table('mod_cpm_recurring')->where('id', (int) $id)->first();
    }

    public static function recurringAll($onlyActive = false)
    {
        $q = Capsule::table('mod_cpm_recurring as r')
            ->leftJoin('mod_cpm_projects as p', 'p.id', '=', 'r.project_id')
            ->select('r.*', 'p.name as project_name', 'p.color as project_color')
            ->orderBy('r.next_run');
        if ($onlyActive) {
            $q->where('r.active', 1);
        }
        return $q->get();
    }

    public static function saveRecurring($id, array $data)
    {
        if ($id) {
            Capsule::table('mod_cpm_recurring')->where('id', (int) $id)->update($data);
            return (int) $id;
        }
        $data['created_at'] = date('Y-m-d H:i:s');
        return (int) Capsule::table('mod_cpm_recurring')->insertGetId($data);
    }

    public static function deleteRecurring($id)
    {
        Capsule::table('mod_cpm_recurring')->where('id', (int) $id)->delete();
    }

    /** Ενεργά recurring που πρέπει να τρέξουν (next_run <= σήμερα). */
    public static function dueRecurring($today)
    {
        return Capsule::table('mod_cpm_recurring')->where('active', 1)
            ->where('next_run', '<=', $today)->get();
    }

    /** Επόμενη ημερομηνία εκτέλεσης από freq + every (μήνες/έτη: clamp στην τελευταία μέρα, όχι overflow 31/1→3/3). */
    public static function nextRun($fromDate, $freq, $every)
    {
        $every = max(1, (int) $every);
        if ($freq === 'daily' || $freq === 'weekly') {
            return date('Y-m-d', strtotime($fromDate . ' +' . $every . ' ' . ($freq === 'daily' ? 'day' : 'week')));
        }
        $d = new \DateTime($fromDate);
        $day = (int) $d->format('j');
        $d->modify('first day of this month');
        $d->modify('+' . ($freq === 'yearly' ? $every * 12 : $every) . ' month');
        $d->setDate((int) $d->format('Y'), (int) $d->format('n'), min($day, (int) $d->format('t')));
        return $d->format('Y-m-d');
    }

    /* ------------------------------------------------------------------ */
    /* Custom fields ανά project (3.5)                                    */
    /* ------------------------------------------------------------------ */

    public static function fieldsForProject($projectId)
    {
        return Capsule::table('mod_cpm_fields')->where('project_id', (int) $projectId)
            ->orderBy('sort')->orderBy('id')->get();
    }

    public static function saveField($id, array $data)
    {
        if ($id) {
            Capsule::table('mod_cpm_fields')->where('id', (int) $id)->update($data);
            return (int) $id;
        }
        return (int) Capsule::table('mod_cpm_fields')->insertGetId($data);
    }

    public static function deleteField($id)
    {
        Capsule::table('mod_cpm_field_values')->where('field_id', (int) $id)->delete();
        Capsule::table('mod_cpm_fields')->where('id', (int) $id)->delete();
    }

    /** Map field_id → value για ένα task. */
    public static function fieldValues($taskId)
    {
        $out = [];
        foreach (Capsule::table('mod_cpm_field_values')->where('task_id', (int) $taskId)->get() as $r) {
            $out[(int) $r->field_id] = $r->value;
        }
        return $out;
    }

    public static function saveFieldValue($taskId, $fieldId, $value)
    {
        $value = (string) $value;
        $exists = Capsule::table('mod_cpm_field_values')
            ->where('task_id', (int) $taskId)->where('field_id', (int) $fieldId)->exists();
        if ($exists) {
            Capsule::table('mod_cpm_field_values')
                ->where('task_id', (int) $taskId)->where('field_id', (int) $fieldId)
                ->update(['value' => $value]);
        } else {
            Capsule::table('mod_cpm_field_values')->insert([
                'task_id' => (int) $taskId, 'field_id' => (int) $fieldId, 'value' => $value,
            ]);
        }
    }

    /** Tasks με due_date μέσα σε έναν μήνα (calendar, 3.6). */
    /** Εργασίες με λήξη μέσα σε ελεύθερο διάστημα (μέρα/εβδομάδα/μήνας). */
    public static function tasksBetween($from, $to)
    {
        return Capsule::table('mod_cpm_tasks as t')
            ->leftJoin('mod_cpm_projects as p', 'p.id', '=', 't.project_id')
            ->select('t.id', 't.title', 't.due_date', 't.priority', 't.completed_at', 't.assignee', 't.status_id',
                't.action_user', 't.created_by', 't.rec_id', 't.dept_id',   // για το Db::canSeeTask (05/11/2026)
                't.project_id', 'p.name as project_name', 'p.color as project_color')
            ->whereNotNull('t.due_date')
            ->whereBetween('t.due_date', [$from, $to])
            ->orderBy('t.due_date')->get();
    }

    public static function tasksForMonth($ym)
    {
        return Capsule::table('mod_cpm_tasks as t')
            ->leftJoin('mod_cpm_projects as p', 'p.id', '=', 't.project_id')
            ->select('t.id', 't.title', 't.due_date', 't.priority', 't.completed_at', 't.assignee', 't.status_id',
                't.project_id', 'p.name as project_name', 'p.color as project_color')
            ->whereNotNull('t.due_date')
            ->whereBetween('t.due_date', [$ym . '-01', date('Y-m-t', strtotime($ym . '-01'))])
            ->orderBy('t.due_date')->get();
    }

    /* ------------------------------------------------------------------ */
    /* Προσφορές (4.1-4.3)                                                */
    /* ------------------------------------------------------------------ */

    /** Στάδια pipeline (σταθερά): key => [τίτλος, χρώμα, κλειστό;, κερδισμένο;]. */
    public static function offerStages()
    {
        return [
            'new'      => ['Νέα', '#8291a9', 0, 0],
            'draft'    => ['Σύνταξη προσφοράς', '#0097e4', 0, 0],
            'sent'     => ['Εστάλη — αναμονή', '#e0a020', 0, 0],
            'accepted' => ['Αποδεκτή', '#1f9d57', 1, 1],
            'lost'     => ['Χαμένη', '#d92d3a', 1, 0],
        ];
    }

    /** Αντιστοίχιση σταδίου WHMCS Quote → δικό μας (quote = πηγή αλήθειας όταν είναι δεμένο). */
    public static function stageFromQuote($quoteStage)
    {
        return ['Draft' => 'draft', 'Delivered' => 'sent', 'On Hold' => 'sent',
                'Accepted' => 'accepted', 'Lost' => 'lost', 'Dead' => 'lost'][$quoteStage] ?? null;
    }

    public static function offer($id)
    {
        return Capsule::table('mod_cpm_offers')->where('id', (int) $id)->first();
    }

    public static function saveOffer($id, array $data)
    {
        $now = date('Y-m-d H:i:s');
        $data['updated_at'] = $now;
        if ($id) {
            Capsule::table('mod_cpm_offers')->where('id', (int) $id)->update($data);
            return (int) $id;
        }
        $data['created_at'] = $now;
        return (int) Capsule::table('mod_cpm_offers')->insertGetId($data);
    }

    public static function moveOffer($id, $stage, $adminId = null)
    {
        $stages = self::offerStages();
        $o = self::offer($id);
        if (!$o || !isset($stages[$stage])) {
            return false;
        }
        self::saveOffer($id, [
            'stage'     => $stage,
            'closed_at' => $stages[$stage][2] ? date('Y-m-d H:i:s') : null,
        ]);
        if (function_exists('logActivity')) {
            logActivity('CPM: προσφορά #' . $id . ' («' . $o->title . '») → ' . $stages[$stage][0]
                . ($adminId ? ' (admin #' . $adminId . ')' : ''));
        }
        return true;
    }

    public static function deleteOffer($id)
    {
        Capsule::table('mod_cpm_offers')->where('id', (int) $id)->delete();
    }

    /**
     * Προσφορές (προαιρετικά φιλτραρισμένες ανά πελάτη), με quote info,
     * αφού πρώτα συγχρονιστεί το στάδιο από τα δεμένα WHMCS Quotes.
     */
    public static function offers($clientid = 0)
    {
        self::adoptQuotes();
        self::syncOfferTracking();
        self::syncOfferStages();
        $q = Capsule::table('mod_cpm_offers as o')
            ->leftJoin('tblquotes as q', 'q.id', '=', 'o.quoteid')
            ->select('o.*', 'q.stage as quote_stage', 'q.total as quote_total', 'q.validuntil as quote_validuntil',
                'q.datesent as quote_sent', 'q.dateaccepted as quote_accepted');
        if ($clientid) {
            $q->where('o.clientid', (int) $clientid);
        }
        return $q->orderBy('o.id', 'desc')->get();
    }

    /**
     * Υιοθετεί προσφορές του WHMCS που δεν έχουν καρτέλα εδώ.
     *
     * Οι πωλήσεις γράφονταν στο WHMCS (18 quotes) ενώ η οθόνη διάβαζε τον δικό
     * μας πίνακα, που ήταν άδειος. Αντί να ζητάμε διπλοκαταχώρηση, το quote
     * παραμένει η πηγή αλήθειας και εμείς κρατάμε από πάνω την παρακολούθηση.
     * Ιδεμποτής: τρέχει όσες φορές θέλει χωρίς διπλοεγγραφές.
     */
    public static function adoptQuotes()
    {
        $known = Capsule::table('mod_cpm_offers')->whereNotNull('quoteid')->where('quoteid', '>', 0)
            ->pluck('quoteid')->all();
        /* Quotes που ο χρήστης διέγραψε από το pipeline: να ΜΗΝ ξαναϋιοθετηθούν. */
        if (Capsule::schema()->hasTable('mod_cpm_offer_dismissed')) {
            $known = array_merge($known, Capsule::table('mod_cpm_offer_dismissed')->pluck('quoteid')->all());
        }
        $n = 0;
        $q = Capsule::table('tblquotes');
        if ($known) { $q->whereNotIn('id', $known); }
        foreach ($q->get() as $qt) {
            $sent = (string) $qt->datesent;
            $sent = ($sent && strpos($sent, '0000') !== 0) ? substr($sent, 0, 10) : null;
            $acc  = (string) $qt->dateaccepted;
            $acc  = ($acc && strpos($acc, '0000') !== 0) ? substr($acc, 0, 10) : null;
            Capsule::table('mod_cpm_offers')->insert([
                'title' => (string) ($qt->subject ?: ('Προσφορά #' . $qt->id)),
                'clientid' => (int) $qt->userid ?: null,
                'quoteid' => (int) $qt->id,
                'amount' => (float) $qt->total,
                'stage' => self::stageFromQuote((string) $qt->stage) ?: 'new',
                'sent_at' => $sent,
                'replied_at' => $acc,
                'reply' => $acc ? 'yes' : (in_array((string) $qt->stage, ['Lost', 'Dead'], true) ? 'no' : null),
                'expected_close' => ($qt->validuntil && strpos((string) $qt->validuntil, '0000') !== 0)
                    ? substr((string) $qt->validuntil, 0, 10) : null,
                'created_at' => $qt->datecreated ?: date('Y-m-d H:i:s'),
                'updated_at' => date('Y-m-d H:i:s'),
            ]);
            $n++;
        }
        return $n;
    }

    /**
     * Ό,τι ξέρει το WHMCS για τη μοίρα της προσφοράς, το περνά στην καρτέλα:
     * ημερομηνία αποστολής και απάντησης. Δεν σβήνει ποτέ χειροκίνητη τιμή —
     * μόνο συμπληρώνει ό,τι λείπει, γιατί πολλές προσφορές φεύγουν με το χέρι.
     */
    public static function syncOfferTracking()
    {
        $rows = Capsule::table('mod_cpm_offers as o')
            ->join('tblquotes as q', 'q.id', '=', 'o.quoteid')
            ->select('o.id', 'o.sent_at', 'o.replied_at', 'o.reply',
                'q.datesent', 'q.dateaccepted', 'q.stage as qstage')->get();
        foreach ($rows as $r) {
            $upd = [];
            $ds = (string) $r->datesent;
            if (!$r->sent_at && $ds && strpos($ds, '0000') !== 0) {
                $upd['sent_at'] = substr($ds, 0, 10);
            }
            $da = (string) $r->dateaccepted;
            if (!$r->replied_at && $da && strpos($da, '0000') !== 0) {
                $upd['replied_at'] = substr($da, 0, 10);
                $upd['reply'] = 'yes';
            }
            if (!$r->reply && in_array((string) $r->qstage, ['Lost', 'Dead'], true)) {
                $upd['reply'] = 'no';
            }
            if ($upd) {
                Capsule::table('mod_cpm_offers')->where('id', $r->id)->update($upd);
            }
        }
    }

    /** Τραβά το στάδιο από τα δεμένα quotes (quote = πηγή αλήθειας). */
    public static function syncOfferStages()
    {
        $rows = Capsule::table('mod_cpm_offers as o')
            ->join('tblquotes as q', 'q.id', '=', 'o.quoteid')
            ->select('o.id', 'o.stage', 'q.stage as qstage')->get();
        foreach ($rows as $r) {
            $mapped = self::stageFromQuote($r->qstage);
            if ($mapped && $mapped !== $r->stage) {
                self::moveOffer($r->id, $mapped);
            }
        }
    }

    /** Στατιστικά προσφορών (όλες ή ανά πελάτη): σύνολα, κερδισμένες, ποσοστό, αξία. */
    public static function offerStats($clientid = 0)
    {
        $stages = self::offerStages();
        $st = ['total' => 0, 'open' => 0, 'won' => 0, 'lost' => 0, 'won_value' => 0.0, 'open_value' => 0.0];
        foreach (self::offers($clientid) as $o) {
            $val = $o->quoteid && $o->quote_total !== null ? (float) $o->quote_total : (float) ($o->amount ?? 0);
            $st['total']++;
            $meta = $stages[$o->stage] ?? $stages['new'];
            if (!$meta[2]) {
                $st['open']++;
                $st['open_value'] += $val;
            } elseif ($meta[3]) {
                $st['won']++;
                $st['won_value'] += $val;
            } else {
                $st['lost']++;
            }
        }
        $closed = $st['won'] + $st['lost'];
        $st['win_rate'] = $closed ? (int) round($st['won'] / $closed * 100) : null;
        return $st;
    }

    /* ------------------------------------------------------------------ */
    /* Leads / Λίστα στόχων πωλήσεων (CRM)                                */
    /* ------------------------------------------------------------------ */

    /** Funnel πωλήσεων: key => [τίτλος, χρώμα, κλειστό;, κερδισμένο;]. */
    public static function leadStages()
    {
        return [
            'target'     => ['Στόχος', '#8291a9', 0, 0],           // λίστα στόχων — δεν έχει γίνει επαφή
            'contacted'  => ['Έγινε επαφή', '#0097e4', 0, 0],
            'interested' => ['Ενδιαφέρεται', '#7b5cd6', 0, 0],
            'offer'      => ['Σε προσφορά', '#e0a020', 0, 0],
            'won'        => ['Έγινε πελάτης', '#1f9d57', 1, 1],
            'lost'       => ['Δεν προχώρησε', '#d92d3a', 1, 0],
        ];
    }

    public static function lead($id)
    {
        return Capsule::table('mod_cpm_leads')->where('id', (int) $id)->first();
    }

    public static function leads($stage = '')
    {
        $q = Capsule::table('mod_cpm_leads')->orderBy('next_action')->orderBy('id', 'desc');
        if ($stage !== '') {
            $q->where('stage', $stage);
        }
        return $q->get();
    }

    public static function saveLead($id, array $data)
    {
        $now = date('Y-m-d H:i:s');
        $data['updated_at'] = $now;
        if ($id) {
            Capsule::table('mod_cpm_leads')->where('id', (int) $id)->update($data);
            return (int) $id;
        }
        $data['created_at'] = $now;
        return (int) Capsule::table('mod_cpm_leads')->insertGetId($data);
    }

    public static function moveLead($id, $stage, $adminId = null)
    {
        $stages = self::leadStages();
        $l = self::lead($id);
        if (!$l || !isset($stages[$stage])) {
            return false;
        }
        self::saveLead($id, [
            'stage'     => $stage,
            'closed_at' => $stages[$stage][2] ? date('Y-m-d H:i:s') : null,
        ]);
        if (function_exists('logActivity')) {
            logActivity('CPM: lead #' . $id . ' («' . trim(($l->company ?: '') . ' ' . ($l->contact ?: '')) . '») → '
                . $stages[$stage][0] . ($adminId ? ' (admin #' . $adminId . ')' : ''));
        }
        if (!class_exists(Auto::class)) {
            require_once __DIR__ . '/Auto.php';
        }
        Auto::run('lead_stage', ['leadId' => (int) $id, 'stage' => $stage]);
        return true;
    }

    public static function deleteLead($id)
    {
        Capsule::table('mod_cpm_offers')->where('lead_id', (int) $id)->update(['lead_id' => null]);
        Capsule::table('mod_cpm_leads')->where('id', (int) $id)->delete();
    }

    /** Αξία κερδισμένων προσφορών μέσα σε έναν μήνα (στόχος πωλήσεων). */
    public static function wonValueForMonth($ym)
    {
        $from = $ym . '-01 00:00:00';
        $to = date('Y-m-t', strtotime($ym . '-01')) . ' 23:59:59';
        $sum = 0.0;
        $rows = Capsule::table('mod_cpm_offers as o')
            ->leftJoin('tblquotes as q', 'q.id', '=', 'o.quoteid')
            ->where('o.stage', 'accepted')->whereBetween('o.closed_at', [$from, $to])
            ->select('o.amount', 'o.quoteid', 'q.total as quote_total')->get();
        foreach ($rows as $r) {
            $sum += $r->quoteid && $r->quote_total !== null ? (float) $r->quote_total : (float) ($r->amount ?? 0);
        }
        return $sum;
    }

    /* ------------------------------------------------------------------ */
    /* Watchers / Υπενθυμίσεις / Έξοδα / Snapshots                        */
    /* ------------------------------------------------------------------ */

    /** Οι συνεργάτες μιας εργασίας (admin ids). */
    public static function collabIds($taskId)
    {
        if (!Capsule::schema()->hasTable('mod_cpm_task_collabs')) {
            return [];
        }
        return array_map('intval', Capsule::table('mod_cpm_task_collabs')
            ->where('task_id', (int) $taskId)->orderBy('id')->pluck('admin_id')->all());
    }

    public static function isCollab($taskId, $adminId)
    {
        return in_array((int) $adminId, self::collabIds($taskId), true);
    }

    public static function watcherIds($taskId)
    {
        return array_map('intval', Capsule::table('mod_cpm_watchers')
            ->where('task_id', (int) $taskId)->pluck('admin_id')->all());
    }

    public static function toggleWatcher($taskId, $adminId)
    {
        $q = Capsule::table('mod_cpm_watchers')
            ->where('task_id', (int) $taskId)->where('admin_id', (int) $adminId);
        if ($q->exists()) {
            $q->delete();
            return false;
        }
        Capsule::table('mod_cpm_watchers')->insert(['task_id' => (int) $taskId, 'admin_id' => (int) $adminId]);
        return true;
    }

    public static function addReminder($adminId, $remindAt, $note = '', $taskId = null)
    {
        return (int) Capsule::table('mod_cpm_reminders')->insertGetId([
            'task_id'    => $taskId ? (int) $taskId : null,
            'admin_id'   => (int) $adminId,
            'remind_at'  => $remindAt,
            'note'       => mb_substr((string) $note, 0, 200) ?: null,
            'sent'       => 0,
            'created_at' => date('Y-m-d H:i:s'),
        ]);
    }

    public static function dueReminders($now = null)
    {
        return Capsule::table('mod_cpm_reminders')->where('sent', 0)
            ->where('remind_at', '<=', $now ?: date('Y-m-d H:i:s'))->get();
    }

    public static function markReminderSent($id)
    {
        Capsule::table('mod_cpm_reminders')->where('id', (int) $id)->update(['sent' => 1]);
    }

    public static function remindersForTask($taskId, $adminId)
    {
        return Capsule::table('mod_cpm_reminders')->where('task_id', (int) $taskId)
            ->where('admin_id', (int) $adminId)->where('sent', 0)->orderBy('remind_at')->get();
    }

    public static function addExpense($projectId, $descr, $amount, $spentAt, $adminId)
    {
        return (int) Capsule::table('mod_cpm_expenses')->insertGetId([
            'project_id' => (int) $projectId,
            'descr'      => mb_substr($descr, 0, 200),
            'amount'     => round((float) $amount, 2),
            'spent_at'   => $spentAt,
            'admin_id'   => (int) $adminId ?: null,
            'created_at' => date('Y-m-d H:i:s'),
        ]);
    }

    public static function deleteExpense($id)
    {
        Capsule::table('mod_cpm_expenses')->where('id', (int) $id)->delete();
    }

    public static function expenses($from, $to, $projectId = 0)
    {
        $q = Capsule::table('mod_cpm_expenses as e')
            ->join('mod_cpm_projects as p', 'p.id', '=', 'e.project_id')
            ->select('e.*', 'p.name as project_name', 'p.clientid')
            ->whereBetween('e.spent_at', [$from, $to])->orderBy('e.spent_at', 'desc');
        if ($projectId) {
            $q->where('e.project_id', (int) $projectId);
        }
        return $q->get();
    }

    /** Ημερήσιο στιγμιότυπο προόδου όλων των ενεργών projects (idempotent ανά ημέρα). */
    public static function snapshotAll()
    {
        $today = date('Y-m-d');
        $n = 0;
        foreach (self::projects() as $p) {
            [$done, $total] = self::projectProgress($p->id);
            $open = $total - $done;
            $exists = Capsule::table('mod_cpm_snapshots')
                ->where('project_id', $p->id)->where('snap_date', $today)->exists();
            if ($exists) {
                Capsule::table('mod_cpm_snapshots')->where('project_id', $p->id)->where('snap_date', $today)
                    ->update(['open_n' => $open, 'done_n' => $done]);
            } else {
                Capsule::table('mod_cpm_snapshots')->insert([
                    'project_id' => $p->id, 'snap_date' => $today, 'open_n' => $open, 'done_n' => $done,
                ]);
            }
            $n++;
        }
        return $n;
    }

    /** Μεταβολή ανοιχτών σε σχέση με N ημέρες πριν: [τότε, τώρα] ή null. */
    public static function snapshotDelta($projectId, $days = 7)
    {
        $past = Capsule::table('mod_cpm_snapshots')->where('project_id', (int) $projectId)
            ->where('snap_date', '<=', date('Y-m-d', strtotime("-$days days")))
            ->orderBy('snap_date', 'desc')->first();
        if (!$past) {
            return null;
        }
        [$done, $total] = self::projectProgress($projectId);
        return [(int) $past->open_n, $total - $done];
    }

    /* ------------------------------------------------------------------ */
    /* Τύποι task + βοηθητικά GoodDay-ιδεών                               */
    /* ------------------------------------------------------------------ */

    public static function taskTypes()
    {
        return Capsule::table('mod_cpm_task_types')->orderBy('sort')->get();
    }

    public static function taskType($id)
    {
        return Capsule::table('mod_cpm_task_types')->where('id', (int) $id)->first();
    }

    /** Καταστάσεις & υγεία project (portfolio). */
    public static function projectStatuses()
    {
        return ['new' => 'Νέο', 'active' => 'Σε εξέλιξη', 'hold' => 'Σε αναμονή', 'done' => 'Ολοκληρωμένο'];
    }

    public static function healthColors()
    {
        return ['green' => '#1f9d57', 'yellow' => '#e0a020', 'red' => '#d92d3a'];
    }

    /** Πρόοδος project από tasks: [done, total, pct]. */
    public static function projectProgress($projectId)
    {
        /* Οι ακυρωμένες δεν μετρούν πουθενά: ούτε ως έγιναν, ούτε ως εκκρεμούν. */
        $doneIds = self::statusIds('done');
        $cancelIds = self::statusIds('cancel');
        $total = Capsule::table('mod_cpm_tasks')->where('project_id', (int) $projectId)->whereNotIn('status_id', $cancelIds)->count();
        $done = Capsule::table('mod_cpm_tasks')->where('project_id', (int) $projectId)
            ->whereIn('status_id', $doneIds)->count();
        return [$done, $total, $total ? (int) round($done / $total * 100) : 0];
    }

    /* ------------------------------------------------------------------ */
    /* Ομάδες / Οργανόγραμμα                                              */
    /* ------------------------------------------------------------------ */

    public static function teams()
    {
        return Capsule::table('mod_cpm_teams')->orderBy('sort')->orderBy('name')->get();
    }

    public static function team($id)
    {
        return Capsule::table('mod_cpm_teams')->where('id', (int) $id)->first();
    }

    public static function saveTeam($id, array $data)
    {
        if ($id) {
            Capsule::table('mod_cpm_teams')->where('id', (int) $id)->update($data);
            return (int) $id;
        }
        return (int) Capsule::table('mod_cpm_teams')->insertGetId($data);
    }

    public static function deleteTeam($id)
    {
        if (Capsule::schema()->hasTable('mod_cpm_team_depts')) {
            Capsule::table('mod_cpm_team_depts')->where('team_id', (int) $id)->delete();
        }
        Capsule::table('mod_cpm_team_members')->where('team_id', (int) $id)->delete();
        Capsule::table('mod_cpm_project_teams')->where('team_id', (int) $id)->delete();
        Capsule::table('mod_cpm_teams')->where('id', (int) $id)->delete();
    }

    public static function teamMembers($teamId)
    {
        return Capsule::table('mod_cpm_team_members')->where('team_id', (int) $teamId)
            ->orderBy('is_leader', 'desc')->orderBy('id')->get();
    }

    public static function addTeamMember($teamId, $adminId, $roleTitle = null, $isLeader = 0)
    {
        $exists = Capsule::table('mod_cpm_team_members')
            ->where('team_id', (int) $teamId)->where('admin_id', (int) $adminId)->exists();
        if ($exists) {
            Capsule::table('mod_cpm_team_members')
                ->where('team_id', (int) $teamId)->where('admin_id', (int) $adminId)
                ->update(['role_title' => $roleTitle, 'is_leader' => $isLeader ? 1 : 0]);
        } else {
            Capsule::table('mod_cpm_team_members')->insert([
                'team_id' => (int) $teamId, 'admin_id' => (int) $adminId,
                'role_title' => $roleTitle, 'is_leader' => $isLeader ? 1 : 0,
            ]);
        }
        if ($isLeader) { // ένας αρχηγός ανά ομάδα
            Capsule::table('mod_cpm_team_members')->where('team_id', (int) $teamId)
                ->where('admin_id', '!=', (int) $adminId)->update(['is_leader' => 0]);
        }
    }

    public static function removeTeamMember($teamId, $adminId)
    {
        Capsule::table('mod_cpm_team_members')
            ->where('team_id', (int) $teamId)->where('admin_id', (int) $adminId)->delete();
    }

    /** Ids ομάδων στις οποίες ανήκει ο admin. */
    public static function teamsForAdmin($adminId)
    {
        return array_map('intval', Capsule::table('mod_cpm_team_members')
            ->where('admin_id', (int) $adminId)->pluck('team_id')->all());
    }

    /** Map admin_id → «Ομάδα Α, Ομάδα Β» (για εμφάνιση δίπλα στο όνομα). */
    public static function adminTeamMap()
    {
        $out = [];
        $rows = Capsule::table('mod_cpm_team_members as m')
            ->join('mod_cpm_teams as t', 't.id', '=', 'm.team_id')
            ->get(['m.admin_id', 't.name']);
        foreach ($rows as $r) {
            $out[(int) $r->admin_id] = isset($out[(int) $r->admin_id])
                ? $out[(int) $r->admin_id] . ', ' . $r->name : $r->name;
        }
        return $out;
    }

    public static function projectTeams($projectId)
    {
        return array_map('intval', Capsule::table('mod_cpm_project_teams')
            ->where('project_id', (int) $projectId)->pluck('team_id')->all());
    }

    public static function saveProjectTeams($projectId, array $teamIds)
    {
        Capsule::table('mod_cpm_project_teams')->where('project_id', (int) $projectId)->delete();
        foreach (array_unique(array_map('intval', $teamIds)) as $tid) {
            if ($tid > 0) {
                Capsule::table('mod_cpm_project_teams')->insert(['project_id' => (int) $projectId, 'team_id' => $tid]);
            }
        }
    }

    /* ------------------------------------------------------------------ */
    /* Ειδοποιήσεις (καμπανάκι)                                           */
    /* ------------------------------------------------------------------ */

    /** Σημείωση χειρισμού πάνω σε παράπονο — το ιστορικό του. */
    public static function cxNote($complaintId, $adminId, $kind, $body)
    {
        Capsule::table('mod_cpm_complaint_notes')->insert([
            'complaint_id' => (int) $complaintId,
            'admin_id' => $adminId ? (int) $adminId : null,
            'kind' => $kind,
            'body' => mb_substr((string) $body, 0, 4000),
            'created_at' => date('Y-m-d H:i:s'),
        ]);
    }

    /* ═══ ΧΡΟΝΟΜΕΤΡΟ ΑΠΟΣΥΝΔΕΔΕΜΕΝΟΥ ══════════════════════════════════════════
       Δεν γίνεται να τρέχει χρόνος σε κάποιον που δεν είναι πουθενά.
       Ο παλμός ΔΕΝ εξαρτάται από το τι κάνει ο χειριστής: όσο η εφαρμογή είναι
       ανοιχτή χτυπάει κάθε 12΄΄ ακόμη κι αν δουλεύει σε άλλο παράθυρο, σε server
       ή σε πάνελ πελάτη. Άρα «κανένας παλμός επί μισή ώρα» δεν σημαίνει «δεν
       δουλεύει τώρα» — σημαίνει «έφυγε»: έκλεισε την εφαρμογή, κοιμήθηκε ο
       υπολογιστής, πήγε σπίτι.
       Κλείνουμε ΣΤΗΝ ΩΡΑ ΤΟΥ ΤΕΛΕΥΤΑΙΟΥ ΠΑΛΜΟΥ, όχι τώρα: καταγράφεται ο χρόνος
       που ήταν όντως εκεί. Μη χρεώσιμος — δεν χρεώνουμε χρόνο που δεν
       επιβεβαιώνεται — και ειδοποιείται ο ίδιος για να συμπληρώσει ό,τι έλειψε. */
    public static function closeGhostTimers($now = null, $gone = 1800)
    {
        $now = $now ?: time();
        $closed = 0;
        foreach (Capsule::table('mod_cpm_timelogs')->where('running', 1)->get() as $lg) {
            $seen = (int) self::pref((int) $lg->admin_id, 'last_seen', '0');
            $started = strtotime($lg->started_at);
            if ($seen && ($now - $seen) < $gone) {
                continue;                       // δίνει σημεία ζωής — τον αφήνουμε
            }
            $endTs = max($started, $seen ?: $started);
            $mins = max(1, (int) round(($endTs - $started) / 60));
            /* Ο πίνακας δεν έχει ended_at: η λήξη αποτυπώνεται στο created_at,
               όπως ακριβώς κάνει και το stopTimer. */
            Capsule::table('mod_cpm_timelogs')->where('id', $lg->id)->update([
                'running' => 0, 'created_at' => date('Y-m-d H:i:s', $endTs), 'minutes' => $mins,
                'billable' => 0, 'auto_closed' => 1,
                'note' => mb_substr(trim(($lg->note ? $lg->note . ' · ' : '')
                    . 'έκλεισε αυτόματα: αποσυνδέθηκε στις ' . date('H:i', $endTs)), 0, 255),
            ]);
            self::logActivity((int) $lg->task_id, (int) $lg->admin_id, 'time',
                'Το χρονόμετρο έκλεισε αυτόματα στις ' . date('H:i', $endTs) . ' (' . $mins . chr(39)
                . ', χωρίς χρέωση) — ο χειριστής είχε αποσυνδεθεί');
            self::pushNotification((int) $lg->admin_id, 'action',
                'Το χρονόμετρο έκλεισε στις ' . date('H:i', $endTs) . ' (' . $mins . chr(39)
                . ') — αποσυνδέθηκες. Συμπλήρωσε χρόνο αν δούλεψες κι άλλο.',
                '/project/#/task/' . (int) $lg->task_id);
            $closed++;
        }
        return $closed;
    }

    /**
     * ΟΠΟΥ ΚΙ ΑΝ ΦΤΙΑΧΤΗΚΕ Ο ΣΥΝΔΕΣΜΟΣ, ΚΑΤΑΛΗΓΕΙ ΣΤΗ ΣΗΜΕΡΙΝΗ ΕΦΑΡΜΟΓΗ.
     *
     * Οι ειδοποιήσεις γράφτηκαν σε τρεις εποχές και κουβαλούν τρεις μορφές:
     * `addonmodules.php?...&tab=task&id=N` (παλιό addon του WHMCS),
     * `/projectmanagement/#/x` (παλιά διαδρομή) και `/project/#/x` (η σημερινή).
     * Αποτέλεσμα: πατούσες την ειδοποίηση και δεν άνοιγε τίποτα σαφές.
     * Μετρήθηκαν 520 από 1.534 στην παλιά μορφή (23/09/2026).
     *
     * Διορθώνεται ΕΔΩ, στο ένα σημείο απ' όπου περνούν όλες, ώστε να μη χρειάζεται
     * να θυμάται τη σωστή μορφή κάθε νέο σημείο που στέλνει ειδοποίηση.
     */
    public static function appLink($url)
    {
        $u = trim((string) $url);
        if ($u === '') { return null; }
        if (preg_match('~^https?://~i', $u)) { return mb_substr($u, 0, 255); }
        if (preg_match('~tab=task&id=(\d+)~', $u, $m)) {
            return '/project/#/task/' . (int) $m[1];
        }
        if (preg_match('~module=cloudonprojects[^#]*#/(.+)$~', $u, $m)) {
            return '/project/#/' . ltrim($m[1], '/');
        }
        if (strpos($u, '/projectmanagement/#') === 0) {
            return '/project/#' . substr($u, strlen('/projectmanagement/#'));
        }
        if (strpos($u, 'addonmodules.php?module=cloudonprojects') === 0) {
            return '/project/';
        }
        return mb_substr($u, 0, 255);
    }

    public static function pushNotification($adminId, $type, $title, $url = null, $body = null, $pushNow = true)
    {
        if (!(int) $adminId) {
            return;
        }
        /* Η βάση είναι utf8mb3: τα 4-byte emoji (🆘 💬 📣 …) γίνονται «????». Κόβονται εδώ
           μία και καλή — η οθόνη βάζει το εικονίδιο ανά τύπο (cnp_notif_display). */
        $title = trim((string) preg_replace('/[\x{10000}-\x{10FFFF}]/u', '', (string) $title));
        $url = self::appLink($url);
        Capsule::table('mod_cpm_notifications')->insert([
            'admin_id'   => (int) $adminId,
            'type'       => mb_substr($type, 0, 20),
            'title'      => mb_substr($title, 0, 255),
            'url'        => $url ? mb_substr($url, 0, 255) : null,
            'is_read'    => 0,
            'created_at' => date('Y-m-d H:i:s'),
            'pushed'     => $pushNow ? 1 : 0,
        ] + ($body !== null && $body !== '' ? ['body' => mb_substr(trim((string) preg_replace('/[\x{10000}-\x{10FFFF}]/u', '', (string) $body)), 0, 2000)] : []));
        // καθάρισμα: κράτα τις 200 τελευταίες ανά χρήστη
        $min = Capsule::table('mod_cpm_notifications')->where('admin_id', (int) $adminId)
            ->orderBy('id', 'desc')->skip(200)->take(1)->value('id');
        if ($min) {
            Capsule::table('mod_cpm_notifications')->where('admin_id', (int) $adminId)
                ->where('id', '<=', $min)->delete();
        }
        /* Web Push: ξύπνα τις συσκευές του χρήστη (fire-and-forget, ποτέ blocking
           του app flow). Ο service worker τραβά το περιεχόμενο από το push_latest. */
        if ($pushNow) { self::pushDevices((int) $adminId); }
    }

    /** Ειδοποίηση στις συσκευές (Windows/κινητό) — εκτός αν ο χρήστης την έκλεισε (pref push_os, εξ ορισμού ανοιχτή). */
    public static function pushDevices($adminId)
    {
        try {
            if ((string) self::pref((int) $adminId, 'push_os', '1') === '0') { return; }
            require_once __DIR__ . '/Push.php';
            if (Push::enabled()) { Push::send((int) $adminId); }
        } catch (\Throwable $e) { /* μια αποτυχία push δεν χαλάει τίποτα */ }
    }

    public static function notificationsFor($adminId, $limit = 12)
    {
        return Capsule::table('mod_cpm_notifications')->where('admin_id', (int) $adminId)
            ->orderBy('id', 'desc')->limit($limit)->get();
    }

    public static function unreadCount($adminId)
    {
        return (int) Capsule::table('mod_cpm_notifications')
            ->where('admin_id', (int) $adminId)->where('is_read', 0)->count();
    }

    public static function markNotifRead($adminId, $id = 0)
    {
        $q = Capsule::table('mod_cpm_notifications')->where('admin_id', (int) $adminId);
        if ($id) {
            $q->where('id', (int) $id);
        }
        $q->update(['is_read' => 1]);
    }

    public static function notification($id)
    {
        return Capsule::table('mod_cpm_notifications')->where('id', (int) $id)->first();
    }

    /** Όλοι οι ενεργοί admins με πλήρη πρόσβαση (διαχειριστές). */
    public static function fullAccessAdminIds()
    {
        $out = [];
        foreach (self::admins() as $a) {
            if (self::isFullAccess($a->id)) {
                $out[] = (int) $a->id;
            }
        }
        return $out;
    }

    /* ------------------------------------------------------------------ */
    /* Δικαιώματα ανά agent (access control)                              */
    /* ------------------------------------------------------------------ */

    /**
     * Full access = admin που ανήκει σε ρόλο της ρύθμισης full_access_roles
     * (default ρόλος 1 = Full Administrator). Όλοι οι άλλοι βλέπουν ΜΟΝΟ
     * ό,τι τους έχει ανατεθεί ή projects όπου είναι μέλη.
     */
    public static function isFullAccess($adminId)
    {
        static $cache = [];
        $adminId = (int) $adminId;
        if (isset($cache[$adminId])) {
            return $cache[$adminId];
        }
        $roles = Capsule::table('tbladdonmodules')->where('module', 'cloudonprojects')
            ->where('setting', 'full_access_roles')->value('value');
        $roleIds = array_filter(array_map('intval', preg_split('/[,\s]+/', (string) ($roles ?: '1'))));
        if (!$roleIds) {
            $roleIds = [1];
        }
        $roleid = (int) Capsule::table('tbladmins')->where('id', $adminId)->value('roleid');
        return $cache[$adminId] = in_array($roleid, $roleIds, true);
    }

    public static function projectMembers($projectId)
    {
        return Capsule::table('mod_cpm_project_members')->where('project_id', (int) $projectId)
            ->pluck('admin_id')->all();
    }

    public static function saveProjectMembers($projectId, array $adminIds)
    {
        Capsule::table('mod_cpm_project_members')->where('project_id', (int) $projectId)->delete();
        foreach (array_unique(array_map('intval', $adminIds)) as $aid) {
            if ($aid > 0) {
                Capsule::table('mod_cpm_project_members')->insert(['project_id' => (int) $projectId, 'admin_id' => $aid]);
            }
        }
    }

    /** null = βλέπει όλα· array = ΜΟΝΟ αυτά τα project ids (άμεσο μέλος Ή μέσω ομάδας). */
    public static function visibleProjectIds($adminId)
    {
        if (self::isFullAccess($adminId)) {
            return null;
        }
        $direct = array_map('intval', Capsule::table('mod_cpm_project_members')
            ->where('admin_id', (int) $adminId)->pluck('project_id')->all());
        $viaTeams = [];
        $teamIds = self::teamsForAdmin($adminId);
        if ($teamIds) {
            $viaTeams = array_map('intval', Capsule::table('mod_cpm_project_teams')
                ->whereIn('team_id', $teamIds)->pluck('project_id')->all());
        }
        /* Έργο ΧΩΡΙΣ κανένα μέλος και καμία ομάδα δεν είναι «κλειδωμένο» — είναι
           αδήλωτο. Το θεωρούμε ανοιχτό σε όποιον έχει το κύκλωμα «Έργα».
           Χωρίς αυτό, ένα νέο έργο ήταν αόρατο σε όλους πλην διαχειριστών μέχρι
           να θυμηθεί κάποιος να ορίσει πρόσβαση — και κάθε νέος χειριστής έβλεπε
           άδειο board. Μόλις δηλωθεί έστω ένα μέλος ή μία ομάδα, το έργο
           περιορίζεται σε αυτούς. */
        $restricted = array_values(array_unique(array_merge(
            array_map('intval', Capsule::table('mod_cpm_project_members')->distinct()->pluck('project_id')->all()),
            array_map('intval', Capsule::table('mod_cpm_project_teams')->distinct()->pluck('project_id')->all())
        )));
        $open = Capsule::table('mod_cpm_projects');
        if ($restricted) {
            $open->whereNotIn('id', $restricted);
        }
        $openIds = array_map('intval', $open->pluck('id')->all());
        return array_values(array_unique(array_merge($direct, $viaTeams, $openIds)));
    }

    /** Ορατό project για τον admin; */
    public static function canSeeProject($adminId, $projectId)
    {
        $vis = self::visibleProjectIds($adminId);
        return $vis === null || in_array((int) $projectId, $vis, true);
    }

    /** Ορατό task: ορατό project Ή ανατεθειμένο στον ίδιο. */
    /** Βάθος στο δέντρο υποεργασιών: 0 = κύρια, 1 = υποεργασία, 2 = υπο-υποεργασία. Μέγιστο 3 επίπεδα (16/10/2026). */
    const SUB_LEVELS = 3;
    public static function taskDepth($id)
    {
        $d = 0; $seen = [];
        $p = (int) Capsule::table('mod_cpm_tasks')->where('id', (int) $id)->value('parent_id');
        while ($p && !isset($seen[$p]) && $d < 10) { $seen[$p] = 1; $d++; $p = (int) Capsule::table('mod_cpm_tasks')->where('id', $p)->value('parent_id'); }
        return $d;
    }
    /** Ύψος του υποδέντρου κάτω από την εργασία (0 = χωρίς υποεργασίες). */
    public static function taskHeight($id, $guard = 0)
    {
        if ($guard > 10) { return 0; }
        $h = 0;
        foreach (Capsule::table('mod_cpm_tasks')->where('parent_id', (int) $id)->pluck('id')->all() as $c) { $h = max($h, 1 + self::taskHeight((int) $c, $guard + 1)); }
        return $h;
    }
    /** Είναι ο $maybeAncestor πρόγονος του $id; (για να μη γίνει κύκλος) */
    public static function isAncestor($maybeAncestor, $id)
    {
        $p = (int) Capsule::table('mod_cpm_tasks')->where('id', (int) $id)->value('parent_id'); $n = 0;
        while ($p && $n++ < 10) { if ($p === (int) $maybeAncestor) { return true; } $p = (int) Capsule::table('mod_cpm_tasks')->where('id', $p)->value('parent_id'); }
        return false;
    }

    /** Τα μέλη (ενεργά, εκτός από τον ίδιο) των ομάδων όπου ο $adminId είναι επικεφαλής. */
    public static function ledMemberIds($adminId)
    {
        static $memo = [];
        $adminId = (int) $adminId;
        if (isset($memo[$adminId])) { return $memo[$adminId]; }
        if (!Capsule::schema()->hasTable('mod_cpm_team_members')) { return $memo[$adminId] = []; }
        $teams = Capsule::table('mod_cpm_team_members')->where('admin_id', $adminId)->where('is_leader', 1)->pluck('team_id')->all();
        if (!$teams) { return $memo[$adminId] = []; }
        $ids = array_map('intval', Capsule::table('mod_cpm_team_members as m')->join('tbladmins as a', 'a.id', '=', 'm.admin_id')
            ->whereIn('m.team_id', $teams)->where('a.disabled', 0)->where('m.admin_id', '<>', $adminId)->pluck('m.admin_id')->all());
        return $memo[$adminId] = array_values(array_unique($ids));
    }

    public static function canSeeTask($adminId, $task)
    {
        if (!$task) {
            return false;
        }
        if ((int) $task->assignee === (int) $adminId) {
            return true;
        }
        if ((int) $task->action_user === (int) $adminId) {
            return true;
        }
        /* Ο ΕΠΙΒΛΕΠΩΝ (δημιουργός) βλέπει πάντα ό,τι επιβλέπει — ακόμη κι αν δεν είναι
           μέλος του έργου και η μπάλα έχει φύγει. Το cnp_task_write_ok τον δεχόταν ήδη·
           η ορατότητα όχι, οπότε μπορούσε να «γράφει» σε εργασία που δεν έβλεπε. */
        if (!empty($task->created_by) && (int) $task->created_by === (int) $adminId) {
            return true;
        }
        /* ΟΠΟΙΟΣ ΡΩΤΗΘΗΚΕ ΒΛΕΠΕΙ (28/9/2026). Ένα @Όνομα, ένα αίτημα προσφοράς ή ένα
           «ρώτα τον Χ» πάνω σε εργασία σημαίνει «χρειάζομαι εσένα εδώ» — ίδια αρχή με
           «η μπάλα δίνει ορατότητα». Πριν, ο Κωνσταντακόπουλος ρωτήθηκε στην #246, δεν
           μπορούσε να την ανοίξει, και η απάντησή του δεν γραφόταν μέσα της. */
        if (!empty($task->id) && Capsule::table('mod_cpm_help')->where('task_id', (int) $task->id)
                ->where('to_admin', (int) $adminId)->exists()) {
            return true;
        }
        /* Ομαδική επαναλαμβανόμενη που δεν την ανέλαβε ακόμη κανείς: τη βλέπουν
           όλοι όσοι την καλύπτουν — αλλιώς δεν θα μπορούσαν να την αναλάβουν. */
        if (!empty($task->rec_id) && empty($task->assignee) && empty($task->action_user)
            && strpos((string) Capsule::table('mod_cpm_recurring')->where('id', (int) $task->rec_id)->value('people'),
                ',' . (int) $adminId . ',') !== false) {
            return true;
        }
        /* ΟΠΟΙΟΣ ΔΟΥΛΕΨΕ ΕΔΩ ΣΥΝΕΧΙΖΕΙ ΝΑ ΒΛΕΠΕΙ (22/10/2026). Η μπάλα δίνει ορατότητα — αλλά
           το να τη δώσω πίσω δεν πρέπει να μου κλείνει την πόρτα: ο χειριστής που μέτρησε
           χρόνο ή έγραψε στη ροή έπαιρνε 404 τη στιγμή που παρέδιδε (#632, #737). Μόνο
           ανάγνωση — το γράψιμο μένει στο cnp_task_write_ok. */
        if (!empty($task->id) && (Capsule::table('mod_cpm_timelogs')->where('task_id', (int) $task->id)->where('admin_id', (int) $adminId)->exists()
                || Capsule::table('mod_cpm_checklist')->where('task_id', (int) $task->id)->where('created_by', (int) $adminId)->exists())) {
            return true;
        }
        /* Ο ΣΥΝΕΡΓΑΤΗΣ βλέπει την εργασία στην οποία δουλεύει μαζί με τον κάτοχο. */
        if (!empty($task->id) && self::isCollab((int) $task->id, $adminId)) {
            return true;
        }
        /* Ο ΕΠΙΚΕΦΑΛΗΣ ΟΜΑΔΑΣ βλέπει τις εργασίες των μελών της ομάδας του (16/10/2026 — views
           «η ομάδα μου»). Ίδιος κανόνας και στη λίστα (tasksFiltered), ώστε ό,τι ανοίγει να βρίσκεται. */
        $led = self::ledMemberIds($adminId);
        if ($led && (in_array((int) $task->assignee, $led, true) || in_array((int) $task->action_user, $led, true))) {
            return true;
        }
        /* Εργασία χωρίς έργο ανήκει μόνο σε department: τη βλέπει όποιος είναι
           σε ομάδα που εξυπηρετεί αυτό το department (και οι full). Χωρίς αυτό
           οι εργασίες από tickets θα ήταν αόρατες σε όλους πλην αναδόχου. */
        if (empty($task->project_id)) {
            if (self::isFullAccess($adminId)) {
                return true;
            }
            $did = isset($task->dept_id) ? (int) $task->dept_id : 0;
            if (!$did) {
                return false;
            }
            return Capsule::table('mod_cpm_team_depts as td')
                ->join('mod_cpm_team_members as m', 'm.team_id', '=', 'td.team_id')
                ->where('td.dept_id', $did)->where('m.admin_id', (int) $adminId)->exists();
        }
        return self::canSeeProject($adminId, $task->project_id);
    }

    /** Projects φιλτραρισμένα για τον admin. */
    public static function projectsFor($adminId, $includeArchived = false)
    {
        $all = self::projects($includeArchived);
        $vis = self::visibleProjectIds($adminId);
        if ($vis === null) {
            return $all;
        }
        return $all->filter(function ($p) use ($vis) {
            return in_array((int) $p->id, $vis, true);
        })->values();
    }

    /* ------------------------------------------------------------------ */
    /* Εξαρτήσεις tasks (blockers) + αρχεία                               */
    /* ------------------------------------------------------------------ */

    /** Τα tasks που μπλοκάρουν το $taskId (με done κατάσταση). */
    /** Προσωπική προτίμηση χρήστη (mod_cpm_prefs). */
    public static function pref($adminId, $key, $default = '')
    {
        $v = Capsule::table('mod_cpm_prefs')->where('admin_id', (int) $adminId)
            ->where('pref', $key)->value('value');
        return $v === null ? $default : $v;
    }

    public static function setPref($adminId, $key, $value)
    {
        $ex = Capsule::table('mod_cpm_prefs')->where('admin_id', (int) $adminId)->where('pref', $key);
        if ($ex->exists()) {
            $ex->update(['value' => (string) $value]);
        } else {
            Capsule::table('mod_cpm_prefs')->insert(['admin_id' => (int) $adminId,
                'pref' => $key, 'value' => (string) $value]);
        }
    }

    public static function depsOf($taskId)
    {
        return Capsule::table('mod_cpm_deps as d')
            ->join('mod_cpm_tasks as t', 't.id', '=', 'd.depends_on')
            ->where('d.task_id', (int) $taskId)
            ->get(['d.id as dep_id', 't.id', 't.title', 't.completed_at']);
    }

    public static function addDep($taskId, $dependsOn)
    {
        $taskId = (int) $taskId;
        $dependsOn = (int) $dependsOn;
        if ($taskId === $dependsOn || !self::task($dependsOn)) {
            return false;
        }
        // όχι άμεσος κύκλος (Α→Β και Β→Α)
        if (Capsule::table('mod_cpm_deps')->where('task_id', $dependsOn)->where('depends_on', $taskId)->exists()) {
            return false;
        }
        if (Capsule::table('mod_cpm_deps')->where('task_id', $taskId)->where('depends_on', $dependsOn)->exists()) {
            return true;
        }
        Capsule::table('mod_cpm_deps')->insert(['task_id' => $taskId, 'depends_on' => $dependsOn]);
        return true;
    }

    public static function delDep($depId)
    {
        Capsule::table('mod_cpm_deps')->where('id', (int) $depId)->delete();
    }

    /** Map task_id => [τίτλοι ανοιχτών blockers] για σύνολο tasks (1 query). */
    public static function blockedMap(array $taskIds)
    {
        if (!$taskIds) {
            return [];
        }
        $out = [];
        foreach (Capsule::table('mod_cpm_deps as d')
            ->join('mod_cpm_tasks as b', 'b.id', '=', 'd.depends_on')
            ->whereIn('d.task_id', $taskIds)->whereNull('b.completed_at')
            ->get(['d.task_id', 'b.title']) as $r) {
            $out[(int) $r->task_id][] = $r->title;
        }
        return $out;
    }

    public static function filesOf($taskId)
    {
        return Capsule::table('mod_cpm_files')->where('task_id', (int) $taskId)->orderBy('id', 'desc')->get();
    }

    /* ------------------------------------------------------------------ */
    /* Πρόσωπα & custom πεδία CRM (Attio-style)                           */
    /* ------------------------------------------------------------------ */

    public static function peopleFor($leadId = 0, $clientId = 0)
    {
        $q = Capsule::table('mod_cpm_people')->orderBy('id');
        if ($leadId) {
            $q->where('lead_id', (int) $leadId);
        } elseif ($clientId) {
            $q->where('clientid', (int) $clientId);
        }
        return $q->get();
    }

    public static function savePerson($id, array $data)
    {
        if ($id) {
            Capsule::table('mod_cpm_people')->where('id', (int) $id)->update($data);
            return (int) $id;
        }
        $data['created_at'] = date('Y-m-d H:i:s');
        return (int) Capsule::table('mod_cpm_people')->insertGetId($data);
    }

    public static function delPerson($id)
    {
        Capsule::table('mod_cpm_people')->where('id', (int) $id)->delete();
    }

    public static function leadFields()
    {
        return Capsule::table('mod_cpm_lead_fields')->orderBy('sort')->orderBy('id')->get();
    }

    public static function leadValues($leadId)
    {
        $out = [];
        foreach (Capsule::table('mod_cpm_lead_values')->where('lead_id', (int) $leadId)->get() as $r) {
            $out[(int) $r->field_id] = $r->value;
        }
        return $out;
    }

    public static function saveLeadValue($leadId, $fieldId, $value)
    {
        $ex = Capsule::table('mod_cpm_lead_values')
            ->where('lead_id', (int) $leadId)->where('field_id', (int) $fieldId);
        if ($ex->exists()) {
            $ex->update(['value' => (string) $value]);
        } else {
            Capsule::table('mod_cpm_lead_values')->insert([
                'lead_id' => (int) $leadId, 'field_id' => (int) $fieldId, 'value' => (string) $value,
            ]);
        }
    }

    /* ------------------------------------------------------------------ */
    /* Επικοινωνίες CRM (interactions)                                    */
    /* ------------------------------------------------------------------ */

    /** Είδη επικοινωνίας: key => [τίτλος, fa-icon, χρώμα]. */
    public static function interactionKinds()
    {
        return [
            'call'    => ['Τηλεφώνημα', 'fas fa-phone-alt', '#0097e4'],
            'email'   => ['Email', 'fas fa-envelope', '#7b5cd6'],
            'meeting' => ['Συνάντηση', 'fas fa-handshake', '#1f9d57'],
            'note'    => ['Σημείωση', 'fas fa-sticky-note', '#8291a9'],
        ];
    }

    public static function interaction($id)
    {
        return Capsule::table('mod_cpm_interactions')->where('id', (int) $id)->first();
    }

    public static function addInteraction(array $data)
    {
        $data['created_at'] = date('Y-m-d H:i:s');
        $id = (int) Capsule::table('mod_cpm_interactions')->insertGetId($data);
        // follow-up σε lead ενημερώνει και την «Επόμενη ενέργεια» του lead
        if (!empty($data['lead_id']) && !empty($data['followup_date'])) {
            self::saveLead($data['lead_id'], [
                'next_action' => $data['followup_date'],
                'next_note'   => $data['followup_note'] ?? null,
            ]);
        }
        return $id;
    }

    public static function deleteInteraction($id)
    {
        Capsule::table('mod_cpm_interactions')->where('id', (int) $id)->delete();
    }

    public static function interactionsForLead($leadId, $limit = 100)
    {
        return Capsule::table('mod_cpm_interactions')->where('lead_id', (int) $leadId)
            ->orderBy('happened_at', 'desc')->orderBy('id', 'desc')->limit($limit)->get();
    }

    public static function interactionsForClient($uid, $limit = 100)
    {
        return Capsule::table('mod_cpm_interactions')->where('clientid', (int) $uid)
            ->orderBy('happened_at', 'desc')->orderBy('id', 'desc')->limit($limit)->get();
    }

    public static function recentInteractions($limit = 50)
    {
        return Capsule::table('mod_cpm_interactions as i')
            ->leftJoin('mod_cpm_leads as l', 'l.id', '=', 'i.lead_id')
            ->select('i.*', 'l.company as lead_company', 'l.contact as lead_contact')
            ->orderBy('i.happened_at', 'desc')->orderBy('i.id', 'desc')->limit($limit)->get();
    }

    /** Εκκρεμή follow-ups ΠΕΛΑΤΩΝ από επικοινωνίες (των leads έρχονται από next_action). */
    public static function pendingClientFollowups($until = null)
    {
        $q = Capsule::table('mod_cpm_interactions')
            ->whereNotNull('followup_date')->where('followup_done', 0)
            ->whereNull('lead_id')->whereNotNull('clientid')
            ->orderBy('followup_date');
        if ($until) {
            $q->where('followup_date', '<=', $until);
        }
        return $q->get();
    }

    /** Map «τελευταία επαφή»: ['lead:<id>' => ts, 'client:<id>' => ts]. */
    public static function lastContactMap()
    {
        $out = [];
        foreach (Capsule::table('mod_cpm_interactions')
            ->selectRaw('lead_id, clientid, MAX(happened_at) as ts')
            ->groupBy('lead_id')->groupBy('clientid')->get() as $r) {
            if ($r->lead_id) {
                $key = 'lead:' . $r->lead_id;
                $out[$key] = max($out[$key] ?? '', $r->ts);
            }
            if ($r->clientid) {
                $key = 'client:' . $r->clientid;
                $out[$key] = max($out[$key] ?? '', $r->ts);
            }
        }
        return $out;
    }

    /* ------------------------------------------------------------------ */
    /* Στόχοι πωλήσεων ανά προϊόν                                         */
    /* ------------------------------------------------------------------ */

    public static function productTargets()
    {
        return Capsule::table('mod_cpm_product_targets as t')
            ->join('tblproducts as p', 'p.id', '=', 't.product_id')
            ->select('t.*', 'p.name as product_name', 'p.gid')
            ->orderBy('p.name')->get();
    }

    public static function saveProductTarget($productId, $units, $value)
    {
        $exists = Capsule::table('mod_cpm_product_targets')->where('product_id', (int) $productId)->exists();
        $data = ['target_units' => max(0, (int) $units), 'target_value' => round((float) $value, 2)];
        if ($exists) {
            Capsule::table('mod_cpm_product_targets')->where('product_id', (int) $productId)->update($data);
        } else {
            $data['product_id'] = (int) $productId;
            $data['created_at'] = date('Y-m-d H:i:s');
            Capsule::table('mod_cpm_product_targets')->insert($data);
        }
    }

    public static function deleteProductTarget($id)
    {
        Capsule::table('mod_cpm_product_targets')->where('id', (int) $id)->delete();
    }

    /**
     * Πραγματικές νέες πωλήσεις μήνα ανά προϊόν (νέες υπηρεσίες tblhosting):
     * map product_id => [units, value€ (άθροισμα recurring amount)].
     */
    public static function productSalesForMonth($ym)
    {
        $from = $ym . '-01';
        $to = date('Y-m-t', strtotime($from));
        $out = [];
        foreach (Capsule::table('tblhosting')
            ->whereBetween('regdate', [$from, $to])
            ->whereNotIn('domainstatus', ['Cancelled', 'Fraud'])
            ->selectRaw('packageid, COUNT(*) n, SUM(amount) v')->groupBy('packageid')->get() as $r) {
            $out[(int) $r->packageid] = [(int) $r->n, (float) $r->v];
        }
        return $out;
    }

    /* ------------------------------------------------------------------ */
    /* Client timeline (5.1) — ενιαίο ιστορικό πελάτη                     */
    /* ------------------------------------------------------------------ */

    /**
     * Συγχωνευμένο ιστορικό πελάτη: tasks, χρόνος, tickets, κινήσεις
     * προαγοράς (supportcontracts), προσφορές, πληρωμές.
     * Returns array of ['ts','type','title','meta','link'] sorted desc.
     */
    public static function clientTimeline($uid, $since, $limit = 200)
    {
        $uid = (int) $uid;
        $ev = [];
        if (!class_exists(Time::class)) {
            require_once __DIR__ . '/Time.php'; // για Time::fmt όταν φορτώνεται μόνο το Db
        }

        // tasks του πελάτη (μέσω projects)
        $tasks = Capsule::table('mod_cpm_tasks as t')
            ->leftJoin('mod_cpm_projects as p', 'p.id', '=', 't.project_id')
            ->where('p.clientid', $uid)
            ->select('t.id', 't.title', 't.created_at', 't.completed_at', 't.status_id', 'p.name as pname')->get();
        $cancelIds = self::statusIds(['cancel']);
        foreach ($tasks as $t) {
            if ($t->created_at >= $since) {
                $ev[] = ['ts' => $t->created_at, 'type' => 'task', 'title' => 'Νέο task: ' . $t->title,
                         'meta' => $t->pname ?: 'Χωρίς έργο', 'link' => 'task:' . $t->id];
            }
            if ($t->completed_at && $t->completed_at >= $since) {
                $ev[] = ['ts' => $t->completed_at, 'type' => 'task_done',
                         'title' => (in_array((int) $t->status_id, $cancelIds, true) ? 'Ακυρώθηκε: ' : 'Ολοκληρώθηκε: ') . $t->title,
                         'meta' => $t->pname ?: 'Χωρίς έργο', 'link' => 'task:' . $t->id];
            }
        }

        // χρόνος εργασίας (μέσω projects του πελάτη ή sc_userid)
        $logs = Capsule::table('mod_cpm_timelogs as l')
            ->join('mod_cpm_tasks as t', 't.id', '=', 'l.task_id')
            ->leftJoin('mod_cpm_projects as p', 'p.id', '=', 't.project_id')
            ->where('l.running', 0)->where('l.created_at', '>=', $since)
            ->where(function ($w) use ($uid) {
                $w->where('p.clientid', $uid)->orWhere('l.sc_userid', $uid);
            })
            ->select('l.*', 't.title as ttitle')->get();
        foreach ($logs as $l) {
            $ev[] = ['ts' => $l->created_at, 'type' => $l->billable ? 'time_bill' : 'time',
                     'title' => 'Εργασία ' . Time::fmt($l->minutes) . ($l->billable ? ' (χρέωση ' . Time::fmt($l->charged_minutes) . ')' : ' (χωρίς χρέωση)') . ' — ' . $l->ttitle,
                     'meta' => self::adminName($l->admin_id) . ($l->note ? ' · ' . $l->note : ''), 'link' => 'task:' . $l->task_id];
        }

        // tickets
        foreach (Capsule::table('tbltickets')->where('userid', $uid)
            ->where('date', '>=', $since)->get(['id', 'tid', 'title', 'status', 'date']) as $tk) {
            $ev[] = ['ts' => $tk->date, 'type' => 'ticket', 'title' => 'Ticket #' . $tk->tid . ': ' . $tk->title,
                     'meta' => $tk->status, 'link' => 'ticket:' . $tk->id];
        }

        // κινήσεις προαγοράς supportcontracts
        try {
            if (Capsule::schema()->hasTable('mod_supportcontracts_ledger')) {
                $typeL = ['topup' => 'Αγορά χρόνου', 'usage' => 'Ανάλωση χρόνου', 'adjust' => 'Διόρθωση', 'init' => 'Αρχικοποίηση'];
                foreach (Capsule::table('mod_supportcontracts_ledger')->where('userid', $uid)
                    ->where('created_at', '>=', $since)->get() as $lg) {
                    $ev[] = ['ts' => $lg->created_at, 'type' => $lg->minutes >= 0 ? 'sc_plus' : 'sc_minus',
                             'title' => ($typeL[$lg->type] ?? $lg->type) . ': ' . ($lg->minutes >= 0 ? '+' : '') . Time::fmt(abs($lg->minutes)) . ' → υπόλοιπο ' . Time::fmt($lg->balance_after),
                             'meta' => (string) $lg->note, 'link' => ''];
                }
            }
        } catch (\Throwable $e) {
            // supportcontracts απών — παράλειψη
        }

        // προσφορές
        foreach (Capsule::table('mod_cpm_offers')->where('clientid', $uid)->get() as $o) {
            $stages = self::offerStages();
            if ($o->created_at >= $since) {
                $ev[] = ['ts' => $o->created_at, 'type' => 'offer', 'title' => 'Νέα προσφορά: ' . $o->title,
                         'meta' => $stages[$o->stage][0] ?? $o->stage, 'link' => 'offer:' . $o->id];
            }
            if ($o->closed_at && $o->closed_at >= $since) {
                $won = !empty($stages[$o->stage][3]);
                $ev[] = ['ts' => $o->closed_at, 'type' => $won ? 'offer_won' : 'offer_lost',
                         'title' => ($won ? 'Κερδισμένη' : 'Χαμένη') . ' προσφορά: ' . $o->title,
                         'meta' => '', 'link' => 'offer:' . $o->id];
            }
        }

        // επικοινωνίες CRM
        $kinds = self::interactionKinds();
        foreach (Capsule::table('mod_cpm_interactions')->where('clientid', $uid)
            ->where('happened_at', '>=', $since)->get() as $i) {
            $ev[] = ['ts' => $i->happened_at, 'type' => 'contact',
                     'title' => ($kinds[$i->kind][0] ?? $i->kind) . ': ' . $i->summary,
                     'meta' => self::adminName($i->admin_id)
                        . ($i->followup_date && !$i->followup_done ? ' · follow-up ' . date('d/m', strtotime($i->followup_date)) : ''),
                     'link' => ''];
        }

        // πληρωμές
        foreach (Capsule::table('tblaccounts')->where('userid', $uid)
            ->where('amountin', '>', 0)->where('date', '>=', $since)
            ->get(['date', 'amountin', 'gateway', 'invoiceid']) as $p) {
            $ev[] = ['ts' => $p->date, 'type' => 'payment',
                     'title' => 'Πληρωμή ' . number_format((float) $p->amountin, 2, ',', '.') . ' €',
                     'meta' => $p->gateway . ($p->invoiceid ? ' · Invoice #' . $p->invoiceid : ''),
                     'link' => $p->invoiceid ? 'invoice:' . $p->invoiceid : ''];
        }

        usort($ev, function ($a, $b) {
            return strcmp($b['ts'], $a['ts']);
        });
        return array_slice($ev, 0, $limit);
    }

    /* ------------------------------------------------------------------ */
    /* Comments (1.9) + Activity (1.10)                                   */
    /* ------------------------------------------------------------------ */

    public static function addComment($taskId, $adminId, $comment, $toAdmin = null)
    {
        // Επιστρέφει το id, ώστε να μπορούν να κρεμαστούν συνημμένα στο μήνυμα.
        $cid = (int) Capsule::table('mod_cpm_comments')->insertGetId([
            'task_id'    => (int) $taskId,
            'admin_id'   => $adminId ? (int) $adminId : null,
            'comment'    => $comment,
            'to_admin'   => $toAdmin !== null ? (int) $toAdmin : null, // -1 = προς διαχειριστές
            'created_at' => date('Y-m-d H:i:s'),
        ]);
        self::logActivity($taskId, $adminId, 'comment', mb_substr($comment, 0, 120));
        return $cid;
    }

    public static function comments($taskId)
    {
        return Capsule::table('mod_cpm_comments')->where('task_id', (int) $taskId)->orderBy('id')->get();
    }

    public static function logActivity($taskId, $adminId, $action, $detail = '')
    {
        Capsule::table('mod_cpm_activity')->insert([
            'task_id'    => (int) $taskId,
            'admin_id'   => $adminId ? (int) $adminId : null,
            'action'     => $action,
            'detail'     => mb_substr((string) $detail, 0, 255),
            'created_at' => date('Y-m-d H:i:s'),
        ]);
        Inbox::fromActivity($taskId, $adminId, $action, $detail);
    }

    public static function activity($taskId, $limit = 50)
    {
        return Capsule::table('mod_cpm_activity')->where('task_id', (int) $taskId)
            ->orderBy('id', 'desc')->limit($limit)->get();
    }

    /* ------------------------------------------------------------------ */
    /* Helpers                                                            */
    /* ------------------------------------------------------------------ */

    public static function admins()
    {
        return Capsule::table('tbladmins')->where('disabled', 0)
            ->orderBy('firstname')->get(['id', 'firstname', 'lastname', 'username']);   // username: το cnp_is_bot το χρειάζεται
    }

    public static function adminName($id)
    {
        static $cache = [];
        $id = (int) $id;
        if (!$id) { return '—'; }
        if (!isset($cache[$id])) {
            $a = Capsule::table('tbladmins')->where('id', $id)->first(['firstname', 'lastname']);
            $cache[$id] = $a ? trim($a->firstname . ' ' . $a->lastname) : ('#' . $id);
        }
        return $cache[$id];
    }
}

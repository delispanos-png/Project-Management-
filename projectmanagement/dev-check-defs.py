#!/usr/bin/env python3
"""
ΕΝΑΣ ΟΡΙΣΜΟΣ ΓΙΑ ΚΑΘΕ ΕΝΝΟΙΑ, ως έλεγχος (12/12/2026).

Ο χρήστης βρήκε την ίδια έννοια με διαφορετικό νούμερο σε κάθε οθόνη («Χωρίς ανάθεση» 19 / 13 / 48,
«tickets μου» 34 ενώ κρατούσε 4, «χαμένες» 295 ενώ ήταν 138) — και έπαψε να εμπιστεύεται το εργαλείο.
Οι ορισμοί ζουν στο modules/addons/cloudonprojects/lib/Defs.php (+ cnp_scope_mine, cnp_open_balances,
cnp_phone_by στο api.php). Ο φύλακας μετρά τα «χειροποίητα» μοτίβα που αντικαταστάθηκαν: αν κάποιο
ΑΥΞΗΘΕΙ, κάποιος ξανάγραψε δικό του κανόνα → χρησιμοποίησε τον ορισμό από το Defs.

Αν μια νέα χρήση είναι πραγματικά άλλη έννοια, βάλε στη γραμμή το σχόλιο  // defs: ok (λόγος)
"""
import os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.normpath(os.path.join(ROOT, '..', 'modules', 'addons', 'cloudonprojects'))
FILES = [os.path.join(ROOT, 'api.php')]
for d in ('lib', 'lib/Pbx3cx', 'crons'):
    p = os.path.join(MOD, d)
    if os.path.isdir(p):
        FILES += [os.path.join(p, f) for f in sorted(os.listdir(p)) if f.endswith('.php') and f != 'Defs.php']

# (μοτίβο, τι να χρησιμοποιήσεις, όριο = όσες νόμιμες χρήσεις υπάρχουν σήμερα)
RULES = [
    (r"whereNotIn\('status',\s*\['Closed',\s*'Cancelled'\]\)", "ανοιχτό ticket → Defs::tkOpenSql()", 'open'),
    (r"where\('flag',\s*\$\w+\)", "«tickets μου» → Defs::tkMine() (το flag = ποιος απαντά στον πελάτη)", 'flag'),
    (r"groupBy\('flag'\)|\$\w+->flag\]\[\]", "ανά άνθρωπο → Defs::tkHolders()", 'flaggrp'),
    (r"SUM\(answered\s*=\s*0\)", "χαμένη κλήση → εισερχόμενη αναπάντητη (Defs::missedCallSql)", 'missed'),
    (r"status',\s*'Unpaid'\)->sum\('total'\)", "οφειλή πελάτη → cnp_open_balances / cnp_owed_map", 'owed'),
    (r"matchClient\(", "ταύτιση κλήσης → Book::resolve (μόνο ο κατάλογος)", 'match'),
]
# flag 3 = ορατότητα (απαντά Ή κρατά)· match 3 = ορισμός στο Cdr + Book::importFromWhmcs + book_lookup
BASE = {'open': 0, 'flag': 3, 'flaggrp': 0, 'missed': 0, 'owed': 0, 'match': 3}

hits = {k: [] for k in BASE}
for f in FILES:
    try:
        lines = open(f, encoding='utf-8', errors='replace').read().split('\n')
    except OSError:
        continue
    for i, l in enumerate(lines, 1):
        if 'defs: ok' in l:
            continue
        for pat, _, key in RULES:
            if re.search(pat, l):
                hits[key].append('%s:%d  %s' % (os.path.relpath(f, ROOT), i, l.strip()[:110]))

if '--baseline' in sys.argv:
    for k, v in hits.items():
        print(k, len(v))
        for x in v: print('   ', x)
    sys.exit(0)

bad = 0
for pat, use, key in RULES:
    if len(hits[key]) > BASE[key]:
        bad += 1
        print('✗ %s (%d > %d) — %s' % (key, len(hits[key]), BASE[key], use))
        for x in hits[key]:
            print('   ', x)
print('Ορισμοί: ΟΛΑ ΚΑΛΑ' if not bad else 'Ορισμοί: %d παραβάσεις' % bad)
sys.exit(1 if bad else 0)

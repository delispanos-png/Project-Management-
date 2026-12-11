/* ═══════════ CloudOn Projects — keyboard-first + views (Κύμα 1) ═══════════ */
'use strict';
const {CNP_PRIO, cnpPut, S, api, esc, timeInput, rteHtml, rteVal, suStat, fmtMin, dShort, tShort, dFull, today, toast, setTop, go,
  adminName, adminIni, statusOf, typeOf, openTask, closeDrawer, cnpConfirm, cnpPrompt, cnpDenied, cnpCan,
  cnpMsgHtml, cnpWireMsgLinks, cnpIsMine, cnpHolder, cnpSearch, cnpSkel, cnpMatch, fChip, fSel, fAdd, fWire, fOne, I, stPill, $, $$} = window.CNP;
const R = window.R;

/* ═════════ Keyboard shortcuts ═════════ */
(function keys() {
  let gPending = false, gTimer;
  const map = {m: 'myday', i: 'inbox', b: 'board', l: 'list', c: 'crm', o: 'offers',
    t: 'time', k: 'kpi', p: 'projects', s: 'settings'};
  document.addEventListener('keydown', e => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (gPending) {
      gPending = false; clearTimeout(gTimer);
      if (map[k]) { e.preventDefault(); go(map[k]); }
      return;
    }
    if (e.defaultPrevented) return;   // το πήρε ο δρομέας της οθόνης (cnpKeyNav): όχι και δεύτερη ενέργεια (05/11/2026)
    if (k === 'g') { gPending = true; gTimer = setTimeout(() => gPending = false, 900); return; }
    if (k === 'n') { e.preventDefault(); quickNew(); }
    if (k === 'v') { e.preventDefault(); quickCall(); }   // v = τηλεφωνική επικοινωνία
    if (k === '?') { e.preventDefault(); showKeys(); }
  });
  function showKeys() {
    closeDrawer();
    const ovl = document.createElement('div'); ovl.className = 'ovl show';
    ovl.innerHTML = `<div class="pal-box" style="margin:14vh auto 0;max-width:420px" onclick="event.stopPropagation()">
      <div class="pop-h" style="padding:14px 18px">⌨️ Συντομεύσεις</div>
      <div style="padding:12px 18px 18px;font-size:13px;line-height:2">
        <b>Ctrl+K</b> — αναζήτηση παντού<br><b>n</b> — νέο task · <b>v</b> — καταγραφή κλήσης<br>
        <b>g</b> μετά <b>m</b> — Η μέρα μου · <b>g i</b> — Tickets · <b>g b</b> — Board<br>
        <b>g l</b> — Λίστα · <b>g c</b> — CRM · <b>g o</b> — Προσφορές · <b>g t</b> — Χρόνος<br>
        <b>g k</b> — KPI · <b>g p</b> — Projects · <b>g s</b> — Ρυθμίσεις<br>
        <b>Esc</b> — κλείσιμο πάνελ · <b>?</b> — αυτή η λίστα</div></div>`;
    document.body.appendChild(ovl);
  }
  window.CNP.showKeys = showKeys;
})();

/* ═════════ Quick «Νέο task» (πλήκτρο n) ═════════ */
/* ═════════ ⌘ ΝΕΑ ΕΡΓΑΣΙΑ — πρώτα το θέμα, μετά η πρόθεση ═════════
   Η παλιά φόρμα ρωτούσε «σε ποιο έργο / σε ποιο department» πριν προλάβεις να
   γράψεις τι θέλεις. Λάθος σειρά: πρώτα έρχεται η σκέψη, μετά το πού μπαίνει.
   Τώρα γράφεις το θέμα και από κάτω διαλέγεις ΤΙ γίνεται με αυτό — και μόνο
   τότε, αν χρειάζεται, διαλέγεις έργο / πελάτη / συνάδελφο. */
function quickNew() {
  closeDrawer();
  const me = S.boot.me;
  const projects = S.boot.projects || [];
  const depts = (S.boot.depts || []).filter(d => d.id);
  /* Το «δικό μου» department: αυτό όπου ανήκω — αλλιώς το πρώτο διαθέσιμο. */
  const myDept = depts.find(d => (d.members || []).includes(me.id)) || depts[0] || null;
  const curProject = S.view === 'board' && S.project
    ? projects.find(p => p.id === S.project) : null;

  /* ── Δύο κόσμοι: δουλειά ΓΙΑ πελάτη ή εσωτερική διαδικασία / R&D / βελτίωση.
     Ο διακόπτης πάνω-πάνω καθορίζει τι προσφέρεται από κάτω: στο «εσωτερικό» δεν
     υπάρχει «κάλεσε πελάτη» και τα έργα είναι μόνο τα δικά μας. Θυμάται. ── */
  let scope = 'client';
  try { scope = localStorage.getItem('cnpQnScope') === 'internal' ? 'internal' : 'client'; } catch (e) {}
  const isInternalProj = p => !p.client;   // το boot δεν φέρνει kind — εσωτερικό = χωρίς πελάτη
  /* ── Στο «Εσωτερικό / R&D» η εργασία ΠΡΕΠΕΙ να καταλήξει σε εσωτερικό έργο ──
     Πριν, οι γρήγορες προθέσεις («θα το κάνω εγώ», «κράτα το», «ανάθεσε») έφτιαχναν
     εργασία χωρίς έργο: έμπαινε μόνο σε department και εμφανιζόταν ως «Χωρίς έργο».
     Προορισμός = το τελευταίο που χρησιμοποίησες → αλλιώς το μοναδικό → αλλιώς τίποτα,
     οπότε ζητάμε να διαλέξεις αντί να μαντέψουμε ανάμεσα σε εννιά. */
  const internals = projects.filter(isInternalProj);
  const lastInternal = () => { try { return +localStorage.getItem('cnpQnLastInternal') || 0; } catch (e) { return 0; } };
  const rememberInternal = id => { try { localStorage.setItem('cnpQnLastInternal', String(id)); } catch (e) {} };
  const internalTarget = () => {
    const l = internals.find(p => p.id === lastInternal());
    if (l) { return l; }
    return internals.length === 1 ? internals[0] : null;
  };
  /* Πελάτες: τους αντλούμε από τα έργα — έτσι ξέρουμε πάντα πού θα μπει η κλήση. */
  const clients = [];
  { const seen = {};
    projects.filter(p => p.client && p.clientName).forEach(p => {
      if (!seen[p.client]) { seen[p.client] = {id: p.client, name: p.clientName, projects: []}; clients.push(seen[p.client]); }
      seen[p.client].projects.push(p);
    });
    clients.sort((a, b) => a.name.localeCompare(b.name, 'el'));
  }
  const mates = (S.boot.admins || []).filter(a => a.id !== me.id
    && !/support team|\bbot\b/i.test(a.name) && String(a.name).trim() !== 'Cloud On');

  /* ── Οι προθέσεις ───────────────────────────────────────────────────────── */
  const INTENTS = [
    {k: 'project', ic: I.folder, col: '#0090dd', title: 'Εργασία σε έργο',
     hint: () => (curProject && (scope === 'internal') === isInternalProj(curProject)) ? 'προτείνεται: ' + curProject.name
       : (scope === 'internal' ? 'διάλεξε εσωτερικό έργο (R&D, βελτίωση, διαδικασία)' : 'διάλεξε έργο πελάτη'), need: 'project'},
    {k: 'call', ic: I.phone, col: '#16a26a', title: 'Κάλεσε πελάτη γι᾽ αυτό',
     hint: () => 'διάλεξε πελάτη', need: 'client'},
    {k: 'mine', ic: I.play, col: '#e0552b', title: 'Θα το κάνω εγώ, τώρα',
     hint: () => 'ανατίθεται σε σένα και ξεκινά ο χρόνος', need: null},
    {k: 'todo', ic: I.checkSquare, col: '#7b5cd6', title: 'Κράτα το για μένα',
     hint: () => 'δική σου εργασία, χωρίς χρονόμετρο', need: null},
    {k: 'assign', ic: I.users, col: '#e0a020', title: 'Ανάθεσέ το σε συνάδελφο',
     hint: () => 'διάλεξε ποιον', need: 'mate'},
    /* Εισαγωγή από GoodDay: τίτλος, ημερομηνίες και ΟΛΟ το ιστορικό μηνυμάτων (9/10/2026). */
    {k: 'goodday', ic: I.link, col: '#5b6cff', title: 'Εισαγωγή από GoodDay',
     hint: () => gdLooksLikeRef(inp.value) ? 'βρέθηκε σύνδεσμος GoodDay — φέρνει τίτλο, ημερομηνίες και όλο το ιστορικό'
       : 'επικόλλησε εδώ τον σύνδεσμο της εργασίας GoodDay, ή διάλεξέ το για να τον δώσεις μετά', need: null},
  ];
  /* Τι ΔΕΝ γίνεται και γιατί — φαίνεται γκρι με τον λόγο, δεν εξαφανίζεται σιωπηλά (QA C3/A5).
     Εργασία σε έργο ή ανάθεση σε άλλον = «Board: επεξεργασία»· δική μου = για όλους. */
  const canBoard = cnpCan('projects.board.edit');
  const blocked = it => {
    if (it.k === 'goodday') { return ''; }        // δικοί του κανόνες μέσα στον διάλογο (έργο/ανάθεση)
    if (!canBoard && (it.k === 'project' || it.k === 'assign' || it.k === 'call')) { return 'χρειάζεται «Board: επεξεργασία» — μπορείς μόνο δική σου εργασία'; }
    if (it.k === 'call' && scope !== 'client') { return 'μόνο σε «Έργο πελάτη»'; }
    if (it.k === 'call' && !clients.length) { return 'δεν υπάρχει έργο πελάτη για να δεθεί η κλήση — φτιάξε πρώτα έργο'; }
    /* Εσωτερικό χωρίς προορισμό: δεν φτιάχνουμε «Χωρίς έργο» στα κρυφά. */
    /* Όχι μόνο οι «χωρίς ερώτημα» προθέσεις: και η ανάθεση σε συνάδελφο καταλήγει
       σε εργασία χωρίς έργο αν δεν ξέρουμε προορισμό. Μόνο το «Εργασία σε έργο»
       διαλέγει μόνο του. */
    if (scope === 'internal' && it.k !== 'project' && internals.length && !internalTarget()) {
      return 'διάλεξε πρώτα «Εργασία σε έργο» — θα το θυμηθεί για την επόμενη φορά';
    }
    return '';
  };
  const intentsFor = () => {
    const l = INTENTS.filter(x => (x.k !== 'call' || scope === 'client') && (x.k !== 'goodday' || cnpCan('projects.goodday')));
    /* Επικόλλησες σύνδεσμο GoodDay στον τίτλο → η εισαγωγή πάει πρώτη, ένα ⏎ αρκεί. */
    return gdLooksLikeRef(inp && inp.value) ? l.filter(x => x.k === 'goodday').concat(l.filter(x => x.k !== 'goodday')) : l;
  };

  const ovl = document.createElement('div');
  ovl.className = 'ovl show';
  ovl.innerHTML = `<div class="qn-box" onclick="event.stopPropagation()" role="dialog" aria-label="Νέα εργασία">
    <div class="qn-top">
      <span class="qn-ic">${I.sparkle}</span>
      <input class="qn-t" id="qnT" placeholder="Τι πρέπει να γίνει;" autocomplete="off" maxlength="200">
    </div>
    <div class="qn-scope" id="qnScope">
      <button type="button" class="kp qn-kp${scope === 'client' ? ' on' : ''}" data-scope="client">
        <span class="kp-h">${I.rocket}<b>Έργο πελάτη</b></span>
        <span class="kp-d">Δουλειά ΓΙΑ πελάτη — μπαίνει στην καρτέλα του, χρεώνεται</span></button>
      <button type="button" class="kp qn-kp${scope === 'internal' ? ' on' : ''}" data-scope="internal">
        <span class="kp-h">${I.box}<b>Εσωτερικό / R&amp;D</b></span>
        <span class="kp-d">Δική μας διαδικασία, βελτίωση, επένδυση — χωρίς πελάτη</span></button>
    </div>
    <div class="qn-crumb" id="qnCrumb" hidden></div>
    <div class="qn-lbl" id="qnLbl">Τι γίνεται με αυτό;</div>
    <div class="qn-list" id="qnList"></div>
    <div class="qn-foot">
      <span><kbd>↑</kbd><kbd>↓</kbd> κινήσου</span>
      <span><kbd>⏎</kbd> διάλεξε</span>
      <span><kbd>esc</kbd> πίσω</span>
      <span class="qn-f-r" id="qnErr"></span>
    </div>
  </div>`;
  document.body.appendChild(ovl);
  ovl.onclick = () => close();
  const close = () => { ovl.remove(); document.removeEventListener('keydown', onKey, true); };

  const inp = $('#qnT', ovl), listEl = $('#qnList', ovl), lblEl = $('#qnLbl', ovl),
    crumbEl = $('#qnCrumb', ovl), errEl = $('#qnErr', ovl);
  let step = 'intent';      // intent → pick → (pickProject, αν ο πελάτης έχει πολλά έργα)
  let intent = null;
  let pickedClient = null;  // όταν έχουμε μπει στα έργα ενός πελάτη
  let sub2 = '';            // δεύτερο ψίχουλο (π.χ. το όνομα του πελάτη)
  let rows = [];            // {label, sub, ic, col, on}
  let cur = 0;
  let filter = '';

  const say = (m, bad) => { errEl.textContent = m || ''; errEl.className = 'qn-f-r' + (bad ? ' bad' : ''); };
  $$('[data-scope]', ovl).forEach(b => b.onclick = () => {
    scope = b.dataset.scope;
    try { localStorage.setItem('cnpQnScope', scope); } catch (e) {}
    $$('[data-scope]', ovl).forEach(x => x.classList.toggle('on', x.dataset.scope === scope));
    if (step === 'intent') { const keep = inp.value; showIntents(); inp.value = keep; }
    else { inp.value = subject; showIntents(); }
  });

  const paint = () => {
    listEl.innerHTML = rows.length ? rows.map((r, i) => `
      <button type="button" class="qn-row${i === cur ? ' on' : ''}${r.dis ? ' dis' : ''}" data-i="${i}" ${r.dis ? 'title="' + esc(r.sub) + '"' : ''}>
        <span class="qn-r-ic" style="--c:${r.col || '#8595ac'}">${r.ic || ''}</span>
        <span class="qn-r-t"><b>${esc(r.label)}</b>${r.sub ? `<span class="mut">${esc(r.sub)}</span>` : ''}</span>
        ${r.tag ? `<span class="qn-r-tag">${esc(r.tag)}</span>` : ''}
        <span class="qn-r-k">⏎</span>
      </button>`).join('')
      : `<div class="qn-empty">Κανένα αποτέλεσμα για «${esc(filter)}»</div>`;
    $$('.qn-row', listEl).forEach(b => {
      b.onmouseenter = () => { cur = +b.dataset.i; markCur(); };
      b.onclick = () => { cur = +b.dataset.i; run(); };
    });
    const on = listEl.querySelector('.qn-row.on');
    if (on) { on.scrollIntoView({block: 'nearest'}); }
  };
  const markCur = () => $$('.qn-row', listEl).forEach((b, i) => b.classList.toggle('on', i === cur));

  /* ── Βήμα 1: οι προθέσεις ── */
  const showIntents = () => {
    step = 'intent'; intent = null; filter = ''; cur = 0;
    crumbEl.hidden = true;
    lblEl.textContent = 'Τι γίνεται με αυτό;';
    rows = intentsFor().map(it => { const why = blocked(it);
      let sub = why || it.hint();
      /* Καμία έκπληξη: η γρήγορη πρόθεση λέει σε ΠΟΙΟ εσωτερικό έργο θα μπει. */
      if (!why && scope === 'internal' && it.k !== 'project' && it.k !== 'goodday') { const t0 = internalTarget(); if (t0) { sub = 'στο «' + t0.name + '» · ' + sub; } }
      return {label: it.title, sub, ic: it.ic, col: why ? '#8595ac' : it.col, dis: !!why, it}; });
    paint();
    inp.focus();
  };

  /* ── Βήμα 2: ο στόχος (έργο / πελάτης / συνάδελφος) ── */
  const showPick = (it, client) => {
    step = 'pick'; intent = it; filter = ''; cur = 0;
    pickedClient = client || null;
    sub2 = client ? client.name : '';
    crumbEl.hidden = false;
    crumbEl.innerHTML = `<span class="qn-cr" style="--c:${it.col}">${it.ic} ${esc(it.title)}</span>
      ${sub2 ? `<span class="qn-cr2">${esc(sub2)}</span>` : ''}
      <span class="qn-subj" title="${esc(subject)}">${esc(subject)}</span>
      <button type="button" class="qn-cr-x" id="qnBack">✕ άλλαξε</button>`;
    $('#qnBack', ovl).onclick = () => { inp.value = subject; showIntents(); };
    lblEl.textContent = pickedClient ? 'Σε ποιο έργο του πελάτη;'
      : it.need === 'project' ? 'Σε ποιο έργο;'
      : it.need === 'client' ? 'Ποιον πελάτη;' : 'Σε ποιον;';
    inp.placeholder = pickedClient ? 'Ψάξε έργο…'
      : it.need === 'project' ? 'Ψάξε έργο ή πελάτη…'
      : it.need === 'client' ? 'Ψάξε πελάτη…' : 'Ψάξε συνάδελφο…';
    inp.value = '';
    inp.focus();
    buildPick();
  };

  const norm = x => String(x || '').toLowerCase();
  const buildPick = () => {
    const q = norm(filter);
    if (intent.need === 'project') {
      /* Στο «εσωτερικό» μόνο τα δικά μας έργα· στο «έργο πελάτη» μόνο έργα πελατών. */
      let list = projects.filter(p => scope === 'internal' ? isInternalProj(p) : !isInternalProj(p));
      if (!list.length && scope === 'internal') { list = projects.filter(isInternalProj); }
      /* Το έργο που κοιτάς τώρα πάει πρώτο — τις περισσότερες φορές αυτό θέλεις. */
      if (curProject && !q && list.some(p => p.id === curProject.id)) { list = [curProject].concat(list.filter(p => p.id !== curProject.id)); }
      rows = list
        .filter(p => !q || cnpMatch((p.name || '') + ' ' + (p.clientName || ''), filter))
        .slice(0, 60)
        .map(p => ({label: p.name, sub: p.clientName || 'εσωτερικό / R&D', ic: I.folder, col: p.color || '#0090dd',
          tag: (curProject && p.id === curProject.id && !q) ? 'εδώ είσαι' : '',
          go: {project: p.id}}));
    } else if (intent.need === 'client') {
      if (pickedClient) {
        /* Με πολλά έργα δεν μαντεύουμε — ρωτάμε. Ένα «θα μπει στο 3CX» επειδή
           ήταν πρώτο αλφαβητικά είναι χειρότερο από μια ερώτηση. */
        rows = pickedClient.projects
          .filter(pr => !q || cnpMatch(pr.name, filter))
          .map(pr => ({label: pr.name, sub: pickedClient.name, ic: I.folder, col: pr.color || '#0090dd',
            go: {project: pr.id, client: pickedClient.name}}));
      } else {
        rows = clients
          .filter(c => !q || cnpMatch(c.name, filter))
          .slice(0, 60)
          .map(c => ({label: c.name, ic: I.building, col: '#16a26a',
            sub: c.projects.length === 1 ? 'έργο: ' + c.projects[0].name
              : c.projects.length + ' έργα — θα ρωτήσω σε ποιο',
            client: c,
            go: c.projects.length === 1 ? {project: c.projects[0].id, client: c.name} : null}));
      }
    } else {
      rows = mates
        .filter(a => !q || cnpMatch(a.name, filter))
        .slice(0, 60)
        .map(a => ({label: a.name, ic: I.user, col: '#e0a020', go: {assignee: a.id}}));
    }
    cur = 0;
    paint();
  };

  /* ── Δημιουργία ── */
  let creating = false;   // διπλό ⏎ = ΜΙΑ εργασία, όχι δύο
  const create = async (go, opts) => {
    if (creating) { return; }
    const title = inp0();
    if (!title) { say('Γράψε πρώτα τι πρέπει να γίνει', true); inp.focus(); return; }
    const body = {title, status: 0, internal: scope === 'internal' ? 1 : 0};
    if (go.project) { body.project = go.project; }
    if (go.assignee) { body.assignee = go.assignee; }
    if (opts && opts.mine) { body.assignee = me.id; }
    if (opts && opts.start) { body.start = 1; }
    if (go.client) { body.title = '☎ Κάλεσε ' + go.client + ' — ' + title; }
    /* Εσωτερική εργασία → πάντα σε εσωτερικό έργο, ακόμη κι όταν δεν το διάλεξες ρητά. */
    if (!body.project && scope === 'internal') {
      const t0 = internalTarget();
      if (t0) { body.project = t0.id; }
    }
    if (body.project) { const p0 = projects.find(x => x.id === +body.project); if (p0 && isInternalProj(p0)) { rememberInternal(p0.id); } }
    /* Χωρίς έργο, η εργασία πρέπει τουλάχιστον να ανήκει σε department. */
    if (!body.project) {
      if (!myDept) { say('Δεν ανήκεις σε department — διάλεξε έργο', true); return; }
      body.dept = myDept.id;
    }
    say('Δημιουργία…'); creating = true;
    const r = await api('quick_task', body).catch(e => ({err: e.message}));
    creating = false;
    if (r.err) { say(r.err, true); return; }
    close();
    toast(r.started ? '▶ Δημιουργήθηκε — ο χρόνος τρέχει' : 'Δημιουργήθηκε ✓');
    /* Ανοίγει ως ΠΡΟΧΕΙΡΟ: αν κλείσει με ✕ χωρίς αποθήκευση, ρωτά «να κρατηθεί;» — «Όχι» τη σβήνει. */
    /* «Κράτα το για μένα» = ρητά χωρίς χρονόμετρο. Όλα τα άλλα: ο χρόνος που τη γράφεις μετράει. */
    openTask(r.id, 0, {fresh: true, setup: !r.started && !(opts && opts.noTimer)});
  };
  /* Ο τίτλος κρατιέται χωριστά: στο βήμα 2 το ίδιο πεδίο γίνεται αναζήτηση. */
  let subject = '';
  const inp0 = () => (step === 'intent' ? inp.value.trim() : subject);

  const run = () => {
    const r = rows[cur];
    if (!r) { return; }
    if (step === 'intent') {
      if (r.dis) { say(r.sub, true); return; }
      if (r.it.k === 'goodday') { const v0 = inp.value.trim(); close(); gdImport(gdLooksLikeRef(v0) ? v0 : ''); return; }
      if (!inp.value.trim()) { say('Γράψε πρώτα τι πρέπει να γίνει', true); inp.focus(); return; }
      subject = inp.value.trim();
      const it = r.it;
      if (!it.need) {
        create({}, {mine: true, start: it.k === 'mine', noTimer: it.k === 'todo'});
        return;
      }
      /* «Εργασία σε έργο» ενώ είσαι μέσα σε έργο: δεν έχει νόημα δεύτερη ερώτηση
         αν δεν τη θέλεις — πατάς ⏎ δύο φορές και τελείωσε. */
      showPick(it);
      return;
    }
    /* Πελάτης με πολλά έργα → ένα ακόμη σκαλί, δεν μαντεύουμε. */
    if (!r.go && r.client) { showPick(intent, r.client); return; }
    create(r.go, {});
  };

  const onKey = e => {
    if (!document.body.contains(ovl)) { document.removeEventListener('keydown', onKey, true); return; }
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (step === 'pick' && pickedClient) { showPick(intent); }
      else if (step === 'pick') { inp.value = subject; showIntents(); }
      else { close(); }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!rows.length) { return; }
      cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length;
      markCur();
      const on = listEl.querySelector('.qn-row.on'); if (on) { on.scrollIntoView({block: 'nearest'}); }
      return;
    }
    /* stopPropagation: το Enter ανήκει στη «Νέα εργασία» — αλλιώς, όταν η επιλογή κλείνει
       αμέσως το παράθυρο (Εισαγωγή από GoodDay), το ίδιο πλήκτρο άνοιγε και τη γραμμή
       που είχε επιλεγμένη η οθόνη από πίσω. */
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); run(); }
  };
  document.addEventListener('keydown', onKey, true);

  inp.oninput = () => {
    say('');
    if (step === 'pick') { filter = inp.value.trim(); buildPick(); }
    else if (gdLooksLikeRef(inp.value) !== gdWas) { gdWas = !gdWas; const keep = inp.value; showIntents(); inp.value = keep; }
    else { rows = rows.map(r => Object.assign(r, {sub: r.dis ? r.sub : r.it.hint()})); paint(); }
  };
  let gdWas = false;
  showIntents();
}
window.CNP.quickNew = quickNew;

/* ═════════ ⇣ ΕΙΣΑΓΩΓΗ ΑΠΟ GOODDAY (9/10/2026) ═════════
   Από τη «Νέα εργασία»: δίνεις σύνδεσμο/ID → ο server διαβάζει το GoodDay
   (το token δεν φτάνει ποτέ εδώ) → βλέπεις τι θα έρθει → διαλέγεις έργο,
   κατάσταση, ανάδοχο → «Δημιουργία». Τίποτα δεν γράφεται πριν πατήσεις το
   κουμπί· αποτυχία ανάκτησης = καμία εργασία. Τα μηνύματα έρχονται ως
   ιστορικό μόνο-ανάγνωσης, με τον αρχικό συγγραφέα και την αρχική ώρα. */
const GD_REF = /^(https?:\/\/)?(www\.)?goodday\.work\/t\/[A-Za-z0-9_-]+\/?$/i;
function gdLooksLikeRef(v) { return GD_REF.test(String(v || '').trim()); }

function gdImport(ref) {
  if (!cnpCan('projects.goodday')) { toast('Χρειάζεται το δικαίωμα «Εισαγωγή από GoodDay»', true); return; }
  closeDrawer();
  const me = S.boot.me;
  const projects = S.boot.projects || [];
  const depts = (S.boot.depts || []).filter(d => d.id);
  const myDept = depts.find(d => (d.members || []).includes(me.id)) || depts[0] || null;
  const admins = (S.boot.admins || []).filter(a => !/support team|\bbot\b/i.test(a.name) && String(a.name).trim() !== 'Cloud On');
  const canBoard = cnpCan('projects.board.edit');
  let pv = null;        // απάντηση προεπισκόπησης
  let busy = false;

  const ovl = document.createElement('div');
  ovl.className = 'ovl show';
  ovl.style.zIndex = window.CNP.cnpTopZ() + 10;
  ovl.innerHTML = `<div class="pal-box gd-box" role="dialog" aria-label="Εισαγωγή από GoodDay" onclick="event.stopPropagation()">
    <div class="gd-h"><b>⇣ Εισαγωγή από GoodDay</b>
      <span class="mut">νέα εργασία με όλο το ιστορικό μηνυμάτων</span></div>
    <div class="gd-ref">
      <input class="inp" id="gdRef" placeholder="Σύνδεσμος εργασίας GoodDay (https://www.goodday.work/t/…) ή ID" autocomplete="off" spellcheck="false">
      <button type="button" class="btn btn-p" id="gdGo">Ανάκτηση</button>
    </div>
    <div class="gd-msg" id="gdMsg" aria-live="polite"></div>
    <div class="gd-body" id="gdBody"></div>
    <div class="gd-foot" id="gdFoot" hidden>
      <span class="mut" id="gdFootNote"></span><span style="flex:1"></span>
      <button type="button" class="btn btn-o" id="gdCancel">Άκυρο</button>
      <button type="button" class="btn btn-p" id="gdCreate">Δημιουργία εργασίας</button>
    </div></div>`;
  document.body.appendChild(ovl);
  const $o = s => ovl.querySelector(s);
  const refEl = $o('#gdRef'), msgEl = $o('#gdMsg'), bodyEl = $o('#gdBody'), footEl = $o('#gdFoot');
  const close = () => { ovl.remove(); document.removeEventListener('keydown', onKey, true); };
  const onKey = e => {
    if (!document.body.contains(ovl)) { document.removeEventListener('keydown', onKey, true); return; }
    /* Esc και ✕: τα χειρίζεται ο κοινός μηχανισμός των popup (ρωτά αν άλλαξες κάτι). */
    if (e.key === 'Enter' && document.activeElement === refEl) { e.preventDefault(); fetchPv(); }
  };
  document.addEventListener('keydown', onKey, true);
  $o('#gdCancel').onclick = close;
  const say = (html, kind) => { msgEl.className = 'gd-msg' + (kind ? ' gd-' + kind : ''); msgEl.innerHTML = html || ''; };

  const STATE = {matched: ['pill-ok', 'αντιστοιχίστηκε'], unknown: ['pill-warn', 'χωρίς συνάδελφο'],
    ambiguous: ['pill-bad', 'διφορούμενο email'], no_email: ['pill-warn', 'χωρίς email'], lookup_failed: ['pill-bad', 'δεν διαβάστηκε']};
  const FLAG = {fallback_plain: 'απλό κείμενο (το rich text δεν μετατράπηκε)', link_dropped: 'αφαιρέθηκε μη ασφαλής σύνδεσμος',
    empty: 'κενή καταχώρηση', bad_date: 'μη αναγνώσιμη ώρα', rtf_no_root: 'άγνωστη μορφή rich text', no_id: 'χωρίς id στο GoodDay',
    draft_atomic: 'ενσωματωμένο αντικείμενο → σύνδεσμος', table_cell_unreadable: 'κελί πίνακα δεν διαβάστηκε'};
  const flagTxt = f => FLAG[f] || (f.indexOf('unknown_node:') === 0 ? 'άγνωστο στοιχείο «' + f.slice(13) + '» — κρατήθηκε το κείμενο' : f);
  const person = p => !p ? '<span class="mut">—</span>'
    : (p.admin ? `<b>${esc(p.adminName || p.name)}</b>` : `<b>${esc(p.name)}</b> <span class="pill pill-warn" title="${esc(p.email || '')}">GoodDay · χωρίς αντιστοίχιση</span>`);
  const msgLine = m => {
    const who = m.from ? (m.from.admin ? esc(m.from.adminName || m.from.name) : esc(m.from.name) + ' <span class="pill pill-warn">GoodDay</span>') : '<span class="mut">άγνωστος</span>';
    const when = m.at ? esc(dFull(m.at) + ' ' + m.at.slice(11, 16)) : '<span class="mut">χωρίς ώρα</span>';
    const flags = (m.flags || []).filter(f => f !== 'empty').map(f => `<span class="pill pill-mut">${esc(flagTxt(f))}</span>`).join(' ');
    const att = m.attachments ? `<div class="mut gd-att">📎 ${m.attachments.map(a => esc(a.name || 'αρχείο') + (a.downloadUrl ? '' : ' <span class="pill pill-warn">χωρίς link στο GoodDay</span>')).join(', ')} — κατεβαίνουν μαζί</div>` : '';
    if (m.kind !== 'text') {
      const what = m.kind === 'status' ? 'άλλαξε κατάσταση στο GoodDay' : (m.kind === 'time' ? 'κατέγραψε χρόνο στο GoodDay' : 'κενή καταχώρηση GoodDay');
      return `<div class="gd-m gd-m-ev"><span>${who} · ${what}</span><span class="mut">${when}</span>${flags ? '<div>' + flags + '</div>' : ''}</div>`;
    }
    return `<div class="gd-m"><div class="gd-m-h">${who}${m.to ? ` <span class="mut">προς ${m.to.admin ? esc(m.to.adminName || m.to.name) : esc(m.to.name)}</span>` : ''}<span style="flex:1"></span><span class="mut">${when}</span></div>
      <div class="gd-m-b">${window.CNP.cnpBalanced ? window.CNP.cnpBalanced(m.html || '') : esc(m.html || '')}</div>${flags ? '<div class="gd-m-f">' + flags + '</div>' : ''}${att}</div>`;
  };

  const projOpts = sel => {
    const cl = projects.filter(p => p.client), inn = projects.filter(p => !p.client);
    const o = p => `<option value="${p.id}"${p.id === sel ? ' selected' : ''}>${esc(p.name)}${p.clientName ? ' — ' + esc(p.clientName) : ''}</option>`;
    return `<option value="">— διάλεξε έργο —</option>
      ${cl.length ? `<optgroup label="Έργα πελατών">${cl.map(o).join('')}</optgroup>` : ''}
      ${inn.length ? `<optgroup label="Εσωτερικά / R&amp;D">${inn.map(o).join('')}</optgroup>` : ''}
      ${myDept ? `<option value="dept">Χωρίς έργο — στο department «${esc(myDept.name)}»</option>` : ''}`;
  };

  const render = () => {
    const d = pv, f = d.fields;
    const ex = d.existing;
    const al = !ex && d.already;      // ανοιγμένη ήδη με άλλο τρόπο (χειροκίνητη μεταφορά / ticket)
    const textMsgs = d.messages.filter(m => m.kind === 'text');
    const nEv = d.messages.length - textMsgs.length;
    const nAtt = d.messages.reduce((n, m) => n + (m.attachments ? m.attachments.length : 0), 0);
    /* Χαρτογράφηση (20/10/2026, απόφαση χρήστη): Assigned to → Ανάθεση · Action required → Μπάλα.
       Χωρίς Assigned to, ανάθεση = ο Action required. Μπάλα ίδια με την ανάθεση = «ο ανάδοχος». */
    const arId = d.actionRequired && d.actionRequired.admin ? d.actionRequired.admin : 0;
    const asId = d.assignee && d.assignee.admin ? d.assignee.admin : 0;
    /* ο Action required γίνεται ανάθεση ΜΟΝΟ όταν το GoodDay δεν έχει καθόλου Assigned to —
       όχι όταν έχει αλλά δεν βρέθηκε ο συνάδελφος (τότε το διαλέγεις εσύ). */
    const ass = asId || (d.assignee ? 0 : arId);
    const ballId = arId && arId !== ass ? arId : 0;
    const gdWho = u => u ? esc(u.name) + (u.admin ? (u.state === 'matched_name' ? ' <span class="pill pill-mut" title="Ταυτίστηκε με το όνομα — το email εδώ διαφέρει">με όνομα</span>' : '') : ' <span class="pill pill-warn" title="Δεν βρέθηκε συνάδελφος — διάλεξε">χωρίς αντιστοίχιση</span>') : '—';
    /* Ζητούμενο = το ΠΡΩΤΟ μήνυμα του GoodDay (αυτό που βλέπεις πάνω-πάνω ανοίγοντας την εργασία). */
    const topMsg = d.descr !== null ? 'description' : (d.topMsg || 'none');
    const curP = S.view === 'board' && S.project ? +S.project : 0;
    bodyEl.innerHTML = `
      ${ex ? `<div class="gd-ex">Αυτή η εργασία GoodDay έχει ήδη εισαχθεί ως <b>#${ex.task}</b> «${esc(ex.title)}». Δεν φτιάχνουμε δεύτερη.
        <button type="button" class="btn btn-sm btn-p" id="gdOpenEx">Άνοιξέ την</button></div>` : ''}
      ${al ? `<div class="gd-ex"><b>Δεν την ξαναπερνάμε.</b> ${esc(al.why)}
        ${al.task ? '<button type="button" class="btn btn-sm btn-p" id="gdOpenAl">Άνοιξε την #' + al.task + '</button>' : ''}
        ${al.ticket ? '<button type="button" class="btn btn-sm btn-o" id="gdOpenTk">Άνοιξε το ticket #' + esc(al.tid || al.ticket) + '</button>' : ''}</div>` : ''}
      <div class="gd-grid">
        <div class="gd-form">
          <label class="gd-l">Τίτλος<input class="inp" id="gdT" maxlength="200" value="${esc(f.title)}"></label>
          <label class="gd-l">Έργο<select class="inp" id="gdP" data-combo>${projOpts(curP)}</select></label>
          <label class="gd-l">Κατάσταση εδώ <span class="mut">(στο GoodDay: ${esc(d.sourceStatus.name || '—')})</span>
            <select class="inp" id="gdS" data-combo><option value="">— διάλεξε κατάσταση —</option>
            ${(S.boot.statuses || []).map(s => `<option value="${s.id}">${esc(s.title)}</option>`).join('')}</select></label>
          <label class="gd-l">Ανάθεση <span class="mut">(στο GoodDay Assigned to: ${gdWho(d.assignee)})</span>
            <select class="inp" id="gdA" data-combo><option value="">— κανείς —</option>
            ${admins.map(a => `<option value="${a.id}"${a.id === ass ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>
          <label class="gd-l">Η μπάλα σε <span class="mut">(στο GoodDay Action required: ${gdWho(d.actionRequired)})</span>
            <select class="inp" id="gdB" data-combo><option value="">— ο ανάδοχος —</option>
            ${admins.map(a => `<option value="${a.id}"${a.id === ballId ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>
          <label class="gd-l">Προτεραιότητα <span class="mut">(από το GoodDay${f.prio !== null && f.prio !== undefined ? '' : ': —'})</span>
            <select class="inp" id="gdPr" data-combo data-ic="prio">${window.CNP.cnpPrioOpts(f.prio !== null && f.prio !== undefined ? f.prio : 0)}</select></label>
          <div class="gd-row3">
            <label class="gd-l">Προθεσμία${f.due && f.due < today() ? ' <span class="pill pill-warn" title="Η προθεσμία του GoodDay έχει ήδη περάσει — η εργασία θα φανεί αμέσως εκπρόθεσμη. Άλλαξέ την ή άδειασέ την.">πέρασε</span>' : ''}<input class="inp" type="date" id="gdDue" value="${esc(f.due || '')}"></label>
            <label class="gd-l">Έναρξη<input class="inp" type="date" id="gdStart" value="${esc(f.start || '')}"></label>
            <label class="gd-l">Εκτίμηση (λεπτά)<input class="inp" id="gdEst" inputmode="numeric" value="${f.estimate !== null ? f.estimate : ''}"></label>
          </div>
          <label class="gd-l">Ζητούμενο <span class="mut">— προεπιλογή: το πρώτο μήνυμα του GoodDay (η περιγραφή της εργασίας)· μπορείς να διαλέξεις άλλο</span>
            <select class="inp" id="gdD" data-combo>
              ${d.descr !== null ? `<option value="description"${topMsg === 'description' ? ' selected' : ''}>Η περιγραφή του GoodDay</option>` : ''}
              <option value="none"${topMsg === 'none' ? ' selected' : ''}>Κενό — τα μηνύματα μένουν στο ιστορικό</option>
              ${textMsgs.map(m => `<option value="${esc(m.ext)}"${m.ext === topMsg ? ' selected' : ''}>${m.ext === d.topMsg ? '★ ' : ''}Μήνυμα: ${esc(m.from ? (m.from.adminName || m.from.name) : '?')} · ${esc(m.at ? dShort(m.at.slice(0, 10)) : '')} — ${esc(String(m.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60))}</option>`).join('')}
            </select></label>
          <div class="gd-src">
            <div><span class="mut">Πηγή</span> <a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${esc(d.url)}</a></div>
            <div><span class="mut">Δημιουργήθηκε</span> ${d.created ? esc(dFull(d.created)) : '—'} από ${person(d.creator)}</div>
            <div><span class="mut">Ώρες GoodDay</span> ${esc(d.srcTz)} → εμφανίζονται σε ώρα Ελλάδας</div>
            ${d.unmapped.reportedTime ? `<div><span class="mut">Καταγεγραμμένος χρόνος στο GoodDay</span> ${esc(window.CNP.fmtMin ? window.CNP.fmtMin(+d.unmapped.reportedTime) : d.unmapped.reportedTime + '′')} <span class="mut">(κρατιέται ως πληροφορία — δεν γίνεται χρόνος εδώ)</span></div>` : ''}
            ${d.unmapped.customFieldsData && Object.keys(d.unmapped.customFieldsData).length ? `<div><span class="mut">Προσαρμοσμένα πεδία GoodDay</span> ${Object.keys(d.unmapped.customFieldsData).length} — κρατιούνται ως έχουν, δεν αντιστοιχίζονται</div>` : ''}
          </div>
        </div>
        <div class="gd-side">
          <div class="gd-sec">Άνθρωποι <span class="mut">(με email)</span></div>
          ${d.users.map(u => { const s = STATE[u.state] || ['pill-mut', u.state];
            return `<div class="gd-u"><span><b>${esc(u.name || u.ext)}</b><br><span class="mut">${esc(u.email || 'χωρίς email')}</span></span>
              <span class="pill ${s[0]}">${u.admin ? '→ ' + esc(adminName(u.admin)) : s[1]}</span></div>`; }).join('') || '<div class="mut">—</div>'}
          ${d.warnings.length ? `<div class="gd-sec">Προειδοποιήσεις <b>${d.warnings.length}</b></div>
            <ul class="gd-w">${d.warnings.map(w => `<li>${esc(w.message || (w.code === 'rtf' ? 'μήνυμα ' + w.message_id + ': ' + flagTxt(w.detail) : w.code))}</li>`).join('')}</ul>`
            : '<div class="gd-sec">Προειδοποιήσεις</div><div class="mut" style="font-size:12px">Καμία.</div>'}
        </div>
      </div>
      ${(d.todos || []).length ? `<div class="gd-sec">To-do λίστες <b>${d.todos.length}</b> <span class="mut">— έρχονται ως to-do λίστες της εργασίας, με ό,τι είναι ήδη τσεκαρισμένο</span></div>
        <ul class="gl-adds">${d.todos.map(l => `<li><b>${esc(l.title)}</b> — ${l.items.length} σημεία${l.items.filter(i => i.done).length ? ` <span class="mut">(${l.items.filter(i => i.done).length} έγιναν)</span>` : ''}</li>`).join('')}</ul>` : ''}
      ${(d.subtasks || []).length ? `<div class="gd-sec gd-sec-row"><span>Υποεργασίες <b>${d.subtasks.length}</b></span>
          <label class="gd-chk"><input type="checkbox" id="gdSubs" checked> μαζί με τις υποεργασίες (καθεμία με το δικό της ιστορικό &amp; αρχεία)</label></div>
        <div class="gd-subs">${d.subtasks.map(t => `<div class="gd-sub${t.skip ? ' gd-skip' : ''}">
          <span class="gd-sub-t">${esc(t.title)}${t.via ? ` <span class="mut">↳ από «${esc(t.via)}»</span>` : ''}</span>
          <span class="mut">${t.msgs} μην.</span>
          <span>${t.assignee ? (t.assignee.admin ? esc(t.assignee.adminName) : esc(t.assignee.name) + ' <span class="pill pill-warn">GoodDay</span>') : '<span class="mut">—</span>'}</span>
          <span class="mut">${esc(t.srcStatus || '')} →</span>
          ${t.skip ? `<span class="pill pill-mut" title="${esc(t.skip)}">παραλείπεται — υπάρχει ήδη</span>` : `<span class="pill ${t.closed ? 'pill-ok' : 'pill-mut'}">${esc(t.status)}</span>`}
        </div>`).join('')}</div>` : ''}
      ${nAtt ? `<div class="gd-sec">Αρχεία <b>${nAtt}</b> <span class="mut">— κατεβαίνουν στη δική μας αποθήκευση, δεμένα στο μήνυμά τους</span></div>` : ''}
      <div class="gd-sec">Ιστορικό μηνυμάτων <b>${textMsgs.length}</b> <span class="mut">+ ${nEv} συμβάντα (αλλαγές κατάστασης / χρόνου) · με χρονολογική σειρά</span></div>
      <div class="gd-hist">${d.messages.map(msgLine).join('') || '<div class="mut">Κανένα μήνυμα.</div>'}</div>`;
    footEl.hidden = false;
    $o('#gdFootNote').textContent = (ex || al) ? '' : 'Τίποτα δεν δημιουργείται πριν πατήσεις «Δημιουργία».';
    $o('#gdCreate').disabled = !!(ex || al);
    const oe = $o('#gdOpenEx'); if (oe) { oe.onclick = () => { close(); openTask(ex.task); }; }
    const oa = $o('#gdOpenAl'); if (oa) { oa.onclick = () => { close(); openTask(al.task); }; }
    const ot = $o('#gdOpenTk'); if (ot) { ot.onclick = () => { close(); if (window.CNP.openTicketQuick) { window.CNP.openTicketQuick(al.ticket); } }; }
    if (!canBoard) {
      $o('#gdP').value = myDept ? 'dept' : '';
      $o('#gdP').disabled = true;
      $o('#gdA').value = String(me.id); $o('#gdA').disabled = true;
      $o('#gdB').value = ''; $o('#gdB').disabled = true;
      $o('#gdFootNote').textContent = 'Χωρίς «Board: επεξεργασία» η εργασία μπαίνει ως δική σου, χωρίς έργο.';
    }
    setTimeout(() => ($o('#gdP').disabled ? $o('#gdS') : $o('#gdP')).focus(), 30);
  };

  const fetchPv = async () => {
    const ref = refEl.value.trim();
    if (!ref) { say('Επικόλλησε τον σύνδεσμο της εργασίας από το GoodDay.', 'bad'); refEl.focus(); return; }
    if (busy) { return; }
    busy = true; pv = null; footEl.hidden = true; bodyEl.innerHTML = '';
    say('<span class="gd-spin"></span> Ανάκτηση από το GoodDay… (εργασία, υποεργασίες, μηνύματα, χρήστες)', 'load');
    $o('#gdGo').disabled = true;
    try {
      pv = await api('gd_import_preview', {ref});
      say(`Ανακτήθηκε <b>${esc(pv.ext)}</b> στις ${esc(dFull(new Date().toISOString().slice(0, 19).replace('T', ' ')))} — έλεγξε και πάτα «Δημιουργία».`, 'ok');
      render();
    } catch (e) {
      const dd = (e && e.data) || {};
      say(esc(e.message) + (dd.retry ? ' <button type="button" class="btn btn-sm btn-o" id="gdRetry">Δοκίμασε ξανά</button>' : ''), 'bad');
      const rb = $o('#gdRetry'); if (rb) { rb.onclick = fetchPv; }
      if (dd.code === 'ref') { refEl.focus(); refEl.select(); }
    } finally {
      busy = false; $o('#gdGo').disabled = false;
    }
  };
  $o('#gdGo').onclick = fetchPv;

  $o('#gdCreate').onclick = async () => {
    if (!pv || busy) { return; }
    const pSel = $o('#gdP').value;
    const body = {stage: pv.stage, title: $o('#gdT').value.trim(), status: +$o('#gdS').value || 0,
      assignee: +$o('#gdA').value || 0, ball: +$o('#gdB').value || 0, due: $o('#gdDue').value, start: $o('#gdStart').value,
      estimate: $o('#gdEst').value.trim(), descr_from: $o('#gdD').value, prio: $o('#gdPr') ? $o('#gdPr').value : '',
      with_subs: $o('#gdSubs') ? ($o('#gdSubs').checked ? 1 : 0) : 1};
    if (pSel === 'dept') { body.dept = myDept ? myDept.id : 0; } else { body.project = +pSel || 0; }
    const mark = (id, m) => { const el = $o(id); if (el) { el.classList.add('gd-err'); el.focus(); } say(esc(m), 'bad'); };
    $$('.gd-err', ovl).forEach(x => x.classList.remove('gd-err'));
    if (!body.title) { mark('#gdT', 'Ο τίτλος είναι υποχρεωτικός'); return; }
    if (!body.project && !body.dept) { mark('#gdP', 'Διάλεξε έργο'); return; }
    if (!body.status) { mark('#gdS', 'Διάλεξε κατάσταση για τη νέα εργασία'); return; }
    if (body.estimate && !/^\d+$/.test(body.estimate)) { mark('#gdEst', 'Η εκτίμηση είναι σε λεπτά (ακέραιος)'); return; }
    if (body.project) { const p0 = projects.find(x => x.id === body.project); if (p0 && !p0.client) { body.internal = 1; } }
    busy = true; $o('#gdCreate').disabled = true;
    say('<span class="gd-spin"></span> Δημιουργία εργασίας, υποεργασιών, ιστορικού και κατέβασμα αρχείων… (μπορεί να πάρει λίγο)', 'load');
    try {
      const r = await api('gd_import_create', body);
      close();
      const fm = (r.files && r.files.missing) || [];
      toast('Εισήχθη από GoodDay ✓' + (r.subs && r.subs.made ? ' · ' + r.subs.made + ' υποεργασίες' : '')
        + (r.files && r.files.saved ? ' · ' + r.files.saved + ' αρχεία' : '') + (fm.length ? ' · ' + fm.length + ' αρχεία ΔΕΝ ήρθαν (δες την καρτέλα)' : '')
        + (r.transfer && r.transfer !== 'ok' ? ' · ΔΕΝ σημειώθηκε TRANSFERRED στο GoodDay: ' + r.transfer : ''), fm.length > 0 || (r.transfer && r.transfer !== 'ok'));
      openTask(r.id);
    } catch (e) {
      const dd = (e && e.data) || {};
      busy = false; $o('#gdCreate').disabled = false;
      if (dd.code === 'already') {
        say(esc(e.message) + (dd.task ? ` <button type="button" class="btn btn-sm btn-p" id="gdOpen3">Άνοιξε την #${dd.task}</button>` : ''), 'bad');
        $o('#gdCreate').disabled = true;
        const o3 = $o('#gdOpen3'); if (o3) { o3.onclick = () => { close(); openTask(dd.task); }; }
        return;
      }
      if (dd.code === 'exists' && dd.task) {
        say(esc(e.message) + ` <button type="button" class="btn btn-sm btn-p" id="gdOpen2">Άνοιξέ την</button>`, 'bad');
        $o('#gdCreate').disabled = true;
        $o('#gdOpen2').onclick = () => { close(); openTask(dd.task); };
        return;
      }
      if (dd.code === 'stage') { say(esc(e.message), 'bad'); footEl.hidden = true; refEl.focus(); return; }
      const map = {title: '#gdT', project: '#gdP', status: '#gdS', assignee: '#gdA', ball: '#gdB', due: '#gdDue', start: '#gdStart', estimate: '#gdEst', descr_from: '#gdD'};
      if (dd.field && map[dd.field]) { mark(map[dd.field], e.message); return; }
      say(esc(e.message) + (dd.retry ? ' — πάτα ξανά «Δημιουργία».' : ''), 'bad');
    }
  };

  if (ref) { refEl.value = ref; fetchPv(); } else { setTimeout(() => refEl.focus(), 30); }
}
window.CNP.gdImport = gdImport;

/* ═════════ 🔗 Σύνδεση ΥΠΑΡΧΟΥΣΑΣ εργασίας με GoodDay (16/10/2026) ═════════
   Για εργασίες που ανοίχτηκαν εδώ με το χέρι: φέρνει ιστορικό, αρχεία, υποεργασίες, και —
   ΜΟΝΟ όσα τσεκάρεις— τίτλο, ζητούμενο (αντικατάσταση ή προσθήκη), ανάθεση, μπάλα,
   ημερομηνίες, εκτίμηση. Προτσεκαρισμένα είναι μόνο όσα εδώ είναι κενά. */
function gdLink(taskId, opt) {
  if (!cnpCan('projects.goodday')) { toast('Χρειάζεται το δικαίωμα «Εισαγωγή από GoodDay»', true); return; }
  const o0 = opt || {};
  const admins = (S.boot.admins || []).filter(a => !a.disabled && !/support team|\bbot\b/i.test(a.name) && String(a.name).trim() !== 'Cloud On');
  let pv = null, busy = false;
  const ovl = document.createElement('div');
  ovl.className = 'ovl show';
  ovl.style.zIndex = window.CNP.cnpTopZ() + 10;
  ovl.innerHTML = `<div class="pal-box gd-box" role="dialog" aria-label="Σύνδεση με GoodDay" onclick="event.stopPropagation()">
    <div class="gd-h"><b>🔗 Σύνδεση της #${taskId} με εργασία GoodDay</b>
      <span class="mut">η εργασία μένει ίδια — προστίθενται ιστορικό, αρχεία, υποεργασίες και όσα πεδία διαλέξεις</span></div>
    <div class="gd-ref"><input class="inp" id="glRef" placeholder="Σύνδεσμος εργασίας GoodDay (https://www.goodday.work/t/…) ή ID" autocomplete="off" spellcheck="false">
      <button type="button" class="btn btn-p" id="glGo">Ανάκτηση</button></div>
    <div class="gd-msg" id="glMsg" aria-live="polite"></div>
    <div class="gd-body" id="glBody"></div>
    <div class="gd-foot" id="glFoot" hidden><span class="mut" id="glNote">Τίποτα δεν αλλάζει πριν πατήσεις «Σύνδεση».</span><span style="flex:1"></span>
      <button type="button" class="btn btn-o" id="glCancel">Άκυρο</button>
      <button type="button" class="btn btn-p" id="glApply">🔗 Σύνδεση &amp; εφαρμογή</button></div></div>`;
  document.body.appendChild(ovl);
  const $o = s => ovl.querySelector(s);
  const close = () => ovl.remove();
  $o('#glCancel').onclick = close;
  const say = (html, kind) => { const m = $o('#glMsg'); m.className = 'gd-msg' + (kind ? ' gd-' + kind : ''); m.innerHTML = html || ''; };
  const nm = id => id ? esc(adminName(id)) : '<span class="mut">—</span>';
  const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const aOpts = sel => '<option value="">— κανείς —</option>' + admins.map(a => `<option value="${a.id}"${a.id === sel ? ' selected' : ''}>${esc(a.name)}</option>`).join('');

  const render = () => {
    const d = pv, f = d.fields, c = d.current;
    const textMsgs = d.messages.filter(m => m.kind === 'text');
    const ar = d.actionRequired && d.actionRequired.admin ? d.actionRequired.admin : 0;
    const asg = d.assignee && d.assignee.admin ? d.assignee.admin : 0;
    /* ίδιος κανόνας με την εισαγωγή: Assigned to → Ανάθεση, Action required → Μπάλα (20/10/2026) */
    const gAss = asg || (d.assignee ? 0 : ar), gBall = ar && ar !== gAss ? ar : 0;
    const gdWho = u => u ? esc(u.name) + (u.admin ? (u.state === 'matched_name' ? ' · με όνομα' : '') : ' · <b style="color:var(--warn,#b45309)">δεν βρέθηκε — διάλεξε</b>') : '—';
    const gPr = f.prio !== null && f.prio !== undefined ? f.prio : null;
    const top = d.descr !== null ? 'description' : (d.topMsg || '');
    const descrEmpty = !strip(c.descr);
    const row = (k, label, cur, inp, on, note) => `<tr><td><input type="checkbox" data-gla="${k}"${on ? ' checked' : ''}></td>
      <td><b>${label}</b>${note ? `<div class="mut" style="font-size:11px">${note}</div>` : ''}</td><td class="gl-cur">${cur}</td><td>${inp}</td></tr>`;
    const nAtt = d.messages.reduce((n, m) => n + (m.attachments ? m.attachments.length : 0), 0);
    $o('#glBody').innerHTML = `
      ${d.here ? `<div class="gd-ex" style="${d.here.same ? 'border-color:var(--ok);background:#16a26a10' : ''}">${d.here.same ? '✓ ' : '⚠ '}${esc(d.here.why)}${d.here.same ? ' — είναι αυτή εδώ, σωστή σύνδεση.' : (!d.here.task ? '<div class="mut" style="margin-top:4px">Αν τη μετέφερες με το χέρι σε <b>αυτή</b> την εργασία, προχώρα — η σύνδεση τις δένει και φέρνει το ιστορικό εδώ.</div>' : '')}</div>` : ''}
      <div class="gl-src"><span class="mut">GoodDay</span> <a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${esc(d.url)}</a>
        · εκεί: <b>${esc(d.sourceStatus.name || '—')}</b> · θα γίνει «TRANSFERRED to CloudOn Projects»</div>
      <table class="gl-tbl"><thead><tr><th></th><th>Πεδίο</th><th>Τώρα εδώ</th><th>Από GoodDay (μπορείς να το αλλάξεις)</th></tr></thead><tbody>
        ${row('title', 'Τίτλος', esc(c.title), `<input class="inp" id="glT" maxlength="200" value="${esc(f.title)}">`, false)}
        <tr><td></td><td><b>Ζητούμενο</b>${o0.canBrief ? '' : '<div class="mut" style="font-size:11px">το αλλάζει μόνο ο δημιουργός / Full</div>'}</td>
          <td class="gl-cur">${descrEmpty ? '<span class="mut">κενό</span>' : esc(strip(c.descr).slice(0, 90)) + (strip(c.descr).length > 90 ? '…' : '')}</td>
          <td><select class="inp" id="glDm"${o0.canBrief ? '' : ' disabled'}>
              <option value="keep"${descrEmpty ? '' : ' selected'}>Κράτα το δικό μας</option>
              <option value="replace"${descrEmpty ? ' selected' : ''}>Αντικατάσταση με…</option>
              <option value="append"${descrEmpty ? ' disabled' : ''}>Προσθήκη κάτω από το δικό μας…</option></select>
            <select class="inp" id="glDf" data-combo style="margin-top:5px"${o0.canBrief ? '' : ' disabled'}>
              ${d.descr !== null ? `<option value="description"${top === 'description' ? ' selected' : ''}>Η περιγραφή του GoodDay</option>` : ''}
              ${textMsgs.map(m => `<option value="${esc(m.ext)}"${m.ext === top ? ' selected' : ''}>${m.ext === d.topMsg ? '★ ' : ''}${esc(m.from ? (m.from.adminName || m.from.name) : '?')} · ${esc(m.at ? dShort(m.at.slice(0, 10)) : '')} — ${esc(strip(m.html).slice(0, 60))}</option>`).join('')}</select></td></tr>
        ${row('assignee', 'Ανάθεση', nm(c.assignee), `<select class="inp" id="glA" data-combo>${aOpts(gAss)}</select>`, !!gAss && gAss !== c.assignee, 'GoodDay Assigned to: ' + gdWho(d.assignee))}
        ${row('ball', 'Η μπάλα σε', c.ball ? nm(c.ball) : '<span class="mut">ο ανάδοχος</span>', `<select class="inp" id="glB" data-combo>${aOpts(gBall).replace('— κανείς —', '— ο ανάδοχος —')}</select>`, !!gBall && gBall !== c.ball, 'GoodDay Action required: ' + gdWho(d.actionRequired))}
        ${row('prio', 'Προτεραιότητα', window.CNP.cnpPrioIcon(c.prio || 0, {show: 'both'}), `<select class="inp" id="glPr" data-combo data-ic="prio">${window.CNP.cnpPrioOpts(gPr !== null ? gPr : (c.prio || 0))}</select>`, gPr !== null && gPr !== (c.prio || 0), gPr !== null ? 'GoodDay: ' + esc(window.CNP.cnpPrioName(gPr)) : 'GoodDay: —')}
        ${row('start', 'Έναρξη', c.start ? esc(dFull(c.start)) : '<span class="mut">—</span>', `<input class="inp" type="date" id="glS" value="${esc(f.start || '')}">`, !c.start && !!f.start)}
        ${row('due', 'Λήξη', c.due ? esc(dFull(c.due)) : '<span class="mut">—</span>', `<input class="inp" type="date" id="glD" value="${esc(f.due || '')}">`, !c.due && !!f.due)}
        ${row('estimate', 'Εκτίμηση (λεπτά)', c.estimate !== null ? esc(String(c.estimate)) : '<span class="mut">—</span>', `<input class="inp" id="glE" inputmode="numeric" value="${f.estimate !== null ? f.estimate : ''}">`, c.estimate === null && f.estimate !== null)}
      </tbody></table>
      <div class="gd-sec">Έρχονται πάντα</div>
      <ul class="gl-adds"><li><b>${textMsgs.length}</b> μηνύματα ιστορικού (+ ${d.messages.length - textMsgs.length} συμβάντα) με αρχικό συντάκτη &amp; ώρα — μόνο ανάγνωση</li>
        ${nAtt ? `<li><b>${nAtt}</b> αρχεία, δεμένα στο μήνυμά τους</li>` : ''}
        ${(d.todos || []).length ? `<li><b>${d.todos.length}</b> to-do λίστες (${d.todos.reduce((a, l) => a + l.items.length, 0)} σημεία): ${d.todos.map(l => esc(l.title)).join(', ')}</li>` : ''}
        <li>το ID του GoodDay μένει στην εργασία → μετά υπάρχει «↻ Ξανά από GoodDay»</li></ul>
      ${(d.subtasks || []).length ? `<label class="gd-chk"><input type="checkbox" id="glSubs" checked> και οι <b>${d.subtasks.length}</b> υποεργασίες του GoodDay ως υποεργασίες εδώ
        <span class="mut">(${d.subtasks.filter(x => x.skip).length ? d.subtasks.filter(x => x.skip).length + ' υπάρχουν ήδη — παραλείπονται' : 'καθεμία με ιστορικό & αρχεία'})</span></label>` : ''}
      ${d.warnings.length ? `<div class="gd-sec">Προειδοποιήσεις <b>${d.warnings.length}</b></div><ul class="gd-w">${d.warnings.map(w => `<li>${esc(w.message || w.code)}</li>`).join('')}</ul>` : ''}`;
    const sync = () => {
      const m = $o('#glDm').value; const df = $o('#glDf');
      if (df) { df.disabled = !o0.canBrief || m === 'keep'; }
      $$('[data-gla]', ovl).forEach(cb => { const tr = cb.closest('tr'); tr.classList.toggle('gl-off', !cb.checked); });
    };
    $o('#glDm').onchange = sync;
    $$('[data-gla]', ovl).forEach(cb => cb.onchange = sync);
    /* αλλαγή τιμής = θέλεις να εφαρμοστεί */
    [['glT', 'title'], ['glA', 'assignee'], ['glB', 'ball'], ['glPr', 'prio'], ['glS', 'start'], ['glD', 'due'], ['glE', 'estimate']].forEach(([i, k]) => {
      const el = $o('#' + i); if (el) { el.addEventListener('change', () => { const cb = ovl.querySelector(`[data-gla="${k}"]`); if (cb) { cb.checked = true; sync(); } }); }
    });
    sync();
    $o('#glFoot').hidden = false;
  };
  const fetchPv = async () => {
    const ref = $o('#glRef').value.trim();
    if (!ref) { say('Επικόλλησε τον σύνδεσμο της εργασίας από το GoodDay.', 'bad'); return; }
    if (busy) { return; }
    busy = true; $o('#glGo').disabled = true; $o('#glBody').innerHTML = ''; $o('#glFoot').hidden = true;
    say('<span class="gd-spin"></span> Ανάκτηση από το GoodDay…', 'load');
    try {
      pv = await api('gd_link_preview', {task: taskId, ref});
      say(`Ανακτήθηκε <b>${esc(pv.ext)}</b> — διάλεξε τι εφαρμόζεται και πάτα «Σύνδεση».`, 'ok');
      render();
    } catch (e) {
      const dd = (e && e.data) || {};
      say(esc(e.message) + (dd.task ? ` <button type="button" class="btn btn-sm btn-p" id="glOpen">Άνοιξε την #${dd.task}</button>` : '') + (dd.retry ? ' <button type="button" class="btn btn-sm btn-o" id="glRetry">Δοκίμασε ξανά</button>' : ''), 'bad');
      const ob = $o('#glOpen'); if (ob) { ob.onclick = () => { close(); openTask(dd.task); }; }
      const rb = $o('#glRetry'); if (rb) { rb.onclick = fetchPv; }
    } finally { busy = false; $o('#glGo').disabled = false; }
  };
  $o('#glGo').onclick = fetchPv;
  $o('#glRef').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); fetchPv(); } });
  $o('#glApply').onclick = async () => {
    if (!pv || busy) { return; }
    const apply = {}; $$('[data-gla]', ovl).forEach(cb => { apply[cb.dataset.gla] = cb.checked ? 1 : 0; });
    const body = {task: taskId, stage: pv.stage, apply,
      title: $o('#glT').value.trim(), assignee: +$o('#glA').value || 0, ball: +$o('#glB').value || 0,
      start: $o('#glS').value, due: $o('#glD').value, estimate: $o('#glE').value.trim(),
      descr_mode: o0.canBrief ? $o('#glDm').value : 'keep', descr_from: $o('#glDf') ? $o('#glDf').value : '', prio: $o('#glPr') ? $o('#glPr').value : '',
      with_subs: $o('#glSubs') && $o('#glSubs').checked ? 1 : 0};
    if (apply.estimate && body.estimate && !/^\d+$/.test(body.estimate)) { say('Η εκτίμηση είναι σε λεπτά (ακέραιος)', 'bad'); return; }
    busy = true; $o('#glApply').disabled = true;
    say('<span class="gd-spin"></span> Σύνδεση: ιστορικό, υποεργασίες, αρχεία…', 'load');
    try {
      const r = await api('gd_link_apply', body);
      close();
      const fm = (r.files && r.files.missing) || [];
      toast('Συνδέθηκε με GoodDay ✓' + (r.updated && r.updated.length ? ' · ' + r.updated.join(', ') : '')
        + (r.subs && r.subs.made ? ' · ' + r.subs.made + ' υποεργασίες' : '') + (r.files && r.files.saved ? ' · ' + r.files.saved + ' αρχεία' : '')
        + (fm.length ? ' · ' + fm.length + ' αρχεία δεν ήρθαν' : '') + (r.transfer !== 'ok' ? ' · TRANSFERRED απέτυχε: ' + r.transfer : ''), fm.length > 0 || r.transfer !== 'ok');
      openTask(taskId);
    } catch (e) {
      busy = false; $o('#glApply').disabled = false;
      const dd = (e && e.data) || {};
      say(esc(e.message), 'bad');
      if (dd.code === 'stage') { $o('#glFoot').hidden = true; }
    }
  };
  setTimeout(() => $o('#glRef').focus(), 30);
}
window.CNP.gdLink = gdLink;
window.CNP.gdLooksLikeRef = gdLooksLikeRef;

/* ═════════ ☎ Καταγραφή κλήσης (πλήκτρο τ / t με shift) ═════════
   Χτύπησε το τηλέφωνο, το έκλεισες. Σε δεκαπέντε δευτερόλεπτα μένει γραπτό
   ποιος πήρε, τι ζήτησε, και **τι γίνεται με αυτό** — γιατί μια κλήση χωρίς
   συνέχεια είναι σημείωση που θα χαθεί. Ο χρόνος της κλήσης, αν είναι
   χρεώσιμος, περνάει από την ίδια μηχανή κάλυψης με κάθε άλλη εργασία. */
function quickCall(pre) {
  if (!cnpCan('clients.calls')) { toast('Δεν έχεις δικαίωμα καταγραφής κλήσης', true); return; }
  closeDrawer();
  const canTask = cnpCan('projects.board');
  const canTk = cnpCan('support.tickets');
  const who = {type: null, id: 0, name: '', phone: ''};
  let picked = 0;               // η πραγματική κλήση του PBX, αν διαλέχθηκε
  const depts = (S.boot.depts || []).filter(d => d.id);
  const ovl = document.createElement('div');
  ovl.className = 'ovl show';
  ovl.innerHTML = `<div class="pal-box qc-box" onclick="event.stopPropagation()">
    <div class="qc-h">
      <b>${I.phone} Καταγραφή κλήσης</b>
      <div class="td-seg qc-dir">
        <button data-dir="in" class="on">Εισερχόμενη</button>
        <button data-dir="out">Εξερχόμενη</button>
      </div>
    </div>
    <div class="qc-b">
      <div id="qcReal" hidden></div>
      <label class="lbl">Ποιος πήρε</label>
      <input class="inp" id="qcWho" placeholder="Όνομα, επωνυμία ή αριθμός τηλεφώνου…" autocomplete="off">
      <div id="qcPick"></div>
      <div id="qcSel" class="qc-sel" hidden></div>

      <label class="lbl" style="margin-top:12px">Τι ζήτησε <span class="mut" style="font-weight:400">— μία γραμμή</span></label>
      <input class="inp" id="qcSum" placeholder="π.χ. Δεν στέλνει email από το τιμολόγιο" autocomplete="off">

      <label class="lbl" style="margin-top:12px">Λεπτομέρειες <span class="mut" style="font-weight:400">— προαιρετικά</span></label>
      <textarea class="inp" id="qcDet" rows="2" placeholder="Ό,τι ειπώθηκε και αξίζει να θυμάσαι"></textarea>

      <div class="qc-row">
        <div><label class="lbl">Διάρκεια</label>
          <div style="display:flex;gap:5px;align-items:center">
            <input class="inp" id="qcMin" type="number" min="0" max="600" value="0" style="width:74px">
            <span class="mut" style="font-size:12px">λεπτά</span>
            ${[5, 10, 15, 30].map(m => `<button class="btn btn-o btn-sm qc-m" data-m="${m}">${m}΄</button>`).join('')}
          </div></div>
        <label class="qc-bill mut"><input type="checkbox" id="qcBill"> χρεώσιμος χρόνος</label>
      </div>

      <label class="lbl" style="margin-top:12px">Και μετά;</label>
      <div class="qc-then">
        <button class="qc-t on" data-then="none">${I.eye} Μόνο καταγραφή</button>
        ${canTask ? `<button class="qc-t" data-then="task">${I.checkSquare} Εργασία</button>` : ''}
        ${canTk ? `<button class="qc-t" data-then="ticket">${I.ticket} Ticket</button>` : ''}
      </div>
      <div id="qcExtra"></div>

      <label class="lbl" style="margin-top:12px">Υπενθύμιση <span class="mut" style="font-weight:400">— προαιρετικά</span></label>
      <input class="inp" id="qcFup" type="date" style="width:170px">
    </div>
    <div class="qc-f">
      <span class="mut" id="qcHint" style="font-size:11.5px;flex:1"></span>
      <button class="btn btn-o" id="qcX">Άκυρο</button>
      <button class="btn btn-p" id="qcOk">Καταχώρηση</button>
    </div></div>`;
  document.body.appendChild(ovl);
  const $q = s => ovl.querySelector(s);
  const close = () => { ovl.remove(); document.removeEventListener('keydown', onEsc, true); };
  const onEsc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onEsc, true);
  ovl.onclick = close;
  $q('#qcX').onclick = close;

  /* ── ποιος καλεί ── */
  const showSel = () => {
    const s = $q('#qcSel');
    if (!who.type && !who.name) { s.hidden = true; return; }
    s.hidden = false;
    s.innerHTML = `<span class="pill ${who.type ? 'pill-ok' : 'pill-warn'}">${
      who.type === 'lead' ? I.target : (who.type ? I.user : I.alert)} ${esc(who.name)}${
      /* Όταν δεν ξέρουμε όνομα, το «όνομα» ΕΙΝΑΙ ο αριθμός — μην τον γράψεις
         δύο φορές στην ίδια πινακίδα. */
      who.phone && who.phone !== who.name ? ` <span class="mut">${esc(who.phone)}</span>` : ''}${
      who.type ? '' : ' — άγνωστος'}</span>
      <button class="qc-clr" title="Καθάρισμα">✕</button>`;
    s.querySelector('.qc-clr').onclick = () => {
      who.type = null; who.id = 0; who.name = ''; who.phone = '';
      $q('#qcWho').value = ''; showSel(); thenTabs();
    };
  };
  let tmr = null;
  $q('#qcWho').oninput = () => {
    clearTimeout(tmr);
    const v = $q('#qcWho').value.trim();
    who.type = null; who.id = 0;
    /* Άγνωστος καλών: κρατάμε ό,τι έγραψες — αριθμό ή όνομα. */
    if (/^[\d\s+().-]{6,}$/.test(v)) { who.name = v; who.phone = v; } else { who.name = v; who.phone = ''; }
    showSel(); thenTabs();
    if (v.length < 3) { $q('#qcPick').innerHTML = ''; return; }
    tmr = setTimeout(async () => {
      const r = await api('call_who&q=' + encodeURIComponent(v)).catch(() => null);
      const list = (r && r.results) || [];
      $q('#qcPick').innerHTML = list.length ? `<div class="qc-list">${list.map(x =>
        `<div class="qc-opt" data-t="${x.type}" data-i="${x.id}" data-n="${esc(x.name)}" data-p="${esc(x.phone || '')}">
          ${x.type === 'lead' ? I.target : I.user}<b>${esc(x.name)}</b>
          ${x.phone ? `<span class="mut">${esc(x.phone)}</span>` : ''}
          <span class="pill pill-mut">${esc(x.why)}</span></div>`).join('')}</div>` : '';
      $$('.qc-opt', ovl).forEach(el => el.onclick = () => {
        who.type = el.dataset.t; who.id = +el.dataset.i;
        who.name = el.dataset.n; who.phone = el.dataset.p;
        $q('#qcWho').value = who.name;
        $q('#qcPick').innerHTML = '';
        showSel(); thenTabs();
        $q('#qcSum').focus();
      });
    }, 240);
  };

  /* ── διάρκεια ── */
  $$('.qc-m', ovl).forEach(b => b.onclick = () => {
    $q('#qcMin').value = +$q('#qcMin').value === +b.dataset.m ? 0 : +b.dataset.m;
    hint();
  });
  $q('#qcMin').oninput = hint;
  $q('#qcBill').onchange = hint;

  /* ── τι γίνεται μετά ── */
  let then = 'none';
  const thenTabs = () => {
    $$('.qc-t', ovl).forEach(b => b.classList.toggle('on', b.dataset.then === then));
    const ex = $q('#qcExtra');
    if (then === 'task') {
      ex.innerHTML = `<div class="qc-row" style="margin-top:9px">
        <div><label class="lbl">Έργο</label>
          <select class="inp" id="qcPj"><option value="">— χωρίς έργο —</option>
            ${(S.boot.projects || []).map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
        <div><label class="lbl">Ανάθεση</label>
          <select class="inp" id="qcAs">${(S.boot.admins || []).map(a =>
            `<option value="${a.id}" ${a.id === S.boot.me.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
      </div>`;
    } else if (then === 'ticket') {
      ex.innerHTML = who.type === 'client'
        ? `<div style="margin-top:9px"><label class="lbl">Department</label>
             <select class="inp" id="qcDept" style="max-width:260px">${depts.map(d =>
               `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select></div>`
        : `<div class="qc-warn">${I.alert} Για ticket χρειάζεται υπαρκτός πελάτης — διάλεξέ τον παραπάνω.</div>`;
    } else {
      ex.innerHTML = '';
    }
    hint();
  };
  $$('.qc-t', ovl).forEach(b => b.onclick = () => { then = b.dataset.then; thenTabs(); });
  $$('[data-dir]', ovl).forEach(b => b.onclick = () => {
    $$('[data-dir]', ovl).forEach(x => x.classList.toggle('on', x === b));
  });

  function hint() {
    const m = +$q('#qcMin').value || 0;
    const bill = $q('#qcBill').checked;
    let t = '';
    if (m && bill && then !== 'task') {
      t = `<span style="color:var(--warn)">${I.alert} Ο χρεώσιμος χρόνος χρειάζεται εργασία για να καταγραφεί.</span>`;
    } else if (m && bill) {
      t = `${m}΄ χρεώσιμα — θα αφαιρεθούν από την προαγορά ή θα μείνουν ακάλυπτα.`;
    } else if (m) {
      t = `${m}΄ χωρίς χρέωση.`;
    }
    $q('#qcHint').innerHTML = t;
  }

  /* ── καταχώρηση ── */
  const save = async () => {
    const sum = $q('#qcSum').value.trim();
    if (!sum) { toast('Γράψε τι ζήτησε', true); $q('#qcSum').focus(); return; }
    if (then === 'ticket' && who.type !== 'client') { toast('Για ticket διάλεξε υπαρκτό πελάτη', true); return; }
    const body = {
      summary: sum, detail: $q('#qcDet').value.trim(),
      direction: $q('[data-dir].on', ovl).dataset.dir,
      minutes: +$q('#qcMin').value || 0, billable: $q('#qcBill').checked,
      caller: who.type ? '' : who.name, phone: who.phone,
      client: who.type === 'client' ? who.id : 0,
      lead: who.type === 'lead' ? who.id : 0,
      then, followup: $q('#qcFup').value || '',
      pbxCall: picked,
    };
    if (then === 'task') {
      body.project = +($q('#qcPj') || {}).value || 0;
      body.assignee = +($q('#qcAs') || {}).value || 0;
    }
    if (then === 'ticket') { body.dept = +($q('#qcDept') || {}).value || 0; }
    const btn = $q('#qcOk'); btn.disabled = true; btn.textContent = '…';
    const r = await api('call_log', body).catch(e => ({ok: false, error: e && e.message}));
    btn.disabled = false; btn.textContent = 'Καταχώρηση';
    if (!r.ok) { toast(r.error || 'Δεν καταχωρήθηκε', true); return; }
    close();
    if (r.task) {
      toast('Καταγράφηκε — άνοιξε εργασία' + (r.timed ? ' με τον χρόνο' : ''));
      openTask(r.task);
    } else if (r.ticket) {
      toast('Καταγράφηκε — άνοιξε ticket');
      go('#/inbox/' + r.ticket);
    } else {
      toast('Η κλήση καταγράφηκε' + (r.billNeedsTask ? ' — ο χρεώσιμος χρόνος δεν μπήκε, χρειαζόταν εργασία' : ''));
    }
  };
  $q('#qcOk').onclick = save;
  $q('#qcSum').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); save(); } };

  if (pre && pre.client) {
    who.type = 'client'; who.id = pre.client; who.name = pre.name || ''; who.phone = pre.phone || '';
    $q('#qcWho').value = who.name; showSel();
    $q('#qcSum').focus();
  } else {
    $q('#qcWho').focus();
  }
  thenTabs();

  /* ── ΟΙ ΠΡΑΓΜΑΤΙΚΕΣ ΣΟΥ ΚΛΗΣΕΙΣ ──
     Το τηλεφωνικό κέντρο ξέρει ήδη ποιον πήρες, πότε και πόση ώρα. Δεν έχει
     νόημα να τα ξαναγράφεις — ούτε να χρειάζεται να μπεις στη λίστα κλήσεων για
     να καταγράψεις. Διάλεξε την κλήση και γράψε μόνο τι έγινε. */
  if (!pre || !pre.client) {
    api('my_calls_open&days=3').then(r => {
      const list = (r && r.items) || [];
      if (!list.length) { return; }
      const box = $q('#qcReal');
      const hm = s => s >= 60 ? Math.round(s / 60) + '΄' : s + '΄΄';
      box.hidden = false;
      box.innerHTML = `<div class="qc-real">
        <div class="qc-real-h">Οι κλήσεις σου — διάλεξε και γράψε μόνο τι έγινε</div>
        ${list.map(c => `<button type="button" class="qc-real-i" data-rc="${c.id}">
          <span class="qc-real-d ${c.dir}">${c.dir === 'out' ? '↗' : '↙'}</span>
          <span class="qc-real-t">${esc((c.at || '').slice(5, 16).replace('-', '/'))}</span>
          <span class="qc-real-w">${c.clientName ? `<b>${esc(c.clientName)}</b>`
            : c.anon ? '<i class="mut">απόκρυψη αριθμού</i>' : esc(c.other || '—')}</span>
          <span class="qc-real-m">${c.answered ? hm(c.talk) : '<span class="cl-miss">αναπάντητη</span>'}</span>
        </button>`).join('')}</div>`;
      $$('.qc-real-i', box).forEach(el => el.onclick = () => {
        const c = list.find(x => x.id === +el.dataset.rc);
        if (!c) { return; }
        picked = c.id;
        $$('.qc-real-i', box).forEach(o => o.classList.toggle('on', o === el));
        /* Κατεύθυνση, συνομιλητής και λεπτά έρχονται από το κέντρο. */
        $$('[data-dir]', ovl).forEach(b => b.classList.toggle('on', b.dataset.dir === c.dir));
        if (c.client) { who.type = 'client'; who.id = c.client; who.name = c.clientName; who.phone = c.other || ''; }
        else { who.type = null; who.id = 0; who.name = c.anon ? 'απόκρυψη αριθμού' : (c.other || ''); who.phone = c.other || ''; }
        $q('#qcWho').value = who.name;
        showSel();
        $q('#qcMin').value = c.answered ? Math.max(1, Math.round(c.talk / 60)) : 0;
        $q('#qcSum').focus();
      });
    }).catch(() => {});
  }
}
window.CNP.quickCall = quickCall;


/* ═════════ Λίστα v2 — grouping + saved views ═════════ */
/* Τα πρόσθετα φίλτρα της λίστας tasks. Το «μόνο ανοιχτά» ξεκινά ανοιχτό: είναι
   η προεπιλογή της οθόνης, οπότε πρέπει να ΦΑΙΝΕΤΑΙ ότι ισχύει. */
/* (5/10/2026) Τα φίλτρα της Λίστας tasks ζουν πλέον στο LV_FIELDS / LV_OPS — βλ. R.list. */

/* Μετατροπή επικολλημένου HTML σε ελαφριά σήμανση chat:
   **έντονα** · _πλάγια_ · ~~διαγραμμένα~~ · `κώδικας` · ```μπλοκ``` · • λίστες · 1. αριθμημένες
   · επικεφαλίδες ως έντονη γραμμή · σύνδεσμοι «κείμενο (url)» · πίνακες ως «α | β | γ». */
function chatHtmlToMd(html) {
  let doc;
  try { doc = new DOMParser().parseFromString(html, 'text/html'); } catch (e) { return ''; }
  const BLOCK = /^(P|DIV|H[1-6]|LI|TR|BLOCKQUOTE|UL|OL|TABLE|SECTION|ARTICLE|HEADER|FOOTER|PRE)$/;
  const styleOf = el => (el.getAttribute && el.getAttribute('style') || '').toLowerCase();
  const isBold = el => {
    const st = styleOf(el);
    if (/font-weight\s*:\s*(normal|400|300|lighter)/.test(st)) { return false; }   // Google Docs: <b style="font-weight:normal">
    return /^(B|STRONG)$/.test(el.tagName) || /font-weight\s*:\s*(bold|[6-9]00)/.test(st);
  };
  const isItal = el => /^(I|EM)$/.test(el.tagName) || /font-style\s*:\s*italic/.test(styleOf(el));
  const isStrike = el => /^(S|DEL|STRIKE)$/.test(el.tagName) || /line-through/.test(styleOf(el));
  const wrap = (t, m) => { const x = t.trim(); if (!x) { return t; } const pre = t.match(/^\s*/)[0], post = t.match(/\s*$/)[0]; return pre + m + x + m + post; };
  const walk = (n, ctx) => {
    if (n.nodeType === 3) { return ctx.pre ? n.nodeValue : n.nodeValue.replace(/\s+/g, ' '); }
    if (n.nodeType !== 1) { return ''; }
    const tg = n.tagName;
    if (/^(SCRIPT|STYLE|HEAD|META|TITLE|IMG|SVG)$/.test(tg)) { return ''; }
    if (tg === 'BR') { return '\n'; }
    if (tg === 'PRE') { return '\n```\n' + n.textContent.replace(/\n$/, '') + '\n```\n'; }
    if (tg === 'CODE') { return '`' + n.textContent + '`'; }
    if (tg === 'UL' || tg === 'OL') {
      let i = 0; const lvl = (ctx.lvl || 0);
      return '\n' + [...n.children].filter(c => c.tagName === 'LI').map(li => {
        i++;
        const body = [...li.childNodes].map(c => walk(c, Object.assign({}, ctx, {lvl: lvl + 1}))).join('').replace(/^\s+|\s+$/g, '');
        return '  '.repeat(lvl) + (tg === 'OL' ? i + '. ' : '• ') + body;
      }).join('\n') + '\n';
    }
    if (tg === 'TABLE') {
      return '\n' + [...n.querySelectorAll('tr')].map(tr => [...tr.children]
        .map(td => [...td.childNodes].map(c => walk(c, ctx)).join('').replace(/\s+/g, ' ').trim()).join(' | ')).join('\n') + '\n';
    }
    let inner = [...n.childNodes].map(c => walk(c, ctx)).join('');
    if (tg === 'A' && n.getAttribute('href') && /^(https?:|mailto:)/i.test(n.getAttribute('href'))) {
      const href = n.getAttribute('href'), txt = inner.trim();
      inner = !txt || txt === href || href.replace(/^mailto:/i, '') === txt ? href : txt + ' (' + href + ')';
    }
    if (/^H[1-6]$/.test(tg)) { return '\n' + wrap(inner.replace(/\*\*/g, ''), '**') + '\n'; }
    if (isBold(n)) { inner = wrap(inner, '**'); }
    if (isItal(n)) { inner = wrap(inner, '_'); }
    if (isStrike(n)) { inner = wrap(inner, '~~'); }
    return BLOCK.test(tg) ? '\n' + inner.replace(/^[ \t]+|[ \t]+$/g, '') + '\n' : inner;
  };
  let out = walk(doc.body, {});
  out = out.replace(/\*\*\s*\*\*/g, '').replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n').replace(/^\n+|\s+$/g, '');
  return out;
}

/* ═════════ 🗂 Κάρτες διαχείρισης — η ουρά αποφάσεων (22/9/2026) ═════════
   Δεν είναι dashboard. Κάθε κάρτα είναι ΜΙΑ ερώτηση με κουμπιά που εκτελούν επί τόπου:
   νέα ημερομηνία, ανάθεση, «ρώτα τον Χ» (γίνεται αίτημα), κλείσιμο, αναβολή, «δεν ισχύει».
   Καμία κάρτα δεν φεύγει σιωπηλά — ή απαντιέται ή αναβάλλεται ρητά. */
R.cards = async function () {
  setTop('Κάρτες διαχείρισης', 'Τι θέλει απόφαση σήμερα — και τι γίνεται με ένα κλικ');
  const c = $('#content');
  const f = R.cards._f = R.cards._f || {state: 'open', scope: 'mine'};
  c.innerHTML = '<div class="skel" style="height:90px;margin-bottom:14px"></div><div class="skel" style="height:320px"></div>';
  const d = await api('cards&state=' + f.state + '&scope=' + f.scope).catch(e => ({err: e.message}));
  if (!d || d.err) { c.innerHTML = `<div class="card"><div class="card-b mut">${esc((d && d.err) || 'Δεν φορτώθηκε.')}</div></div>`; return; }

  const SEV = [['#74839a', 'πληροφορία'], ['#eba63c', 'προσοχή'], ['#e2515f', 'κρίσιμο']];
  const KIND = {
    unassigned: ['Αζήτητη', I.alert], overdue: ['Εκπρόθεσμη', I.clock], project_late: ['Παράδοση έργου', I.folder],
    idle: ['Ακίνητη', I.clock], age: ['Ξεχασμένη', I.clock], flow: ['Ροή ουράς', I.chart || I.list],
    no_estimate: ['Χωρίς εκτίμηση', I.list], no_deadline: ['Χωρίς παράδοση', I.cal],
  };
  const ACT = {
    schedule: ['Νέα ημερομηνία', 'date'], schedule_project: ['Νέα παράδοση', 'date'],
    assign: ['Ανάθεσε σε…', 'who'], ask: ['Ρώτα', 'ask'], close: ['Έκλεισε ήδη', 'plain'],
    open_list: ['Δες τη λίστα', 'go:list'], open_projects: ['Δες τα έργα', 'go:projects'],
  };
  const ago = at => { if (!at) { return ''; } const h = Math.floor((Date.now() - new Date(String(at).replace(' ', 'T')).getTime()) / 3600000);
    return h < 1 ? 'μόλις τώρα' : h < 24 ? 'πριν ' + h + 'ω' : 'πριν ' + Math.floor(h / 24) + ' ημ.'; };

  const card = k => {
    const [col] = SEV[k.sev] || SEV[0];
    const kd = KIND[k.kind] || [k.kind, I.alert];
    const mine = !k.owner;
    return `<div class="dc dc-s${k.sev}${k.state === 'snoozed' ? ' dc-snz' : ''}${['done', 'dismissed'].includes(k.state) ? ' dc-off' : ''}" data-dc="${k.id}">
      <div class="dc-h">
        <span class="dc-kind" style="--c:${col}">${kd[1]} ${esc(kd[0])}</span>
        ${mine ? '<span class="pill pill-warn" title="Δεν έχει ιδιοκτήτη — όποιος το πιάσει">αζήτητη</span>'
          : `<span class="pill pill-mut">${esc(k.ownerName)}</span>`}
        ${k.escalated ? '<span class="pill pill-bad" title="Δεν απαντήθηκε στην ώρα της — το είδαν οι Manager">κλιμακώθηκε</span>' : ''}
        ${k.state === 'snoozed' ? `<span class="pill pill-info">${k.helpId ? 'περιμένει απάντηση' : 'αναβλήθηκε'}</span>` : ''}
        <span style="flex:1"></span>
        <span class="mut" style="font-size:11px">${esc(ago(k.at))}</span></div>
      <div class="dc-t">${esc(k.title)}</div>
      <div class="dc-b">${esc(k.body)}</div>
      ${k.note ? `<div class="dc-note">${esc(k.note)}${k.resolvedBy ? ' · ' + esc(k.resolvedBy) : ''}</div>` : ''}
      ${['done', 'dismissed'].includes(k.state) ? '' : `<div class="dc-a">
        ${(k.acts || []).filter(a => a !== 'dismiss').map(a => {
          const def = ACT[a]; if (!def) { return ''; }
          return `<button class="btn btn-sm ${a === 'ask' ? 'btn-p' : 'btn-o'}" data-dcact="${a}" data-dcid="${k.id}">${esc(def[0])}</button>`;
        }).join('')}
        ${k.refType === 'task' && k.refId ? `<button class="btn btn-sm btn-o" data-dcopen="${k.refId}">Άνοιξέ την</button>` : ''}
        ${k.refType === 'project' && k.refId ? `<button class="btn btn-sm btn-o" data-dcproj="${k.refId}">Board</button>` : ''}
        <span style="flex:1"></span>
        <button class="btn btn-sm btn-o" data-dcact="snooze" data-dcid="${k.id}" title="Ξανά αύριο το πρωί">Όχι τώρα</button>
        <button class="btn btn-sm btn-o dc-x" data-dcact="dismiss" data-dcid="${k.id}" title="Δεν ισχύει — θα ζητηθεί λόγος">Δεν ισχύει</button>
        <button class="btn btn-sm btn-ok" data-dcact="done" data-dcid="${k.id}">Τακτοποιήθηκε</button></div>`}
    </div>`;
  };

  const crit = d.cards.filter(x => x.sev >= 2).length;
  c.innerHTML = `
  <div class="fbar">
    <span class="fseg" id="dcState">
      <button class="fchip${f.state === 'open' ? ' on' : ''}" data-s="open">Ανοιχτές</button>
      <button class="fchip${f.state === 'done' ? ' on' : ''}" data-s="done">Τακτοποιημένες</button>
      <button class="fchip${f.state === 'all' ? ' on' : ''}" data-s="all">Όλες</button></span>
    ${d.isEsc ? `<span class="fseg" id="dcScope">
      <button class="fchip${f.scope === 'mine' ? ' on' : ''}" data-sc="mine">Δικές μου</button>
      <button class="fchip${f.scope === 'all' ? ' on' : ''}" data-sc="all">Όλης της ομάδας</button></span>` : ''}
    <span class="fbar-sp"></span>
    ${S.boot.me.full ? `<button class="fchip" id="dcBuild" title="Ξαναϋπολογισμός τώρα (γίνεται αυτόματα κάθε πρωί)">${I.repeat} Ανανέωση ουράς</button>` : ''}
  </div>
  <div class="dc-hero">
    <div><div class="dc-hero-n" style="color:${crit ? 'var(--bad)' : 'var(--ok)'}">${d.cards.length}</div>
      <div class="dc-hero-l">${f.state === 'open' ? 'θέλουν απόφαση' : 'κάρτες'}</div></div>
    <div><div class="dc-hero-n">${crit}</div><div class="dc-hero-l">κρίσιμες</div></div>
    <div><div class="dc-hero-n">${d.counts.pool}</div><div class="dc-hero-l">αζήτητες</div></div>
    <div><div class="dc-hero-n" style="color:var(--ok)">${d.counts.todayDone}</div><div class="dc-hero-l">τακτοποιήθηκαν<br>σήμερα</div></div>
    <span style="flex:1"></span>
    <div class="dc-hero-x mut">${d.isPm ? 'Οι κάρτες σου και η κοινή δεξαμενή. Ό,τι δεν απαντηθεί ως το τέλος της ημέρας ανεβαίνει στους Manager.'
      : 'Εποπτεία: βλέπεις τι δόθηκε στην ομάδα project management και τι απαντήθηκε.'}</div>
  </div>
  ${(d.perf || []).length && f.scope === 'all' ? `<div class="card" style="margin-bottom:12px"><div class="card-h">${I.chart || I.list} Πώς απαντά η διοίκηση <span class="mut" style="font-weight:600;font-size:11.5px">— τελευταίες 14 ημέρες</span></div>
    <div class="card-b" style="padding:4px 10px"><table class="tbl dc-perf"><thead><tr>
      <th>Ποιος</th><th>Πήρε</th><th>Απάντησε</th><th>Απέρριψε</th><th>Εκκρεμούν</th><th>Κλιμακώθηκαν</th><th>Μέσος χρόνος</th></tr></thead><tbody>
      ${d.perf.map(x => `<tr><td><b>${esc(x.name)}</b></td><td>${x.got}</td>
        <td style="color:var(--ok);font-weight:700">${x.done}</td>
        <td>${x.dismissed || '—'}</td>
        <td${x.open ? ' style="color:var(--warn);font-weight:700"' : ''}>${x.open || '—'}</td>
        <td${x.escalated ? ' style="color:var(--bad);font-weight:700"' : ''}>${x.escalated || '—'}</td>
        <td>${x.avgH === null ? '—' : (x.avgH < 1 ? Math.round(x.avgH * 60) + '΄' : x.avgH + 'ω')}</td></tr>`).join('')}
    </tbody></table></div></div>` : ''}
  <div id="dcList">${d.cards.length ? d.cards.map(card).join('')
    : `<div class="card"><div class="empty" style="padding:44px 16px"><div class="big">✅</div>
        <b style="color:var(--ink);font-size:15px">${f.state === 'open' ? 'Καμία εκκρεμής απόφαση' : 'Τίποτα εδώ'}</b>
        <div class="mut" style="font-size:12.5px;margin-top:6px">${f.state === 'open' ? 'Καθαρή ουρά. Η επόμενη παρτίδα βγαίνει αύριο το πρωί.' : ''}</div></div></div>`}</div>`;

  $$('#dcState [data-s]').forEach(b => b.onclick = () => { f.state = b.dataset.s; R.cards(); });
  $$('#dcScope [data-sc]').forEach(b => b.onclick = () => { f.scope = b.dataset.sc; R.cards(); });
  $$('#dcList [data-dcopen]').forEach(b => b.onclick = () => openTask(+b.dataset.dcopen));
  $$('#dcList [data-dcproj]').forEach(b => b.onclick = () => go('board', +b.dataset.dcproj));
  { const bb = $('#dcBuild'); if (bb) { bb.onclick = async () => { bb.disabled = true;
      const r = await api('cards_build').catch(e => ({err: e.message}));
      if (r && r.err) { toast(r.err, true); bb.disabled = false; return; }
      toast('Η ουρά ανανεώθηκε — ' + (r.created || 0) + ' νέες'); R.cards(); }; } }

  const run = async (id, act, extra) => {
    const r = await api('card_act', Object.assign({id, act}, extra || {})).catch(e => ({err: e.message}));
    if (r && r.err) { toast(r.err, true); return false; }
    toast(r.state === 'snoozed' ? 'Θα ξαναεμφανιστεί' : '✔ Τακτοποιήθηκε');
    R.cards();
    return true;
  };
  $$('#dcList [data-dcact]').forEach(b => b.onclick = async () => {
    const id = +b.dataset.dcid, act = b.dataset.dcact;
    const k = d.cards.find(x => x.id === id) || {};
    if (act === 'open_list') { go('list'); return; }
    if (act === 'open_projects') { go('projects'); return; }
    if (act === 'snooze' || act === 'done') { run(id, act); return; }
    if (act === 'dismiss') {
      const why = await window.CNP.cnpDialog({title: 'Γιατί δεν ισχύει;', body: 'Ο λόγος καταγράφεται. Αν ο ίδιος κανόνας απορριφθεί τρεις φορές, σταματά να σου εμφανίζεται.',
        input: '', rows: 2, max: 255, ok: 'Απόρριψη', cancel: 'Άκυρο'});
      if (why === null || why === false || !String(why).trim()) { return; }
      run(id, 'dismiss', {note: String(why).trim()}); return;
    }
    if (act === 'schedule' || act === 'schedule_project') {
      const dflt = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
      const v = await window.CNP.cnpDialog({title: act === 'schedule' ? 'Νέα ημερομηνία λήξης' : 'Νέα ημερομηνία παράδοσης',
        body: k.title || '', input: dflt, inputType: 'date', ok: 'Αποθήκευση', cancel: 'Άκυρο'});
      if (!v) { return; }
      run(id, act, {date: String(v).slice(0, 10)}); return;
    }
    if (act === 'close') { run(id, 'close'); return; }
    if (act === 'assign') {
      const items = (d.admins || []).map(a => ({icon: I.user, label: a.name, on: () => run(id, 'assign', {to: a.id})}));
      window.CNP.miniMenu(b, items); return;
    }
    if (act === 'ask') {
      const msg = await window.CNP.cnpDialog({title: '💬 Ρώτα τι γίνεται',
        body: 'Θα σταλεί ως αίτημα και θα το δει στο «σε ζητούν». Μόλις απαντήσει, η κάρτα κλείνει μόνη της.',
        input: 'Τι γίνεται με «' + String(k.title || '').slice(0, 80) + '»;', rows: 3, max: 255, ok: 'Στείλε', cancel: 'Άκυρο'});
      if (msg === null || msg === false) { return; }
      run(id, 'ask', {note: String(msg).trim()}); return;
    }
  });
};

/* ═════════ 📨 Αιτήματα: το «σε ζητούν» με ιστορικό και αλληλογραφία (21/9/2026) ═════════
   Πριν, ό,τι ερχόταν ως popup (βοήθεια, «τι γίνεται;», @αναφορά, προσφορά, φωνή) χανόταν μόλις
   το έκλεινες. Εδώ ζει όλο: εισερχόμενα / απεσταλμένα, ανοιχτά / τακτοποιημένα, με νήμα
   απαντήσεων ανά αίτημα — σαν αλληλογραφία. */
R.requests = async function (openId) {
  setTop('Αιτήματα', 'Ποιος σε ζήτησε, τι απαντήθηκε, τι εκκρεμεί — τίποτα δεν χάνεται');
  const c = $('#content');
  const f = R.requests._f = R.requests._f || {box: 'in', state: 'open', q: '', who: 0};
  const {cnpKpis, cnpPeopleBar} = window.CNP;
  /* Τα φίλτρα ΕΙΝΑΙ τα νούμερα. Έξι κουμπιά «Προς εμένα / Από εμένα / Όλα / Ανοιχτά /
     Τακτοποιημένα / Όλα» έλεγαν ακριβώς ό,τι λένε τα πλακίδια από πάνω — και ο χρήστης
     έπρεπε να μεταφράσει μόνος του «σε περιμένουν» = «Προς εμένα + Ανοιχτά». Έμεινε ένα
     κουμπί «Ιστορικό» για να μη γίνει τίποτα απρόσιτο. */
  const all = f.box === 'all' && f.state === 'all';
  /* Στην αναζήτηση η μπάρα ΜΕΝΕΙ (05/11/2026): ξαναχτιζόταν σε κάθε πλήκτρο και το πεδίο έχανε το focus. */
  const rqTyping = cnpSearch._on && $('#rqQ');
  if (!rqTyping) c.innerHTML = `<div class="fbar">
    ${fChip('Αναζήτηση', `<input class="fchip-s" id="rqQ" value="${esc(f.q)}" placeholder="κείμενο αιτήματος…" style="width:230px">`, !!f.q, '')}
    <button class="fchip${all ? ' on' : ''}" id="rqAll" title="Όλα τα αιτήματα — ανοιχτά και τακτοποιημένα, προς εμένα και από εμένα">${I.clock} Ιστορικό</button>
    <span class="fbar-sp"></span>
    <button class="fchip fchip-go" id="rqNew">${I.plus} Ζήτα βοήθεια</button>
  </div>
  <div id="rqDash"></div>
  <div class="rq-split"><div id="rqList"><div class="skel" style="height:200px"></div></div>
    <div id="rqPane" class="rq-pane"><div class="empty" style="padding:50px 16px"><div class="big">${I.chat}</div>Διάλεξε αίτημα για να δεις τη συζήτηση</div></div></div>`;
  const d = await api('requests&box=' + f.box + '&state=' + f.state + '&q=' + encodeURIComponent(f.q)).catch(() => ({items: [], counts: {}, people: [], mates: []}));

  const ago = at => { if (!at) return ''; const h = Math.floor((Date.now() - new Date(String(at).replace(' ', 'T')).getTime()) / 3600000); return h < 1 ? 'μόλις τώρα' : h < 24 ? 'πριν ' + h + 'ω' : 'πριν ' + Math.floor(h / 24) + ' ημ.'; };
  const days = at => Math.floor((Date.now() - new Date(String(at).replace(' ', 'T')).getTime()) / 86400000);
  const dLbl = n => n === 0 ? 'σήμερα' : n === 1 ? '1 ημέρα' : n + ' ημέρες';

  /* ── Τα νούμερα που αλλάζουν συμπεριφορά ──
     «Πόσοι σε περιμένουν» και «πόσο αργείς» — και τα δύο κλικαρίσιμα, γιατί ένας
     αριθμός που δεν σε πάει κάπου είναι διακόσμηση. Ο μέσος χρόνος βγαίνει από τα
     τακτοποιημένα των 14 ημερών· με λιγότερα από 3 δείγματα δεν λέγεται καθόλου. */
  const cn = d.counts || {};
  const hAbs = h => h === null || h === undefined ? '—'
    : h < 1 ? Math.round(h * 60) + '΄' : h < 24 ? (Math.round(h * 10) / 10) + 'ω' : Math.round(h / 24) + ' ημ.';
  const avgOk = (cn.avgN || 0) >= 3;
  const dash = `<div class="dbar">${cnpKpis([
    {n: cn.in || 0, label: 'σε περιμένουν', color: cn.in ? 'var(--bad)' : 'var(--ok)',
      tip: 'Ανοιχτά αιτήματα προς εσένα — αυτά χρωστάς', act: 'in', on: f.box === 'in' && f.state === 'open' && !all},
    {n: cn.out || 0, label: 'περιμένεις<br>άλλους', tip: 'Ό,τι ζήτησες εσύ και δεν έχει απαντηθεί',
      act: 'out', on: f.box === 'out' && f.state === 'open' && !all},
    {n: cn.oldestDays || 0, label: 'ημέρες το<br>παλαιότερο',
      color: (cn.oldestDays || 0) >= 3 ? 'var(--bad)' : (cn.oldestDays || 0) >= 1 ? 'var(--warn)' : null,
      tip: 'Πόσο περιμένει το πιο παλιό ανοιχτό αίτημα προς εσένα'},
    {n: cn.answeredToday || 0, label: 'απάντησες<br>σήμερα', color: cn.answeredToday ? 'var(--ok)' : null,
      tip: 'Αιτήματα που τακτοποίησες σήμερα — κλικ για όλα τα τακτοποιημένα',
      act: 'done', on: f.state === 'done' && !all},
    {n: avgOk ? hAbs(cn.avgH) : '—', label: 'μέσος χρόνος<br>απάντησης',
      tip: avgOk ? 'Μέσος όρος στα ' + cn.avgN + ' αιτήματα που τακτοποίησες τις τελευταίες 14 ημέρες'
        : 'Χρειάζονται τουλάχιστον 3 τακτοποιημένα αιτήματα σε 14 ημέρες για να βγει μέσος όρος'},
  ])}</div>`;

  /* ── Ποιος περιμένει, από πότε, και αν είναι ΤΩΡΑ μέσα ──
     Το πράσινο δαχτυλίδι είναι η χρήσιμη πληροφορία: μια ερώτηση τριών ημερών σε κάποιον
     που είναι αυτή τη στιγμή μέσα λύνεται με ένα μήνυμα, όχι με άλλη μια αναμονή. */
  const peep = (d.people || []).map(x => Object.assign({}, x, {sel: f.who === x.id, hot: x.days >= 2}));
  const pbar = cnpPeopleBar(peep, {attr: 'rqwho',
    title: f.box === 'out' ? 'Ποιους περιμένεις' : 'Ποιος σε περιμένει',
    hint: peep.length ? peep.length + (peep.length === 1 ? ' άτομο' : ' άτομα') + ' · το παλαιότερο ' + dLbl(peep[0].days)
      + (f.who ? ' · φίλτρο ενεργό' : '') : '',
    badge: x => dLbl(x.days),
    tip: x => x.name + ' — ' + x.n + (x.n === 1 ? ' ανοιχτό' : ' ανοιχτά') + ', το παλαιότερο ' + dLbl(x.days) + ' · ' + x.label,
    right: f.who ? '<button class="btn btn-sm btn-o" id="rqWhoX">✕ όλοι</button>' : ''});
  $('#rqDash').innerHTML = dash + pbar;

  const ctxOf = r => r.taskTitle ? '#' + r.taskId + ' ' + r.taskTitle : (r.projectName || '');
  const agePill = r => { if (r.status !== 'open') { return ''; } const n = days(r.at);
    return `<span class="pill ${n >= 3 ? 'pill-bad' : n >= 1 ? 'pill-warn' : 'pill-mut'}" title="Ανοιχτό από ${esc(tShort(r.at))}">${dLbl(n)}</span>`; };
  const row = r => `<div class="rq-row${r.status === 'open' ? ' open' : ''}${r.forMe && !r.seen ? ' unread' : ''}" data-rq="${r.id}">
    <span class="rq-ic">${r.icon}</span>
    <span class="rq-t">
      <b>${esc(r.forMe ? r.from : 'προς ' + r.to)}</b>
      <span class="rq-kind">${esc(r.kindLbl)}</span>
      ${r.status === 'done' ? '<span class="pill pill-ok">τακτοποιήθηκε</span>' : agePill(r)}
      <span class="rq-msg">${esc((r.message || '').slice(0, 150))}</span>
      ${ctxOf(r) ? `<span class="rq-ctx">${I.checkSquare} ${esc(ctxOf(r).slice(0, 70))}</span>` : ''}
    </span>
    <span class="rq-meta">${r.replies ? `<span class="pill pill-mut">${I.chat} ${r.replies}</span>` : ''}<span class="mut">${esc(ago(r.lastAt || r.at))}</span></span>
    ${/* ΟΙ ΕΝΕΡΓΕΙΕΣ ΠΑΝΩ ΣΤΗ ΓΡΑΜΜΗ. Ό,τι έστειλες εσύ πρέπει να μπορείς να το
         σκουντήσεις, να το κλείσεις ή να το σβήσεις χωρίς να ανοίξεις το καθένα
         ξεχωριστά — οκτώ ξεχασμένα αιτήματα θέλουν οκτώ κλικ, όχι είκοσι τέσσερα. */''}
    ${r.mine ? `<span class="rq-act">
      ${r.status === 'open' ? `<button class="btn btn-sm btn-o" data-rqresend="${r.id}" title="Ξαναστείλ' το">↻</button>
      <button class="btn btn-sm btn-o" data-rqclose="${r.id}" title="Κλείσ' το — δεν είναι πια εκκρεμότητα">✓</button>` : ''}
      <button class="btn btn-sm btn-o" data-rqdel="${r.id}" title="Διαγραφή" style="color:var(--bad)">${I.trash}</button>
    </span>` : ''}</div>`;

  /* Τα ανοιχτά μπαίνουν ΠΑΛΑΙΟΤΕΡΟ ΠΡΩΤΟ: αυτό που ξεχάστηκε είναι το πρόβλημα,
     όχι αυτό που μόλις ήρθε. Τα τακτοποιημένα μένουν νεότερα πρώτα, ως ιστορικό. */
  let items = (d.items || []).slice();
  if (f.who) { items = items.filter(r => (r.forMe ? r.fromId : r.toId) === f.who); }
  items.sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1)
    || (a.status === 'open' ? String(a.at).localeCompare(String(b.at)) : String(b.at).localeCompare(String(a.at))));

  const listEl = $('#rqList');
  listEl.innerHTML = items.length
    ? `<div class="card"><div class="card-b" style="padding:4px 8px">${items.map(row).join('')}</div></div>`
    : `<div class="card"><div class="empty" style="padding:40px 16px"><div class="big">✅</div><b style="color:var(--ink)">Κανένα αίτημα εδώ</b>
        <div class="mut" style="font-size:12.5px;margin-top:6px">${f.who ? 'Κανένα από αυτό το άτομο — πάτα «✕ όλοι» για να τα δεις όλα.'
          : f.q ? 'Καμία αντιστοιχία στην αναζήτηση.'
          : f.box === 'in' && f.state === 'open' ? 'Δεν σε περιμένει κανείς — καθαρό τραπέζι.'
          : f.box === 'out' && f.state === 'open' ? 'Δεν περιμένεις κανέναν.'
          : 'Τίποτα εδώ — πάτα «Ιστορικό» για να τα δεις όλα.'}</div></div></div>`;

  /* ── Καρτέλα αιτήματος: το ζητούμενο, το νήμα, και το πεδίο απάντησης ── */
  const openRq = async id => {
    const pane = $('#rqPane'); if (!pane) { return; }
    pane.innerHTML = '<div class="skel" style="height:220px"></div>';
    $$('#rqList .rq-row').forEach(x => x.classList.toggle('sel', +x.dataset.rq === +id));
    const r = await api('request_get&id=' + id).catch(() => null);
    if (!r) { pane.innerHTML = '<div class="empty" style="padding:40px">Δεν βρέθηκε</div>'; return; }
    const q = r.req;
    const canReply = q.forMe || q.mine;
    pane.innerHTML = `<div class="card rq-card">
      <div class="card-h" style="gap:8px"><span style="font-size:17px">${q.icon}</span>
        <b>${esc(q.kindLbl)}</b>
        <span class="mut" style="font-weight:600;font-size:12px">${esc(q.from)} → ${esc(q.to)}</span>
        ${q.status === 'done' ? '<span class="pill pill-ok">τακτοποιήθηκε</span>' : '<span class="pill pill-warn">ανοιχτό</span>'}
        <span style="flex:1"></span>
        <button class="btn btn-sm btn-o" id="rqX" title="Κλείσιμο">✕</button></div>
      <div class="card-b">
        <div class="rq-q">${esc(q.message)}</div>
        <div class="rq-sub">${esc(tShort(q.at))}${q.taskId ? ` · <a href="javascript:" data-rqtask="${q.taskId}">${I.checkSquare} #${q.taskId} ${esc(q.taskTitle)}</a>` : ''}${q.projectId ? ` · <a href="javascript:" data-rqproj="${q.projectId}">${I.folder} ${esc(q.projectName)}</a>` : ''}</div>
        ${q.answer && q.answer !== 'reply' ? `<div class="rq-ans ${q.answer === 'help' ? 'bad' : 'ok'}">${q.answer === 'help' ? '🆘 Απάντησε: χρειάζομαι βοήθεια' : '✅ Απάντησε: όλα καλά'}${q.answerNote ? ' — ' + esc(q.answerNote) : ''}</div>` : ''}
        <div class="rq-thread">${r.msgs.map(m => `<div class="rq-m${m.mine ? ' me' : ''}">
          <div class="rq-m-h">${esc(m.byName)} · ${esc(tShort(m.at))}</div>${esc(m.body)}</div>`).join('')
          || '<div class="mut" style="font-size:12.5px;padding:8px 0">Καμία απάντηση ακόμη.</div>'}</div>
        ${canReply ? `<div class="rq-reply">
          <textarea class="inp" id="rqTxt" rows="2" placeholder="Γράψε την απάντησή σου…"></textarea>
          <div class="rq-reply-a">
            ${q.forMe && q.status === 'open' ? '<label class="mut" style="font-size:11.5px;display:inline-flex;gap:5px;align-items:center"><input type="checkbox" id="rqKeep"> κράτα το ανοιχτό</label>' : ''}
            <span style="flex:1"></span>
            ${q.status === 'open' ? `<button class="btn btn-sm btn-o" id="rqDone">✓ Τακτοποιήθηκε</button>` : `<button class="btn btn-sm btn-o" id="rqReopen">↩ Ξανάνοιξέ το</button>`}
            <button class="btn btn-sm btn-p" id="rqSend">${I.send} Απάντηση</button></div></div>` : ''}
      </div></div>`;
    const tx = $('#rqTxt', pane);
    const send = async () => {
      const body = tx.value.trim(); if (!body) { tx.focus(); return; }
      const x = await api('help_reply', {id: q.id, body, keepOpen: $('#rqKeep', pane) && $('#rqKeep', pane).checked ? 1 : 0}).catch(e => ({err: e.message}));
      if (x && x.err) { toast(x.err, true); return; }
      toast('✔ Στάλθηκε'); R.requests(q.id);
    };
    { const b2 = $('#rqSend', pane); if (b2) b2.onclick = send; }
    if (tx) tx.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } };
    { const b2 = $('#rqDone', pane); if (b2) b2.onclick = async () => { await api('help_done', {id: q.id}).catch(() => {}); toast('Τακτοποιήθηκε'); R.requests(q.id); }; }
    { const b2 = $('#rqReopen', pane); if (b2) b2.onclick = async () => { await api('request_reopen', {id: q.id}).catch(() => {}); toast('Ξανάνοιξε'); R.requests(q.id); }; }
    { const b2 = $('#rqX', pane); if (b2) b2.onclick = () => { pane.innerHTML = `<div class="empty" style="padding:50px 16px"><div class="big">${I.chat}</div>Διάλεξε αίτημα</div>`; $$('#rqList .rq-row').forEach(x => x.classList.remove('sel')); document.body.classList.remove('rq-open'); }; }
    $$('[data-rqtask]', pane).forEach(a => a.onclick = () => openTask(+a.dataset.rqtask));
    $$('[data-rqproj]', pane).forEach(a => a.onclick = () => go('board', +a.dataset.rqproj));
    document.body.classList.add('rq-open');   // κινητό: η καρτέλα παίρνει την οθόνη
  };
  $$('#rqList .rq-row').forEach(el => el.onclick = () => openRq(+el.dataset.rq));

  /* Τα κουμπιά της γραμμής δεν ανοίγουν το αίτημα — σταματούν εκεί. */
  const rqAct = (attr, fn) => $$('#rqList [data-' + attr + ']').forEach(b => b.onclick = async e => {
    e.stopPropagation();
    await fn(+b.dataset[attr]);
  });
  rqAct('rqresend', async id => {
    const x = await api('help_resend', {id}).catch(e => ({err: e.message}));
    if (x && (x.err || x.error)) { toast(x.err || x.error, true); return; }
    toast('Ξαναστάλθηκε');
    R.requests();
  });
  rqAct('rqclose', async id => {
    await api('help_done', {id}).catch(() => {});
    toast('Κλείστηκε');
    R.requests();
  });
  rqAct('rqdel', async id => {
    if (!(await cnpConfirm('Να διαγραφεί το αίτημα και όλο το νήμα του; Δεν αναιρείται.',
      {danger: true, ok: I.trash + ' Διαγραφή'}))) { return; }
    const x = await api('help_del', {id}).catch(e => ({err: e.message}));
    if (x && (x.err || x.error)) { toast(x.err || x.error, true); return; }
    toast('Διαγράφηκε');
    R.requests();
  });
  $$('#rqDash [data-dkact]').forEach(b => b.onclick = () => {
    const a = b.dataset.dkact;
    if (a === 'in') { f.box = 'in'; f.state = 'open'; }
    else if (a === 'out') { f.box = 'out'; f.state = 'open'; }
    else { f.box = 'all'; f.state = 'done'; }
    f.who = 0; R.requests();
  });
  $$('#rqDash [data-rqwho]').forEach(b => b.onclick = () => { const id = +b.dataset.rqwho; f.who = f.who === id ? 0 : id; R.requests(); });
  { const wx = $('#rqWhoX'); if (wx) { wx.onclick = e => { e.stopPropagation(); f.who = 0; R.requests(); }; } }
  $('#rqAll').onclick = () => {
    if (all) { f.box = 'in'; f.state = 'open'; } else { f.box = 'all'; f.state = 'all'; }
    f.who = 0; R.requests();
  };
  cnpSearch('rqQ', v => { f.q = v; return R.requests(); }, 400);
  $('#rqNew').onclick = () => { if (window.CNP.quickHelp) { window.CNP.quickHelp({}); } };
  if (openId) { openRq(+openId); }
};

/* ═════════ 👁 Επιβλέπω: οι εργασίες που άνοιξα εγώ ═════════
   Ο επιβλέπων = όποιος δημιούργησε την εργασία. Εδώ βλέπει πώς πάνε: ποιος τις έχει, πού
   είναι η μπάλα, πότε κινήθηκαν τελευταία. Φίλτρα ανοιχτές / ολοκληρωμένες / όλες. */
R.supervised = async function () {
  setTop('Επιβλέπω', 'Οι εργασίες που άνοιξες εσύ — πώς πάνε, ποιος τις έχει, πού κόλλησαν');
  const c = $('#content');
  const f = R.supervised._f = R.supervised._f || {which: 'open', q: '', group: 'project'};
  c.innerHTML = `<div class="fbar">
    ${fChip('Αναζήτηση', `<input class="fchip-s" id="svQ" value="${esc(f.q)}" placeholder="τίτλο, έργο, χειριστή…" style="width:230px">`, !!f.q, '')}
    <span class="fseg" id="svWhich">
      <button class="fchip${f.which === 'open' ? ' on' : ''}" data-w="open">Ανοιχτές <b id="svNo"></b></button>
      <button class="fchip${f.which === 'done' ? ' on' : ''}" data-w="done">Ολοκληρωμένες <b id="svNd"></b></button>
      <button class="fchip${f.which === 'all' ? ' on' : ''}" data-w="all">Όλες</button></span>
    ${fChip('Ομαδοποίηση', fSel('group', [['project', 'Ανά έργο'], ['assignee', 'Ανά χειριστή'], ['status', 'Ανά κατάσταση'], ['', 'Χωρίς']], f.group), false, '')}
    <span class="fbar-sp"></span>
    <button class="fchip fchip-go" id="svNew">${I.plus} Νέα εργασία</button>
  </div><div id="svRes"><div class="skel" style="height:220px"></div></div>`;
  const d = await api('supervised&which=' + f.which).catch(() => ({tasks: [], counts: {open: 0, done: 0}}));
  const no = $('#svNo'), nd = $('#svNd'); if (no) no.textContent = d.counts.open; if (nd) nd.textContent = d.counts.done;
  const me = S.boot.me.id;
  const norm = x => String(x || '').toLowerCase().replace(/ά/g, 'α').replace(/έ/g, 'ε').replace(/ή/g, 'η').replace(/[ίϊΐ]/g, 'ι').replace(/ό/g, 'ο').replace(/[ύϋΰ]/g, 'υ').replace(/ώ/g, 'ω').replace(/ς/g, 'σ');
  const ago = at => { if (!at) return ''; const h = Math.floor((Date.now() - new Date(String(at).replace(' ', 'T')).getTime()) / 3600000); return h < 1 ? 'μόλις τώρα' : h < 24 ? 'πριν ' + h + 'ω' : 'πριν ' + Math.floor(h / 24) + ' ημ.'; };
  const stale = t => !t.isDone && (Date.now() - new Date(String(t.lastAt).replace(' ', 'T')).getTime()) > 5 * 86400000;
  const row = t => { const over = t.due && t.due < today() && !t.isDone; return `<div class="kb-item kb-trow${t.isDone ? ' done' : ''}" data-task="${t.id}">
      <span class="kb-dot" style="background:${window.CNP.cnpPrioColor(t.prio)}"></span>
      <span class="tk-idc">#${t.id}</span>
      <b style="${t.isDone ? 'text-decoration:line-through;opacity:.7' : ''}">${esc(t.title)}</b>
      ${stale(t) ? '<span class="tk-flag tk-flag-tk" title="Καμία κίνηση πάνω από 5 ημέρες">⏸ στάσιμη</span>' : ''}
      <span class="kb-sum-meta">
        ${t.ball ? `<span class="ball ${t.ball === me ? 'me' : ''}" title="Η μπάλα: ${esc(adminName(t.ball))}">⚡${esc(adminIni(t.ball))}</span>` : ''}
        ${f.group !== 'project' ? `<span class="kb-tag" style="background:${t.pcolor}18;color:${t.pcolor}">${esc(t.pname || 'Χωρίς έργο')}</span>` : ''}
        ${t.clientName ? `<span class="kb-tag kb-tag-mut">${esc(t.clientName)}</span>` : ''}
        ${stPill(t.status)}
        <span class="mut"${cnpHolder(t) !== +(t.assignee || 0) && t.assignee
          ? ` title="ανάθεση: ${esc(adminName(t.assignee))}"` : ''}>${
          cnpHolder(t) ? esc(adminName(cnpHolder(t))) : 'χωρίς χειριστή'}</span>
        ${t.due ? `<span class="${over ? 'kb-tag' : 'mut'}" ${over ? 'style="background:#e2515f18;color:#e2515f"' : ''}>${dShort(t.due)}</span>` : ''}
        <span class="mut" title="Τελευταία κίνηση ${esc(tShort(t.lastAt))}">${esc(ago(t.lastAt))}</span>
      </span></div>`; };
  const render = () => {
    const el = $('#svRes');
    const list = d.tasks.filter(t => !f.q || cnpMatch([t.title, t.pname, t.clientName, statusOf(t.status).title,
      cnpHolder(t) ? adminName(cnpHolder(t)) : '', t.assignee ? adminName(t.assignee) : ''].join(' '), f.q));
    if (!list.length) { el.innerHTML = `<div class="card"><div class="empty" style="padding:40px"><div class="big">${I.eye}</div><b style="color:var(--ink);font-size:15px">${d.tasks.length ? 'Τίποτα με αυτά τα φίλτρα' : (f.which === 'done' ? 'Καμία ολοκληρωμένη ακόμη' : 'Δεν έχεις ανοίξει εργασίες που να εκκρεμούν')}</b></div></div>`; return; }
    /* ΑΝΑ ΧΕΙΡΙΣΤΗ = ανά αυτόν που ΚΡΑΤΑΕΙ την εργασία, όχι ανά ανάθεση. */
    const keyOf = t => f.group === 'assignee' ? (cnpHolder(t) ? adminName(cnpHolder(t)) : 'Χωρίς χειριστή') : f.group === 'status' ? statusOf(t.status).title : (t.pname || 'Χωρίς έργο');
    const groups = {}; list.forEach(t => { (groups[f.group ? keyOf(t) : 'Όλες'] = groups[f.group ? keyOf(t) : 'Όλες'] || []).push(t); });
    el.innerHTML = Object.entries(groups).map(([k, ts]) => `<div class="card kb-group"><div class="card-h" style="font-size:13px">${esc(k)} <span class="kb-n">${ts.length}</span></div><div class="card-b kb-gbody">${ts.map(row).join('')}</div></div>`).join('');
    $$('#svRes [data-task]').forEach(r => r.onclick = () => openTask(+r.dataset.task));
  };
  render();
  $('#svQ').oninput = () => { f.q = $('#svQ').value.trim(); render(); };
  $$('#svWhich [data-w]').forEach(b => b.onclick = () => { f.which = b.dataset.w; R.supervised(); });
  $('#content [data-fk="group"]').onchange = e => { f.group = e.target.value; render(); };
  $('#svNew').onclick = () => window.CNP.quickNew && window.CNP.quickNew();
};

/* ═════════ ΛΙΣΤΑ TASKS — πλήρως παραμετροποιήσιμα views (5/10/2026) ═════════
   Ένα view = ΦΙΛΤΡΑ (με τελεστή, AND μεταξύ τους) + ΟΜΑΔΟΠΟΙΗΣΗ σε όσα επίπεδα θέλεις
   + ΤΑΞΙΝΟΜΗΣΗ με πολλά κριτήρια + ΣΤΗΛΕΣ με δική σου σειρά + ΕΜΦΑΝΙΣΗ (λίστα /
   πίνακας / board, αναλυτική / συμπτυγμένη). Αποθηκεύεται στον server ως JSON με «v»·
   ό,τι δεν αναγνωρίζεται πια (σβησμένη στήλη, κατάσταση) αγνοείται με ασφάλεια.
   Προσωπικά ή δημόσια· προεπιλεγμένο ανά χρήστη· έτοιμα από την αρχή. */
/* (16/10/2026) 7 επίπεδα προτεραιότητας — η ΜΙΑ λίστα ζει στο app.js (CNP_PRIO) */
const lvPrioName = p => window.CNP.cnpPrioName(p);
const lvPrioCol = p => window.CNP.cnpPrioColor(p);
const LV_PRIO_HI = CNP_PRIO.filter(p => p[0] >= 1).map(p => p[1]);   // μία πηγή: CNP_PRIO (05/11/2026)
/* Προεπιλεγμένα πλάτη στηλών πίνακα (px)· ο τίτλος παίρνει ό,τι περισσεύει. Ο χρήστης τα αλλάζει
   σέρνοντας το άκρο της κεφαλίδας — κρατιούνται στο view (cfg.widths). */
const LV_W = {id: 70, tkno: 110, running: 120, holder: 180, ball: 70, assignee: 160, project: 160, client: 170, dept: 140, status: 160,
  prio: 120, type: 150, start: 96, due: 96, sched: 104, est: 96, mins: 90, progress: 120, created: 120, done: 120, creator: 120};
const LV_SHOW = ['icon', 'text', 'both'];
const lvStRank = id => { const i = (S.boot.statuses || []).findIndex(x => x.id === +id); return i < 0 ? 999 : i; };
const LV_FIELDS = {
  id:       {label: '#', kind: 'num', val: t => +t.id},
  title:    {label: 'Τίτλος', kind: 'text', val: t => t.title || ''},
  status:   {label: 'Κατάσταση', kind: 'enum', val: t => statusOf(t.status).title || '—', rank: t => lvStRank(t.status), color: t => statusOf(t.status).color},
  prio:     {label: 'Προτεραιότητα', kind: 'enum', val: t => lvPrioName(t.prio), rank: t => -(+t.prio || 0), color: t => lvPrioCol(t.prio)},
  client:   {label: 'Πελάτης', kind: 'enum', val: t => t.clientName || 'Χωρίς πελάτη', none: 'Χωρίς πελάτη'},
  project:  {label: 'Project', kind: 'enum', val: t => t.pname || 'Χωρίς έργο', color: t => t.pcolor, none: 'Χωρίς έργο'},
  holder:   {label: 'Χειριστής', kind: 'enum', val: t => cnpHolder(t) ? adminName(cnpHolder(t)) : 'Χωρίς χειριστή', none: 'Χωρίς χειριστή'},
  assignee: {label: 'Ανάθεση', kind: 'enum', val: t => t.assignee ? adminName(t.assignee) : 'Χωρίς ανάθεση', none: 'Χωρίς ανάθεση'},
  creator:  {label: 'Δημιουργός', kind: 'enum', val: t => t.creator ? adminName(t.creator) : '—'},
  type:     {label: 'Τύπος', kind: 'enum', val: t => (typeOf(t.type) || {}).name || 'Χωρίς τύπο', none: 'Χωρίς τύπο'},
  due:      {label: 'Λήξη', kind: 'date', val: t => t.due || ''},
  created:  {label: 'Δημιουργήθηκε', kind: 'date', val: t => String(t.createdAt || '').slice(0, 10)},
  done:     {label: 'Ολοκληρώθηκε', kind: 'date', val: t => String(t.doneAt || '').slice(0, 10)},
  mins:     {label: 'Χρόνος', kind: 'num', val: t => +t.mins || 0},
  running:  {label: '▶ Τρέχει τώρα', kind: 'bool', val: t => !!(t.running || []).length},
  ticket:   {label: 'Από ticket', kind: 'bool', val: t => !!t.ticket},
  /* (22/10/2026) Ο ΑΡΙΘΜΟΣ του ticket (WHMCS tid, ή ο χειροκίνητος της παλιάς πλατφόρμας). */
  tkno:     {label: 'Ticket', kind: 'text', val: t => t.ticketNo || ''},
  /* (16/10/2026) νέα πεδία — ίδια με τα «Έναρξη / Λήξη / Deadline / Εκτίμηση» της καρτέλας */
  ball:     {label: 'Μπάλα', kind: 'enum', val: t => t.ball ? adminName(t.ball) : 'Χωρίς μπάλα', none: 'Χωρίς μπάλα'},
  dept:     {label: 'Department', kind: 'enum', val: t => ((S.boot.depts || []).find(d => d.id === +t.dept) || {}).name || 'Χωρίς department', none: 'Χωρίς department'},
  start:    {label: 'Έναρξη', kind: 'date', val: t => t.start ? String(t.start).slice(0, 10) : ''},
  sched:    {label: 'Deadline', kind: 'date', val: t => t.sched ? String(t.sched).slice(0, 10) : ''},
  est:      {label: 'Εκτίμηση', kind: 'num', val: t => +t.est || 0},
  progress: {label: 'Πρόοδος %', kind: 'num', val: t => t.est ? Math.round((+t.mins || 0) / (+t.est) * 100) : 0},
  overdue:  {label: 'Εκπρόθεσμη', kind: 'bool', val: t => !!(t.due && t.due < today() && !t.done)},
  duebucket: {label: 'Πότε λήγει', kind: 'enum', val: t => lvDueB(t)[0], rank: t => lvDueB(t)[1], color: t => lvDueB(t)[2]},
  parent:   {label: 'Γονική εργασία', kind: 'enum', val: t => t.parent ? '#' + t.parent : 'Χωρίς γονική', none: 'Χωρίς γονική'},
  subtask:  {label: 'Είναι υποεργασία', kind: 'bool', val: t => !!t.parent},
};
/* «Πότε λήγει» σε κουβάδες, με σειρά επείγοντος — για ομαδοποίηση όπως στο GoodDay. */
function lvDueB(t) {
  if (!t.due) { return ['Χωρίς λήξη', 9, '#8595ac']; }
  const d = String(t.due).slice(0, 10), n = today();
  if (t.done) { return ['Ολοκληρωμένες', 10, '#16a26a']; }
  if (d < n) { return ['Εκπρόθεσμες', 0, '#e2515f']; }
  if (d === n) { return ['Σήμερα', 1, '#e0552b']; }
  const w = new Date(); w.setDate(w.getDate() + 7);
  const wk = w.getFullYear() + '-' + String(w.getMonth() + 1).padStart(2, '0') + '-' + String(w.getDate()).padStart(2, '0');
  if (d <= wk) { return ['Επόμενες 7 ημέρες', 2, '#eba63c']; }
  return ['Αργότερα', 3, '#0090dd'];
}
const LV_GROUPABLE = ['status', 'prio', 'duebucket', 'client', 'project', 'holder', 'ball', 'assignee', 'creator', 'dept', 'type', 'parent', 'overdue', 'running', 'ticket'];
/* «Τρέχει τώρα» ΔΕΝ είναι στήλη (16/10/2026): δείχνεται πάντα ως μικρό ζωντανό σήμα πριν τον τίτλο (lvRun).
   Μένει ως φίλτρο/ομαδοποίηση· παλιά views που την είχαν στις στήλες απλώς τη χάνουν (lvNorm). */
const LV_COLS = ['id', 'title', 'tkno', 'holder', 'ball', 'assignee', 'project', 'client', 'dept', 'status', 'prio', 'type', 'start', 'due', 'sched', 'est', 'mins', 'progress', 'created', 'done', 'creator'];
/* «Εγώ» σε φίλτρο προσώπου = όποιος ανοίγει το view (για πρότυπα που δουλεύουν για όλους). */
const LV_ME = '@me';
const LV_PERSON = ['holder', 'assignee', 'creator', 'ball'];
/* Γρήγορα φίλτρα (ένα κλικ, όπως τα «Quick Filters» του GoodDay). */
const LV_QUICK = [
  {k: 'hi', label: '⚡ Υψηλή προτεραιότητα', rule: {f: 'prio', op: 'in', val: LV_PRIO_HI}},
  {k: 'od', label: '⏰ Εκπρόθεσμες', rule: {f: 'due', op: 'overdue', val: null}},
  {k: 'up', label: '📅 Επόμενες 7 ημέρες', rule: {f: 'due', op: 'week', val: null}},
  {k: 'un', label: '👤 Χωρίς ανάθεση', rule: {f: 'holder', op: 'in', val: ['Χωρίς χειριστή']}},   // ΟΡΙΣΜΟΣ: ούτε ανάθεση ούτε μπάλα
  {k: 'mb', label: '🎯 Η μπάλα σε μένα', rule: {f: 'ball', op: 'in', val: [LV_ME]}},
];
const LV_OPS = {
  enum: [['in', 'ένα από'], ['nin', 'κανένα από']],
  text: [['has', 'περιέχει'], ['nhas', 'δεν περιέχει']],
  date: [['range', 'από–έως'], ['overdue', 'εκπρόθεσμη'], ['today', 'σήμερα'], ['week', 'τις επόμενες 7 ημέρες'], ['set', 'έχει τιμή'], ['empty', 'χωρίς τιμή']],
  num:  [['gte', '≥'], ['lte', '≤']],
  bool: [['is', 'είναι']],
};
const LV_DEF = {v: 1, open: 1, mine: 1, who: 'mine', users: [], q: '', rules: [], groups: ['project'],
  sort: [{f: 'prio', d: 'desc'}, {f: 'due', d: 'asc'}],
  cols: ['id', 'title', 'holder', 'project', 'client', 'status', 'prio', 'due', 'mins'], display: 'table', density: 'detailed',
  color: 'prio', subs: 'nest', prioShow: 'both', typeShow: 'both', widths: {}};
const LV_PRESETS = {
  mine:     {name: 'Τα δικά μου', cfg: {}},
  status:   {name: 'Ανά κατάσταση', cfg: {mine: 0, groups: ['status', 'prio']}},
  client:   {name: 'Ανά πελάτη', cfg: {mine: 0, groups: ['client', 'status']}},
  critical: {name: 'Κρίσιμα πρώτα', cfg: {mine: 0, groups: ['prio'], rules: [{f: 'prio', op: 'in', val: LV_PRIO_HI}]}},
  running:  {name: 'Τρέχουν τώρα', cfg: {mine: 0, groups: ['holder'], rules: [{f: 'running', op: 'is', val: true}]}},
  team:     {name: 'Η ομάδα μου', cfg: {who: 'team', groups: ['holder', 'status'], cols: ['id', 'title', 'holder', 'project', 'status', 'prio', 'due', 'est', 'mins', 'progress'], display: 'table'}, lead: 1},
  deadlines: {name: 'Ανά προθεσμία', cfg: {groups: ['duebucket'], sort: [{f: 'due', d: 'asc'}, {f: 'prio', d: 'desc'}]}},
};
const lvClone = o => JSON.parse(JSON.stringify(o));
/* Ασφαλές «καθάρισμα» μιας ρύθμισης: ό,τι άγνωστο πετιέται, ό,τι λείπει παίρνει προεπιλογή. */
function lvNorm(c, E) {
  /* E = η οθόνη (Λίστα / Εισερχόμενα): ΔΙΚΑ της πεδία, στήλες, ομαδοποιήσεις, προεπιλογές. */
  E = E || LV_ENT.list;
  const F = E.F;
  const o = Object.assign(lvClone(E.def), c || {});
  o.v = 1;
  o.groups = (Array.isArray(o.groups) ? o.groups : []).filter(g => E.groupable.includes(g)).filter((g, i, a) => a.indexOf(g) === i);
  o.sort = (Array.isArray(o.sort) ? o.sort : []).filter(x => x && F[x.f]).map(x => ({f: x.f, d: x.d === 'desc' ? 'desc' : 'asc'}));
  o.cols = (Array.isArray(o.cols) ? o.cols : []).filter(x => E.cols.includes(x)).filter((g, i, a) => a.indexOf(g) === i);
  if (!o.cols.includes('title')) { o.cols.unshift('title'); }
  o.rules = (Array.isArray(o.rules) ? o.rules : []).filter(r => r && F[r.f] && (LV_OPS[F[r.f].kind] || []).some(([k]) => k === r.op));
  o.display = ['list', 'table', 'board'].includes(o.display) ? o.display : 'list';
  o.density = o.density === 'compact' ? 'compact' : 'detailed';
  o.open = o.open ? 1 : 0; o.q = String(o.q || '');
  /* «Ποιανού»: mine | team | users | all. Παλιά views είχαν μόνο το mine (1/0). */
  if (!c || !['mine', 'team', 'users', 'all'].includes(c.who)) { o.who = c && 'mine' in c ? (c.mine ? 'mine' : 'all') : 'mine'; }
  o.users = (Array.isArray(o.users) ? o.users : []).map(Number).filter(Boolean);
  if (!E.who) { o.who = 'all'; }   // τα Εισερχόμενα είναι ΠΑΝΤΑ δικά μου — το κρίνει ο server
  o.mine = o.who === 'mine' ? 1 : 0;
  o.color = ['none', 'prio', 'status', 'project', 'duebucket'].includes(o.color) ? o.color : 'prio';
  /* (20/10/2026) Υποεργασίες ΠΑΝΤΑ ως δέντρο κάτω από τη γονική (⊞ + πλήθος, κλειστό από προεπιλογή) —
     τα παλιά «Όπως όλες»/«Απόκρυψη» δεν υπάρχουν πια· αποθηκευμένα views περνούν αυτόματα στο δέντρο. */
  o.subs = 'nest';
  /* Προτεραιότητα / τύπος: εικονίδιο | κείμενο | και τα δύο — χωριστά (παλιό κοινό «icons»). */
  const legacyShow = c && c.icons === 'icon' ? 'icon' : 'both'; delete o.icons;
  o.prioShow = LV_SHOW.includes(o.prioShow) ? o.prioShow : legacyShow;
  o.typeShow = LV_SHOW.includes(o.typeShow) ? o.typeShow : legacyShow;
  const w0 = o.widths && typeof o.widths === 'object' ? o.widths : {}; o.widths = {};
  E.cols.forEach(k => { const w = Math.round(+w0[k] || 0); if (w >= 36 && w <= 900) { o.widths[k] = w; } });
  o.rules.forEach(r => { if (r.qk && !E.quick.some(x => x.k === r.qk)) { delete r.qk; } });
  return o;
}
/* Παλιά views (localStorage, πριν τις 5/10/2026) → νέα ρύθμιση. */
function lvFromOld(f) {
  const g = x => ({assignee: 'holder'})[x] || x;
  const c = {open: f.open ? 1 : 0, mine: f.mine ? 1 : 0, q: f.q || '', groups: [f.group, f.group2].filter(Boolean).map(g), rules: []};
  if (f.proj) { c.rules.push({f: 'project', op: 'in', val: [f.proj]}); }
  if (f.client) { c.rules.push({f: 'client', op: 'in', val: [f.client]}); }
  if (f.prio !== undefined && f.prio !== '') { c.rules.push({f: 'prio', op: 'in', val: [lvPrioName(+f.prio)]}); }
  if (f.running) { c.rules.push({f: 'running', op: 'is', val: true}); }
  if (f.created_from || f.created_to) { c.rules.push({f: 'created', op: 'range', val: {from: f.created_from || '', to: f.created_to || ''}}); }
  if (f.done_from || f.done_to) { c.rules.push({f: 'done', op: 'range', val: {from: f.done_from || '', to: f.done_to || ''}}); }
  return lvNorm(c);
}
function lvTest(r, t) {
  const F = LV_FIELDS[r.f], v = F.val(t);
  switch (r.op) {
    case 'in': return (r.val || []).some(x => x === LV_ME ? String(v) === adminName(S.boot.me.id) : x === String(v));
    case 'nin': return !(r.val || []).some(x => x === LV_ME ? String(v) === adminName(S.boot.me.id) : x === String(v));
    case 'has': return !r.val || String(v).toLowerCase().includes(String(r.val).toLowerCase());
    case 'nhas': return !r.val || !String(v).toLowerCase().includes(String(r.val).toLowerCase());
    case 'range': { const a = (r.val || {}).from, b = (r.val || {}).to; return !!v && (!a || v >= a) && (!b || v <= b); }
    case 'overdue': return !!v && v < today() && !t.done;
    case 'today': return v === today();
    case 'week': { const d = new Date(); d.setDate(d.getDate() + 7); const wk = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); return !!v && v >= today() && v <= wk; }
    case 'set': return !!v;
    case 'empty': return !v;
    case 'gte': return +v >= (+r.val || 0);
    case 'lte': return +v <= (+r.val || 0);
    case 'is': return !!v === !!r.val;
  }
  return true;
}
function lvRuleText(r) {
  const F = LV_FIELDS[r.f]; const op = (LV_OPS[F.kind].find(([k]) => k === r.op) || [, ''])[1];
  const v = r.op === 'in' || r.op === 'nin' ? (r.val || []).map(x => x === LV_ME ? 'Εγώ' : x).join(', ') || '—'
    : r.op === 'range' ? [(r.val || {}).from ? dShort(r.val.from) : '…', (r.val || {}).to ? dShort(r.val.to) : '…'].join(' – ')
    : r.op === 'is' ? (r.val ? 'ναι' : 'όχι')
    : ['has', 'nhas', 'gte', 'lte'].includes(r.op) ? String(r.val || '') : '';
  return F.label + ' ' + op + (v ? ' ' + v : '');
}

/* (16/10/2026) Ο πίνακας κυλά ΜΕΣΑ του (ύψος = ό,τι μένει στην οθόνη) ώστε η κεφαλίδα στηλών και οι
   γραμμές ομάδων να μένουν καρφωμένες στην κορυφή. Μετρά ύψη κεφαλίδας/ομάδας για τα sticky offsets. */
function lvFit() {
  const tw = document.querySelector('#lRes .lv-tw'); if (!tw) { return; }
  const top = tw.getBoundingClientRect().top + window.scrollY;
  tw.style.maxHeight = Math.max(320, window.innerHeight - top - 14) + 'px';
  const th = tw.querySelector('thead'); if (th) { tw.style.setProperty('--lv-thh', th.offsetHeight + 'px'); }
  const gr = tw.querySelector('tr.lv-grow'); if (gr) { tw.style.setProperty('--lv-grh', gr.offsetHeight + 'px'); }
}
if (!window._lvFitBound) { window._lvFitBound = 1; window.addEventListener('resize', () => lvFit()); }
/* ▶ Τρέχει χρονόμετρο ΤΩΡΑ: παλλόμενη πράσινη κουκκίδα + αρχικά (ως 2, μετά +N) — όνομα & ώρα στο hover. */
function lvRun(t) {
  const rs = t.running || []; if (!rs.length) { return ''; }
  const tip = 'Τρέχει χρονόμετρο τώρα: ' + rs.map(r => adminName(r.id) + ' από ' + String(r.since).slice(11, 16)).join(' · ');
  return `<span class="lv-run" title="${esc(tip)}"><i></i>${rs.slice(0, 2).map(r => esc(adminIni(r.id))).join(' ')}${rs.length > 2 ? ' +' + (rs.length - 2) : ''}</span>`;
}
const LV_DH = '<span class="lv-dh" title="Σύρε: σε γραμμή ομάδας για αλλαγή τιμής ή πάνω σε άλλη εργασία για υποεργασία">⠿</span>';

/* ═══ ΜΙΑ ΜΗΧΑΝΗ VIEWS, ΠΟΛΛΕΣ ΟΘΟΝΕΣ (23/10/2026) ═══════════════════════════════
   Η Λίστα tasks και τα Εισερχόμενα δείχνουν ΕΡΓΑΣΙΕΣ με τα ίδια views (φίλτρα, ομάδες σε
   επίπεδα, ταξινόμηση, στήλες, δικά μου/δημόσια). Δύο αντίγραφα της μηχανής θα ξεσυγχρονίζονταν
   σε ένα μήνα — γι' αυτό η οθόνη περιγράφεται ως «οντότητα» (E) και η μηχανή είναι μία:
     F/cols/groupable  ποια πεδία ξέρει        def/presets/quick  από τι ξεκινά
     fetch             από πού φορτώνει         who/pins/drag      ποια εργαλεία έχει
     cell/lead/rowCls/open/act/mainBtn/empty    ό,τι δικό της δείχνει ή κάνει
   Τα views αποθηκεύονται με entity (mod_cpm_views.entity) — δεν ανακατεύονται. */
const LV_LIST_KEYS = Object.keys(LV_FIELDS);   // πριν προσθέσει άλλη οθόνη τα δικά της πεδία
const lvPick = keys => { const o = {}; keys.forEach(k => { if (LV_FIELDS[k]) { o[k] = LV_FIELDS[k]; } }); return o; };
const LV_ENT = {
  list: {key: 'list', title: 'Λίστα tasks', sub: 'Views: φίλτρα, ομάδες, ταξινόμηση, στήλες — δικά σου, της ομάδας ή δημόσια · g+l',
    get F() { return lvPick(LV_LIST_KEYS); }, cols: LV_COLS, groupable: LV_GROUPABLE, def: LV_DEF, presets: LV_PRESETS, quick: LV_QUICK,
    who: 1, pins: 1, drag: 1, noun: 'εργασίες', fetch: qs => api('list&' + qs)},
};
R.list = function (arg) { return lvScreen(LV_ENT.list, arg); };
/* Για άλλες οθόνες της ίδιας μηχανής (views12.js → Εισερχόμενα). */
Object.assign(window.CNP, {lvScreen, LV_ENT, LV_FIELDS, LV_COLS, LV_LIST_KEYS, lvPick});
async function lvScreen(E, arg) {
  /* Τα ονόματα της μηχανής δείχνουν στα πεδία ΑΥΤΗΣ της οθόνης. */
  const LV_FIELDS = E.F, LV_COLS = E.cols, LV_GROUPABLE = E.groupable, LV_PRESETS = E.presets, LV_QUICK = E.quick;
  const RR = R[E.key];
  /* Ήδη σε αυτή την οθόνη και κάποιος ζήτησε «ξανά»: ΜΟΝΟ δεδομένα (morph) — όχι ξαναχτίσιμο με σκελετό. */
  if (!arg && S.view === E.key && RR._reload && RR._st && RR._st.cfg && document.querySelector('#content #lvRoot')) {
    const was = window._cnpSilent; window._cnpSilent = true;
    try { await RR._reload(); } finally { window._cnpSilent = was; }
    return;
  }
  const HOME = Object.keys(LV_PRESETS)[0];   // το πρώτο έτοιμο view της οθόνης = η «αρχική» της
  setTop(E.title, E.sub);
  const c = $('#content');
  /* Η κατάσταση ζει στη συνάρτηση της οθόνης ώστε η πλοήγηση μέσα στη συνεδρία να κρατά ό,τι έστησες. */
  const st = RR._st = RR._st || {cfg: null, view: null, base: null, closed: new Set(), openSubs: new Set(), more: {}, views: {mine: [], public: [], templates: [], team: [], pins: [], ui: {}, default: ''}};
  if (!st.openSubs) { st.openSubs = new Set(); }
  if (!st.pick) { st.pick = new Set(); }   // ☑ επιλογή για μαζικές ενέργειες (11/12/2026)
  let D = RR._D || {tasks: []};

  c.innerHTML = `<div id="lvRoot"><div id="lvTop"></div><div id="lRes"><div class="skel" style="height:220px"></div></div></div>`;
  const root = $('#lvRoot');

  /* ── views: φόρτωμα, μετάβαση παλιών localStorage, προεπιλογή ── */
  const loadViews = async () => {
    st.views = await api('views_list&entity=' + E.key).catch(() => st.views);
    let old = [];
    try { if (E.key === 'list' && !localStorage.cnpViewsMigrated) { old = JSON.parse(localStorage.cnpViews || '[]'); } } catch (e) { old = []; }
    if (old.length) {
      for (const v of old) { await api('view_save', {entity: E.key, name: String(v.name || 'View').slice(0, 80), scope: 'mine', config: lvFromOld(v.f || {})}).catch(() => null); }
      try { localStorage.cnpViewsMigrated = '1'; } catch (e) {}
      st.views = await api('views_list&entity=' + E.key).catch(() => st.views);
      toast('Τα αποθηκευμένα views σου μεταφέρθηκαν στον server — τα βλέπεις από κάθε υπολογιστή');
    } else { try { localStorage.cnpViewsMigrated = '1'; } catch (e) {} }
  };
  const allSaved = () => (st.views.mine || []).concat(st.views.public || [], st.views.templates || []);
  const openView = (kind, id) => {
    if (kind === 'p') {
      const p = LV_PRESETS[id] || LV_PRESETS[HOME];
      st.view = {kind: 'p', id: LV_PRESETS[id] ? id : HOME, name: p.name, canEdit: false};
      st.cfg = lvNorm(p.cfg, E);
    } else {
      const v = allSaved().find(x => x.id === +id);
      if (!v) { return openView('p', HOME); }
      st.view = {kind: 'v', id: v.id, name: v.name, canEdit: v.canEdit, scope: v.scope, owner: v.owner, ownerName: v.ownerName, template: v.template};
      st.cfg = lvNorm(v.config, E);
    }
    st.base = JSON.stringify(st.cfg); st.more = {};
    /* Ό,τι είχες ανοιχτό/κλειστό σε ΑΥΤΟ το view (ομάδες, δέντρα υποεργασιών) — όπως το άφησες. */
    const u = (st.views.ui || {})[(st.view.kind === 'v' ? 'v:' : 'p:') + st.view.id] || {};
    st.closed = new Set(u.closed || []); st.openSubs = new Set((u.open || []).map(Number));
  };
  let uiTm = 0;
  const saveUi = () => {
    clearTimeout(uiTm);
    uiTm = setTimeout(() => {
      if (!st.view) { return; }
      const key = (st.view.kind === 'v' ? 'v:' : 'p:') + st.view.id;
      const val = {closed: [...st.closed], open: [...st.openSubs]};
      st.views.ui = st.views.ui || {}; st.views.ui[key] = val;
      api('view_ui', Object.assign({key, entity: E.key}, val)).catch(() => {});
    }, 700);
  };
  /* Σύνδεσμος/καρφίτσωμα: #/list/v12 (αποθηκευμένο) ή #/list/pteam (έτοιμο) → ανοίγει αυτό το view. */
  const am = /^v(\d+)$/.exec(arg || '') || /^p([a-z_]+)$/.exec(arg || '');
  if (!st.cfg || am) {
    await loadViews();
    if (am && arg[0] === 'v') { openView('v', am[1]); }
    else if (am) { openView('p', am[1]); }
    else {
      const dk = st.views.default || '';
      if (dk.startsWith('v:')) { openView('v', dk.slice(2)); } else { openView('p', dk.startsWith('p:') ? dk.slice(2) : HOME); }
    }
  }
  const cfg = () => st.cfg;
  const modified = () => JSON.stringify(st.cfg) !== st.base;

  /* ── δεδομένα ── */
  const norm = s => String(s || '').toLowerCase()
    .replace(/ά/g, 'α').replace(/έ/g, 'ε').replace(/ή/g, 'η').replace(/[ίϊΐ]/g, 'ι')
    .replace(/ό/g, 'ο').replace(/[ύϋΰ]/g, 'υ').replace(/ώ/g, 'ω').replace(/ς/g, 'σ');
  /* «#105» = ΜΟΝΟ αριθμός εργασίας· σκέτο «105» ψάχνει και αριθμό και κείμενο. */
  const matchQ = t => {
    const q = (cfg().q || '').trim(); if (!q) { return true; }
    const hash = /^#\s*(\d+)$/.exec(q); if (hash) { return String(t.id) === hash[1]; }
    const text = cnpMatch([t.title, t.pname, t.clientName || '', statusOf(t.status).title,
      cnpHolder(t) ? adminName(cnpHolder(t)) : '', t.assignee ? adminName(t.assignee) : '', lvPrioName(t.prio)].join(' '), q);
    return /^\d+$/.test(q) ? (String(t.id) === q || text) : text;
  };
  /* «Ποιανού»: δικά μου (κανόνας μπάλας) · η ομάδα μου (μέλη ομάδων που διευθύνω + εγώ) ·
     συγκεκριμένοι άνθρωποι · όλα όσα βλέπω. Ο server ήδη δίνει ΜΟΝΟ ό,τι επιτρέπεται να δω. */
  const whoOk = t => {
    const w = cfg().who, h = cnpHolder(t);
    if (w === 'mine') { return cnpIsMine(t); }
    /* ΚΑΝΟΝΑΣ ΤΗΣ ΜΠΑΛΑΣ (08/12/2026): μια εργασία ανήκει σε ΕΝΑΝ — σε όποιον κρατά τη μπάλα, αλλιώς στον ανάδοχο.
       Πριν περνούσε και με «ή ανάδοχος» → στο φίλτρο «Marios Kontos» έβγαιναν εργασίες που κρατούσαν ο Νίκος/Βασίλης/Θύμιος. */
    if (w === 'team') { const ids = (st.views.team || []).concat([S.boot.me.id]); return ids.includes(h); }
    if (w === 'users') { const ids = cfg().users || []; return !ids.length || ids.includes(h); }
    return true;
  };
  /* Στο ΔΕΝΤΡΟ (16/10/2026): τα φίλτρα κρίνουν τις εργασίες· κάθε εργασία που περνά φέρνει ΜΑΖΙ της
     όλες τις υποεργασίες της (και όσες ήρθαν μόνο λόγω γονικής — viaParent), όπως στο GoodDay. */
  const filtered = () => {
    const base = D.tasks.filter(t => !t.viaParent && whoOk(t) && matchQ(t) && cfg().rules.every(r => lvTest(r, t))
      && !(cfg().subs === 'hide' && t.parent));
    if (cfg().subs !== 'nest') { return base; }
    const shown = new Set(base.map(t => t.id)), out = base.slice();
    for (let lv = 0, more = true; more && lv < 4; lv++) {
      more = false;
      D.tasks.forEach(t => { if (!shown.has(t.id) && t.parent && shown.has(+t.parent)) { shown.add(t.id); out.push(t); more = true; } });
    }
    return out;
  };
  const cmp = (a, b, f) => {
    const F = LV_FIELDS[f];
    if (F.rank) { return F.rank(a) - F.rank(b); }
    const x = F.val(a), y = F.val(b);
    if (F.kind === 'num' || F.kind === 'bool') { return (+x) - (+y); }
    if (F.kind === 'date') { if (!x && !y) { return 0; } if (!x) { return 1; } if (!y) { return -1; } return x < y ? -1 : x > y ? 1 : 0; }
    return String(x).localeCompare(String(y), 'el');
  };
  const sorted = list => {
    const keys = cfg().sort.length ? cfg().sort : [{f: 'id', d: 'desc'}];
    return list.slice().sort((a, b) => {
      for (const k of keys) {
        let r = cmp(a, b, k.f);
        /* κενές ημερομηνίες πάντα στο τέλος, όποια κι αν είναι η κατεύθυνση */
        if (LV_FIELDS[k.f].kind === 'date' && (!LV_FIELDS[k.f].val(a) || !LV_FIELDS[k.f].val(b))) { if (r) { return r; } continue; }
        if (k.d === 'desc') { r = -r; }
        if (r) { return r; }
      }
      return 0;
    });
  };

  /* ── απόδοση ── */
  const PAGE = 50;
  /* (16/10/2026) Κάθε αλλαγή του view (πάνελ, φίλτρα, ταξινόμηση) ταιριάζει πάνω στο υπάρχον DOM
     αντί να το ξαναγράφει: χωρίς αναβόσβημα, ίδιο scroll — φαίνεται ΜΟΝΟ η αλλαγή. */
  const put = (el, html) => cnpPut(el, html, {morph: 1});
  const cell = (k, t) => {
    const over = t.due && t.due < today() && !t.done;
    switch (k) {
      case 'id': return `<span class="tk-idc" title="Αριθμός εργασίας">#${t.id}</span>`;
      case 'title': return `${lvRun(t)}<b class="lv-ti">${esc(t.title)}</b>${t.ticket ? `<span class="tk-flag tk-flag-tk" title="Από ticket">${I.ticket} ticket</span>` : ''}${t.isOffer ? `<span class="tk-flag tk-flag-of" title="Αφορά προσφορά">${I.doc} προσφορά</span>` : ''}`;
      case 'running': return (t.running || []).map(r => `<span class="tk-run" title="Τρέχει χρονόμετρο τώρα: ${esc(adminName(r.id))} από ${esc(String(r.since).slice(11, 16))}">▶ ${esc(adminName(r.id).split(' ')[0])} <small>${esc(String(r.since).slice(11, 16))}</small></span>`).join('');
      case 'holder': { const h = cnpHolder(t); return h ? `${t.ball ? `<span class="ball ${t.ball === S.boot.me.id ? 'me' : ''}" title="Η μπάλα">⚡${esc(adminIni(t.ball))}</span>` : ''}<span class="mut">${esc(adminName(h))}</span>` : '<span class="mut">χωρίς χειριστή</span>'; }
      case 'assignee': return t.assignee ? `<span class="mut" title="Ανάθεση">${esc(adminName(t.assignee))}</span>` : '';
      case 'project': return `<span class="kb-tag" style="background:${t.pcolor}18;color:${t.pcolor}">${esc(t.pname || 'Χωρίς έργο')}</span>`;
      case 'client': return t.clientName ? `<span class="kb-tag kb-tag-mut" title="Πελάτης">${esc(t.clientName)}</span>` : '';
      case 'status': return window.CNP.stPick(t);   // κλικ = αλλαγή κατάστασης επί τόπου
      /* (16/10/2026) εικονίδιο + όνομα, ή «μόνο εικονίδιο» (το όνομα στο hover) για περισσότερο χώρο */
      case 'prio': return window.CNP.cnpPrioIcon(t.prio, {show: cfg().prioShow});
      case 'type': return t.type ? window.CNP.cnpTypeIcon(t.type, {show: cfg().typeShow}) : '';
      case 'due': return t.due ? `<span class="${over ? 'kb-tag' : 'mut'}" ${over ? 'style="background:#e2515f18;color:#e2515f"' : ''} title="Λήξη">${dShort(t.due)}</span>` : '';
      case 'created': return t.createdAt ? `<span class="mut" title="Δημιουργήθηκε">📅 ${dShort(String(t.createdAt).slice(0, 10))}</span>` : '';
      case 'done': return t.doneAt ? `<span class="mut" title="Ολοκληρώθηκε">✔ ${dShort(String(t.doneAt).slice(0, 10))}</span>` : '';
      case 'mins': return t.mins ? `<span class="mut" title="Καταγεγραμμένος χρόνος">${fmtMin(t.mins)}</span>` : '';
      /* Κλικ στον αριθμό = ανοίγει το ticket (όχι την εργασία)· χειροκίνητος αριθμός χωρίς σύνδεση = απλό κείμενο. */
      case 'tkno': return t.ticketNo ? (t.ticket
        ? `<button type="button" class="lv-tkno" data-lvtk="${t.ticket}" title="Άνοιγμα ticket #${esc(t.ticketNo)}">${I.ticket} #${esc(t.ticketNo)}</button>`
        : `<span class="mut" title="Ticket παλιάς πλατφόρμας">#${esc(t.ticketNo)}</span>`) : '';
      case 'creator': return t.creator ? `<span class="mut" title="Δημιουργός: ${esc(adminName(t.creator))}">${esc(adminName(t.creator))}</span>` : '';
      case 'ball': return t.ball ? `<span class="ball ${t.ball === S.boot.me.id ? 'me' : ''}" title="Η μπάλα σε ${esc(adminName(t.ball))}">⚡${esc(adminIni(t.ball))}</span>` : '';
      case 'dept': { const dn = LV_FIELDS.dept.val(t); return t.dept ? `<span class="kb-tag kb-tag-mut" title="Department">${esc(dn)}</span>` : ''; }
      case 'start': return t.start ? `<span class="mut" title="Έναρξη">▸ ${dShort(String(t.start).slice(0, 10))}</span>` : '';
      case 'sched': { const sd = t.sched ? String(t.sched).slice(0, 10) : ''; const sl = sd && sd < today() && !t.done;
        return sd ? `<span class="${sl ? 'kb-tag' : 'mut'}" ${sl ? 'style="background:#e2515f18;color:#e2515f"' : ''} title="Deadline">⚑ ${dShort(sd)}</span>` : ''; }
      case 'est': return t.est ? `<span class="mut" title="Εκτίμηση">⏱ ${fmtMin(+t.est)}</span>` : '';
      case 'progress': { if (!t.est) { return ''; } const pc = LV_FIELDS.progress.val(t), cl = pc > 100 ? '#e2515f' : pc >= 80 ? '#eba63c' : '#16a26a';
        return `<span class="lv-prog" title="Χρόνος ${fmtMin(+t.mins || 0)} από ${fmtMin(+t.est)}"><s><i style="width:${Math.min(100, pc)}%;background:${cl}"></i></s><b>${pc}%</b></span>`; }
    }
    return E.cell ? E.cell(k, t, cfg()) : '';   // πεδία της οθόνης (π.χ. «Τι έγινε» στα Εισερχόμενα)
  };
  /* ☑ Επιλογή (11/12/2026): κουτάκι ανά γραμμή για μαζική μεταφορά σε έργο — μόνο στη Λίστα εργασιών. */
  const dh = t => (st.pickOn && t ? `<input type="checkbox" class="lv-pick" data-pick="${t.id}" title="Επιλογή"${st.pick.has(t.id) ? ' checked' : ''}>` : '') + (E.drag ? LV_DH : '');
  const leadOf = t => E.lead ? E.lead(t) : '';
  /* Χρωματική κωδικοποίηση γραμμής (αριστερή μπάρα): προτεραιότητα / κατάσταση / έργο / προθεσμία. */
  const rowColor = t => {
    const k = cfg().color;
    if (k === 'none') { return ''; }
    const c0 = k === 'prio' ? lvPrioCol(t.prio) : k === 'status' ? (statusOf(t.status).color || '#8595ac') : k === 'project' ? (t.pcolor || '#8595ac') : lvDueB(t)[2];
    return c0;
  };
  /* Δέντρο υποεργασιών (16/10/2026, όπως το GoodDay, ως 3 επίπεδα): κάθε γονική με ⊞/⊟ και πλήθος·
     τα παιδιά φαίνονται κάτω της με εσοχή όταν την ανοίξεις. Παιδί χωρίς τη γονική του στο ίδιο
     σύνολο (π.χ. άλλη ομάδα) εμφανίζεται κανονικά. Το τι είναι ανοιχτό θυμάται ανά view. */
  const nestRows = rows => {
    if (cfg().subs !== 'nest') { return rows; }
    const ids = new Set(rows.map(t => t.id)), kids = new Map(), top = [];
    rows.forEach(t => { if (t.parent && ids.has(t.parent)) { if (!kids.has(t.parent)) { kids.set(t.parent, []); } kids.get(t.parent).push(t); } else { top.push(t); } });
    const out = [];
    const add = (t, lvl) => {
      const ch = kids.get(t.id) || [], open = st.openSubs.has(t.id);
      out.push(Object.assign({}, t, {_lvl: lvl, _sub: lvl > 0 ? 1 : 0, _kids: ch.length, _open: open}));
      if (open && lvl < 2) { ch.forEach(c => add(c, lvl + 1)); }
    };
    top.forEach(t => add(t, 0));
    return out;
  };
  const treeLead = t => `${t._lvl ? `<span class="lv-ind" style="width:${t._lvl * 18}px"></span>` : ''}${t._kids
    ? `<button type="button" class="lv-tg" data-lvtg="${t.id}" title="${t._open ? 'Σύμπτυξη' : 'Ανάπτυξη'} υποεργασιών" aria-expanded="${t._open ? 'true' : 'false'}">${t._open ? '⊟' : '⊞'}</button>`
    : (cfg().subs === 'nest' ? '<span class="lv-tg0"></span>' : '')}`;
  /* ⛓ N = όσες φαίνονται κάτω της· «+K ✔» = ολοκληρωμένες που κρύβει το «Ανοιχτά» (σύνολο από τον server). */
  const kidsBadge = t => {
    const all = +t.kidsN || 0, shown = t._kids || 0, hid = Math.max(0, all - shown);
    if (!all && !shown) { return ''; }
    const tip = `${shown} υποεργασίες εδώ` + (all ? ` · σύνολο ${all} (${+t.kidsDone || 0} ολοκληρωμένες)` : '') + (hid ? ` · ${hid} δεν φαίνονται (κλειστές / εκτός φίλτρου)` : '');
    return `<span class="lv-subn${shown ? '' : ' lv-subn0'}" title="${tip}">⛓ ${shown || all}${shown && hid ? ` <small>+${hid} ✔</small>` : (!shown ? ' ✔' : '')}</span>`;
  };
  const rowList = t => {
    const cols = cfg().cols;
    const lead = cols.filter(k => k === 'id' || k === 'title').map(k => cell(k, t)).join('');
    const meta = cols.filter(k => k !== 'id' && k !== 'title').map(k => cell(k, t)).join('');
    const rc = rowColor(t);
    return `<div class="kb-item kb-trow${t._sub ? ' lv-sub' : ''}${E.rowCls ? E.rowCls(t) : ''}" data-task="${t.id}"${rc ? ` style="box-shadow:inset 3px 0 0 ${rc}"` : ''}>
      ${dh(t)}${leadOf(t)}${treeLead(t)}${cfg().cols.includes('prio') || !+t.prio ? '' : window.CNP.cnpPrioIcon(t.prio)}${lead}${kidsBadge(t)}
      <span class="kb-sum-meta">${meta}</span></div>`;
  };
  const sortMark = k => { const i = cfg().sort.findIndex(x => x.f === k); return i < 0 ? '' : `<span class="lv-sm">${cfg().sort[i].d === 'desc' ? '↓' : '↑'}${cfg().sort.length > 1 ? i + 1 : ''}</span>`; };
  const icoCol = k => (k === 'prio' && cfg().prioShow === 'icon') || (k === 'type' && cfg().typeShow === 'icon');
  /* Πλάτη στηλών: ό,τι όρισε ο χρήστης, αλλιώς προεπιλογή (στενή όταν δείχνει μόνο εικονίδιο). */
  const colW = k => k === 'title' ? 0 : (cfg().widths[k] || (icoCol(k) ? 46 : LV_W[k] || 120)) + (st.pickOn && k === cfg().cols[0] ? 24 : 0);   // ☑ χωράει το κουτάκι
  const colsHtml = () => `<colgroup>${cfg().cols.map(k => `<col data-c="${k}"${colW(k) ? ` style="width:${colW(k)}px"` : ''}>`).join('')}</colgroup>`;
  const tblMin = () => cfg().cols.reduce((a, k) => a + (k === 'title' ? 280 : colW(k)), 0);
  const theadHtml = () => `<thead><tr>${cfg().cols.map(k =>
      `<th data-lvsort="${k}" data-thc="${k}" draggable="true" class="lv-th-${k}" title="${esc(LV_FIELDS[k].label)} — κλικ: ταξινόμηση μόνο με αυτή · Shift+κλικ: ως επόμενο κριτήριο · σύρε την κεφαλίδα για σειρά, το δεξί άκρο για πλάτος">${k === 'title' ? thTools() : ''}${icoCol(k) ? (k === 'prio' ? '⚑' : '◆') : esc(LV_FIELDS[k].label)}${sortMark(k)}<span class="lv-rz" data-lvrz="${k}" title="Σύρε για πλάτος · διπλό κλικ: προεπιλογή"></span></th>`).join('')}</tr></thead>`;
  /* ⊟/⊞ για ΟΛΑ (ομάδες + υποεργασίες) μέσα στην κεφαλίδα, όπως στο GoodDay */
  const thTools = () => (cfg().groups.length || cfg().subs === 'nest')
    ? `<span class="lv-thx"><button type="button" data-lvact="collapse" title="Σύμπτυξη όλων — ομάδες και υποεργασίες">⊟</button><button type="button" data-lvact="expand" title="Ανάπτυξη όλων — ομάδες και υποεργασίες">⊞</button></span>` : '';
  const trRow = t => { const rc = rowColor(t); return `<tr class="lv-tr${t._sub ? ' lv-sub' : ''}${E.rowCls ? E.rowCls(t) : ''}" data-task="${t.id}"${rc ? ` style="box-shadow:inset 3px 0 0 ${rc}"` : ''}>${cfg().cols.map((k, i) => `<td class="lv-td-${k}">${i ? '' : dh(t) + leadOf(t)}${k === 'title' ? `<span class="lv-tcell">${treeLead(t)}${cell(k, t)}${kidsBadge(t)}</span>` : cell(k, t)}</td>`).join('')}</tr>`; };
  const tblOpen = extra => `<div class="lv-tw" data-keep-style="1"><table class="lv-tbl lv-fx${extra || ''}" style="min-width:${tblMin()}px">${colsHtml()}${theadHtml()}`;
  const tableHtml = rows => `${tblOpen()}<tbody>${rows.map(trRow).join('')}</tbody></table></div>`;
  /* Πίνακας ΜΕ ομάδες (16/10/2026, όπως το GoodDay): ΕΝΑΣ πίνακας, μία κεφαλίδα, οι ομάδες ως
     γραμμές μέσα του (εσοχή ανά επίπεδο, χρώμα, πλήθος, σύμπτυξη) — οι στήλες ευθυγραμμίζονται. */
  const tableGrouped = list => {
    const N = cfg().cols.length;
    let body = '';
    const walk = (rows, levels, path, depth) => {
      if (!levels.length) {
        const all = nestRows(rows), key = path || 'root', n = st.more[key] || PAGE;
        body += all.slice(0, n).map(trRow).join('');
        if (all.length > n) { body += `<tr class="lv-mrow" data-key="m:${esc(key)}"><td colspan="${N}"><button type="button" class="lv-more" data-lvmore="${esc(key)}">Δείξε ακόμη ${Math.min(all.length - n, PAGE)} από ${all.length - n}</button></td></tr>`; }
        return;
      }
      const g = levels[0];
      buckets(rows, g).forEach(([k, o]) => {
        const p = (path ? path + '|' : '') + g + '=' + k, closed = st.closed.has(p);
        body += `<tr class="lv-grow lv-d${Math.min(depth, 4)}" data-lgrp="${esc(p)}" data-key="g:${esc(p)}"><td colspan="${N}">
          <span class="lv-gi" style="padding-left:${depth * 20}px"><span class="kb-gchev ${closed ? '' : 'open'}">${I.chev}</span>
          <span class="lv-gdot" style="background:${esc(o.col)}"></span><span class="lv-gl">${esc(LV_FIELDS[g].label)}:</span> ${grpIcon(g, o)}<b>${esc(k)}</b>
          <span class="kb-n">${o.rows.length}</span>${runN(o.rows) ? `<span class="tk-run" title="Τρέχουν τώρα">▶ ${runN(o.rows)}</span>` : ''}</span></td></tr>`;
        if (!closed) { walk(o.rows, levels.slice(1), p, depth + 1); }
      });
    };
    walk(list, cfg().groups, '', 0);
    return `${tblOpen(' lv-tblg')}<tbody>${body}</tbody></table></div>`;
  };
  const leaf = (rows, path) => {
    rows = nestRows(rows);
    const n = st.more[path] || PAGE, shown = rows.slice(0, n), rest = rows.length - shown.length;
    const body = cfg().display === 'table' ? tableHtml(shown) : shown.map(rowList).join('');
    return body + (rest > 0 ? `<button type="button" class="lv-more" data-lvmore="${esc(path)}">Δείξε ακόμη ${Math.min(rest, PAGE)} από ${rest}</button>` : '');
  };
  const runN = rows => rows.filter(t => (t.running || []).length).length;
  /* εικονίδιο στη γραμμή ομάδας όταν η ομαδοποίηση είναι ανά προτεραιότητα ή τύπο */
  const grpIcon = (g, o) => { const t0 = (o.rows || [])[0]; if (!t0) { return ''; }
    if (g === 'prio') { return `<span class="lv-gl-ic">${window.CNP.cnpPrioIcon(t0.prio)}</span>`; }
    if (g === 'type' && t0.type) { return `<span class="lv-gl-ic">${window.CNP.cnpTypeIcon(t0.type)}</span>`; }
    return ''; };
  /* (16/10/2026) Στο δέντρο, η υποεργασία μπαίνει στην ομάδα της ΚΟΡΥΦΑΙΑΣ γονικής της (αν φαίνεται κι
     εκείνη) — αλλιώς με άλλη κατάσταση/χειριστή θα έμενε σε άλλη ομάδα, μακριά από τη γονική. */
  const rootOf = new Map();
  const setRoots = list => {
    rootOf.clear(); if (cfg().subs !== 'nest') { return; }
    const by = new Map(list.map(t => [t.id, t]));
    list.forEach(t => { let r = t, n = 0; while (r.parent && by.has(+r.parent) && n++ < 5) { r = by.get(+r.parent); } if (r !== t) { rootOf.set(t.id, r); } });
  };
  const buckets = (rows, g) => {
    const F = LV_FIELDS[g], m = new Map();
    rows.forEach(t0 => { const t = rootOf.get(t0.id) || t0; const k = F.kind === 'bool' ? (F.val(t) ? 'Ναι' : 'Όχι') : String(F.val(t)); if (!m.has(k)) { m.set(k, {col: F.color ? F.color(t) : '#8595ac', rank: F.rank ? F.rank(t) : 0, rows: []}); } m.get(k).rows.push(t0); });
    return [...m.entries()].sort(([a, x], [b, y]) => (x.rank - y.rank) || ((a === F.none) - (b === F.none)) || a.localeCompare(b, 'el'));
  };
  const groupsHtml = (rows, levels, path, depth) => {
    if (!levels.length) { return leaf(rows, path || 'root'); }
    const g = levels[0];
    return buckets(rows, g).map(([k, o]) => {
      const p = (path ? path + '|' : '') + g + '=' + k;
      const closed = st.closed.has(p);
      return `<div class="lv-g lv-d${Math.min(depth, 4)}" data-key="g:${esc(p)}">
        <div class="card-h kb-ghead lv-gh" data-lgrp="${esc(p)}" style="--lvc:${esc(o.col)}">
          <span class="kb-gbar" style="background:${esc(o.col)}"></span><span class="lv-gl">${esc(LV_FIELDS[g].label)}:</span> ${grpIcon(g, o)}${esc(k)}
          <span class="kb-n">${o.rows.length}</span>${runN(o.rows) ? `<span class="tk-run" title="Τρέχουν τώρα">▶ ${runN(o.rows)}</span>` : ''}<span style="flex:1"></span>
          <span class="kb-gchev ${closed ? '' : 'open'}">${I.chev}</span></div>
        <div class="lv-gb" ${closed ? 'style="display:none"' : ''}>${closed ? '' : groupsHtml(o.rows, levels.slice(1), p, depth + 1)}</div></div>`;
    }).join('');
  };
  const boardHtml = rows => `<div class="lv-board">${(S.boot.statuses || []).map(s => {
      const col = rows.filter(t => +t.status === s.id);
      if (!col.length && s.done) { return ''; }
      return `<div class="lv-bcol" data-key="b:${s.id}"><div class="lv-bh" style="border-color:${s.color}">${esc(s.title)} <span class="kb-n">${col.length}</span></div>
        ${col.slice(0, st.more['b' + s.id] || PAGE).map(t => `<div class="lv-card" data-task="${t.id}">
          <div class="lv-card-t">${lvRun(t)}${window.CNP.cnpPrioIcon(t.prio)}${t.type ? window.CNP.cnpTypeIcon(t.type) : ''}<span class="tk-idc">#${t.id}</span> ${esc(t.title)}</div>
          <div class="lv-card-m">${['holder', 'client', 'due'].filter(k => cfg().cols.includes(k) || k === 'holder').map(k => cell(k, t)).join('')}</div></div>`).join('')}
        ${col.length > (st.more['b' + s.id] || PAGE) ? `<button type="button" class="lv-more" data-lvmore="b${s.id}">Δείξε ακόμη</button>` : ''}</div>`;
    }).join('')}</div>`;

  const renderRes = () => {
    const el = $('#lRes'); if (!el) { return; }
    const list = sorted(filtered());
    setRoots(list);
    if (!list.length) {
      if (E.empty) { put(el, E.empty(D.tasks.length)); return; }
      put(el, `<div class="card"><div class="empty" style="padding:40px"><div class="big">${I.list}</div>
        <b style="color:var(--ink);font-size:15px">${D.tasks.length ? 'Καμία εργασία με αυτά τα φίλτρα' : 'Καμία εργασία ακόμη'}</b>
        <div class="mut" style="font-size:12.5px;margin-top:6px">${D.tasks.length ? 'Βγάλε κάποιο φίλτρο ή άλλαξε view.' : 'Ξεκίνα με «Νέο task».'}</div></div></div>`);
      return;
    }
    const cls = 'lv-res lv-' + cfg().display + ' lv-ent-' + E.key + (cfg().density === 'compact' ? ' lv-compact' : '');
    if (cfg().display === 'board') { put(el, `<div class="${cls}">${boardHtml(list)}</div>`); return; }
    if (cfg().display === 'table' && cfg().groups.length) { put(el, `<div class="${cls}"><div class="card lv-gwrap">${tableGrouped(list)}</div></div>`); lvFit(); return; }
    const inner = cfg().groups.length ? groupsHtml(list, cfg().groups, '', 0) : `<div class="card kb-group"><div class="card-b kb-gbody">${leaf(list, 'root')}</div></div>`;
    put(el, `<div class="${cls}">${cfg().groups.length ? `<div class="card lv-gwrap">${inner}</div>` : inner}</div>`);
    lvFit();
  };

  const sumTxt = () => {
    const c0 = cfg();
    return [
      c0.groups.length ? 'Ομαδοποίηση: ' + c0.groups.map(g => LV_FIELDS[g].label).join(' → ') : 'Χωρίς ομαδοποίηση',
      c0.sort.length ? 'Ταξινόμηση: ' + c0.sort.map(x => LV_FIELDS[x.f].label + (x.d === 'desc' ? ' ↓' : ' ↑')).join(', ') : '',
      'Στήλες: ' + c0.cols.length,
      'Εμφάνιση: ' + ({list: 'λίστα', table: 'πίνακας', board: 'board'})[c0.display] + (c0.density === 'compact' ? ', συμπτυγμένη' : '')].filter(Boolean).join(' · ');
  };
  const whoLbl = () => ({mine: 'Δικά μου', team: 'Η ομάδα μου', all: 'Όλα όσα βλέπω'})[cfg().who]
    || ((cfg().users || []).length ? (cfg().users.length === 1 ? adminName(cfg().users[0]) : cfg().users.length + ' άτομα') : 'Επιλεγμένοι');
  const viewKey = () => st.view ? (st.view.kind === 'v' ? 'v:' + st.view.id : 'p:' + st.view.id) : '';
  const pinOf = () => (st.views.pins || []).find(x => x.k === viewKey()) || null;
  const renderTop = () => {
    const v = st.view || {}, mod = modified();
    const n = D.tasks.length ? filtered().length : 0;
    put($('#lvTop'), `
    <div class="fbar">
      ${fChip('Αναζήτηση', `<input class="fchip-s" id="lfQ" value="${esc(cfg().q || '')}" placeholder="τίτλο, project, χειριστή, #αριθμό…" style="width:180px">`, !!cfg().q, '')}
      <div class="lv-vsel"><button type="button" class="fchip lv-vbtn" id="lvViews" title="Αλλαγή view">${I.pin} <b>${esc(v.name || 'View')}</b>${v.scope === 'public' ? ' <span class="lv-pub" title="Δημόσιο">🌐</span>' : ''} ▾</button></div>
      ${mod ? `<span class="lv-mod" title="Άλλαξες το view χωρίς να το αποθηκεύσεις">● τροποποιημένο</span>
        ${v.kind === 'v' && v.canEdit ? '<button type="button" class="fchip" data-lvact="save">Αποθήκευση</button>' : ''}
        <button type="button" class="fchip" data-lvact="saveas">Αποθήκευση ως νέο</button>
        <button type="button" class="fchip" data-lvact="reset">Επαναφορά</button>` : ''}
      ${E.who ? `<button type="button" class="fchip fchip-b${cfg().open ? ' on' : ''}" data-lvtog="open">${cfg().open ? '✓ ' : ''}Ανοιχτά</button>
      <button type="button" class="fchip fchip-b on lv-who" data-lvact="who" title="Ποιανού εργασίες: δικές μου, της ομάδας μου, συγκεκριμένων ανθρώπων ή όλες όσες βλέπω">👥 ${esc(whoLbl())} ▾</button>` : ''}
      ${cfg().rules.filter(r => !r.qk).map(r => { const i = cfg().rules.indexOf(r); return `<span class="fchip on lv-rchip" data-lvrule="${i}" title="Κλικ για αλλαγή">${esc(lvRuleText(r))}<span class="fchip-x" data-lvrx="${i}" title="Αφαίρεση">✕</span></span>`; }).join('')}
      <button type="button" class="fchip" data-lvact="builder" title="Φίλτρα, ομαδοποίηση, ταξινόμηση, στήλες, εμφάνιση">⚙ Ρύθμιση view</button>
      <span class="lv-dsw" role="group" aria-label="Εμφάνιση">${[['list', '☰', 'Λίστα'], ['table', '▦', 'Πίνακας — στήλες με τίτλους, πλάτη, σειρά'], ['board', '▥', 'Board']].map(([k, ic, l]) => `<button type="button" class="fchip${cfg().display === k ? ' on' : ''}" data-lvdisp="${k}" title="${l}">${ic} ${l.split(' ')[0]}</button>`).join('')}</span>
      <span class="fbar-sp"></span>
      <span class="fbar-note">${n} ${E.noun}</span>
      ${cfg().display !== 'board' ? `<button class="fchip" data-lvact="collapse" title="Σύμπτυξη όλων — ομάδες και υποεργασίες">⊟</button><button class="fchip" data-lvact="expand" title="Ανάπτυξη όλων — ομάδες και υποεργασίες">⊞</button>` : ''}
      ${E.pins ? `<button class="fchip${pinOf() ? ' on' : ''}" data-lvact="pin" title="${pinOf() ? 'Καρφιτσωμένο ως «' + esc(pinOf().label) + '» — κλικ για αλλαγή' : 'Καρφίτσωσε αυτό το view στο μενού ή στην αρχική'}">📌</button>` : ''}
      ${E.drag ? `<button class="fchip${st.pickOn ? ' on' : ''}" data-lvact="pick" title="Επιλογή εργασιών για μαζική ενέργεια — π.χ. μεταφορά σε (νέο) έργο">☑ Επιλογή</button>` : ''}
      <button class="fchip" data-lvact="csv">${I.download} CSV</button>
      <button class="fchip" data-lvact="pdf" title="Εκτύπωση / αποθήκευση ως PDF">PDF</button>
      ${E.mainBtn ? E.mainBtn() : `<button class="fchip fchip-go" data-lvact="new">${I.plus} Νέο task</button>`}
    </div>
    ${st.pickOn ? `<div class="lv-bulk"><b>${st.pick.size}</b> επιλεγμένες
      <button type="button" class="fchip" data-lvact="pickall" title="Όλες όσες φαίνονται με τα τωρινά φίλτρα">Όλες οι ορατές</button>
      <button type="button" class="fchip" data-lvact="picknone">Καμία</button>
      <button type="button" class="fchip fchip-go" data-lvact="pickmove"${st.pick.size ? '' : ' disabled'}>📁 Μεταφορά σε έργο…</button>
      <span class="fbar-sp"></span><button type="button" class="fchip" data-lvact="pick" title="Τέλος επιλογής">✕</button></div>` : ''}
    <div class="lv-quick"${LV_QUICK.length ? '' : ' hidden'}><span class="mut">Γρήγορα:</span>${LV_QUICK.map(x => `<button type="button" class="fchip fchip-b${cfg().rules.some(r => r.qk === x.k) ? ' on' : ''}" data-lvq="${x.k}">${esc(x.label)}</button>`).join('')}</div>
    <div class="lv-sum" data-lvact="builder" title="Κλικ για ρύθμιση">${esc(sumTxt())}</div>`);
  };
  const render = () => { renderTop(); renderRes(); };

  /* ── server: ό,τι ΔΕΝ γίνεται στον browser (ανοιχτά/κλειστά, εύρος δημιουργίας/ολοκλήρωσης) ── */
  const load = async () => {
    const rr = cfg().rules;
    const cr = rr.find(r => r.f === 'created' && r.op === 'range'), dr = rr.find(r => r.f === 'done' && r.op === 'range');
    const wantDone = !!dr || rr.some(r => r.f === 'done' && r.op !== 'empty');
    const qs = ['open=' + (wantDone ? 0 : (cfg().open ? 1 : 0)), 'mine=0', 'kids=' + (cfg().subs === 'nest' ? 1 : 0),
      'created_from=' + encodeURIComponent(cr ? cr.val.from || '' : ''), 'created_to=' + encodeURIComponent(cr ? cr.val.to || '' : ''),
      'done_from=' + encodeURIComponent(dr ? dr.val.from || '' : ''), 'done_to=' + encodeURIComponent(dr ? dr.val.to || '' : '')].join('&');
    const nd = await E.fetch(qs).catch(() => null);
    if (!nd) { if (window._cnpSilent) { return; } D = {tasks: []}; render(); return; }   // σιωπηλά στην αυτόματη ανανέωση
    /* ΔΙΚΕΣ ΜΟΥ αλλαγές που μόλις έγιναν (σύρσιμο): αν ο server στείλει παλιότερη εικόνα της
       εργασίας (updatedAt πριν την αλλαγή μου), κρατάμε τη δική μου — να μη «γυρίσει» πίσω. */
    const now0 = Date.now();
    Object.keys(st.pending || {}).forEach(id => {
      const pd = st.pending[id], t = nd.tasks.find(x => x.id === +id);
      if (!t || now0 - pd.at > 60000) { delete st.pending[id]; return; }
      const srvAt = t.updatedAt ? new Date(String(t.updatedAt).replace(' ', 'T')).getTime() : 0;
      if (srvAt && srvAt >= pd.at - 1500) { delete st.pending[id]; return; }   // ο server έφτασε την αλλαγή μου
      Object.assign(t, pd.fields);
    });
    const sig = qs + '#' + JSON.stringify(nd.tasks);
    if (window._cnpSilent && sig === RR._sig) { return; }   // ίδια δεδομένα → καμία αλλαγή
    RR._sig = sig;
    D = RR._D = nd;
    render();
    if (E.loaded) { E.loaded(nd); }
  };
  RR._reload = load;
  let lastQs = '';
  const apply = (refetch) => {
    const rr = cfg().rules;
    const key = cfg().open + '|' + (cfg().subs === 'nest' ? 1 : 0) + '|' + JSON.stringify(rr.filter(r => r.f === 'created' || r.f === 'done'));
    if (refetch || key !== lastQs) { lastQs = key; load(); } else { render(); }
  };

  /* ── μενού views ── */
  const viewsMenu = btn => {
    document.querySelectorAll('.lv-menu').forEach(x => x.remove());
    const m = document.createElement('div'); m.className = 'lv-menu';
    const dk = st.views.default || '';
    const item = (key, name, sub, opts) => `<div class="lv-mi${st.view && (st.view.kind + ':' + st.view.id) === key ? ' cur' : ''}" data-lvopen="${esc(key)}">
        <span class="lv-mn">${esc(name)}${sub ? ` <small class="mut">${esc(sub)}</small>` : ''}</span>
        <button type="button" class="lv-mb${dk === key ? ' on' : ''}" data-lvdef="${esc(key)}" title="${dk === key ? 'Προεπιλογή σου — κλικ για αφαίρεση' : 'Κάν’ το προεπιλογή μου'}">${dk === key ? '★' : '☆'}</button>
        ${opts && opts.copy ? `<button type="button" class="lv-mb" data-lvcopy="${esc(key)}" title="Αντιγραφή ως προσωπικό">⧉</button>` : ''}
        ${opts && opts.del ? `<button type="button" class="lv-mb" data-lvdel="${esc(key)}" title="Διαγραφή">✕</button>` : ''}</div>`;
    const scTxt = v => v.scope === 'public' ? '🌐 δημόσιο' : v.scope === 'team' ? '👥 ομάδα' : 'προσωπικό';
    const pinMark = key => (st.views.pins || []).some(x => x.k === key) ? ' 📌' : '';
    m.innerHTML = `<div class="lv-mh">Έτοιμα</div>${Object.entries(LV_PRESETS).filter(([, p]) => !p.lead || (st.views.team || []).length).map(([k, p]) => item('p:' + k, p.name + pinMark('p:' + k))).join('')}
      <div class="lv-mh">Τα views μου</div>${(st.views.mine || []).map(v => item('v:' + v.id, v.name + pinMark('v:' + v.id), scTxt(v), {del: 1})).join('')
        || '<div class="lv-me"><button type="button" class="btn btn-sm btn-p" data-lvnew="cur">Δημιούργησε το πρώτο σου view</button><div class="mut" style="margin-top:5px">από ό,τι βλέπεις τώρα</div></div>'}
      ${(st.views.public || []).length ? `<div class="lv-mh">Κοινόχρηστα</div>${st.views.public.map(v => item('v:' + v.id, v.name + pinMark('v:' + v.id), scTxt(v) + ' · από ' + v.ownerName, {copy: 1, del: v.canEdit})).join('')}` : ''}
      ${(st.views.templates || []).length ? `<div class="lv-mh">📐 Πρότυπα <small class="mut" style="text-transform:none;font-weight:400">— «Εγώ» = όποιος το ανοίγει</small></div>${st.views.templates.map(v => item('v:' + v.id, v.name, 'από ' + v.ownerName, {copy: 1, del: v.canEdit})).join('')}` : ''}
      <div class="lv-mf">
        <button type="button" class="lv-mnew" data-lvnew="cur" title="Αποθήκευσε ό,τι βλέπεις τώρα (με τις αλλαγές) ως νέο view">+ Νέο view</button>
        <button type="button" class="lv-mnew2" data-lvnew="blank" title="Ξεκίνα από τις βασικές ρυθμίσεις: χωρίς φίλτρα, με τις στήλες του συστήματος">νέο κενό</button></div>`;
    document.body.appendChild(m);
    const rc = btn.getBoundingClientRect();
    m.style.top = (rc.bottom + 6 + window.scrollY) + 'px'; m.style.left = Math.max(8, Math.min(rc.left, window.innerWidth - 330)) + 'px';
    const close = () => { m.remove(); document.removeEventListener('click', outside, true); };
    const outside = e => { if (!m.contains(e.target) && e.target !== btn) { close(); } };
    setTimeout(() => document.addEventListener('click', outside, true), 0);
    m.onclick = async e => {
      const nw = e.target.closest('[data-lvnew]');
      if (nw) { e.stopPropagation(); close(); saveAs({blank: nw.dataset.lvnew === 'blank'}); return; }
      const def = e.target.closest('[data-lvdef]'), cp = e.target.closest('[data-lvcopy]'), del = e.target.closest('[data-lvdel]'), op = e.target.closest('[data-lvopen]');
      if (def) {
        e.stopPropagation(); const k = def.dataset.lvdef, nk = st.views.default === k ? '' : k;
        await api('view_default', {entity: E.key, key: nk}).catch(er => toast(er.message, true));
        st.views.default = nk; toast(nk ? 'Θα ανοίγει αυτό το view' : 'Η προεπιλογή αφαιρέθηκε'); close(); viewsMenu(btn); return;
      }
      if (cp) {
        e.stopPropagation(); const v = allSaved().find(x => x.id === +cp.dataset.lvcopy.slice(2)); if (!v) { return; }
        const r = await api('view_save', {entity: E.key, name: (v.name + ' (αντίγραφο)').slice(0, 80), scope: 'mine', config: v.config}).catch(er => ({err: er.message}));
        if (r.err) { toast(r.err, true); return; }
        await loadViews(); openView('v', r.id); close(); toast('Αντιγράφηκε ως προσωπικό'); apply(true); return;
      }
      if (del) {
        e.stopPropagation(); const v = allSaved().find(x => x.id === +del.dataset.lvdel.slice(2)); if (!v) { return; }
        /* Το μενού ΚΡΥΒΕΤΑΙ όσο ρωτάμε (04/11/2026): είναι πάνω από τα παράθυρα και έκρυβε την ερώτηση. */
        m.style.visibility = 'hidden';
        if (!(await cnpConfirm('Διαγραφή του view «' + v.name + '»;' + (v.scope === 'public' ? '\n\nΕίναι δημόσιο — θα χαθεί και για τους συναδέλφους.' : ''), {ok: I.trash + ' Διαγραφή', danger: true}))) { m.style.visibility = ''; return; }
        const r = await api('view_del', {entity: E.key, id: v.id}).catch(er => ({err: er.message}));
        if (r.err) { toast(r.err, true); return; }
        await loadViews(); if (st.view && st.view.kind === 'v' && st.view.id === v.id) { openView('p', HOME); apply(true); } else { renderTop(); }
        close(); toast('Το view διαγράφηκε'); return;
      }
      if (op) {
        /* Πρώτα κλείνει το μενού, ΜΕΤΑ η ερώτηση — αλλιώς το μενού κάθεται πάνω της. */
        close();
        if (modified() && !(await cnpConfirm('Έχεις αλλαγές στο τρέχον view που δεν αποθηκεύτηκαν. Να χαθούν;', {ok: 'Ναι, άλλαξε view', cancel: 'Όχι'}))) { return; }
        const [kk, id] = op.dataset.lvopen.split(':'); openView(kk, id); apply(true);
      }
    };
  };
  /* ΕΝΑΣ διάλογος «Αποθήκευση ως…» για όλα τα σημεία: dropdown («+ Νέο view»), ρύθμιση
     view, κενό «Τα views μου», «Τροποποιημένο». Παίρνει ως βάση ό,τι βλέπεις ΤΩΡΑ (με τις
     αλλαγές)· {blank:1} ξεκινά από τις βασικές ρυθμίσεις. Το προηγούμενο view μένει όπως
     ήταν αποθηκευμένο. Enter = αποθήκευση, Esc = άκυρο, λάθη μέσα στον διάλογο. */
  const saveAs = (opts) => {
    opts = opts || {};
    const canPub = cnpCan('projects.board.edit');
    const cfgNew = opts.blank ? lvNorm({}, E) : lvClone(st.cfg);
    const sugg = opts.blank ? 'Νέο view' : ((st.view && st.view.name ? st.view.name : 'View') + (st.view && st.view.kind === 'v' && st.view.canEdit ? ' (αντίγραφο)' : ' — δικό μου')).slice(0, 80);
    document.querySelectorAll('.lv-saveas').forEach(x => x.remove());
    const ovl = document.createElement('div'); ovl.className = 'ovl show lv-saveas'; ovl.style.zIndex = 340;
    ovl.innerHTML = `<div class="pal-box" style="margin:14vh auto 0;max-width:440px" role="dialog" aria-label="Αποθήκευση ως νέο view"><div style="padding:20px 22px 18px">
      <b style="font-size:15.5px;color:var(--ink)">${I.pin} ${opts.blank ? 'Νέο κενό view' : 'Αποθήκευση ως…'}</b>
      <div class="mut" style="font-size:12px;margin-top:4px">${opts.blank ? 'Βασικές ρυθμίσεις: χωρίς φίλτρα, με τις στήλες του συστήματος.' : 'Με ό,τι βλέπεις τώρα — φίλτρα, ομαδοποίηση, ταξινόμηση, στήλες, εμφάνιση.'}</div>
      <label class="lbl" style="margin-top:12px">Όνομα</label><input class="inp" id="lvsN" maxlength="80" value="${esc(sugg)}">
      <div id="lvsE" class="mut" style="color:var(--bad);font-size:12px;margin-top:5px" hidden></div>
      <label class="lbl" style="margin-top:10px">Ορατότητα</label>
      <select class="inp" id="lvsS"><option value="mine" selected>Προσωπικό — μόνο εγώ</option>
        <option value="team">Ομάδα — όσοι είναι στις ομάδες μου</option>
        <option value="public" ${canPub ? '' : 'disabled'}>Δημόσιο — όλοι${canPub ? '' : ' (χρειάζεται «Board: επεξεργασία»)'}</option></select>
      <label style="display:flex;gap:7px;align-items:center;margin-top:10px;font-size:12.5px"><input type="checkbox" id="lvsT" ${opts.template ? 'checked' : ''}> 📐 Ως πρότυπο — ο καθένας το εφαρμόζει στα δικά του (τα φίλτρα «Εγώ» γίνονται ο ίδιος)</label>
      <label style="display:flex;gap:7px;align-items:center;margin-top:6px;font-size:12.5px"><input type="checkbox" id="lvsD"> Ορισμός ως προεπιλεγμένο μου</label>
      <label style="display:flex;gap:7px;align-items:center;margin-top:6px;font-size:12.5px"><input type="checkbox" id="lvsP"> 📌 Καρφίτσωμα στο μενού μου</label>
      <div style="display:flex;gap:9px;justify-content:flex-end;margin-top:14px"><button class="btn btn-o" id="lvsNo">Άκυρο</button><button class="btn btn-p" id="lvsGo">Αποθήκευση</button></div></div></div>`;
    document.body.appendChild(ovl);
    const nameEl = $('#lvsN', ovl), errEl = $('#lvsE', ovl);
    setTimeout(() => { nameEl.focus(); nameEl.select(); }, 30);
    const close = () => { ovl.remove(); document.removeEventListener('keydown', onKey, true); };
    const showErr = m => { errEl.hidden = false; errEl.textContent = m; nameEl.focus(); nameEl.select(); };
    const go = async () => {
      const name = nameEl.value.trim(), scope = $('#lvsS', ovl).value;
      if (!name) { showErr('Το όνομα δεν μπορεί να είναι κενό.'); return; }
      /* Διπλότυπο στην ίδια ενότητα — έλεγχος και εδώ (άμεσο μήνυμα) και στον server. */
      const pool = scope === 'public' ? allSaved().filter(v => v.scope === 'public') : allSaved().filter(v => v.owner === S.boot.me.id && v.scope === scope);
      if (pool.some(v => v.name.trim().toLowerCase() === name.toLowerCase())) { showErr('Υπάρχει ήδη view με αυτό το όνομα ' + (scope === 'public' ? 'στα δημόσια.' : 'στα δικά σου.')); return; }
      const b = $('#lvsGo', ovl); b.disabled = true;
      const r = await api('view_save', {entity: E.key, name, scope, config: cfgNew, template: $('#lvsT', ovl).checked ? 1 : 0}).catch(er => ({err: er.message}));
      b.disabled = false;
      if (r.err) { showErr(r.err); return; }
      if ($('#lvsD', ovl).checked) { await api('view_default', {entity: E.key, key: 'v:' + r.id}).catch(() => {}); }
      if ($('#lvsP', ovl).checked) {
        const pr = await api('view_pin', {key: 'v:' + r.id, label: name.slice(0, 40), menu: 1, home: 0}).catch(() => null);
        if (pr && pr.pins) { S.boot.viewPins = pr.pins; if (window.CNP.cnpRenderPins) { window.CNP.cnpRenderPins(); } }
      }
      close(); await loadViews(); openView('v', r.id);   // ανοίγει το νέο, χωρίς «τροποποιημένο»
      toast('Δημιουργήθηκε το view «' + name + '» — αυτό βλέπεις τώρα'); apply(true);
      if (typeof opts.after === 'function') { opts.after(); }
    };
    const onKey = e => {
      if (!document.body.contains(ovl)) { document.removeEventListener('keydown', onKey, true); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'Enter' && e.target === nameEl) { e.preventDefault(); go(); }
    };
    document.addEventListener('keydown', onKey, true);
    nameEl.oninput = () => { errEl.hidden = true; };
    $('#lvsNo', ovl).onclick = close;
    $('#lvsGo', ovl).onclick = go;
  };

  /* ── 👥 Ποιανού ── */
  const whoMenu = btn => {
    document.querySelectorAll('.lv-menu').forEach(x => x.remove());
    const m = document.createElement('div'); m.className = 'lv-menu lv-whom';
    const lead = (st.views.team || []).length > 0;
    const people = (S.boot.admins || []).filter(a => !a.disabled && !/support team|\bbot\b/i.test(a.name));
    const opt = (k, l, sub, dis) => `<div class="lv-mi${cfg().who === k ? ' cur' : ''}${dis ? ' dis' : ''}" data-who="${k}"${dis ? ' title="' + esc(dis) + '"' : ''}><span class="lv-mn">${l}${sub ? ` <small class="mut">${sub}</small>` : ''}</span></div>`;
    m.innerHTML = `<div class="lv-mh">Ποιανού εργασίες</div>
      ${opt('mine', 'Δικά μου', 'η μπάλα σε μένα — ή ανατεθειμένα χωρίς μπάλα')}
      ${opt('team', 'Η ομάδα μου', lead ? (st.views.team.length + ' μέλη + εγώ') : 'μόνο για επικεφαλής ομάδας', lead ? '' : 'Δεν είσαι επικεφαλής ομάδας')}
      ${opt('all', 'Όλα όσα βλέπω', 'ό,τι επιτρέπουν τα δικαιώματά μου')}
      ${opt('users', 'Συγκεκριμένοι…', 'διάλεξε ανθρώπους')}
      <div class="lv-whou"${cfg().who === 'users' ? '' : ' hidden'}><input class="inp" id="lvWhoQ" placeholder="Αναζήτηση (και greeklish)…">
        <div class="lv-whol">${people.map(a => `<label class="lv-chk${(cfg().users || []).includes(a.id) ? ' on' : ''}" data-nm="${esc(a.name)}"><input type="checkbox" data-whou="${a.id}" ${(cfg().users || []).includes(a.id) ? 'checked' : ''}>${esc(a.name)}</label>`).join('')}</div></div>`;
    document.body.appendChild(m);
    const rc = btn.getBoundingClientRect();
    m.style.top = (rc.bottom + 6 + window.scrollY) + 'px'; m.style.left = Math.max(8, Math.min(rc.left, window.innerWidth - 330)) + 'px';
    const close = () => { m.remove(); document.removeEventListener('click', outside, true); };
    const outside = e => { if (!m.contains(e.target) && e.target !== btn) { close(); } };
    setTimeout(() => document.addEventListener('click', outside, true), 0);
    const q = m.querySelector('#lvWhoQ');
    if (q) { q.oninput = () => m.querySelectorAll('.lv-whol label').forEach(l => { l.hidden = !cnpMatch(l.dataset.nm, q.value); }); }
    m.onclick = e => {
      const w = e.target.closest('[data-who]');
      if (w && !w.classList.contains('dis')) {
        cfg().who = w.dataset.who; cfg().mine = cfg().who === 'mine' ? 1 : 0;
        if (cfg().who === 'users') { m.querySelector('.lv-whou').hidden = false; m.querySelectorAll('[data-who]').forEach(x => x.classList.toggle('cur', x === w)); apply(); setTimeout(() => q && q.focus(), 0); return; }
        close(); apply(); return;
      }
    };
    m.onchange = e => {
      const cb = e.target.closest('[data-whou]'); if (!cb) { return; }
      const id = +cb.dataset.whou; const u = new Set(cfg().users || []);
      if (cb.checked) { u.add(id); } else { u.delete(id); }
      cfg().users = [...u]; cb.parentNode.classList.toggle('on', cb.checked); apply();
    };
  };
  /* ── 📌 Καρφίτσωμα στο μενού / στην αρχική, με δικό σου όνομα ── */
  const pinDialog = () => {
    if (!st.view) { return; }
    if (modified() && st.view.kind === 'v' && st.view.canEdit) { toast('Αποθήκευσε πρώτα τις αλλαγές — το καρφίτσωμα ανοίγει το αποθηκευμένο view', true); }
    const cur = pinOf(), key = viewKey();
    document.querySelectorAll('.lv-saveas').forEach(x => x.remove());
    const ovl = document.createElement('div'); ovl.className = 'ovl show lv-saveas'; ovl.style.zIndex = 340;
    ovl.innerHTML = `<div class="pal-box" style="margin:16vh auto 0;max-width:420px" role="dialog" data-cnp-dlg="1"><div style="padding:20px 22px 18px">
      <b style="font-size:15.5px;color:var(--ink)">📌 Καρφίτσωμα view</b>
      <div class="mut" style="font-size:12px;margin-top:4px">«${esc(st.view.name)}» — ανοίγει με ένα κλικ, πάντα με τις αποθηκευμένες ρυθμίσεις του.</div>
      <label class="lbl" style="margin-top:12px">Όνομα στο μενού</label><input class="inp" id="lvpN" maxlength="40" value="${esc(cur ? cur.label : st.view.name)}">
      <label style="display:flex;gap:7px;align-items:center;margin-top:10px;font-size:13px"><input type="checkbox" id="lvpM" ${!cur || cur.menu ? 'checked' : ''}> Στο μενού (Τα δικά μου → 📌 Τα views μου)</label>
      <label style="display:flex;gap:7px;align-items:center;margin-top:6px;font-size:13px"><input type="checkbox" id="lvpH" ${cur && cur.home ? 'checked' : ''}> Στην αρχική («Η μέρα μου»)</label>
      <div id="lvpE" class="mut" style="color:var(--bad);font-size:12px;margin-top:5px" hidden></div>
      <div style="display:flex;gap:9px;justify-content:flex-end;margin-top:14px">${cur ? '<button class="btn btn-o" id="lvpX" style="color:var(--bad)">Ξεκαρφίτσωμα</button>' : ''}<span style="flex:1"></span>
        <button class="btn btn-o" id="cnpDlgNo">Άκυρο</button><button class="btn btn-p" id="lvpGo">Καρφίτσωμα</button></div></div></div>`;
    document.body.appendChild(ovl);
    const close = () => ovl.remove();
    const send = async (menu, home) => {
      const r = await api('view_pin', {key, label: $('#lvpN', ovl).value.trim(), menu: menu ? 1 : 0, home: home ? 1 : 0}).catch(er => ({err: er.message}));
      if (r.err) { const e2 = $('#lvpE', ovl); e2.hidden = false; e2.textContent = r.err; return; }
      st.views.pins = r.pins; S.boot.viewPins = r.pins; close();
      if (window.CNP.cnpRenderPins) { window.CNP.cnpRenderPins(); }
      toast(menu || home ? '📌 Καρφιτσώθηκε' : 'Ξεκαρφιτσώθηκε'); renderTop();
    };
    $('#cnpDlgNo', ovl).onclick = close;
    $('#lvpGo', ovl).onclick = () => send($('#lvpM', ovl).checked, $('#lvpH', ovl).checked);
    { const x = $('#lvpX', ovl); if (x) { x.onclick = () => send(false, false); } }
    setTimeout(() => { const n0 = $('#lvpN', ovl); n0.focus(); n0.select(); }, 30);
  };
  /* ── PDF: καθαρός πίνακας του view σε νέο παράθυρο → Εκτύπωση / Αποθήκευση ως PDF ── */
  const printPdf = () => {
    const cols = cfg().cols, list = sorted(filtered());
    const txt = (k, t) => { const F = LV_FIELDS[k]; const v = F.val(t); if (k === 'running') { return (t.running || []).map(r => adminName(r.id)).join(', '); }
      if (F.kind === 'bool') { return v ? 'Ναι' : ''; } if (F.kind === 'date') { return v ? dFull(v) : ''; } if (k === 'est' || k === 'mins') { return v ? fmtMin(v) : ''; } if (k === 'progress') { return t.est ? v + '%' : ''; } return v; };
    const rowsHtml = rows => rows.map(t => `<tr>${cols.map(k => `<td>${esc(String(txt(k, t) == null ? '' : txt(k, t)))}</td>`).join('')}</tr>`).join('');
    let body = '';
    const head = `<tr>${cols.map(k => `<th>${esc(LV_FIELDS[k].label)}</th>`).join('')}</tr>`;
    if (cfg().groups.length) {
      const walk = (rows, lv, depth, label) => { if (!lv.length) { body += `<tr class="g"><td colspan="${cols.length}" style="padding-left:${depth * 10}px">${esc(label)} (${rows.length})</td></tr>` + rowsHtml(rows); return; }
        buckets(rows, lv[0]).forEach(([k, o]) => walk(o.rows, lv.slice(1), depth + 1, (label ? label + ' › ' : '') + LV_FIELDS[lv[0]].label + ': ' + k)); };
      walk(list, cfg().groups, 0, '');
    } else { body = rowsHtml(list); }
    const w = window.open('', '_blank');
    if (!w) { toast('Ο browser μπλόκαρε το νέο παράθυρο — επίτρεψε τα αναδυόμενα', true); return; }
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc((st.view && st.view.name) || 'Εργασίες')}</title>
      <style>body{font-family:Arial,sans-serif;font-size:11px;color:#131f30;margin:18px}h1{font-size:16px;margin:0 0 4px}.m{color:#8595ac;margin-bottom:10px}
      table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #e5eaf1;padding:4px 6px;text-align:left;vertical-align:top}th{background:#f4f7fb;font-size:10px;text-transform:uppercase}
      tr.g td{background:#eef3f9;font-weight:700}@page{size:A4 landscape;margin:12mm}</style></head><body>
      <h1>${esc((st.view && st.view.name) || 'Εργασίες')}</h1><div class="m">${esc(sumTxt())} · ${list.length} εργασίες · ${esc(dFull(today()))} · ${esc(S.boot.me.name)}</div>
      <table><thead>${head}</thead><tbody>${body}</tbody></table><script>setTimeout(function(){window.print()},300)<\/script></body></html>`);
    w.document.close();
  };

  /* ── ρύθμιση view (φίλτρα / ομαδοποίηση / ταξινόμηση / στήλες / εμφάνιση) ── */
  /* ── ⚙ Ρύθμιση view ως ΠΛΑΪΝΟ ΠΑΝΕΛ (16/10/2026) ──────────────────────────
     Δεξιά της λίστας, χωρίς να την κρύβει: κάθε αλλαγή φαίνεται αμέσως, ↶/↷ για να
     γυρίσεις πίσω, και στο τέλος Αποθήκευση (αν μπορείς να το αλλάξεις) / Αποθήκευση ως
     νέο (κλώνος με νέο όνομα που ανοίγει αμέσως) / Απόρριψη αλλαγών. */
  const builder = focusRule => {
    const old = document.querySelector('.lv-side');
    if (old && focusRule === undefined) { old._close(); return; }
    if (old) { old.remove(); }
    const ovl = document.createElement('aside'); ovl.className = 'lv-side'; ovl.setAttribute('aria-label', 'Ρύθμιση view');
    ovl.innerHTML = `<div class="lv-sh"><b>⚙ Ρύθμιση view</b><span style="flex:1"></span>
        <button type="button" class="btn btn-sm btn-o" id="lvbU" title="Αναίρεση (Ctrl+Z)">↶</button>
        <button type="button" class="btn btn-sm btn-o" id="lvbR" title="Επανάληψη (Ctrl+Y)">↷</button>
        <button type="button" class="btn btn-sm btn-o" id="lvbX" title="Κλείσιμο πάνελ (οι αλλαγές μένουν μέχρι να τις αποθηκεύσεις ή να τις απορρίψεις)">✕</button></div>
      <div class="lv-sst" id="lvbSt"></div>
      <div class="lv-bbody" id="lvbB"></div>
      <div class="lv-sf" id="lvbF"></div>`;
    document.body.appendChild(ovl);
    document.body.classList.add('lv-side-on');
    const undo = [], redo = [];
    let last = JSON.stringify(cfg());
    const commit = () => { const now = JSON.stringify(cfg()); if (now !== last) { undo.push(last); if (undo.length > 80) { undo.shift(); } redo.length = 0; last = now; } };
    const restoreCfg = j => { st.cfg = lvNorm(JSON.parse(j), E); last = JSON.stringify(st.cfg); st.more = {}; paint(); apply(true); };
    ovl._ext = full => { commit(); if (full) { paint(); } else { foot(); } };   // αλλαγή από έξω (πλάτος/σειρά στήλης, εμφάνιση)
    ovl._close = () => { ovl.remove(); document.body.classList.remove('lv-side-on'); document.removeEventListener('keydown', onKey, true); renderTop(); };
    $('#lvbX', ovl).onclick = () => ovl._close();
    $('#lvbU', ovl).onclick = () => { if (!undo.length) { return; } redo.push(JSON.stringify(cfg())); restoreCfg(undo.pop()); };
    $('#lvbR', ovl).onclick = () => { if (!redo.length) { return; } undo.push(JSON.stringify(cfg())); restoreCfg(redo.pop()); };
    const onKey = e => {
      if (!document.body.contains(ovl)) { document.removeEventListener('keydown', onKey, true); return; }
      const inField = /^(INPUT|TEXTAREA)$/.test((e.target || {}).tagName || '') || (e.target || {}).isContentEditable;
      if (inField || !(e.ctrlKey || e.metaKey)) { return; }
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); $('#lvbU', ovl).click(); }
      else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) { e.preventDefault(); $('#lvbR', ovl).click(); }
    };
    document.addEventListener('keydown', onKey, true);
    /* κατάσταση + κουμπιά τέλους — ξαναζωγραφίζονται σε κάθε αλλαγή */
    const foot = () => {
      const v = st.view || {}, mod = modified(), saved = v.kind === 'v';
      $('#lvbU', ovl).disabled = !undo.length; $('#lvbR', ovl).disabled = !redo.length;
      $('#lvbSt', ovl).innerHTML = `<b>${esc(v.name || 'View')}</b> ${v.scope === 'public' ? '🌐' : v.scope === 'team' ? '👥' : ''}${v.template ? ' 📐' : ''}
        ${mod ? '<span class="lv-mod">● αλλαγές χωρίς αποθήκευση</span>' : '<span class="mut">αποθηκευμένο</span>'}
        ${saved && !v.canEdit ? `<div class="mut" style="font-size:11.5px;margin-top:3px">Του/της ${esc(v.ownerName || '')} — αλλάζεις ελεύθερα εδώ, κρατάς τις αλλαγές με «Αποθήκευση ως νέο».</div>` : ''}
        ${!saved ? '<div class="mut" style="font-size:11.5px;margin-top:3px">Έτοιμο view — κράτα τις αλλαγές σου με «Αποθήκευση ως νέο».</div>' : ''}`;
      $('#lvbF', ovl).innerHTML = `${saved && v.canEdit ? `<button type="button" class="btn btn-p" data-sf="save" ${mod ? '' : 'disabled'}>Αποθήκευση</button>` : ''}
        <button type="button" class="btn ${saved && v.canEdit ? 'btn-o' : 'btn-p'}" data-sf="saveas">Αποθήκευση ως νέο…</button>
        <button type="button" class="btn btn-o" data-sf="discard" ${mod ? '' : 'disabled'} title="Πίσω στο αποθηκευμένο">Απόρριψη</button>`;
      ovl.querySelectorAll('[data-sf]').forEach(b => b.onclick = async () => {
        const a = b.dataset.sf;
        if (a === 'discard') { undo.length = 0; redo.length = 0; restoreCfg(st.base); renderTop(); return; }
        if (a === 'saveas') { saveAs({after: () => { undo.length = 0; redo.length = 0; last = JSON.stringify(cfg()); paint(); }}); return; }
        b.disabled = true;
        const r = await api('view_save', {entity: E.key, id: v.id, config: st.cfg}).catch(er => ({err: er.message}));
        if (r.err) { toast(r.err, true); b.disabled = false; return; }
        await loadViews(); st.base = JSON.stringify(st.cfg); toast('Το view αποθηκεύτηκε'); paint(); renderTop();
      });
    };
    const distinct = f => [...new Set(D.tasks.map(t => String(LV_FIELDS[f].val(t))))].sort((a, b) => a.localeCompare(b, 'el'));
    const valEd = (r, i) => {
      const F = LV_FIELDS[r.f];
      if (r.op === 'in' || r.op === 'nin') {
        /* Οι επιλεγμένες ΠΡΩΤΕΣ — αλλιώς χάνονταν κάτω από το scroll και δεν ήξερες τι φιλτράρεις. */
        const opts = [...new Set((LV_PERSON.includes(r.f) ? [LV_ME] : []).concat(r.val || [], distinct(r.f)))];
        const lbl = o => o === LV_ME ? '★ Εγώ (όποιος ανοίγει το view)' : o;
        const ic = o => { if (r.f === 'prio') { const x = window.CNP.CNP_PRIO.find(z => z[1] === o); return x ? window.CNP.cnpPrioIcon(x[0]) : ''; }
          if (r.f === 'type') { const ty = (S.boot.types || []).find(z => z.name === o); return ty ? window.CNP.cnpTypeIcon(ty) : ''; } return ''; };
        /* προτεραιότητα: ΟΛΑ τα επίπεδα με τη σειρά τους, όχι μόνο όσα τυχαίνει να υπάρχουν τώρα */
        const opts2 = r.f === 'prio' ? [...new Set((r.val || []).concat(window.CNP.CNP_PRIO.map(z => z[1])))].sort((a, b) => window.CNP.CNP_PRIO.findIndex(z => z[1] === a) - window.CNP.CNP_PRIO.findIndex(z => z[1] === b)) : opts;
        return `<div class="lv-multi">${opts2.map(o => `<label class="lv-chk${(r.val || []).includes(o) ? ' on' : ''}${o === LV_ME ? ' lv-me' : ''}"><input type="checkbox" data-rv="${i}" value="${esc(o)}" ${(r.val || []).includes(o) ? 'checked' : ''}>${ic(o)}${esc(lbl(o))}</label>`).join('') || '<span class="mut">καμία τιμή</span>'}</div>`;
      }
      if (r.op === 'has' || r.op === 'nhas') { return `<input class="inp" data-rt="${i}" value="${esc(r.val || '')}" placeholder="κείμενο">`; }
      if (r.op === 'range') { return `<input type="date" class="inp" data-rf="${i}" value="${esc((r.val || {}).from || '')}"> – <input type="date" class="inp" data-rto="${i}" value="${esc((r.val || {}).to || '')}">`; }
      if (r.op === 'gte' || r.op === 'lte') { return `<input type="number" class="inp" data-rn="${i}" min="0" value="${esc(r.val || 0)}" style="width:90px"> λεπτά`; }
      if (r.op === 'is') { return `<select class="inp" data-rb="${i}"><option value="1" ${r.val ? 'selected' : ''}>Ναι</option><option value="0" ${!r.val ? 'selected' : ''}>Όχι</option></select>`; }
      return '';
    };
    const fieldOpts = sel => Object.entries(LV_FIELDS).filter(([k]) => k !== 'id').map(([k, F]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(F.label)}</option>`).join('');
    /* (16/10/2026) Κάθε επίπεδο = γραμμή που ΣΕΡΝΕΙΣ για να αλλάξεις σειρά (προτεραιότητα) — μένει
       στις επιλογές, αλλάζει μόνο θέση. kind: groups | sort | cols. */
    const lvl = (arr, i, label, kind, tail, noRm) => `<div class="lv-lvl lv-dl" draggable="true" data-dl="${kind}" data-i="${i}">
      <span class="lv-grip" title="Σύρε για σειρά">⠿</span><span class="lv-ln">${i + 1}.</span><span class="lv-lb">${label}</span>${tail || ''}
      ${noRm ? '' : `<button type="button" class="btn btn-sm btn-o lv-x" data-rm="${i}" title="Αφαίρεση">✕</button>`}</div>`;
    const paint = () => {
      const c0 = cfg();
      const lead = (st.views.team || []).length > 0;
      const bb = $('#lvbB', ovl), sc = bb.scrollTop, ae = document.activeElement;
      const fsel = ae && bb.contains(ae) && ae.attributes ? [...ae.attributes].filter(a => a.name.startsWith('data-') || a.name === 'id').map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('') : '';
      bb.innerHTML = `
      ${E.who ? `<section class="lv-sec" data-sec="who"><h4>Ποιανού εργασίες <small class="mut">— πάντα μέσα σε ό,τι επιτρέπεται να βλέπεις</small></h4>
        <div class="lv-seg">${[['mine', 'Δικά μου'], ['team', 'Η ομάδα μου'], ['all', 'Όλα όσα βλέπω'], ['users', 'Συγκεκριμένοι']].map(([k, l]) => `<button type="button" class="fchip fchip-b${c0.who === k ? ' on' : ''}" data-who2="${k}"${k === 'team' && !lead ? ' disabled title="Μόνο για επικεφαλής ομάδας"' : ''}>${l}</button>`).join('')}</div>
        ${c0.who === 'users' ? `<div class="lv-multi" style="margin-top:8px">${(S.boot.admins || []).filter(a => !a.disabled && !/support team|\bbot\b/i.test(a.name)).map(a => `<label class="lv-chk${(c0.users || []).includes(a.id) ? ' on' : ''}"><input type="checkbox" data-wu="${a.id}" ${(c0.users || []).includes(a.id) ? 'checked' : ''}>${esc(a.name)}</label>`).join('')}</div>` : ''}</section>` : ''}
      <section class="lv-sec" data-sec="rules"><h4>Φίλτρα <small class="mut">— ισχύουν ΟΛΑ μαζί</small></h4>
        ${c0.rules.map((r, i) => `<div class="lv-rule${focusRule === i ? ' foc' : ''}">
          <select class="inp" data-rf0="${i}">${fieldOpts(r.f)}</select>
          <select class="inp" data-rop="${i}">${LV_OPS[LV_FIELDS[r.f].kind].map(([k, l]) => `<option value="${k}" ${k === r.op ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <div class="lv-rv">${valEd(r, i)}</div><button type="button" class="btn btn-sm btn-o" data-rdel="${i}" title="Αφαίρεση">✕</button></div>`).join('') || '<div class="mut lv-empty">Κανένα φίλτρο.</div>'}
        <select class="inp lv-add" id="lvAddR"><option value="">+ Προσθήκη φίλτρου…</option>${fieldOpts('')}</select></section>
      <section class="lv-sec" data-sec="groups"><h4>Ομαδοποίηση <small class="mut">— όσα επίπεδα θέλεις, με σειρά</small></h4>
        <div data-list="groups">${c0.groups.map((g, i, a) => lvl(a, i, `<b>${esc(LV_FIELDS[g].label)}</b>`, 'groups')).join('') || '<div class="mut lv-empty">Χωρίς ομαδοποίηση.</div>'}</div>
        <select class="inp lv-add" id="lvAddG"><option value="">+ Προσθήκη επιπέδου…</option>${LV_GROUPABLE.filter(g => !c0.groups.includes(g)).map(g => `<option value="${g}">${esc(LV_FIELDS[g].label)}</option>`).join('')}</select></section>
      <section class="lv-sec" data-sec="sort"><h4>Ταξινόμηση <small class="mut">— μέσα σε κάθε ομάδα· σύρε για σειρά προτεραιότητας</small></h4>
        <div data-list="sort">${c0.sort.map((x, i, a) => lvl(a, i, `<b>${esc(LV_FIELDS[x.f].label)}</b>`, 'sort',
          `<button type="button" class="btn btn-sm btn-o lv-dirb" data-sdt="${i}" title="Κλικ: αλλαγή κατεύθυνσης">${x.d === 'desc' ? '↓ φθίνουσα' : '↑ αύξουσα'}</button>`)).join('') || '<div class="mut lv-empty">Προεπιλογή: νεότερες πρώτα.</div>'}</div>
        <select class="inp lv-add" id="lvAddS"><option value="">+ Προσθήκη κριτηρίου…</option>${Object.entries(LV_FIELDS).filter(([k]) => !c0.sort.some(x => x.f === k)).map(([k, F]) => `<option value="${k}">${esc(F.label)}</option>`).join('')}</select></section>
      <section class="lv-sec" data-sec="cols"><h4>Στήλες <small class="mut">— σύρε για σειρά· ξετσέκαρε για απόκρυψη</small></h4>
        <div data-list="cols" id="lvCols">${c0.cols.map((k, i, a) => lvl(a, i, `<label class="lv-cl"><input type="checkbox" data-colon="${k}" checked ${k === 'title' ? 'disabled title="Ο τίτλος φαίνεται πάντα"' : ''}> ${esc(LV_FIELDS[k].label)}</label>`, 'cols', '', true)).join('')}</div>
        <div class="lv-cav"><span class="mut">Διαθέσιμες:</span>${LV_COLS.filter(k => !c0.cols.includes(k)).map(k => `<label class="lv-col"><input type="checkbox" data-colon="${k}"> ${esc(LV_FIELDS[k].label)}</label>`).join('') || '<span class="mut"> όλες εμφανίζονται</span>'}</div></section>
      <section class="lv-sec" data-sec="display"><h4>Εμφάνιση</h4>
        <div class="lv-seg">${[['list', 'Λίστα'], ['table', 'Πίνακας'], ['board', 'Board']].map(([k, l]) => `<button type="button" class="fchip fchip-b${c0.display === k ? ' on' : ''}" data-disp="${k}">${l}</button>`).join('')}
          <span style="width:14px"></span>${[['detailed', 'Αναλυτική'], ['compact', 'Συμπτυγμένη']].map(([k, l]) => `<button type="button" class="fchip fchip-b${c0.density === k ? ' on' : ''}" data-dens="${k}">${l}</button>`).join('')}</div>
        ${c0.display === 'board' ? '<div class="mut" style="font-size:12px;margin-top:6px">Το board είναι πάντα ανά κατάσταση — η ομαδοποίηση εφαρμόζεται σε λίστα και πίνακα.</div>' : ''}
        <div class="lv-opt"><span class="lv-ol">Χρώμα γραμμής</span>${[['prio', 'Προτεραιότητα'], ['status', 'Κατάσταση'], ['project', 'Έργο'], ['duebucket', 'Προθεσμία'], ['none', 'Χωρίς']].map(([k, l]) => `<button type="button" class="fchip fchip-b${c0.color === k ? ' on' : ''}" data-colr="${k}">${l}</button>`).join('')}</div>
        ${[['prioShow', 'Προτεραιότητα'], ['typeShow', 'Τύπος']].map(([f, l]) => `<div class="lv-opt"><span class="lv-ol">${l}</span>${[['icon', 'Εικονίδιο'], ['text', 'Κείμενο'], ['both', 'Εικονίδιο + κείμενο']].map(([m, ml]) => `<button type="button" class="fchip fchip-b${c0[f] === m ? ' on' : ''}" data-show="${f}:${m}"${m === 'icon' ? ' title="Στενή στήλη — το όνομα φαίνεται με το ποντίκι"' : ''}>${ml}</button>`).join('')}</div>`).join('')}
        ${Object.keys(c0.widths).length ? `<div class="lv-opt"><span class="lv-ol">Πλάτη στηλών</span><button type="button" class="fchip" data-wreset>↺ Προεπιλογή</button></div>` : ''}
        <div class="lv-opt"><span class="lv-ol">Υποεργασίες</span><span class="mut" style="font-size:12px">πάντα κάτω από τη γονική τους — ⊞ για ανάπτυξη, με πλήθος</span></div></section>
      ${accessSec()}`;
      wire(); foot();
      bb.scrollTop = sc;
      if (fsel) { const f2 = bb.querySelector(fsel); if (f2) { f2.focus({preventScroll: true}); } }
      if (focusRule !== undefined) { const fr = ovl.querySelector('.lv-rule.foc'); if (fr) { fr.scrollIntoView({block: 'center'}); } focusRule = undefined; }
    };
    const changed = (refetch) => { commit(); st.more = {}; paint(); apply(refetch); };
    const live = refetch => { commit(); foot(); apply(refetch); };
    /* Πρόσβαση (μόνο ο δημιουργός): ορατότητα, πρότυπο, και ποιοι άλλοι μπορούν να το ΑΛΛΑΖΟΥΝ. */
    const accessSec = () => {
      const v = st.view || {};
      if (v.kind !== 'v') { return ''; }
      const sv = allSaved().find(x => x.id === v.id) || {};
      if (!sv.isOwner) { return ''; }
      const canPub = cnpCan('projects.board.edit');
      const eds = new Set(sv.editors || []);
      const people = (S.boot.admins || []).filter(a => !a.disabled && a.id !== sv.owner && !/support team|\bbot\b/i.test(a.name));
      return `<section class="lv-sec" data-sec="access"><h4>Πρόσβαση <small class="mut">— αποθηκεύεται αμέσως</small></h4>
        <div class="lv-seg">${[['mine', 'Προσωπικό'], ['team', 'Ομάδα'], ['public', 'Δημόσιο']].map(([k, l]) => `<button type="button" class="fchip fchip-b${sv.scope === k ? ' on' : ''}" data-acs="${k}"${k === 'public' && !canPub ? ' disabled title="Χρειάζεται «Board: επεξεργασία»"' : ''}>${l}</button>`).join('')}
          <label class="lv-chk${sv.template ? ' on' : ''}" style="margin-left:6px"><input type="checkbox" data-actpl ${sv.template ? 'checked' : ''}>📐 Πρότυπο</label></div>
        ${sv.scope !== 'mine' ? `<div class="mut" style="font-size:11.5px;margin:8px 0 4px">Μπορούν να το <b>αλλάζουν</b> (οι υπόλοιποι το ανοίγουν και το αντιγράφουν):</div>
          <input class="inp" id="lvAcQ" placeholder="Αναζήτηση…" style="width:100%;margin-bottom:5px">
          <div class="lv-multi lv-acl">${people.map(a => `<label class="lv-chk${eds.has(a.id) ? ' on' : ''}" data-nm="${esc(a.name)}"><input type="checkbox" data-aced="${a.id}" ${eds.has(a.id) ? 'checked' : ''}>${esc(a.name)}</label>`).join('')}</div>` : ''}</section>`;
    };
    const saveAccess = async patch => {
      const v = st.view, sv = allSaved().find(x => x.id === v.id); if (!sv) { return; }
      const body = Object.assign({id: v.id, config: JSON.parse(st.base)}, patch);
      const r = await api('view_save', body).catch(er => ({err: er.message}));
      if (r.err) { toast(r.err, true); return false; }
      await loadViews();
      const nv = allSaved().find(x => x.id === v.id); if (nv) { Object.assign(st.view, {scope: nv.scope, template: nv.template}); }
      paint(); renderTop(); return true;
    };
    const move = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) { return; } [arr[i], arr[j]] = [arr[j], arr[i]]; };
    const wire = () => {
      const c0 = cfg(), q = s => ovl.querySelectorAll(s);
      q('[data-rf0]').forEach(el => el.onchange = () => { const i = +el.dataset.rf0, f = el.value, op = LV_OPS[LV_FIELDS[f].kind][0][0];
        c0.rules[i] = {f, op, val: op === 'in' ? [] : op === 'is' ? true : op === 'range' ? {from: '', to: ''} : ''}; changed(true); });
      q('[data-rop]').forEach(el => el.onchange = () => { const r = c0.rules[+el.dataset.rop]; r.op = el.value;
        r.val = ['in', 'nin'].includes(r.op) ? (Array.isArray(r.val) ? r.val : []) : r.op === 'range' ? {from: '', to: ''} : r.op === 'is' ? true : ['gte', 'lte'].includes(r.op) ? 0 : ['has', 'nhas'].includes(r.op) ? '' : null; changed(true); });
      q('[data-rv]').forEach(el => el.onchange = () => { const r = c0.rules[+el.dataset.rv]; r.val = [...ovl.querySelectorAll(`[data-rv="${el.dataset.rv}"]:checked`)].map(x => x.value); el.parentNode.classList.toggle('on', el.checked); live(); });
      q('[data-rt]').forEach(el => { let tm; el.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { c0.rules[+el.dataset.rt].val = el.value; live(); }, 250); }; });
      q('[data-rf]').forEach(el => el.onchange = () => { c0.rules[+el.dataset.rf].val.from = el.value; live(); });
      q('[data-rto]').forEach(el => el.onchange = () => { c0.rules[+el.dataset.rto].val.to = el.value; live(); });
      q('[data-rn]').forEach(el => el.onchange = () => { c0.rules[+el.dataset.rn].val = Math.max(0, +el.value || 0); live(); });
      q('[data-rb]').forEach(el => el.onchange = () => { c0.rules[+el.dataset.rb].val = el.value === '1'; live(); });
      q('[data-rdel]').forEach(el => el.onclick = () => { c0.rules.splice(+el.dataset.rdel, 1); changed(true); });
      { const a = ovl.querySelector('#lvAddR'); a.onchange = () => { const f = a.value; if (!f) { return; } const op = LV_OPS[LV_FIELDS[f].kind][0][0];
        c0.rules.push({f, op, val: op === 'in' ? [] : op === 'is' ? true : op === 'range' ? {from: '', to: ''} : ''}); focusRule = c0.rules.length - 1; changed(true); }; }
      { const a = ovl.querySelector('#lvAddG'); a.onchange = () => { if (a.value) { c0.groups.push(a.value); changed(); } }; }
      { const a = ovl.querySelector('#lvAddS'); a.onchange = () => { if (a.value) { c0.sort.push({f: a.value, d: ['prio', 'mins', 'created', 'done'].includes(a.value) ? 'desc' : 'asc'}); changed(); } }; }
      ['groups', 'sort'].forEach(kind => {
        const box = ovl.querySelector(`[data-list="${kind}"]`); if (!box) { return; }
        box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { c0[kind].splice(+b.dataset.rm, 1); changed(); });
      });
      q('[data-sdt]').forEach(el => el.onclick = () => { const x = c0.sort[+el.dataset.sdt]; x.d = x.d === 'desc' ? 'asc' : 'desc'; changed(); });
      /* σύρσιμο επιπέδου: πάνω/κάτω μισό της γραμμής-στόχου = πριν/μετά */
      let dl = null;
      const clr = () => q('.lv-dl').forEach(x => x.classList.remove('dragging', 'over-t', 'over-b'));
      q('.lv-dl').forEach(el => {
        el.ondragstart = e => { if (e.target.closest('button, input, select')) { e.preventDefault(); return; }
          dl = {k: el.dataset.dl, i: +el.dataset.i}; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', el.dataset.dl); } catch (er) { /* */ } el.classList.add('dragging'); };
        el.ondragend = () => { dl = null; clr(); };
        el.ondragover = e => { if (!dl || dl.k !== el.dataset.dl) { return; } e.preventDefault(); e.stopPropagation();
          const r = el.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
          q('.lv-dl').forEach(x => { if (x !== el) { x.classList.remove('over-t', 'over-b'); } }); el.classList.toggle('over-b', after); el.classList.toggle('over-t', !after); };
        el.ondrop = e => { if (!dl || dl.k !== el.dataset.dl) { return; } e.preventDefault(); e.stopPropagation();
          const arr = c0[dl.k], r = el.getBoundingClientRect(); let j = +el.dataset.i + (e.clientY > r.top + r.height / 2 ? 1 : 0);
          const from = dl.i; dl = null; clr(); if (j > from) { j--; } if (j === from) { return; }
          const [it] = arr.splice(from, 1); arr.splice(j, 0, it); changed(); };
      });
      q('[data-colon]').forEach(el => el.onchange = () => { const k = el.dataset.colon;
        if (el.checked) { if (!c0.cols.includes(k)) { c0.cols.push(k); } } else { c0.cols = c0.cols.filter(x => x !== k); } changed(); });
      q('[data-disp]').forEach(el => el.onclick = () => { c0.display = el.dataset.disp; changed(); });
      q('[data-colr]').forEach(el => el.onclick = () => { c0.color = el.dataset.colr; changed(); });
      q('[data-show]').forEach(el => el.onclick = () => { const [f, m] = el.dataset.show.split(':'); c0[f] = m; delete c0.widths[f === 'prioShow' ? 'prio' : 'type']; changed(); });
      q('[data-wreset]').forEach(el => el.onclick = () => { c0.widths = {}; changed(); });
      q('[data-who2]').forEach(el => el.onclick = () => { if (el.disabled) { return; } c0.who = el.dataset.who2; c0.mine = c0.who === 'mine' ? 1 : 0; changed(); });
      q('[data-wu]').forEach(el => el.onchange = () => { const u = new Set(c0.users || []); if (el.checked) { u.add(+el.dataset.wu); } else { u.delete(+el.dataset.wu); } c0.users = [...u]; el.parentNode.classList.toggle('on', el.checked); live(); });
      q('[data-dens]').forEach(el => el.onclick = () => { c0.density = el.dataset.dens; changed(); });
      q('[data-acs]').forEach(el => el.onclick = () => { if (!el.disabled) { saveAccess({scope: el.dataset.acs}).then(ok => ok && toast('Ορατότητα: ' + el.textContent)); } });
      q('[data-actpl]').forEach(el => el.onchange = () => { saveAccess({template: el.checked ? 1 : 0}); });
      q('[data-aced]').forEach(el => el.onchange = () => {
        const ids = [...ovl.querySelectorAll('[data-aced]:checked')].map(x => +x.dataset.aced);
        saveAccess({editors: ids}).then(ok => ok && toast(ids.length ? 'Το αλλάζουν και: ' + ids.map(adminName).join(', ') : 'Το αλλάζεις μόνο εσύ'));
      });
      { const aq = ovl.querySelector('#lvAcQ'); if (aq) { aq.oninput = () => ovl.querySelectorAll('.lv-acl label').forEach(l => { l.hidden = !cnpMatch(l.dataset.nm, aq.value); }); } }
    };
    paint();
  };

  /* ── ένα σημείο για όλα τα κλικ της οθόνης (event delegation) ── */
  root.onclick = async e => {
    const tgl = e.target.closest('[data-lvtog]'), rx = e.target.closest('[data-lvrx]'), rc = e.target.closest('[data-lvrule]'),
      act = e.target.closest('[data-lvact]'), more = e.target.closest('[data-lvmore]'), gh = e.target.closest('[data-lgrp]'),
      srt = e.target.closest('[data-lvsort]'), row = e.target.closest('[data-task]');
    if (e.target.closest('.lv-dh, .lv-rz') || Date.now() - (st.rzAt || 0) < 350) { return; }
    { const pk = e.target.closest('.lv-pick'); if (pk) { e.stopPropagation(); const pid = +pk.dataset.pick;
        if (pk.checked) { st.pick.add(pid); } else { st.pick.delete(pid); } renderTop(); return; } }
    { const tk = e.target.closest('[data-lvtk]'); if (tk) { e.stopPropagation(); window.CNP.openTicketQuick(+tk.dataset.lvtk); return; } }
    if (e.target.closest('#lvViews')) { viewsMenu($('#lvViews')); return; }
    const dsw = e.target.closest('[data-lvdisp]');
    if (dsw) { cfg().display = dsw.dataset.lvdisp; st.more = {}; render(); const sp = document.querySelector('.lv-side'); if (sp && sp._ext) { sp._ext(true); } return; }
    if (tgl) { const k = tgl.dataset.lvtog; cfg()[k] = cfg()[k] ? 0 : 1; apply(k === 'open'); return; }
    if (rx) { e.stopPropagation(); cfg().rules.splice(+rx.dataset.lvrx, 1); apply(true); return; }
    if (rc) { builder(+rc.dataset.lvrule); return; }
    if (act) {
      const a = act.dataset.lvact;
      if (E.act && await E.act(a, {D: () => D, render})) { return; }   // ενέργειες της οθόνης
      if (a === 'pick') { st.pickOn = !st.pickOn; if (!st.pickOn) { st.pick.clear(); } render(); return; }
      if (a === 'pickall') { filtered().forEach(t => st.pick.add(t.id)); render(); return; }
      if (a === 'picknone') { st.pick.clear(); render(); return; }
      if (a === 'pickmove') {
        const sel = D.tasks.filter(t => st.pick.has(t.id)); if (!sel.length) { return; }
        /* Κοινός πελάτης/τμήμα → προσυμπλήρωση του νέου έργου· αλλιώς μόνο εσωτερικό. */
        const one = k => { const v = [...new Set(sel.map(t => +t[k] || 0))]; return v.length === 1 ? v[0] : 0; };
        const cl = one('client'), pj = one('project');
        const rr = await window.CNP.cnpMoveToProject([...st.pick], {cur: 0, client: cl,
          clientName: cl ? (sel[0].clientName || '') : '', dept: one('dept'), curName: pj ? sel[0].pname : ''});
        if (rr && rr.moved && rr.moved.length) { st.pick.clear(); st.pickOn = false; render(); await silentReload(); }
        return;
      }
      if (a === 'builder') { builder(); }
      else if (a === 'who') { whoMenu(act); }
      else if (a === 'collapse' || a === 'expand') {
        const paths = []; const walk = (rows, lv, path) => { if (!lv.length) { return; } buckets(rows, lv[0]).forEach(([k, o]) => { const p = (path ? path + '|' : '') + lv[0] + '=' + k; paths.push(p); walk(o.rows, lv.slice(1), p); }); };
        walk(sorted(filtered()), cfg().groups, '');
        /* ΟΛΑ: ομάδες ΚΑΙ δέντρα υποεργασιών */
        if (a === 'collapse') { paths.forEach(p => st.closed.add(p)); st.openSubs.clear(); }
        else { st.closed.clear(); const vis = filtered(); const ids = new Set(vis.map(t => t.id)); vis.forEach(t => { if (t.parent && ids.has(t.parent)) { st.openSubs.add(t.parent); } }); }
        saveUi(); renderRes();
      }
      else if (a === 'pin') { pinDialog(); }
      else if (a === 'pdf') { printPdf(); }
      else if (a === 'new') { window.CNP.quickNew(); }
      else if (a === 'reset') { st.cfg = lvNorm(JSON.parse(st.base), E); apply(true); }
      else if (a === 'saveas') { saveAs(); }
      else if (a === 'save') {
        const r = await api('view_save', {entity: E.key, id: st.view.id, config: st.cfg}).catch(er => ({err: er.message}));
        if (r.err) { toast(r.err, true); return; }
        await loadViews(); st.base = JSON.stringify(st.cfg); toast('Το view αποθηκεύτηκε'); renderTop();
      } else if (a === 'csv') {
        const esc2 = v => '"' + String(v == null ? '' : v).replaceAll('"', '""') + '"';
        const cols = cfg().cols;
        const rows = [cols.map(k => esc2(LV_FIELDS[k].label)).join(';')];
        sorted(filtered()).forEach(t => rows.push(cols.map(k => {
          const F = LV_FIELDS[k]; const v = F.val(t);
          return esc2(k === 'running' ? (t.running || []).map(r => adminName(r.id)).join(', ') : F.kind === 'bool' ? (v ? 'Ναι' : '') : v);
        }).join(';')));
        const blob = new Blob(['﻿' + rows.join('\n')], {type: 'text/csv;charset=utf-8'});
        const aa = document.createElement('a'); aa.href = URL.createObjectURL(blob); aa.download = (E.key === 'list' ? 'tasks' : E.key) + '.csv'; aa.click();
      }
      return;
    }
    const qk = e.target.closest('[data-lvq]');
    if (qk) {
      const k = qk.dataset.lvq, i = cfg().rules.findIndex(r => r.qk === k);
      if (i >= 0) { cfg().rules.splice(i, 1); } else { cfg().rules.push(Object.assign(lvClone(LV_QUICK.find(x => x.k === k).rule), {qk: k})); }
      apply(); return;
    }
    if (more) { const p = more.dataset.lvmore; st.more[p] = (st.more[p] || PAGE) + PAGE; renderRes(); return; }
    if (srt) {
      const k = srt.dataset.lvsort;
      if (e.shiftKey) {
        /* Shift+κλικ: πολλαπλή ταξινόμηση — προσθέτει / αντιστρέφει / (3ο κλικ) βγάζει το κριτήριο */
        const i = cfg().sort.findIndex(x => x.f === k);
        if (i < 0) { cfg().sort.push({f: k, d: 'asc'}); } else if (cfg().sort[i].d === 'asc') { cfg().sort[i].d = 'desc'; } else { cfg().sort.splice(i, 1); }
      } else {
        const cur = cfg().sort[0];
        cfg().sort = [{f: k, d: cur && cur.f === k && cur.d === 'asc' ? 'desc' : 'asc'}].concat(cfg().sort.filter(x => x.f !== k));
      }
      render(); return;
    }
    const tg = e.target.closest('[data-lvtg]');
    if (tg) { e.stopPropagation(); const id = +tg.dataset.lvtg; if (st.openSubs.has(id)) { st.openSubs.delete(id); } else { st.openSubs.add(id); } saveUi(); renderRes(); return; }
    if (gh) {
      const p = gh.dataset.lgrp;
      if (st.closed.has(p)) { st.closed.delete(p); } else { st.closed.add(p); }
      saveUi(); renderRes(); return;
    }
    if (row) { if (E.open) { E.open(+row.dataset.task, D, renderRes); } else { openTask(+row.dataset.task); } }
  };
  /* ── ✋ Σύρσιμο εργασίας (16/10/2026) ───────────────────────────────────────
     • σε ΓΡΑΜΜΗ ΟΜΑΔΑΣ (π.χ. «Κατάσταση: Έλεγχος»): ρωτά και αλλάζει ό,τι διαφέρει από την ομάδα
       (σε εμφωλευμένη ομάδα, όλα τα επίπεδα της διαδρομής)·
     • σε ΑΛΛΗ ΕΡΓΑΣΙΑ: ρωτά αν θα γίνει υποεργασία της.
     Αισιόδοξα: η γραμμή αλλάζει αμέσως, μετά αθόρυβη ανανέωση από τον server. */
  st.pending = st.pending || {};
  const admins0 = () => (S.boot.admins || []);
  const setter = (f, v) => {
    const none = LV_FIELDS[f] && LV_FIELDS[f].none;
    switch (f) {
      case 'status': { const x = (S.boot.statuses || []).find(z => z.title === v); return x ? {kind: 'move', val: x.id, loc: {status: x.id}} : null; }
      case 'prio': { const x = window.CNP.CNP_PRIO.find(z => z[1] === v); return x ? {kind: 'save', key: 'prio', val: x[0], loc: {prio: x[0]}} : null; }
      case 'holder': case 'ball': { if (v === none) { return f === 'ball' ? {kind: 'save', key: 'ball', val: 0, loc: {ball: null}} : null; }
        const a = admins0().find(z => z.name === v); return a ? {kind: 'save', key: 'ball', val: a.id, loc: {ball: a.id}} : null; }
      case 'assignee': { if (v === none) { return {kind: 'save', key: 'assignee', val: 0, loc: {assignee: null}}; }
        const a = admins0().find(z => z.name === v); return a ? {kind: 'save', key: 'assignee', val: a.id, loc: {assignee: a.id}} : null; }
      case 'project': { if (v === none) { return {kind: 'project', val: 0, loc: {project: 0, pname: ''}}; }
        const pj = (S.boot.projects || []).find(z => z.name === v); return pj ? {kind: 'project', val: pj.id, loc: {project: pj.id, pname: pj.name, pcolor: pj.color || '#8595ac'}} : null; }
      case 'dept': { const dp = (S.boot.depts || []).find(z => z.name === v); return dp ? {kind: 'save', key: 'dept', val: dp.id, loc: {dept: dp.id}} : (v === none ? {kind: 'save', key: 'dept', val: 0, loc: {dept: null}} : null); }
      case 'type': { const ty = (S.boot.types || []).find(z => z.name === v); return ty ? {kind: 'save', key: 'type', val: ty.id, loc: {type: ty.id}} : null; }
    }
    return null;
  };
  const silentReload = async () => { window._cnpSilent = true; try { await load(); } finally { window._cnpSilent = false; } };
  /* αισιόδοξη τοπική αλλαγή: φαίνεται ΑΜΕΣΩΣ, και ο server δεν τη «γυρνά πίσω» αν απαντήσει με παλιότερη εικόνα */
  const local = (t, fields) => { st.pending[t.id] = {at: Date.now(), fields: Object.assign({}, (st.pending[t.id] || {}).fields, fields)}; Object.assign(t, fields); };
  /* (16/10/2026) Γονική & υποεργασία με ΔΙΑΦΟΡΕΤΙΚΗ κατάσταση → ρώτα ποια κρατάμε. */
  const askStatusSync = async (child, parent) => {
    if (!child || !parent || +child.status === +parent.status) { return; }
    const X = statusOf(parent.status).title || '—', Y = statusOf(child.status).title || '—';
    const k = await window.CNP.cnpChoice({title: 'Διαφορετική κατάσταση',
      body: `Η υποεργασία #${child.id} είναι «${Y}», ενώ η γονική #${parent.id} είναι «${X}».`,
      choices: [{k: 'parent', label: `Κράτα την κατάσταση της γονικής (${X})`, hint: `η υποεργασία #${child.id} γίνεται «${X}»`, primary: 1},
        {k: 'child', label: `Κράτα την κατάσταση της υποεργασίας (${Y})`, hint: `η γονική #${parent.id} γίνεται «${Y}»`},
        {k: 'keep', label: 'Άφησέ τες διαφορετικές', hint: 'καμία αλλαγή κατάστασης'}], esc: 'keep'});
    if (k !== 'parent' && k !== 'child') { return; }
    const tgt = k === 'parent' ? child : parent, val = +(k === 'parent' ? parent.status : child.status), old = tgt.status;
    local(tgt, {status: val}); renderRes(); renderTop();
    const rr = await window.CNP.cnpMoveTask(tgt.id, val, '');
    if (!rr.ok) { delete st.pending[tgt.id]; tgt.status = old; renderRes(); renderTop();
      toast('Η κατάσταση της #' + tgt.id + ' δεν άλλαξε: ' + (rr.cancelled ? 'ακυρώθηκε' : (rr.error || 'δεν επιτρέπεται')), true); }
    else { toast('✓ #' + tgt.id + ' → ' + statusOf(val).title); }
  };
  let dragId = 0;
  root.addEventListener('dragstart', e => {
    const r = e.target.closest && e.target.closest('[data-task]'); if (!r) { return; }
    dragId = +r.dataset.task; window._cnpDragging = true; r.classList.add('lv-dragging');
  }, true);
  const endDrag = () => { dragId = 0; window._cnpDragging = false; root.querySelectorAll('.lv-dragging, .lv-over').forEach(x => x.classList.remove('lv-dragging', 'lv-over'));
    root.querySelectorAll('[data-task][draggable]').forEach(x => x.removeAttribute('draggable')); };
  /* (16/10/2026) Σύρεται ΜΟΝΟ από τη λαβή ⠿ αριστερά· η υπόλοιπη γραμμή είναι κανονική (κλικ = άνοιγμα,
     επιλογή κειμένου). Η γραμμή γίνεται draggable μόνο όσο κρατάς πατημένη τη λαβή. */
  root.addEventListener('mousedown', e => {
    const h = e.target.closest('.lv-dh');
    if (h) { const r = h.closest('[data-task]'); if (r) { r.setAttribute('draggable', 'true');
      const off = () => { document.removeEventListener('mouseup', off, true); if (!dragId) { r.removeAttribute('draggable'); } };
      document.addEventListener('mouseup', off, true); } return; }
    const rz = e.target.closest('[data-lvrz]'); if (!rz) { return; }
    e.preventDefault(); e.stopPropagation();
    const k = rz.dataset.lvrz, th = rz.closest('th'), tbl = th.closest('table'), col = tbl.querySelector(`col[data-c="${k}"]`);
    const x0 = e.clientX, w0 = th.getBoundingClientRect().width, m0 = parseFloat(tbl.style.minWidth) || 0;
    document.body.classList.add('lv-rzing');
    const mv = ev => { const w = Math.max(36, Math.min(900, Math.round(w0 + ev.clientX - x0)));
      if (col) { col.style.width = w + 'px'; } if (k !== 'title') { tbl.style.minWidth = (m0 + w - w0) + 'px'; } };
    const up = ev => {
      document.removeEventListener('mousemove', mv, true); document.removeEventListener('mouseup', up, true); document.body.classList.remove('lv-rzing');
      st.rzAt = Date.now();
      const w = Math.max(36, Math.min(900, Math.round(w0 + ev.clientX - x0)));
      if (Math.abs(w - w0) < 2) { return; }
      if (k === 'title') { /* ο τίτλος «παίρνει ό,τι περισσεύει» — μεγαλώνουν/μικραίνουν οι άλλες */ return renderRes(); }
      cfg().widths[k] = w; renderTop(); renderRes();
      const sp = document.querySelector('.lv-side'); if (sp && sp._ext) { sp._ext(); }
    };
    document.addEventListener('mousemove', mv, true); document.addEventListener('mouseup', up, true);
  }, true);
  /* Σειρά στηλών με σύρσιμο της ΚΕΦΑΛΙΔΑΣ στον πίνακα (16/10/2026) */
  let thDrag = '';
  root.addEventListener('dragstart', e => { const th = e.target.closest && e.target.closest('th[data-thc]'); if (!th) { return; }
    thDrag = th.dataset.thc; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', thDrag); } catch (er) { /* */ } th.classList.add('lv-thdrag'); });
  root.addEventListener('dragover', e => { if (!thDrag) { return; } const th = e.target.closest('th[data-thc]'); root.querySelectorAll('.lv-thover-l, .lv-thover-r').forEach(x => x.classList.remove('lv-thover-l', 'lv-thover-r'));
    if (!th || th.dataset.thc === thDrag) { return; } e.preventDefault(); const r = th.getBoundingClientRect(); th.classList.add(e.clientX > r.left + r.width / 2 ? 'lv-thover-r' : 'lv-thover-l'); });
  root.addEventListener('dragend', () => { thDrag = ''; root.querySelectorAll('.lv-thdrag, .lv-thover-l, .lv-thover-r').forEach(x => x.classList.remove('lv-thdrag', 'lv-thover-l', 'lv-thover-r')); });
  root.addEventListener('drop', e => { if (!thDrag) { return; } const th = e.target.closest('th[data-thc]'); const from = thDrag; thDrag = '';
    root.querySelectorAll('.lv-thdrag, .lv-thover-l, .lv-thover-r').forEach(x => x.classList.remove('lv-thdrag', 'lv-thover-l', 'lv-thover-r'));
    if (!th || th.dataset.thc === from) { return; } e.preventDefault();
    const r = th.getBoundingClientRect(), after = e.clientX > r.left + r.width / 2, a = cfg().cols.filter(x => x !== from);
    a.splice(a.indexOf(th.dataset.thc) + (after ? 1 : 0), 0, from); cfg().cols = a; render();
    const sp = document.querySelector('.lv-side'); if (sp && sp._ext) { sp._ext(true); } });
  root.addEventListener('dblclick', e => {
    const rz = e.target.closest('[data-lvrz]'); if (!rz) { return; }
    e.stopPropagation(); delete cfg().widths[rz.dataset.lvrz]; st.rzAt = Date.now(); renderTop(); renderRes();
    const sp = document.querySelector('.lv-side'); if (sp && sp._ext) { sp._ext(); }
  });
  root.addEventListener('dragend', endDrag, true);
  root.addEventListener('dragover', e => {
    if (!dragId) { return; }
    const g = e.target.closest('[data-lgrp]'), r = e.target.closest('[data-task]');
    const tgt = g || (r && +r.dataset.task !== dragId ? r : null);
    root.querySelectorAll('.lv-over').forEach(x => { if (x !== tgt) { x.classList.remove('lv-over'); } });
    if (!tgt) { return; }
    e.preventDefault(); e.dataTransfer.dropEffect = 'move'; tgt.classList.add('lv-over');
  });
  root.addEventListener('drop', async e => {
    if (!dragId) { return; }
    const id = dragId, g = e.target.closest('[data-lgrp]'), r = e.target.closest('[data-task]');
    e.preventDefault(); endDrag();
    const t = D.tasks.find(x => x.id === id); if (!t) { return; }
    if (g) {
      const segs = g.dataset.lgrp.split('|').map(x => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; });
      const ch = [], skip = [];
      segs.forEach(([f, v]) => {
        if (!LV_FIELDS[f] || String(LV_FIELDS[f].kind === 'bool' ? (LV_FIELDS[f].val(t) ? 'Ναι' : 'Όχι') : LV_FIELDS[f].val(t)) === v) { return; }
        const op = setter(f, v); if (op) { ch.push(Object.assign({f, v}, op)); } else { skip.push(LV_FIELDS[f].label); }
      });
      if (!ch.length) { toast(skip.length ? 'Το «' + skip.join(', ') + '» δεν αλλάζει με σύρσιμο' : 'Η εργασία είναι ήδη εκεί'); return; }
      const ok = await cnpConfirm(`Αλλαγή της #${t.id} «${t.title}»:\n\n${ch.map(c => '• ' + LV_FIELDS[c.f].label + ': ' + LV_FIELDS[c.f].val(t) + ' → ' + c.v).join('\n')}${skip.length ? '\n\n(δεν αλλάζει με σύρσιμο: ' + skip.join(', ') + ')' : ''}`,
        {title: 'Αλλαγή με σύρσιμο', ok: 'Ναι, άλλαξέ το', cancel: 'Όχι'});
      if (!ok) { return; }
      /* αισιόδοξα: τοπικά ΤΩΡΑ — η εργασία πάει αμέσως στη νέα ομάδα */
      const loc = Object.assign({}, ...ch.map(c => c.loc)), before = {};
      Object.keys(loc).forEach(k => { before[k] = t[k]; });
      local(t, loc); renderRes(); renderTop();
      let fail = '';
      for (const c of ch) {
        let rr;
        if (c.kind === 'move') { rr = await window.CNP.cnpMoveTask(id, c.val, ''); if (!rr.ok) { fail = rr.cancelled ? 'ακυρώθηκε' : (rr.error || 'δεν επιτρέπεται'); } }
        else if (c.kind === 'project') { rr = await api('task_project', {task: id, project: c.val}).catch(er => ({err: er.message})); if (rr.err) { fail = rr.err; } }
        /* (05/11/2026) ίδιοι διάλογοι με την καρτέλα: ημερομηνίες υλοποίησης / σύγκρουση ώρας — όχι αδιέξοδο στο 409 */
        else { rr = await window.CNP.cnpSaveTaskAsk(id, {[c.key]: c.val}); if (!rr.ok) { fail = rr.cancelled ? 'ακυρώθηκε' : (rr.error || 'δεν επιτρέπεται'); } }
        if (fail) { break; }
      }
      if (fail) { delete st.pending[id]; Object.assign(t, before); renderRes(); renderTop(); toast('Δεν άλλαξε: ' + fail, true); }
      else {
        toast('✓ #' + id + ': ' + ch.map(c => LV_FIELDS[c.f].label + ' → ' + c.v).join(' · '));
        /* άλλαξε κατάσταση υποεργασίας → διαφέρει πια από τη γονική; */
        if (ch.some(c => c.f === 'status') && t.parent) { await askStatusSync(t, D.tasks.find(x => x.id === +t.parent)); }
      }
      await silentReload();
      return;
    }
    if (r && +r.dataset.task !== id) {
      const pid = +r.dataset.task, p0 = D.tasks.find(x => x.id === pid);
      if (t.parent === pid) { toast('Είναι ήδη υποεργασία της #' + pid); return; }
      const ok = await cnpConfirm(`Να γίνει η #${id} «${t.title}» υποεργασία της #${pid} «${p0 ? p0.title : ''}»;`, {title: 'Υποεργασία με σύρσιμο', ok: 'Ναι', cancel: 'Όχι'});
      if (!ok) { return; }
      /* ΑΜΕΣΩΣ κάτω από τη γονική (ανοιχτή) — ο server ενημερώνεται στο παρασκήνιο */
      const oldP = t.parent || null;
      local(t, {parent: pid}); st.openSubs.add(pid); saveUi(); renderRes();
      const rr = await api('task_parent', {task: id, parent: pid}).catch(er => ({err: er.message}));
      if (rr.err) { delete st.pending[id]; t.parent = oldP; renderRes(); toast(rr.err, true); await silentReload(); return; }
      toast('✓ Η #' + id + ' είναι τώρα υποεργασία της #' + pid);
      await askStatusSync(t, p0);
      await silentReload();
    }
  });
  renderTop();
  cnpSearch('lfQ', v => { cfg().q = v; renderRes(); renderTop(); }, 180);
  lastQs = cfg().open + '|' + (cfg().subs === 'nest' ? 1 : 0) + '|' + JSON.stringify(cfg().rules.filter(r => r.f === 'created' || r.f === 'done'));
  await load();
};


/* ═════════ 🎯 ΠΛΑΝΟ ΗΜΕΡΑΣ (managers) ═════════ */
R.triage = async function () {
  setTop('Πλάνο ημέρας', 'Πρόταση: με ποια tickets ασχολούμαστε σήμερα — κρισιμότητα · αναμονή · SLA');
  const c = $('#content');
  cnpSkel(c, '<div class="skel" style="height:340px"></div>');
  let dErr = null;
  const d = await api('triage').catch(e => { dErr = e; return null; });
  if (!d) { c.innerHTML = cnpDenied(dErr); return; }
  const sm = d.summary;
  const whyChip = (label, v, cls) => v > 0 ? `<span class="pill ${cls}" title="${label}">${label} +${v}</span>` : '';
  c.innerHTML = `
  <div class="grid g4" style="margin-bottom:16px">
    ${suStat(I.ticket, sm.open, 'Ανοιχτά tickets', sm.open ? 'var(--brand)' : 'var(--ok)')}
    ${suStat(I.chat, sm.waiting, 'Περιμένουν απάντησή μας', sm.waiting ? 'var(--warn)' : 'var(--ok)')}
    ${suStat(I.alert, sm.slaRisk, 'SLA σε κίνδυνο / εκτός', sm.slaRisk ? 'var(--bad)' : 'var(--ok)')}
    ${suStat(I.user, sm.unassigned, 'Χωρίς ανάθεση', sm.unassigned ? 'var(--warn)' : 'var(--ok)')}
  </div>
  <div class="card"><div class="card-h">${I.target} Πρόταση ημέρας — με σειρά προτεραιότητας
    <span class="mut" style="margin-left:auto;font-size:11px;font-weight:400">σκορ = κρισιμότητα + αναμονή + SLA + συμβόλαιο + παλαιότητα</span></div>
  ${d.plan.map((t, i) => `
    <div class="set-row" data-tgo="${t.id}" style="cursor:pointer;gap:11px;${i < 3 ? 'background:color-mix(in srgb, var(--warn) 6%, transparent)' : ''}">
      <b style="font-size:15px;color:${i < 3 ? 'var(--bad)' : 'var(--mut)'};width:26px;text-align:center">${i + 1}</b>
      <div style="flex:1;min-width:0">
        <b style="font-size:13px">#${esc(t.tid)} — ${esc(t.title)}</b>
        <div class="mut" style="font-size:11.5px">${esc(t.client || '—')}
          ${t.flag ? ' · ' + esc(adminName(t.flag)) : ' · <b style="color:var(--warn)">χωρίς ανάθεση</b>'}
          ${t.waiting ? ` · περιμένει ${t.waitH < 24 ? t.waitH + 'ω' : Math.round(t.waitH / 24) + 'ημ'}` : ''}</div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px">
          ${whyChip('Κρισιμότητα', t.why.urgency, t.urgency === 'High' ? 'pill-bad' : 'pill-mut')}
          ${whyChip('Αναμονή', t.why.wait, 'pill-warn')}
          ${whyChip('SLA', t.why.sla, t.why.sla >= 30 ? 'pill-bad' : 'pill-warn')}
          ${whyChip('Συμβόλαιο', t.why.contract, 'pill-info')}
          ${whyChip('Παλαιότητα', t.why.age, 'pill-mut')}
        </div>
      </div>
      ${t.suggestAssignee ? `<button class="btn btn-sm btn-o" data-assign="${t.id}" data-aid="${t.suggestAssignee.id}"
        title="Έχει λύσει ${t.suggestAssignee.solved} παρόμοια" onclick="event.stopPropagation()">${I.bulb} ${esc(t.suggestAssignee.name.split(' ')[0])} ${t.suggestAssignee.solved}×</button>` : ''}
      <div style="text-align:right">
        <b style="font-size:19px;color:${t.score >= 60 ? 'var(--bad)' : t.score >= 35 ? 'var(--warn)' : 'var(--ok)'}">${t.score}</b>
        <div class="mut" style="font-size:10px">σκορ</div>
      </div>
    </div>`).join('') || '<div class="empty" style="padding:30px">Κανένα ανοιχτό ticket 🎉</div>'}
  </div>
  <div class="grid g2">
    <div class="card"><div class="card-h">${I.repeat} Επαναλαμβανόμενα προβλήματα (90 ημ.)</div>
      <div class="card-b" id="trRec"><div class="skel" style="height:60px"></div></div></div>
    <div class="card"><div class="card-h">${I.heart} Υγεία πελατών — χαμηλότερο σκορ πρώτα</div>
      <div class="card-b" id="trHealth"><div class="skel" style="height:60px"></div></div></div>
  </div>`;
  $$('[data-tgo]').forEach(r => r.onclick = () => go('inbox', +r.dataset.tgo));
  $$('[data-assign]').forEach(b => b.onclick = async e => {
    e.stopPropagation();
    if (!(await cnpConfirm(`Ανάθεση στον/στην ${b.textContent.trim().slice(2)};`, {title: I.bulb + ' Έξυπνη ανάθεση', ok: 'Ανάθεση'}))) return;
    const r = await api('ticket_update', {ticket: +b.dataset.assign, flag: +b.dataset.aid}).catch(er => ({ok: false, msg: er.message}));
    if (!r.ok) { toast(r.msg || 'Η ανάθεση δεν έγινε', true); return; }   // 200 {ok:false} όταν αρνηθεί το WHMCS (05/11/2026)
    toast('Ανατέθηκε ✓'); R.triage();
  });
  // lazy: επαναλαμβανόμενα + υγεία
  api('recurrent').then(r => {
    $('#trRec').innerHTML = r.clusters.length ? r.clusters.map(cl => `
      <details class="set-row" style="display:block">
        <summary style="cursor:pointer;display:flex;gap:8px;align-items:baseline">
          <span class="pill pill-bad">${cl.count}×</span>
          <b style="font-size:12.5px;flex:1">${esc(cl.label)}</b>
          <span class="mut" style="font-size:10.5px">${cl.clients.length} πελάτες</span></summary>
        <div style="padding:7px 4px;font-size:12px">
          ${cl.tickets.map(t => `<div data-tgo2="${t.id}" style="cursor:pointer;padding:2px 0">
            ${I.ticket} <b>#${esc(t.tid)}</b> ${esc(t.title)} <span class="mut">· ${esc(t.client || '')} · ${dShort(t.date)} · ${esc(t.status)}</span></div>`).join('')}
          <div class="mut" style="margin-top:5px;font-size:11px">${I.bulb} Υποψήφιο για μόνιμη λύση / εγγραφή στη Γνώση / έργο πελάτη</div>
        </div>
      </details>`).join('') : '<div class="empty" style="padding:16px">Κανένα μοτίβο — καλό σημάδι 🎉</div>';
    $$('#trRec [data-tgo2]').forEach(x => x.onclick = () => go('inbox', +x.dataset.tgo2));
  }).catch(() => {});
  api('client_health').then(r => {
    $('#trHealth').innerHTML = r.clients.length ? r.clients.map(cH => `
      <div class="set-row" data-cgo="${cH.client}" style="cursor:pointer">
        <b style="font-size:15px;width:36px;text-align:center;color:${cH.score < 50 ? 'var(--bad)' : cH.score < 75 ? 'var(--warn)' : 'var(--ok)'}">${cH.score}</b>
        <div style="flex:1;min-width:0"><b style="font-size:12.5px">${esc(cH.name)}</b>
          <div class="mut" style="font-size:10.5px">${cH.tickets90} tickets/90ημ${cH.open ? ` · ${cH.open} ανοιχτά` : ''}${cH.slaBreaches ? ` · ${cH.slaBreaches} SLA σπασμένα` : ''}${cH.owed !== null && cH.owed ? ` · οφείλει ${cH.owed}€` : (cH.owedFlag ? ' · έχει οφειλή' : '')}</div></div>
        <span class="mut">→</span></div>`).join('') : '<div class="empty" style="padding:16px">—</div>';
    $$('#trHealth [data-cgo]').forEach(x => x.onclick = () => { window.CNP.go('client360'); });
  }).catch(() => {});
};

/* ═════════ 📚 ΓΝΩΣΗ — «το έχω ξαναλύσει;» ═════════ */
R.knowledge = async function () {
  setTop('Βάση γνώσης', 'Έχει ξαναλυθεί αυτό; Και ποιος ξέρει πώς');
  const c = $('#content');
  const st = R.knowledge._st = R.knowledge._st || {q: '', prod: '', sort: 'uses', mine: false, closed: window.CNP.cnpUiObj('grp:knowledge'), page: {}};
  const PER = 25;   // πόσα άρθρα ανά ομάδα πριν το «Περισσότερα»
  let D = {items: [], products: [], unfiled: 0};
  const prod = id => D.products.find(p => p.id === +id);
  const KSORT = {uses: 'Πιο χρήσιμα', recent: 'Πιο πρόσφατα', title: 'Αλφαβητικά'};

  c.innerHTML = `
  <div class="fbar">
    ${fChip('Αναζήτηση', `<input class="fchip-s" id="kQ" value="${esc(st.q)}"
      placeholder="τίτλο, λέξεις-κλειδιά, κείμενο λύσης, προϊόν…" style="width:300px">`, !!st.q, '')}
    ${fChip('Ταξινόμηση', `<select class="fchip-s" id="kSort">${Object.entries(KSORT).map(([k, l]) =>
      `<option value="${k}" ${st.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`, false, '')}
    <button type="button" class="fchip fchip-b${st.mine ? ' on' : ''}" id="kMine">${
      st.mine ? '✓ ' : ''}Μόνο δικά μου</button>
    <span class="fbar-sp"></span>
    <button class="fchip" id="kDeep" title="Ψάξε και στο ιστορικό των tickets">${I.ticket} Και στα tickets</button>
    <button class="fchip" id="kImp" title="Εισαγωγή από online τεκμηρίωση/εγχειρίδιο">${I.download} Εισαγωγή από URL</button>
    <button class="fchip fchip-go" id="kNew">${I.plus} Προσθήκη γνώσης</button>
  </div>
  <div class="fchips">
    <button class="kb-chip${st.prod === '' ? ' on' : ''}" data-kprod="">Όλα <b id="kcAll"></b></button>
    <span class="chipwrap" id="kProdChips"></span>
  </div>
  <div id="kForm"></div>
  <div id="kRes"></div>
  <div id="kbBulk" class="kb-bulk" style="display:none"></div>
  <div id="kbList"><div class="skel" style="height:120px"></div></div>`;

  /* ── κάρτα γνώσης ── */
  const kbBox = k => {
    const p = prod(k.areaId);
    return `<details class="kb-item" data-kbid="${k.id}">
      <summary>
        <input type="checkbox" class="kb-pick" value="${k.id}" title="Επιλογή για μαζική ενέργεια"
          onclick="event.stopPropagation()">
        <span class="kb-dot" style="background:${p ? p.color : '#8595ac'}"></span>
        <b>${esc(k.title)}</b>
        <span class="kb-sum-meta">
          ${(k.relAreas || []).map(r => { const rp = prod(r); return rp ? `<span class="kb-tag" style="background:${rp.color}18;color:${rp.color}">${esc(rp.name)}</span>` : ''; }).join('')}
          ${k.tags ? `<span class="kb-tag kb-tag-mut">${esc(k.tags)}</span>` : ''}
          ${k.uses ? `<span class="mut">${k.uses}× χρήση</span>` : ''}
        </span>
      </summary>
      <div class="kb-body">
        <div class="kb-sol" data-kbsol="${k.id}">${esc(k.excerpt || '')}${(k.excerpt || '').length >= 400 ? '…' : ''}</div>
        <div class="kb-foot">
          <span class="mut">${k.by ? esc(k.by) : ''}${k.at ? ' · ' + dShort(k.at) : ''}${k.keywords ? ' · ' + esc(k.keywords) : ''}</span>
          <span style="flex:1"></span>
          <button class="btn btn-sm btn-o" data-kcopy="${k.id}" title="Αντιγραφή λύσης">${I.copy}</button>
          ${cnpCan('support.kb_edit') ? `<button class="btn btn-sm btn-o" data-kedit="${k.id}">${I.edit} Επεξεργασία</button>
          <button class="btn btn-sm btn-o" style="color:var(--bad)" data-kdel="${k.id}">${I.trash}</button>` : ''}
        </div>
      </div>
    </details>`;
  };

  /* ── καθολικό φιλτράρισμα (τίτλος + λέξεις + ετικέτες + λύση + όνομα προϊόντος) ── */
  const norm = s => String(s || '').toLowerCase()
    .replace(/[άἀ]/g, 'α').replace(/έ/g, 'ε').replace(/ή/g, 'η').replace(/[ίϊΐ]/g, 'ι')
    .replace(/ό/g, 'ο').replace(/[ύϋΰ]/g, 'υ').replace(/ώ/g, 'ω').replace(/ς/g, 'σ');
  const match = k => {
    if (!st.q) return true;
    const p = prod(k.areaId), rel = (k.relAreas || []).map(r => (prod(r) || {}).name || '').join(' ');
    // excerpt αντί για ολόκληρη τη λύση (η λίστα δεν την κατεβάζει πια)· για βαθιά
    // αναζήτηση μέσα στο πλήρες κείμενο υπάρχει το «Και στα tickets» (server-side).
    return norm([k.title, k.keywords, k.tags, k.excerpt, p ? p.name : '', rel].join(' ')).includes(norm(st.q));
  };

  const render = () => {
    let list = D.items.filter(match);
    if (st.prod !== '') {
      const pid = +st.prod;
      list = st.prod === 'none' ? D.items.filter(k => !k.areaId && match(k))
        : list.filter(k => k.areaId === pid || (k.relAreas || []).includes(pid));
    }
    if (st.mine) list = list.filter(k => k.byId === S.boot.me.id);
    list.sort(st.sort === 'title' ? (a, b) => a.title.localeCompare(b.title, 'el')
      : st.sort === 'recent' ? (a, b) => (b.at || '').localeCompare(a.at || '') || b.id - a.id
        : (a, b) => b.uses - a.uses || b.id - a.id);

    // ομαδοποίηση ανά κύριο προϊόν
    const groups = [];
    D.products.forEach(p => {
      const items = list.filter(k => k.areaId === p.id);
      const related = list.filter(k => k.areaId !== p.id && (k.relAreas || []).includes(p.id));
      if (items.length || (st.prod !== '' && related.length)) groups.push({p, items, related});
    });
    const none = list.filter(k => !k.areaId);
    if (none.length) groups.push({p: {id: 0, name: 'Χωρίς προϊόν', color: '#8595ac'}, items: none, related: []});

    $('#kbList').innerHTML = list.length ? groups.map(g => `
      <div class="card kb-group">
        <div class="card-h kb-ghead" data-kgrp="${g.p.id}">
          <span class="kb-gbar" style="background:${g.p.color}"></span>
          ${esc(g.p.name)}
          <span class="kb-n">${g.items.length}</span>
          <span style="flex:1"></span>
          <span class="kb-gchev ${st.closed[g.p.id] ? '' : 'open'}">${I.chev || '⌄'}</span>
        </div>
        <div class="card-b kb-gbody" ${st.closed[g.p.id] ? 'style="display:none"' : ''}>
          ${(() => {
            // σελιδοποίηση ανά ομάδα: κάθε σελίδα ΑΝΤΙΚΑΘΙΣΤΑ την προηγούμενη —
            // το ύψος της ενότητας μένει σταθερό, όσα άρθρα κι αν έχει το προϊόν.
            const pages = Math.max(1, Math.ceil(g.items.length / PER));
            const page = Math.min(Math.max(1, st.page[g.p.id] || 1), pages);
            const from = (page - 1) * PER;
            const slice = g.items.slice(from, from + PER);
            return (slice.map(kbBox).join('') || '<div class="mut" style="font-size:12.5px;padding:4px 2px">Καμία δική του καταχώρηση.</div>')
              + (pages > 1 ? `<div class="kb-pager">
                  <span class="mut"><b>${from + 1}–${from + slice.length}</b> από <b>${g.items.length}</b></span>
                  <span style="flex:1"></span>
                  <button class="btn btn-o btn-sm" data-kpg="${g.p.id}:1" ${page === 1 ? 'disabled' : ''} title="Πρώτη">«</button>
                  <button class="btn btn-o btn-sm" data-kpg="${g.p.id}:${page - 1}" ${page === 1 ? 'disabled' : ''}>‹ Προηγούμενη</button>
                  <span class="kb-pgn">${page} / ${pages}</span>
                  <button class="btn btn-o btn-sm" data-kpg="${g.p.id}:${page + 1}" ${page === pages ? 'disabled' : ''}>Επόμενη ›</button>
                  <button class="btn btn-o btn-sm" data-kpg="${g.p.id}:${pages}" ${page === pages ? 'disabled' : ''} title="Τελευταία">»</button>
                </div>` : '');
          })()}
          ${g.related.length ? `<div class="kb-rel"><div class="kb-rel-h">${I.link} Συναφή από άλλα προϊόντα <span class="kb-n">${g.related.length}</span></div>
            ${g.related.slice(0, PER).map(kbBox).join('')}</div>` : ''}
        </div>
      </div>`).join('')
      : `<div class="card"><div class="empty" style="padding:40px">
          <div class="big">${I.book}</div>
          <b style="color:var(--ink);font-size:15px">${st.q || st.prod !== '' || st.mine ? 'Κανένα αποτέλεσμα' : 'Η βιβλιοθήκη είναι άδεια'}</b>
          <div class="mut" style="font-size:12.5px;margin-top:6px">${st.q || st.prod !== '' || st.mine
            ? 'Δοκίμασε άλλη λέξη ή καθάρισε τα φίλτρα.'
            : 'Κάθε λύση που καταγράφεις εδώ γλιτώνει χρόνο στην επόμενη φορά.'}</div>
          <button class="btn btn-p" id="kNew2" style="margin-top:14px">${I.plus} Προσθήκη γνώσης</button></div></div>`;

    $('#kcAll').textContent = D.items.length;
    $('#kProdChips').innerHTML = D.products.filter(p => p.count).map(p =>
      `<button class="kb-chip${st.prod == p.id ? ' on' : ''}" data-kprod="${p.id}" style="--kc:${p.color}">
        <span class="kb-dot" style="background:${p.color}"></span>${esc(p.name)} <b>${p.count}</b></button>`).join('')
      + (D.unfiled ? `<button class="kb-chip${st.prod === 'none' ? ' on' : ''}" data-kprod="none">Χωρίς προϊόν <b>${D.unfiled}</b></button>` : '');
    bindList();
  };

  const bindList = () => {
    $$('[data-kprod]').forEach(b => b.onclick = () => { st.prod = b.dataset.kprod; st.page = {}; render(); });
    $$('.kb-ghead').forEach(h => h.onclick = () => {
      const id = h.dataset.kgrp; st.closed[id] = !st.closed[id];
      const body = h.nextElementSibling;
      body.style.display = st.closed[id] ? 'none' : '';
      h.querySelector('.kb-gchev').classList.toggle('open', !st.closed[id]);
    });
    // πλήρες κείμενο ΜΟΝΟ όταν ανοίξει το άρθρο (η λίστα φέρνει μόνο απόσπασμα)
    $$('.kb-item').forEach(d => d.addEventListener('toggle', async () => {
      if (!d.open) { return; }
      const box = d.querySelector('.kb-sol');
      if (!box || box.dataset.loaded) { return; }
      box.dataset.loaded = '1';
      const r = await api('kb_get&id=' + box.dataset.kbsol).catch(() => null);
      if (r && r.solution) {
        box.innerHTML = window.CNP.cnpBalanced(r.solution);
        // κάθε πίνακας σε δικό του scroller — αλλιώς οι στήλες στριμώχνονται και
        // οι επικεφαλίδες σπάνε στη μέση σε στενές οθόνες
        box.querySelectorAll('table').forEach(t => {
          if (t.parentElement && t.parentElement.classList.contains('kb-tw')) { return; }
          const w = document.createElement('div');
          w.className = 'kb-tw';
          t.replaceWith(w);
          w.appendChild(t);
        });
        const k = D.items.find(x => x.id === +box.dataset.kbsol);
        if (k) { k.solution = r.solution; }
      }
    }));
    $$('[data-kedit]').forEach(b => b.onclick = async e => {
      e.preventDefault(); e.stopPropagation();
      const k = D.items.find(x => x.id === +b.dataset.kedit);
      if (k && !k.solution) {                       // η φόρμα χρειάζεται το πλήρες κείμενο
        const r = await api('kb_get&id=' + k.id).catch(() => null);
        if (r) { k.solution = r.solution; }
      }
      openForm(k);
    });
    $$('[data-kcopy]').forEach(b => b.onclick = async e => {
      e.preventDefault(); e.stopPropagation();
      const k = D.items.find(x => x.id === +b.dataset.kcopy);
      if (k && !k.solution) {
        const r = await api('kb_get&id=' + k.id).catch(() => null);
        if (r) { k.solution = r.solution; }
      }
      navigator.clipboard.writeText(k.solution || '').then(() => { toast('Η λύση αντιγράφηκε'); api('kb_use', {id: k.id}).catch(() => {}); });
    });
    $$('[data-kdel]').forEach(b => b.onclick = async e => {
      e.preventDefault(); e.stopPropagation();
      if (!(await cnpConfirm('Διαγραφή αυτής της γνώσης από τη βιβλιοθήκη;', {danger: true, ok: 'Διαγραφή'}))) return;
      await api('kb_del', {id: +b.dataset.kdel}); toast('Διαγράφηκε'); load();
    });
    $$('[data-kpg]').forEach(b => b.onclick = () => {
      if (b.disabled) { return; }
      const parts = b.dataset.kpg.split(':');
      st.page[parts[0]] = +parts[1];
      render();
      // φέρε την κορυφή της ενότητας στο οπτικό πεδίο — βλέπεις αμέσως τα νέα αποτελέσματα
      const head = document.querySelector('.kb-ghead[data-kgrp="' + parts[0] + '"]');
      if (head) { head.scrollIntoView({behavior: 'smooth', block: 'start'}); }
    });
    const n2 = $('#kNew2'); if (n2) n2.onclick = () => openForm(null);
    $$('.kb-pick').forEach(c => c.onchange = bulkBar);
    bulkBar();
  };

  /* ── μαζικές ενέργειες: εμφανίζεται μόλις επιλέξεις έστω ένα ── */
  const picked = () => $$('.kb-pick').filter(c => c.checked).map(c => +c.value);
  const bulkBar = () => {
    const bar = $('#kbBulk');
    if (!bar) { return; }
    const ids = picked();
    if (!ids.length) { bar.style.display = 'none'; bar.innerHTML = ''; return; }
    bar.style.display = '';
    bar.innerHTML = `
      <b>${ids.length}</b> επιλεγμένα
      <button class="btn btn-o btn-sm" id="kbAll">Επιλογή όλων (${$$('.kb-pick').length})</button>
      <button class="btn btn-o btn-sm" id="kbNone">Καθαρισμός</button>
      <span style="flex:1"></span>
      <select class="inp" id="kbArea" style="width:auto;min-width:150px">
        <option value="">— ορισμός προϊόντος —</option>
        <option value="0">χωρίς προϊόν</option>
        ${D.products.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
      <input class="inp" id="kbTags" placeholder="ετικέτες…" style="width:130px">
      <button class="btn btn-o btn-sm" id="kbTagGo">Ορισμός ετικετών</button>
      ${S.boot.me.full ? `<button class="btn btn-sm" id="kbDel"
        style="background:var(--bad);color:#fff">${I.trash} Διαγραφή ${ids.length}</button>` : ''}`;
    $('#kbAll').onclick = () => { $$('.kb-pick').forEach(c => c.checked = true); bulkBar(); };
    $('#kbNone').onclick = () => { $$('.kb-pick').forEach(c => c.checked = false); bulkBar(); };
    $('#kbArea').onchange = async () => {
      const v = $('#kbArea').value;
      if (v === '') { return; }
      const r = await api('kb_bulk', {op: 'area', ids: picked(), areaId: +v}).catch(e => ({err: e.message}));
      if (r.err) { toast(r.err, true); return; }
      toast(`Ορίστηκε προϊόν σε ${r.n} άρθρα`);
      await load();
    };
    $('#kbTagGo').onclick = async () => {
      const r = await api('kb_bulk', {op: 'tags', ids: picked(), tags: $('#kbTags').value}).catch(e => ({err: e.message}));
      if (r.err) { toast(r.err, true); return; }
      toast(`Ενημερώθηκαν ${r.n} άρθρα`);
      await load();
    };
    const del = $('#kbDel');
    if (del) {
      del.onclick = async () => {
        const ids2 = picked();
        if (!(await cnpConfirm(`Οριστική διαγραφή ${ids2.length} άρθρων από τη βιβλιοθήκη;`,
          {title: I.alert + ' Μαζική διαγραφή', danger: true, ok: 'Διαγραφή ' + ids2.length}))) { return; }
        const r = await api('kb_bulk', {op: 'delete', ids: ids2}).catch(e => ({err: e.message}));
        if (r.err) { toast(r.err, true); return; }
        toast(`Διαγράφηκαν ${r.n} άρθρα`);
        await load();
      };
    }
  };

  /* ── φόρμα: ΚΛΕΙΣΤΗ by default, ανοίγει με κουμπί ── */
  const openForm = (k) => {
    const sel = k ? (k.relAreas || []) : [];
    $('#kForm').innerHTML = `<div class="card kb-form">
      <div class="card-h">${k ? I.edit + ' Επεξεργασία γνώσης' : I.plus + ' Νέα καταχώρηση γνώσης'}</div>
      <div class="card-b">
        <input type="hidden" id="knId" value="${k ? k.id : 0}">
        <label>Τίτλος προβλήματος</label>
        <input class="inp" id="knT" placeholder="π.χ. 3CX δεν στέλνει voicemail email" value="${esc(k ? k.title : '')}">
        <div class="frow" style="margin-top:11px">
          <div><label>Προϊόν</label>
            <select class="inp" id="knA"><option value="0">— χωρίς προϊόν —</option>
              ${D.products.map(p => `<option value="${p.id}" ${k && k.areaId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
          <div><label>Λέξεις-κλειδιά <span class="mut">(βοηθούν την αναζήτηση)</span></label>
            <input class="inp" id="knK" placeholder="3cx, voicemail, smtp" value="${esc(k ? k.keywords : '')}"></div>
        </div>
        <label style="margin-top:11px;display:block">Συναφή προϊόντα <span class="mut">(εμφανίζεται και στις δικές τους ενότητες)</span></label>
        <div class="kb-rel-pick">${D.products.map(p => `<label class="kb-relchk"><input type="checkbox" class="knR" value="${p.id}" ${sel.includes(p.id) ? 'checked' : ''}>
          <span class="kb-dot" style="background:${p.color}"></span>${esc(p.name)}</label>`).join('')}</div>
        <label style="margin-top:11px;display:block">Ετικέτες <span class="mut">(ελεύθερες)</span></label>
        <input class="inp" id="knG" placeholder="π.χ. voip, urgent" style="max-width:280px" value="${esc(k ? k.tags : '')}">
        <label style="margin-top:11px;display:block">Η λύση — βήμα-βήμα</label>
        ${rteHtml('knS', k ? k.solution : '', '1. Πρώτο βήμα · 2. Δεύτερο βήμα · …', {min: 190})}
        <div style="display:flex;gap:9px;margin-top:14px;justify-content:flex-end">
          <button class="btn btn-o" id="knCancel">Άκυρο</button>
          <button class="btn btn-p" id="knAdd">${I.save} Αποθήκευση</button></div>
      </div></div>`;
    $('#kForm').scrollIntoView({behavior: 'smooth', block: 'nearest'});
    setTimeout(() => $('#knT').focus(), 40);
    $('#knCancel').onclick = () => { $('#kForm').innerHTML = ''; };
    $('#knAdd').onclick = async () => {
      const r2 = await api('kb_save', {id: +$('#knId').value, title: $('#knT').value,
        keywords: $('#knK').value, tags: $('#knG').value, solution: rteVal('knS'),
        areaId: +$('#knA').value, relAreas: $$('.knR').filter(x => x.checked).map(x => +x.value)}).catch(e => ({err: e.message}));
      if (r2.err) { toast(r2.err, true); return; }
      toast('Αποθηκεύτηκε στη βιβλιοθήκη');
      $('#kForm').innerHTML = '';
      load();
    };
  };

  /* ── βαθιά αναζήτηση: και στο ιστορικό tickets ── */
  const deep = async () => {
    const q = $('#kQ').value.trim();
    if (q.length < 3) { toast('Γράψε τουλάχιστον 3 χαρακτήρες', true); return; }
    $('#kRes').innerHTML = '<div class="skel" style="height:120px"></div>';
    const r = await api('ksearch&q=' + encodeURIComponent(q)).catch(() => ({kb: [], tickets: []}));
    $('#kRes').innerHTML = `<div class="card"><div class="card-h">${I.ticket} Παρόμοια tickets στο ιστορικό
        <span class="kb-n">${r.tickets.length}</span><span style="flex:1"></span>
        <button class="btn btn-sm btn-o" id="kResX">Κλείσιμο</button></div>
      <div class="card-b">${r.tickets.length ? r.tickets.map(t => `
        <div class="set-row" data-tgo="${t.id}" style="cursor:pointer">
          <span class="pill ${t.status === 'Closed' ? 'pill-ok' : 'pill-info'}">${t.status === 'Closed' ? '✓ λύθηκε' : esc(t.status)}</span>
          <div style="flex:1;min-width:0"><b style="font-size:12.5px">#${esc(t.tid)} — ${esc(t.title)}</b>
            <span class="mut" style="font-size:11px"> · ${esc(t.client || '—')} · ${dShort(t.last)}</span></div>
          <span class="mut">→</span></div>`).join('')
        : '<div class="empty" style="padding:16px">Τίποτα παρόμοιο — ίσως είναι η πρώτη φορά. Μόλις το λύσεις, καταχώρησέ το εδώ!</div>'}</div></div>`;
    $$('#kRes [data-tgo]').forEach(x => x.onclick = () => go('inbox', +x.dataset.tgo));
    $('#kResX').onclick = () => { $('#kRes').innerHTML = ''; };
  };

  const load = async () => {
    D = await api('kb_list').catch(() => ({items: [], products: [], unfiled: 0}));
    render();
  };

  let qt;
  cnpSearch('kQ', v => { st.q = v; st.page = {}; render(); }, 180);
  $('#kQ').onkeydown = e => { if (e.key === 'Enter') deep(); };
  $('#kDeep').onclick = deep;
  $('#kNew').onclick = () => openForm(null);
  $('#kImp').onclick = () => openImport(D.products, load);
  $('#kSort').onchange = () => { st.sort = $('#kSort').value; render(); };
  /* Κουμπί που ανάβει αντί για κουτάκι μέσα σε κουμπάκι: το φίλτρο ΕΙΝΑΙ η
     τιμή του, δεν έχει ετικέτα+τιμή σαν τα υπόλοιπα. Ξαναζωγραφίζουμε τη
     γραμμή για να αλλάξει η όψη του. */
  $('#kMine').onclick = () => { st.mine = !st.mine; st.page = {}; R.knowledge(); };
  await load();
};


/* ═════════ 🌐 Εισαγωγή γνώσης από online τεκμηρίωση ═════════
   Δίνεις το URL ενός εγχειριδίου· αν το site είναι WordPress (π.χ. BetterDocs)
   κατεβαίνει ΟΛΟΣ ο κατάλογος άρθρων και διαλέγεις τι θα μπει στην τράπεζα. */
function openImport(products, reload) {
  const ovl = document.createElement('div'); ovl.className = 'ovl show'; ovl.style.zIndex = 300;
  ovl.innerHTML = `<div class="pal-box" style="margin:6vh auto 0;max-width:760px" onclick="event.stopPropagation()">
    <div style="padding:20px 22px" id="impBody">
      <b style="font-size:16px;color:var(--ink);display:flex;align-items:center;gap:9px">${I.download} Εισαγωγή γνώσης από URL</b>
      <div class="mut" style="font-size:12.5px;margin-top:4px">
        Δώσε τη διεύθυνση ενός online εγχειριδίου. Αν βρεθεί κατάλογος άρθρων, θα τα δεις όλα και θα διαλέξεις.</div>
      <div style="display:flex;gap:8px;margin-top:14px">
        <input class="inp" id="impUrl" placeholder="https://example.com/docs/εγχειρίδιο-χρήσης/" style="flex:1">
        <button class="btn btn-p" id="impGo">${I.search} Ανάλυση</button>
      </div>
      <div id="impRes" style="margin-top:14px"></div>
    </div></div>`;
  document.body.appendChild(ovl);
  const box = ovl.querySelector('.pal-box');
  setTimeout(() => $('#impUrl', ovl).focus(), 40);

  const probe = async () => {
    const url = $('#impUrl', ovl).value.trim();
    if (!url) { toast('Δώσε URL', true); return; }
    const res = $('#impRes', ovl);
    cnpSkel(res, '<div class="skel" style="height:120px"></div>');
    const d = await api('kb_import_probe', {url}).catch(e => ({err: e.message}));
    if (d.err) { res.innerHTML = `<div class="mut" style="color:var(--bad);font-size:13px">${esc(d.err)}</div>`; return; }
    const cats = d.cats || {};
    const byCat = {};
    d.items.forEach(it => { (byCat[it.catName || '—'] = byCat[it.catName || '—'] || []).push(it); });
    res.innerHTML = `
      <div class="set-row" style="border:0;padding:0 0 10px">
        <div><b style="color:var(--ink)">${d.items.length} άρθρα</b>
          <span class="mut" style="font-size:12px"> · ${esc(d.site)}${d.mode === 'wp' ? ' · WordPress' : ''}</span></div>
        <button class="btn btn-o btn-sm" id="impAll">Επιλογή όλων</button>
        <button class="btn btn-o btn-sm" id="impNone">Καμία</button>
      </div>
      <div class="frow" style="margin-bottom:10px">
        <div><label class="lbl">Προϊόν για όλα</label>
          <select class="inp" id="impArea"><option value="0">— χωρίς προϊόν —</option>
            ${products.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
        <div><label class="lbl">Ετικέτες</label><input class="inp" id="impTags" placeholder="π.χ. PharmacyOne, εγχειρίδιο"></div>
      </div>
      <div class="imp-list">
        ${Object.entries(byCat).map(([cat, list]) => `
          <div class="imp-cat">
            <label class="imp-cathead"><input type="checkbox" class="impCat" data-cat="${esc(cat)}" checked>
              <b>${esc(cat)}</b> <span class="kb-n">${list.length}</span></label>
            ${list.map(it => `<label class="imp-row${it.exists ? ' has' : ''}">
              <input type="checkbox" class="impIt" data-cat="${esc(cat)}" ${it.exists ? '' : 'checked'}
                data-it='${esc(JSON.stringify({id: it.id, type: it.type || '', title: it.title, link: it.link}))}'>
              <span class="imp-t">${esc(it.title)}</span>
              ${it.exists ? '<span class="pill pill-mut">υπάρχει ήδη</span>' : ''}</label>`).join('')}
          </div>`).join('')}
      </div>
      <label class="kb-mine" style="margin-top:10px"><input type="checkbox" id="impOver"> Ενημέρωση όσων υπάρχουν ήδη</label>
      <div style="display:flex;gap:9px;margin-top:14px;justify-content:flex-end">
        <button class="btn btn-o" id="impCancel">Άκυρο</button>
        <button class="btn btn-p" id="impSave" data-save>${I.download} Εισαγωγή <span id="impN"></span></button></div>`;

    const items = () => $$('.impIt', ovl);
    const count = () => { const n = items().filter(x => x.checked).length; $('#impN', ovl).textContent = '(' + n + ')'; };
    $('#impAll', ovl).onclick = () => { items().forEach(x => x.checked = true); $$('.impCat', ovl).forEach(c => c.checked = true); count(); };
    $('#impNone', ovl).onclick = () => { items().forEach(x => x.checked = false); $$('.impCat', ovl).forEach(c => c.checked = false); count(); };
    $$('.impCat', ovl).forEach(c => c.onchange = () => {
      items().filter(x => x.dataset.cat === c.dataset.cat).forEach(x => x.checked = c.checked); count();
    });
    items().forEach(x => x.onchange = count);
    $('#impOver', ovl).onchange = () => {
      if ($('#impOver', ovl).checked) { items().forEach(x => x.checked = true); count(); }
    };
    count();
    $('#impCancel', ovl).onclick = () => cnpAskClose(box);
    $('#impSave', ovl).onclick = async () => {
      const sel = items().filter(x => x.checked).map(x => JSON.parse(x.dataset.it));
      if (!sel.length) { toast('Δεν διάλεξες άρθρα', true); return; }
      const btn = $('#impSave', ovl);
      btn.disabled = true; btn.innerHTML = '<span class="rte-spin"></span> Εισαγωγή…';
      const r = await api('kb_import_commit', {items: sel, areaId: +$('#impArea', ovl).value,
        tags: $('#impTags', ovl).value, overwrite: $('#impOver', ovl).checked ? 1 : 0}).catch(e => ({err: e.message}));
      btn.disabled = false; btn.innerHTML = 'Εισαγωγή';
      if (r.err) { toast(r.err, true); return; }
      box.dataset.dirty = '';
      ovl.remove();
      toast(`Μπήκαν ${r.imported} άρθρα` + (r.skipped ? ` · ${r.skipped} υπήρχαν ήδη` : '') + (r.failed ? ` · ${r.failed} απέτυχαν` : ''));
      reload();
    };
  };
  $('#impGo', ovl).onclick = probe;
  $('#impUrl', ovl).onkeydown = e => { if (e.key === 'Enter') { probe(); } };
}

/* ═════════ 💬 ΕΣΩΤΕΡΙΚΟ CHAT ═════════ */
const MIC_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
/* Player φωνητικού μηνύματος: ▶/❚❚, μπάρα με seek, χρόνος. Η διάρκεια έρχεται απ' έξω (secs)
   γιατί τα webm ηχογράφησης δεν την έχουν στα metadata. */
function chVoiceHtml(url, secs, name) {
  const f = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  return `<div class="ch-voice" data-secs="${secs || 0}">
    <button type="button" class="ch-vp" title="Αναπαραγωγή">▶</button>
    <div class="ch-vbar" title="Κλικ για μετάβαση"><span></span></div>
    <span class="ch-vt">${f(secs || 0)}</span>
    <audio preload="metadata" src="${esc(url)}"></audio>
    ${name ? `<a class="ch-vdl" href="${esc(url + (url.indexOf('?') > 0 ? '&' : '?') + 'dl=1')}" download="${esc(name)}" title="Λήψη">${I.download}</a>` : ''}
  </div>`;
}
/* ✓✓ Αποδείξεις ανάγνωσης κάτω από τα ΔΙΚΑ ΜΟΥ μηνύματα. DM: «Διαβάστηκε HH:MM» / «Στάλθηκε».
   Ομάδα: «Διαβάστηκε από 3/5» με ονόματα στο tooltip. Η ώρα είναι η στιγμή που ο άλλος
   άνοιξε τη συνομιλία και είδε ως εκεί — γι' αυτό μπαίνει μόνο στο τελευταίο διαβασμένο. */
function chPaintReads(reads, members) {
  const mine = [...document.querySelectorAll('#chMsgs .ch-m.me:not(.deleted)')];
  if (!mine.length) { return; }
  const lastReadId = Math.max(0, ...reads.map(r => r.lastId));
  mine.forEach(el => {
    const id = +el.dataset.mid;
    const who = reads.filter(r => r.lastId >= id);
    let txt, cls;
    if (members <= 1) {
      const rd = who[0];
      const hm = at => { const d = new Date(String(at).replace(' ', 'T')); return isNaN(d) ? '' : d.toLocaleTimeString('el-GR', {hour: '2-digit', minute: '2-digit', hour12: false}); };
      txt = rd ? '✓✓ Διαβάστηκε' + (id === lastReadId && rd.at ? ' ' + hm(rd.at) : '') : '✓ Στάλθηκε';
      cls = rd ? 'read' : '';
    } else {
      txt = who.length ? '✓✓ Διαβάστηκε από ' + who.length + '/' + members : '✓ Στάλθηκε';
      cls = who.length ? 'read' : '';
    }
    let f = el.querySelector('.ch-rcpt');
    if (!f) { f = document.createElement('div'); f.className = 'ch-rcpt'; const rx = el.querySelector('.ch-reacts'); if (rx) { rx.before(f); } else { el.appendChild(f); } }
    if (f.textContent !== txt) { f.textContent = txt; }
    f.className = 'ch-rcpt ' + cls;
    f.title = who.length ? who.map(r => r.name).join(', ') : 'Δεν το έχει δει ακόμη κανείς';
  });
}
const CH_REACT = {up: '👍', ok: '✅', heart: '❤️', party: '🎉', eyes: '👀', think: '🤔', down: '👎'};
/* Μπάρα αντιδράσεων κάτω από το μήνυμα: {code: [{name, me}]} → pills· η δική μου έχει περίγραμμα. */
function chReactsHtml(reacts) {
  const codes = Object.keys(reacts || {}).filter(c => (reacts[c] || []).length);
  if (!codes.length) { return ''; }
  return `<div class="ch-reacts">${codes.map(c => { const who = reacts[c]; const mine = who.some(w => w.me);
    return `<button type="button" class="ch-react${mine ? ' mine' : ''}" data-chreact="${c}" title="${esc(who.map(w => w.name).join(', '))}">${CH_REACT[c] || c} ${who.length}</button>`; }).join('')}</div>`;
}
function chQuoteHtml(q) {
  if (!q) { return ''; }
  return `<div class="ch-quote" data-chgoto="${q.id}" title="Πήγαινε στο αρχικό μήνυμα"><b>${esc(q.name)}</b><span>${esc(q.text || '')}</span></div>`;
}
/* Διπλό κλικ σε μήνυμα = μεγέθυνση: το ίδιο περιεχόμενο σε παράθυρο, μεγάλα γράμματα, εικόνα πλήρους μεγέθους. */
function chZoom(div) {
  const body = div.querySelector('.ch-body'), img = div.querySelector('img'), voice = div.querySelector('.ch-voice'), h = div.querySelector('.h');
  const ovl = document.createElement('div'); ovl.className = 'ovl show ch-zoom-ovl';
  ovl.innerHTML = `<div class="ch-zoom" onclick="event.stopPropagation()">
    <button class="drawer-x ch-zoom-x" title="Κλείσιμο (Esc)">✕</button>
    <div class="ch-zoom-h">${h ? h.innerHTML : ''}</div>
    ${div.querySelector('.ch-quote') ? div.querySelector('.ch-quote').outerHTML : ''}
    ${body && body.innerHTML.trim() ? `<div class="ch-zoom-b">${body.innerHTML}</div>` : ''}
    ${img ? `<img src="${img.src}" class="ch-zoom-img">` : ''}
    ${voice ? voice.outerHTML.replace(/ class="ch-voice/, ' class="ch-voice big') : ''}
  </div>`;
  document.body.appendChild(ovl);
  const close = () => { ovl.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey);
  ovl.onclick = close; ovl.querySelector('.ch-zoom-x').onclick = close;
  const v = ovl.querySelector('.ch-voice'); if (v) { v._wired = false; chWireVoice(ovl); }
  cnpWireMsgLinks(ovl);
}
function chWireVoice(root) {
  root.querySelectorAll('.ch-voice').forEach(v => {
    if (v._wired) { return; } v._wired = true;
    const a = v.querySelector('audio'), b = v.querySelector('.ch-vp'), bar = v.querySelector('.ch-vbar'), fill = bar.querySelector('span'), t = v.querySelector('.ch-vt');
    const f = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    const dur = () => (isFinite(a.duration) && a.duration > 0) ? a.duration : (+v.dataset.secs || 0);
    b.onclick = () => {
      if (a.paused) { document.querySelectorAll('.ch-voice audio').forEach(o => { if (o !== a) { o.pause(); } }); a.play().catch(() => toast('Δεν παίζει ο ήχος', true)); }
      else { a.pause(); }
    };
    a.onplay = () => { b.textContent = '❚❚'; v.classList.add('playing'); };
    a.onpause = () => { b.textContent = '▶'; v.classList.remove('playing'); };
    a.onended = () => { b.textContent = '▶'; v.classList.remove('playing'); fill.style.width = '0'; t.textContent = f(dur()); };
    a.ontimeupdate = () => { const d = dur(); if (d) { fill.style.width = Math.min(100, a.currentTime / d * 100) + '%'; } t.textContent = f(a.currentTime); };
    bar.onclick = e => { const d = dur(); if (!d) { return; } const r = bar.getBoundingClientRect(); a.currentTime = Math.max(0, Math.min(d, (e.clientX - r.left) / r.width * d)); };
  });
}
R.chat = async function (arg) {
  /* Φρουρός κυκλώματος «Η ομάδα» (12/9/2026): ό,τι κόβει ο server, δεν ανοίγει καν. */
  if (!cnpCan('team.chat')) { setTop('Chat'); $('#content').innerHTML = cnpDenied({message: 'Η συνομιλία της ομάδας δίνεται από το κύκλωμα «Η ομάδα → Chat»'}); return; }
  setTop('Chat', 'Εσωτερική επικοινωνία ομάδας — με αρχεία');
  const c = $('#content');
  const st = R.chat._st = R.chat._st || {ch: 'team', lastId: 0};
  /* #/chat/d2-5 · #/chat/g12 · #/chat/team (από ειδοποίηση, κάρτα μηνύματος, κουμπί chat): ΑΥΤΗ η συνομιλία. */
  if (typeof arg === 'string' && /^(team|g\d+|d\d+-\d+)$/.test(arg)) {
    /* Το DM έχει ΜΙΑ μορφή (μικρό-μεγάλο id): το d27-2 ήταν άλλο κανάλι από το d2-27 (05/11/2026). */
    const dm = arg.match(/^d(\d+)-(\d+)$/);
    const chN = dm ? 'd' + Math.min(+dm[1], +dm[2]) + '-' + Math.max(+dm[1], +dm[2]) : arg;
    if (chN !== st.ch) { st.ch = chN; st.lastId = 0; st.mobileConv = true; }
  }
  clearInterval(R.chat._t);
  clearInterval(R.chat._vt);
  clearInterval(R.chat._p);   // ο σφυγμός παρουσίας — αλλιώς διπλασιάζεται σε κάθε επαναφόρτωση
  /* Τα χρονόμετρα σβήνουν ΠΡΙΝ το await και στήνονται μετά: δύο R.chat() στη σειρά έστηναν δύο
     φορές και το πρώτο έμενε ορφανό (05/11/2026). Συνεχίζει μόνο το τελευταίο κάλεσμα. */
  const run = R.chat._run = (R.chat._run || 0) + 1;
  const d = await api('chat_channels');
  if (run !== R.chat._run || S.view !== 'chat') { return; }
  const ini = n => (n || '?').trim().split(/\s+/).map(w => w[0] || '').slice(0, 2).join('').toUpperCase();
  const chAva = ch => `<span class="ch-av ${ch.kind !== 'dm' ? 'ch-av-grp' : ''}">${ch.kind === 'team' ? I.users : ch.kind === 'group' ? '#' : esc(ini(ch.name))}${ch.kind === 'dm' ? `<span class="ch-av-dot ${ch.status || 'online'}"></span>` : ''}</span>`;
  /* Η ετικέτα έρχεται έτοιμη από τον server (μία πηγή αλήθειας) — εδώ μόνο
     προσθέτουμε τον λόγο, τη λήξη και το ότι το δήλωσε ο ίδιος. */
  const chLbl = ch => esc(ch.label || 'Διαθέσιμος')
    + (ch.hint ? ' · ' + esc(ch.hint) : '')
    + (ch.untilTxt ? ' · ' + esc(ch.untilTxt) : '');
  const chPresence = ch => chLbl(ch) + (ch.manual ? ' <span class="ch-manual">το δήλωσε</span>' : '');
  /* Πότε μιλήσατε τελευταία φορά — η αιτιολόγηση της σειράς. Σήμερα μόνο ώρα,
     παλιότερα ημερομηνία· χωρίς κουβέντα, τίποτα. */
  const chWhen = ch => {
    if (!ch.lastAt) { return ''; }
    const d = new Date(ch.lastAt * 1000);
    const sameDay = d.toDateString() === new Date().toDateString();
    const txt = sameDay
      ? d.toLocaleTimeString('el-GR', {hour: '2-digit', minute: '2-digit', hour12: false})
      : d.toLocaleDateString('el-GR', {day: '2-digit', month: '2-digit'});
    return `<span class="ch-row-t" title="Τελευταίο μήνυμα">${esc(txt)}</span>`;
  };
  /* Κανάλι που δεν είναι στη λίστα σου (#/chat/g99, ξένο DM, διαγραμμένη ομάδα): πριν η κεφαλίδα έδειχνε
     «# Ομάδα» ενώ το st.ch έμενε — και το «Στείλε» πήγαινε αλλού. Τώρα ΚΑΙ το κανάλι γυρίζει (05/11/2026). */
  if (!d.channels.some(x => x.id === st.ch)) {
    const fb = d.channels.find(x => x.id === 'team') || d.channels[0];
    toast('Δεν έχεις πρόσβαση σε αυτή τη συνομιλία' + (fb ? ' — άνοιξε η «' + fb.name + '»' : ''), true);
    st.ch = fb ? fb.id : 'team'; st.lastId = 0; st.mobileConv = false;
  }
  if (arg && arg !== st.ch) { try { history.replaceState(null, '', '#/chat/' + st.ch); S.viewArg = st.ch; } catch (er) { /* */ } }
  const cur = d.channels.find(x => x.id === st.ch) || d.channels[0] || {name: 'Chat', kind: 'team'};
  c.innerHTML = `
  <div class="voicebar">
    <div class="vb-l"><span class="vb-ic">🔊</span><b>Φωνή ομάδας</b>
      <span class="vb-pres" id="vbPres"><span class="mut">…</span></span></div>
    <div class="vb-r">
      <button class="btn btn-o btn-sm" id="vbCall" title="Στείλε «έλα τώρα» σε όλη την ομάδα">🔔 Κάλεσε την ομάδα</button>
      <button class="btn btn-p btn-sm" id="vbJoin">🎙 Μπες στη φωνή</button>
    </div>
  </div>
  <div class="chat${st.mobileConv ? ' conv-open' : ''}">
    ${/* Η ΚΑΤΑΣΤΑΣΗ ΑΛΛΑΖΕΙ ΑΠΟ ΕΝΑ ΣΗΜΕΙΟ: την πάνω μπάρα.
         Εδώ υπήρχε δεύτερος επιλογέας — ίδιο πράγμα, δύο θέσεις. Δεν πρόσθετε
         τίποτα (η πάνω μπάρα φαίνεται και μέσα στο chat) και μπέρδευε: άλλαζες
         εδώ, άλλαζες εκεί, και δεν ήξερες ποιο μετράει. Αφαιρέθηκε. */''}
    <div class="ch-left">
      <div class="ch-list">
      ${d.channels.map(ch => `
        <div class="ch-row ${st.ch === ch.id ? 'on' : ''}" data-ch="${ch.id}">
          ${chAva(ch)}
          <span class="ch-row-body">
            <span class="ch-row-name">${esc(ch.name)}${ch.kind === 'group' ? ` <span class="mut" style="font-size:10.5px;font-weight:500">· ${ch.members} μέλη</span>` : ''}</span>
            <span class="ch-row-sub">${ch.kind === 'dm' ? (ch.mute ? '🔕 ' : '') + chLbl(ch) : ch.kind === 'team' ? 'Όλη η ομάδα' : 'Ομαδική συνομιλία'}</span>
          </span>
          ${chWhen(ch)}
          ${ch.unread ? `<span class="chat-n">${ch.unread}</span>` : ''}
          ${ch.kind === 'group' ? `<span data-gdel="${ch.groupId}" data-gmine="${ch.mine ? 1 : 0}" title="${ch.mine ? 'Διαγραφή ομάδας' : 'Αποχώρηση'}" class="ch-row-x">✕</span>` : ''}
        </div>`).join('')}
      <div class="ch-row ch-newgrp" id="chNewGrp"><span class="ch-av ch-av-grp">＋</span><span class="ch-row-name" style="color:var(--brand);font-weight:700">Νέα ομάδα</span></div>
      </div>
    </div>
    <div class="ch-main">
      <div class="ch-head">
        <button class="ch-back" id="chBack" aria-label="Πίσω στις συζητήσεις"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
        ${chAva(cur)}
        <div style="min-width:0;flex:1">
          <b style="font-size:14.5px;color:var(--ink);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(cur.name)}</b>
          <div class="mut" style="font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${cur.kind === 'dm' ? chPresence(cur) : cur.kind === 'group' ? (cur.members || 0) + ' μέλη' : 'Όλη η ομάδα'}</div>
        </div>
        ${/* ΠΟΙΟΙ ΕΙΝΑΙ ΜΕΣΑ. Σε ομαδική συνομιλία έγραφε μόνο «4 μέλη» — δεν
             ήξερες ποιοι, άρα ούτε ποιος διαβάζει ό,τι γράφεις. */''}
        ${cur.kind === 'group' ? `<button class="btn btn-o btn-sm" id="chMem"
          title="Ποιοι είναι στην ομάδα">${I.users || I.user} Μέλη</button>` : ''}
      </div>
      <div class="ch-msgs" id="chMsgs"><div class="skel" style="height:60px"></div></div>
      <div class="ch-comp-wrap">
        <div class="ch-paste" id="chPaste" hidden></div>
        <div class="ch-comp">
          <label class="btn btn-o btn-sm" style="cursor:pointer" title="Αρχείο">${I.clip}<input type="file" id="chFile" style="display:none"></label>
          <span id="chFn" class="mut" style="font-size:11px"></span>
          <textarea class="inp ch-in" id="chIn" rows="1" placeholder="Μήνυμα… (Enter στέλνει, Shift+Enter νέα γραμμή) — ή επικόλλησε εικόνα με Ctrl+V" style="flex:1"></textarea>
          <div class="ch-rec" id="chRec" hidden></div>
          <button class="btn btn-o btn-sm" id="chMic" title="Φωνητικό μήνυμα — κράτα πατημένο όσο μιλάς, άφησέ το για να σταλεί">${MIC_SVG}</button>
          <button class="btn btn-p btn-sm" id="chSend">${I.send}</button>
        </div>
      </div>
    </div>
  </div>`;
  /* ── Μπάρα φωνής ομάδας: μόνιμο δωμάτιο (πάνω στο CloudOn Meet) + παρουσία ── */
  const vbJoin = $('#vbJoin'); if (vbJoin) { vbJoin.onclick = () => window.open(VOICE_URL, '_blank'); }
  const vbCall = $('#vbCall'); if (vbCall) { vbCall.onclick = () => voiceCallDialog(); }
  const paintVoice = async () => {
    const box = $('#vbPres'); if (!box) { clearInterval(R.chat._vt); return; }
    const r = await api('voice_presence').catch(() => null);
    const list = (r && r.in) || [];
    box.innerHTML = list.length
      ? list.map(p => `<span class="vb-ava" title="${esc(p.name)}">${esc(adminIni(p.adminId) || (p.name || '?').slice(0, 2))}</span>`).join('')
        + `<span class="vb-cnt">${list.length} μέσα</span>`
      : '<span class="mut">κανείς μέσα τώρα</span>';
  };
  paintVoice();
  R.chat._vt = setInterval(paintVoice, 10000);

  $$('.ch-row[data-ch]').forEach(r => r.onclick = e => {
    if (e.target.closest('[data-gdel]')) return;
    st.ch = r.dataset.ch; st.lastId = 0; st.mobileConv = true;
    /* η διεύθυνση δείχνει τη συνομιλία (#/chat/d2-5) — ανανέωση/σύνδεσμος ανοίγει ΑΥΤΗ, όχι την προηγούμενη */
    try { history.replaceState(null, '', '#/chat/' + st.ch); S.viewArg = st.ch; } catch (er) { /* */ }
    R.chat();   // mobile: άνοιξε τη συνομιλία full-screen
  });
  document.body.classList.toggle('detail-open', !!st.mobileConv);
  { const bk = $('#chBack'); if (bk) bk.onclick = () => { st.mobileConv = false; const cw = $('.chat'); if (cw) cw.classList.remove('conv-open'); document.body.classList.remove('detail-open'); }; }
  $$('[data-gdel]').forEach(x => x.onclick = async e => {
    e.stopPropagation();
    const mine = x.dataset.gmine === '1';
    if (!(await cnpConfirm(mine ? 'Διαγραφή της ομάδας και της συνομιλίας της;' : 'Αποχώρηση από την ομάδα;',
      {danger: mine, ok: mine ? '🗑 Διαγραφή' : 'Αποχώρηση'}))) return;
    await api('chat_group_del', {id: +x.dataset.gdel});
    if (st.ch === 'g' + x.dataset.gdel) st.ch = 'team';
    toast(mine ? 'Η ομάδα διαγράφηκε' : 'Αποχώρησες'); R.chat();
  });
  { const mb = $('#chMem'); if (mb) { mb.onclick = () => chatGroupCard(cur.groupId); } }

  /**
   * Η καρτέλα της ομάδας: ποιοι είναι μέσα, και — αν σου ανήκει — ποιοι θα είναι.
   *
   * Δεν είναι δεύτερη φόρμα «νέας ομάδας»: ανοίγει με τα πραγματικά μέλη
   * τσεκαρισμένα, ώστε να βλέπεις την αλλαγή που κάνεις. Ο δημιουργός δεν
   * ξετσεκάρεται — αν έφευγε, η ομάδα θα έμενε χωρίς κανέναν να τη διαχειρίζεται.
   */
  async function chatGroupCard(gid) {
    const g = await api('chat_group_get&id=' + gid).catch(e => ({err: e.message}));
    if (!g || g.err) { toast((g && g.err) || 'Δεν φορτώθηκε η ομάδα', true); return; }
    const inIt = id => g.members.some(m => m.id === id);
    const ovl = document.createElement('div'); ovl.className = 'ovl show'; ovl.style.zIndex = 300;
    ovl.innerHTML = `<div class="pal-box" style="margin:12vh auto 0;max-width:470px" onclick="event.stopPropagation()">
      <div style="padding:20px 22px">
        <b style="font-size:15.5px;color:var(--ink)"># ${esc(g.name)}</b>
        <div class="mut" style="font-size:12px;margin-top:3px">
          ${g.members.length} μέλη · την έφτιαξε ο/η ${esc(g.createdByName)}
          ${g.createdAt ? ' · ' + esc(String(g.createdAt).slice(0, 10)) : ''}</div>

        ${g.canEdit ? `<label class="lbl" style="margin-top:14px">Όνομα</label>
          <input class="inp" id="gcName" maxlength="80" value="${esc(g.name)}">` : ''}

        <label class="lbl" style="margin-top:13px">Μέλη${g.canEdit ? ' — βάλε ή βγάλε' : ''}</label>
        <div class="gc-mem">
          ${g.people.map(a => {
            const locked = a.id === g.createdBy;
            return `<label class="gc-m${inIt(a.id) ? ' on' : ''}${locked ? ' lock' : ''}"
              title="${locked ? 'Ο δημιουργός της ομάδας μένει πάντα μέσα' : ''}">
              <input type="checkbox" class="gcM" value="${a.id}" ${inIt(a.id) ? 'checked' : ''}
                ${(!g.canEdit || locked) ? 'disabled' : ''}> ${esc(a.name)}</label>`;
          }).join('')}
        </div>

        <div style="display:flex;gap:9px;margin-top:16px;justify-content:flex-end">
          <button class="btn btn-o" id="gcNo">${g.canEdit ? 'Άκυρο' : 'Κλείσιμο'}</button>
          ${g.canEdit ? '<button class="btn btn-p" id="gcGo">Αποθήκευση</button>' : ''}</div>
        ${g.canEdit ? '' : '<div class="mut" style="font-size:11.5px;margin-top:9px">Την ομάδα την αλλάζει όποιος τη δημιούργησε.</div>'}
      </div></div>`;
    document.body.appendChild(ovl);
    const kill = () => ovl.remove();
    ovl.onclick = kill;
    ovl.querySelector('#gcNo').onclick = kill;
    $$('.gc-m input:not(:disabled)', ovl).forEach(cb => cb.onchange = () =>
      cb.closest('.gc-m').classList.toggle('on', cb.checked));
    const go = ovl.querySelector('#gcGo');
    if (go) { go.onclick = async () => {
      const members = [...ovl.querySelectorAll('.gcM:checked')].map(x => +x.value);
      const name = ovl.querySelector('#gcName').value.trim();
      go.disabled = true;
      const r = await api('chat_group_save', {id: g.id, name, members}).catch(e => ({err: e.message}));
      if (!r || r.err) { toast((r && r.err) || 'Δεν αποθηκεύτηκε', true); go.disabled = false; return; }
      kill();
      const bits = [];
      if (r.added)   { bits.push('+' + r.added); }
      if (r.removed) { bits.push('−' + r.removed); }
      toast('Η ομάδα ενημερώθηκε' + (bits.length ? ' (' + bits.join(' / ') + ')' : ''));
      R.chat();
    }; }
  }

  $('#chNewGrp').onclick = () => {
    const ovl = document.createElement('div'); ovl.className = 'ovl show'; ovl.style.zIndex = 300;
    
    ovl.innerHTML = `<div class="pal-box" style="margin:16vh auto 0;max-width:460px" onclick="event.stopPropagation()">
      <div style="padding:20px 22px">
        <b style="font-size:15.5px;color:var(--ink)"># Νέα ομάδα συνομιλίας</b>
        <input class="inp" id="ngName" placeholder="Όνομα (π.χ. Έργο PharmacyOne)" style="margin-top:12px">
        <label class="lbl" style="margin-top:11px">Μέλη</label>
        <div style="display:flex;gap:9px;flex-wrap:wrap;margin-top:5px">
          ${S.boot.admins.filter(a => a.id !== S.boot.me.id).map(a => `
            <label style="font-size:12.5px;display:flex;gap:4px;align-items:center">
              <input type="checkbox" class="ngM" value="${a.id}"> ${esc(a.name)}</label>`).join('')}
        </div>
        <div style="display:flex;gap:9px;margin-top:15px;justify-content:flex-end">
          <button class="btn btn-o" id="ngNo">Άκυρο</button>
          <button class="btn btn-p" id="ngGo">Δημιουργία</button></div>
      </div></div>`;
    document.body.appendChild(ovl);
    ovl.querySelector('#ngNo').onclick = () => ovl.remove();
    ovl.querySelector('#ngName').focus();
    ovl.querySelector('#ngGo').onclick = async () => {
      const r = await api('chat_group_save', {name: ovl.querySelector('#ngName').value,
        members: [...ovl.querySelectorAll('.ngM:checked')].map(x => +x.value)}).catch(e => ({err: e.message}));
      if (r.err) { toast(r.err, true); return; }
      ovl.remove();
      st.ch = 'g' + r.id; st.lastId = 0;
      toast('Η ομάδα δημιουργήθηκε #'); R.chat();
    };
  };

  const render = msgs => {
    const box = $('#chMsgs'); if (!box) return;
    const stick = box.scrollTop + box.clientHeight >= box.scrollHeight - 60;
    if (st.lastId === 0) box.innerHTML = '';
    /* Ο ΗΧΟΣ ΜΕΣΑ ΣΤΟ CHAT. Ο γενικός σφυγμός δεν τον παίζει εδώ: η οθόνη
       μαρκάρει τα μηνύματα διαβασμένα πριν προλάβει, οπότε δεν του φτάνουν
       ποτέ. Τον παίζουμε εκεί που όντως φτάνει το μήνυμα — και μόνο για ξένα
       και μόνο σε ανανέωση, όχι στο πρώτο γέμισμα της οθόνης. */
    const firstPaint = st.lastId === 0;
    let heard = false;
    msgs.forEach(m => {
      if (m.id <= st.lastId) return;   // ήδη ζωγραφισμένο (προστασία από race με το poll)
      st.lastId = m.id;
      if (!firstPaint && !heard && m.by !== S.boot.me.id && !m.deleted) {
        heard = true;
        window.CNP.chatBeep();
      }
      const div = document.createElement('div');
      div.className = 'ch-m' + (m.by === S.boot.me.id ? ' me' : '');
      div.dataset.mid = m.id;
      if (m.deleted) { div.classList.add('deleted'); div.innerHTML = `<div class="h">${esc(adminName(m.by))} · ${tShort(m.at)}</div><span class="mut">🚫 Το μήνυμα διαγράφηκε</span>`; box.appendChild(div); return; }
      /* Διαγραφή: δικά μου μηνύματα (ο Full: όλα). Εμφανίζεται στο hover / πάτημα στο κινητό. */
      const canDel = m.by === S.boot.me.id || S.boot.me.full;
      const canEdit = m.by === S.boot.me.id && !m.file && !!m.body && (m.editLeft || 0) > 0;
      const acts = `<span class="ch-acts"><button class="ch-del" data-chrx="${m.id}" title="Αντίδραση">🙂</button><button class="ch-del" data-chreply="${m.id}" title="Απάντηση με παράθεμα">↩</button>${canEdit ? `<button class="ch-del" data-chedit="${m.id}" title="Επεξεργασία">${I.edit}</button>` : ''}${canDel ? `<button class="ch-del" data-chdel="${m.id}" title="Διαγραφή μηνύματος">${I.trash}</button>` : ''}</span>`;
      div.innerHTML = acts + `<div class="h">${esc(adminName(m.by))} · ${tShort(m.at)}${m.edited ? ' <i class="ch-edited">· επεξεργάστηκε</i>' : ''}</div>
        ${chQuoteHtml(m.reply)}
        <div class="ch-body">${m.body ? cnpMsgHtml(m.body) : ''}</div>
        ${m.file ? (() => { const fu = m.file.url || ('api.php?a=chat_file&id=' + m.file.id); return `<div style="margin-top:4px"><a href="${esc(fu)}" target="_blank" style="font-weight:700">${m.file.kind === 'video' ? '🎬' : m.file.kind === 'image' ? '🖼️' : I.clip} ${esc(m.file.name)}</a>
          <span class="mut" style="font-size:10px">(${Math.round(m.file.size / 1024)} KB)</span>
          <a class="ch-dl" href="${esc(fu + '&dl=1')}" download="${esc(m.file.name)}" title="Λήψη αρχείου">${I.download} Λήψη</a>
          ${m.file.kind === 'video' ? `<video src="${esc(fu)}" controls preload="metadata" style="width:100%;max-width:340px;max-height:240px;border-radius:8px;background:#000;margin-top:5px"></video>` : m.file.kind === 'image' ? `<img src="${esc(fu)}" loading="lazy" style="max-width:100%;max-height:200px;border-radius:8px;margin-top:5px;display:block">` : ''}</div>`; })() : ''}`;
      /* 🎙 Φωνητικό: αντί για «voice-….webm» + Λήψη, ένας player σαν μήνυμα (WhatsApp-style). */
      if (m.file && m.file.kind === 'audio') {
        const fu = m.file.url || ('api.php?a=chat_file&id=' + m.file.id);
        const secs = (() => { const x = /(\d+):(\d\d)/.exec(m.body || ''); return x ? (+x[1]) * 60 + (+x[2]) : 0; })();
        div.innerHTML = `<span class="ch-acts"><button class="ch-del" data-chrx="${m.id}" title="Αντίδραση">🙂</button><button class="ch-del" data-chreply="${m.id}" title="Απάντηση με παράθεμα">↩</button>${canDel ? `<button class="ch-del" data-chdel="${m.id}" title="Διαγραφή μηνύματος">${I.trash}</button>` : ''}</span>` + `<div class="h">${esc(adminName(m.by))} · ${tShort(m.at)}</div>` + chQuoteHtml(m.reply) + chVoiceHtml(fu, secs, m.file.name);
      }
      div.insertAdjacentHTML('beforeend', chReactsHtml(m.reacts));
      div._m = m;
      box.appendChild(div);
      cnpWireMsgLinks(div);
      chWireVoice(div);
      chWireMsg(div);
      /* ΤΟ ΜΟΛΥΒΙ ΜΕ ΧΡΟΝΟΜΕΤΡΟ. Πριν, το κουμπί έφευγε στα μουγκά και ο
         άνθρωπος δεν καταλάβαινε γιατί χάθηκε. Τώρα λέει πόσος χρόνος μένει και
         τα τελευταία 30΄΄ χρωματίζεται. Το όριο το ορίζει ο server (CNP_CHAT_EDIT). */
      const eb = div.querySelector('[data-chedit]');
      if (eb) {
        const gone = Date.now() + (m.editLeft || 0) * 1000;
        let iv = 0;
        const tick = () => {
          if (!eb.isConnected) { clearInterval(iv); return; }
          const left = Math.round((gone - Date.now()) / 1000);
          if (left <= 0) { clearInterval(iv); eb.remove(); return; }
          eb.title = 'Διόρθωση — απομένουν ' + (left >= 60 ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : left + '΄΄');
          eb.classList.toggle('ch-last', left <= 30);
        };
        iv = setInterval(tick, 1000);
        tick();
      }
      if (eb) eb.onclick = async e => {
        e.stopPropagation();
        const cur = div._body !== undefined ? div._body : (m.body || '');
        const txt = await window.CNP.cnpDialog({title: I.edit + ' Επεξεργασία μηνύματος', input: cur, rows: 4, max: 4000, ok: 'Αποθήκευση', cancel: 'Άκυρο'});
        if (txt === null || txt === false) return;
        const r = await api('chat_edit', {id: m.id, body: String(txt)}).catch(err => ({err: err.message}));
        if (r && r.err) { toast(r.err, true); return; }
        div._body = r.body; const bd = div.querySelector('.ch-body'); if (bd) { bd.innerHTML = cnpMsgHtml(r.body); cnpWireMsgLinks(bd); }
        const h = div.querySelector('.h'); if (h && !h.querySelector('.ch-edited')) { h.insertAdjacentHTML('beforeend', ' <i class="ch-edited">· επεξεργάστηκε</i>'); }
      };
      const db = div.querySelector('[data-chdel]');
      if (db) db.onclick = async e => {
        e.stopPropagation();
        if (!(await cnpConfirm('Να διαγραφεί το μήνυμα για όλους;', {ok: I.trash + ' Διαγραφή', cancel: 'Άκυρο', danger: true}))) return;
        const r = await api('chat_del', {id: m.id}).catch(err => ({err: err.message}));
        if (r && r.err) { toast(r.err, true); return; }
        div.classList.add('deleted'); div.innerHTML = `<div class="h">${esc(adminName(m.by))} · ${tShort(m.at)}</div><span class="mut">🚫 Το μήνυμα διαγράφηκε</span>`;
      };
    });
    if (msgs.length && (stick || st.lastId === msgs[msgs.length - 1].id)) box.scrollTop = box.scrollHeight;
  };
  let loading = false;
  const load = async () => {
    if (loading) return;
    loading = true;
    const r = await api('chat_msgs&channel=' + st.ch + '&after=' + Math.max(0, st.lastId)).catch(() => null);
    loading = false;
    /* Αποτυχία ≠ «καμία συζήτηση» (05/11/2026): το λέμε, και ο επόμενος κύκλος ξαναδοκιμάζει. */
    if (!r && st.lastId === 0) { const b = $('#chMsgs'); if (b) { b.innerHTML = '<div class="empty" style="margin:auto">Τα μηνύματα δεν φορτώθηκαν — ξαναδοκιμάζω…</div>'; } return; }
    /* Διαγραφές από άλλους (ή από άλλη συσκευή μου): ό,τι είναι ήδη στην οθόνη γίνεται «διαγράφηκε». */
    if (r && Array.isArray(r.reactUpd)) r.reactUpd.forEach(x => { const el = document.querySelector('#chMsgs .ch-m[data-mid="' + x.id + '"]:not(.deleted)'); if (el) { chSetReacts(el, x.reacts); } });
    if (r && Array.isArray(r.edited)) r.edited.forEach(x => { const el = document.querySelector('#chMsgs .ch-m[data-mid="' + x.id + '"]:not(.deleted)'); if (!el || el._body === x.body) return; const bd = el.querySelector('.ch-body'); if (bd) { el._body = x.body; bd.innerHTML = cnpMsgHtml(x.body); cnpWireMsgLinks(bd); const h = el.querySelector('.h'); if (h && !h.querySelector('.ch-edited')) { h.insertAdjacentHTML('beforeend', ' <i class="ch-edited">· επεξεργάστηκε</i>'); } } });
    if (r && Array.isArray(r.deleted)) r.deleted.forEach(id => { const el = document.querySelector('#chMsgs .ch-m[data-mid="' + id + '"]:not(.deleted)'); if (el) { const h = el.querySelector('.h'); el.classList.add('deleted'); el.innerHTML = (h ? h.outerHTML : '') + '<span class="mut">🚫 Το μήνυμα διαγράφηκε</span>'; } });
    if (r && r.messages.length) render(r.messages);
    if (r && Array.isArray(r.reads)) chPaintReads(r.reads, r.members || 0);
    if (r && r.messages.length) { /* ήδη ζωγραφισμένα */ }
    else if (st.lastId === 0) { const b = $('#chMsgs'); if (b) b.innerHTML = '<div class="empty" style="margin:auto">Καμία συζήτηση ακόμη — πες ένα γεια 👋</div>'; st.lastId = -1; }
  };
  /* ── Επικόλληση στιγμιότυπου (Ctrl+V) ────────────────────────────────────
     Ό,τι κόβεις από την οθόνη μπαίνει εδώ ως μικρογραφία και φεύγει με το
     μήνυμα. Δέχεται και σύρσιμο αρχείων. Το ✕ τη διώχνει πριν σταλεί. */
  const pend = [];
  const paintPend = () => {
    const box = $('#chPaste'); if (!box) { return; }
    box.hidden = !pend.length;
    box.innerHTML = pend.map((f, i) => `<div class="ch-thumb${f._url ? '' : ' ch-thumb-file'}">
      ${f._url ? `<img src="${f._url}" alt="${esc(f.name)}">` : `<span class="ch-thumb-ic">${I.clip}</span>`}
      <span class="nm">${esc(f.name)}</span>
      <button class="x" data-rm="${i}" title="Αφαίρεση">✕</button></div>`).join('');
    $$('[data-rm]', box).forEach(b => b.onclick = () => {
      const i = +b.dataset.rm;
      URL.revokeObjectURL(pend[i]._url); pend.splice(i, 1); paintPend();
    });
  };
  const addPend = (file, anyType) => {
    /* Η επικόλληση (Ctrl+V) φέρνει ΜΟΝΟ εικόνα — αυτό μένει όπως ήταν (`anyType`
       δεν περνιέται από το onpaste). Το σύρσιμο (drag&drop) όμως δέχεται
       ΟΠΟΙΟΔΗΠΟΤΕ αρχείο, ίδιο με το 📎 — πριν δεχόταν ΜΟΝΟ εικόνες, το σύρσιμο
       ενός pdf/docx έφευγε σιωπηλά χωρίς κανένα μήνυμα λάθους (28/9/2026). */
    if (!file || (!anyType && !/^image\//.test(file.type))) { return false; }
    if (file.size > 50 * 1024 * 1024) { toast('Μέγιστο 50MB', true); return true; }
    const isImg = /^image\//.test(file.type);
    const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/[^a-z0-9]/g, '');
    const z = n => String(n).padStart(2, '0');
    const d0 = new Date();
    const stamp = d0.getFullYear() + z(d0.getMonth() + 1) + z(d0.getDate())
      + '-' + z(d0.getHours()) + z(d0.getMinutes()) + z(d0.getSeconds());
    const nf = isImg ? new File([file], file.name && file.name !== 'image.png' ? file.name
      : 'screenshot-' + stamp + '.' + ext, {type: file.type}) : file;
    nf._url = isImg ? URL.createObjectURL(nf) : '';
    pend.push(nf); paintPend();
    return true;
  };
  /* ── ↩ Απάντηση με παράθεμα: μπάρα πάνω από τη σύνθεση, φεύγει με ✕ ή μετά την αποστολή ── */
  let replyTo = 0;
  const paintReply = () => {
    let bar = $('#chReplyBar');
    if (!replyTo) { if (bar) bar.remove(); return; }
    const src = document.querySelector('#chMsgs .ch-m[data-mid="' + replyTo + '"]'), m = src && src._m;
    if (!bar) { bar = document.createElement('div'); bar.id = 'chReplyBar'; bar.className = 'ch-replybar'; $('.ch-comp').before(bar); }
    const txt = m ? (m.body ? m.body.slice(0, 120) : (m.file && m.file.kind === 'audio' ? '🎙 φωνητικό' : '📎 ' + ((m.file || {}).name || ''))) : '';
    bar.innerHTML = `<span class="ch-replybar-l">↩ Απάντηση σε <b>${esc(m ? adminName(m.by) : '')}</b><span class="mut"> ${esc(txt)}</span></span><button class="btn btn-o btn-sm" id="chReplyX" title="Χωρίς παράθεμα">✕</button>`;
    $('#chReplyX').onclick = () => { replyTo = 0; paintReply(); };
  };
  const chSetReacts = (el, reacts) => {
    const old = el.querySelector('.ch-reacts'); if (old) old.remove();
    const rc = el.querySelector('.ch-rcpt');
    if (rc) { rc.insertAdjacentHTML('beforebegin', chReactsHtml(reacts)); } else { el.insertAdjacentHTML('beforeend', chReactsHtml(reacts)); }
    if (el._m) el._m.reacts = reacts;
    el.querySelectorAll('[data-chreact]').forEach(b => b.onclick = e => { e.stopPropagation(); chToggleReact(el, b.dataset.chreact); });
  };
  const chToggleReact = async (el, code) => {
    const m = el._m; if (!m) return;
    const r = await api('chat_react', {id: m.id, code}).catch(err => ({err: err.message}));
    if (r && r.err) { toast(r.err, true); return; }
    const reacts = Object.assign({}, m.reacts || {});
    const me = S.boot.me;
    const list = (reacts[code] || []).filter(w => !w.me);
    if (r.on) list.push({id: me.id, name: me.name, me: true});
    if (list.length) reacts[code] = list; else delete reacts[code];
    chSetReacts(el, reacts);
  };
  const chWireMsg = div => {
    const m = div._m; if (!m) return;
    const rx = div.querySelector('[data-chrx]');
    if (rx) rx.onclick = e => {
      e.stopPropagation();
      document.querySelectorAll('.ch-rxpick').forEach(x => x.remove());
      const pk = document.createElement('div'); pk.className = 'ch-rxpick';
      pk.innerHTML = Object.keys(CH_REACT).map(c => `<button type="button" data-c="${c}">${CH_REACT[c]}</button>`).join('');
      div.appendChild(pk);
      pk.querySelectorAll('[data-c]').forEach(b => b.onclick = ev => { ev.stopPropagation(); pk.remove(); chToggleReact(div, b.dataset.c); });
    };
    const rp = div.querySelector('[data-chreply]');
    if (rp) rp.onclick = e => { e.stopPropagation(); replyTo = m.id; paintReply(); $('#chIn').focus(); };
    div.querySelectorAll('[data-chreact]').forEach(b => b.onclick = e => { e.stopPropagation(); chToggleReact(div, b.dataset.chreact); });
    const q = div.querySelector('[data-chgoto]');
    if (q) q.onclick = e => { e.stopPropagation(); const t = document.querySelector('#chMsgs .ch-m[data-mid="' + q.dataset.chgoto + '"]'); if (!t) { toast('Το αρχικό μήνυμα είναι πιο παλιά'); return; } t.scrollIntoView({block: 'center', behavior: 'smooth'}); t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1600); };
    div.ondblclick = e => { if (e.target.closest('button,a,input,audio,video')) return; const sel = window.getSelection(); if (sel) sel.removeAllRanges(); chZoom(div); };
  };
  /* Το αρχείο ανεβαίνει απευθείας στο S3 (cnpUploadFile) και το μήνυμα το δένει με file_id (05/11/2026):
     το multipart περνούσε από την PHP, κοβόταν στα 8MB και το συνημμένο χανόταν σιωπηλά. */
  const sendOne = async (body, file) => {
    if (file.size > 50 * 1024 * 1024) { toast('Το «' + file.name + '» ξεπερνά το όριο των 50MB', true); return false; }
    const bar = file.size > 2 * 1024 * 1024 ? window.cnpUploadBar(1) : null;
    const up = await window.cnpUploadFile(file, {module: 'chat', ref_type: st.ch, ref_id: 0,
      onProgress: bar ? p => bar.set(0, file.name, p) : null});
    if (bar) { bar.done(); }
    if (!up.file) { toast('Το «' + file.name + '» δεν ανέβηκε: ' + up.err, true); return false; }
    const r = await api('chat_send', {channel: st.ch, body, file_id: up.file.id, reply_to: replyTo || 0})
      .catch(e => ({error: (e && e.message) || 'Απέτυχε η αποστολή'}));
    if (r.error) { toast(r.error, true); return false; }
    if (replyTo) { replyTo = 0; paintReply(); }
    return true;
  };
  /* ΜΙΑ ΑΠΟΣΤΟΛΗ ΤΗ ΦΟΡΑ. Το κουμπί κλείδωνε, το πλήκτρο όχι: ένα δεύτερο Enter
     όσο έτρεχε το πρώτο έβρισκε το κείμενο ακόμη στο κουτί και το ξανάστελνε —
     δύο ίδια μηνύματα, με απόσταση ενός δευτερολέπτου. Τώρα το κουτί αδειάζει
     ΑΜΕΣΩΣ (και επιστρέφει μόνο αν η αποστολή αποτύχει), και όσο τρέχει μία
     αποστολή δεν ξεκινά άλλη. */
  let sending = false;
  const send = async () => {
    if (sending) { return; }
    const body = $('#chIn').value.trim();
    const f = $('#chFile').files[0];
    if (!body && !f && !pend.length) return;
    sending = true;
    $('#chIn').value = ''; $('#chIn').style.height = '';
    const btn = $('#chSend'); if (btn) { btn.disabled = true; }
    let ok = false, txt = body;
    try {
      for (const p of pend.slice()) {          // το κείμενο πάει με την πρώτη εικόνα
        if (!await sendOne(txt, p)) { return; }
        txt = '';
        /* Βγαίνει ΑΜΕΣΩΣ (05/11/2026): αν αποτύχει το επόμενο, το νέο «Στείλε» δεν ξαναστέλνει όσα έφυγαν. */
        URL.revokeObjectURL(p._url);
        pend.splice(pend.indexOf(p), 1); paintPend();
      }
      if (f) {
        if (!await sendOne(txt, f)) { return; }
        txt = '';
        $('#chFile').value = ''; $('#chFn').textContent = '';
      } else if (txt) {
        const rt = replyTo; replyTo = 0; paintReply();
        await api('chat_send', {channel: st.ch, body: txt, reply_to: rt || 0});
      }
      ok = true;
      if (st.lastId === -1) st.lastId = 0;
      load();
    } finally {
      sending = false;
      if (btn) { btn.disabled = false; }
      /* Αν κάτι πήγε στραβά, τα λόγια σου γυρίζουν στο κουτί — δεν χάνονται. */
      if (!ok && txt && !$('#chIn').value) { $('#chIn').value = txt; if (R.chat._growIn) { R.chat._growIn(); } }
    }
  };
  $('#chSend').onclick = send;
  $('#chIn').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } if (e.key === 'Escape' && replyTo) { replyTo = 0; paintReply(); } };
  /* Μεγαλώνει καθώς γράφεις (Shift+Enter νέα γραμμή) — δεν μπορούσε να χωρέσει
     δεύτερη γραμμή όσο ήταν <input> (28/9/2026: το πλήκτρο ήταν ήδη σωστά
     καλωδιωμένο, αλλά το ίδιο το στοιχείο δεν δέχεται ποτέ αλλαγή γραμμής). */
  { const inEl = $('#chIn');
    const grow = () => { inEl.style.height = 'auto'; inEl.style.height = Math.min(140, inEl.scrollHeight) + 'px'; };
    inEl.addEventListener('input', grow);
    R.chat._growIn = grow;   // ξαναχρησιμοποιείται μετά την αποστολή, για να ξαναμικρύνει
  }
  $('#chFile').onchange = () => { $('#chFn').textContent = $('#chFile').files[0]?.name || ''; };
  /* ── 🎙 Φωνητικό μήνυμα: ΚΡΑΤΑΣ πατημένο το μικρόφωνο → ηχογραφεί· το αφήνεις → φεύγει αμέσως.
     Χωρίς «Στοπ», χωρίς «Στείλε». Πολύ σύντομο πάτημα (<0,7΄΄) = τίποτα, με υπόδειξη. Esc = άκυρο.
     Η διάρκεια μπαίνει στο κείμενο («🎙 0:12») γιατί το webm ηχογράφησης δεν την έχει στα metadata. */
  const recUi = $('#chRec'), micBtn = $('#chMic');
  let rec = null, recChunks = [], recT0 = 0, recTimer = null, recMime = '', recStream = null, recCancel = false, recBusy = false;
  const recFmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const recStopTracks = () => { if (recStream) { recStream.getTracks().forEach(t => t.stop()); recStream = null; } clearInterval(recTimer); recTimer = null; };
  const recShow = on => { recUi.hidden = !on; const inp = $('#chIn'); if (inp) { inp.style.display = on ? 'none' : ''; } };
  const recReset = () => { recStopTracks(); rec = null; recChunks = []; recShow(false); recUi.innerHTML = ''; micBtn.classList.remove('on'); };
  const recStart = async () => {
    if (recBusy || (rec && rec.state === 'recording')) { return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast('Ο browser δεν υποστηρίζει ηχογράφηση', true); return; }
    recBusy = true; recCancel = false;
    micBtn.classList.add('on'); recShow(true);
    recUi.innerHTML = `<span class="ch-rec-dot"></span><b>Ηχογράφηση…</b> <span class="ch-rec-t" id="chRecT">0:00</span>
      <span class="mut ch-rec-hint">· άφησε το μικρόφωνο για να σταλεί · Esc = άκυρο</span>`;
    try { recStream = await navigator.mediaDevices.getUserMedia({audio: true}); }
    catch (e) { toast('Δεν δόθηκε πρόσβαση στο μικρόφωνο', true); recBusy = false; recReset(); return; }
    if (recCancel) { recBusy = false; recReset(); return; }   // το άφησε πριν προλάβει να ανοίξει το μικρόφωνο
    recMime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t)) || '';
    try { rec = new MediaRecorder(recStream, recMime ? {mimeType: recMime, audioBitsPerSecond: 48000} : undefined); }
    catch (e) { toast('Δεν ξεκίνησε η ηχογράφηση', true); recBusy = false; recReset(); return; }
    recChunks = []; recT0 = Date.now();
    rec.ondataavailable = e => { if (e.data && e.data.size) { recChunks.push(e.data); } };
    rec.onstop = async () => {
      const secs = Math.round((Date.now() - recT0) / 1000);
      const blob = new Blob(recChunks, {type: (rec.mimeType || recMime || 'audio/webm').split(';')[0]});
      const cancelled = recCancel, tooShort = (Date.now() - recT0) < 700 || blob.size < 1000;
      recReset(); recBusy = false;
      if (cancelled) { toast('Η ηχογράφηση ακυρώθηκε'); return; }
      if (tooShort) { toast('Κράτα πατημένο το μικρόφωνο όσο μιλάς — άφησέ το για να σταλεί'); return; }
      const ext = /mp4/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm';
      const d = new Date(), pad = n => String(n).padStart(2, '0');
      const file = new File([blob], 'voice-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.' + ext, {type: blob.type});
      recShow(true); recUi.innerHTML = '<span class="mut" style="font-size:12px">🎙 Αποστολή φωνητικού (' + recFmt(Math.max(1, secs)) + ')…</span>';
      const ok = await sendOne('♪ Φωνητικό μήνυμα · ' + recFmt(Math.max(1, secs)), file);
      recShow(false); recUi.innerHTML = '';
      if (ok) { if (st.lastId === -1) st.lastId = 0; load(); }
    };
    rec.start(250);
    recBusy = false;
    recTimer = setInterval(() => { const t = $('#chRecT'); if (t) { t.textContent = recFmt(Math.round((Date.now() - recT0) / 1000)); } if (Date.now() - recT0 > 5 * 60000 && rec && rec.state === 'recording') { rec.stop(); } }, 300);
  };
  const recRelease = () => {
    if (rec && rec.state === 'recording') { try { rec.stop(); } catch (e) { recReset(); } }
    else if (recBusy) { recCancel = true; }   // ακόμη περιμένει άδεια μικροφώνου
  };
  micBtn.style.touchAction = 'none';
  micBtn.onpointerdown = e => { e.preventDefault(); try { micBtn.setPointerCapture(e.pointerId); } catch (x) {} recStart(); };
  micBtn.onpointerup = e => { e.preventDefault(); recRelease(); };
  micBtn.onpointercancel = () => { recRelease(); };
  micBtn.oncontextmenu = e => e.preventDefault();   // long-press σε κινητό δεν ανοίγει μενού
  /* Μία φορά οι listeners (05/11/2026): κάθε R.chat() πρόσθετε νέο ζευγάρι. Καλούν την ΤΩΡΙΝΗ εγγραφή. */
  R.chat._recEsc = e => { if (e.key === 'Escape' && rec && rec.state === 'recording') { recCancel = true; rec.stop(); } };
  R.chat._recBlur = () => { if (rec && rec.state === 'recording') { recRelease(); } };
  if (!R.chat._recOn) {
    R.chat._recOn = true;
    document.addEventListener('keydown', e => R.chat._recEsc(e));
    window.addEventListener('blur', () => R.chat._recBlur());
  }
  $('#chIn').onpaste = e => {
    const cd = e.clipboardData || {};
    const items = [...(cd.items || [])];
    let took = false;
    items.forEach(it => {
      if (it.kind === 'file') { took = addPend(it.getAsFile()) || took; }
    });
    if (took) { e.preventDefault(); return; }
    /* ΕΠΙΚΟΛΛΗΣΗ ΜΕ ΜΟΡΦΗ (30/9/2026): κείμενο από Word/Docs/email/web κρατά έντονα,
       πλάγια, λίστες, επικεφαλίδες, συνδέσμους, κώδικα και πίνακες — ως ελαφριά
       σήμανση που το chat εμφανίζει (cnpMsgHtml). Δεν αποθηκεύεται HTML. */
    const html = cd.getData ? cd.getData('text/html') : '';
    if (!html) { return; }
    const md = chatHtmlToMd(html);
    if (!md) { return; }
    e.preventDefault();
    const inp = $('#chIn');
    inp.setRangeText(md, inp.selectionStart, inp.selectionEnd, 'end');
    if (R.chat._growIn) { R.chat._growIn(); }
  };
  { /* σύρσιμο αρχείου πάνω στη συνομιλία — σε ΟΛΗ την περιοχή (header+μηνύματα+
       συνθέτης), όχι μόνο στη λεπτή μπάρα του συνθέτη: εκεί έπεφτε συνήθως το
       χέρι, το drop δεν είχε handler, κι ο browser έκανε το δικό του default —
       άνοιγμα του αρχείου σε νέα καρτέλα (28/9/2026). Και δικλείδα σε όλο το
       παράθυρο όσο είναι ανοιχτό το chat, ώστε ένα drop έξω από τα όρια να μην
       πλοηγηθεί ποτέ μακριά από το εργαλείο. */
    const drop = $('.ch-main');
    if (drop) {
      drop.ondragover = e => { e.preventDefault(); drop.classList.add('ch-dragover'); };
      drop.ondragleave = e => { if (!drop.contains(e.relatedTarget)) { drop.classList.remove('ch-dragover'); } };
      drop.ondrop = e => {
        e.preventDefault(); drop.classList.remove('ch-dragover');
        [...(e.dataTransfer.files || [])].forEach(f => addPend(f, true));
      };
    }
    if (R.chat._dragGuard) { R.chat._dragGuard(); }   // αλλαγή συνομιλίας ξαναχτίζει το view — να μη διπλασιάζονται οι listeners
    const stray = e => { if (S.view === 'chat') { e.preventDefault(); } };
    window.addEventListener('dragover', stray);
    window.addEventListener('drop', stray);
    R.chat._dragGuard = () => { window.removeEventListener('dragover', stray); window.removeEventListener('drop', stray); };
  }
  if (st.lastId === -1) st.lastId = 0;
  st.lastId = 0;
  load();
  R.chat._t = setInterval(() => {
    if (S.view !== 'chat') { clearInterval(R.chat._t); return; }
    if (st.lastId > 0) load();
  }, 5000);

  /* Οι κουκκίδες παρουσίας πάγωναν στη στιγμή που άνοιξε το chat: ο σφυγμός
     ανανέωνε ΜΟΝΟ τα μηνύματα. Έτσι κάποιος που μπήκε πριν λίγο φαινόταν «Away»
     επ' αόριστον. Ανανεώνουμε τη λίστα κάθε 20΄΄ — αλλά ΕΠΙ ΤΟΠΟΥ, χωρίς να
     ξαναχτίσουμε το DOM, ώστε να μη χάνεται επιλογή/κύλιση/γραφή. */
  const refreshPresence = async () => {
    if (S.view !== 'chat') { clearInterval(R.chat._p); return; }
    const nd = await api('chat_channels').catch(() => null);
    if (!nd) { return; }
    nd.channels.forEach(ch => {
      const row = document.querySelector(`.ch-row[data-ch="${ch.id}"]`);
      if (!row) { return; }
      if (ch.kind === 'dm') {
        const dot = row.querySelector('.ch-av-dot');
        if (dot) { dot.className = 'ch-av-dot ' + (ch.status || 'online'); }
        const sub = row.querySelector('.ch-row-sub');
        if (sub) { sub.innerHTML = (ch.mute ? '🔕 ' : '') + chLbl(ch); }
      }
      /* Τα αδιάβαστα αλλάζουν κι αυτά ενώ κοιτάς — ενημέρωσέ τα μαζί. */
      let n = row.querySelector('.chat-n');
      if (ch.unread) {
        if (!n) { n = document.createElement('span'); n.className = 'chat-n'; row.appendChild(n); }
        n.textContent = ch.unread;
      } else if (n) { n.remove(); }
      /* Και η ώρα της τελευταίας κουβέντας, που δικαιολογεί τη θέση στη λίστα. */
      let tEl = row.querySelector('.ch-row-t');
      if (ch.lastAt) {
        if (!tEl) { row.insertAdjacentHTML('beforeend', chWhen(ch)); }
        else { tEl.outerHTML = chWhen(ch); }
      } else if (tEl) { tEl.remove(); }
    });
    /* ΚΑΙ Η ΣΕΙΡΑ. Χωρίς αυτό, όποιος σου γράφει ενώ κοιτάς το chat θα έμενε εκεί
       που ήταν μέχρι να ξαναμπείς. Μετακινούμε τους ΙΔΙΟΥΣ κόμβους — δεν τους
       ξαναχτίζουμε — ώστε να μη χαθεί επιλογή, κύλιση ή ό,τι γράφεις. */
    const list = document.querySelector('.ch-list');
    if (list) {
      const order = nd.channels.map(ch => document.querySelector(`.ch-row[data-ch="${ch.id}"]`)).filter(Boolean);
      const now = [...list.querySelectorAll('.ch-row[data-ch]')];
      if (order.length === now.length && order.some((el, i) => el !== now[i])) {
        order.forEach(el => list.insertBefore(el, list.querySelector('#chNewGrp')));
      }
    }
  };
  R.chat._p = setInterval(refreshPresence, 20000);
};


/* ═════════ 🔬 ΑΝΑΛΥΣΗ ΡΙΖΩΝ (root-cause analytics) ═════════ */
R.rootcause = async function (days) {
  setTop('Ανάλυση ριζών', 'Πού «πονάει» πραγματικά — ομαδοποίηση προβλημάτων & χρόνου ανά ρίζα');
  const c = $('#content');
  const st = R.rootcause._d = days || R.rootcause._d || 90;
  cnpSkel(c, '<div class="grid g4">' + '<div class="skel" style="height:90px"></div>'.repeat(4) + '</div>');
  let dErr = null;
  const d = await api('rootcause&days=' + st).catch(e => { dErr = e; return null; });
  if (!d) { c.innerHTML = cnpDenied(dErr); return; }
  const pct = d.allTickets ? Math.round(d.totalClassified / d.allTickets * 100) : 0;
  const maxC = Math.max(1, ...d.topCauses.map(x => x.count));
  const aById = {}; d.areas.forEach(a => aById[a.id] = a);
  const cById = {}; d.causes.forEach(c2 => cById[c2.id] = c2);
  const MOB = matchMedia('(max-width:768px)').matches;
  c.innerHTML = `
  <div class="fbar">
    <span class="fbar-sp"></span>
    <span class="fbar-note">${I.tag} <b>${d.totalClassified}</b> / ${d.allTickets} ταξινομημένα (${pct}%)</span>
  </div>
  <div class="fchips">
    ${[30, 90, 180, 365].map(dd => `<button class="kb-chip${dd === st ? ' on' : ''}" data-days="${dd}">${dd === 365 ? '1 έτος' : dd + ' ημέρες'}</button>`).join('')}
  </div>
  ${pct < 40 ? `<div class="card" style="border-left:4px solid var(--warn);margin-bottom:14px"><div class="card-b" style="font-size:12.5px">
    ${I.bulb} Μόνο το ${pct}% των tickets είναι ταξινομημένα. Όσο περισσότερα ταξινομείτε (${I.tag} στο ticket), τόσο πιο ακριβής η ανάλυση.</div></div>` : ''}
  <div class="grid g2">
    <div class="card"><div class="card-h">${I.lab} Κορυφαίες ρίζες προβλημάτων</div><div class="card-b">
      ${d.topCauses.length ? d.topCauses.map(x => `<div class="rc-row" data-cgo="${x.id}">
        <span class="rc-name">${esc(x.name)}</span>
        <div class="rc-track">
          <div class="rc-fill" style="width:${Math.round(x.count / maxC * 100)}%;background:${x.color}">${x.count}</div></div>
        <span class="rc-delta" style="color:${x.delta > 0 ? 'var(--bad)' : x.delta < 0 ? 'var(--ok)' : 'var(--mut)'}">${x.delta > 0 ? '▲+' + x.delta : x.delta < 0 ? '▼' + x.delta : '='}</span>
        <span class="rc-min mut">${x.minutes ? fmtMin(x.minutes) : ''}</span></div>`).join('')
        : '<div class="empty" style="padding:20px">Καμία ταξινόμηση ακόμη</div>'}
      <div class="mut" style="font-size:11px;margin-top:6px">Δεξιά = συνολικός χρόνος υποστήριξης που «κόστισε» η κάθε ρίζα.</div>
    </div></div>
    <div class="card"><div class="card-h">${I.box} Ανά περιοχή / προϊόν</div><div class="card-b">
      ${d.topAreas.length ? d.topAreas.map(x => `<div data-ago="${x.id}" style="cursor:pointer" class="set-row">
        <span class="dot" style="background:${x.color}"></span><b style="flex:1;font-size:12.5px">${esc(x.name)}</b><span class="kb-n">${x.count}</span></div>`).join('')
        : '<div class="empty" style="padding:20px">—</div>'}
    </div></div>
  </div>
  ${(d.series && d.series.length > 1) ? `<div class="card"><div class="card-h">${I.trendUp} Τάση ριζών ανά μήνα <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">top ${d.top5.length} ρίζες</span></div>
    <div class="card-b"><div class="tw" style="overflow-x:auto">
      <table class="tbl" style="font-size:11.5px"><thead><tr><th>Μήνας</th>
        ${d.top5.map(cid => { const c2 = cById[cid]; return `<th><span class="dot" style="background:${c2 ? c2.color : '#888'}"></span> ${esc(c2 ? c2.name : '?')}</th>`; }).join('')}</tr></thead><tbody>
        ${d.series.map(row => `<tr><td style="font-weight:700">${row.ym}</td>
          ${d.top5.map(cid => { const n = row[cid] || 0; const c2 = cById[cid];
            return `<td align="center" style="${n ? 'background:' + (c2 ? c2.color : '#888') + (n >= 5 ? '55' : n >= 2 ? '2e' : '14') + ';font-weight:700' : 'color:var(--mut)'}">${n || ''}</td>`; }).join('')}</tr>`).join('')}
      </tbody></table></div>
      <div class="mut" style="font-size:11px;margin-top:6px">▲ κόκκινο = αυξάνεται vs προηγούμενη περίοδος · ▼ πράσινο = μειώνεται.</div>
    </div></div>` : ''}
  ${MOB
    /* Κινητό: ο pivot Περιοχή×Ρίζα (9 στήλες με κάθετους τίτλους) ήταν αδιάβαστος — γίνεται
       λίστα ανά περιοχή, με chip ανά ρίζα που έχει έστω 1 ticket. */
    ? d.areas.map(a => {
        const cells = d.causes.map(c2 => ({c2, n: (d.matrix[a.id] || {})[c2.id] || 0})).filter(x => x.n)
          .sort((x, y) => y.n - x.n);
        if (!cells.length) { return ''; }
        const tot = cells.reduce((s, x) => s + x.n, 0);
        return `<div class="card kb-group"><div class="card-h">
            <span class="kb-gbar" style="background:${a.color}"></span>${esc(a.name)}
            <span class="kb-n">${tot}</span></div>
          <div class="card-b" style="display:flex;flex-wrap:wrap;gap:7px">
            ${cells.map(({c2, n}) => `<button class="kb-chip" data-mgo="${a.id}_${c2.id}" style="--kc:${c2.color}">
              <span class="kb-dot" style="background:${c2.color}"></span>${esc(c2.name)} <b>${n}</b></button>`).join('')}
          </div></div>`;
      }).join('') || `<div class="card"><div class="empty" style="padding:34px">
          <div class="big">${I.puzzle}</div>Καμία ταξινόμηση σε αυτή την περίοδο</div></div>`
    : `<div class="card"><div class="card-h">${I.puzzle} Πίνακας: Περιοχή × Ρίζα <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">κλικ σε αριθμό → τα tickets</span></div>
    <div class="tw" style="overflow-x:auto"><table class="tbl" style="font-size:11.5px"><thead><tr><th></th>
      ${d.causes.map(c2 => `<th style="writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap;max-height:120px">${esc(c2.name)}</th>`).join('')}</tr></thead><tbody>
      ${d.areas.map(a => `<tr><td style="font-weight:700;white-space:nowrap"><span class="dot" style="background:${a.color}"></span> ${esc(a.name)}</td>
        ${d.causes.map(c2 => { const n = (d.matrix[a.id] || {})[c2.id] || 0;
          return `<td align="center" ${n ? `data-mgo="${a.id}_${c2.id}" style="cursor:pointer;background:${c2.color}${n >= 5 ? '55' : n >= 2 ? '2e' : '14'};font-weight:700"` : 'class="mut"'}>${n || ''}</td>`; }).join('')}</tr>`).join('')}
    </tbody></table></div></div>`}`;
  $$('[data-days]').forEach(b => b.onclick = () => R.rootcause(+b.dataset.days));
  const goInbox = (area, cause) => { R.inbox._st = {view: 'closed', q: '', sel: null, area: area || 0, cause: cause || 0}; go('inbox'); };
  $$('[data-cgo]').forEach(x => x.onclick = () => goInbox(0, +x.dataset.cgo));
  $$('[data-ago]').forEach(x => x.onclick = () => goInbox(+x.dataset.ago, 0));
  $$('[data-mgo]').forEach(x => x.onclick = () => { const p = x.dataset.mgo.split('_'); goInbox(+p[0], +p[1]); });
};

// ═══════════════ 🏃 STANDUP DASHBOARD — απασχόληση περιόδου + on-time ═══════════════
R.standup = async function () {
  /* Φρουρός κυκλώματος «Η ομάδα» (12/9/2026): ό,τι κόβει ο server, δεν ανοίγει καν. */
  if (!cnpCan('team.standup')) { setTop('Standup'); $('#content').innerHTML = cnpDenied({message: 'Το standup δίνεται από το κύκλωμα «Η ομάδα → Standup»'}); return; }
  setTop('Standup', 'Ανοιχτά projects & tickets — τι είναι, πού ανήκει, τι πρέπει να ξέρεις');
  const c = $('#content');
  cnpSkel(c, '<div class="grid g4">' + '<div class="skel" style="height:120px"></div>'.repeat(2) + '</div>');
  const d = await api('agenda').catch(() => null);
  if (!d) { c.innerHTML = `<div class="empty"><div class="big">${I.lock}</div>Δεν φορτώθηκε</div>`; return; }
  const hc = { green: 'var(--ok)', yellow: 'var(--warn)', red: 'var(--bad)' };
  const hLabel = { green: 'Καλά', yellow: 'Προσοχή', red: 'Πρόβλημα' };
  const chip = (txt, col) => `<span class="su-chip" style="background:${col}18;color:${col};border:1px solid ${col}33">${txt}</span>`;
  // κυκλικό progress ring
  const ring = (pct, col) => {
    const r = 24, circ = 2 * Math.PI * r, off = circ * (1 - (pct || 0) / 100);
    return `<div class="su-ring"><svg width="58" height="58" viewBox="0 0 58 58">
      <circle cx="29" cy="29" r="${r}" fill="none" stroke="var(--line)" stroke-width="6"/>
      <circle cx="29" cy="29" r="${r}" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${off}"/>
    </svg><div class="v">${pct}%</div></div>`;
  };
  const projNotes = p => {
    const n = [];
    if (p.daysLeft !== null && p.daysLeft < 0) { n.push(chip(I.alert + ' Καθυστερεί ' + Math.abs(p.daysLeft) + 'μ', 'var(--bad)')); }
    else if (p.daysLeft !== null && p.daysLeft <= 3) { n.push(chip(I.clock + ' Λήγει ' + (p.daysLeft === 0 ? 'σήμερα' : 'σε ' + p.daysLeft + 'μ'), 'var(--warn)')); }
    if (p.staleDays !== null && p.staleDays >= 7) { n.push(chip('🐌 Στάσιμο ' + p.staleDays + 'μ', 'var(--warn)')); }
    if (p.health === 'red') { n.push(chip(I.alert + ' Πρόβλημα', 'var(--bad)')); }
    if (p.total === 0 && !p.todoTotal) { n.push(chip(I.box + ' Καμία εργασία', 'var(--mut)')); }
    if (!n.length) { n.push(chip('✓ Σε καλό δρόμο', 'var(--ok)')); }
    return n.join('');
  };
  const dueBlock = p => p.due
    ? `<div style="font-size:13px;font-weight:800;color:${p.daysLeft < 0 ? 'var(--bad)' : p.daysLeft <= 3 ? 'var(--warn)' : 'var(--ok)'}">${
        p.daysLeft < 0 ? Math.abs(p.daysLeft) + 'μ πίσω' : p.daysLeft === 0 ? 'σήμερα' : p.daysLeft + ' μέρες'}</div>
       <div class="mut" style="font-size:10px">${p.daysLeft < 0 ? 'καθυστέρηση' : 'ως προθεσμία'}</div>`
    : '<div class="mut" style="font-size:11px">χωρίς<br>προθεσμία</div>';
  const stat = (ic, n, l, col) => `<div class="su-stat"><div class="ic" style="background:${col}1a;color:${col}">${ic}</div>
    <div><div class="n">${n}</div><div class="l">${l}</div></div></div>`;

  c.innerHTML = `
  <div style="display:flex;gap:11px;flex-wrap:wrap;align-items:center;margin-bottom:18px">
    ${stat(I.rocket, d.counts.projects, 'ανοιχτά projects', 'var(--brand)')}
    ${stat(I.ticket, d.counts.tickets, 'ανοιχτά tickets', 'var(--violet)')}
    ${stat(I.alert, d.counts.waitUs, 'περιμένουν εμάς', d.counts.waitUs ? 'var(--bad)' : 'var(--ok)')}
    <button class="btn btn-o btn-sm" id="agRef" style="margin-left:auto">↻ Ανανέωση</button>
  </div>

  <div class="card" style="margin-bottom:18px"><div class="card-h">${I.rocket} Ανοιχτά Projects <span class="mut" style="font-weight:600">(${d.projects.length})</span>
    <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">νωρίτερη προθεσμία πρώτη · κλικ → Board</span></div>
    <div class="card-b" style="display:flex;flex-direction:column;gap:11px">
    ${d.projects.length ? d.projects.map(p => `
      <div class="su-proj" data-pgo="${p.id}">
        <div class="stripe" style="background:${hc[p.health] || 'var(--mut)'}"></div>
        ${ring(p.pct, p.health === 'red' ? 'var(--bad)' : p.health === 'yellow' ? 'var(--warn)' : 'var(--brand)')}
        <div class="body">
          <div class="title">${esc(p.name)}</div>
          <div class="meta">
            <span>${p.kind === 'client' ? I.rocket + ' Έργο πελάτη' : I.building + ' Λειτουργικό'}</span>
            ${p.client ? '<span style="opacity:.5">·</span><span>' + esc(p.client) + '</span>' : ''}
            ${p.owners.length ? '<span style="opacity:.5">·</span><span>' + I.user + ' ' + p.owners.map(esc).join(', ') + '</span>' : ''}
            <span style="opacity:.5">·</span><span>${p.done}/${p.total} tasks${p.spentMins ? ' · ' + fmtMin(p.spentMins) : ''}</span>
            ${p.lastUpdate ? '<span style="opacity:.5">·</span><span>ενημ. ' + p.lastUpdate + '</span>' : ''}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${projNotes(p)}</div>
          ${p.next ? `<div class="next"><b style="color:var(--ink)">▶ Επόμενο:</b> ${esc(p.next.title)}${p.next.who ? ` <span class="mut">— ${esc(p.next.who)}</span>` : '<span class="mut"> — αχρέωτο</span>'}${p.next.due ? ` <span class="mut">(έως ${p.next.due})</span>` : ''}</div>` : ''}
          ${p.pendingTodos.length ? `<div style="font-size:11px;margin-top:7px;color:var(--mut)">${I.box} Εκκρεμή (${p.todoTotal - p.todoDone}/${p.todoTotal}):
            ${p.pendingTodos.map(t => `<span style="display:inline-block;background:var(--line);border-radius:6px;padding:1px 8px;margin:2px 3px 0 0;color:var(--txt)">${esc(t)}</span>`).join('')}</div>` : ''}
        </div>
        <div class="due">${dueBlock(p)}</div>
      </div>`).join('') : `<div class="empty" style="padding:28px"><div class="big">${I.rocket}</div>Κανένα ανοιχτό project 🎉</div>`}
    </div></div>

  <div class="card"><div class="card-h">${I.ticket} Ανοιχτά Tickets <span class="mut" style="font-weight:600">(${d.tickets.length})</span>
    <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">επείγοντα & αναπάντητα πρώτα · κλικ → ticket</span></div>
    <div class="card-b" style="display:flex;flex-direction:column;gap:10px">
    ${d.tickets.length ? d.tickets.map(t => {
      const wc = t.waitUs ? 'var(--bad)' : 'var(--ok)';
      return `<div class="su-tk" data-ibgo="${t.id}">
        <div class="stripe" style="background:${wc}"></div>
        <div class="wait" style="background:${wc};color:${wc}"></div>
        <div style="flex:1;min-width:0">
          <div style="font-weight:700;font-size:13.5px;color:var(--ink)">#${esc(t.tid)} — ${esc(t.title)}</div>
          <div class="mut" style="font-size:11.5px;margin-top:2px">${I.user} ${esc(t.client)} <span style="opacity:.5">·</span> ${I.folder} ${esc(t.dept)} <span style="opacity:.5">·</span> ${t.assignee ? 'χειριστής: ' + esc(t.assignee) : '<b style="color:var(--warn)">χωρίς χειριστή</b>'}</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">
            ${t.urgency === 'High' ? chip(I.fire + ' Υψηλή', 'var(--bad)') : t.urgency === 'Low' ? chip('Χαμηλή', 'var(--mut)') : chip('Μεσαία', 'var(--warn)')}
            <span class="su-kbadge" style="background:var(--brand)1a;color:var(--brand)">${esc(t.status)}</span>
            ${t.area ? chip(I.box + ' ' + esc(t.area.name), t.area.color) : ''}
            ${t.cause ? chip(I.lab + ' ' + esc(t.cause.name), t.cause.color) : ''}
            ${!t.area && !t.cause ? chip(I.tag + ' αταξινόμητο', 'var(--mut)') : ''}
          </div>
        </div>
        <div style="text-align:right;flex:none">
          <div style="font-size:12px;font-weight:800;color:${wc}">${t.waitUs ? 'Περιμένει εμάς' : 'Περιμένει πελάτη'}</div>
          <div class="mut" style="font-size:10.5px;margin-top:3px">${t.idle === 0 ? 'σήμερα' : t.idle + 'μ αναπάντητο'}<br>${t.age}μ ζωή</div>
        </div>
      </div>`;
    }).join('') : `<div class="empty" style="padding:28px"><div class="big">${I.ticket}</div>Κανένα ανοιχτό ticket 🎉</div>`}
    </div></div>`;
  $('#agRef').onclick = () => R.standup();
  $$('[data-pgo]').forEach(x => x.onclick = () => go('board', +x.dataset.pgo));
  $$('[data-ibgo]').forEach(x => x.onclick = () => go('inbox', +x.dataset.ibgo));
};

/* ═════════ 📚 Η ΒΙΒΛΙΟΘΗΚΗ ΜΟΥ (ιδιωτική) ═════════ */
const _libSize = s => s > 1048576 ? (s / 1048576).toFixed(1) + 'MB' : Math.round(s / 1024) + 'KB';
R.library = async function () {
  setTop('Η βιβλιοθήκη μου', 'Έγγραφα, σημειώσεις & links — ιδιωτικά ή κοινά ομάδας');
  const c = $('#content');
  const st = R.library._s = R.library._s || {q: '', cat: '', scope: 'mine'};
  c.innerHTML = `
  <div class="fbar">
    ${fChip('Αναζήτηση', `<input class="fchip-s" id="lbQ" value="${esc(st.q)}"
      placeholder="τίτλους, κείμενο, ετικέτες, αρχεία…" style="width:280px">`, !!st.q, '')}
    <span class="fbar-sp"></span>
    <button class="fchip" id="lbNote">${I.edit} Σημείωση</button>
    <button class="fchip" id="lbLink">${I.link} Link</button>
    <label class="fchip fchip-go" style="cursor:pointer">${I.download} Αρχείο<input type="file" id="lbFile" style="display:none"></label>
  </div>
  <div id="lbScope" class="fchips"></div>
  <div id="lbCats" class="fchips"></div>
  <div id="lbBox">${'<div class="skel" style="height:70px;margin-bottom:10px"></div>'.repeat(3)}</div>`;
  const kindIco = {note: I.edit, link: I.link, file: I.download};
  /* Η προεπισκόπηση ήταν το ίδιο το HTML κομμένο στα 66px: τίτλοι και λίστες
     μισοφαίνονταν. Κρατάμε σκέτο κείμενο — η μορφοποίηση ανήκει στο άνοιγμα. */
  const plain = (html, sep) => {
    const t = document.createElement('div');
    // Χωρίς διαχωριστή, ο τίτλος ενότητας κολλάει στην προηγούμενη πρόταση.
    t.innerHTML = (html || '').replace(/<\/(p|h[1-6]|li|div|tr|blockquote)>/gi, sep === false ? ' ' : ' · ');
    return (t.textContent || '').replace(/\s*·\s*(·\s*)+/g, ' · ')
      .replace(/\s+/g, ' ').replace(/^\s*·\s*|\s*·\s*$/g, '').trim();
  };
  const expBadge = it => {
    if (!it.expires) { return ''; }
    const d = it.expDays;
    const col = d < 0 ? 'var(--bad)' : d <= 7 ? 'var(--warn)' : 'var(--mut)';
    const lbl = d < 0 ? 'Έληξε' : d === 0 ? 'Λήγει σήμερα' : 'Λήγει σε ' + d + ' ημ.';
    return `<span class="pill" style="background:${col}1a;color:${col};font-size:9px">${I.clock} ${lbl}</span>`;
  };
  const load = async () => {
    const d = await api(`lib_list&scope=${st.scope}&q=${encodeURIComponent(st.q)}` + (st.cat ? '&cat=' + encodeURIComponent(st.cat) : ''));
    $('#lbScope').innerHTML = `<button class="btn btn-sm ${st.scope === 'mine' ? 'btn-p' : 'btn-o'}" data-scope="mine">${I.user} Δικά μου</button>
      <button class="btn btn-sm ${st.scope === 'shared' ? 'btn-p' : 'btn-o'}" data-scope="shared">${I.users} Ομάδας${d.sharedN ? ' (' + d.sharedN + ')' : ''}</button>`;
    $('#lbCats').innerHTML = d.cats.length ? `<button class="btn btn-sm ${st.cat === '' ? 'btn-p' : 'btn-o'}" data-cat="">Όλα</button>` +
      d.cats.map(cat => `<button class="btn btn-sm ${st.cat === cat ? 'btn-p' : 'btn-o'}" data-cat="${esc(cat)}">${esc(cat)}</button>`).join('') : '';
    const box = $('#lbBox');
    if (!d.items.length) { box.innerHTML = `<div class="empty" style="padding:40px"><div class="big">${I.book}</div>${st.q || st.cat ? 'Κανένα αποτέλεσμα' : (st.scope === 'shared' ? 'Δεν υπάρχουν κοινά έγγραφα ομάδας' : 'Κενή βιβλιοθήκη — πρόσθεσε σημείωση, link ή αρχείο')}</div>`; return; }
    const rowHtml = it => `<div style="display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-bottom:1px dashed var(--line)">
      <span style="color:var(--brand);flex:none;margin-top:2px">${kindIco[it.kind] || I.book}</span>
      <div style="flex:1;min-width:0">
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap">
          <b class="lb-title" data-lbopen="${it.id}" style="font-size:13.5px">${esc(it.title)}</b>
          ${it.kind === 'file' ? `<span class="mut" style="font-size:10.5px">${esc(it.filename)} · ${_libSize(it.size)}</span>` : ''}
          ${expBadge(it)}
          ${it.shared ? `<span class="pill" style="background:var(--ok)1a;color:var(--ok);font-size:9px">${I.users} κοινό</span>` : ''}
          ${st.scope === 'shared' && !it.canEdit ? `<span class="mut" style="font-size:10px">· ${esc(it.ownerName)}</span>` : ''}</div>
        ${it.kind === 'note' && it.body ? `<div class="lb-prev">${esc(plain(it.body))}</div>` : ''}
        ${it.kind === 'link' && window.CNP.cnpHttpUrl(it.url) ? `<a href="${esc(window.CNP.cnpHttpUrl(it.url))}" target="_blank" rel="noopener" style="font-size:12px;color:var(--brand);word-break:break-all">${esc(it.url)}</a>` : ''}
        ${it.updated ? `<div class="mut" style="font-size:10.5px;margin-top:3px">ενημερώθηκε ${esc(dFull(it.updated))}</div>` : ''}
        ${it.tags ? `<div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap">${it.tags.split(',').filter(x => x.trim()).map(t => `<span class="pill" style="font-size:9px">${esc(t.trim())}</span>`).join('')}</div>` : ''}
      </div>
      <div style="flex:none;display:flex;gap:3px">
        ${it.kind === 'file' ? `<button class="btn btn-sm btn-o" data-lbget="${it.id}" title="κατέβασμα" style="padding:3px 7px">${I.download}</button>` : ''}
        ${it.kind === 'link' ? `<button class="btn btn-sm btn-o" data-lbcopy="${esc(it.url)}" title="αντιγραφή" style="padding:3px 7px">⧉</button>` : ''}
        ${it.kind === 'note' ? `<button class="btn btn-sm btn-o" data-lbcopyn="${it.id}" title="αντιγραφή κειμένου" style="padding:3px 7px">⧉</button>` : ''}
        ${it.canEdit ? `<button class="btn btn-sm btn-o" data-lbpin="${it.id}" title="${it.pinned ? 'ξεκαρφίτσωμα' : 'καρφίτσωμα'}" style="padding:3px 7px">${it.pinned ? '★' : '☆'}</button>
        <button class="btn btn-sm btn-o" data-lbedit="${it.id}" style="padding:3px 7px">${I.edit}</button>
        <button class="btn btn-sm btn-o" data-lbdel="${it.id}" style="padding:3px 7px;color:var(--bad)">${I.trash}</button>` : ''}
      </div></div>`;
    const pinned = d.items.filter(x => x.pinned);
    const rest = d.items.filter(x => !x.pinned);
    const groups = {};
    rest.forEach(it => { const g = it.category || 'Χωρίς κατηγορία'; (groups[g] = groups[g] || []).push(it); });
    box.innerHTML =
      (pinned.length ? `<div class="card" style="margin-bottom:12px"><div class="card-h">★ Καρφιτσωμένα</div><div class="card-b">${pinned.map(rowHtml).join('')}</div></div>` : '') +
      Object.entries(groups).map(([g, items]) => `<div class="card" style="margin-bottom:12px"><div class="card-h">${I.folder} ${esc(g)} <span class="kb-n" style="margin-left:auto">${items.length}</span></div><div class="card-b">${items.map(rowHtml).join('')}</div></div>`).join('');
    $$('[data-lbopen]', box).forEach(b => b.onclick = () => {
      const it = d.items.find(x => x.id === +b.dataset.lbopen);
      if (!it) { return; }
      if (it.kind === 'link' && it.url) {
        const lu = window.CNP.cnpHttpUrl(it.url);
        if (lu) { window.open(lu, '_blank', 'noopener'); } else { toast('Μη ασφαλής σύνδεσμος — επίτρεπτα μόνο http(s)', true); }
        return;
      }
      if (it.kind === 'file') { window.open('api.php?a=lib_get&id=' + it.id, '_blank'); return; }
      openLibView(it);
    });
    $$('[data-lbget]', box).forEach(b => b.onclick = () => window.open('api.php?a=lib_get&id=' + b.dataset.lbget, '_blank'));
    $$('[data-lbcopy]', box).forEach(b => b.onclick = async () => { await navigator.clipboard.writeText(b.dataset.lbcopy); toast('Αντιγράφηκε'); });
    $$('[data-lbcopyn]', box).forEach(b => b.onclick = async () => { const it = d.items.find(x => x.id === +b.dataset.lbcopyn); const tmp = document.createElement('div'); tmp.innerHTML = window.CNP.cnpBalanced(it.body || ''); await navigator.clipboard.writeText(tmp.textContent || ''); toast('Κείμενο αντιγράφηκε'); });
    $$('[data-lbpin]', box).forEach(b => b.onclick = async () => { await api('lib_pin', {id: +b.dataset.lbpin}); load(); });
    $$('[data-lbedit]', box).forEach(b => b.onclick = () => { const it = d.items.find(x => x.id === +b.dataset.lbedit); openLibForm(it.kind, it); });
    $$('[data-lbdel]', box).forEach(b => b.onclick = async () => { if (!await cnpConfirm('Διαγραφή;')) { return; } await api('lib_del', {id: +b.dataset.lbdel}); load(); });
  };
  await load();
  let qt;
  cnpSearch('lbQ', v => { st.q = v; return load(); }, 300);
  $('#lbNote').onclick = () => openLibForm('note', null);
  $('#lbLink').onclick = () => openLibForm('link', null);
  $('#lbFile').onchange = async e => {
    const file = e.target.files[0]; if (!file) { return; }
    e.target.value = '';
    if (file.size > 25 * 1024 * 1024) { toast('Μέγιστο 25MB', true); return; }
    /* Μέσω cnpUploadFile (05/11/2026): το multipart κοβόταν στα 8MB, ενώ η οθόνη υπόσχεται 25MB. */
    toast('Ανεβαίνει…');
    const up = await window.cnpUploadFile(file, {module: 'library', ref_type: 'file', ref_id: 0});
    if (!up.file) { toast('Το αρχείο δεν ανέβηκε: ' + up.err, true); return; }
    const r = await api('lib_upload', {file_id: up.file.id, title: file.name}).catch(er => ({error: er.message}));
    if (r.ok) { toast('Ανέβηκε ✓ — πάτα ✎ για κατηγορία/λήξη/κοινό'); load(); } else { toast(r.error || 'Σφάλμα', true); }
  };
  $('#lbScope').onclick = e => { const b = e.target.closest('[data-scope]'); if (!b) { return; } st.scope = b.dataset.scope; st.cat = ''; load(); };
  $('#lbCats').onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) { return; } st.cat = b.dataset.cat; load(); };
  /* Ανάγνωση: εδώ το κείμενο έχει τη μορφοποίησή του ολόκληρη. Πριν, ο μόνος
     τρόπος να διαβάσεις μια σημείωση ήταν να πατήσεις «επεξεργασία». */
  function openLibView(it) {
    const ovl = document.createElement('div'); ovl.className = 'ovl show';
    ovl.innerHTML = `<div class="pal-box lb-read" onclick="event.stopPropagation()">
      <div class="lb-read-h">
        <b>${esc(it.title)}</b>
        <span style="flex:1"></span>
        ${it.canEdit ? `<button class="btn btn-sm btn-o" id="lvEdit">${I.edit} Επεξεργασία</button>` : ''}
        <button class="btn btn-sm btn-o" id="lvCopy" title="αντιγραφή κειμένου">⧉</button>
        <button class="drawer-x" id="lvX">✕</button>
      </div>
      <div class="lb-read-m">
        ${it.category ? `<span class="pill">${esc(it.category)}</span>` : ''}
        ${it.shared ? `<span class="pill" style="background:var(--ok)1a;color:var(--ok)">${I.users} κοινό</span>` : ''}
        ${expBadge(it)}
        ${it.updated ? `<span class="mut" style="font-size:11.5px">ενημερώθηκε ${esc(dFull(it.updated))}</span>` : ''}
        ${(it.tags || '').split(',').filter(x => x.trim()).map(t => `<span class="pill" style="font-size:9.5px">${esc(t.trim())}</span>`).join('')}
      </div>
      <div class="lb-doc">${it.body ? window.CNP.cnpBalanced(it.body) : '<span class="mut">Χωρίς κείμενο.</span>'}</div>
      <div id="lvFiles" class="lb-read-f"></div>
    </div>`;
    document.body.appendChild(ovl);
    const close = () => ovl.remove();
    $('#lvX', ovl).onclick = close;
    ovl.onclick = close;
    document.addEventListener('keydown', function esc2(e) {
      if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc2); }
    });
    $('#lvCopy', ovl).onclick = async () => {
      await navigator.clipboard.writeText(plain(it.body, false)); toast('Κείμενο αντιγράφηκε');
    };
    const ed = $('#lvEdit', ovl);
    if (ed) { ed.onclick = () => { close(); openLibForm(it.kind, it); }; }
    if (window.cnpAttachments) {
      window.cnpAttachments($('#lvFiles', ovl), {module: 'library', refType: 'library', refId: it.id});
    }
  }

  function openLibForm(kind, item) {
    const isNew = !item;
    const ovl = document.createElement('div'); ovl.className = 'ovl show'; 
    const kindTitle = kind === 'link' ? 'link' : kind === 'file' ? 'αρχείο' : 'σημείωση';
    ovl.innerHTML = `<div class="pal-box" style="margin:6vh auto 0;max-width:580px;text-align:left" onclick="event.stopPropagation()">
      <div style="padding:20px 22px">
        <h2 style="margin:0 0 15px;font-size:17px;color:var(--ink);display:flex;align-items:center;gap:8px">${kind === 'link' ? I.link : kind === 'file' ? I.download : I.edit} ${isNew ? 'Νέα ' + kindTitle : 'Επεξεργασία'}</h2>
        <label class="lbl">Τίτλος *</label><input class="inp" id="lfT" value="${isNew ? '' : esc(item.title)}">
        ${kind === 'link' ? `<label class="lbl" style="margin-top:11px">URL</label><input class="inp" id="lfU" value="${isNew ? '' : esc(item.url)}" placeholder="https://…">` :
          kind === 'note' ? `<label class="lbl" style="margin-top:11px">Κείμενο</label>${rteHtml('lfB', isNew ? '' : (item.body || ''), 'Η σημείωσή σου…', {min: 150})}` :
          `<div class="mut" style="font-size:12px;margin-top:8px">${I.download} ${esc(item.filename)} · ${_libSize(item.size)}</div>`}
        <div class="frow" style="margin-top:11px">
          <div><label class="lbl">Κατηγορία</label><input class="inp" id="lfC" list="lfCL" value="${isNew ? '' : esc(item.category)}" placeholder="π.χ. Δίκτυα"><datalist id="lfCL"></datalist></div>
          <div><label class="lbl">Ετικέτες (κόμμα)</label><input class="inp" id="lfTg" value="${isNew ? '' : esc(item.tags)}" placeholder="vpn, φορητός"></div>
        </div>
        <div class="frow" style="margin-top:11px">
          <div><label class="lbl">${I.clock} Ημ. λήξης <span class="mut" style="font-weight:400">(συμβόλαιο/άδεια)</span></label><input class="inp" type="date" id="lfExp" value="${isNew ? '' : (item.expires || '')}"></div>
          <div style="display:flex;align-items:flex-end"><label style="display:flex;gap:8px;align-items:center;font-size:13px;cursor:pointer;padding-bottom:9px"><input type="checkbox" id="lfSh" ${!isNew && item.shared ? 'checked' : ''} style="width:17px;height:17px">Κοινό για την ομάδα</label></div>
        </div>
        <div id="lfFiles" style="margin-top:14px"></div>
        <div style="margin-top:16px;display:flex;gap:8px"><button class="btn btn-p" id="lfSave">Αποθήκευση</button><button class="btn btn-o" id="lfX">Άκυρο</button></div>
      </div></div>`;
    document.body.appendChild(ovl);
    api('lib_list').then(dd => { const dl = $('#lfCL', ovl); if (dl) { dl.innerHTML = (dd.cats || []).map(x => `<option value="${esc(x)}">`).join(''); } });

    /* 📎 Συνημμένα — ζουν πάνω στο τεκμήριο, άρα χρειάζονται id. Σε νέα καταχώρηση
       ενεργοποιούνται μόλις γίνει η πρώτη αποθήκευση (το popup μένει ανοιχτό). */
    let curId = isNew ? 0 : item.id;
    const mountFiles = () => {
      const box = $('#lfFiles', ovl);
      if (!box) { return; }
      if (!curId) {
        box.innerHTML = `<div class="lbl">${I.clip} Συνημμένα</div>
          <div class="mut" style="font-size:12px;padding:9px 11px;background:var(--canvas);border-radius:9px">
            Αποθήκευσε πρώτα την καταχώρηση και μετά πρόσθεσε αρχεία εδώ.</div>`;
        return;
      }
      box.innerHTML = `<div class="lbl">${I.clip} Συνημμένα</div><div id="lfFilesW"></div>`;
      window.cnpAttachments($('#lfFilesW', ovl), {module: 'library', refType: 'library', refId: curId});
    };
    mountFiles();

    $('#lfX', ovl).onclick = () => cnpAskClose(ovl.querySelector('.pal-box'));
    $('#lfSave', ovl).onclick = async () => {
      const title = $('#lfT', ovl).value.trim(); if (!title) { toast('Δώσε τίτλο', true); return; }
      const payload = {id: curId, kind, title, category: $('#lfC', ovl).value, tags: $('#lfTg', ovl).value,
        expires: $('#lfExp', ovl).value, shared: $('#lfSh', ovl).checked ? 1 : 0};
      if (kind === 'link') { payload.url = $('#lfU', ovl).value; } else if (kind === 'note') { payload.body = rteVal('lfB', ovl); }
      const r = await api('lib_save', payload).catch(e => ({err: e.message}));
      if (r.err) { toast(r.err, true); return; }
      const box = ovl.querySelector('.pal-box');
      if (box) { box.dataset.dirty = ''; }
      load();
      if (!curId && r.id) {          // νέα καταχώρηση → μείνε ανοιχτός για συνημμένα
        curId = r.id;
        mountFiles();
        toast('Αποθηκεύτηκε ✓ — μπορείς τώρα να προσθέσεις αρχεία');
        return;
      }
      ovl.remove(); toast('Αποθηκεύτηκε ✓');
    };
  }
};

/* ═════════ ✅ ΤΟ ΠΛΑΝΟ ΜΟΥ (ανά project — «πού έμεινα») ═════════ */
/* ═════════ ✅ ΤΟ ΠΛΑΝΟ ΜΟΥ — to-do list ═════════
   Πρώτα γράφεις τι έχεις να κάνεις, μετά (αν χρειάζεται) το χρεώνεις σε έργο.
   Η παλιά οθόνη ήταν ανάποδα: έπρεπε να βρεις καρτέλα έργου για να γράψεις μία
   αράδα. Το έργο είναι πια ετικέτα, και η σειρά βγαίνει από τον χρόνο —
   εκπρόθεσμα, σήμερα, αύριο, μετά. Η ομαδοποίηση ανά έργο μένει ως δεύτερη
   προβολή, μαζί με τις σημειώσεις «πού έμεινα». */

const TD_BUCKETS = [
  ['over',  'Εκπρόθεσμα',        'var(--bad)'],
  ['today', 'Σήμερα',            'var(--brand)'],
  ['tom',   'Αύριο',             'var(--ink)'],
  ['week',  'Μέσα στην εβδομάδα', 'var(--ink)'],
  ['later', 'Αργότερα',          'var(--mut)'],
  ['none',  'Χωρίς ημερομηνία',  'var(--mut)'],
];
const tdMid = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
/** Σε ποιον κάδο πέφτει ένα to-do, με βάση την υπενθύμισή του. */
function tdBucket(t) {
  if (!t.remind) { return 'none'; }
  const when = new Date(t.remind.replace(' ', 'T')).getTime();
  const d0 = tdMid(new Date());
  if (when < Date.now()) { return 'over'; }
  const day = tdMid(new Date(when));
  if (day === d0) { return 'today'; }
  if (day === d0 + 86400000) { return 'tom'; }
  return day <= d0 + 7 * 86400000 ? 'week' : 'later';
}
/** «σήμερα 18:00», «Δευ 09:00», «12/09 14:00» — όσο χρειάζεται, όχι παραπάνω. */
function tdWhen(s) {
  const d = new Date(s.replace(' ', 'T'));
  const hm = d.toLocaleTimeString((window.CNP_LOCALE || 'el-GR'), {hour: '2-digit', minute: '2-digit', hour12: false});
  const day = tdMid(d), d0 = tdMid(new Date());
  if (day === d0) { return 'σήμερα ' + hm; }
  if (day === d0 + 86400000) { return 'αύριο ' + hm; }
  if (day === d0 - 86400000) { return 'χθες ' + hm; }
  if (day > d0 && day <= d0 + 7 * 86400000) {
    return d.toLocaleDateString((window.CNP_LOCALE || 'el-GR'), {weekday: 'short'}) + ' ' + hm;
  }
  return d.toLocaleDateString((window.CNP_LOCALE || 'el-GR'), {day: '2-digit', month: '2-digit'}) + ' ' + hm;
}
const tdSql = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} `
  + `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
/** Γρήγορες επιλογές ημερομηνίας — αυτό που θα διάλεγες στο 90% των περιπτώσεων. */
function tdQuick() {
  const now = new Date();
  const at = (plus, h) => { const d = new Date(); d.setDate(d.getDate() + plus); d.setHours(h, 0, 0, 0); return d; };
  const mon = new Date(); mon.setDate(mon.getDate() + ((8 - mon.getDay()) % 7 || 7)); mon.setHours(9, 0, 0, 0);
  const out = [];
  if (now.getHours() < 17) { out.push(['Σήμερα το απόγευμα', at(0, 18)]); }
  out.push(['Αύριο πρωί', at(1, 9)], ['Δευτέρα πρωί', mon], ['Σε μία εβδομάδα', at(7, 9)]);
  return out;
}

R.todos = async function () {
  setTop('Το πλάνο μου', 'Τι έχεις να κάνεις — και πού έμεινες');
  const c = $('#content');
  cnpSkel(c, '<div class="skel" style="height:70px;margin-bottom:12px"></div><div class="skel" style="height:340px"></div>');
  const st = R.todos._s = R.todos._s || {view: localStorage.cnpTodoView || 'date', showDone: false, notes: false, proj: 0};
  let d = null;

  const load = async () => {
    d = R.todos._d = await api('todos_list').catch(() => null);
    if (!d) { c.innerHTML = '<div class="empty" style="padding:44px">Δεν φορτώθηκε το πλάνο</div>'; return; }
    st.view === 'proj' ? paintByProject() : paintByDate();
  };

  /* ───────── κοινά κομμάτια ───────── */

  const addBar = () => `
    <div class="card" style="padding:11px 13px;margin-bottom:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      <input class="inp" id="tdNew" placeholder="Τι πρέπει να κάνεις;" autocomplete="off"
        style="flex:1;min-width:220px;font-size:14px;border:none;background:transparent;padding-left:2px">
      <select class="inp" id="tdNewP" title="Σε ποιο έργο" style="width:auto;max-width:190px;padding:6px 9px;font-size:12px">
        <option value="0">— χωρίς έργο —</option>
        ${d.projects.map(p => `<option value="${p.id}" ${st.proj === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
      </select>
      <button class="btn btn-o btn-sm" id="tdNewD" title="Πότε">${I.clock} <span id="tdNewDL">Πότε;</span></button>
      <button class="btn btn-p btn-sm" id="tdAdd">${I.plus} Προσθήκη</button>
    </div>`;

  /* Η γραμμή της οθόνης: πόσα ανοιχτά, οι δύο ομαδοποιήσεις και οι ενέργειες
     καθαρίσματος. Το πεδίο προσθήκης ΔΕΝ μπαίνει εδώ — δεν είναι φίλτρο, είναι
     σύνθεση, και ζει ακριβώς πάνω από τη λίστα που γεμίζει. */
  const viewToggle = (open, done) => `
    <div class="fbar">
      <span class="fbar-note"><b>${open}</b> ${open === 1 ? 'ανοιχτό' : 'ανοιχτά'}${
        done ? ` · ${done} ολοκληρωμέν${done === 1 ? 'ο' : 'α'}` : ''}</span>
      <span class="fbar-sp"></span>
      ${d.tasks.length ? `<button class="fchip" id="tdSeed" title="Πρόσθεσε στη λίστα τα ανοιχτά tasks που σου έχουν ανατεθεί">${I.zap || I.plus} ${d.tasks.length === 1 ? 'Φέρε το ανοιχτό task μου' : 'Φέρε τα ' + d.tasks.length + ' ανοιχτά tasks μου'}</button>` : ''}
      ${done ? `<button class="fchip" id="tdClear">Καθάρισε ολοκληρωμένα</button>` : ''}
    </div>
    <div class="fchips">
      <button class="kb-chip${st.view === 'date' ? ' on' : ''}" data-v="date">Κατά ημερομηνία</button>
      <button class="kb-chip${st.view === 'proj' ? ' on' : ''}" data-v="proj">Κατά έργο</button>
    </div>`;

  /* Οι σημειώσεις «πού έμεινα» — μαζεμένες πάνω, όχι μία φόρμα ανά έργο. */
  const notesCard = () => {
    if (!d.notes.length && !st.notes) {
      return `<button class="btn btn-o btn-sm" id="tdNoteOpen" style="margin-bottom:12px">${I.doc} Πού έμεινα…</button>`;
    }
    return `<div class="card" style="margin-bottom:12px">
      <div class="card-h" style="cursor:pointer" id="tdNoteH">
        ${I.doc} Πού έμεινα
        ${d.notes.length ? `<span class="kb-n" style="margin-left:8px">${d.notes.length}</span>` : ''}
        <span style="margin-left:auto;color:var(--mut);font-size:12px">${st.notes ? '▾' : '▸'}</span>
      </div>
      ${st.notes ? `<div class="card-b">
        ${d.notes.map(n => `<div class="td-note" data-np="${n.project}" style="padding:7px 0;border-bottom:1px solid var(--line);cursor:pointer">
          <div style="display:flex;gap:7px;align-items:center">
            <span class="dot" style="background:${n.color}"></span>
            <b style="font-size:12.5px">${esc(n.name)}</b>
            <span class="mut" style="font-size:11px;margin-left:auto">${n.at ? dShort(n.at) : ''}</span></div>
          <div style="font-size:12.5px;color:var(--txt);white-space:pre-wrap;margin-top:3px">${esc(n.note)}</div>
        </div>`).join('')}
        <div style="display:flex;gap:7px;margin-top:10px;flex-wrap:wrap">
          <select class="inp" id="tdNoteP" style="width:auto;max-width:210px;padding:6px 9px;font-size:12px">
            <option value="0">Γενικά</option>
            ${d.projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}
          </select>
          <button class="btn btn-o btn-sm" id="tdNoteAdd">${I.plus} Σημείωση</button>
        </div>
      </div>` : ''}
    </div>`;
  };

  const row = t => `<div class="td-row" data-tid="${t.id}">
    <span class="td-grip" title="σύρε για αλλαγή σειράς">⋮⋮</span>
    <button class="td-box${t.done ? ' on' : ''}" data-ttog="${t.id}" aria-label="${t.done ? 'Αναίρεση' : 'Ολοκλήρωση'}">${t.done ? '✓' : ''}</button>
    <span class="td-txt${t.done ? ' done' : ''}" data-tedit="${t.id}">${esc(t.text)}</span>
    ${t.pname ? `<span class="pill pill-mut td-tag" data-tproj="${t.id}" title="Άλλαξε έργο"><span class="dot" style="background:${t.pcolor}"></span>${esc(t.pname)}</span>` : ''}
    <button class="td-when${t.remind ? (tdBucket(t) === 'over' && !t.done ? ' over' : ' set') : ''}" data-tdate="${t.id}">
      ${t.remind ? I.clock + ' ' + tdWhen(t.remind) : I.clock}</button>
    <button class="td-x" data-tdel="${t.id}" title="Διαγραφή">✕</button>
  </div>`;

  /* ───────── προβολή κατά ημερομηνία ───────── */

  function paintByDate() {
    const open = d.items.filter(t => !t.done);
    const done = d.items.filter(t => t.done);
    const by = {};
    open.forEach(t => (by[tdBucket(t)] = by[tdBucket(t)] || []).push(t));
    Object.values(by).forEach(a => a.sort((x, y) =>
      (x.remind && y.remind ? x.remind.localeCompare(y.remind) : 0) || x.sort - y.sort || x.id - y.id));

    c.innerHTML = viewToggle(open.length, done.length) + addBar() + notesCard()
      + (open.length ? TD_BUCKETS.filter(b => (by[b[0]] || []).length).map(([k, lbl, col]) => `
        <div class="td-grp">
          <div class="td-grp-h" style="color:${col}">${lbl}
            <span class="mut" style="font-weight:600">${by[k].length}</span></div>
          <div class="td-list" data-bucket="${k}">${by[k].map(row).join('')}</div>
        </div>`).join('')
        : `<div class="empty" style="padding:40px">${I.checkSquare}<div style="margin-top:8px">Καθαρή λίστα.</div>
           <div class="mut" style="font-size:12.5px;margin-top:5px">Γράψε πάνω τι έχεις να κάνεις${d.tasks.length ? (d.tasks.length === 1 ? ', ή φέρε το ανοιχτό task σου' : ', ή φέρε τα ' + d.tasks.length + ' ανοιχτά tasks σου') : ''}.</div></div>`)
      + (done.length ? `<div class="td-grp">
          <div class="td-grp-h" id="tdDoneH" style="cursor:pointer;color:var(--mut)">
            ✓ Ολοκληρωμέν${done.length === 1 ? 'ο' : 'α'} <span class="mut" style="font-weight:600">${done.length}</span>
            <span style="font-weight:400">${st.showDone ? '▾' : '▸'}</span></div>
          ${st.showDone ? `<div class="td-list">${done.slice(0, 60).map(row).join('')}</div>` : ''}
        </div>` : '');
    wire();
    const h = $('#tdDoneH'); if (h) { h.onclick = () => { st.showDone = !st.showDone; paintByDate(); }; }
    $$('.td-list[data-bucket]').forEach(el => tdDrag(el));
  }

  /* ───────── προβολή κατά έργο ───────── */

  function paintByProject() {
    const groups = {};
    d.items.forEach(t => {
      const k = t.project || 0;
      (groups[k] = groups[k] || {id: k, name: t.pname || 'Χωρίς έργο', color: t.pcolor || '#8291a9', items: []}).items.push(t);
    });
    d.projects.forEach(p => { if (!groups[p.id]) { groups[p.id] = {id: p.id, name: p.name, color: p.color, items: []}; } });
    const list = Object.values(groups).sort((a, b) =>
      (b.items.filter(x => !x.done).length - a.items.filter(x => !x.done).length) || a.name.localeCompare(b.name));
    const open = d.items.filter(t => !t.done).length;
    const done = d.items.filter(t => t.done).length;

    c.innerHTML = viewToggle(open, done) + addBar() + notesCard()
      + list.map(g => {
        const o = g.items.filter(t => !t.done);
        const dn = g.items.filter(t => t.done);
        const show = st.showDone ? g.items : o;
        return `<div class="card td-grp" style="border-left:3px solid ${g.color};margin-bottom:12px">
          <div class="card-h"><span class="dot" style="background:${g.color}"></span> ${esc(g.name)}
            <span class="kb-n" style="margin-left:auto">${o.length}</span></div>
          <div class="card-b" style="padding-top:4px">
            ${show.length ? `<div class="td-list" data-proj="${g.id}">${show.map(row).join('')}</div>`
              : `<div class="mut" style="font-size:12.5px;padding:6px 0">Τίποτα ανοιχτό${dn.length ? ' · ' + dn.length + (dn.length === 1 ? ' ολοκληρωμένο' : ' ολοκληρωμένα') : ''}</div>`}
          </div></div>`;
      }).join('')
      + (done ? `<div style="text-align:center;margin-top:6px">
          <button class="btn btn-o btn-sm" id="tdDoneT">${st.showDone ? 'Κρύψε' : 'Δείξε'} ${done === 1 ? 'το ολοκληρωμένο' : 'τα ' + done + ' ολοκληρωμένα'}</button></div>` : '');
    wire();
    const t2 = $('#tdDoneT'); if (t2) { t2.onclick = () => { st.showDone = !st.showDone; paintByProject(); }; }
    $$('.td-list[data-proj]').forEach(el => tdDrag(el));
  }

  /* ───────── συμπεριφορές ───────── */

  function wire() {
    let pend = null;   // ημερομηνία που περιμένει το νέο to-do
    const nd = $('#tdNewD');
    if (nd) {
      nd.onclick = e => tdDateMenu(e.currentTarget, pend, v => {
        pend = v;
        $('#tdNewDL').textContent = v ? tdWhen(v) : 'Πότε;';
        nd.classList.toggle('on', !!v);
      });
    }
    const add = async () => {
      const inp = $('#tdNew');
      const txt = inp.value.trim();
      if (!txt) { inp.focus(); return; }
      st.proj = +$('#tdNewP').value || 0;
      await api('todo_add', {text: txt, project: st.proj, remind: pend || ''});
      inp.value = ''; pend = null;
      await load();
      const again = $('#tdNew'); if (again) { again.focus(); }
    };
    if ($('#tdAdd')) { $('#tdAdd').onclick = add; }
    if ($('#tdNew')) { $('#tdNew').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }; }

    $$('.fchips [data-v]').forEach(b => b.onclick = () => {
      st.view = b.dataset.v; localStorage.cnpTodoView = st.view;
      st.view === 'proj' ? paintByProject() : paintByDate();
    });
    const sd = $('#tdSeed');
    if (sd) { sd.onclick = async () => {
      const r = await api('todo_seed', {tasks: d.tasks.map(t => t.id)});
      toast(r.added ? r.added + (r.added === 1 ? ' προστέθηκε' : ' προστέθηκαν') : 'Ήταν ήδη όλα στη λίστα');
      load();
    }; }
    const cl = $('#tdClear');
    if (cl) { cl.onclick = async () => {
      if (!await cnpConfirm('Να διαγραφούν τα ολοκληρωμένα από τη λίστα;', {ok: 'Διαγραφή'})) { return; }
      const r = await api('todo_clear_done', {all: true});
      toast(r.removed === 1 ? 'Διαγράφηκε 1' : r.removed + ' διαγράφηκαν'); load();
    }; }

    $$('[data-ttog]').forEach(b => b.onclick = async () => {
      const el = b.closest('.td-row');
      el.classList.add('td-fade');
      await api('todo_toggle', {id: +b.dataset.ttog});
      load();
    });
    $$('[data-tdel]').forEach(b => b.onclick = async () => {
      await api('todo_del', {id: +b.dataset.tdel}); load();
    });
    $$('[data-tdate]').forEach(b => b.onclick = e => {
      const id = +b.dataset.tdate;
      const cur = (d.items.find(x => x.id === id) || {}).remind;
      tdDateMenu(e.currentTarget, cur, async v => {
        await api('todo_update', {id, remind: v || ''}); load();
      });
    });
    $$('[data-tproj]').forEach(el => el.onclick = e => {
      const id = +el.dataset.tproj;
      tdProjMenu(e.currentTarget, async pid => { await api('todo_update', {id, project: pid}); load(); });
    });
    $$('[data-tedit]').forEach(sp => sp.onclick = () => tdInlineEdit(sp, load));

    /* σημειώσεις «πού έμεινα» */
    const nh = $('#tdNoteH'); if (nh) { nh.onclick = () => { st.notes = !st.notes; st.view === 'proj' ? paintByProject() : paintByDate(); }; }
    const no = $('#tdNoteOpen'); if (no) { no.onclick = () => { st.notes = true; st.view === 'proj' ? paintByProject() : paintByDate(); }; }
    $$('.td-note').forEach(el => el.onclick = () => tdNote(+el.dataset.np, d, load));
    const na = $('#tdNoteAdd'); if (na) { na.onclick = () => tdNote(+$('#tdNoteP').value, d, load); }
  }

  await load();
};

/* Επεξεργασία κειμένου πάνω στη γραμμή — χωρίς popup. */
function tdInlineEdit(span, done) {
  const id = +span.dataset.tedit;
  const old = span.textContent;
  const inp = document.createElement('input');
  inp.className = 'inp td-inline';
  inp.value = old;
  span.replaceWith(inp);
  inp.focus(); inp.setSelectionRange(old.length, old.length);
  let closed = false;
  const finish = async save => {
    if (closed) { return; } closed = true;
    const v = inp.value.trim();
    if (save && v && v !== old) { await api('todo_update', {id, text: v}); done(); } else { done(); }
  };
  inp.onblur = () => finish(true);
  inp.onkeydown = e => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    if (e.key === 'Escape') { e.preventDefault(); finish(false); }
  };
}

/* Μικρό μενού ημερομηνίας δίπλα στο κουμπί — όχι πληκτρολόγηση μορφής. */
function tdDateMenu(anchor, current, onPick) {
  document.querySelectorAll('.td-pop').forEach(x => x.remove());
  const p = document.createElement('div');
  p.className = 'td-pop';
  p.innerHTML = tdQuick().map(([lbl, dt]) =>
      `<button data-v="${tdSql(dt)}">${lbl}<span>${tdWhen(tdSql(dt))}</span></button>`).join('')
    + `<div class="td-pop-sep"></div>
       <div class="td-pop-row"><input type="date" id="tdPD">${timeInput('tdPT', '09:00')}</div>
       <button data-ok="1" class="td-pop-ok">Ορισμός</button>
       ${current ? '<button data-v="" class="td-pop-clr">Αφαίρεση ημερομηνίας</button>' : ''}`;
  document.body.appendChild(p);
  const r = anchor.getBoundingClientRect();
  p.style.top = Math.min(r.bottom + 6, window.innerHeight - p.offsetHeight - 10) + 'px';
  p.style.left = Math.max(8, Math.min(r.left, window.innerWidth - p.offsetWidth - 10)) + 'px';
  if (current) {
    const dt = new Date(current.replace(' ', 'T'));
    p.querySelector('#tdPD').value = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    p.querySelector('#tdPT').value = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  }
  const close = () => { p.remove(); document.removeEventListener('mousedown', out, true); };
  const out = e => { if (!p.contains(e.target) && e.target !== anchor) { close(); } };
  setTimeout(() => document.addEventListener('mousedown', out, true), 0);
  p.querySelectorAll('button[data-v]').forEach(b => b.onclick = () => { close(); onPick(b.dataset.v); });
  p.querySelector('[data-ok]').onclick = () => {
    const dd = p.querySelector('#tdPD').value;
    if (!dd) { return; }
    close(); onPick(dd + ' ' + (p.querySelector('#tdPT').value || '09:00'));
  };
}

/* Αλλαγή έργου από την ετικέτα. */
function tdProjMenu(anchor, onPick) {
  document.querySelectorAll('.td-pop').forEach(x => x.remove());
  const list = (R.todos._d && R.todos._d.projects) || [];
  const p = document.createElement('div');
  p.className = 'td-pop';
  p.innerHTML = '<button data-p="0">— χωρίς έργο —</button>'
    + list.map(x => `<button data-p="${x.id}"><span class="dot" style="background:${x.color}"></span>${esc(x.name)}</button>`).join('');
  document.body.appendChild(p);
  const r = anchor.getBoundingClientRect();
  p.style.top = (r.bottom + 6) + 'px';
  p.style.left = Math.max(8, Math.min(r.left, window.innerWidth - p.offsetWidth - 10)) + 'px';
  const close = () => { p.remove(); document.removeEventListener('mousedown', out, true); };
  const out = e => { if (!p.contains(e.target) && e.target !== anchor) { close(); } };
  setTimeout(() => document.addEventListener('mousedown', out, true), 0);
  p.querySelectorAll('button[data-p]').forEach(b => b.onclick = () => { close(); onPick(+b.dataset.p); });
}

/* «Πού έμεινα» για ένα έργο. */
async function tdNote(pid, d, done) {
  const cur = (d.notes.find(n => n.project === pid) || {}).note || '';
  const name = pid ? ((d.projects.find(p => p.id === pid) || {}).name || '—') : 'Γενικά';
  const v = await cnpPrompt('Πού έμεινες; Τι περιμένεις; Τι να θυμάσαι όταν το ξαναπιάσεις;', {
    title: I.doc + ' Πού έμεινα — ' + esc(name), input: cur, rows: 5, max: 4000,
    placeholder: 'π.χ. έμεινα στη ρύθμιση DNS, περιμένω απάντηση πελάτη…', ok: 'Αποθήκευση'});
  if (v === null) { return; }
  await api('worknote_save', {project: pid, note: v.trim().replace(/\n/g, '<br>')});
  toast(v.trim() ? 'Η σημείωση αποθηκεύτηκε' : 'Η σημείωση αφαιρέθηκε');
  done();
}

/* Σύρσιμο μέσα στον ίδιο κάδο — η σειρά μετράει όταν δεν υπάρχει ημερομηνία. */
function tdDrag(cont) {
  let drag = null;
  cont.querySelectorAll('.td-row').forEach(row => {
    const grip = row.querySelector('.td-grip');
    if (!grip) { return; }
    row.draggable = true;
    row.ondragstart = () => { drag = row; row.classList.add('dragging'); };
    row.ondragend = async () => {
      row.classList.remove('dragging');
      drag = null;
      await api('todo_reorder', {ids: [...cont.querySelectorAll('.td-row')].map(x => +x.dataset.tid)});
    };
  });
  cont.ondragover = e => {
    if (!drag) { return; }
    e.preventDefault();
    const after = [...cont.querySelectorAll('.td-row:not(.dragging)')].reduce((cl, ch) => {
      const b = ch.getBoundingClientRect(); const off = e.clientY - b.top - b.height / 2;
      return (off < 0 && off > cl.offset) ? {offset: off, el: ch} : cl;
    }, {offset: -Infinity, el: null}).el;
    if (after == null) { cont.appendChild(drag); } else { cont.insertBefore(drag, after); }
  };
}

/* ═════════ 🧑‍💼 ΠΡΟΣΛΗΨΕΙΣ / ΒΙΟΓΡΑΦΙΚΑ ═════════ */
const _cvStatusCol = {new: '#0097e4', review: '#e0a020', shortlist: '#7b5cd6', interview: '#16a26a', rejected: '#e2515f', hired: '#0a8a4f'};
const _cvDecision = {shortlist: ['Shortlist', '#7b5cd6'], interview: ['Συνέντευξη', '#16a26a'], maybe: ['Ίσως', '#e0a020'], reject: ['Απόρριψη', '#e2515f']};
const _cvScoreCol = n => n === null ? 'var(--mut)' : n >= 75 ? '#16a26a' : n >= 55 ? '#0090dd' : n >= 35 ? '#e0a020' : '#e2515f';
const _cvDate = d => d ? new Date(d.replace(' ', 'T')).toLocaleDateString((window.CNP_LOCALE||'el-GR'), {day: '2-digit', month: '2-digit', year: 'numeric'}) : '';
function _cvRing(n) {
  const r = 24, circ = 2 * Math.PI * r, off = circ * (1 - (n || 0) / 100), cl = _cvScoreCol(n);
  return `<div style="position:relative;width:58px;height:58px;flex:none"><svg width="58" height="58" viewBox="0 0 58 58">
    <circle cx="29" cy="29" r="${r}" fill="none" stroke="var(--line)" stroke-width="6"/>
    <circle cx="29" cy="29" r="${r}" fill="none" stroke="${cl}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${off}" transform="rotate(-90 29 29)"/></svg>
    <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;color:var(--ink)">${n === null ? '—' : n}</div></div>`;
}

R.recruit = async function () {
  setTop('Βιογραφικά', 'Ποιοι υποψήφιοι αξίζουν συνέντευξη — αξιολόγηση με AI co-pilot');
  const c = $('#content');
  const st = R.recruit._s = R.recruit._s || {job: '', status: '', q: '', page: 1, per: 50, dups: false};
  cnpSkel(c, '<div class="skel" style="height:60px;margin-bottom:12px"></div><div class="skel" style="height:420px"></div>');
  let jErr = null;
  const jd = await api('cv_jobs').catch(e => { jErr = e; return null; });
  if (!jd) { c.innerHTML = cnpDenied(jErr); return; }
  const statuses = jd.statuses; window._cvStatuses = statuses;
  window._cvModels = jd.models || {}; window._cvDefaultModel = jd.defaultModel || '';
  const activeJobs = jd.jobs.filter(j => j.active).length;
  c.innerHTML = `
  <div class="ib-tabs set-subtabs" style="margin-bottom:14px;flex-wrap:wrap;border:0;background:0">
    <button class="ib-tab rtab" data-rview="cvs">${I.users || ''} Υποψήφιοι</button>
    ${cnpCan('hr.jobs') ? `<button class="ib-tab rtab" data-rview="jobs">${I.briefcase || I.folder} Θέσεις / Αγγελίες <span class="kb-n" style="margin-left:2px">${activeJobs}</span></button>` : ''}
    <button class="ib-tab rtab" data-rview="traffic">${I.chart || I.pie || '📈'} Επισκεψιμότητα</button>
  </div>
  <div id="cvPane">
    <div class="fbar">
      ${fChip('Αναζήτηση', `<input class="fchip-s" id="cvQ" value="${esc(st.q)}"
        placeholder="όνομα, email, τηλέφωνο…" style="width:230px">`, !!st.q, '')}
      ${fChip('Θέση', `<select class="fchip-s" id="cvJob" style="max-width:240px"><option value="">— κάθε —</option>
        ${jd.jobs.filter(j => j.count).map(j => `<option value="${j.id}" ${st.job == j.id ? 'selected' : ''}>${esc(j.title)} (${j.count})</option>`).join('')}</select>`, !!st.job, '')}
      <button type="button" class="fchip fchip-b${st.dups ? ' on' : ''}" id="cvDups"
        title="Δείξε μόνο όσους υπέβαλαν πολλές φορές (ίδιο email)">${st.dups ? '✓ ' : ''}Διπλότυπα</button>
      <span class="fbar-sp"></span>
      <button class="fchip fchip-go" id="cvAdd">${I.plus} Νέος υποψήφιος</button>
    </div>
    <div id="cvTabs" class="fchips"></div>
    <div id="cvList">${'<div class="skel" style="height:56px;margin-bottom:8px"></div>'.repeat(5)}</div>
    <div id="cvPager" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px"></div>
  </div>
  <div id="jobsPane" style="display:none"></div>
  <div id="trafficPane" style="display:none"></div>`;
  const setView = v => {
    st.view = v;
    $('#cvPane').style.display = v === 'cvs' ? '' : 'none';
    $('#jobsPane').style.display = v === 'jobs' ? '' : 'none';
    $('#trafficPane').style.display = v === 'traffic' ? '' : 'none';
    /* Η ενεργή καρτέλα δηλώνεται με κλάση, όχι με inline χρώματα — έτσι την
       αναλαμβάνει το ίδιο CSS με όλες τις άλλες υπο-καρτέλες του εργαλείου. */
    $$('.rtab').forEach(b => b.classList.toggle('on', b.dataset.rview === v));
    if (v === 'jobs') { renderJobsPanel($('#jobsPane'), () => { R.recruit(); }); }
    if (v === 'traffic') { renderTrafficPanel($('#trafficPane')); }
  };
  $$('.rtab').forEach(b => b.onclick = () => setView(b.dataset.rview));
  const cvAva = x => x.photo
    ? `<img src="api.php?a=cv_photo&id=${x.id}" style="width:36px;height:36px;border-radius:50%;object-fit:cover;flex:none;border:1px solid var(--line)" loading="lazy">`
    : `<span class="ava" style="width:36px;height:36px;font-size:12px;flex:none">${esc((x.name || '?').trim().split(/\s+/).map(w => w[0] || '').slice(0, 2).join('').toUpperCase())}</span>`;
  const cvRow = x => `<div class="cvrow" data-cvo="${x.id}">
    <div class="cv-score">${x.aiScore !== null ? `<span style="display:inline-block;min-width:34px;padding:3px 0;border-radius:8px;font-weight:800;font-size:13px;color:#fff;background:${_cvScoreCol(x.aiScore)}">${x.aiScore}</span>` : '<span class="mut" style="font-size:16px">·</span>'}</div>
    ${cvAva(x)}
    <div class="cv-main"><b style="font-size:13.5px">${esc(x.name)}</b>
      <div class="mut" style="font-size:11.5px">${esc(x.jobTitle || '—')}${x.category ? ' · ' + esc(x.category) : ''}${x.seniority ? ' · ' + esc(x.seniority) : ''}</div></div>
    <div class="cv-tags">
    ${x.aiGen === 'ai' ? `<span class="pill" style="background:#e2515f1a;color:#e2515f;font-size:9px" title="πιθανό AI-generated">🤖 AI</span>` : x.aiGen === 'mixed' ? `<span class="pill" style="background:#e0a0201a;color:#e0a020;font-size:9px" title="μερικώς AI">🤖 ~</span>` : ''}
    ${x.dup > 1 ? `<span class="pill" style="background:#8291a91a;color:#8291a9;font-size:9px" title="υπέβαλε ${x.dup} φορές (ίδιο email)">⧉ ×${x.dup}</span>` : ''}
    ${x.appliedAt ? `<span class="mut" style="font-size:11px;white-space:nowrap" title="ημ. υποβολής">${_cvDate(x.appliedAt)}</span>` : ''}
    ${x.decision && _cvDecision[x.decision] ? `<span class="pill" style="background:${_cvDecision[x.decision][1]}1a;color:${_cvDecision[x.decision][1]};font-size:9px">${_cvDecision[x.decision][0]}</span>` : ''}
    ${x.rating ? `<span style="color:#e0a020;font-size:11px">${'★'.repeat(x.rating)}</span>` : ''}
    <span class="pill" style="background:${_cvStatusCol[x.status]}1a;color:${_cvStatusCol[x.status]};font-size:9px">${esc(statuses[x.status] || x.status)}</span>
    ${x.hasCv ? `<span class="mut" title="έχει CV" style="display:inline-flex">${I.doc}</span>` : ''}</div></div>`;
  const load = async () => {
    const d = await api('cv_list&job=' + st.job + '&status=' + st.status + '&q=' + encodeURIComponent(st.q) + '&page=' + st.page + '&per=' + st.per + (st.dups ? '&dups=1' : ''));
    st.page = d.page;
    const dupsBtn = $('#cvDups'); if (dupsBtn) { dupsBtn.className = 'btn btn-sm ' + (st.dups ? 'btn-p' : 'btn-o'); dupsBtn.innerHTML = '⧉ Διπλότυπα' + (d.dupTotal ? ' <span class="kb-n" style="margin-left:3px">' + d.dupTotal + '</span>' : ''); }
    const tabs = [['', 'Όλες', d.totalAll]].concat(Object.entries(statuses).map(([k, l]) => [k, l, d.counts[k] || 0]));
    $('#cvTabs').innerHTML = tabs.map(([k, l, n]) => `<button class="btn btn-sm ${st.status === k ? 'btn-p' : 'btn-o'}" data-cvstatus="${k}">${l}${n ? ` <span class="kb-n" style="margin-left:3px">${n}</span>` : ''}</button>`).join('');
    const box = $('#cvList');
    box.innerHTML = d.items.length ? d.items.map(cvRow).join('') : '<div class="empty" style="padding:36px">Κανένας υποψήφιος</div>';
    // pagination
    const from = d.filtered ? (d.page - 1) * d.per + 1 : 0;
    const to = Math.min(d.page * d.per, d.filtered);
    $('#cvPager').innerHTML = `
      <span class="mut" style="font-size:12.5px">${from}–${to} από ${d.filtered}</span>
      <div style="display:flex;gap:5px;align-items:center;margin-left:auto">
        <button class="btn btn-o btn-sm" data-pg="1" ${d.page <= 1 ? 'disabled' : ''}>«</button>
        <button class="btn btn-o btn-sm" data-pg="${d.page - 1}" ${d.page <= 1 ? 'disabled' : ''}>‹</button>
        <span style="font-size:12.5px;padding:0 6px">Σελ. ${d.page}/${d.pages}</span>
        <button class="btn btn-o btn-sm" data-pg="${d.page + 1}" ${d.page >= d.pages ? 'disabled' : ''}>›</button>
        <button class="btn btn-o btn-sm" data-pg="${d.pages}" ${d.page >= d.pages ? 'disabled' : ''}>»</button>
      </div>
      <select class="inp" id="cvPer" style="width:auto;font-size:12.5px;padding:5px 8px">${[25, 50, 100, 200].map(n => `<option value="${n}" ${st.per === n ? 'selected' : ''}>${n} / σελίδα</option>`).join('')}</select>`;
    $$('[data-cvstatus]').forEach(b => b.onclick = () => { st.status = b.dataset.cvstatus; st.page = 1; load(); });
    $$('[data-cvo]').forEach(r => r.onclick = () => openCv(+r.dataset.cvo));
    $$('#cvPager [data-pg]').forEach(b => b.onclick = () => { if (!b.disabled) { st.page = +b.dataset.pg; load(); window.scrollTo(0, 0); const cc = $('.content'); if (cc) { cc.scrollTop = 0; } } });
    const perSel = $('#cvPer'); if (perSel) { perSel.onchange = () => { st.per = +perSel.value; st.page = 1; load(); }; }
  };
  await load();
  $('#cvJob').onchange = () => { st.job = $('#cvJob').value; st.page = 1; load(); };
  cnpSearch('cvQ', v => { st.q = v; st.page = 1; return load(); }, 300);
  $('#cvAdd').onclick = () => openCvAdd(jd.jobs, load);
  $('#cvDups').onclick = () => { st.dups = !st.dups; st.page = 1; load(); };
  setView(st.view || 'cvs');
};

/* ── Επισκεψιμότητα αγγελιών ───────────────────────────────────────────────
   Δείχνει πόσοι είδαν κάθε θέση, ανεξάρτητα από το αν έκαναν αίτηση. Χωρίς
   αυτό δεν ξεχωρίζεις τη θέση που δεν τη βλέπει κανείς από τη θέση που τη
   βλέπουν πολλοί αλλά δεν τους πείθει. ------------------------------------ */
async function renderTrafficPanel(host) {
  const st = renderTrafficPanel._s = renderTrafficPanel._s || {days: 30};

  const spark = (arr, col) => {
    if (!arr || !arr.length) return '';
    const max = Math.max(1, ...arr), w = 3, gap = 1, h = 26;
    return `<svg width="${arr.length * (w + gap)}" height="${h}" style="vertical-align:middle">` +
      arr.map((v, i) => {
        const bh = Math.max(v ? 2 : 1, Math.round(v / max * h));
        return `<rect x="${i * (w + gap)}" y="${h - bh}" width="${w}" height="${bh}" rx="1" fill="${v ? col : 'var(--line)'}"></rect>`;
      }).join('') + '</svg>';
  };
  const pct = (a, b) => b > 0 ? Math.round(a / b * 100) : 0;
  const ago = s => {
    if (!s) return '—';
    const d = Math.floor((Date.now() - new Date(s.replace(' ', 'T')).getTime()) / 86400000);
    return d <= 0 ? 'σήμερα' : (d === 1 ? 'χθες' : `πριν ${d} ημέρες`);
  };

  cnpSkel(host, '<div class="skel" style="height:96px;margin-bottom:12px"></div><div class="skel" style="height:340px"></div>');
  const d = await api('cv_job_views', {days: st.days}).catch(() => null);
  if (!d) { host.innerHTML = `<div class="empty"><div class="big">${I.lock || ''}</div>Δεν ήταν δυνατή η φόρτωση.</div>`; return; }

  const rows = d.rows.slice().sort((a, b) => b.views - a.views || b.uniques - a.uniques);
  const totViews = rows.reduce((s, r) => s + r.views, 0);
  const totUniq = rows.reduce((s, r) => s + r.uniques, 0);
  const totApps = rows.reduce((s, r) => s + r.apps, 0);
  const totForms = rows.reduce((s, r) => s + r.forms, 0);

  const tile = (label, value, sub, col) => `
    <div class="card" style="padding:13px 15px;flex:1;min-width:135px">
      <div class="mut" style="font-size:11.5px;font-weight:700;letter-spacing:.3px;text-transform:uppercase">${label}</div>
      <div style="font-size:25px;font-weight:800;color:${col || 'var(--ink)'};line-height:1.15;margin-top:3px">${value}</div>
      <div class="mut" style="font-size:11.5px;margin-top:1px">${sub}</div>
    </div>`;

  const periods = [[7, '7 ημέρες'], [30, '30 ημέρες'], [90, '3 μήνες'], [365, '1 έτος']];

  host.innerHTML = `
  <div class="card" style="padding:12px 15px;display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-bottom:12px">
    <span style="font-weight:700;font-size:13.5px">Περίοδος</span>
    ${periods.map(([n, l]) => `<button class="btn btn-sm ${st.days === n ? 'btn-p' : 'btn-o'}" data-tdays="${n}">${l}</button>`).join('')}
    <span style="flex:1"></span>
    <span class="mut" style="font-size:12px">Δεν καταγράφονται IP· μόνο ανώνυμοι μετρητές.</span>
  </div>

  <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px">
    ${tile('Επισκέψεις σελίδας', d.page.views, `${d.page.uniques} μοναδικοί`, 'var(--brand)')}
    ${tile('Προβολές αγγελιών', totViews, `${totUniq} μοναδικοί αναγνώστες`)}
    ${tile('Άνοιγμα φόρμας', totForms, `${pct(totForms, totViews)}% όσων διάβασαν`, '#e0a020')}
    ${tile('Αιτήσεις', totApps, `${pct(totApps, totViews)}% όσων διάβασαν`, '#16a26a')}
  </div>

  <div class="card" style="padding:0;overflow:hidden;margin-bottom:12px">
    <div style="overflow-x:auto">
      <table style="width:100%;border-collapse:collapse;font-size:13.5px;min-width:640px">
        <thead><tr style="background:var(--bg2)">
          <th style="text-align:left;padding:10px 14px;font-size:11.5px;text-transform:uppercase;letter-spacing:.3px;color:var(--mut)">Θέση</th>
          <th style="text-align:center;padding:10px 8px;font-size:11.5px;text-transform:uppercase;color:var(--mut)">Τάση</th>
          <th style="text-align:right;padding:10px 10px;font-size:11.5px;text-transform:uppercase;color:var(--mut)">Προβολές</th>
          <th style="text-align:right;padding:10px 10px;font-size:11.5px;text-transform:uppercase;color:var(--mut)">Μοναδικοί</th>
          <th style="text-align:right;padding:10px 10px;font-size:11.5px;text-transform:uppercase;color:var(--mut)">Φόρμα</th>
          <th style="text-align:right;padding:10px 10px;font-size:11.5px;text-transform:uppercase;color:var(--mut)">Αιτήσεις</th>
          <th style="text-align:right;padding:10px 10px;font-size:11.5px;text-transform:uppercase;color:var(--mut)">Μετατροπή</th>
          <th style="text-align:right;padding:10px 14px;font-size:11.5px;text-transform:uppercase;color:var(--mut)">Τελευταία</th>
        </tr></thead>
        <tbody>
        ${rows.map(r => {
          const conv = pct(r.apps, r.views);
          const col = conv >= 10 ? '#16a26a' : (conv >= 3 ? '#e0a020' : (r.views ? '#e2515f' : 'var(--mut)'));
          return `<tr style="border-top:1px solid var(--line)">
            <td style="padding:10px 14px">
              <span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${r.active ? '#16a26a' : 'var(--mut)'};margin-right:7px"></span>
              <b>${esc(r.title)}</b>
              ${r.active ? '' : '<span class="mut" style="font-size:11.5px;margin-left:5px">ανενεργή</span>'}
            </td>
            <td style="padding:6px 8px;text-align:center">${spark(r.series, 'var(--brand)')}</td>
            <td style="padding:10px;text-align:right;font-weight:700">${r.views || '—'}</td>
            <td style="padding:10px;text-align:right">${r.uniques || '—'}</td>
            <td style="padding:10px;text-align:right">${r.forms || '—'}</td>
            <td style="padding:10px;text-align:right">${r.apps || '—'}</td>
            <td style="padding:10px;text-align:right;font-weight:800;color:${col}">${r.views ? conv + '%' : '—'}</td>
            <td style="padding:10px 14px;text-align:right;font-size:12.5px" class="mut">${ago(r.lastAt)}</td>
          </tr>`;
        }).join('')}
        </tbody>
      </table>
    </div>
  </div>

  <div style="display:flex;gap:10px;flex-wrap:wrap">
    <div class="card" style="padding:13px 15px;flex:1;min-width:250px">
      <div style="font-weight:700;font-size:13.5px;margin-bottom:9px">Από πού έρχονται</div>
      ${d.breakdown.sources.length
        ? d.breakdown.sources.map(s => {
            const mx = Math.max(...d.breakdown.sources.map(x => x.n));
            return `<div style="display:flex;align-items:center;gap:9px;margin-bottom:6px">
              <span style="flex:0 0 110px;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.name)}</span>
              <span style="flex:1;height:7px;background:var(--line);border-radius:4px;overflow:hidden"><span style="display:block;height:100%;width:${Math.round(s.n / mx * 100)}%;background:var(--brand)"></span></span>
              <b style="font-size:12.5px;min-width:26px;text-align:right">${s.n}</b></div>`;
          }).join('')
        : '<div class="mut" style="font-size:13px">Δεν υπάρχουν ακόμη δεδομένα.</div>'}
    </div>
    <div class="card" style="padding:13px 15px;flex:1;min-width:250px">
      <div style="font-weight:700;font-size:13.5px;margin-bottom:9px">Συσκευή</div>
      ${d.breakdown.devices.length
        ? d.breakdown.devices.map(s => {
            const tot = d.breakdown.devices.reduce((a, x) => a + x.n, 0) || 1;
            const nm = {mobile: '📱 Κινητό', desktop: '💻 Υπολογιστής', tablet: '▭ Tablet'}[s.name] || esc(s.name);
            return `<div style="display:flex;align-items:center;gap:9px;margin-bottom:6px">
              <span style="flex:0 0 110px;font-size:12.5px">${nm}</span>
              <span style="flex:1;height:7px;background:var(--line);border-radius:4px;overflow:hidden"><span style="display:block;height:100%;width:${Math.round(s.n / tot * 100)}%;background:#7b5cd6"></span></span>
              <b style="font-size:12.5px;min-width:38px;text-align:right">${Math.round(s.n / tot * 100)}%</b></div>`;
          }).join('')
        : '<div class="mut" style="font-size:13px">Δεν υπάρχουν ακόμη δεδομένα.</div>'}
    </div>
  </div>

  ${totViews === 0 ? `<div class="card" style="padding:14px 16px;margin-top:12px;border-left:3px solid var(--brand)">
    <b style="font-size:13.5px">Η μέτρηση μόλις ξεκίνησε</b>
    <div class="mut" style="font-size:13px;margin-top:4px;line-height:1.55">Τα νούμερα θα γεμίσουν καθώς οι επισκέπτες ανοίγουν τις αγγελίες στη δημόσια σελίδα.
    Οι αιτήσεις που φαίνονται είναι όλες όσες έχουν καταγραφεί· οι προβολές μετρούν μόνο από σήμερα και μετά.</div>
  </div>` : ''}`;

  $$('[data-tdays]').forEach(b => b.onclick = () => { st.days = +b.dataset.tdays; renderTrafficPanel(host); });
}

function renderJobsPanel(host, reload) {
  cnpSkel(host, '<div class="skel" style="height:260px"></div>');
  const render = async () => {
    const d = await api('cv_jobs');
    host.innerHTML = `
      <div style="background:linear-gradient(120deg,#e8f6ff,#f4f7fb);border:1px solid var(--line);border-radius:12px;padding:14px 16px;margin-bottom:16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap">
        <div style="flex:1;min-width:220px;font-size:12.5px">🔗 <b>Δημόσια σελίδα καριέρας:</b><br><a href="${esc(d.applyUrl)}" target="_blank" style="color:var(--brand);word-break:break-all">${esc(d.applyUrl)}</a>
          <div class="mut" style="font-size:11px;margin-top:3px">Οι ενδιαφερόμενοι βλέπουν & κάνουν αίτηση μόνο στις <b>ενεργές</b> θέσεις.</div></div>
        <button class="btn btn-o btn-sm" id="jmCopy">⧉ Αντιγραφή link</button>
        <a class="btn btn-o btn-sm" href="${esc(d.applyUrl)}" target="_blank">↗ Προεπισκόπηση</a>
        <button class="btn btn-p" id="jmNew">${I.plus} Νέα θέση</button></div>
      <div id="jmForm"></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px">
        ${d.jobs.length ? d.jobs.map(j => `<div class="card" style="padding:14px 16px;display:flex;flex-direction:column;gap:8px${j.active ? '' : ';opacity:.72'}">
          <div style="height:86px;margin:-14px -16px 8px;border-radius:15px 15px 0 0;background:#eef2f7 url('${(d.imageBase || 'apply-assets/jobs/')}${esc(j.imageResolved || 'office')}.jpg') center/cover"></div>
          <div style="display:flex;align-items:center;gap:8px">
            <span style="width:9px;height:9px;border-radius:50%;background:${j.active ? 'var(--ok)' : 'var(--mut)'};flex:none" title="${j.active ? 'ενεργή' : 'ανενεργή'}"></span>
            <b style="font-size:14px;flex:1;min-width:0">${esc(j.title)}</b>
            <span class="pill" style="font-size:9px;background:${j.active ? 'var(--ok)' : 'var(--mut)'}1a;color:${j.active ? 'var(--ok)' : 'var(--mut)'}">${j.active ? 'ενεργή' : 'ανενεργή'}</span></div>
          <div class="mut" style="font-size:11.5px">👥 ${j.count} υποψήφιοι${j.location ? ' · 📍 ' + esc(j.location) : ''}${j.emptype ? ' · ' + esc(j.emptype) : ''}</div>
          ${j.skills ? `<div style="display:flex;gap:4px;flex-wrap:wrap">${j.skills.split(/[,\n·]+/).map(s => s.trim()).filter(Boolean).slice(0, 6).map(s => `<span class="pill" style="font-size:9px">${esc(s)}</span>`).join('')}</div>` : ''}
          <div style="display:flex;gap:6px;margin-top:auto;padding-top:4px">
            <button class="btn btn-sm btn-o" data-jmedit="${j.id}" style="flex:1">${I.edit} Επεξεργασία</button>
            <button class="btn btn-sm btn-o" data-jmdel="${j.id}" style="color:var(--bad)">${I.trash}</button></div></div>`).join('')
          : '<div class="empty" style="padding:30px;grid-column:1/-1">Καμία θέση ακόμη — πάτα «Νέα θέση» ή άσε την AI να συντάξει μία.</div>'}
      </div>`;
    host.querySelector('#jmCopy').onclick = async () => { await navigator.clipboard.writeText(d.applyUrl); toast('Αντιγράφηκε ✓'); };
    host.querySelector('#jmNew').onclick = () => jobForm(null);
    host.querySelectorAll('[data-jmedit]').forEach(b => b.onclick = () => jobForm(d.jobs.find(x => x.id === +b.dataset.jmedit)));
    host.querySelectorAll('[data-jmdel]').forEach(b => b.onclick = async () => { const j = d.jobs.find(x => x.id === +b.dataset.jmdel); if (!await cnpConfirm('Διαγραφή θέσης «' + j.title + '»;')) { return; } const r = await api('cv_job_del', {id: j.id}); toast(r.archived ? r.msg : 'Διαγράφηκε'); render(); });
    function jobForm(j) {
      const isNew = !j; const f = host.querySelector('#jmForm');
      let curImg = isNew ? '' : (j.image || '');
      const asText = v => Array.isArray(v) ? v.join('\n') : (v == null ? '' : String(v));
      const S = (j && j.sections) ? j.sections : null;
      const el = S && S.el ? S.el : {}, en = S && S.en ? S.en : {};
      // descr_json αποθηκεύεται με keys resp/req/ben (readSec)· δεχόμαστε & AI-shape ως fallback
      const gv = (o, k, k2) => asText(o[k] != null && o[k] !== '' ? o[k] : (o[k2] ?? ''));
      const V = {
        el: {intro: asText(el.intro) || (!S && j ? asText(j.descr) : ''), resp: gv(el, 'resp', 'responsibilities'), req: gv(el, 'req', 'requirements'), ben: gv(el, 'ben', 'benefits'), skills: (S ? asText(el.skills) : (j ? asText(j.skills) : ''))},
        en: {intro: asText(en.intro) || (!S && j ? asText(j.descrEn) : ''), resp: gv(en, 'resp', 'responsibilities'), req: gv(en, 'req', 'requirements'), ben: gv(en, 'ben', 'benefits'), skills: (S ? asText(en.skills) : (j ? asText(j.skillsEn) : ''))},
      };
      const LBL = {el: {intro: 'Η ΘΕΣΗ', resp: 'ΑΡΜΟΔΙΟΤΗΤΕΣ', req: 'ΤΙ ΖΗΤΑΜΕ', ben: 'ΤΙ ΠΡΟΣΦΕΡΟΥΜΕ'}, en: {intro: 'THE ROLE', resp: 'RESPONSIBILITIES', req: 'REQUIREMENTS', ben: 'WHAT WE OFFER'}};
      const compose = (s, L) => { const out = []; const add = (h, txt, bul) => { const v = (txt || '').trim(); if (!v) { return; } out.push(h); if (bul) { v.split('\n').map(x => x.replace(/^[-•·]\s*/, '').trim()).filter(Boolean).forEach(x => out.push('- ' + x)); } else { out.push(v); } out.push(''); }; add(L.intro, s.intro, false); add(L.resp, s.resp, true); add(L.req, s.req, true); add(L.ben, s.ben, true); return out.join('\n').trim(); };
      const pane = (lg, v, ph) => `<div id="pane_${lg}" style="${lg === 'en' ? 'display:none' : ''}">
        ${lg === 'en' ? `<label class="lbl">Τίτλος (EN)</label><input class="inp" id="jfTen" value="${isNew ? '' : esc(j.titleEn || '')}" placeholder="e.g. IT Help Desk Technician">
        <div class="frow" style="gap:14px;margin-top:9px"><div><label class="lbl">Τύπος (EN)</label><input class="inp" id="jfTypeEn" value="${isNew ? '' : esc(j.emptypeEn || '')}" placeholder="Full-time / Part-time / Remote"></div><div></div></div>` : ''}
        <label class="lbl" style="margin-top:11px">📝 ${lg === 'en' ? 'Overview' : 'Εισαγωγή / περίληψη θέσης'}</label>
        <textarea class="inp" id="jfIntro_${lg}" rows="3" placeholder="${ph.intro}">${esc(v.intro)}</textarea>
        <label class="lbl" style="margin-top:10px">✅ ${lg === 'en' ? 'Responsibilities' : 'Αρμοδιότητες'} <span class="mut" style="text-transform:none;font-weight:400">— ${lg === 'en' ? 'one per line' : 'μία ανά γραμμή'}</span></label>
        <textarea class="inp" id="jfResp_${lg}" rows="5" placeholder="${ph.list}">${esc(v.resp)}</textarea>
        <label class="lbl" style="margin-top:10px">🎯 ${lg === 'en' ? 'Requirements' : 'Τι ζητάμε (προσόντα)'} <span class="mut" style="text-transform:none;font-weight:400">— ${lg === 'en' ? 'one per line' : 'μία ανά γραμμή'}</span></label>
        <textarea class="inp" id="jfReq_${lg}" rows="5" placeholder="${ph.list}">${esc(v.req)}</textarea>
        <label class="lbl" style="margin-top:10px">🎁 ${lg === 'en' ? 'What we offer' : 'Τι προσφέρουμε'} <span class="mut" style="text-transform:none;font-weight:400">— ${lg === 'en' ? 'one per line' : 'μία ανά γραμμή'}</span></label>
        <textarea class="inp" id="jfBen_${lg}" rows="4" placeholder="${ph.list}">${esc(v.ben)}</textarea>
        <label class="lbl" style="margin-top:10px">🧩 Skills <span class="mut" style="text-transform:none;font-weight:400">— comma separated</span></label>
        <textarea class="inp" id="jfSkills_${lg}" rows="2" placeholder="${lg === 'en' ? 'e.g. Windows/Linux, TCP/IP, ticketing, English' : 'π.χ. Windows/Linux, δίκτυα TCP/IP, ticketing, Αγγλικά'}">${esc(v.skills)}</textarea>
      </div>`;
      f.innerHTML = `<div class="card" style="border:1.5px solid var(--brand);padding:18px 20px;margin-bottom:16px">
        <h3 style="margin:0 0 12px;font-size:15px">${isNew ? '➕ Νέα θέση' : '✏️ Επεξεργασία: ' + esc(j.title)}</h3>
        <div class="frow" style="gap:14px"><div style="flex:2"><label class="lbl">Τίτλος θέσης (EL) *</label><input class="inp" id="jfT" value="${isNew ? '' : esc(j.title)}" placeholder="π.χ. IT Help Desk Technician"></div>
          <div><label class="lbl">Τοποθεσία</label><input class="inp" id="jfLoc" value="${isNew ? '' : esc(j.location || '')}" placeholder="π.χ. Αθήνα / Remote"></div></div>
        <div class="frow" style="gap:14px;margin-top:11px"><div><label class="lbl">Τύπος απασχόλησης</label><input class="inp" id="jfType" list="jfTypeL" value="${isNew ? '' : esc(j.emptype || '')}" placeholder="Πλήρης / Μερική / Remote"><datalist id="jfTypeL"><option value="Πλήρης απασχόληση"></option><option value="Μερική απασχόληση"></option><option value="Remote"></option><option value="Σύμβαση έργου"></option><option value="Πρακτική"></option></datalist></div>
          <div style="display:flex;align-items:flex-end"><label style="display:flex;gap:8px;align-items:center;font-size:13px;padding-bottom:9px;cursor:pointer"><input type="checkbox" id="jfActive" ${isNew || j.active ? 'checked' : ''} style="width:17px;height:17px">Ενεργή (ορατή δημόσια)</label></div></div>
        <label class="lbl" style="margin-top:14px">🖼️ Φωτογραφία θέσης <span class="mut" style="text-transform:none;font-weight:400">— εμφανίζεται στην αγγελία (δημόσια)</span></label>
        <div id="jfImgs" style="display:flex;gap:8px;flex-wrap:wrap"></div>
        <div style="display:flex;align-items:center;gap:8px;margin-top:16px;flex-wrap:wrap">
          <button class="btn btn-sm" id="jfDraft" style="background:linear-gradient(135deg,#7c5cff,#5a8dee);color:#fff;border:0" title="Γράφει αναλυτική αγγελία σε EL & EN">✨ Σύνταξη με AI (EL + EN)</button>
          <button class="btn btn-sm btn-o" id="jfTranslate" title="Μεταφράζει το ελληνικό κείμενο στα Αγγλικά">🌐 Μετάφραση EL→EN</button>
          <span class="mut" id="jfDraftHint" style="font-size:11px;flex:1;min-width:120px">💡 Δώσε τίτλο & skills και άσε την AI να γράψει δομημένη αγγελία και στις δύο γλώσσες.</span></div>
        <div style="display:flex;gap:4px;margin:16px 0 12px;border-bottom:1px solid var(--line)">
          <button class="btn btn-sm jltab" data-lg="el" style="border:0;border-bottom:2.5px solid var(--brand);border-radius:0;background:none;color:var(--brand);font-weight:700">🇬🇷 Ελληνικά</button>
          <button class="btn btn-sm jltab" data-lg="en" style="border:0;border-bottom:2.5px solid transparent;border-radius:0;background:none;color:var(--mut);font-weight:700">🇬🇧 English</button></div>
        ${pane('el', V.el, {intro: 'Σύντομη περιγραφή της θέσης & της ομάδας…', list: '- π.χ. Υποστήριξη χρηστών\n- Διαχείριση αιτημάτων'})}
        ${pane('en', V.en, {intro: 'Short description of the role & the team…', list: '- e.g. User support\n- Ticket handling'})}
        <div style="margin-top:16px;display:flex;gap:8px"><button class="btn btn-p" id="jfSave">${I.save} Αποθήκευση</button><button class="btn btn-o" id="jfCancel">Άκυρο</button></div></div>`;
      f.scrollIntoView({behavior: 'smooth', block: 'nearest'});
      const val = id => { const x = f.querySelector('#' + id); return x ? x.value.trim() : ''; };
      const setVal = (id, v) => { const x = f.querySelector('#' + id); if (x) { x.value = v; } };
      // picker φωτογραφίας θέσης
      const imgPresets = d.imagePresets || {}, imgBase = d.imageBase || 'apply-assets/jobs/';
      let customImgs = (d.customImages || []).slice();
      const renderImgs = () => {
        const box = f.querySelector('#jfImgs'); if (!box) { return; }
        const tile = (v, label, style, thumb) => `<button type="button" data-img="${v}" title="${esc(label)}" style="width:108px;height:66px;border-radius:9px;border:2px solid ${curImg === v ? 'var(--brand)' : 'var(--line)'};cursor:pointer;overflow:hidden;padding:0;position:relative;${style}">
          ${thumb ? `<img src="${imgBase}${v}.jpg" style="width:100%;height:100%;object-fit:cover;display:block" loading="lazy">` : '<div style="font-size:20px;padding-top:8px">✨</div>'}
          <span style="position:absolute;left:0;right:0;bottom:0;background:rgba(9,20,38,.66);color:#fff;font-size:9px;font-weight:700;padding:2px 3px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(label)}</span>
          ${curImg === v ? '<span style="position:absolute;top:3px;right:3px;background:var(--brand);color:#fff;border-radius:50%;width:16px;height:16px;font-size:10px;display:flex;align-items:center;justify-content:center">✓</span>' : ''}</button>`;
        // πλακίδιο ανεβάσματος + δικές μας εικόνες (με κουμπάκι διαγραφής)
        const upTile = `<button type="button" id="jfImgUp" title="Ανέβασε δική σου φωτογραφία"
          style="width:108px;height:66px;border-radius:9px;border:2px dashed var(--brand);cursor:pointer;overflow:hidden;padding:0;position:relative;background:color-mix(in srgb,var(--brand) 8%,transparent);color:var(--brand)">
          <div style="font-size:19px;padding-top:9px">⬆</div>
          <span style="position:absolute;left:0;right:0;bottom:0;background:var(--brand);color:#fff;font-size:9px;font-weight:700;padding:2px 3px;text-align:center">Ανέβασμα</span>
          </button><input type="file" id="jfImgFile" accept="image/jpeg,image/png,image/webp" style="display:none">
          <span class="mut" style="flex-basis:100%;font-size:11px;margin-top:2px">📐 Ιδανικό μέγεθος: <b>1600×900</b> (16:9). Κόβεται αυτόματα με κεντράρισμα — κράτα το θέμα στο κέντρο. JPG/PNG/WebP έως 8 MB.</span>`;
        const customTiles = customImgs.map(v => tile(v, 'Δική μου', 'background:#eef2f7', true)
          .replace('</button>', `<span data-imgdel="${v}" title="Διαγραφή" style="position:absolute;top:3px;left:3px;background:rgba(226,81,95,.92);color:#fff;border-radius:50%;width:16px;height:16px;font-size:10px;display:flex;align-items:center;justify-content:center">✕</span></button>`)).join('');
        box.innerHTML = tile('', 'Αυτόματη', 'background:linear-gradient(135deg,#e8f6ff,#d3ecff)', false)
          + upTile + customTiles
          + Object.entries(imgPresets).map(([k, l]) => tile(k, l, 'background:#eef2f7', true)).join('');

        box.querySelectorAll('[data-img]').forEach(b => b.onclick = e => {
          if (e.target.dataset && e.target.dataset.imgdel) { return; }   // το ✕ έχει δικό του handler
          curImg = b.dataset.img; renderImgs();
        });
        // διαγραφή ανεβασμένης
        box.querySelectorAll('[data-imgdel]').forEach(x => x.onclick = async e => {
          e.stopPropagation();
          const v = x.dataset.imgdel;
          if (!await cnpConfirm('Διαγραφή αυτής της φωτογραφίας;', {danger: true, ok: 'Διαγραφή'})) { return; }
          const r = await api('cv_job_image_delete', {image: v}).catch(er => ({err: er.message}));
          if (r.err) { toast(r.err, true); return; }
          customImgs = customImgs.filter(z => z !== v);
          if (curImg === v) { curImg = ''; }
          toast('Διαγράφηκε'); renderImgs();
        });
        // ανέβασμα
        const upBtn = box.querySelector('#jfImgUp'), upInp = box.querySelector('#jfImgFile');
        if (upBtn && upInp) {
          upBtn.onclick = () => upInp.click();
          upInp.onchange = async () => {
            const file = upInp.files && upInp.files[0];
            if (!file) { return; }
            if (file.size > 8 * 1024 * 1024) { toast('Μέγιστο μέγεθος 8 MB', true); return; }
            upBtn.disabled = true; upBtn.style.opacity = '.6';
            try {
              const fd = new FormData();
              fd.append('file', file);
              const res = await fetch('api.php?a=cv_job_image_upload', {method: 'POST', body: fd, credentials: 'same-origin'});
              const j = await res.json();
              if (!j || !j.ok) { throw new Error((j && (j.error || j.err)) || 'Αποτυχία ανεβάσματος'); }
              customImgs.unshift(j.image);
              curImg = j.image;
              toast('Η φωτογραφία ανέβηκε ✓');
            } catch (err) {
              toast(err.message || 'Αποτυχία ανεβάσματος', true);
            }
            upInp.value = '';
            renderImgs();
          };
        }
      };
      renderImgs();
      f.querySelectorAll('.jltab').forEach(b => b.onclick = () => {
        const lg = b.dataset.lg;
        f.querySelector('#pane_el').style.display = lg === 'el' ? '' : 'none';
        f.querySelector('#pane_en').style.display = lg === 'en' ? '' : 'none';
        f.querySelectorAll('.jltab').forEach(x => { const on = x.dataset.lg === lg; x.style.color = on ? 'var(--brand)' : 'var(--mut)'; x.style.borderBottomColor = on ? 'var(--brand)' : 'transparent'; });
      });
      const readSec = lg => ({intro: val('jfIntro_' + lg), resp: val('jfResp_' + lg), req: val('jfReq_' + lg), ben: val('jfBen_' + lg), skills: val('jfSkills_' + lg)});
      const fillLang = (lg, s) => { if (!s) { return; } setVal('jfIntro_' + lg, asText(s.intro)); setVal('jfResp_' + lg, asText(s.responsibilities)); setVal('jfReq_' + lg, asText(s.requirements)); setVal('jfBen_' + lg, asText(s.benefits)); if (s.skills) { setVal('jfSkills_' + lg, asText(s.skills)); } };
      f.querySelector('#jfCancel').onclick = () => { f.innerHTML = ''; };
      f.querySelector('#jfDraft').onclick = async () => {
        const btn = f.querySelector('#jfDraft'); const title = val('jfT');
        if (!title) { toast('Δώσε πρώτα τίτλο θέσης', true); return; }
        const filled = ['jfIntro_el', 'jfResp_el', 'jfIntro_en'].some(id => val(id));
        if (filled && !await cnpConfirm('Υπάρχει ήδη περιεχόμενο — να αντικατασταθεί από την AI;')) { return; }
        btn.disabled = true; btn.textContent = '✨ Σύνταξη…'; f.querySelector('#jfDraftHint').textContent = 'Η AI γράφει την αγγελία σε EL & EN…';
        const r = await api('cv_job_draft', {title, skills: val('jfSkills_el') || val('jfSkills_en'), location: val('jfLoc'), emptype: val('jfType')}).catch(e => ({error: (e && e.message) || 'σφάλμα'}));
        btn.disabled = false; btn.innerHTML = '✨ Σύνταξη με AI (EL + EN)';
        if (r && r.ok && r.sections) { fillLang('el', r.sections.el); fillLang('en', r.sections.en); if (r.sections.en && r.sections.en.title && !val('jfTen')) { setVal('jfTen', r.sections.en.title); } f.querySelector('#jfDraftHint').textContent = '✓ Έτοιμο σε EL & EN — έλεγξε/προσάρμοσε και αποθήκευσε.'; toast('Η AI συνέταξε την αγγελία ✓'); }
        else { f.querySelector('#jfDraftHint').textContent = '⚠ ' + ((r && r.error) || 'Σφάλμα AI'); toast((r && r.error) || 'Σφάλμα AI', true); }
      };
      f.querySelector('#jfTranslate').onclick = async () => {
        const btn = f.querySelector('#jfTranslate'); const title = val('jfT');
        const elText = compose(readSec('el'), LBL.el);
        if (!elText) { toast('Συμπλήρωσε πρώτα το ελληνικό κείμενο', true); return; }
        if (['jfIntro_en', 'jfResp_en'].some(id => val(id)) && !await cnpConfirm('Υπάρχει ήδη αγγλικό κείμενο — να αντικατασταθεί;')) { return; }
        btn.disabled = true; btn.textContent = '🌐 Μετάφραση…'; f.querySelector('#jfDraftHint').textContent = 'Μετάφραση στα Αγγλικά…';
        const r = await api('cv_job_draft', {mode: 'translate', title, descr: elText}).catch(e => ({error: (e && e.message) || 'σφάλμα'}));
        btn.disabled = false; btn.innerHTML = '🌐 Μετάφραση EL→EN';
        if (r && r.ok && r.sections && r.sections.en) { fillLang('en', r.sections.en); if (r.sections.en.title && !val('jfTen')) { setVal('jfTen', r.sections.en.title); } f.querySelector('#pane_el').style.display = 'none'; f.querySelector('#pane_en').style.display = ''; f.querySelectorAll('.jltab').forEach(x => { const on = x.dataset.lg === 'en'; x.style.color = on ? 'var(--brand)' : 'var(--mut)'; x.style.borderBottomColor = on ? 'var(--brand)' : 'transparent'; }); f.querySelector('#jfDraftHint').textContent = '✓ Μεταφράστηκε — έλεγξε το αγγλικό κείμενο.'; toast('Μεταφράστηκε ✓'); }
        else { f.querySelector('#jfDraftHint').textContent = '⚠ ' + ((r && r.error) || 'Σφάλμα AI'); toast((r && r.error) || 'Σφάλμα AI', true); }
      };
      f.querySelector('#jfSave').onclick = async () => {
        const title = val('jfT'); if (!title) { toast('Δώσε τίτλο (EL)', true); return; }
        const secEl = readSec('el'), secEn = readSec('en');
        await api('cv_job_save', {id: isNew ? 0 : j.id, title, titleEn: val('jfTen'), location: val('jfLoc'), emptype: val('jfType'), emptypeEn: val('jfTypeEn'),
          skills: secEl.skills, skillsEn: secEn.skills, descr: compose(secEl, LBL.el), descrEn: compose(secEn, LBL.en),
          image: curImg, sections: {el: secEl, en: secEn}, active: f.querySelector('#jfActive').checked ? 1 : 0});
        toast('Αποθηκεύτηκε ✓'); render();
      };
    }
  };
  render();
}

function openCvAdd(jobs, reload) {
  const ovl = document.createElement('div'); ovl.className = 'ovl show'; 
  ovl.innerHTML = `<div class="pal-box" style="margin:6vh auto 0;max-width:640px;text-align:left" onclick="event.stopPropagation()">
    <div style="padding:22px 26px">
      <h2 style="margin:0 0 6px;font-size:18px;color:var(--ink);display:flex;align-items:center;gap:9px">${I.contact || I.users} Νέος υποψήφιος</h2>
      <p class="mut" style="font-size:12.5px;margin:0 0 16px">Για βιογραφικά που παραλάβαμε με άλλο τρόπο (email, από κοντά κ.λπ.). Θα αξιολογείται κι αυτό με AI.</p>
      <div class="frow" style="gap:14px"><div><label class="lbl">Ονοματεπώνυμο *</label><input class="inp" id="caName" placeholder="π.χ. Μαρία Παπαδοπούλου"></div>
        <div><label class="lbl">Θέση</label><select class="inp" id="caJob"><option value="">— επίλεξε θέση —</option>${jobs.map(j => `<option value="${j.id}">${esc(j.title)}</option>`).join('')}</select></div></div>
      <div class="frow" style="gap:14px;margin-top:12px"><div><label class="lbl">Email</label><input class="inp" id="caEmail" placeholder="name@example.com"></div>
        <div><label class="lbl">Τηλέφωνο</label><input class="inp" id="caPhone" placeholder="+30…"></div></div>
      <label class="lbl" style="margin-top:12px">Σημείωση / συνοδευτικό</label><textarea class="inp" id="caLetter" rows="2" placeholder="π.χ. σύσταση, πηγή, σχόλια…"></textarea>
      <label class="lbl" style="margin-top:12px">${I.doc} Αρχείο CV (PDF προτιμότερο — για AI ανάλυση)</label>
      <input class="inp" type="file" id="caFile" accept=".pdf,.doc,.docx,.txt,.rtf,image/*">
      <div style="margin-top:18px;display:flex;gap:8px"><button class="btn btn-p" id="caSave">Αποθήκευση</button><button class="btn btn-o" id="caX">Άκυρο</button></div>
    </div></div>`;
  document.body.appendChild(ovl);
  $('#caX', ovl).onclick = () => ovl.remove();
  $('#caSave', ovl).onclick = async () => {
    const name = $('#caName', ovl).value.trim(); if (!name) { toast('Δώσε ονοματεπώνυμο', true); return; }
    const fd = new FormData();
    fd.append('name', name); fd.append('email', $('#caEmail', ovl).value); fd.append('phone', $('#caPhone', ovl).value);
    fd.append('job', $('#caJob', ovl).value); fd.append('letter', $('#caLetter', ovl).value);
    const js = $('#caJob', ovl); if (js.value) { fd.append('job_title', js.options[js.selectedIndex].text); }
    const file = $('#caFile', ovl).files[0]; if (file) { fd.append('file', file); }
    const sv = $('#caSave', ovl); sv.disabled = true; toast('Αποθήκευση…');
    const r = await fetch('api.php?a=cv_add', {method: 'POST', body: fd, credentials: 'same-origin'}).then(x => x.json()).catch(() => ({error: 'δίκτυο'}));
    if (r.ok) { ovl.remove(); toast('Προστέθηκε ✓'); reload(); if (r.id) { openCv(r.id); } } else { toast(r.error || 'Σφάλμα', true); sv.disabled = false; }
  };
}

/* ═══ Reusable widget: Συνημμένα αρχεία & βίντεο (Storage layer, direct-to-S3) ═══
   cnpAttachments(host, {module, refType, refId, canDelete=true, accept}) */
function cnpAttachments(host, opts) {
  const fmtBytes = b => { b = +b || 0; if (b < 1024) return b + ' B'; if (b < 1048576) return (b / 1024).toFixed(0) + ' KB'; if (b < 1073741824) return (b / 1048576).toFixed(1) + ' MB'; return (b / 1073741824).toFixed(2) + ' GB'; };
  const kindIco = k => ({video: '🎬', image: '🖼️', audio: '🎵', doc: '📄'}[k] || '📎');
  let files = [];
  const putToS3 = (url, file, headers, onProg) => new Promise((res, rej) => {
    const xhr = new XMLHttpRequest(); xhr.open('PUT', url);
    if (headers) Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = e => { if (e.lengthComputable) onProg(Math.round(e.loaded / e.total * 100)); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300) ? res() : rej(new Error('S3 upload HTTP ' + xhr.status));
    xhr.onerror = () => rej(new Error('S3 upload error')); xhr.send(file);
  });
  const setProg = (pct, label) => { const p = host.querySelector('#cnpaProg'); if (!p) return; if (pct == null) { p.style.display = 'none'; return; } p.style.display = 'block'; p.innerHTML = `<div style="font-size:11.5px;color:var(--mut);margin-bottom:4px">${esc(label || '')} — ${pct}%</div><div style="height:6px;background:var(--line);border-radius:3px;overflow:hidden"><div style="height:100%;width:${pct}%;background:var(--brand);transition:width .2s"></div></div>`; };
  const renderList = () => {
    const box = host.querySelector('#cnpaList'); if (!box) return;
    /* Προβολή χωρίς λήψη (data-fview → cnpViewFile)· ομάδα = αυτή η λίστα, για ←/→. */
    const grp = 'att-' + (opts.module || '') + '-' + (opts.refType || '') + '-' + (opts.refId || 0);
    const fv = f => `data-fview="${esc(f.url)}" data-fname="${esc(f.name)}" data-fmime="${esc(f.mime || '')}" data-fgroup="${grp}"`;
    /* Εργασίες: σβήνει ΜΟΝΟ όποιος το ανέβασε (ο server το επιβάλλει — εδώ απλώς δεν δείχνουμε κουμπί που θα αποτύχει). */
    const canDel = f => opts.canDelete !== false && (opts.module !== 'task' || (f.by ? f.by === S.boot.me.id : !!S.boot.me.full));
    box.innerHTML = files.length ? files.map(f => {
      const viewable = window.cnpFileKind && window.cnpFileKind(f.name, f.mime) !== 'other';
      const prev = f.kind === 'video' ? `<video src="${esc(f.url)}" controls preload="metadata" style="width:100%;max-height:280px;border-radius:8px;background:#000;margin-top:7px"></video>`
        : f.kind === 'image' ? `<img src="${esc(f.url)}" loading="lazy" ${fv(f)} alt="${esc(f.name)}" style="max-width:100%;max-height:220px;border-radius:8px;margin-top:7px;display:block">` : '';
      return `<div style="border:1px solid var(--line);border-radius:10px;padding:9px 11px">
        <div style="display:flex;gap:9px;align-items:center">
          <span style="font-size:18px">${kindIco(f.kind)}</span>
          <div style="flex:1;min-width:0"><div style="font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"${viewable ? ' ' + fv(f) + ' title="Προβολή"' : ''}>${esc(f.name)}</div>
            <div class="mut" style="font-size:11px">${fmtBytes(f.size)}${f.driver === 's3' ? ' · ☁️ cloud' : ''}${f.by && opts.module === 'task' ? ' · ' + esc(adminName(f.by)) : ''}</div></div>
          ${viewable ? `<button type="button" class="btn btn-o btn-sm" ${fv(f)} title="Προβολή χωρίς λήψη">👁</button>` : ''}
          <a class="btn btn-o btn-sm" href="${esc(f.url + '&dl=1')}" title="Λήψη">${I.download}</a>
          ${canDel(f) ? `<button class="btn btn-o btn-sm" data-fdel="${f.id}" style="color:var(--bad)" title="Διαγραφή (μόνο όποιος το ανέβασε)">${I.trash}</button>` : ''}
        </div>${prev}</div>`;
    }).join('') : '<div class="mut" style="font-size:12px">Κανένα συνημμένο ακόμη.</div>';
    box.querySelectorAll('[data-fdel]').forEach(b => b.onclick = async () => {
      if (!await cnpConfirm('Διαγραφή αρχείου;', {danger: true})) return;
      try { await api('file_delete', {id: +b.dataset.fdel}); } catch (e) { toast((e && e.message) || 'Δεν διαγράφηκε', true); return; }
      files = files.filter(x => x.id != b.dataset.fdel); renderList(); toast('Διαγράφηκε');
    });
    /* Ο καλών μαθαίνει πόσα αρχεία υπάρχουν — αλλιώς ένα κλειστό «Συνημμένα» δεν
       προδίδει τίποτα και το αρχείο μένει αόρατο (δες task #120). */
    if (typeof opts.onCount === 'function') { try { opts.onCount(files.length); } catch (e) { /* η οθόνη δεν πέφτει για ένα μετρητή */ } }
  };
  async function uploadOne(file) {
    try {
      setProg(0, file.name);
      const pre = await api('file_presign_put', {module: opts.module, ref_type: opts.refType, ref_id: opts.refId, filename: file.name, mime: file.type || 'application/octet-stream', size: file.size});
      let rec;
      if (pre.mode === 'direct') {
        await putToS3(pre.uploadUrl, file, pre.headers, p => setProg(p, file.name));
        const c = await api('file_confirm', {module: opts.module, ref_type: opts.refType, ref_id: opts.refId, key: pre.key, orig_name: file.name, mime: file.type || 'application/octet-stream', size: file.size});
        rec = c.file;
      } else {
        const fd = new FormData(); fd.append('module', opts.module); fd.append('ref_type', opts.refType || ''); fd.append('ref_id', opts.refId || 0); fd.append('file', file);
        const r = await fetch('api.php?a=file_upload', {method: 'POST', body: fd, credentials: 'same-origin'}).then(x => x.json());
        if (!r.ok) throw new Error(r.error || 'σφάλμα'); rec = r.file;
      }
      setProg(null); files.unshift(rec); renderList(); toast('Ανέβηκε ✓');
    } catch (e) { setProg(null); toast((e && e.message) || 'Σφάλμα ανεβάσματος', true); }
  }
  host.innerHTML = `
    <div id="cnpaList" style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px"></div>
    <div id="cnpaDrop" class="cnpa-drop" style="border:1.5px dashed var(--line);border-radius:12px;padding:16px;text-align:center;cursor:pointer;transition:.15s">
      <input type="file" id="cnpaInput" multiple style="display:none" ${opts.accept ? `accept="${opts.accept}"` : ''}>
      <div class="cnpa-drop-main" style="font-size:13px;color:var(--mut)">📎 <b style="color:var(--brand)">Επισύναψη</b> — έγγραφα, εικόνες, <b>βίντεο</b><span class="cnpa-drop-drag"> (ή σύρε εδώ${opts.paste ? ', ή <b>Ctrl+V</b> για screenshot' : ''})</span></div>
      <div class="cnpa-drop-sub mut" style="font-size:11px;margin-top:3px">Τα βίντεο/μεγάλα ανεβαίνουν κατευθείαν στο cloud storage</div>
    </div>
    <div id="cnpaProg" style="display:none;margin-top:10px"></div>`;
  renderList();
  const drop = host.querySelector('#cnpaDrop'), input = host.querySelector('#cnpaInput');
  drop.onclick = () => input.click();
  input.onchange = () => { [...input.files].forEach(uploadOne); input.value = ''; };
  ['dragover', 'dragenter'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.style.borderColor = 'var(--brand)'; drop.style.background = '#0090dd0a'; }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.style.borderColor = 'var(--line)'; drop.style.background = ''; }));
  drop.addEventListener('drop', e => { [...(e.dataTransfer && e.dataTransfer.files || [])].forEach(uploadOne); });
  /* Snipping tool → Ctrl+V. Η εικόνα του προχείρου δεν έχει όνομα αρχείου· της δίνουμε
     ώρα και λεπτό, γιατί «image.png» τρεις φορές δεν λέει τίποτα σε κανέναν. */
  if (opts.paste) {
    const zone = host.closest('.drawer') || host.closest('.ovl') || host;
    const onPaste = e => {
      if (!host.isConnected) { document.removeEventListener('paste', onPaste, true); return; }
      if (!zone.contains(e.target)) { return; }
      const items = [...((e.clipboardData || {}).items || [])].filter(i => i.type.startsWith('image/'));
      if (!items.length) { return; }
      e.preventDefault();
      items.forEach(it => {
        const blob = it.getAsFile(); if (!blob) { return; }
        const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
        const d = new Date();
        const nm = 'screenshot-' + d.toISOString().slice(0, 10) + '-'
          + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0')
          + String(d.getSeconds()).padStart(2, '0') + '.' + ext;
        uploadOne(new File([blob], nm, {type: blob.type}));
      });
    };
    document.addEventListener('paste', onPaste, true);
  }
  api('file_list&module=' + encodeURIComponent(opts.module) + '&ref_type=' + encodeURIComponent(opts.refType || '') + '&ref_id=' + (opts.refId || 0)).then(d => { files = d.files || []; renderList(); }).catch(() => {});
}
window.cnpAttachments = cnpAttachments;   // reusable σε όλα τα views (ES modules)

async function openCv(id) {
  closeDrawer();
  const statuses = window._cvStatuses || {};
  const ovl = document.createElement('div'); ovl.className = 'ovl';   // κλικ έξω ΔΕΝ κλείνει
  const dr = document.createElement('div'); dr.className = 'drawer'; dr.style.width = 'min(780px,96vw)';
  cnpSkel(dr, '<div class="drawer-b"><div class="skel" style="height:340px"></div></div>');
  document.body.append(ovl, dr);
  requestAnimationFrame(() => { ovl.classList.add('show'); dr.classList.add('show'); });
  const d = await api('cv_get&id=' + id);
  const renderAi = ai => !ai ? '<div class="mut" style="font-size:12.5px">Δεν έχει γίνει αξιολόγηση ακόμη — πάτα «✨ Αξιολόγηση με AI».</div>' : `
    <div style="display:flex;gap:15px;align-items:center;margin-bottom:11px">${_cvRing(d.aiScore)}
      <div><div class="mut" style="font-size:11.5px">Καταλληλότητα θέσης</div><b style="font-size:17px;color:${_cvScoreCol(ai.fit ?? null)}">${ai.fit ?? '—'}%</b>
        <div style="margin-top:5px;display:flex;gap:5px;flex-wrap:wrap">${ai.category ? `<span class="pill" style="font-size:9.5px">${esc(ai.category)}</span>` : ''}${ai.seniority ? `<span class="pill" style="font-size:9.5px">${esc(ai.seniority)}</span>` : ''}${typeof ai.yearsExp !== 'undefined' ? `<span class="pill" style="font-size:9.5px">${esc(String(ai.yearsExp))} έτη</span>` : ''}${ai.decision && _cvDecision[ai.decision] ? `<span class="pill" style="background:${_cvDecision[ai.decision][1]}1a;color:${_cvDecision[ai.decision][1]};font-size:9.5px">${_cvDecision[ai.decision][0]}</span>` : ''}</div></div></div>
    ${ai.aiGenerated ? (() => { const v = ai.aiGenerated.verdict; const col = v === 'ai' ? '#e2515f' : v === 'mixed' ? '#e0a020' : '#16a26a'; const lbl = v === 'ai' ? 'Πιθανό AI-generated' : v === 'mixed' ? 'Μερικώς AI' : 'Γραμμένο από άνθρωπο'; return `<div style="margin-bottom:9px;padding:8px 11px;border-radius:9px;background:${col}12;border-left:3px solid ${col}"><b style="font-size:12px;color:${col}">🤖 ${lbl}${ai.aiGenerated.confidence ? ' · ' + ai.aiGenerated.confidence + '%' : ''}</b>${ai.aiGenerated.reason ? `<div class="mut" style="font-size:11.5px;margin-top:2px">${esc(ai.aiGenerated.reason)}</div>` : ''}</div>`; })() : ''}
    <p style="font-size:13px;line-height:1.55">${esc(ai.summary || '')}</p>
    ${ai.strengths && ai.strengths.length ? `<div style="margin-top:8px"><b style="font-size:12px;color:var(--ok)">✔ Δυνατά σημεία</b><ul style="margin:4px 0 0;font-size:12.5px;padding-left:20px">${ai.strengths.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>` : ''}
    ${ai.concerns && ai.concerns.length ? `<div style="margin-top:7px"><b style="font-size:12px;color:var(--warn)">⚠ Σημεία προσοχής</b><ul style="margin:4px 0 0;font-size:12.5px;padding-left:20px">${ai.concerns.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>` : ''}
    ${ai.skills && ai.skills.length ? `<div style="margin-top:8px;display:flex;gap:4px;flex-wrap:wrap">${ai.skills.map(s => `<span class="pill" style="font-size:9px">${esc(s)}</span>`).join('')}</div>` : ''}
    ${ai.interviewQuestions && ai.interviewQuestions.length ? `<div style="margin-top:9px"><b style="font-size:12px">💬 Ερωτήσεις συνέντευξης</b><ol style="margin:4px 0 0;font-size:12.5px;padding-left:20px">${ai.interviewQuestions.map(s => `<li style="margin-bottom:3px">${esc(s)}</li>`).join('')}</ol></div>` : ''}`;
  const models = window._cvModels || {}; const defModel = d.aiModel || window._cvDefaultModel || Object.keys(models)[0] || '';
  const cvAvaBig = d.photo
    ? `<img src="api.php?a=cv_photo&id=${id}" style="width:42px;height:42px;border-radius:50%;object-fit:cover;flex:none;border:1px solid var(--line)">`
    : `<span class="ava" style="width:42px;height:42px;font-size:15px;flex:none">${esc((d.name || '?').trim().split(/\s+/).map(w => w[0] || '').slice(0, 2).join('').toUpperCase())}</span>`;
  dr.innerHTML = `
  <div class="drawer-h" style="display:flex;align-items:center;gap:11px">${cvAvaBig}<h2 style="font-size:17px;flex:1">${esc(d.name)}</h2><button class="drawer-x" id="dX">✕</button></div>
  <div class="drawer-b">
    <div class="mut" style="font-size:12.5px;margin-bottom:12px">${esc(d.jobTitle || '—')} · υποβλήθηκε ${d.appliedAt ? _cvDate(d.appliedAt) : '—'}${d.source === 'form' ? ' · φόρμα CloudOn' : d.source === 'manual' ? ' · χειροκίνητα' : ''}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
      ${d.email ? `<a class="btn btn-o btn-sm" href="mailto:${esc(d.email)}">${I.mail} ${esc(d.email)}</a>` : ''}
      ${d.phone ? `<a class="btn btn-o btn-sm" href="tel:${esc(d.phone)}">${I.phone} ${esc(d.phone)}</a>` : ''}
    </div>
    ${(d.others && d.others.length) ? `<div style="margin-bottom:14px;padding:9px 12px;border-radius:10px;background:#8291a912;border-left:3px solid #8291a9">
      <b style="font-size:12px">⧉ Άλλες αιτήσεις του ίδιου ατόμου (${d.others.length}) — ίδιο email</b>
      ${d.others.map(o => `<div style="display:flex;gap:8px;align-items:center;font-size:12px;padding:4px 0;cursor:pointer" data-otherid="${o.id}"><span class="mut">→</span><b>${esc(o.name || '—')}</b><span class="mut">· ${esc(o.jobTitle || '—')}${o.appliedAt ? ' · ' + _cvDate(o.appliedAt) : ''}${o.aiScore !== null ? ' · score ' + o.aiScore : ''}</span><span class="pill" style="font-size:8.5px;margin-left:auto">${esc((window._cvStatuses || {})[o.status] || o.status)}</span></div>`).join('')}
      ${(() => { const names = [d.name].concat(d.others.map(o => o.name)); const uniq = [...new Set(names.map(n => (n || '').toLowerCase().replace(/\s+/g, ' ').trim()))]; return uniq.length > 1 ? `<div class="mut" style="font-size:10.5px;margin-top:5px">ℹ️ Διαφορετική γραφή ονόματος (ελληνικά/λατινικά, υποκοριστικό κ.λπ.) — πιθανώς το ίδιο άτομο. Επιβεβαίωσε.</div>` : ''; })()}
    </div>` : ''}
    <div class="card"><div class="card-h">${I.mail} Επικοινωνία & προγραμματισμός</div><div class="card-b" id="cvCommsBox"></div></div>
    <div class="card"><div class="card-h" style="flex-wrap:wrap;gap:6px">${I.brain || I.bulb} AI co-pilot
      <select class="inp" id="cvModel" style="width:auto;font-size:11.5px;padding:4px 8px;margin-left:auto">${Object.entries(models).map(([k, l]) => `<option value="${k}" ${k === defModel ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
      <button class="btn btn-p btn-sm" id="cvAiBtn">✨ ${d.ai ? 'Επαναξιολόγηση' : 'Αξιολόγηση'}</button></div>
      <div class="card-b" id="cvAiBox">${renderAi(d.ai)}</div></div>
    <div class="card"><div class="card-h">${I.doc} Βιογραφικό</div><div class="card-b">
      ${d.hasCv ? `<div style="display:flex;gap:8px;margin-bottom:10px"><a class="btn btn-o btn-sm" href="api.php?a=cv_file&id=${id}" target="_blank">${I.search} Άνοιγμα</a><a class="btn btn-o btn-sm" href="api.php?a=cv_file&id=${id}&dl=1">${I.download} Λήψη</a></div>
        ${(d.cvMime === 'application/pdf') ? `<iframe src="api.php?a=cv_file&id=${id}" style="width:100%;height:520px;border:1px solid var(--line);border-radius:10px"></iframe>` : `<div class="mut" style="font-size:12px">${esc(d.cvName || 'αρχείο')} — προεπισκόπηση μη διαθέσιμη, κατέβασέ το.</div>`}` : '<div class="mut" style="font-size:12px">Χωρίς συνημμένο CV.</div>'}
      ${d.letter ? `<div style="margin-top:12px"><b style="font-size:12px">Συνοδευτική επιστολή</b><div class="mut" style="font-size:12.5px;white-space:pre-wrap;margin-top:4px">${esc(d.letter)}</div></div>` : ''}
    </div></div>
    <div class="card"><div class="card-h">${I.download} Συνημμένα <span class="mut" style="font-weight:400;font-size:11px;margin-left:8px">αρχεία & βίντεο (π.χ. καταγραφή συνέντευξης, portfolio)</span></div><div class="card-b" id="cvFilesBox"></div></div>
    <div class="card"><div class="card-h">${I.chat || I.users} Συνέντευξη <span class="mut" style="font-weight:400;font-size:11px;margin-left:8px">χαρακτήρας + επαλήθευση γνώσεων</span></div><div class="card-b" id="cvIvBox"></div></div>
    <div class="card"><div class="card-h">${I.checkSquare} Αξιολόγηση & κατάσταση</div><div class="card-b">
      <label class="lbl">Στάδιο</label>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px" id="cvStatusBtns">
        ${Object.entries(statuses).map(([k, l]) => `<button class="btn btn-sm ${d.status === k ? 'btn-p' : 'btn-o'}" data-cvst="${k}">${l}</button>`).join('')}</div>
      <label class="lbl">Βαθμολογία (δική σου)</label>
      <div style="font-size:22px;color:#e0a020;cursor:pointer;margin-bottom:12px" id="cvStars">${[1, 2, 3, 4, 5].map(n => `<span data-star="${n}">${n <= d.rating ? '★' : '☆'}</span>`).join('')}</div>
      <label class="lbl">Υπεύθυνος</label>
      <select class="inp" id="cvAssignee" style="margin-bottom:12px"><option value="">— κανείς —</option>
        ${S.boot.admins.map(a => `<option value="${a.id}" ${d.assignee == a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
      <label class="lbl">Σημειώσεις</label>
      <textarea class="inp" id="cvNotes" rows="3" placeholder="σχόλια για τον υποψήφιο…">${esc((d.notes || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))}</textarea>
      <div style="text-align:right;margin-top:8px"><button class="btn btn-o btn-sm" id="cvNotesSave">${I.save} Αποθήκευση σημειώσεων</button></div>
    </div></div>
  </div>`;
  $('#dX', dr).onclick = () => cnpAskClose(dr);
  cnpAttachments($('#cvFilesBox', dr), {module: 'cv', refType: 'cv', refId: id});
  $$('[data-otherid]', dr).forEach(b => b.onclick = () => openCv(+b.dataset.otherid));
  $('#cvAiBtn', dr).onclick = async () => {
    const btn = $('#cvAiBtn', dr); btn.disabled = true; btn.textContent = '✨ Ανάλυση…';
    const r = await api('cv_ai', {id, model: $('#cvModel', dr).value}).catch(e => ({err: e.message}));
    btn.disabled = false;
    if (r.err) { toast(r.err, true); btn.textContent = '✨ Αξιολόγηση'; return; }
    d.ai = r.ai; d.aiScore = r.score; d.aiModel = r.model;
    $('#cvAiBox', dr).innerHTML = renderAi(r.ai); btn.textContent = '✨ Επαναξιολόγηση'; toast('Έτοιμη η αξιολόγηση ✓');
  };
  $$('[data-cvst]', dr).forEach(b => b.onclick = async () => {
    await api('cv_update', {id, status: b.dataset.cvst});
    $$('[data-cvst]', dr).forEach(x => { x.classList.toggle('btn-p', x === b); x.classList.toggle('btn-o', x !== b); });
    toast('Ενημερώθηκε');
  });
  $$('[data-star]', dr).forEach(s => s.onclick = async () => {
    const n = +s.dataset.star; await api('cv_update', {id, rating: n});
    $$('[data-star]', dr).forEach(x => x.textContent = +x.dataset.star <= n ? '★' : '☆'); toast('Βαθμολογήθηκε');
  });
  $('#cvAssignee', dr).onchange = async () => { await api('cv_update', {id, assignee: +$('#cvAssignee', dr).value || 0}); toast('Ανατέθηκε'); };
  $('#cvNotesSave', dr).onclick = async () => { await api('cv_update', {id, notes: $('#cvNotes', dr).value.replace(/\n/g, '<br>')}); toast('Αποθηκεύτηκε ✓'); };

  // ── Συνέντευξη ──
  const catIco = {Γνώσεις: '🧠', Χαρακτήρας: '🎭', Εμπειρία: '💼', Κίνητρα: '🎯'};
  function renderIvEval(ev) {
    if (!ev) { return ''; }
    const kv = ({verified: ['Επαληθεύτηκαν', '#16a26a'], partial: ['Μερικώς', '#e0a020'], not: ['Δεν επαληθεύτηκαν', '#e2515f'], unclear: ['Ασαφές', '#8291a9']})[ev.knowledgeVerified] || ['—', '#8291a9'];
    const rec = ({proceed: ['Προχώρα', '#16a26a'], hold: ['Αναμονή', '#e0a020'], reject: ['Απόρριψη', '#e2515f']})[ev.recommendation] || ['—', '#8291a9'];
    return `<div style="border-top:1px solid var(--line);padding-top:11px;margin-top:4px">
      <div style="display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-bottom:8px">
        <span style="font-weight:800;font-size:16px;color:${_cvScoreCol(ev.score ?? null)}">${ev.score ?? '—'}/100</span>
        <span class="pill" style="background:${kv[1]}1a;color:${kv[1]};font-size:9.5px">Γνώσεις: ${kv[0]}</span>
        <span class="pill" style="background:${rec[1]}1a;color:${rec[1]};font-size:9.5px">${rec[0]}</span></div>
      ${ev.character ? `<div style="font-size:12.5px;margin-bottom:6px"><b>Χαρακτήρας:</b> ${esc(ev.character)}</div>` : ''}
      ${ev.knowledgeNote ? `<div class="mut" style="font-size:12px;margin-bottom:6px">${esc(ev.knowledgeNote)}</div>` : ''}
      ${ev.strengths && ev.strengths.length ? `<div style="font-size:12px"><b style="color:var(--ok)">Δυνατά:</b> ${ev.strengths.map(esc).join(' · ')}</div>` : ''}
      ${ev.redFlags && ev.redFlags.length ? `<div style="font-size:12px;margin-top:3px"><b style="color:var(--bad)">Red flags:</b> ${ev.redFlags.map(esc).join(' · ')}</div>` : ''}
      ${ev.summary ? `<p style="font-size:12.5px;margin-top:6px">${esc(ev.summary)}</p>` : ''}</div>`;
  }
  async function ivGenerate() {
    const box = $('#cvIvBox', dr); const btn = $('#ivKit', box); if (btn) { btn.disabled = true; btn.textContent = '✨ Δημιουργία…'; }
    const r = await api('cv_interview_kit', {id, regen: (d.interview && d.interview.questions) ? 1 : 0}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); if (btn) { btn.disabled = false; btn.textContent = '✨ Δημιουργία ερωτήσεων'; } return; }
    d.interview = r.kit; renderInterview(); toast('Ερωτήσεις έτοιμες ✓');
  }
  function renderInterview() {
    const box = $('#cvIvBox', dr); if (!box) { return; }
    const iv = d.interview; const ev = d.interviewEval; const models = window._cvModels || {};
    const kitBtn = `<button class="btn btn-o btn-sm" id="ivKit">${iv && iv.questions ? '↻ Νέες ερωτήσεις' : '✨ Δημιουργία ερωτήσεων'}</button>`;
    if (!iv || !iv.questions || !iv.questions.length) {
      box.innerHTML = `<p class="mut" style="font-size:12.5px;margin:0 0 10px">Ο AI δημιουργεί στοχευμένες ερωτήσεις (χαρακτήρα + επαλήθευσης γνώσεων) βάσει του CV. Κατέγραψε τις απαντήσεις και αξιολόγησέ τες.</p>${kitBtn}`;
      $('#ivKit', box).onclick = ivGenerate; return;
    }
    const cats = {}; iv.questions.forEach(q => { const cat = q.category || 'Άλλο'; (cats[cat] = cats[cat] || []).push(q); });
    const ans = iv.answers || {};
    const ratings = {}; iv.questions.forEach(q => { ratings[q.id] = (ans[q.id] && ans[q.id].rating) || 0; });
    box.innerHTML = `<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px">${kitBtn}<span class="mut" style="font-size:11px">${iv.questions.length} ερωτήσεις</span></div>
      ${Object.entries(cats).map(([cat, qs]) => `<div style="margin-bottom:10px"><b style="font-size:13px;color:var(--ink)">${catIco[cat] || ''} ${esc(cat)}</b>
        ${qs.map(q => `<div style="margin:8px 0 11px">
          <div style="font-size:12.5px;font-weight:600">${esc(q.q)}</div>
          ${q.purpose ? `<div class="mut" style="font-size:10.5px;margin-bottom:4px">↳ ${esc(q.purpose)}</div>` : ''}
          <textarea class="inp iv-ans" data-q="${q.id}" rows="2" style="font-size:12.5px" placeholder="Τι απάντησε ο υποψήφιος…">${esc((ans[q.id] && ans[q.id].text) || '')}</textarea>
          <div style="margin-top:3px;color:#e0a020;cursor:pointer;font-size:15px" data-ivstars="${q.id}">${[1, 2, 3, 4, 5].map(n => `<span data-s="${n}">${(n <= ratings[q.id]) ? '★' : '☆'}</span>`).join('')}</div>
        </div>`).join('')}</div>`).join('')}
      <label class="lbl">Γενικές σημειώσεις συνέντευξης</label>
      <textarea class="inp" id="ivNotes" rows="2" style="font-size:12.5px">${esc(iv.notes || '')}</textarea>
      <div style="display:flex;gap:8px;margin-top:11px;flex-wrap:wrap;align-items:center">
        <button class="btn btn-o btn-sm" id="ivSave">${I.save} Αποθήκευση</button>
        <select class="inp" id="ivModel" style="width:auto;font-size:11.5px;padding:4px 8px;margin-left:auto">${Object.entries(models).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select>
        <button class="btn btn-p btn-sm" id="ivEval">✨ Αξιολόγηση συνέντευξης</button></div>
      <div id="ivEvalBox" style="margin-top:12px">${renderIvEval(ev)}</div>`;
    $$('[data-ivstars]', box).forEach(row => { const qid = row.dataset.ivstars; row.querySelectorAll('[data-s]').forEach(s => s.onclick = () => { ratings[qid] = +s.dataset.s; row.querySelectorAll('[data-s]').forEach(x => x.textContent = +x.dataset.s <= ratings[qid] ? '★' : '☆'); }); });
    const collect = () => { const a = {}; $$('.iv-ans', box).forEach(t => { const qid = t.dataset.q; a[qid] = {text: t.value, rating: ratings[qid] || 0}; }); return a; };
    $('#ivKit', box).onclick = ivGenerate;
    $('#ivSave', box).onclick = async () => { const answers = collect(); const notes = $('#ivNotes', box).value; await api('cv_interview_save', {id, answers, notes}); d.interview.answers = answers; d.interview.notes = notes; toast('Αποθηκεύτηκε ✓'); };
    $('#ivEval', box).onclick = async () => {
      const answers = collect(); const notes = $('#ivNotes', box).value;
      await api('cv_interview_save', {id, answers, notes}); d.interview.answers = answers; d.interview.notes = notes;
      const btn = $('#ivEval', box); btn.disabled = true; btn.textContent = '✨ Ανάλυση…';
      const r = await api('cv_interview_eval', {id, model: $('#ivModel', box).value}).catch(e => ({err: e.message}));
      btn.disabled = false; btn.textContent = '✨ Αξιολόγηση συνέντευξης';
      if (r.err) { toast(r.err, true); return; }
      d.interviewEval = r.eval; $('#ivEvalBox', box).innerHTML = renderIvEval(r.eval); toast('Έτοιμη η αξιολόγηση ✓');
    };
  }
  renderInterview();

  // ── Επικοινωνία & προγραμματισμός ──
  function renderComms() {
    const box = $('#cvCommsBox', dr); if (!box) { return; }
    const company = 'CloudOn';
    const first = ((d.name || '').trim().split(/\s+/)[0]) || d.name || '';
    const templates = {
      invite: {s: 'Πρόσκληση για συνέντευξη — ' + d.jobTitle, b: 'Αγαπητέ/ή ' + first + ',\n\nΣας ευχαριστούμε για το ενδιαφέρον σας για τη θέση «' + d.jobTitle + '». Θα θέλαμε να σας καλέσουμε σε συνέντευξη.\n\nΗμερομηνία & ώρα: [συμπλήρωσε]\nΤρόπος: [δια ζώσης / τηλεδιάσκεψη]\n\nΠαρακαλούμε επιβεβαιώστε τη διαθεσιμότητά σας.\n\nΜε εκτίμηση,\nΟμάδα ' + company},
      reject: {s: 'Ενημέρωση για την αίτησή σας — ' + d.jobTitle, b: 'Αγαπητέ/ή ' + first + ',\n\nΣας ευχαριστούμε θερμά για το ενδιαφέρον σας και τον χρόνο που αφιερώσατε. Μετά από προσεκτική αξιολόγηση, αποφασίσαμε να προχωρήσουμε με άλλους υποψηφίους για τη θέση «' + d.jobTitle + '».\n\nΘα διατηρήσουμε το βιογραφικό σας για μελλοντικές ευκαιρίες που ταιριάζουν στο προφίλ σας.\n\nΣας ευχόμαστε κάθε επιτυχία.\n\nΜε εκτίμηση,\nΟμάδα ' + company},
      info: {s: 'Αίτημα για επιπλέον στοιχεία — ' + d.jobTitle, b: 'Αγαπητέ/ή ' + first + ',\n\nΣχετικά με την αίτησή σας για τη θέση «' + d.jobTitle + '», θα θέλαμε κάποιες επιπλέον πληροφορίες:\n\n- [ερώτηση 1]\n- [ερώτηση 2]\n\nΣας ευχαριστούμε.\n\nΜε εκτίμηση,\nΟμάδα ' + company},
    };
    box.innerHTML = `
      <label class="lbl">📅 Προγραμματισμός συνέντευξης</label>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <input class="inp" type="datetime-local" id="cvWhen" value="${d.interviewAt ? d.interviewAt.replace(' ', 'T').slice(0, 16) : ''}" style="width:auto">
        <button class="btn btn-p btn-sm" id="cvSched">Όρισε & ειδοποίησε</button>
        ${d.interviewAt ? `<span class="pill pill-info">Ορισμένη: ${_cvDate(d.interviewAt)} ${esc(d.interviewAt.slice(11, 16))}</span>` : ''}
      </div>
      <div style="border-top:1px solid var(--line);margin:14px 0 10px"></div>
      <label class="lbl">✉️ Email προς υποψήφιο ${d.email ? '' : '<span style="color:var(--bad)">— χωρίς email</span>'}</label>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
        <button class="btn btn-o btn-sm" data-tpl="invite">Πρόσκληση συνέντευξης</button>
        <button class="btn btn-o btn-sm" data-tpl="reject">Ευγενική απόρριψη</button>
        <button class="btn btn-o btn-sm" data-tpl="info">Αίτημα στοιχείων</button>
      </div>
      <input class="inp" id="cvEmSubj" placeholder="Θέμα email" style="margin-bottom:7px">
      <textarea class="inp" id="cvEmBody" rows="7" placeholder="Κείμενο email…" style="font-size:12.5px"></textarea>
      <div style="text-align:right;margin-top:8px"><button class="btn btn-p btn-sm" id="cvEmSend" ${d.email ? '' : 'disabled'}>${I.mail} Αποστολή email</button></div>
      ${(d.comms && d.comms.length) ? `<div style="border-top:1px solid var(--line);margin-top:12px;padding-top:10px"><b style="font-size:12px">Ιστορικό επικοινωνίας</b>
        ${d.comms.map(cm => `<div style="font-size:11.5px;padding:5px 0;border-bottom:1px dashed var(--line)"><b>${cm.kind === 'email' ? '✉️' : cm.kind === 'interview' ? '📅' : '📝'} ${esc(cm.subject)}</b> <span class="mut">· ${esc(cm.by || '')} · ${cm.at ? _cvDate(cm.at) : ''}</span></div>`).join('')}</div>` : ''}`;
    $('#cvSched', box).onclick = async () => {
      const w = $('#cvWhen', box).value; if (!w) { toast('Διάλεξε ημ/ώρα', true); return; }
      await api('cv_schedule', {id, when: w}); toast('Ορίστηκε ✓ — ειδοποιήθηκαν οι υπεύθυνοι'); openCv(id);
    };
    box.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => { const t = templates[b.dataset.tpl]; $('#cvEmSubj', box).value = t.s; $('#cvEmBody', box).value = t.b; });
    $('#cvEmSend', box).onclick = async () => {
      const subject = $('#cvEmSubj', box).value.trim(), body = $('#cvEmBody', box).value.trim();
      if (!subject || !body) { toast('Θέμα & κείμενο', true); return; }
      const btn = $('#cvEmSend', box); btn.disabled = true;
      const r = await api('cv_email', {id, subject, body}).catch(e => ({err: e.message}));
      btn.disabled = false;
      if (r.err) { toast(r.err, true); return; }
      toast(r.sent ? 'Το email στάλθηκε ✓' : 'Καταγράφηκε (η αποστολή απέτυχε)', !r.sent); openCv(id);
    };
  }
  renderComms();
}

/* ═════════ 🆘 Ζήτα βοήθεια από συνάδελφο ═════════
   Μια επείγουσα προσωπική έκκληση — «κάλεσέ με, θέλω τη βοήθειά σου σε αυτό».
   Δεν είναι task ούτε ticket· ανοίγει δυνατή ειδοποίηση στην οθόνη του συναδέλφου. */
const HELP_TPL = 'Κάλεσέ με, θέλω να το συζητήσουμε — χρειάζομαι τη βοήθειά σου σε αυτό το κομμάτι.';

function quickHelp(pre) {
  pre = pre || {};
  closeDrawer();
  const mates = (S.boot.admins || []).filter(a => a.id !== S.boot.me.id);
  const ovl = document.createElement('div');
  ovl.className = 'ovl show';
  ovl.innerHTML = `<div class="pal-box qh-box" onclick="event.stopPropagation()">
    <div class="qh-h"><b>${I.sos} Ζήτα βοήθεια</b>
      <span class="mut" style="font-size:11.5px">θα «χτυπήσει» δυνατά στην οθόνη του συναδέλφου</span></div>
    <div class="qh-b">
      ${pre.taskTitle ? `<div class="qh-ctx">${I.checkSquare} Σχετικά με: <b>${esc(pre.taskTitle)}</b></div>` : ''}
      <label class="lbl">Ποιον χρειάζεσαι</label>
      <select class="inp" id="qhTo"><option value="">— διάλεξε συνάδελφο —</option>
        ${mates.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>
      <label class="lbl" style="margin-top:12px">Το μήνυμα</label>
      <textarea class="inp" id="qhMsg" rows="4">${esc(HELP_TPL)}</textarea>
      <div class="mut" style="font-size:11.5px;margin-top:6px">Γράψε συγκεκριμένα τι θέλεις να συζητήσετε.</div>
    </div>
    <div class="qh-f">
      <button class="btn btn-o" id="qhX">Άκυρο</button>
      <button class="btn btn-p" id="qhOk">${I.sos} Στείλε την έκκληση</button>
    </div></div>`;
  document.body.appendChild(ovl);
  const q = s => ovl.querySelector(s);
  const close = () => { ovl.remove(); document.removeEventListener('keydown', onEsc, true); };
  const onEsc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onEsc, true);
  ovl.onclick = () => close();
  q('#qhX').onclick = close;
  if (pre.to) { q('#qhTo').value = String(pre.to); }
  setTimeout(() => (pre.to ? q('#qhMsg') : q('#qhTo')).focus(), 60);
  q('#qhOk').onclick = async () => {
    const to = +q('#qhTo').value;
    const message = q('#qhMsg').value.trim();
    if (!to) { toast('Διάλεξε συνάδελφο', true); q('#qhTo').focus(); return; }
    if (!message) { toast('Γράψε τι χρειάζεσαι', true); q('#qhMsg').focus(); return; }
    q('#qhOk').disabled = true;
    const r = await api('help_ask', {to, message, task: pre.task || 0}).catch(e => ({err: e && e.message}));
    if (!r || r.err) { q('#qhOk').disabled = false; toast((r && r.err) || 'Δεν στάλθηκε', true); return; }
    toast('Η έκκληση στάλθηκε — θα το δει αμέσως');
    close();
  };
}

/* Το δυνατό «μπαμ» στον παραλήπτη: μόλις το version φέρει ανοιχτή έκκληση.
   Εμφανίζεται μία φορά (κρατάμε τα id που δείξαμε + το σημειώνουμε στον server). */
const HELP_SHOWN = new Set();
let helpTitleTimer = null;
const HELP_TITLE0 = document.title;

function helpBeep() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { return; }
    const ac = new AC();
    [0, 0.28].forEach(t => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0.0001, ac.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.15, ac.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + 0.22);
      o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.24);
    });
    setTimeout(() => ac.close().catch(() => {}), 800);
  } catch (e) {}
}

const VOICE_URL = 'https://my.cloudon.gr/projectmanagement/meet.php?room=mteamvoice';

function showHelpAlert(a, force) {
  /* force = ξανάνοιγμα από το καμπανάκι: το ίδιο popup, με τα ίδια κουμπιά. */
  if (!a || (!force && HELP_SHOWN.has(a.id))) { return; }
  HELP_SHOWN.add(a.id);
  if (force) { document.querySelectorAll('.help-ovl').forEach(x => x.remove()); }
  api('help_seen', {id: a.id}).catch(() => {});     // μη ξαναχτυπήσει από επόμενο poll
  const voice = a.kind === 'voice';
  const checkin = a.kind === 'checkin';
  const ovl = document.createElement('div');
  ovl.className = 'ovl show help-ovl';
  if (a.kind === 'mention') {
    /* @Όνομα μέσα σε ενέργεια εργασίας που ΔΕΝ είναι δική του: ερώτηση που περιμένει
       απάντηση. Απαντά εδώ (γράφεται ως ενέργεια στην εργασία → η εκκρεμότητα κλείνει
       μόνη της και ο ερωτών ειδοποιείται) ή ανοίγει την εργασία. */
    ovl.innerHTML = `<div class="help-alert checkin" onclick="event.stopPropagation()">
      <div class="help-ring">💬</div>
      <div class="help-who"><b>${esc(a.from)}</b> σε ρωτά σε εργασία — περιμένει απάντηση</div>
      <div class="help-msg">${esc(a.message)}</div>
      ${a.taskTitle ? `<div class="help-ctx">${I.checkSquare} ${esc(a.taskTitle)}</div>` : ''}
      <input class="inp" id="mnReply" placeholder="Απάντησε εδώ — γράφεται ως ενέργεια στην εργασία" style="margin-top:10px">
      <div class="help-f">
        ${a.taskId ? `<button class="btn btn-o" id="haOpen">${I.checkSquare} Άνοιξε την εργασία</button>` : ''}
        <button class="btn btn-o" id="haDone" title="Το είδα, δεν χρειάζεται απάντηση — φεύγει από τις εκκρεμότητες">✓ Το είδα</button>
        <button class="btn btn-p" id="mnSend">Απάντησε</button>
      </div></div>`;
    document.body.appendChild(ovl);
    helpBeep();
    const close = () => ovl.remove();
    const inp = ovl.querySelector('#mnReply');
    const send = async () => {
      const txt = inp.value.trim(); if (!txt) { inp.focus(); return; }
      const r = await api('check_add', {task: a.taskId, title: 'Απάντηση σε ' + a.from + ': ' + txt}).catch(e => ({err: e && e.message}));
      if (r && r.err) { toast(r.err, true); return; }
      toast('✅ Απάντησες στον ' + a.from); close();
    };
    ovl.querySelector('#mnSend').onclick = send;
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); send(); } };
    ovl.querySelector('#haDone').onclick = async () => { await api('help_done', {id: a.id}).catch(() => {}); toast('Τακτοποιήθηκε'); close(); };
    const op = ovl.querySelector('#haOpen'); if (op) { op.onclick = () => { close(); openTask(a.taskId); }; }
    setTimeout(() => inp.focus(), 50);
    return;
  }
  if (checkin) {
    /* «Τι γίνεται;» από τον επικεφαλή: δύο κουμπιά και προαιρετική γραμμή — η απάντηση
       γυρίζει σε αυτόν που ρώτησε. «Χρειάζομαι βοήθεια» γίνεται κανονικό 🆘 προς αυτόν. */
    ovl.innerHTML = `<div class="help-alert checkin" onclick="event.stopPropagation()">
      <div class="help-ring">💬</div>
      <div class="help-who"><b>${esc(a.from)}</b> ρωτά τι γίνεται</div>
      <div class="help-msg">${esc(a.message)}</div>
      ${a.taskTitle ? `<div class="help-ctx">${I.checkSquare} ${esc(a.taskTitle)}</div>` : ''}
      <input class="inp" id="ckNote" placeholder="Δυο λόγια (προαιρετικά) — π.χ. «τελειώνω σε 1 ώρα» ή «κόλλησα στο X»" style="margin-top:10px">
      <div class="help-f">
        ${a.taskId ? `<button class="btn btn-o" id="haOpen">${I.checkSquare} Άνοιξέ την</button>` : ''}
        <button class="btn btn-danger" id="ckHelp">🆘 Χρειάζομαι βοήθεια</button>
        <button class="btn btn-p" id="ckOk">✅ Όλα καλά</button>
      </div></div>`;
    document.body.appendChild(ovl);
    helpBeep();
    const close = () => ovl.remove();
    const reply = async ans => {
      const r = await api('checkin_reply', {id: a.id, answer: ans, note: ovl.querySelector('#ckNote').value.trim()}).catch(e => ({err: e && e.message}));
      if (r && r.err) { toast(r.err, true); return; }
      toast(ans === 'help' ? '🆘 Ζητήθηκε βοήθεια από τον ' + a.from : '✅ Απάντησες «όλα καλά»'); close();
    };
    ovl.querySelector('#ckOk').onclick = () => reply('ok');
    ovl.querySelector('#ckHelp').onclick = () => reply('help');
    const op = ovl.querySelector('#haOpen'); if (op) { op.onclick = () => { openTask(a.taskId); }; }
    return;
  }
  ovl.innerHTML = `<div class="help-alert${voice ? ' voice' : ''}" onclick="event.stopPropagation()">
    <div class="help-ring">${voice ? '🔊' : '🆘'}</div>
    <div class="help-who"><b>${esc(a.from)}</b> ${voice ? 'σε καλεί στη φωνή' : (a.kind === 'offer' ? 'ζητά να φτιάξεις ΠΡΟΣΦΟΡΑ' : 'χρειάζεται τη βοήθειά σου')}</div>
    <div class="help-msg">${esc(a.message)}</div>
    ${a.taskTitle ? `<div class="help-ctx">${I.checkSquare} ${esc(a.taskTitle)}</div>` : ''}
    <div class="help-f">
      ${voice
        ? `<button class="btn btn-o" id="haOk">Όχι τώρα</button><button class="btn btn-p" id="haVoice">🎙 Μπες στη φωνή</button>`
        : (a.kind === 'offer' && a.taskId ? `<button class="btn btn-o" id="haOpen">${I.checkSquare} Άνοιξε την εργασία</button><button class="btn btn-p" id="haOffer">${I.doc} Νέα προσφορά</button>` : '')
          + (a.kind !== 'offer' ? (a.taskId ? `<button class="btn btn-o" id="haOpen">${I.checkSquare} Άνοιξε το θέμα</button>` : `<button class="btn btn-o" id="haChat">${I.chat} Άνοιξε chat</button>`) : '')
          + `<button class="btn btn-p" id="haOk">Το είδα — καλώ τώρα</button>
             <button class="btn btn-o" id="haDone" title="Τακτοποιήθηκε — φεύγει από τις εκκρεμότητες">✓ Τακτοποιήθηκε</button>`}
    </div></div>`;
  document.body.appendChild(ovl);
  helpBeep();
  // αναβοσβήνει ο τίτλος της καρτέλας μέχρι να το κλείσει (ορατό ακόμη κι σε άλλη καρτέλα)
  if (!helpTitleTimer) {
    let on = false;
    helpTitleTimer = setInterval(() => { on = !on; document.title = on ? '🆘 Βοήθεια!' : HELP_TITLE0; }, 900);
  }
  const close = () => {
    ovl.remove();
    if (!document.querySelector('.help-ovl') && helpTitleTimer) {
      clearInterval(helpTitleTimer); helpTitleTimer = null; document.title = HELP_TITLE0;
    }
  };
  ovl.onclick = close;
  const ok = ovl.querySelector('#haOk'); if (ok) { ok.onclick = close; }
  const dn = ovl.querySelector('#haDone'); if (dn) { dn.onclick = async () => { await api('help_done', {id: a.id}).catch(() => {}); toast('Τακτοποιήθηκε'); close(); }; }
  const op = ovl.querySelector('#haOpen'); if (op) { op.onclick = () => { close(); openTask(a.taskId); }; }
  const ch = ovl.querySelector('#haChat'); if (ch) { ch.onclick = () => { close(); go('chat'); }; }
  const ho = ovl.querySelector('#haOffer'); if (ho) { ho.onclick = () => { close();
    const items = [{icon: I.doc, label: 'Γενική προσφορά', on: () => window.CNP.newOfferFor({client: a.clientId || 0, name: '', task: a.taskId, kind: 'plain'})},
      {icon: I.doc, label: 'PharmacyOne', on: () => window.CNP.newOfferFor({client: a.clientId || 0, name: '', task: a.taskId, kind: 'pharmacyone'})},
      {icon: I.phone, label: 'Τηλεφωνικό κέντρο', on: () => window.CNP.newOfferFor({client: a.clientId || 0, name: '', task: a.taskId, kind: 'pbx'})}];
    window.CNP.miniMenu(ho, items); }; }
  const hv = ovl.querySelector('#haVoice'); if (hv) { hv.onclick = () => { close(); window.open(VOICE_URL, '_blank'); go('chat'); }; }
}

/* Ποιους να καλέσω στη φωνή — pop-up επιλογής (αντί για «όλους» τυφλά). */
async function voiceCallDialog() {
  closeDrawer();
  const meId = S.boot.me.id;
  const isBot = n => /support team|\bbot\b/i.test(n) || String(n).trim() === 'Cloud On';
  const mates = (S.boot.admins || []).filter(a => a.id !== meId && !isBot(a.name));
  const inRoom = new Set();
  const pr = await api('voice_presence').catch(() => null);
  if (pr && pr.in) { pr.in.forEach(p => p.adminId && inRoom.add(p.adminId)); }
  const ovl = document.createElement('div'); ovl.className = 'ovl show';
  ovl.innerHTML = `<div class="pal-box qh-box vcall-box" onclick="event.stopPropagation()">
    <div class="qh-h"><b>🔊 Κάλεσε στη φωνή</b>
      <span class="mut" style="font-size:11.5px">όσους διαλέξεις θα λάβουν δυνατό «έλα τώρα»</span></div>
    <div class="qh-b">
      <div class="vc-tools"><label class="vc-all"><input type="checkbox" id="vcAll"> Επίλεξε όλους</label>
        <span class="mut" id="vcCnt" style="font-size:12px"></span></div>
      <div class="vc-list">
        ${mates.length ? mates.map(a => `<label class="vc-item${inRoom.has(a.id) ? ' in' : ''}">
          <input type="checkbox" class="vc-chk" value="${a.id}" ${inRoom.has(a.id) ? 'disabled' : ''}>
          <span class="vc-ava">${esc(adminIni(a.id) || (a.name || '?').slice(0, 2))}</span>
          <span class="vc-nm">${esc(a.name)}</span>
          ${inRoom.has(a.id) ? '<span class="vc-badge">μέσα</span>' : ''}</label>`).join('')
          : '<div class="mut" style="padding:14px;text-align:center">Κανένας άλλος στην ομάδα.</div>'}
      </div>
      <label class="lbl" style="margin-top:12px">Μήνυμα <span class="mut" style="font-weight:400">— προαιρετικά</span></label>
      <input class="inp" id="vcMsg" value="Έλα στη φωνή της ομάδας — σε περιμένουμε.">
    </div>
    <div class="qh-f"><button class="btn btn-o" id="vcX">Άκυρο</button>
      <button class="btn btn-p" id="vcOk" disabled>Κάλεσε</button></div></div>`;
  document.body.appendChild(ovl);
  const q = sel => ovl.querySelector(sel);
  const close = () => { ovl.remove(); document.removeEventListener('keydown', onEsc, true); };
  const onEsc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onEsc, true);
  ovl.onclick = close; q('#vcX').onclick = close;
  const boxes = () => [...ovl.querySelectorAll('.vc-chk')].filter(c => !c.disabled);
  const picked = () => boxes().filter(c => c.checked).map(c => +c.value);
  const refresh = () => { const n = picked().length;
    q('#vcOk').disabled = !n; q('#vcOk').textContent = n ? `Κάλεσε (${n})` : 'Κάλεσε';
    q('#vcCnt').textContent = n ? `${n} επιλεγμένοι` : ''; };
  ovl.querySelectorAll('.vc-chk').forEach(c => c.onchange = refresh);
  q('#vcAll').onchange = e => { boxes().forEach(c => c.checked = e.target.checked); refresh(); };
  q('#vcOk').onclick = async () => {
    const to = picked(); if (!to.length) { return; }
    q('#vcOk').disabled = true;
    const r = await api('voice_call', {to, message: q('#vcMsg').value.trim()}).catch(() => null);
    toast(r && r.ok ? `Κάλεσα ${r.called} άτομα στη φωνή` : 'Δεν στάλθηκε', !(r && r.ok));
    close();
  };
  setTimeout(() => q('#vcAll') && q('#vcAll').focus(), 60);
}

window.CNP.quickHelp = quickHelp;
window.CNP.showHelpAlert = showHelpAlert;
window.CNP.voiceCallDialog = voiceCallDialog;

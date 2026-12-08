/* ═══════════ CloudOn Projects — views pack 2 (όλες οι ενότητες) ═══════════ */
'use strict';
const {S, api, esc, timeInput, rteHtml, rteVal, fmtMin, fmtEur, dShort, tShort, dFull, cnpSetDate, today, toast, setTop,
  adminName, adminIni, statusOf, stPill, stDot, typeOf, dnd, I, go, openTask, closeDrawer, crmTabs, openLead, cnpConfirm, cnpPrompt, cnpDialog, cnpDenied, cnpCan, cnpSearch, cnpSkel, fChip, fSel, fAdd, fWire, $, $$, cnpHolder} = window.CNP;
const R = window.R;
const prioDot = p => window.CNP.cnpPrioColor(p);
const skel = (n, h) => `<div class="grid g4">${`<div class="skel" style="height:${h || 90}px"></div>`.repeat(n)}</div>`;

/* ═════════ ΟΜΑΔΙΚΟ ΗΜΕΡΟΛΟΓΙΟ ═════════ */
const EV_KINDS = {meeting: ['🤝', 'Meeting', '#7b5cd6'], appointment: ['📅', 'Ραντεβού', '#0090dd'],
  leave: ['🌴', 'Άδεια', '#e2a33c'], other: ['📌', 'Άλλο', '#8595ac']};
/* Μια σύσκεψη έχει δύο ανεξάρτητες απαντήσεις: ΜΕ ΠΟΙΟΝ και ΠΩΣ. Μια συνάντηση
   με πελάτη μπορεί να γίνει στα γραφεία μας· μια εσωτερική σε βιντεοκλήση. */
const EV_SCOPE = {
  internal: ['👥', 'Με την ομάδα', 'Εσωτερική σύσκεψη'],
  client: ['👤', 'Με πελάτη', 'Συνάντηση ή κλήση με πελάτη'],
};
const EV_MODE = {
  onsite: ['📍', 'Δια ζώσης', 'Θα βρεθούμε από κοντά'],
  video: ['🎥', 'Βιντεοκλήση', 'Απομακρυσμένα, με σύνδεσμο'],
  phone: ['📞', 'Τηλεφωνικά', 'Απλή τηλεφωνική κλήση'],
};
const EV_PLACE = {
  office: ['🏢', 'Στα γραφεία μας'],
  client: ['🚗', 'Στον χώρο του πελάτη'],
  other: ['📌', 'Αλλού'],
};
/** «Πώς και πού» σε μία φράση — ίδιο κείμενο με τον server και το email. */
function evHow(ev) {
  /* Τα παλιά συμβάντα (πριν μπουν τα πεδία) δεν έχουν mode — το συμπεραίνουμε
     από την τοποθεσία, ώστε να μη φαίνονται «γυμνά» στο ιστορικό. */
  const m = ev.mode || (ev.location
    ? (/^https?:\/\//.test(ev.location) ? 'video'
      : /^[+\d][\d\s().-]{5,}$/.test(ev.location) ? 'phone' : 'onsite')
    : null);
  if (m === 'video') { return ['🎥', 'Βιντεοκλήση']; }
  if (m === 'phone') { return ['📞', 'Τηλεφωνικά']; }
  if (m === 'onsite') {
    return ['📍', ev.place === 'client' ? 'Δια ζώσης — στον χώρο του πελάτη'
      : ev.place === 'other' ? 'Δια ζώσης' : 'Δια ζώσης — στα γραφεία μας'];
  }
  return ['', ''];
}
/** Με ποιον — επίσης με εφεδρεία για τα παλιά (έχει πελάτη ⇒ με πελάτη). */
function evScope(ev) { return ev.scope || (ev.client ? 'client' : 'internal'); }
/* Ελληνική μορφή ημερομηνίας/ώρας συμβάντος — «Παρασκευή 24 Ιουλίου · 10:00 – 11:00». */
function evWhen(ev) {
  const D = s => new Date(String(s).replace(' ', 'T'));
  const dOpt = {weekday: 'long', day: 'numeric', month: 'long'};
  if (!ev.start) { return ''; }
  const a = D(ev.start), b = ev.end ? D(ev.end) : null;
  const sameDay = b && a.toDateString() === b.toDateString();
  const day = a.toLocaleDateString((window.CNP_LOCALE||'el-GR'), dOpt);
  const hm = x => x.toLocaleTimeString((window.CNP_LOCALE||'el-GR'), {hour: '2-digit', minute: '2-digit', hour12: false});
  if (ev.allDay) {
    return sameDay || !b ? `${day} · ολοήμερο`
      : `${a.toLocaleDateString((window.CNP_LOCALE||'el-GR'), dOpt)} → ${b.toLocaleDateString((window.CNP_LOCALE||'el-GR'), dOpt)} · ολοήμερο`;
  }
  if (sameDay || !b) { return `${day} · ${hm(a)}${b ? ' – ' + hm(b) : ''}`; }
  return `${day} ${hm(a)} → ${b.toLocaleDateString((window.CNP_LOCALE||'el-GR'), dOpt)} ${hm(b)}`;
}

function openEvent(ev, ymRefresh) {
  closeDrawer();
  const isNew = !ev || !ev.id;
  ev = Object.assign({kind: 'meeting', attendees: [S.boot.me.id], allDay: false}, ev || {});
  const ovl = document.createElement('div'); ovl.className = 'ovl';   // κλικ έξω ΔΕΝ κλείνει
  const dr = document.createElement('div'); dr.className = 'drawer';
  const d0 = ev.start ? ev.start.slice(0, 10) : today();
  const t0 = ev.start ? ev.start.slice(11, 16) : '10:00';
  const d1 = ev.end ? ev.end.slice(0, 10) : today();
  const t1 = ev.end ? ev.end.slice(11, 16) : '11:00';
  const xmails = [];
  let editing = isNew;              // υπάρχον συμβάν → ΠΡΟΒΟΛΗ πρώτα (η φόρμα ανοίγει με «Επεξεργασία»)
  let kind = ev.kind;
  let scope = ev.scope || (ev.client ? 'client' : 'internal');
  let mode = ev.mode || (ev.location && /^https?:\/\//.test(ev.location) ? 'video' : null);
  let place = ev.place || null;

  const isLink = !!(ev.location && /^https?:\/\//.test(ev.location));
  const isMeet = isLink && /\/meet\.php|\/project(management)?\/meet/.test(ev.location);
  const myRsvp = () => (ev.rsvp || {})['admin' + S.boot.me.id];

  /* ── συμμετέχοντες με κατάσταση RSVP ── */
  const whoHtml = () => `
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      ${(ev.attendees || []).map(a => {
        const s = (ev.rsvp || {})['admin' + a];
        return `<span class="pill ${s === 'accepted' ? 'pill-ok' : s === 'declined' ? 'pill-bad' : 'pill-mut'}"
          title="${s === 'accepted' ? 'Αποδέχθηκε' : s === 'declined' ? 'Δεν μπορεί' : 'Δεν απάντησε ακόμη'}">
          ${s === 'accepted' ? '✅' : s === 'declined' ? '❌' : '⏳'} ${esc(adminName(a))}</span>`;
      }).join('')}
      ${ev.client ? (() => {
        const s = (ev.rsvp || {})['client' + ev.client];
        return `<span class="pill ${s === 'accepted' ? 'pill-ok' : s === 'declined' ? 'pill-bad' : 'pill-mut'}">
          ${s === 'accepted' ? '✅' : s === 'declined' ? '❌' : '⏳'} ${I.building} ${esc(ev.clientName || 'Πελάτης')}</span>`;
      })() : ''}
    </div>`;

  /* ══ ΠΡΟΒΟΛΗ — ό,τι χρειάζεσαι στην κορυφή, χωρίς scroll ══ */
  const viewHtml = () => {
    const [ico, klabel, kcol] = EV_KINDS[ev.kind] || EV_KINDS.other;
    return `
    <div class="ev-hero" style="--evc:${kcol}">
      <span class="ev-kind" style="background:${kcol}1a;color:${kcol}">${ico} ${klabel}</span>
      ${(() => { const [hi, ht] = evHow(ev); const sc = EV_KINDS[ev.kind] && ev.kind !== 'leave' && ev.kind !== 'other'
          ? EV_SCOPE[evScope(ev)] : null;
        const pu = ((S.boot.meetPurposes || {})[evScope(ev)] || {})[ev.purpose];
        return (sc || ht || pu) ? `<div class="ev-tags">
          ${sc ? `<span class="ev-tag">${sc[0]} ${sc[1] === 'Με πελάτη' && ev.clientName ? esc(ev.clientName) : sc[1]}</span>` : ''}
          ${pu ? `<span class="ev-tag">🎯 ${esc(pu)}</span>` : ''}
          ${ht ? `<span class="ev-tag">${hi} ${esc(ht)}</span>` : ''}</div>` : ''; })()}
      <div class="ev-when">${I.cal} ${esc(evWhen(ev))}</div>
      ${ev.location ? `<div class="ev-loc">${isLink ? I.video : ev.mode === 'phone' ? I.phone : I.pin} ${isLink
        ? `<a href="${esc(ev.location)}" target="_blank" rel="noopener">${isMeet ? 'CloudOn Meet' : esc(ev.location)}</a>`
        : ev.mode === 'phone'
        ? `<a href="tel:${esc(String(ev.location).replace(/\s/g, ''))}">${esc(ev.location)}</a>`
        : esc(ev.location)}</div>` : ''}
    </div>

    ${isLink ? `<div class="ev-actions">
      <button class="btn ev-join" id="evJoin">${I.video} Συμμετοχή στο meeting</button>
      <button class="btn btn-o btn-ico" id="evCopy" title="Αντιγραφή συνδέσμου">${I.copy}</button>
    </div>` : ''}

    ${(ev.attendees || []).includes(S.boot.me.id) ? `<div class="ev-rsvp">
      <span class="mut">Θα παρευρεθείς;</span>
      <button class="btn btn-sm ${myRsvp() === 'accepted' ? 'btn-p' : 'btn-o'}" id="evAcc">✅ Θα είμαι εκεί</button>
      <button class="btn btn-sm ${myRsvp() === 'declined' ? 'btn-p' : 'btn-o'}" id="evDec">❌ Δεν μπορώ</button>
    </div>` : ''}

    <div class="card"><div class="card-h">${I.users} Ποιος θα είναι εκεί</div>
      <div class="card-b">${(() => {
        /* Ο διοργανωτής θέλει μία ματιά: πόσοι απάντησαν, ποιοι λείπουν, και
           κουμπί να τους σκουντήξει — χωρίς να μετράει πιλάκια. */
        const att = ev.attendees || [];
        const r = ev.rsvp || {};
        const acc = att.filter(a => r['admin' + a] === 'accepted').length;
        const dec = att.filter(a => r['admin' + a] === 'declined').length;
        const wait = att.filter(a => !r['admin' + a]);
        const pct = att.length ? Math.round((acc + dec) / att.length * 100) : 0;
        /* Μετά τη λήξη η ερώτηση αλλάζει: δεν ζητάς πια απάντηση, ρωτάς τι έγινε.
           Το «πέρασε» το λέει ο server — όχι το ρολόι του υπολογιστή. */
        const over = ev.over === undefined
          ? !!(ev.end && new Date(String(ev.end).replace(' ', 'T')) < new Date())
          : !!ev.over;
        return `<div class="ev-rsum">
          <b>${acc}/${att.length} ${over ? 'είχαν δηλώσει παρουσία' : 'θα είναι εκεί'}</b>
          ${dec ? `<span class="mut">· ${dec} δεν μπορεί</span>` : ''}
          ${wait.length ? `<span class="mut">· ${wait.length} δεν απάντησε</span>` : ''}
          <span class="bar"><i style="width:${pct}%"></i></span>
          ${ev.canEdit && ev.id && over
            ? `<button class="btn btn-sm btn-o" id="evNoshow">${I.mail} Απουσίες</button>`
            : (wait.length && ev.canEdit && ev.id ? `<button class="btn btn-sm btn-o" id="evNudge">${I.mail} Υπενθύμιση</button>` : '')}
        </div>` + whoHtml();
      })()}</div></div>

    ${ev.notes ? `<div class="card"><div class="card-h">${I.fileText} Σημειώσεις</div>
      <div class="card-b rt-view" style="font-size:13px;color:var(--txt)">${window.CNP.cnpBalanced(ev.notes)}</div></div>` : ''}

    ${ev.canEdit ? `<div class="ev-foot">
      <button class="btn btn-o" id="evEdit">${I.edit} Επεξεργασία</button>
      <button class="btn btn-o" id="evDel" style="color:var(--bad)">${I.trash} Διαγραφή</button>
    </div>` : '<div class="mut" style="font-size:11.5px">Μόνο ο δημιουργός ή διαχειριστής μπορεί να το αλλάξει.</div>'}`;
  };

  /* ══ ΦΟΡΜΑ — νέο συμβάν ή «Επεξεργασία» ══
     Για σύσκεψη/ραντεβού ρωτάμε με τη σειρά που τη σκέφτεται κανείς:
     με ποιον → γιατί → πώς → πού → πότε → ποιοι. */
  const isMeetKind = () => kind === 'meeting' || kind === 'appointment';
  const purposeList = () => (S.boot.meetPurposes || {})[scope] || {};
  const pickRow = (id, map, curV, cols) => `
    <div class="ev-pick" id="${id}" style="--cols:${cols || 3}">
      ${Object.entries(map).map(([k, v]) => `
        <button type="button" class="ev-p${curV === k ? ' on' : ''}" data-v="${k}">
          <span class="ev-p-ic">${v[0]}</span>
          <span class="ev-p-t"><b>${esc(v[1])}</b>${v[2] ? `<span class="mut">${esc(v[2])}</span>` : ''}</span>
        </button>`).join('')}
    </div>`;
  const formHtml = () => `
  <div class="card"><div class="card-b">
    <label class="lbl">Τύπος</label>
    <div style="display:flex;gap:7px;flex-wrap:wrap" id="evKinds">
      ${Object.entries(EV_KINDS).map(([k, [ico, l, col]]) => `
        <button class="btn btn-sm ${kind === k ? 'btn-p' : 'btn-o'}" data-k="${k}" style="${kind === k ? '' : 'border-color:' + col}">${ico} ${l}</button>`).join('')}
    </div>

    <div id="evMeetBox" ${isMeetKind() ? '' : 'hidden'}>
      <label class="lbl" style="margin-top:13px">Με ποιον</label>
      ${pickRow('evScope', EV_SCOPE, scope, 2)}
      <div id="evCliBox" ${scope === 'client' ? '' : 'hidden'}>
        <label class="lbl" style="margin-top:11px">Πελάτης <span class="mut" style="font-weight:400">(μόνο ενεργοί)</span></label>
        <input class="inp" id="evCli" autocomplete="off" value="${esc(ev.clientName ? ev.clientName + ' (#' + ev.client + ')' : '')}">
        <input type="hidden" id="evCliId" value="${ev.client || ''}">
        <label style="display:flex;gap:6px;align-items:center;margin-top:9px;font-size:12.5px" id="evInvW">
          <input type="checkbox" id="evInv" checked> ${I.mail} Αποστολή πρόσκλησης στον πελάτη (ώρα, τρόπος, Add-to-Calendar)</label>
      </div>
      <label class="lbl" style="margin-top:13px">Σκοπός</label>
      <div class="ev-purp" id="evPurp"></div>

      <label class="lbl" style="margin-top:13px">Πώς θα γίνει</label>
      ${pickRow('evMode', EV_MODE, mode, 3)}
      <div id="evPlaceBox" ${mode === 'onsite' ? '' : 'hidden'}>
        <label class="lbl" style="margin-top:11px">Πού</label>
        ${pickRow('evPlace', EV_PLACE, place || 'office', 3)}
      </div>
      <div id="evLocBox" style="margin-top:11px">
        <label class="lbl" id="evLocLbl">Λεπτομέρεια
          <button type="button" class="btn btn-sm btn-o" id="evMeet" style="margin-left:6px;padding:2px 8px;font-size:11px">${I.video} Δημιουργία CloudOn Meet</button></label>
        <input class="inp" id="evLoc" value="${esc(ev.location || '')}">
      </div>
    </div>

    <label class="lbl" style="margin-top:13px">Τίτλος</label>
    <input class="inp" id="evT" value="${esc(ev.title || '')}" placeholder="π.χ. Κλήση με PharmacyOne / Καλοκαιρινή άδεια">
    <div class="frow" style="margin-top:11px">
      <div><label class="lbl">Έναρξη</label><input type="date" class="inp" id="evD0" value="${d0}"></div>
      <div id="evT0w"><label class="lbl">Ώρα</label>${timeInput('evT0', t0)}</div>
      <div><label class="lbl">Λήξη</label><input type="date" class="inp" id="evD1" value="${d1}"></div>
      <div id="evT1w"><label class="lbl">Ώρα</label>${timeInput('evT1', t1)}</div>
    </div>
    <label style="display:flex;gap:6px;align-items:center;margin-top:9px;font-size:12.5px">
      <input type="checkbox" id="evAll" ${ev.allDay ? 'checked' : ''}> Ολοήμερο (για άδειες/πολυήμερα)</label>
    <label class="lbl" style="margin-top:11px">Συμμετέχοντες</label>
    <div class="ev-att">
      ${S.boot.admins.map(a => `<label><input type="checkbox" class="evA" value="${a.id}" ${(ev.attendees || []).includes(a.id) ? 'checked' : ''}> ${esc(a.name)}</label>`).join('')}
    </div>
    <div class="ev-busy" id="evBusy" hidden></div>
    <label class="lbl" style="margin-top:11px">Επιπλέον προσκεκλημένοι <span class="mut" style="font-weight:400">(εξωτερικοί — γράψε email και πάτα +)</span></label>
    <div id="evXmList" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:7px"></div>
    <div style="display:flex;gap:7px">
      <input class="inp" id="evXm" placeholder="π.χ. giorgos@example.gr (Enter)" style="flex:1">
      <button type="button" class="btn btn-o btn-sm" id="evXmAdd">+ Προσθήκη</button></div>
    <div class="mut" style="font-size:11px;margin-top:5px">Οι συμμετέχοντες της ομάδας παίρνουν αυτόματα email στη διεύθυνση του προφίλ τους.</div>
    <label class="lbl" style="margin-top:11px">Σημειώσεις</label>
    ${rteHtml('evN', ev.notes || '', 'Ατζέντα, θέματα, σύνδεσμοι…', {min: 110})}
    <div class="ev-foot" style="margin-top:14px">
      ${isNew ? '' : '<button class="btn btn-o" id="evCancelEdit">Άκυρο</button>'}
      <button class="btn btn-p" id="evSave">${I.save} Αποθήκευση</button>
    </div>
  </div></div>`;

  const mount = () => {
    dr.innerHTML = `
      <div class="drawer-h"><h2>${isNew ? (isMeetKind() ? 'Νέα σύσκεψη' : 'Νέο συμβάν') : esc(ev.title)}</h2><button class="drawer-x" id="dX">✕</button></div>
      <div class="drawer-b">${editing ? formHtml() : viewHtml()}</div>`;
    $('#dX', dr).onclick = () => cnpAskClose(dr);
    editing ? bindForm() : bindView();
  };

  const bindView = () => {
    const jb = $('#evJoin', dr); if (jb) { jb.onclick = () => window.open(ev.location, '_blank'); }
    const cp = $('#evCopy', dr); if (cp) {
      cp.onclick = () => navigator.clipboard.writeText(ev.location)
        .then(() => toast('Ο σύνδεσμος αντιγράφηκε')).catch(() => toast('Δεν έγινε αντιγραφή', true));
    }
    const acc = $('#evAcc', dr); if (acc) { acc.onclick = async () => {
      await api('event_rsvp', {id: ev.id, status: 'accepted'});
      ev.rsvp = Object.assign({}, ev.rsvp, {['admin' + S.boot.me.id]: 'accepted'});
      toast('✅ Δήλωσες συμμετοχή'); mount();
    }; }
    const dec = $('#evDec', dr); if (dec) { dec.onclick = async () => {
      await api('event_rsvp', {id: ev.id, status: 'declined'});
      ev.rsvp = Object.assign({}, ev.rsvp, {['admin' + S.boot.me.id]: 'declined'});
      toast('Καταγράφηκε ότι δεν μπορείς'); mount();
    }; }
    const nud = $('#evNudge', dr); if (nud) { nud.onclick = async () => {
      nud.disabled = true;
      const r = await api('event_nudge', {id: ev.id}).catch(e => ({err: e.message}));
      nud.disabled = false;
      if (r.err) { toast(r.err, true); return; }
      toast(r.sent ? `Στάλθηκε υπενθύμιση σε ${r.sent} άτομα` : 'Όλοι έχουν ήδη απαντήσει');
    }; }
    /* Άγνωστη απουσία: ο διοργανωτής ξαναστέλνει την πρόσκληση και ρωτάει τι
       έγινε — όχι για έλεγχο, αλλά γιατί μπορεί να συνέβη κάτι σοβαρό. */
    const nsb = $('#evNoshow', dr); if (nsb) { nsb.onclick = () => {
      const att = ev.attendees || [];
      const r0 = ev.rsvp || {};
      const ovl2 = document.createElement('div'); ovl2.className = 'ovl show'; ovl2.style.zIndex = 330;
      ovl2.innerHTML = `<div class="pal-box" style="margin:16vh auto 0;max-width:460px" onclick="event.stopPropagation()">
        <div style="padding:18px 20px 8px"><b style="font-size:15px;color:var(--ink)">Ποιος δεν ήρθε;</b>
          <div class="mut" style="font-size:12px;margin-top:3px">Θα λάβουν ξανά την πρόσκληση και θα τους ζητηθεί
            να πουν αν προέκυψε κάτι σοβαρό.</div></div>
        <div style="padding:6px 20px 4px;display:flex;flex-direction:column;gap:3px">
          ${att.filter(a => a !== S.boot.me.id).map(a => `<label style="display:flex;gap:8px;align-items:center;font-size:13px;padding:4px 0">
            <input type="checkbox" class="nsA" value="${a}" ${!r0['admin' + a] ? 'checked' : ''}>
            ${esc(adminName(a))}
            <span class="mut" style="font-size:11px">${r0['admin' + a] === 'accepted' ? '· είχε δηλώσει ναι'
              : r0['admin' + a] === 'declined' ? '· είχε πει ότι δεν μπορεί' : '· δεν είχε απαντήσει'}</span></label>`).join('')}
        </div>
        <div style="padding:8px 20px 16px">
          <input class="inp" id="nsMsg" maxlength="300" placeholder="Μήνυμα (προαιρετικό)">
          <div style="display:flex;gap:8px;margin-top:12px;justify-content:flex-end">
            <button class="btn btn-o" id="nsX">Άκυρο</button>
            <button class="btn btn-p" id="nsGo">Στείλε</button></div></div></div>`;
      document.body.appendChild(ovl2);
      const kill2 = () => ovl2.remove();
      ovl2.onclick = kill2;
      $('#nsX', ovl2).onclick = kill2;
      $('#nsGo', ovl2).onclick = async () => {
        const who = $$('.nsA:checked', ovl2).map(x => +x.value);
        if (!who.length) { toast('Διάλεξε ποιον αφορά', true); return; }
        const rr = await api('event_noshow', {id: ev.id, who, note: $('#nsMsg', ovl2).value.trim()})
          .catch(e2 => ({err: e2.message}));
        if (rr.err) { toast(rr.err, true); return; }
        kill2();
        toast(`Στάλθηκε σε ${rr.sent} άτομα — τους ζητήθηκε να απαντήσουν`);
        closeDrawer(); R.calendar(ymRefresh);
      };
    }; }
    const ed = $('#evEdit', dr); if (ed) { ed.onclick = () => { editing = true; mount(); }; }
    const del = $('#evDel', dr); if (del) { del.onclick = async () => {
      if (!(await cnpConfirm('Διαγραφή συμβάντος;', {danger: true, ok: I.trash + ' Διαγραφή'}))) { return; }
      await api('event_del', {id: ev.id});
      toast('Διαγράφηκε'); closeDrawer(); R.calendar(ymRefresh);
    }; }
  };

  const bindForm = () => {
    clientAuto('evCli', null, 'evCliId');
    /* ── Σκοπός: οι επιλογές αλλάζουν ανάλογα με το «με ποιον» ── */
    let purpose = ev.purpose || null;
    const paintPurp = () => {
      const list = purposeList();
      if (!(purpose in list)) { purpose = null; }
      $('#evPurp', dr).innerHTML = Object.entries(list).map(([k, l]) =>
        `<button type="button" class="btn btn-sm ${purpose === k ? 'btn-p' : 'btn-o'}" data-purp="${k}">${esc(l)}</button>`).join('');
      $$('[data-purp]', dr).forEach(b => b.onclick = () => { purpose = b.dataset.purp; paintPurp(); });
    };
    /* ── Η λεπτομέρεια τοποθεσίας αλλάζει νόημα ανά τρόπο ── */
    const paintLoc = () => {
      const box = $('#evLocBox', dr), lbl = $('#evLocLbl', dr), inp = $('#evLoc', dr), mk = $('#evMeet', dr);
      $('#evPlaceBox', dr).hidden = (mode !== 'onsite');
      mk.hidden = (mode !== 'video');
      box.hidden = !mode || (mode === 'onsite' && place !== 'other');
      if (box.hidden) { return; }
      const t = mode === 'video' ? ['Σύνδεσμος βιντεοκλήσης', 'https://… ή πάτα «Δημιουργία CloudOn Meet»']
        : mode === 'phone' ? ['Τηλέφωνο κλήσης', 'π.χ. +30 210 1234567']
        : ['Διεύθυνση', 'Οδός, αριθμός, πόλη'];
      lbl.childNodes[0].nodeValue = t[0] + ' ';
      inp.placeholder = t[1];
    };
    const paintMeetBox = () => {
      $('#evMeetBox', dr).hidden = !isMeetKind();
      $('#evCliBox', dr).hidden = (scope !== 'client');
      paintPurp();
      paintLoc();
    };
    $$('#evScope .ev-p', dr).forEach(b => b.onclick = () => {
      scope = b.dataset.v;
      $$('#evScope .ev-p', dr).forEach(x => x.classList.toggle('on', x === b));
      paintMeetBox();
    });
    $$('#evMode .ev-p', dr).forEach(b => b.onclick = () => {
      mode = b.dataset.v;
      if (mode === 'onsite' && !place) { place = 'office'; }
      $$('#evMode .ev-p', dr).forEach(x => x.classList.toggle('on', x === b));
      paintLoc();
    });
    $$('#evPlace .ev-p', dr).forEach(b => b.onclick = () => {
      place = b.dataset.v;
      $$('#evPlace .ev-p', dr).forEach(x => x.classList.toggle('on', x === b));
      paintLoc();
    });
    paintMeetBox();
    /* ── Διαθεσιμότητα: ποιος από τους επιλεγμένους έχει ήδη κάτι τότε ── */
    let busyT = null;
    const checkBusy = () => {
      clearTimeout(busyT);
      busyT = setTimeout(async () => {
        const box = $('#evBusy', dr); if (!box) { return; }
        const ids = $$('.evA:checked', dr).map(x => +x.value);
        const allDay = $('#evAll', dr).checked;
        const st = $('#evD0', dr).value + (allDay ? ' 00:00' : ' ' + $('#evT0', dr).value);
        const en = $('#evD1', dr).value + (allDay ? ' 23:59' : ' ' + $('#evT1', dr).value);
        if (!ids.length || !$('#evD0', dr).value) { box.hidden = true; return; }
        const r = await api('event_busy', {id: ev.id || 0, attendees: ids, start: st, end: en}).catch(() => null);
        if (!r || !r.busy || !r.busy.length) { box.hidden = true; return; }
        box.hidden = false;
        box.innerHTML = `<b>⚠ Δεν είναι όλοι ελεύθεροι τότε</b>`
          + r.busy.map(b2 => `<div>${esc(b2.name)} — <span class="mut">${esc(b2.title)} · ${esc(b2.when)}</span></div>`).join('')
          + `<div class="mut" style="margin-top:4px">Μπορείς να συνεχίσεις — απλώς να το ξέρεις.</div>`;
      }, 350);
    };
    $$('.evA', dr).forEach(x => x.onchange = checkBusy);
    ['evD0', 'evT0', 'evD1', 'evT1'].forEach(id => { const el = $('#' + id, dr); if (el) { el.onchange = checkBusy; } });
    checkBusy();
    $$('#evKinds [data-k]', dr).forEach(b => b.onclick = () => {
      kind = b.dataset.k;
      $$('#evKinds [data-k]', dr).forEach(x => x.className = 'btn btn-sm ' + (x === b ? 'btn-p' : 'btn-o'));
      if (kind === 'leave') { $('#evAll', dr).checked = true; toggleTimes(); }
      paintMeetBox();
    });
    const toggleTimes = () => {
      const off = $('#evAll', dr).checked;
      $('#evT0w', dr).style.visibility = off ? 'hidden' : '';
      $('#evT1w', dr).style.visibility = off ? 'hidden' : '';
    };
    $('#evAll', dr).onchange = toggleTimes; toggleTimes();
    const renderXm = () => {
      $('#evXmList', dr).innerHTML = xmails.map((m, i) => `
        <span class="pill pill-info" style="display:inline-flex;gap:5px;align-items:center">${I.mail} ${esc(m)}
          <b data-xmdel="${i}" style="cursor:pointer;opacity:.7">✕</b></span>`).join('');
      $$('[data-xmdel]', dr).forEach(b => b.onclick = () => { xmails.splice(+b.dataset.xmdel, 1); renderXm(); });
    };
    const addXm = () => {
      const v = $('#evXm', dr).value.trim().toLowerCase();
      if (!v) { return true; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { toast('Μη έγκυρο email', true); return false; }
      if (xmails.includes(v)) { toast('Υπάρχει ήδη στη λίστα', true); return true; }   // είναι ήδη καλεσμένος — δεν εμποδίζει
      xmails.push(v);
      $('#evXm', dr).value = '';
      renderXm();
      return true;
    };
    renderXm();
    $('#evXmAdd', dr).onclick = addXm;
    $('#evXm', dr).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addXm(); } };
    $('#evMeet', dr).onclick = async () => {
      const r = await api('meet_room');
      $('#evLoc', dr).value = r.url;
      toast('🎥 Δημιουργήθηκε δωμάτιο CloudOn Meet — το link ισχύει και για πελάτες');
    };
    const ce = $('#evCancelEdit', dr); if (ce) { ce.onclick = () => { editing = false; mount(); }; }
    /* Μία αποθήκευση τη φορά (05/11/2026): διπλό κλικ έστελνε ΔΥΟ προσκλήσεις στον πελάτη. Το λάθος
       email ΣΤΑΜΑΤΑ την αποθήκευση — πριν έβγαινε toast και η σύσκεψη έφευγε χωρίς τον καλεσμένο. */
    let evSaving = false;
    $('#evSave', dr).onclick = async () => {
      if (evSaving) { return; }
      if (!addXm()) { return; }   // ό,τι έμεινε γραμμένο στο πεδίο email μπαίνει στη λίστα αυτόματα
      const sb = $('#evSave', dr);
      evSaving = true; sb.disabled = true;
      try {
      const allDay = $('#evAll', dr).checked;
      const send = extra => api('event_save', Object.assign({id: ev.id || 0, kind, title: $('#evT', dr).value,
        start: $('#evD0', dr).value + (allDay ? ' 00:00' : ' ' + $('#evT0', dr).value),
        end: $('#evD1', dr).value + (allDay ? ' 23:59' : ' ' + $('#evT1', dr).value),
        allDay, attendees: $$('.evA:checked', dr).map(x => +x.value),
        client: scope === 'client' ? (+$('#evCliId', dr).value || 0) : 0,
        scope, mode, place, purpose,
        location: $('#evLoc', dr).value,
        inviteClient: scope === 'client' && $('#evInv', dr).checked,
        extraEmails: xmails.join(','),
        notes: rteVal('evN', dr)}, extra || {})).catch(e => ({err: e.message, data: e && e.data}));
      let r = await send(null);
      /* ΑΣΥΝΗΘΙΣΤΑ ΜΕΓΑΛΗ ΣΥΣΚΕΨΗ. Ο server δεν την κόβει — ρωτά, γιατί υπάρχουν
         ημερίδες. Χωρίς την ερώτηση, μια λάθος ώρα λήξης κρατά όλη την ομάδα
         «απασχολημένη» και κατεβάζει τα τηλέφωνά της για ώρες. */
      if (r.err && r.data && r.data.need === 'long') {
        const ok = await cnpConfirm(r.err, {title: '⏳ Πολύωρη σύσκεψη',
          ok: 'Ναι, είναι σωστό', cancel: 'Θα διορθώσω την ώρα'});
        if (!ok) { return; }
        r = await send({longOk: 1});
      }
      if (r.err) { toast(r.err, true); return; }
      toast('Αποθηκεύτηκε 📅'); closeDrawer(); R.calendar(ymRefresh);
      } finally { evSaving = false; sb.disabled = false; }
    };
  };

  document.body.append(ovl, dr);
  mount();
  requestAnimationFrame(() => { ovl.classList.add('show'); dr.classList.add('show'); });
}

R.calendar = async function (arg) {
  /* Φρουρός κυκλώματος «Η ομάδα» (12/9/2026): ό,τι κόβει ο server, δεν ανοίγει καν. */
  if (!cnpCan('team.calendar')) { setTop('Ημερολόγιο'); $('#content').innerHTML = cnpDenied({message: 'Το κοινό ημερολόγιο δίνεται από το κύκλωμα «Η ομάδα → Ημερολόγιο»'}); return; }
  setTop('Ημερολόγιο ομάδας', 'Meetings · ραντεβού · άδειες · λήξεις tasks — η διαθεσιμότητα όλων');
  const c = $('#content');
  const MOBC = matchMedia('(max-width:768px)').matches;

  /* ── Προβολές μέρα / εβδομάδα / μήνας (21/9/2026) ──
     Πριν έβλεπες πάντα ολόκληρο τον μήνα απλωμένο. Τώρα διαλέγεις ορίζοντα· η επιλογή
     θυμάται. Το ‹ › κινείται κατά μία μέρα / εβδομάδα / μήνα αντίστοιχα. */
  const st = R.calendar._st = R.calendar._st || {view: localStorage.cnpCalView || 'month', anchor: today()};
  if (arg && /^\d{4}-\d{2}$/.test(String(arg))) { st.view = 'month'; st.anchor = arg + '-01'; }
  else if (arg && /^\d{4}-\d{2}-\d{2}$/.test(String(arg))) { st.anchor = String(arg); }
  const iso = dt => dt.toISOString().slice(0, 10);
  const dt0 = s2 => new Date(s2 + 'T12:00:00');
  const addD = (s2, n) => iso(new Date(dt0(s2).getTime() + n * 86400000));
  const monday = s2 => { const x = dt0(s2); return addD(s2, -(((x.getDay() + 6) % 7))); };
  const MN = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου', 'Ιουνίου', 'Ιουλίου', 'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου', 'Νοεμβρίου', 'Δεκεμβρίου'];
  const MNn = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];
  const dayNames = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
  const dayShort = ['Κυ', 'Δε', 'Τρ', 'Τε', 'Πε', 'Πα', 'Σα'];

  let from, to, label;
  if (st.view === 'day') { from = to = st.anchor; label = dayNames[dt0(from).getDay()] + ' ' + dt0(from).getDate() + ' ' + MN[dt0(from).getMonth()]; }
  else if (st.view === 'week') {
    from = monday(st.anchor); to = addD(from, 6);
    label = dt0(from).getDate() + ' ' + MN[dt0(from).getMonth()].slice(0, 3) + '. – ' + dt0(to).getDate() + ' ' + MN[dt0(to).getMonth()].slice(0, 3) + '. ' + dt0(to).getFullYear();
  } else {
    const a = dt0(st.anchor); from = iso(new Date(a.getFullYear(), a.getMonth(), 1, 12)); to = iso(new Date(a.getFullYear(), a.getMonth() + 1, 0, 12));
    label = MNn[a.getMonth()] + ' ' + a.getFullYear();
  }

  cnpSkel(c, skel(1, 400));
  const d = await api('calendar&from=' + from + '&to=' + to);
  const showDone = localStorage.cnpCalDone === '1';
  d.items = (d.items || []).filter(t => showDone || !t.done);

  const byDay = {};
  d.items.forEach(t => { (byDay[t.due] = byDay[t.due] || []).push(t); });
  const evByDay = {};
  (d.events || []).forEach(ev => {
    let x = ev.start.slice(0, 10);
    const end = ev.end.slice(0, 10);
    let guard = 0;
    while (x <= end && guard++ < 62) { (evByDay[x] = evByDay[x] || []).push(ev); x = addD(x, 1); }
  });
  const todayEvs = evByDay[today()] || [];
  const away = todayEvs.filter(e => e.kind === 'leave');
  const meets = todayEvs.filter(e => e.kind !== 'leave');

  /* ── κοινά κομμάτια ── */
  const evChip = ev => {
    const [ico, , col] = EV_KINDS[ev.kind] || EV_KINDS.other;
    const who = ev.attendees.map(a => adminIni(a)).join(',');
    const tm = ev.allDay ? '' : ev.start.slice(11, 16) + ' ';
    return `<a class="ev" data-event="${ev.id}" style="border-color:${col};background:${col}18"
      title="${esc(ev.title)} — ${esc(ev.attendees.map(a => adminName(a)).join(', '))}${ev.location ? ' @ ' + esc(ev.location) : ''}">
      ${ico} ${tm}${esc(ev.title)} <small style="opacity:.7">${esc(who)}</small></a>`;
  };
  const tkChip = (t, date) => `<a class="ev ${t.done ? 'done' : date < today() ? 'over' : ''}"
      style="border-color:${t.color}" data-task="${t.id}" title="${esc(t.title + ' — ' + t.pname)}">
      ${t.status ? stDot(t.status) : ''}${t.prio >= 2 ? '<b style="color:#e2515f">!</b> ' : ''}${esc(t.title)}</a>`;

  /* ── πλέγμα μήνα ── */
  const monthGrid = () => {
    const a = dt0(from);
    const dim = new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate();
    const startDow = (new Date(a.getFullYear(), a.getMonth(), 1).getDay() + 6) % 7;
    let cells = '<tr>' + '<td class="other"></td>'.repeat(startDow), col = startDow;
    for (let day = 1; day <= dim; day++) {
      if (col === 7) { cells += '</tr><tr>'; col = 0; }
      const date = from.slice(0, 8) + String(day).padStart(2, '0');
      if (MOBC) {
        const dots = (evByDay[date] || []).map(ev => (EV_KINDS[ev.kind] || EV_KINDS.other)[2]).concat((byDay[date] || []).map(t => t.color));
        cells += `<td class="cal-cell cal-mob ${date === today() ? 'today' : ''}" data-date="${date}"><div class="d">${day}</div>
          <div class="cal-dots">${dots.slice(0, 4).map(c2 => `<i style="background:${c2}"></i>`).join('')}${dots.length > 4 ? `<small>+${dots.length - 4}</small>` : ''}</div></td>`;
      } else {
        cells += `<td class="cal-cell ${date === today() ? 'today' : ''}" data-date="${date}"><div class="d">${day}</div>`
          + (evByDay[date] || []).map(evChip).join('') + (byDay[date] || []).map(t => tkChip(t, date)).join('') + '</td>';
      }
      col++;
    }
    while (col < 7) { cells += '<td class="other"></td>'; col++; }
    return `<table class="cpm-cal cnp-cal"><thead><tr>${['Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ', 'Κυρ'].map(x => `<th>${x}</th>`).join('')}</tr></thead>
      <tbody>${cells}</tr></tbody></table>`;
  };

  /* ── εβδομάδα: 7 στήλες (desktop) / 7 κάρτες (κινητό) ── */
  const weekGrid = () => {
    const days = []; for (let i = 0; i < 7; i++) { days.push(addD(from, i)); }
    return `<div class="cal-week${MOBC ? ' mob' : ''}">${days.map(date => {
      const dd2 = dt0(date), evs = (evByDay[date] || []), tks = (byDay[date] || []);
      return `<div class="cw-day${date === today() ? ' today' : ''}${[0, 6].includes(dd2.getDay()) ? ' we' : ''}" data-date="${date}">
        <div class="cw-h"><b>${dayShort[dd2.getDay()]} ${dd2.getDate()}</b>${evs.length + tks.length ? `<span class="kb-n">${evs.length + tks.length}</span>` : ''}
          <button class="cw-add" data-cwnew="${date}" title="Νέο εδώ">+</button></div>
        <div class="cw-b">${evs.map(evChip).join('')}${tks.map(t => tkChip(t, date)).join('')
          || (evs.length ? '' : '<div class="cw-empty">—</div>')}</div></div>`;
    }).join('')}</div>`;
  };

  /* ── μέρα: ωριαία ατζέντα ── */
  const dayView = () => {
    const evs = (evByDay[from] || []).slice().sort((a, b) => (a.allDay ? '0' : a.start).localeCompare(b.allDay ? '0' : b.start));
    const tks = byDay[from] || [];
    const allDay = evs.filter(e => e.allDay), timed = evs.filter(e => !e.allDay);
    const rows = [];
    for (let h = 7; h <= 21; h++) {
      const hh = String(h).padStart(2, '0');
      const here = timed.filter(e => e.start.slice(11, 13) === hh);
      rows.push(`<div class="cd-row${here.length ? ' has' : ''}"><span class="cd-h">${hh}:00</span>
        <div class="cd-b">${here.map(ev => { const [ico, , col] = EV_KINDS[ev.kind] || EV_KINDS.other;
          return `<div class="cd-ev" data-agevent="${ev.id}" style="border-left-color:${col}">
            <b>${ico} ${esc(ev.title)}</b>
            <span class="mut">${ev.start.slice(11, 16)}–${ev.end.slice(11, 16)}${ev.attendees.length ? ' · ' + esc(ev.attendees.map(a => adminName(a)).join(', ')) : ''}${ev.location ? (/^https?:/i.test(ev.location) ? ' · 🎥 Βιντεοκλήση' : ' · 📍 ' + esc(ev.location)) : ''}</span></div>`; }).join('')}</div></div>`);
    }
    return `<div class="card cal-dayv">
      <div class="card-h">${dayNames[dt0(from).getDay()]} ${dt0(from).getDate()} ${MN[dt0(from).getMonth()]}
        <span style="flex:1"></span><button class="btn btn-p btn-sm" data-cwnew="${from}">${I.plus} Νέο εδώ</button></div>
      ${allDay.length || tks.length ? `<div class="cd-top">
        ${allDay.map(ev => { const [ico, , col] = EV_KINDS[ev.kind] || EV_KINDS.other;
          return `<div class="cd-ev" data-agevent="${ev.id}" style="border-left-color:${col}"><b>${ico} ${esc(ev.title)}</b><span class="mut">Ολοήμερο${ev.attendees.length ? ' · ' + esc(ev.attendees.map(a => adminName(a)).join(', ')) : ''}</span></div>`; }).join('')}
        ${tks.map(t => `<div class="cd-ev" data-agtask="${t.id}" style="border-left-color:${t.color}"><b>${t.prio >= 2 ? '❗ ' : ''}${esc(t.title)}</b><span class="mut">Λήξη εργασίας · ${esc(t.pname || '—')}</span></div>`).join('')}
      </div>` : ''}
      <div class="cd-grid">${rows.join('')}</div></div>`;
  };

  c.innerHTML = `
  ${(away.length || meets.length) ? `<div class="card" style="padding:11px 16px;margin-bottom:12px;display:flex;gap:16px;flex-wrap:wrap;align-items:center">
    ${away.length ? `<span style="font-size:12.5px">🌴 <b>Λείπουν σήμερα:</b> ${away.map(e => esc(e.attendees.map(a => adminName(a)).join(', '))).join(' · ')}</span>` : ''}
    ${meets.length ? `<span style="font-size:12.5px">${I.handshake} <b>Σήμερα:</b> ${meets.map(e => (e.allDay ? '' : e.start.slice(11, 16) + ' ') + esc(e.title)).join(' · ')}</span>` : ''}
  </div>` : ''}
  <div class="cal-top">
    <span class="fseg" id="calView">
      <button class="fchip${st.view === 'day' ? ' on' : ''}" data-cv="day">Μέρα</button>
      <button class="fchip${st.view === 'week' ? ' on' : ''}" data-cv="week">Εβδομάδα</button>
      <button class="fchip${st.view === 'month' ? ' on' : ''}" data-cv="month">Μήνας</button></span>
    <span class="cal-nav">
      <button class="btn btn-o btn-ico" id="calP" title="Προηγούμενα">←</button>
      <b class="cal-lbl">${esc(label)}</b>
      <button class="btn btn-o btn-ico" id="calN" title="Επόμενα">→</button>
      <button class="btn btn-o btn-sm" id="calT">Σήμερα</button></span>
    <span style="flex:1"></span>
    <button class="btn btn-o btn-sm" id="calDone" title="Εμφάνιση/απόκρυψη ολοκληρωμένων εργασιών">${showDone ? '☑' : '☐'} Ολοκληρωμένα</button>
    <button class="btn btn-p cal-newev" id="evNew">${I.plus} Νέο συμβάν</button>
  </div>
  ${MOBC || st.view === 'day' ? '' : `<div class="cal-legend">
    ${Object.entries(EV_KINDS).map(([, [ico, l, col]]) => `<span class="cal-leg" style="border-color:${col}40;background:${col}14"><span class="dot" style="background:${col}"></span>${ico} ${l}</span>`).join('')}
  </div>`}
  ${st.view === 'day' ? dayView() : st.view === 'week' ? weekGrid() : monthGrid()}
  ${st.view === 'day' ? '' : '<div id="calDay" class="cal-agenda"></div>'}`;

  /* ── πλοήγηση ── */
  const step = n => {
    if (st.view === 'day') { st.anchor = addD(st.anchor, n); }
    else if (st.view === 'week') { st.anchor = addD(monday(st.anchor), n * 7); }
    else { const a = dt0(st.anchor); st.anchor = iso(new Date(a.getFullYear(), a.getMonth() + n, 1, 12)); }
    R.calendar();
  };
  $('#calP').onclick = () => step(-1);
  $('#calN').onclick = () => step(1);
  $('#calT').onclick = () => { st.anchor = today(); R.calendar(); };
  $$('#calView [data-cv]').forEach(b => b.onclick = () => { st.view = b.dataset.cv; localStorage.cnpCalView = st.view; R.calendar(); });
  $('#calDone').onclick = () => { localStorage.cnpCalDone = showDone ? '0' : '1'; R.calendar(); };
  $('#evNew').onclick = () => openEvent(null, d.ym);
  $$('[data-cwnew]').forEach(b => b.onclick = e => { e.stopPropagation(); openEvent({start: b.dataset.cwnew + 'T09:00', end: b.dataset.cwnew + 'T10:00'}, d.ym); });

  /* Άνοιγμα στοιχείου: στη μέρα/εβδομάδα με ένα κλικ, στον μήνα με διπλό (το μονό διαλέγει μέρα). */
  const openEv = id => { const ev = (d.events || []).find(x => x.id === +id); if (ev) { openEvent(ev, d.ym); } };
  if (st.view === 'month') {
    $$('.cal-cell .ev[data-event]').forEach(a => { a.ondblclick = e => { e.preventDefault(); e.stopPropagation(); openEv(a.dataset.event); }; });
    $$('.cal-cell .ev[data-task]').forEach(a => { a.ondblclick = e => { e.preventDefault(); e.stopPropagation(); openTask(+a.dataset.task); }; });
  } else {
    $$('.ev[data-event]').forEach(a => { a.onclick = e => { e.preventDefault(); e.stopPropagation(); openEv(a.dataset.event); }; });
    $$('.ev[data-task]').forEach(a => { a.onclick = e => { e.preventDefault(); e.stopPropagation(); openTask(+a.dataset.task); }; });
  }
  $$('[data-agevent]').forEach(r => r.onclick = () => openEv(r.dataset.agevent));
  $$('[data-agtask]').forEach(r => r.onclick = () => openTask(+r.dataset.agtask));

  /* ── ατζέντα επιλεγμένης μέρας (μήνας/εβδομάδα) ── */
  if (st.view !== 'day') {
    const renderDay = date => {
      $$('.cal-cell,.cw-day').forEach(td => td.classList.toggle('sel', td.dataset.date === date));
      const box = $('#calDay'); if (!box) { return; }
      const dtx = dt0(date);
      const evs = (evByDay[date] || []).slice().sort((a, b) => (a.allDay ? '0' : a.start).localeCompare(b.allDay ? '0' : b.start));
      const tasks = byDay[date] || [];
      let body = '';
      evs.forEach(ev => {
        const [ico, , col] = EV_KINDS[ev.kind] || EV_KINDS.other;
        const tm = ev.allDay ? 'Ολοήμερο' : ev.start.slice(11, 16) + (ev.end && ev.end.slice(0, 10) === date ? '–' + ev.end.slice(11, 16) : '');
        const who = ev.attendees.map(a => adminName(a)).join(', ');
        body += `<div class="cal-ag-row" data-agevent="${ev.id}" style="border-left-color:${col}">
          <div class="cal-ag-ic" style="background:${col}20">${ico}</div>
          <div style="flex:1;min-width:0"><b>${esc(ev.title)}</b>
            <div class="cal-ag-meta"><span class="cal-ag-time">${tm}</span>${who ? ' · ' + esc(who) : ''}${ev.location ? (/^https?:/i.test(ev.location) ? ' · 🎥 Βιντεοκλήση' : ' · 📍 ' + esc(ev.location)) : ''}</div></div></div>`;
      });
      tasks.forEach(tk => {
        const over = date < today() && !tk.done;
        body += `<div class="cal-ag-row" data-agtask="${tk.id}" style="border-left-color:${tk.color}">
          <div class="cal-ag-ic" style="background:${tk.color}20">${I.checkSquare || '✔'}</div>
          <div style="flex:1;min-width:0"><b style="${tk.done ? 'text-decoration:line-through;opacity:.6' : ''}">${tk.prio >= 2 ? '❗ ' : ''}${esc(tk.title)}</b>
            <div class="cal-ag-meta">${tk.status ? stPill(tk.status) + ' · ' : ''}Λήξη task · ${esc(tk.pname || '—')}${over ? ' · <span style="color:var(--bad);font-weight:700">εκπρόθεσμο</span>' : ''}</div></div></div>`;
      });
      box.innerHTML = `<div class="cal-agenda-h"><b>${dayNames[dtx.getDay()]} ${dtx.getDate()} ${MN[dtx.getMonth()]}</b>${MOBC ? '<span class="mut" style="font-size:11px">πάτα για άνοιγμα</span>' : ''}
          <button class="btn btn-p btn-sm" data-cwnew="${date}">${I.plus} Νέο εδώ</button></div>
        ${body || '<div class="empty" style="padding:24px 12px">Καμία δραστηριότητα αυτή τη μέρα.</div>'}`;
      $$('[data-cwnew]', box).forEach(b => b.onclick = () => openEvent({start: date + 'T09:00', end: date + 'T10:00'}, d.ym));
      $$('[data-agevent]', box).forEach(r => r.onclick = () => openEv(r.dataset.agevent));
      $$('[data-agtask]', box).forEach(r => r.onclick = () => openTask(+r.dataset.agtask));
      if (MOBC && box.dataset.first) { box.scrollIntoView({block: 'start', behavior: 'smooth'}); }
      box.dataset.first = '1';
    };
    $$('.cal-cell,.cw-day').forEach(td => td.onclick = e => { if (e.target.closest('a,button')) { return; } renderDay(td.dataset.date); });
    renderDay(today() >= from && today() <= to ? today() : from);
  }
};

/* ═════════ ΧΡΟΝΟΣ ═════════ */
R.time = async function () {
  /* ── ΔΥΟ ΧΡΗΣΕΙΣ, ΜΙΑ ΟΘΟΝΗ ────────────────────────────────────────────────
     «Ο χρόνος μου» (Τα δικά μου) = ΜΟΝΟ η δική μου δουλειά — δεν έχει νόημα να
     λέγεται «μου» και να δείχνει όλη την ομάδα.
     «Χρόνος ομάδας» (Αναφορές) = οποιοσδήποτε, με δικαίωμα reports.time.
     Ο server επιβάλλει το ίδιο: χωρίς το δικαίωμα βλέπεις μόνο τον εαυτό σου. */
  const TEAM = S.view === 'timeteam';
  setTop(TEAM ? 'Χρόνος ομάδας' : 'Ο χρόνος μου',
    TEAM ? 'Τι έκανε ένα άτομο ή ένα τμήμα, σε μια ημέρα ή περίοδο'
         : 'Ο δικός σου χρόνος και η δική σου δουλειά');
  const c = $('#content');
  /* Χωριστά φίλτρα ανά χρήση: το «ανά χειριστή» της ομάδας δεν κολλάει πάνω στη
     δική μου οθόνη όταν αλλάζω κύκλωμα. */
  const store = TEAM ? '_ft' : '_f';
  const f = R.time[store] = R.time[store] || {};
  /* Γρήγορες περίοδοι: η ερώτηση είναι σχεδόν πάντα «τι έκανε χθες», και δύο
     ημερομηνιολόγια για μία μέρα είναι τρία κλικ παραπάνω από όσα χρειάζονται. */
  const dOff = n => { const x = new Date(); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
  const RANGES = [['χθες', dOff(1), dOff(1)], ['σήμερα', today(), today()],
    ['7 ημέρες', dOff(6), today()], ['μήνας', new Date().toISOString().slice(0, 8) + '01', today()]];
  const curFrom = f.from || new Date().toISOString().slice(0, 8) + '01';
  const curTo = f.to || today();
  c.innerHTML = `
  <div class="fbar">
    ${fChip('Από', `<input type="date" class="fchip-s" id="tF" value="${curFrom}">`, false, '')}
    ${fChip('Έως', `<input type="date" class="fchip-s" id="tT" value="${curTo}">`, false, '')}
    ${fChip('Έργο', `<select class="fchip-s" id="tP" style="max-width:180px"><option value="">— όλα —</option>
      ${S.boot.projects.map(p => `<option value="${p.id}" ${f.fp == p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`, !!f.fp, '')}
    ${fChip('Τμήμα', `<select class="fchip-s" id="tD" style="max-width:160px"><option value="">— όλα —</option>
      ${(S.boot.depts || []).map(u => `<option value="${u.id}" ${f.fd == u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>`, !!f.fd, '')}
    ${TEAM ? fChip('Χειριστής', `<select class="fchip-s" id="tA" style="max-width:170px"><option value="">— όλοι —</option>
      ${S.boot.admins.map(a => `<option value="${a.id}" ${f.fa == a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>`, !!f.fa, '') : ''}
    <button class="fchip fchip-go" id="tGo">Προβολή</button>
    <span class="fbar-sp"></span>
    <button class="fchip" id="tCsv">⬇ CSV</button>
  </div>
  <div class="fchips">
    ${RANGES.map(([lab, a, b]) => `<button class="kb-chip${curFrom === a && curTo === b ? ' on' : ''}"
      data-range="${a}|${b}">${lab}</button>`).join('')}
  </div>
  <div id="tRes">${skel(4)}</div>`;
  const apply = () => {
    R.time[store] = {from: $('#tF').value, to: $('#tT').value, fp: $('#tP').value,
      fd: $('#tD') ? $('#tD').value : '', fa: $('#tA') ? $('#tA').value : ''};
    R.time();
  };
  $('#tGo').onclick = apply;
  $$('[data-range]').forEach(b => { b.onclick = () => {
    const [a, z] = b.dataset.range.split('|');
    $('#tF').value = a; $('#tT').value = z; apply();
  }; });
  /* Στη δική μου οθόνη ο χειριστής είμαι ΠΑΝΤΑ εγώ — δεν μένει στο «όλοι», που
     ήταν ακριβώς ο λόγος που το «Ο χρόνος μου» έδειχνε όλη την ομάδα. */
  const qf = TEAM ? f : Object.assign({}, f, {fa: S.boot.me.id});
  const qs = Object.entries(qf).filter(([, v]) => v).map(([k, v]) => k + '=' + v).join('&');
  const d = await api('time' + (qs ? '&' + qs : ''));
  /* Η στήλη «σε εξέλιξη» δείχνει τον χρόνο που τρέχει ΤΩΡΑ. Μένει χωριστή από τα
     καταχωρημένα σύνολα: εκείνα είναι γεγονότα (και πάνε στη χρέωση), αυτό είναι
     εκτίμηση της ώρας. Έτσι φαίνεται η δουλειά χωρίς να σταματήσει κανείς τον χρόνο. */
  const anyRun = (d.running || []).length > 0;
  const aggTbl = (title, obj, grp) => `<div class="card"><div class="card-h">${title}</div>
    <table class="tbl"><thead><tr><th></th><th>Σύνολο</th><th>Χρεώσιμα</th><th>Χρέωση</th>${anyRun ? '<th>Σε εξέλιξη</th>' : ''}</tr></thead><tbody>
    ${Object.keys(obj).length ? Object.entries(obj).map(([k, v]) =>
      `<tr><td><b>${esc(k)}</b></td><td>${fmtMin(v.w)}</td><td>${fmtMin(v.b)}</td><td>${fmtMin(v.c)}</td>${
        anyRun ? `<td>${v.r ? `<b class="t-run" data-grp="${grp}" data-key="${esc(k)}">${fmtMin(v.r)}</b>` : '<span class="mut">—</span>'}</td>` : ''}</tr>`).join('')
      : `<tr><td colspan="${anyRun ? 5 : 4}" class="empty">—</td></tr>`}</tbody></table></div>`;
  $('#tRes').innerHTML = `
  <div class="grid g4" style="margin:14px 0 2px">
    <div class="stat info"><b>${fmtMin(d.totals.w)}</b><small>Σύνολο εργασίας${
      anyRun ? ` · <b class="t-run" data-grp="all">${fmtMin(d.totals.r)}</b> σε εξέλιξη` : ''}</small></div>
    <div class="stat warn"><b>${fmtMin(d.totals.b)}</b><small>Χρεώσιμα</small></div>
    <div class="stat"><b>${fmtMin(d.totals.nb)}</b><small>Χωρίς χρέωση</small></div>
    <div class="stat bad"><b>${fmtMin(d.totals.c)}</b><small>Χρεώθηκαν (προαγορά)</small></div>
  </div>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(330px,1fr))">
    ${aggTbl('Ανά project', d.agg.project, 'project')}${aggTbl('Ανά πελάτη', d.agg.client, 'client')}${
      aggTbl('Ανά προϊόν', d.agg.product || {}, 'product')}${
      TEAM ? aggTbl('Ανά χειριστή', d.agg.admin, 'admin') : ''}
  </div>
  ${anyRun ? `<div class="card"><div class="card-h">▶ Τρέχουν τώρα (${d.running.length})
    <span class="mut" style="font-weight:600;font-size:11px">— χρόνος που μετράει αυτή τη στιγμή· θα καταχωρηθεί όταν σταματήσει</span></div>
    <table class="tbl"><thead><tr><th>Από</th><th>Task</th><th>Πελάτης</th><th>Ποιος</th><th>Χρόνος</th></tr></thead><tbody>
    ${d.running.map((r, i) => `<tr data-task="${r.task}" style="cursor:pointer">
      <td>${tShort(r.startedAt)}</td>
      <td><span class="dot" style="background:${r.pcolor};margin-right:5px"></span>${esc(r.title)}</td>
      <td>${esc(r.client || '—')}</td><td>${esc(r.by)}</td>
      <td><b class="t-run" data-i="${i}">${fmtMin(r.mins)}</b></td></tr>`).join('')}
    </tbody></table></div>` : ''}
  <div class="card"><div class="card-h">${I.list} Σε τι δούλεψε — ανάλυση ανά εργασία
    <span class="kb-n" style="margin-left:auto">${d.byTask.length}</span></div>
    <div class="card-b" style="padding:0">
    ${d.byTask.length ? d.byTask.map(t => `<details class="tw-task">
      <summary>
        <span class="dot" style="background:${t.pcolor}"></span>
        <b>#${t.task}</b> <span class="tw-ttl">${esc(t.title)}</span>
        ${t.client ? `<span class="mut tw-cl">${esc(t.client)}</span>` : ''}
        <span class="mut tw-who">${esc(t.who.join(', '))}</span>
        ${t.billable ? `<span class="pill pill-warn">${fmtMin(t.billable)} χρεώσιμα</span>` : ''}
        <b class="tw-mins">${fmtMin(t.mins)}</b>
      </summary>
      <div class="tw-logs">
        ${t.logs.map(l => `<div class="tw-log"><span class="mut">${tShort(l.at)}</span>
          <span>${esc(l.by)}</span><b>${fmtMin(l.mins)}</b>
          <span class="mut">${l.billable ? '💶 ' : ''}${esc(l.note || '')}</span></div>`).join('')}
        <div style="padding:7px 0 2px"><button class="btn btn-sm btn-o" data-task="${t.task}">Άνοιγμα εργασίας</button></div>
      </div></details>`).join('')
      : '<div class="empty" style="padding:22px">Καμία καταγραφή χρόνου σε αυτή την περίοδο.</div>'}
    </div></div>

  <div class="card"><div class="card-h">✔ Ολοκληρώθηκαν <span class="kb-n" style="margin-left:auto">${d.done.length}</span>
    <span class="mut" style="font-weight:600;font-size:11px;margin-left:8px">— μια μέρα χωρίς χρονόμετρο δεν είναι άδεια μέρα</span></div>
    <table class="tbl"><thead><tr><th>Πότε</th><th>Task</th><th>Πελάτης</th><th>Ποιος</th><th>Πώς έκλεισε</th></tr></thead><tbody>
    ${d.done.length ? d.done.map(t => `<tr data-task="${t.task}" style="cursor:pointer">
      <td>${tShort(t.at)}</td>
      <td><span class="dot" style="background:${t.pcolor};margin-right:5px"></span>#${t.task} ${esc(t.title)}</td>
      <td>${esc(t.client || '—')}</td><td>${esc(t.by || '—')}</td>
      <td class="mut">${esc(t.note || '')}</td></tr>`).join('')
      : '<tr><td colspan="5" class="empty">Καμία ολοκλήρωση σε αυτή την περίοδο</td></tr>'}</tbody></table></div>

  <details class="card"><summary class="card-h" style="cursor:pointer">Καταχωρήσεις χρόνου (${d.entries.length})</summary>
    <table class="tbl"><thead><tr><th>Πότε</th><th>Task</th><th>Πελάτης</th><th>Ποιος</th><th>Χρόνος</th><th>Χρέωση</th><th>Σημ.</th></tr></thead><tbody>
    ${d.entries.length ? d.entries.map(e => `<tr data-task="${e.task}" style="cursor:pointer">
      <td>${tShort(e.at)}</td><td><span class="dot" style="background:${e.pcolor};margin-right:5px"></span>${esc(e.title)}</td>
      <td>${esc(e.client || '—')}</td><td>${esc(e.by)}</td><td><b>${fmtMin(e.mins)}</b></td>
      <td>${e.billable ? `<span class="pill pill-warn">${fmtMin(e.charged)}</span>` : '—'}</td>
      <td class="mut">${esc(e.note || '')}</td></tr>`).join('')
      : '<tr><td colspan="7" class="empty">Καμία καταχώρηση</td></tr>'}</tbody></table></details>

  <details class="card"><summary class="card-h" style="cursor:pointer">Ημερολόγιο ενεργειών (${d.acts.length})
    <span class="mut" style="font-weight:600;font-size:11px;margin-left:8px">— κάθε άγγιγμα στο μητρώο</span></summary>
    <table class="tbl"><thead><tr><th>Πότε</th><th>Ποιος</th><th>Τι</th><th>Task</th></tr></thead><tbody>
    ${d.acts.length ? d.acts.map(a => `<tr data-task="${a.task}" style="cursor:pointer">
      <td>${tShort(a.at)}</td><td>${esc(a.by)}</td>
      <td>${esc(a.action)}${a.detail ? ` <span class="mut">${esc(a.detail)}</span>` : ''}</td>
      <td><span class="dot" style="background:${a.pcolor};margin-right:5px"></span>#${a.task} ${esc(a.title)}</td></tr>`).join('')
      : '<tr><td colspan="4" class="empty">Καμία ενέργεια</td></tr>'}</tbody></table></details>`;
  $$('#tRes tr[data-task], #tRes button[data-task]').forEach(r => r.onclick = e => {
    e.stopPropagation(); openTask(+r.dataset.task);
  });
  /* Ένα μόνο χρονόμετρο για όλη την οθόνη, που σβήνει όταν φύγεις από αυτήν. */
  clearInterval(R.time._t);
  if (anyRun) {
    const elapsed = r => Math.max(0, Math.floor(
      (Date.now() - new Date(String(r.startedAt).replace(' ', 'T')).getTime()) / 60000));
    const tick = () => {
      if (S.view !== 'time' || !$('#tRes')) { clearInterval(R.time._t); return; }
      $$('#tRes .t-run').forEach(el => {
        const g = el.dataset.grp;
        const mins = g
          ? d.running.reduce((sum, r) =>
              sum + (g === 'all' || (r.keys && r.keys[g] === el.dataset.key) ? elapsed(r) : 0), 0)
          : elapsed(d.running[+el.dataset.i]);
        el.textContent = fmtMin(mins);
      });
    };
    tick();
    R.time._t = setInterval(tick, 30000);
  }
  $('#tCsv').onclick = () => {
    const esc2 = v => '"' + String(v ?? '').replaceAll('"', '""') + '"';
    const rows = [['Ημερομηνία', 'Task', 'Πελάτης', 'Χειριστής', 'Λεπτά', 'Χρεώσιμο', 'Χρέωση', 'Σημείωση'].map(esc2).join(';')];
    d.entries.forEach(e => rows.push([e.at, e.title, e.client || '', e.by, e.mins, e.billable ? 'ΝΑΙ' : 'ΟΧΙ', e.charged || 0, e.note || ''].map(esc2).join(';')));
    const blob = new Blob(['\ufeff' + rows.join('\n')], {type: 'text/csv;charset=utf-8'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'time.csv'; a.click();
  };
};

/* ═════════ ΠΡΟΣΦΟΡΕΣ ═════════ */
/* Ίδιος renderer, άλλη είσοδος: «Χρόνος ομάδας» στις Αναφορές. */
/* Χωρίς reports.time ο server απαντά μόνο για σένα: η οθόνη θα έδειχνε φίλτρο που δεν φιλτράρει (05/11/2026). */
R.timeteam = function () {
  if (!cnpCan('reports.time')) { setTop('Χρόνος ομάδας'); $('#content').innerHTML = cnpDenied({message: 'Χρειάζεται «Αναφορές → Χρόνος ομάδας»'}); return; }
  return R.time();
};

R.offers = async function (arg) {
  setTop('Προσφορές', 'Τι έχουμε προτείνει, σε ποιο στάδιο, πόσα παίζονται');
  const c = $('#content');
  cnpSkel(c, skel(5, 280));
  const d = await api('offers');
  const openV = d.offers.filter(o => !d.stages.find(s => s.key === o.stage)?.closed).reduce((s, o) => s + o.value, 0);
  const won = d.offers.filter(o => o.stage === 'accepted');

  /* ── Κινητό: λίστα ανά στάδιο (το kanban 5 στηλών ήθελε ατέλειωτο swipe) ── */
  const MOB = matchMedia('(max-width:768px)').matches;
  const st = R.offers._st = R.offers._st || {q: '', stage: '', closed: window.CNP.cnpUiObj('grp:offers'), tab: 'pipe'};
  const norm = s => String(s || '').toLowerCase()
    .replace(/ά/g, 'α').replace(/έ/g, 'ε').replace(/ή/g, 'η').replace(/[ίϊΐ]/g, 'ι')
    .replace(/ό/g, 'ο').replace(/[ύϋΰ]/g, 'υ').replace(/ώ/g, 'ω').replace(/ς/g, 'σ');
  const hit = o => !st.q || norm([o.title, o.clientName, o.quote ? 'Q' + o.quote : ''].join(' ')).includes(norm(st.q));
  const shown = d.offers.filter(hit);

  /* Υπεύθυνος προσφοράς (08/12/2026): επιλογή που κρατά και ανενεργό τρέχοντα, ώστε να μην αλλάζει σιωπηλά. */
  const asgOpts = cur => (!cur || S.boot.admins.some(a => a.id === cur) ? '' : `<option value="${cur}" selected>${esc(adminName(cur))}</option>`)
    + S.boot.admins.map(a => `<option value="${a.id}"${a.id === cur ? ' selected' : ''}>${esc(a.name)}</option>`).join('');
  const oChips = (o, sg) => `
    ${o.kind === 'pharmacyone' ? '<span class="pill pill-ph">PharmacyOne</span>' : ''}
    ${o.kind === 'pbx' ? '<span class="pill pill-pbx">Τηλ. κέντρο</span>' : ''}
    ${o.clientName ? `<span>${I.user} ${esc(o.clientName)}</span>` : ''}
    ${o.value > 0 ? `<b style="color:var(--ink)">${fmtEur(o.value)}</b>` : ''}
    ${o.quote ? `<span class="pill pill-info">Q${o.quote}</span>` : ''}
    ${o.expected ? `<span class="${o.expected < today() && !sg.closed ? 'pill pill-bad' : ''}">${I.cal} ${dShort(o.expected)}</span>` : ''}
    ${o.assignee ? `<span title="Υπεύθυνος">→ ${esc(String(adminName(o.assignee) || '').split(' ')[0])}</span>` : ''}`;

  const listMob = () => (shown.length ? '' : `<div class="card"><div class="empty" style="padding:44px 20px">
      <div class="big">${I.doc}</div>
      <b style="color:var(--ink);font-size:15px">${d.offers.length ? 'Καμία προσφορά με αυτά τα φίλτρα' : 'Καμία προσφορά ακόμη'}</b>
      <div class="mut" style="font-size:12.5px;margin-top:6px">${d.offers.length
        ? 'Καθάρισε την αναζήτηση ή τα φίλτρα.' : 'Ξεκίνα φτιάχνοντας την πρώτη προσφορά.'}</div>
      ${cnpCan('clients.offers.create') ? `<button class="btn btn-p" id="newOffer2" style="margin-top:14px">${I.plus} Νέα προσφορά</button>` : ''}</div></div>`)
    + d.stages.map(sg => {
      const list = shown.filter(o => o.stage === sg.key);
      const sum = list.reduce((s, o) => s + o.value, 0);
      if (st.stage !== '' && st.stage !== sg.key) { return ''; }
      if (!list.length && st.stage === '') { return ''; }
      return `<div class="card kb-group">
        <div class="card-h kb-ghead" data-ostage="${sg.key}">
          <span class="kb-gbar" style="background:${sg.color}"></span>${esc(sg.title)}
          <span class="kb-n">${list.length}</span>
          ${sum > 0 ? `<span class="mut" style="font-size:11px;margin-left:6px">${fmtEur(sum)}</span>` : ''}
          <span style="flex:1"></span><span class="kb-gchev ${st.closed[sg.key] ? '' : 'open'}">${I.chev}</span></div>
        <div class="card-b kb-gbody" ${st.closed[sg.key] ? 'style="display:none"' : ''}>
          ${list.length ? list.map(o => `<div class="kb-trow orow" data-offer="${o.id}">
              <span class="kb-dot" style="background:${sg.color}"></span>
              <b>${esc(o.title)}</b>
              <span class="kb-sum-meta">${oChips(o, sg)}</span></div>`).join('')
            : '<div class="mut" style="font-size:12.5px;padding:4px 2px">Καμία προσφορά σε αυτό το στάδιο.</div>'}
        </div></div>`;
    }).join('');

  /* Παρακολούθηση: η ζωή της προσφοράς μετά την αποστολή — πόσο περιμένουμε,
     αν απάντησαν, πότε ξαναχτυπάμε. Το kanban δείχνει στάδιο, όχι χρόνο. */
  const trackList = () => {
    const rank = o => {
      if (o.followupIn !== null && o.followupIn <= 0) { return 0; }            // follow-up σήμερα/χθες
      if (o.reply === null && o.waitDays !== null && o.waitDays >= 7) { return 1; }
      if (o.validIn !== null && o.validIn >= 0 && o.validIn <= 7 && !o.reply) { return 2; }
      if (o.reply === null && o.sentAt) { return 3; }
      if (!o.sentAt) { return 4; }
      return 5;
    };
    const rows = shown.slice().sort((a, b) => rank(a) - rank(b)
      || (b.waitDays || 0) - (a.waitDays || 0));
    const th = t => `<th style="text-align:left;padding:8px 12px;font-size:11px;text-transform:uppercase;color:var(--mut)">${t}</th>`;
    const dLbl = (n, past, future) => n === 0 ? 'σήμερα' : (n < 0 ? Math.abs(n) + ' ημ. ' + past : future + ' ' + n + ' ημ.');
    const replyPill = o => {
      if (o.reply === 'yes') { return '<span class="pill pill-ok">απάντησαν: ναι</span>'; }
      if (o.reply === 'no') { return '<span class="pill pill-bad">απάντησαν: όχι</span>'; }
      if (o.reply === 'thinking') { return '<span class="pill pill-warn">το σκέφτονται</span>'; }
      if (!o.sentAt) { return '<span class="mut">δεν στάλθηκε</span>'; }
      return `<span class="pill pill-warn">αναμονή ${o.waitDays} ημ.</span>`;
    };
    return `<div class="card">
      <div class="card-h">${I.clock} Παρακολούθηση προσφορών
        <span class="mut" style="font-weight:600;font-size:11.5px">— πρώτα όσες θέλουν κίνηση σήμερα</span></div>
      <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;min-width:900px">
        <thead><tr style="border-bottom:1px solid var(--line)">
          ${th('Προσφορά')}${th('Πελάτης')}${th('Υπεύθυνος')}${th('Αξία')}${th('Στάλθηκε')}${th('Απάντηση')}${th('Follow-up')}${th('Ισχύς')}${th('')}
        </tr></thead><tbody>
        ${rows.map(o => `<tr style="border-top:1px solid var(--line)">
          <td style="padding:8px 12px"><b class="lb-title" data-offer="${o.id}">${esc(o.title)}</b>
            ${o.quote ? `<span class="pill pill-info" style="margin-left:5px">Q${o.quote}</span>` : ''}
            <div class="mut" style="font-size:10.5px;margin-top:2px">
              ${o.leadName ? `<span data-goleadof="${o.lead}" style="cursor:pointer;color:var(--brand)">από lead: ${esc(o.leadName)}</span>` : ''}
              ${o.project ? `${o.leadName ? ' · ' : ''}<span data-goprojof="${o.project}" style="cursor:pointer;color:var(--brand)">→ έργο</span>` : ''}
            </div></td>
          <td style="padding:8px 12px">${esc(o.clientName || '—')}</td>
          <td style="padding:8px 12px">${cnpCan('clients.offers.edit')
            ? `<select class="inp" data-oasg="${o.id}" style="padding:4px 6px;font-size:12px;min-width:120px"><option value="">—</option>${asgOpts(o.assignee)}</select>`
            : esc(o.assignee ? adminName(o.assignee) : '—')}</td>
          <td style="padding:8px 12px;white-space:nowrap">${o.value > 0 ? fmtEur(o.value) : '<span class="mut">—</span>'}</td>
          <td style="padding:8px 12px;white-space:nowrap">${o.sentAt ? esc(dFull(o.sentAt)) : '<span class="mut">—</span>'}</td>
          <td style="padding:8px 12px">${replyPill(o)}</td>
          <td style="padding:8px 12px;white-space:nowrap">${o.followup
            ? `<span style="color:${o.followupIn <= 0 ? 'var(--bad)' : (o.followupIn <= 2 ? 'var(--warn)' : 'inherit')};font-weight:700">${esc(dLbl(o.followupIn, 'πριν', 'σε'))}</span>
               ${o.followupNote ? `<div class="mut" style="font-size:10.5px">${esc(o.followupNote)}</div>` : ''}`
            : '<span class="mut">—</span>'}</td>
          <td style="padding:8px 12px;white-space:nowrap">${o.validIn === null ? '<span class="mut">—</span>'
            : `<span style="color:${o.validIn < 0 ? 'var(--mut)' : (o.validIn <= 7 ? 'var(--warn)' : 'inherit')}">${esc(dLbl(o.validIn, 'έληξε', 'σε'))}</span>`}</td>
          <td style="padding:8px 12px;text-align:right"><button class="btn btn-sm btn-o" data-otrack="${o.id}">Καταγραφή</button></td>
        </tr>`).join('')}
        </tbody></table></div>
      ${rows.length ? '' : '<div class="empty" style="padding:34px">Καμία προσφορά</div>'}</div>`;
  };

  const listDesk = () => `<div class="kb" style="min-height:calc(100vh - 290px)">
    ${d.stages.map(sg => {
      const list = shown.filter(o => o.stage === sg.key);
      const sum = list.reduce((s, o) => s + o.value, 0);
      return `<div class="kb-col ocol" data-stage="${sg.key}">
        <div class="kb-h" style="border-color:${sg.color}">${esc(sg.title)}<span class="kb-n">${list.length}</span></div>
        ${sum > 0 ? `<div class="mut" style="padding:5px 15px;font-size:11px;font-weight:700">${fmtEur(sum)}</div>` : ''}
        <div class="kb-cards">${list.map(o => `
          <div class="tcard ocard" data-offer="${o.id}">
            <div class="tcard-t">${esc(o.title)}</div>
            <div class="tcard-m">${oChips(o, sg)}</div></div>`).join('')}</div></div>`;
    }).join('')}
  </div>`;

  c.innerHTML = `
  <div class="fbar">
    ${fChip('Αναζήτηση', `<input class="fchip-s" id="ofQ" value="${esc(st.q)}"
      placeholder="τίτλο, πελάτη, αριθμό quote…" style="width:250px">`, !!st.q, '')}
    <span class="fbar-sp"></span>
    <span class="fbar-note">${I.doc} <b>${fmtEur(openV)}</b> ανοιχτές · ${I.trophy} <b>${won.length}</b> κερδισμένες (${fmtEur(won.reduce((s, o) => s + o.value, 0))})</span>
    ${cnpCan('clients.offers.create') ? `<button class="fchip" id="newPharm" title="Κοστολόγηση PharmacyOne — γεννά κανονική προσφορά στο κύκλωμα">${I.doc} PharmacyOne</button>
    <button class="fchip" id="newPbx" title="Κοστολόγηση τηλεφωνικού κέντρου 3CX / Yeastar — γεννά κανονική προσφορά στο κύκλωμα">${I.phone} Τηλ. κέντρο</button>
    <button class="fchip fchip-go" id="newOffer">${I.plus} Νέα προσφορά</button>` : ''}
  </div>
  <div class="fchips">
    <button class="kb-chip${st.tab === 'pipe' ? ' on' : ''}" data-otab="pipe">${I.board} Pipeline</button>
    <button class="kb-chip${st.tab === 'track' ? ' on' : ''}" data-otab="track">${I.clock} Παρακολούθηση</button>
  </div>
  ${MOB && st.tab === 'pipe' ? `<div class="fchips">
    <button class="kb-chip${st.stage === '' ? ' on' : ''}" data-ofstage="">Όλες <b>${shown.length}</b></button>
    ${d.stages.map(sg => { const n = shown.filter(o => o.stage === sg.key).length;
      return `<button class="kb-chip${st.stage === sg.key ? ' on' : ''}" data-ofstage="${sg.key}" style="--kc:${sg.color}">
        <span class="kb-dot" style="background:${sg.color}"></span>${esc(sg.title)} <b>${n}</b></button>`; }).join('')}
  </div>` : ''}
  ${st.tab === 'track' ? trackList() : (MOB ? listMob() : listDesk())}`;

  $$('[data-otab]').forEach(b => b.onclick = () => { st.tab = b.dataset.otab; R.offers(); });
  $$('[data-otrack]').forEach(b => b.onclick = () => openTrack(d.offers.find(o => o.id === +b.dataset.otrack)));
  $$('[data-goleadof]').forEach(b => b.onclick = e => { e.stopPropagation(); go('crm'); });
  $$('[data-goprojof]').forEach(b => b.onclick = e => { e.stopPropagation(); go('board', +b.dataset.goprojof); });
  $$('.lb-title[data-offer]').forEach(b => b.onclick = () => openOffer(d.offers.find(o => o.id === +b.dataset.offer), d));
  const no1 = $('#newOffer'); if (no1) { no1.onclick = () => openOffer(null, d); }
  const npm = $('#newPharm'); if (npm) { npm.onclick = () => window.openPharmacy(0, null); }
  const npx = $('#newPbx'); if (npx) { npx.onclick = () => window.openPbx(0, null); }
  const no2 = $('#newOffer2'); if (no2) { no2.onclick = () => openOffer(null, d); }
  let oqt;
  cnpSearch('ofQ', v => { st.q = v; return R.offers(); }, 300);
  $$('[data-ofstage]').forEach(b => b.onclick = () => { st.stage = b.dataset.ofstage; R.offers(); });
  $$('.kb-ghead[data-ostage]').forEach(h => h.onclick = () => {
    const k = h.dataset.ostage; st.closed[k] = !st.closed[k];
    h.nextElementSibling.style.display = st.closed[k] ? 'none' : '';
    h.querySelector('.kb-gchev').classList.toggle('open', !st.closed[k]);
  });
  $$('.orow[data-offer]').forEach(r => r.onclick = () => openOffer(d.offers.find(o => o.id === +r.dataset.offer), d));
  $$('[data-oasg]').forEach(s => s.onchange = async () => {
    const r = await api('offer_assign', {offer: +s.dataset.oasg, assignee: +s.value || 0}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); } else { toast('Ο υπεύθυνος άλλαξε — ενημερώθηκε'); }
    R.offers();
  });
  /* #/offers/<id> (ειδοποίηση ανάθεσης, «Η μέρα μου») → ανοίγει την προσφορά (08/12/2026). */
  if (arg && /^\d+$/.test(String(arg))) {
    const oo = d.offers.find(x => x.id === +arg);
    if (oo) { openOffer(oo, d); } else { toast('Η προσφορά δεν βρέθηκε ή δεν σου είναι ορατή', true); }
  }
  if (!MOB && !R.offers._dnd) {
    R.offers._dnd = 1;
    dnd('.ocard', '.ocol', async (card, col) => {
      const r = await api('move_offer', {offer: +card.dataset.offer, stage: col.dataset.stage}).catch(() => ({ok: 0}));
      if (r.ok) { col.querySelector('.kb-cards').appendChild(card);
        $$('.ocol').forEach(x => x.querySelector('.kb-n').textContent = x.querySelectorAll('.tcard').length);
      } else toast('Δεν επιτρέπεται', true);
    }, async el => { const dd = await api('offers'); openOffer(dd.offers.find(o => o.id === +el.dataset.offer), dd); });
  }
};
/* Καταγραφή παρακολούθησης: οι τρεις στιγμές που ξεχνιούνται — πότε έφυγε,
   τι απάντησαν, πότε ξαναχτυπάμε. Χωριστά από τη φόρμα της προσφοράς, γιατί
   γίνεται συχνά και θέλει να τελειώνει σε δέκα δευτερόλεπτα. */
function openTrack(o) {
  if (!o) { return; }
  const ovl = document.createElement('div'); ovl.className = 'ovl show';
  const d7 = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  ovl.innerHTML = `<div class="pal-box" style="margin:9vh auto 0;max-width:520px;text-align:left" onclick="event.stopPropagation()">
    <div style="padding:20px 22px">
      <h2 style="margin:0 0 4px;font-size:16px;color:var(--ink)">${esc(o.title)}</h2>
      <div class="mut" style="font-size:12px;margin-bottom:14px">${esc(o.clientName || '—')}${o.quote ? ' · Q' + o.quote : ''}</div>

      <div class="frow">
        <div><label class="lbl">Στάλθηκε στον πελάτη</label>
          <input type="date" class="inp" id="tkSent" value="${o.sentAt || ''}"></div>
        <div><label class="lbl">Απάντηση</label>
          <select class="inp" id="tkReply">
            <option value="">— καμία ακόμη —</option>
            <option value="yes" ${o.reply === 'yes' ? 'selected' : ''}>Ναι — αποδέχτηκε</option>
            <option value="thinking" ${o.reply === 'thinking' ? 'selected' : ''}>Το σκέφτεται</option>
            <option value="no" ${o.reply === 'no' ? 'selected' : ''}>Όχι — απορρίφθηκε</option>
          </select></div>
      </div>
      <div class="frow" style="margin-top:11px">
        <div><label class="lbl">Ημ. απάντησης</label>
          <input type="date" class="inp" id="tkRepl" value="${o.repliedAt || ''}"></div>
        <div><label class="lbl">Επόμενο follow-up</label>
          <input type="date" class="inp" id="tkFup" value="${o.followup || ''}"></div>
      </div>
      <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
        <button class="btn btn-sm btn-o" data-fup="${d7(2)}">σε 2 ημέρες</button>
        <button class="btn btn-sm btn-o" data-fup="${d7(7)}">σε 1 εβδομάδα</button>
        <button class="btn btn-sm btn-o" data-fup="${d7(30)}">σε 1 μήνα</button>
        ${o.followup ? '<button class="btn btn-sm btn-o" id="tkDone" style="margin-left:auto">✔ Το έκανα</button>' : ''}
      </div>
      <label class="lbl" style="margin-top:11px">Σημείωση follow-up</label>
      <input class="inp" id="tkNote" maxlength="200" value="${esc(o.followupNote || '')}" placeholder="π.χ. να ρωτήσω αν πέρασε από το ΔΣ">

      <div style="margin-top:16px;display:flex;gap:8px">
        <button class="btn btn-p" id="tkSave">Αποθήκευση</button>
        <button class="btn btn-o" id="tkX">Άκυρο</button>
      </div>

      <div style="margin-top:18px;border-top:1px solid var(--line);padding-top:14px">
        <div class="lbl" style="margin-bottom:7px">${I.chat} Επικοινωνίες</div>
        <div style="display:flex;gap:7px;flex-wrap:wrap">
          <select class="inp" id="tkIKind" style="width:120px">
            <option value="call">Τηλέφωνο</option><option value="email">Email</option>
            <option value="meeting">Συνάντηση</option><option value="note">Σημείωση</option>
          </select>
          <input class="inp" id="tkISum" style="flex:1;min-width:150px" maxlength="255" placeholder="τι ειπώθηκε… (Enter)">
        </div>
        <div id="tkTl" style="margin-top:10px"><div class="mut" style="font-size:12px">Φόρτωση…</div></div>
      </div>
    </div></div>`;
  document.body.appendChild(ovl);
  const close = () => ovl.remove();
  ovl.onclick = close;
  $('#tkX', ovl).onclick = close;
  $$('[data-fup]', ovl).forEach(b => b.onclick = () => cnpSetDate($('#tkFup', ovl), b.dataset.fup));
  /* Αν δηλωθεί απάντηση χωρίς ημερομηνία, βάζουμε σήμερα — αλλιώς μένει κενή
     και δεν ξέρουμε πότε απάντησαν. */
  $('#tkReply', ovl).onchange = () => {
    if ($('#tkReply', ovl).value && !$('#tkRepl', ovl).value) { cnpSetDate($('#tkRepl', ovl), today()); }
  };
  const done = $('#tkDone', ovl);
  if (done) {
    done.onclick = async () => {
      await api('offer_track', {offer: o.id, followupDone: 1});
      toast('Καταγράφηκε'); close(); R.offers();
    };
  }
  /* Το νήμα της προσφοράς: κάθε επαφή με ημερομηνία, ώστε να θυμάσαι τι
     ειπώθηκε πριν ξαναπάρεις τηλέφωνο. */
  const kindLbl = {call: '📞', email: '✉️', meeting: '🤝', note: '📝',
    new: '🆕', sent: '📤', reply: '💬'};
  const loadTl = async () => {
    const box = $('#tkTl', ovl); if (!box) { return; }
    const t = await api('offer_timeline&offer=' + o.id).catch(() => ({events: []}));
    box.innerHTML = t.events.length ? t.events.map(e => `<div style="display:flex;gap:8px;padding:5px 0;border-bottom:1px dashed var(--line)">
      <span style="flex:none">${kindLbl[e.kind] || '•'}</span>
      <span style="flex:1;font-size:12.5px;line-height:1.45">${esc(e.text)}
        ${e.by ? `<span class="mut"> · ${esc(e.by)}</span>` : ''}
        ${e.fup ? `<span class="pill pill-warn" style="font-size:9px">follow-up ${esc(dShort(e.fup))}</span>` : ''}</span>
      <span class="mut" style="flex:none;font-size:11px">${esc(dShort(e.at))}</span></div>`).join('')
      : '<div class="mut" style="font-size:12px">Καμία επικοινωνία ακόμη.</div>';
  };
  loadTl();
  $('#tkISum', ovl).onkeydown = async e => {
    if (e.key !== 'Enter') { return; }
    const v = e.target.value.trim(); if (!v) { return; }
    e.target.value = '';
    await api('interaction', {offer: o.id, kind: $('#tkIKind', ovl).value, summary: v});
    loadTl();
  };

  $('#tkSave', ovl).onclick = async () => {
    await api('offer_track', {offer: o.id,
      sent: $('#tkSent', ovl).value || null, replied: $('#tkRepl', ovl).value || null,
      reply: $('#tkReply', ovl).value || null, followup: $('#tkFup', ovl).value || null,
      followupNote: $('#tkNote', ovl).value});
    toast('Αποθηκεύτηκε ✓'); close(); R.offers();
  };
}

/* Νήμα σχολίων/ερωτήσεων προσφοράς (ομάδα ↔ πελάτης). Κοινό — το καλεί και ο
   κοστολογητής PharmacyOne (views7) μέσω window.CNP. Η απάντηση φεύγει και email. */
async function openOfferComments(offerId) {
  const ov = document.createElement('div'); ov.className = 'ovl show'; ov.style.zIndex = '60';
  ov.innerHTML = `<div class="pal-box ai-box" onclick="event.stopPropagation()">
    <div class="ai-h"><b>💬 Ερωτήσεις &amp; σχόλια πελάτη</b>
      <span class="mut" style="font-size:11.5px">η απάντηση φεύγει και με email στον πελάτη</span></div>
    <div class="ai-b"><div id="ocList" style="max-height:46vh;overflow:auto">Φόρτωση…</div></div>
    <div class="ai-f" style="flex-direction:column;align-items:stretch;gap:8px">
      <textarea class="inp" id="ocBody" rows="3" placeholder="Απάντηση προς τον πελάτη…"></textarea>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button class="btn btn-o" id="ocX">Κλείσιμο</button>
        <button class="btn btn-p" id="ocSend">✉ Απάντηση</button></div>
    </div></div>`;
  document.body.appendChild(ov);
  const q = s => ov.querySelector(s);
  const onEsc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const close = () => { ov.remove(); document.removeEventListener('keydown', onEsc, true);
    if (window.R && window.R.offers && S.view === 'offers') { window.R.offers(); } };
  document.addEventListener('keydown', onEsc, true);
  ov.onclick = close; q('#ocX').onclick = close;
  const load = async () => {
    const r = await api('offer_comments&offer=' + offerId).catch(e => ({err: e && e.message}));
    if (r.err) { q('#ocList').innerHTML = '<div class="mut">' + esc(r.err) + '</div>'; return; }
    q('#ocList').innerHTML = (r.comments && r.comments.length)
      ? r.comments.map(c => `<div style="margin-bottom:9px;padding:8px 11px;border-radius:9px;background:${c.mine ? '#eef7ee' : '#f4f6f9'}">
          <div style="font-size:11.5px;color:#6b7a90"><b>${esc(c.who)}</b> · ${esc(tShort(c.at))}${c.byType === 'client' ? ' <span class="pill pill-warn" style="font-size:9px">πελάτης</span>' : ''}</div>
          <div style="margin-top:2px;white-space:pre-wrap">${esc(c.body)}</div></div>`).join('')
      : '<div class="mut">Καμία ερώτηση ακόμη.</div>';
    q('#ocList').scrollTop = q('#ocList').scrollHeight;
  };
  q('#ocSend').onclick = async () => {
    const body = q('#ocBody').value.trim(); if (!body) { return; }
    const btn = q('#ocSend'); btn.disabled = true; btn.textContent = 'Αποστολή…';
    const r = await api('offer_comment_add', {offer: offerId, body}).catch(e => ({err: e && e.message}));
    btn.disabled = false; btn.textContent = '✉ Απάντηση';
    if (r.err) { toast(r.err, true); return; }
    q('#ocBody').value = ''; toast(r.emailed ? 'Η απάντηση στάλθηκε (+email)' : 'Η απάντηση καταχωρήθηκε'); load();
  };
  load();
}
window.CNP.openOfferComments = openOfferComments;
/* Νέα προσφορά ΓΙΑ μια εργασία (από την καρτέλα της ή από αίτημα συναδέλφου):
   ανοίγει τη σωστή φόρμα με τον πελάτη έτοιμο και, στην αποθήκευση, δένεται με την εργασία. */
window.CNP.newOfferFor = async function ({client, name, task, kind}) {
  if (!cnpCan('clients.offers.create')) { toast('Νέα προσφορά δημιουργούν μόνο εξουσιοδοτημένοι χειριστές', true); return; }
  kind = kind || 'plain';
  if (kind === 'pharmacyone' && window.openPharmacy) { window.openPharmacy(0, {client, name, task}); return; }
  if (kind === 'pbx' && window.openPbx) { window.openPbx(0, {client, name, task}); return; }
  const od = await api('offers').catch(() => null); if (!od) { toast('Σφάλμα', true); return; }
  openOffer._task = task || 0;
  openOffer(null, od);
  const ci = $('#oClientId'), cn = $('#oClient'); if (ci && client) { ci.value = client; } if (cn && name) { cn.value = name; }
};
/* Άνοιγμα υπάρχουσας προσφοράς με το id της (η καρτέλα εργασίας δεν έχει τη λίστα). */
window.CNP.openOfferById = async function (id) {
  const od = await api('offers').catch(() => null); if (!od) { toast('Σφάλμα', true); return; }
  const o = od.offers.find(x => x.id === +id); if (!o) { toast('Η προσφορά δεν βρέθηκε', true); return; }
  openOffer(o, od);
};

function openOffer(o, d) {
  if (!o && !cnpCan('clients.offers.create')) { toast('Νέα προσφορά δημιουργούν μόνο εξουσιοδοτημένοι χειριστές', true); return; }
  /* Η προσφορά PharmacyOne γεννήθηκε από τον κοστολογητή· εκεί επιστρέφει κιόλας,
     αλλιώς η επόμενη αποθήκευση θα έσβηνε το ποσό που βγήκε από τους υπολογισμούς. */
  if (o && o.kind === 'pharmacyone' && window.openPharmacy) { window.openPharmacy(o.id, null); return; }
  if (o && o.kind === 'pbx' && window.openPbx) { window.openPbx(o.id, null); return; }
  closeDrawer();
  const isNew = !o; o = o || {stage: 'new'};
  const ovl = document.createElement('div'); ovl.className = 'ovl';   // κλικ έξω ΔΕΝ κλείνει
  const dr = document.createElement('div'); dr.className = 'drawer';
  dr.innerHTML = `
  <div class="drawer-h"><h2>${isNew ? 'Νέα προσφορά' : esc(o.title)}</h2><button class="drawer-x" id="dX">✕</button></div>
  <div class="drawer-b">
    <div class="card"><div class="card-b">
      <label class="lbl">Τίτλος</label><input class="inp" id="oTitle" value="${esc(o.title || '')}">
      <div class="frow" style="margin-top:11px">
        <div><label class="lbl">Πελάτης</label><input class="inp" id="oClient" placeholder="αναζήτηση…" value="${esc(o.clientName || '')}" list="oCliL" autocomplete="off">
          <datalist id="oCliL"></datalist><input type="hidden" id="oClientId" value="${o.client || ''}"></div>
        <div><label class="lbl">Ποσό € (αν δεν έχει Quote)</label><input class="inp" id="oAmount" type="number" step="0.01" value="${o.amount ?? ''}"></div>
        <div><label class="lbl">Στάδιο</label><select class="inp" id="oStage">
          ${d.stages.map(s => `<option value="${s.key}" ${s.key === o.stage ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}</select></div>
        <div><label class="lbl">Αναμ. κλείσιμο</label><input type="date" class="inp" id="oExp" value="${o.expected || ''}"></div>
        <div><label class="lbl">Υπεύθυνος</label><select class="inp" id="oAsg">${(() => { const cur = isNew ? S.boot.me.id : (o.assignee || 0);
          return (cur ? '' : '<option value="" selected>—</option>') + (!cur || S.boot.admins.some(a => a.id === cur) ? '' : `<option value="${cur}" selected>${esc(adminName(cur))}</option>`)
            + S.boot.admins.map(a => `<option value="${a.id}"${a.id === cur ? ' selected' : ''}>${esc(a.name)}</option>`).join(''); })()}</select></div>
      </div>
      <label class="lbl" style="margin-top:11px">Σημειώσεις</label>
      ${rteHtml('oDescr', o.descr || '', 'Τι περιλαμβάνει η προσφορά…', {min: 120})}
      <div style="margin-top:13px;display:flex;gap:9px;flex-wrap:wrap;align-items:center"><button class="btn btn-p" id="oSave">Αποθήκευση</button>
        ${!isNew && o.stage === 'accepted' && S.boot.me.full ? `<button class="btn btn-o" id="oProj">${I.rocket} Δημιουργία έργου</button>` : ''}
        ${!isNew ? '<button class="btn btn-o" id="oComments">💬 Ερωτήσεις</button>' : ''}
        ${!isNew && (cnpCan('clients.offers.delete') || (o.assignee && o.assignee === S.boot.me.id))
          ? '<button class="btn btn-danger" id="oDel" style="margin-left:auto">🗑 Διαγραφή</button>' : ''}</div>
    </div></div>
    ${!isNew ? `<div class="card"><div class="card-h">${I.fileText} WHMCS Quote</div><div class="card-b">
      ${o.quote && S.boot.me.full ? `<p>Δεμένη με το <a href="/cloudonadminpanel/quotes.php?action=manage&id=${o.quote}" target="_blank"><b>Quote #${o.quote}</b></a>
        <span class="pill pill-info">${esc(o.quoteStage || '—')}</span> — σύνολο <b>${fmtEur(o.value)}</b></p>
        <p class="mut" style="font-size:12px">Το στάδιο συγχρονίζεται αυτόματα από το Quote.</p>`
      : `<button class="btn btn-o" id="oQuote" ${o.client ? '' : 'disabled'}>+ Δημιουργία Quote από την προσφορά</button>
        ${o.client ? '' : '<div class="mut" style="font-size:12px;margin-top:6px">όρισε πελάτη πρώτα</div>'}`}
    </div></div>` : ''}
  </div>`;
  document.body.append(ovl, dr);
  requestAnimationFrame(() => { ovl.classList.add('show'); dr.classList.add('show'); });
  $('#dX').onclick = () => cnpAskClose(dr);
  clientAuto('oClient', 'oCliL', 'oClientId');
  $('#oSave', dr).onclick = async () => {
    /* Άδεια φόρμα = όχι εγγραφή: πριν γεννιόταν προσφορά «Χωρίς τίτλο» (05/11/2026). */
    if (!$('#oTitle').value.trim()) { toast('Γράψε τίτλο προσφοράς', true); $('#oTitle').focus(); return; }
    const forTask = openOffer._task || 0; openOffer._task = 0;
    const r = await api('save_offer', {offer: o.id || 0, title: $('#oTitle').value, client: +$('#oClientId').value || 0,
      amount: $('#oAmount').value !== '' ? +$('#oAmount').value : null, stage: $('#oStage').value,
      expected: $('#oExp').value || null, descr: rteVal('oDescr'), task: forTask, assignee: +$('#oAsg').value || 0}).catch(e => ({err: e.message}));
    if (r.err) { openOffer._task = forTask; toast(r.err, true); return; }
    toast(forTask ? 'Αποθηκεύτηκε και δέθηκε με την εργασία #' + forTask : 'Αποθηκεύτηκε'); closeDrawer();
    if (forTask && window.CNP.openTask) { window.CNP.openTask(forTask); } else { R.offers(); }
  };
  const ocm = $('#oComments', dr); if (ocm) ocm.onclick = () => openOfferComments(o.id);
  const odl = $('#oDel', dr); if (odl) odl.onclick = async () => {
    if (!(await cnpConfirm('Να διαγραφεί οριστικά η προσφορά «' + esc(o.title || '') + '»;\nΤο τυχόν δεμένο WHMCS Quote δεν πειράζεται.', {ok: '🗑 Διαγραφή', cancel: 'Άκυρο'}))) { return; }
    const r = await api('delete_offer', {offer: o.id}).catch(e => ({err: e && e.message}));
    if (r && r.err) { toast(r.err, true); return; }
    toast('Η προσφορά διαγράφηκε'); closeDrawer(); R.offers();
  };
  const opj = $('#oProj', dr); if (opj) opj.onclick = async () => {
    const r = await api('project_from_offer', {offer: o.id}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    toast(r.existing ? 'Υπάρχει ήδη έργο για την προσφορά' : 'Το έργο δημιουργήθηκε 🚀');
    closeDrawer();
    const b = await api('boot'); S.boot = b;
    window.CNP.go('projects');
  };
  const q = $('#oQuote', dr); if (q) q.onclick = async () => {
    const r = await api('create_quote', {offer: o.id}).catch(e => ({err: e.message}));
    if (r.ok) { toast('Quote #' + r.quote + ' δημιουργήθηκε');
      if (S.boot.me.full) window.open('/cloudonadminpanel/quotes.php?action=manage&id=' + r.quote, '_blank');
      closeDrawer(); R.offers();
    } else toast(r.err || 'Σφάλμα', true);
  };
}
window.CNP.clientAuto = clientAuto;   // το χρησιμοποιεί και το R.remotebook (app.js)
window.CNP.openEvent = openEvent;    // «+ Νέο → Νέα σύσκεψη» από την πάνω μπάρα
/* Νέος πελάτης χωρίς να φύγεις από τη φόρμα. Ό,τι χρειάζεται το WHMCS και δεν
   το ξέρουμε ακόμη (διεύθυνση, ΤΚ, τηλέφωνο) μπαίνει ως placeholder — ο σκοπός
   είναι να υπάρξει η καρτέλα ώστε να κρεμαστούν lead, προσφορά και έργο. */
const NC_COUNTRIES = [['GR','Ελλάδα'],['CY','Κύπρος'],['DE','Γερμανία'],['FR','Γαλλία'],
  ['IT','Ιταλία'],['ES','Ισπανία'],['NL','Ολλανδία'],['BG','Βουλγαρία'],['RO','Ρουμανία'],
  ['GB','Ην. Βασίλειο'],['US','ΗΠΑ'],['MA','Μαρόκο'],['AE','ΗΑΕ'],['CH','Ελβετία'],['AU','Αυστραλία']];

function openNewClient(prefill, onDone) {
  const ovl = document.createElement('div'); ovl.className = 'ovl show'; ovl.style.zIndex = 320;
  ovl.innerHTML = `<div class="pal-box" style="margin:8vh auto 0;max-width:600px;max-height:86vh;overflow:auto" onclick="event.stopPropagation()">
    <div style="padding:20px 22px">
      <b style="font-size:15.5px;color:var(--ink)">${I.user} Νέος πελάτης</b>
      <div class="mut" style="font-size:12px;margin-top:5px;line-height:1.6">
        Δημιουργείται καρτέλα στο WHMCS. Για ελληνική επιχείρηση, δώσε ΑΦΜ και αντλούμε τα στοιχεία από την ΑΑΔΕ.</div>
      <div class="td-seg" style="margin-top:12px">
        <button data-mode="gr" class="on">🇬🇷 Ελληνική επιχείρηση (ΑΦΜ)</button>
        <button data-mode="manual">Ιδιώτης / Εξωτερικό (χειροκίνητα)</button>
      </div>
      <div id="ncAfmRow" style="margin-top:12px">
        <label class="lbl">ΑΦΜ</label>
        <div style="display:flex;gap:8px">
          <input class="inp" id="ncAfm" maxlength="9" inputmode="numeric" placeholder="9 ψηφία" style="flex:1">
          <button class="btn btn-o" id="ncAade">Άντληση ΑΑΔΕ</button>
        </div>
        <div id="ncAfmSt" class="mut" style="font-size:11.5px;margin-top:5px"></div>
      </div>
      <label class="lbl" style="margin-top:12px">Επωνυμία ή ονοματεπώνυμο</label>
      <input class="inp" id="ncComp" value="${esc(prefill || '')}" placeholder="π.χ. ΠΑΠΑΔΟΠΟΥΛΟΣ ΑΕ">
      <div class="frow" style="margin-top:11px">
        <div><label class="lbl">Όνομα επαφής</label><input class="inp" id="ncFirst" placeholder="προαιρετικό"></div>
        <div><label class="lbl">Επώνυμο επαφής</label><input class="inp" id="ncLast" placeholder="προαιρετικό"></div>
        <div><label class="lbl">Email</label><input class="inp" id="ncMail" type="email" placeholder="για πύλη/κωδικούς: υποχρεωτικό"></div>
        <div><label class="lbl">Τηλέφωνο</label><input class="inp" id="ncPhone" placeholder="προαιρετικό"></div>
      </div>
      <div class="frow" style="margin-top:11px">
        <div style="flex:2"><label class="lbl">Διεύθυνση</label><input class="inp" id="ncAddr" placeholder="οδός & αριθμός"></div>
        <div><label class="lbl">Πόλη</label><input class="inp" id="ncCity"></div>
        <div><label class="lbl">ΤΚ</label><input class="inp" id="ncZip"></div>
        <div id="ncDoyWrap"><label class="lbl">ΔΟΥ</label><input class="inp" id="ncDoy"></div>
        <div id="ncCountryWrap" style="display:none"><label class="lbl">Χώρα</label>
          <select class="inp" id="ncCountry">${NC_COUNTRIES.map(c => `<option value="${c[0]}">${esc(c[1])}</option>`).join('')}</select></div>
      </div>
      <label style="display:flex;gap:8px;align-items:flex-start;margin-top:14px;cursor:pointer;font-size:13px">
        <input type="checkbox" id="ncPortal" style="margin-top:2px">
        <span><b>Πρόσβαση στην πύλη πελατών</b> + αυτόματη αποστολή κωδικών σύνδεσης στο email
          <span class="mut" style="display:block;font-size:11px">Ο πελάτης θα μπορεί να μπαίνει στο MyCloudOn και να βλέπει προσφορές/υπηρεσίες.</span></span>
      </label>
      <div id="ncWarn" class="mut" style="font-size:11.5px;margin-top:8px"></div>
      <div style="display:flex;gap:9px;margin-top:16px;justify-content:flex-end">
        <button class="btn btn-o" id="ncNo">Άκυρο</button>
        <button class="btn btn-p" id="ncGo">Δημιουργία & επιλογή</button></div>
    </div></div>`;
  document.body.appendChild(ovl);
  const done = () => ovl.remove();
  let mode = 'gr';
  $('#ncNo', ovl).onclick = done;
  ovl.onclick = done;
  const applyMode = () => {
    $('#ncAfmRow', ovl).style.display = mode === 'gr' ? '' : 'none';
    $('#ncDoyWrap', ovl).style.display = mode === 'gr' ? '' : 'none';
    $('#ncCountryWrap', ovl).style.display = mode === 'gr' ? 'none' : '';
  };
  $$('.td-seg [data-mode]', ovl).forEach(b => b.onclick = () => {
    mode = b.dataset.mode; $$('.td-seg [data-mode]', ovl).forEach(x => x.classList.toggle('on', x === b)); applyMode();
  });
  applyMode();
  /* ΑΑΔΕ: ΑΦΜ → στοιχεία επιχείρησης (ίδιο endpoint με register/PharmacyOne). */
  const aade = async () => {
    const afm = ($('#ncAfm', ovl).value || '').replace(/\D/g, '');
    const st = $('#ncAfmSt', ovl);
    if (afm.length !== 9) { st.textContent = 'Δώσε 9ψήφιο ΑΦΜ'; return; }
    st.textContent = 'Αναζήτηση στο μητρώο ΑΑΔΕ…';
    const r = await fetch('afm.php?afm=' + afm, {credentials: 'same-origin'}).then(x => x.json()).catch(() => null);
    if (!r || !r.ok) { st.textContent = 'ΑΑΔΕ: ' + ((r && r.error) || 'χωρίς αποτέλεσμα'); return; }
    const d = r.data || {};
    if (d.name) { $('#ncComp', ovl).value = d.name; }
    if (d.street) { $('#ncAddr', ovl).value = d.street; }
    if (d.city) { $('#ncCity', ovl).value = d.city; }
    if (d.postcode) { $('#ncZip', ovl).value = d.postcode; }
    if (d.doy) { $('#ncDoy', ovl).value = d.doy; }
    st.innerHTML = (d.active === false ? '<span style="color:var(--warn)">⚠ ανενεργό ΑΦΜ — </span>' : '✓ ')
      + esc(d.name || '') + (d.is_company ? ' <span class="mut">(επιχείρηση)</span>' : ' <span class="mut">(ιδιώτης)</span>');
  };
  $('#ncAade', ovl).onclick = aade;
  $('#ncAfm', ovl).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); aade(); } };
  const warn = () => {
    const portal = $('#ncPortal', ovl).checked, mail = $('#ncMail', ovl).value.trim();
    $('#ncWarn', ovl).innerHTML = portal && !mail
      ? '<span style="color:var(--bad)">Για την πύλη χρειάζεται πραγματικό email.</span>'
      : (!mail ? '<span style="color:var(--warn)">Χωρίς email θα μπει προσωρινό.</span>' : '');
  };
  $('#ncMail', ovl).oninput = warn; $('#ncPortal', ovl).onchange = warn; warn();
  $('#ncGo', ovl).onclick = async () => {
    const btn = $('#ncGo', ovl); btn.disabled = true;
    const r = await api('client_quick_add', {
      company: $('#ncComp', ovl).value, first: $('#ncFirst', ovl).value,
      last: $('#ncLast', ovl).value, email: $('#ncMail', ovl).value, phone: $('#ncPhone', ovl).value,
      address: $('#ncAddr', ovl).value, city: $('#ncCity', ovl).value, postcode: $('#ncZip', ovl).value,
      country: mode === 'gr' ? 'GR' : $('#ncCountry', ovl).value,
      afm: mode === 'gr' ? ($('#ncAfm', ovl).value || '').replace(/\D/g, '') : '',
      doy: mode === 'gr' ? $('#ncDoy', ovl).value : '',
      portal: $('#ncPortal', ovl).checked ? 1 : '',
    }).catch(e => ({err: e && e.message}));
    btn.disabled = false;
    if (r.err) { toast(r.err, true); return; }
    toast(`Δημιουργήθηκε ο πελάτης #${r.id}${r.placeholderEmail ? ' — συμπλήρωσε email' : ''}`);
    if (r.portal) {
      toast(r.credentialsSent ? '🔑 Στάλθηκαν οι κωδικοί πύλης στον πελάτη'
        : '⚠ Πύλη ενεργή αλλά οι κωδικοί ΔΕΝ στάλθηκαν', !r.credentialsSent);
    }
    done();
    if (onDone) { onDone(r); }
  };
  setTimeout(() => $('#ncAfm', ovl).focus(), 40);
}
window.CNP.openNewClient = openNewClient;

/* ── Επεξεργασία πελάτη (αλλαγή χαρακτηριστικών) ──────────────────────────────
   Ίδιο modal chrome με το «Νέος πελάτης». Σώζει μέσω WHMCS UpdateClient +
   custom fields (ΑΦΜ #1, ΔΟΥ #82). Έχει και «Άντληση ΑΑΔΕ» που συμπληρώνει. */
async function openEditClient(id, onDone) {
  if (!cnpCan('clients.card.edit')) { toast('Δεν έχεις δικαίωμα επεξεργασίας πελάτη', true); return; }
  const r = await api('client_get&id=' + id).catch(() => null);
  if (!r || !r.client) { toast('Δεν βρέθηκε ο πελάτης', true); return; }
  const c = r.client;
  const stOpt = {Active: 'Ενεργός', Inactive: 'Ανενεργός', Closed: 'Κλειστός'};
  const ovl = document.createElement('div'); ovl.className = 'ovl show'; ovl.style.zIndex = 320;
  ovl.innerHTML = `<div class="pal-box" style="margin:7vh auto 0;max-width:640px;max-height:88vh;overflow:auto" onclick="event.stopPropagation()">
    <div style="padding:20px 22px">
      <b style="font-size:15.5px;color:var(--ink)">${I.edit} Επεξεργασία πελάτη <span class="mut" style="font-weight:400">#${c.id}</span></b>
      <label class="lbl" style="margin-top:12px">Επωνυμία</label>
      <input class="inp" id="ecComp" value="${esc(c.company)}">
      <div class="frow" style="margin-top:11px">
        <div><label class="lbl">Όνομα επαφής</label><input class="inp" id="ecFirst" value="${esc(c.first)}"></div>
        <div><label class="lbl">Επώνυμο επαφής</label><input class="inp" id="ecLast" value="${esc(c.last)}"></div>
        <div><label class="lbl">Email</label><input class="inp" id="ecMail" type="email" value="${esc(c.email)}"
          placeholder="${c.tmpEmail ? 'λείπει — μπήκε προσωρινή διεύθυνση' : ''}">
          ${c.tmpEmail ? `<div class="mut" style="font-size:11px;margin-top:3px;color:var(--warn)">
            ⚠ Ο πελάτης δεν έχει email. Μέχρι να συμπληρωθεί κρατάμε προσωρινή διεύθυνση που δεν παραδίδεται πουθενά.</div>` : ''}</div>
        <div><label class="lbl">Τηλέφωνο</label><input class="inp" id="ecPhone" value="${esc(c.phone)}"></div>
        <div><label class="lbl">Κινητό</label><input class="inp" id="ecMob" value="${esc(c.mobile)}"></div>
        <div><label class="lbl">Κατάσταση</label><select class="inp" id="ecStatus">
          ${Object.keys(stOpt).map(s => `<option value="${s}" ${c.status === s ? 'selected' : ''}>${stOpt[s]}</option>`).join('')}</select></div>
      </div>
      <div class="frow" style="margin-top:11px">
        <div style="flex:2"><label class="lbl">Διεύθυνση</label><input class="inp" id="ecAddr" value="${esc(c.address)}"></div>
        <div><label class="lbl">Πόλη</label><input class="inp" id="ecCity" value="${esc(c.city)}"></div>
        <div><label class="lbl">ΤΚ</label><input class="inp" id="ecZip" value="${esc(c.postcode)}"></div>
        <div><label class="lbl">Χώρα</label><input class="inp" id="ecCountry" maxlength="2" value="${esc(c.country || 'GR')}"></div>
      </div>
      <div class="frow" style="margin-top:11px">
        <div style="flex:1.4"><label class="lbl">ΑΦΜ</label>
          <div style="display:flex;gap:7px"><input class="inp" id="ecAfm" inputmode="numeric" value="${esc(c.afm)}" style="flex:1">
            <button class="btn btn-o" id="ecAade" title="Άντληση στοιχείων από το μητρώο ΑΑΔΕ">${I.repeat} ΑΑΔΕ</button></div></div>
        <div><label class="lbl">ΔΟΥ</label><input class="inp" id="ecDoy" value="${esc(c.doy)}"></div>
      </div>
      <div id="ecMsg" class="mut" style="font-size:11.5px;margin-top:8px;min-height:16px"></div>
      <div style="display:flex;gap:9px;margin-top:14px;justify-content:flex-end">
        <button class="btn btn-o" id="ecNo">Άκυρο</button>
        <button class="btn btn-p" id="ecGo">${I.check || ''} Αποθήκευση αλλαγών</button></div>
    </div></div>`;
  document.body.appendChild(ovl);
  const done = () => ovl.remove();
  /* ΟΧΙ κλείσιμο με κλικ έξω: η φόρμα έχει συμπληρωμένα στοιχεία και ένα
     άστοχο κλικ τα έσβηνε όλα. Κλείνει μόνο από το «Άκυρο». */
  $('#ecNo', ovl).onclick = done;
  /* ΑΑΔΕ μέσα στο modal — απλώς συμπληρώνει τα πεδία, ο χρήστης πατά Αποθήκευση. */
  const aade = async () => {
    const afm = ($('#ecAfm', ovl).value || '').replace(/\D/g, '');
    const msg = $('#ecMsg', ovl);
    if (afm.length !== 9) { msg.textContent = 'Δώσε έγκυρο 9ψήφιο ΑΦΜ'; return; }
    msg.textContent = 'Αναζήτηση στο μητρώο ΑΑΔΕ…';
    const a = await fetch('afm.php?afm=' + afm, {credentials: 'same-origin'}).then(x => x.json()).catch(() => null);
    if (!a || !a.ok) { msg.textContent = 'ΑΑΔΕ: ' + ((a && a.error) || 'χωρίς αποτέλεσμα'); return; }
    const dd = a.data || {};
    if (dd.name) { $('#ecComp', ovl).value = dd.name; }
    if (dd.street) { $('#ecAddr', ovl).value = dd.street; }
    if (dd.city) { $('#ecCity', ovl).value = dd.city; }
    if (dd.postcode) { $('#ecZip', ovl).value = dd.postcode; }
    if (dd.doy) { $('#ecDoy', ovl).value = dd.doy; }
    msg.innerHTML = (dd.active === false ? '<span style="color:var(--warn)">⚠ ανενεργό ΑΦΜ — </span>' : '✓ ')
      + esc(dd.name || '') + ' — πάτησε <b>Αποθήκευση</b> για να καταχωρηθούν';
  };
  $('#ecAade', ovl).onclick = aade;
  $('#ecAfm', ovl).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); aade(); } };
  $('#ecGo', ovl).onclick = async () => {
    const btn = $('#ecGo', ovl); btn.disabled = true;
    const res = await api('client_update', {id,
      company: $('#ecComp', ovl).value, first: $('#ecFirst', ovl).value, last: $('#ecLast', ovl).value,
      email: $('#ecMail', ovl).value, phone: $('#ecPhone', ovl).value, mobile: $('#ecMob', ovl).value,
      address: $('#ecAddr', ovl).value, city: $('#ecCity', ovl).value, postcode: $('#ecZip', ovl).value,
      country: $('#ecCountry', ovl).value, afm: $('#ecAfm', ovl).value, doy: $('#ecDoy', ovl).value,
      status: $('#ecStatus', ovl).value}).catch(e => ({err: e && e.message}));
    btn.disabled = false;
    if (res && res.err) { $('#ecMsg', ovl).innerHTML = '<span style="color:var(--bad)">' + esc(res.err) + '</span>'; return; }
    toast('Ο πελάτης ενημερώθηκε'); done(); if (onDone) { onDone(res); }
  };
  setTimeout(() => $('#ecComp', ovl).focus(), 40);
}
window.CNP.openEditClient = openEditClient;

/* ── Αυτόματη ενημέρωση πελάτη από το μητρώο ΑΑΔΕ (με επιβεβαίωση αλλαγών) ── */
async function clientAadeSync(id, afm, curName, onDone) {
  if (!cnpCan('clients.card.edit')) { toast('Δεν έχεις δικαίωμα επεξεργασίας πελάτη', true); return; }
  let a = (afm || '').replace(/\D/g, '');
  if (a.length !== 9) {
    const cg = await api('client_get&id=' + id).catch(() => null);
    a = ((cg && cg.client && cg.client.afm) || '').replace(/\D/g, '');
  }
  if (a.length !== 9) {
    a = (prompt('ΑΦΜ πελάτη (9 ψηφία) για άντληση από ΑΑΔΕ:', '') || '').replace(/\D/g, '');
    if (a.length !== 9) { if (a) { toast('Μη έγκυρο ΑΦΜ', true); } return; }
  }
  toast('Άντληση από ΑΑΔΕ…');
  const r = await fetch('afm.php?afm=' + a, {credentials: 'same-origin'}).then(x => x.json()).catch(() => null);
  if (!r || !r.ok || !r.data) { toast('ΑΑΔΕ: ' + ((r && r.error) || 'χωρίς αποτέλεσμα'), true); return; }
  const dd = r.data;
  const ch = [];
  if (dd.name) { ch.push('• Επωνυμία: ' + dd.name); }
  if (dd.street) { ch.push('• Διεύθυνση: ' + dd.street); }
  if (dd.city) { ch.push('• Πόλη: ' + dd.city); }
  if (dd.postcode) { ch.push('• ΤΚ: ' + dd.postcode); }
  if (dd.doy) { ch.push('• ΔΟΥ: ' + dd.doy); }
  if (!ch.length) { toast('Το μητρώο δεν επέστρεψε στοιχεία', true); return; }
  const ok = await cnpConfirm('Ενημέρωση του πελάτη «' + esc(curName || ('#' + id)) + '» από το μητρώο ΑΑΔΕ;\n\n' + ch.join('\n'),
    {ok: I.repeat + ' Ενημέρωση', cancel: 'Άκυρο'});
  if (!ok) { return; }
  const res = await api('client_update', {id, afm: a,
    company: dd.name || undefined, address: dd.street || undefined,
    city: dd.city || undefined, postcode: dd.postcode || undefined, doy: dd.doy || undefined})
    .catch(e => ({err: e && e.message}));
  if (res && res.err) { toast(res.err, true); return; }
  toast('✓ Ο πελάτης ενημερώθηκε από ΑΑΔΕ');
  if (onDone) { onDone(res); }
}
window.CNP.clientAadeSync = clientAadeSync;

/* ── ΛΙΣΤΑ ΠΕΛΑΤΩΝ: όλοι (ενεργοί/ανενεργοί/κλειστοί), αναζήτηση, ομαδοποίηση
   ανά κατάσταση, μετρήσεις, και ⋯ ενέργειες ανά πελάτη (έργο/task/προσφορά/
   κλήση/παράπονο/επεξεργασία/ΑΑΔΕ). ── */
R.clientlist = async function () {
  setTop('Λίστα πελατών', 'Ποιον ψάχνω, σε τι κατάσταση είναι, τι μπορώ να κάνω γι' + "'" + 'αυτόν');
  const c = $('#content');
  /* Προεπιλογή: μόνο ΕΝΕΡΓΟΙ πελάτες. Ο χρήστης αλλάζει tab (Όλοι/Ανενεργοί/
     Κλειστοί) για να δει/ψάξει και τους υπόλοιπους. */
  const st = R.clientlist._st = R.clientlist._st || {q: '', status: 'Active', page: 1};
  /* Το κέλυφος (πεδίο αναζήτησης + φίλτρα) ΔΕΝ ξαναχτίζεται σε κάθε αναζήτηση.
     Πριν, κάθε γράμμα γκρέμιζε το #content: το input καταστρεφόταν, η εστίαση
     χανόταν και τα επόμενα γράμματα πήγαιναν στο κενό. Έμοιαζε με «κόλλημα»,
     ήταν αναδόμηση 320ms πάνω στο χέρι του χειριστή. */
  const live = !!($('#clQ') && $('#clRes'));
  if (!live) { cnpSkel(c, skel(6, 84)); }
  /* Οι απαντήσεις γυρίζουν εκτός σειράς: κρατάμε μόνο την πιο πρόσφατη. */
  const seq = (R.clientlist._seq = (R.clientlist._seq || 0) + 1);
  const d = await api('clients&status=' + encodeURIComponent(st.status) + '&q=' + encodeURIComponent(st.q) + '&page=' + st.page).catch(() => null);
  if (seq !== R.clientlist._seq) { return; }          // ήρθε παλιά απάντηση — αγνόησέ τη
  if (!d) {
    const box = $('#clRes') || c;
    box.innerHTML = '<div class="card"><div class="empty" style="padding:40px">Σφάλμα φόρτωσης</div></div>';
    return;
  }
  const rows = d.clients;
  const stTabs = [['', 'Όλοι', d.counts.all], ['Active', 'Ενεργοί', d.counts.Active],
    ['Inactive', 'Ανενεργοί', d.counts.Inactive], ['Closed', 'Κλειστοί', d.counts.Closed]];
  const stPill = s => s === 'Active' ? 'pill-ok' : s === 'Closed' ? 'pill-bad' : 'pill-mut';
  const stLbl = s => ({Active: 'Ενεργός', Inactive: 'Ανενεργός', Closed: 'Κλειστός'}[s] || s);
  const ini = n => (n || '?').trim().split(/\s+/).map(w => w[0] || '').slice(0, 2).join('').toUpperCase();
  const MOB = matchMedia('(max-width:768px)').matches;
  const actBtn = id => `<button class="btn btn-o btn-ico cl-act" data-clact="${id}" title="Ενέργειες">⋯</button>`;

  const head = `
    <div class="fbar">
      ${fChip('Αναζήτηση', `<input class="fchip-s" id="clQ" autocomplete="off" value="${esc(st.q)}"
        placeholder="όνομα, επωνυμία, ΑΦΜ, email, τηλέφωνο, #ID…" style="width:300px">
        <button type="button" class="fchip-x" id="clQx" title="Καθάρισε" ${st.q ? '' : 'hidden'}>✕</button>`,
        !!st.q, '')}
      <span class="fbar-sp"></span>
      <span class="fbar-note">${d.counts.all} πελάτες</span>
      ${d.canNew ? `<button class="fchip fchip-go" id="clNew">${I.plus} Νέος πελάτης</button>` : ''}
    </div>
    <div class="fchips">
      ${stTabs.map(([k, lbl, n]) => `<button class="kb-chip ${st.status === k ? 'on' : ''}" data-clst="${k}">${lbl} <span class="kb-n">${n}</span></button>`).join('')}
    </div>`;

  let body;
  if (!rows.length) {
    body = `<div class="card"><div class="empty" style="padding:44px 20px">
      <div class="big">${I.users || I.user}</div>
      <b style="color:var(--ink);font-size:15px">Κανένας πελάτης με αυτά τα φίλτρα</b>
      <div class="mut" style="font-size:12.5px;margin-top:6px">Δοκίμασε άλλη αναζήτηση ή κατάσταση.</div></div></div>`;
  } else if (MOB) {
    body = `<div class="cl-cards">${rows.map(cl => `
      <div class="card cl-card">
        <div class="cl-c-top">
          <span class="ava" style="flex:none">${esc(ini(cl.name))}</span>
          <div style="flex:1;min-width:0">
            <a href="#/client360/${cl.id}" class="cl-c-name">${esc(cl.name)}</a>
            <div class="mut" style="font-size:11.5px">#${cl.id}${cl.afm ? ' · ΑΦΜ ' + esc(cl.afm) : ''}</div></div>
          <span class="pill ${stPill(cl.status)}">${stLbl(cl.status)}</span>
        </div>
        <div class="cl-c-meta">
          ${cl.email ? `<span class="mut">${esc(cl.email)}</span>` : ''}
          ${cl.phone ? `<span class="mut">${esc(cl.phone)}</span>` : ''}</div>
        <div class="cl-c-chips">
          <span class="pill pill-info">${cl.services} υπηρ.</span>
          <span class="pill pill-mut">${cl.projects} έργα</span>
          ${cl.tickets ? `<span class="pill pill-warn">${cl.tickets} tickets</span>` : ''}
          ${cl.owedFlag ? `<span class="pill pill-bad" title="${cl.owed === null ? 'Το ποσό το βλέπει μόνο το λογιστήριο' : ''}">οφειλή${cl.owed === null ? '' : ' ' + fmtEur(cl.owed)}</span>` : ''}</div>
        <div class="cl-c-acts">
          <a class="btn btn-o btn-sm" href="#/client360/${cl.id}">${I.user} 360°</a>${actBtn(cl.id)}</div>
      </div>`).join('')}</div>`;
  } else {
    body = `<div class="card" style="padding:0;overflow:hidden">
      <div class="cl-wrap"><table class="tbl cl-table"><thead><tr>
        <th>Πελάτης</th><th>Επικοινωνία</th><th>Κατάσταση</th>
        <th class="cl-num">Υπηρ.</th><th class="cl-num">Έργα</th><th class="cl-num">Tickets</th>
        <th class="cl-num">Οφειλή</th><th></th></tr></thead><tbody>
        ${rows.map(cl => `<tr>
          <td><div class="cl-who"><span class="ava" style="flex:none">${esc(ini(cl.name))}</span>
            <div style="min-width:0"><a href="#/client360/${cl.id}" class="cl-name">${esc(cl.name)}</a>
              <div class="mut cl-sub">#${cl.id}${cl.afm ? ' · ΑΦΜ ' + esc(cl.afm) : ''}${cl.city ? ' · ' + esc(cl.city) : ''}</div></div></div></td>
          <td class="cl-contact">${cl.email ? `<div>${esc(cl.email)}</div>` : ''}${cl.phone ? `<div class="mut">${esc(cl.phone)}</div>` : (cl.email ? '' : '<span class="mut">—</span>')}</td>
          <td><span class="pill ${stPill(cl.status)}">${stLbl(cl.status)}</span></td>
          <td class="cl-num">${cl.services || '<span class="mut">—</span>'}</td>
          <td class="cl-num">${cl.projects || '<span class="mut">—</span>'}</td>
          <td class="cl-num">${cl.tickets ? `<span class="pill pill-warn">${cl.tickets}</span>` : '<span class="mut">—</span>'}</td>
          <td class="cl-num">${!cl.owedFlag ? '<span class="mut">—</span>'
            : (cl.owed === null
              ? `<span class="pill pill-bad" title="Υπάρχει ανοιχτό υπόλοιπο. Το ποσό το βλέπει μόνο όποιος έχει «Οικονομικά → Ανοιχτά υπόλοιπα».">${I.lock} οφειλή</span>`
              : `<span class="pill pill-bad">${fmtEur(cl.owed)}</span>`)}</td>
          <td class="cl-num">${actBtn(cl.id)}</td></tr>`).join('')}
      </tbody></table></div></div>`;
  }
  const pag = d.pages > 1 ? `<div class="cl-pag">
      <button class="btn btn-o btn-sm" id="clPrev" ${st.page <= 1 ? 'disabled' : ''}>← Προηγ.</button>
      <span class="mut">Σελίδα ${st.page} / ${d.pages} · ${d.total} πελάτες</span>
      <button class="btn btn-o btn-sm" id="clNext" ${st.page >= d.pages ? 'disabled' : ''}>Επόμ. →</button></div>`
    : `<div class="cl-pag mut">${d.total} πελάτες</div>`;

  if (live) {
    $('#clRes').innerHTML = body + pag;
    /* Οι μετρητές των φίλτρων αλλάζουν με το ερώτημα — ενημερώνονται επί τόπου. */
    stTabs.forEach(([k, , n2]) => {
      const btn = document.querySelector(`[data-clst="${k}"]`);
      if (btn) {
        const nb2 = btn.querySelector('.kb-n');
        if (nb2) { nb2.textContent = n2; }
        btn.classList.toggle('on', k === st.status);
      }
    });
    bindClientRows();
    return;
  }
  c.innerHTML = head + `<div id="clRes">${body + pag}</div>`;

  let qt;
  /* Το «✕» εμφανίζεται μόνο όταν υπάρχει κάτι να σβηστεί, και το πεδίο κρατά
     την εστίαση μετά — αλλιώς ο χειριστής πρέπει να ξανακλικάρει για να γράψει. */
  const clQx = () => { const x = $('#clQx'); if (x) { x.hidden = !$('#clQ').value; } };
  { const _cq = $('#clQ'); _cq.addEventListener('input', clQx); }
  cnpSearch('clQ', v => { st.q = v; st.page = 1; return R.clientlist(); }, 350);
  { const x = $('#clQx'); if (x) { x.onclick = () => {
      clearTimeout(qt);
      $('#clQ').value = ''; clQx(); $('#clQ').focus();
      st.q = ''; st.page = 1; R.clientlist();
    }; } }
  $$('[data-clst]').forEach(b => b.onclick = () => { st.status = b.dataset.clst; st.page = 1; R.clientlist(); });
  { const nb = $('#clNew'); if (nb) nb.onclick = () => openNewClient('', () => { st.page = 1; R.clientlist(); }); }
  bindClientRows();
  return;

  function bindClientRows() {
  { const pv = $('#clPrev'); if (pv) pv.onclick = () => { if (st.page > 1) { st.page--; R.clientlist(); } }; }
  { const nx = $('#clNext'); if (nx) nx.onclick = () => { if (st.page < d.pages) { st.page++; R.clientlist(); } }; }
  $$('[data-clact]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    const cl = rows.find(x => x.id === +b.dataset.clact); if (!cl) { return; }
    const items = [{icon: I.user, label: 'Άνοιγμα 360°', on: () => go('client360', cl.id)}];
    if (cnpCan('clients.card.edit')) { items.push({icon: I.edit, label: 'Επεξεργασία στοιχείων', on: () => openEditClient(cl.id, () => R.clientlist())}); }
    if (cnpCan('clients.card.edit')) { items.push({icon: I.repeat, label: 'Ενημέρωση από ΑΑΔΕ', on: () => clientAadeSync(cl.id, cl.afm, cl.name, () => R.clientlist())}); }
    if (cnpCan('projects.portfolio.edit')) { items.push({icon: I.rocket, label: 'Νέο έργο', on: () => { R.projects._pre = {client: cl.id, clientName: cl.name}; go('projects'); }}); }
    if (cnpCan('projects.board')) { items.push({icon: I.checkSquare, label: 'Νέο task', on: () => window.CNP.quickNew && window.CNP.quickNew()}); }
    if (cnpCan('clients.offers.create')) {
      items.push({icon: I.doc, label: 'Νέα προσφορά', on: async () => {
        const od = await api('offers').catch(() => null); if (!od) { toast('Σφάλμα', true); return; }
        openOffer(null, od);
        const ci = $('#oClientId'), cn = $('#oClient'); if (ci) { ci.value = cl.id; } if (cn) { cn.value = cl.name; }
      }});
      if (window.openPharmacy) { items.push({icon: I.doc, label: 'Νέα προσφορά PharmacyOne', on: () => window.openPharmacy(0, {client: cl.id, name: cl.name})}); }
      if (window.openPbx) { items.push({icon: I.phone, label: 'Νέα προσφορά τηλεφωνικού κέντρου', on: () => window.openPbx(0, {client: cl.id, name: cl.name})}); }
    }
    if (cnpCan('clients.calls')) { items.push({icon: I.phone, label: 'Καταγραφή κλήσης', on: () => window.CNP.quickCall && window.CNP.quickCall({client: cl.id, name: cl.name, phone: cl.phone})}); }
    if (cnpCan('support.complaints.edit')) { items.push({icon: I.alert, label: 'Νέο παράπονο', on: () => window.CNP.quickCx && window.CNP.quickCx({client: cl.id, name: cl.name})}); }
    items.push({icon: I.monitor, label: 'Απομακρυσμένη σύνδεση', on: () => window.CNP.startRemote && window.CNP.startRemote(cl.id, cl.name, 0, {email: cl.email || ''})});
    window.CNP.miniMenu(b, items);
  });
  }
};

/* ── Επιλογή πελάτη ────────────────────────────────────────────────────────
   Το `<datalist>` δέχεται και ελεύθερο κείμενο: αν ο χρήστης έγραφε όνομα
   χωρίς να επιλέξει, το id έμενε κενό και η εγγραφή αποθηκευόταν σιωπηλά
   χωρίς πελάτη. Εδώ η τιμή ορίζεται ΜΟΝΟ με επιλογή από τη λίστα — γραφή
   χωρίς επιλογή δεν παράγει ποτέ πελάτη, και φαίνεται ότι δεν παράγει.
   Ίδια υπογραφή με πριν, ώστε να διορθωθούν και τα έξι σημεία που την καλούν. */
function clientAuto(inpId, listId, hidId, statusId) {
  const inp = $('#' + inpId), hid = $('#' + hidId);
  if (!inp || !hid || inp.dataset.cpick) return;
  inp.dataset.cpick = '1';
  const dl = listId ? $('#' + listId) : null;
  if (dl) dl.remove();                      // το datalist ήταν η αιτία
  inp.removeAttribute('list');
  inp.setAttribute('autocomplete', 'off');
  inp.setAttribute('role', 'combobox');
  inp.setAttribute('aria-expanded', 'false');
  const stEl = statusId ? $('#' + statusId) : null;

  const wrap = document.createElement('div');
  wrap.className = 'cpick';
  inp.parentNode.insertBefore(wrap, inp);
  wrap.appendChild(inp);
  const panel = document.createElement('div');
  panel.className = 'cpick-panel';
  panel.hidden = true;
  wrap.appendChild(panel);
  const clr = document.createElement('button');
  clr.type = 'button'; clr.className = 'cpick-x'; clr.textContent = '✕';
  clr.title = 'Καθάρισε τον πελάτη'; clr.hidden = true;
  wrap.appendChild(clr);

  let rows = [], cur = -1, t, seq = 0;
  const paint = () => {
    const on = !!hid.value;
    inp.classList.toggle('cpick-ok', on);
    inp.classList.toggle('cpick-bad', !on && !!inp.value.trim());
    clr.hidden = !on;
    if (!stEl) return;
    stEl.innerHTML = on
      ? `<span style="color:var(--ok)">✓ ${esc(inp.value)}</span>`
      : (inp.value.trim()
        ? '<span style="color:var(--bad)">⚠ διάλεξε πελάτη από τη λίστα — δεν αρκεί να γράψεις το όνομα</span>'
        : '');
  };
  const close = () => { panel.hidden = true; cur = -1; inp.setAttribute('aria-expanded', 'false'); };
  const pick = i => {
    const r = rows[i]; if (!r) return;
    hid.value = String(r.id);
    inp.value = r.label || (r.name + ' (#' + r.id + ')');
    close(); paint();
    inp.dispatchEvent(new CustomEvent('cpick', {detail: r, bubbles: true}));
  };
  /* Ο πελάτης μπορεί να μην υπάρχει ακόμη — τυπικό σε lead ή προσφορά. Τον
     δημιουργούμε επί τόπου και από εκεί και πέρα κρεμιούνται όλα πάνω του. */
  const addRow = () => {
    const q = inp.value.trim();
    return `<div class="cpick-new" data-cnew="1">
      ${I.plus} Δημιουργία νέου πελάτη${q ? ` «<b>${esc(q)}</b>»` : ''}</div>`;
  };
  const draw = () => {
    if (!rows.length) {
      panel.innerHTML = '<div class="cpick-empty">Κανένας πελάτης δεν ταιριάζει</div>' + addRow();
      bindNew();
    } else {
      panel.innerHTML = rows.map((r, i) => `<div class="cpick-row ${i === cur ? 'on' : ''}" data-i="${i}">
        <b>${esc(r.name || r.label)}</b>
        <span class="mut">#${r.id}${r.email ? ' · ' + esc(r.email) : ''}</span>
        ${r.status && r.status !== 'Active' ? `<span class="pill pill-mut">${esc(r.status)}</span>` : ''}
      </div>`).join('') + addRow();
      $$('.cpick-row', panel).forEach(el =>
        el.addEventListener('mousedown', e => { e.preventDefault(); pick(+el.dataset.i); }));
      bindNew();
    }
    panel.hidden = false;
    inp.setAttribute('aria-expanded', 'true');
  };
  const bindNew = () => {
    const el = $('[data-cnew]', panel);
    if (el) { el.addEventListener('mousedown', e => { e.preventDefault(); openNewClient(inp.value.trim(), r => {
      hid.value = String(r.id); inp.value = r.label; close(); paint();
      inp.dispatchEvent(new CustomEvent('cpick', {detail: r, bubbles: true}));
    }); }); }
  };
  const search = async q => {
    const my = ++seq;
    const r = await api('client_search&q=' + encodeURIComponent(q)).catch(() => null);
    if (!r || my !== seq) return;           // αγνόησε απαντήσεις που άργησαν
    rows = r.results || []; cur = rows.length ? 0 : -1; draw();
  };

  inp.addEventListener('input', () => {
    hid.value = '';                          // γραφή = ακύρωση της επιλογής
    paint();
    clearTimeout(t);
    const q = inp.value.trim();
    if (q.length < 2) { rows = []; close(); return; }
    t = setTimeout(() => search(q), 220);
  });
  inp.addEventListener('focus', () => { if (rows.length && !hid.value) draw(); });
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (panel.hidden) { if (rows.length) draw(); return; }
      e.preventDefault();
      cur = Math.max(0, Math.min(rows.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1)));
      draw();
      const el = $('.cpick-row.on', panel); if (el) el.scrollIntoView({block: 'nearest'});
    } else if (e.key === 'Enter') {
      if (!panel.hidden && cur >= 0) { e.preventDefault(); pick(cur); }
    } else if (e.key === 'Escape') {
      close();
    }
  });
  inp.addEventListener('blur', () => setTimeout(() => {
    close();
    /* Έμεινε κείμενο χωρίς επιλογή: αν ταιριάζει σε ΑΚΡΙΒΩΣ έναν, δέσε τον
       μόνος σου· αλλιώς σβήσε το κείμενο ώστε να μη μοιάζει με επιλεγμένο. */
    if (hid.value || !inp.value.trim()) { paint(); return; }
    const q = inp.value.trim().toLowerCase();
    const hits = rows.filter(r => String(r.name || r.label).toLowerCase().startsWith(q));
    if (hits.length === 1) { hid.value = String(hits[0].id); inp.value = hits[0].label; }
    paint();
  }, 160));
  clr.addEventListener('click', () => {
    hid.value = ''; inp.value = ''; rows = []; close(); paint(); inp.focus();
  });
  paint();
}

/* ═════════ ΕΠΑΦΕΣ ═════════ */
R.contacts = async function () {
  setTop('CRM', 'Επαφές — leads & πελάτες με CRM δραστηριότητα');
  const c = $('#content');
  c.innerHTML = crmTabs('contacts') + `<div class="card" style="padding:13px 16px;display:flex;gap:9px;align-items:center;flex-wrap:wrap">
    <input class="inp" id="ctQ" placeholder="Αναζήτηση σε leads & πελάτες… (Enter)" style="max-width:340px;flex:1">
    <button class="btn btn-p" id="ctNew">${I.plus} Νέα επαφή</button></div>
    <div id="ctRes">${skel(1, 300)}</div>`;
  const crm = await api('crm');   // stages για το lead drawer
  $('#ctNew').onclick = () => openLead(null, crm);
  const load = async q => {
    const d = await api('contacts' + (q ? '&q=' + encodeURIComponent(q) : ''));
    $('#ctRes').innerHTML = `<div class="card"><div class="tw" style="overflow-x:auto"><table class="tbl"><thead><tr>
      <th>Επαφή</th><th>Κατάσταση</th><th>Τηλέφωνο</th><th>Email</th><th>Τελ. επαφή</th><th>Follow-up</th><th>Χειριστής</th></tr></thead><tbody>
      ${d.rows.length ? d.rows.map(r => `<tr data-${r.kind}="${r.id}" style="cursor:pointer">
        <td><b>${esc(r.name)}</b>${r.sub ? ` <span class="mut">${esc(r.sub)}</span>` : ''}
          <span class="pill pill-mut" style="font-size:9px;margin-left:4px">${r.kind === 'lead' ? 'lead' : 'πελάτης'}</span></td>
        <td><span class="pill" style="background:${r.color}22;color:${r.color}">${esc(r.badge)}</span></td>
        <td>${esc(r.phone || '—')}</td><td>${esc(r.email || '—')}</td>
        <td>${r.last ? dShort(r.last) : '<span class="mut">ποτέ</span>'}</td>
        <td>${r.next ? `<span class="${r.next <= today() ? 'pill pill-bad' : ''}">${I.bell} ${dShort(r.next)}</span>` : '—'}</td>
        <td>${esc(r.who || '—')}</td></tr>`).join('')
        : '<tr><td colspan="7" class="empty">Καμία επαφή ακόμη — πάτα «+ Νέα επαφή»</td></tr>'}</tbody></table></div></div>`;
    $$('#ctRes tr[data-lead]').forEach(row => row.onclick = () => {
      const l = crm.leads.find(x => x.id === +row.dataset.lead);
      if (l) openLead(l, crm); else R.contacts();
    });
    $$('#ctRes tr[data-client]').forEach(row => row.onclick = () => go('client360', +row.dataset.client));
  };
  $('#ctQ').onkeydown = e => { if (e.key === 'Enter') load(e.target.value.trim()); };
  load('');
};

/* ═════════ ΕΠΙΚΟΙΝΩΝΙΕΣ ═════════ */
R.comms = async function (arg) {
  setTop('CRM', 'Επικοινωνίες — ημερολόγιο επαφών & εκκρεμή follow-ups');
  const c = $('#content');
  cnpSkel(c, crmTabs('comms') + skel(1, 300));
  const d = await api('comms');
  const kindIco = {call: '📞', email: '✉️', meeting: '🤝', note: '📝'};
  const pending = d.pending || d.recent.filter(r => r.followup && !r.followupDone && r.followup <= today());
  /* Μία γραμμή = μία ενέργεια προς τον πελάτη, γραμμένη καθαρά (08/12/2026):
     ΤΙ (είδος) · ΠΟΙΟΣ · ΠΟΤΕ · διάρκεια — τι ειπώθηκε — τελευταία σημείωση — τι εκκρεμεί. */
  const daysAgo = s => Math.round((new Date(today()) - new Date(String(s).slice(0, 10))) / 86400000);
  const fupPill = r => {
    if (!r.followup || r.followupDone) { return ''; }
    const n = daysAgo(r.followup);
    const t = n > 0 ? 'εκπρόθεσμο ' + n + ' ημ.' : (n === 0 ? 'σήμερα' : 'σε ' + (-n) + ' ημ.');
    return `<span class="pill ${n >= 0 ? 'pill-bad' : 'pill-warn'}" title="Follow-up ${dShort(r.followup)}">${I.bell} ${t} · ${dShort(r.followup)}</span>`;
  };
  const coRow = (r, pend) => `<div class="trow co-row" data-comm="${r.id}" style="cursor:pointer;align-items:flex-start" title="Άνοιξε την επικοινωνία">
      <span style="font-size:18px;line-height:1.2">${kindIco[r.kind] || '📝'}</span>
      <div style="flex:1;min-width:0">
        <div style="display:flex;gap:7px;align-items:center;flex-wrap:wrap">
          <b style="color:var(--ink)">${r.who ? esc(r.who) : '<span class="mut">χωρίς πελάτη</span>'}</b>
          ${r.hist > 1 ? `<span class="mut" style="font-size:11px" title="όλες οι καταγεγραμμένες επαφές με αυτόν τον πελάτη">· ${r.hist} επαφές συνολικά</span>` : ''}</div>
        <div style="font-size:12px;margin-top:2px;color:var(--ink2,var(--ink))">
          <b>${esc(r.kindLbl || '')}</b>${r.dir === 'in' ? ' (εισερχόμενο)' : r.dir === 'out' ? ' (εξερχόμενο)' : ''}
          από <b>${esc(r.by || '—')}</b> · ${tShort(r.at)}${r.minutes ? ' · ' + r.minutes + '΄' : ''}</div>
        <div style="margin-top:3px">${esc(r.summary)}</div>
        ${pend && r.followupNote ? `<div style="margin-top:3px;font-size:12px"><b>Επόμενο βήμα:</b> ${esc(r.followupNote)}</div>` : ''}
        ${r.lastNote ? `<div class="mut" style="margin-top:4px;font-size:12px;border-left:3px solid var(--line);padding-left:7px">
          💬 <b>${esc(r.lastNote.by || '')}</b> ${tShort(r.lastNote.at)}: ${esc(r.lastNote.body)}${r.notes > 1 ? ` <span>(+${r.notes - 1} ακόμη)</span>` : ''}</div>` : ''}
        ${r.hasDetail ? '<div class="mut" style="font-size:11px;margin-top:3px">📄 έχει λεπτομέρειες</div>' : ''}
      </div>
      <div style="display:flex;flex-direction:column;gap:5px;align-items:flex-end;flex-shrink:0">
        ${fupPill(r)}
        ${pend ? `<button class="btn btn-sm btn-ok" data-done="${r.id}">✓ Έγινε</button>` : ''}</div>
    </div>`;
  c.innerHTML = crmTabs('comms') + `
  <div class="card"><div class="card-h">${I.phone} Καταγραφή επικοινωνίας</div>
    <div class="card-b" style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">
      <div style="flex:1;min-width:180px"><label class="lbl">Πελάτης</label>
        <input class="inp" id="coCli" list="coCliL" autocomplete="off" placeholder="ψάξε πελάτη…"><datalist id="coCliL"></datalist>
        <input type="hidden" id="coCliId"></div>
      <div><label class="lbl">Τύπος</label><select class="inp" id="coKind" style="width:140px">
        <option value="call">Τηλεφώνημα</option><option value="email">Email</option>
        <option value="meeting">Συνάντηση</option><option value="note">Σημείωση</option></select></div>
      <div style="flex:2;min-width:200px"><label class="lbl">Τι ειπώθηκε</label><input class="inp" id="coSum" placeholder="σύνοψη…"></div>
      <div><label class="lbl">Follow-up</label><input type="date" class="inp" id="coFup" style="width:150px"></div>
      <div style="flex-basis:100%"><label class="lbl">Λεπτομέρειες <span class="mut" style="font-weight:400">(προαιρετικά)</span></label>
        <textarea class="inp" id="coDet" rows="3" placeholder="ό,τι χρειάζεται να θυμόμαστε — τι ζήτησε, τι συμφωνήθηκε, τιμές, επόμενα βήματα…"></textarea></div>
      <button class="btn btn-p" id="coSave">Καταγραφή</button>
    </div></div>
  ${pending.length ? `<div class="card"><div class="card-h">${I.bell} Εκκρεμή follow-ups (${pending.length})</div>
    ${pending.map(r => coRow(r, true)).join('')}</div>` : ''}
  <div class="card"><div class="card-h">Πρόσφατες επικοινωνίες</div>
    ${d.recent.length ? d.recent.map(r => coRow(r, false)).join('') : '<div class="empty">Καμία επικοινωνία ακόμη</div>'}</div>`;
  $$('[data-done]').forEach(b => b.onclick = async e => {
    e.stopPropagation();
    await api('followup_done', {id: +b.dataset.done}); toast('Ολοκληρώθηκε'); R.comms();
  });
  $$('[data-comm]').forEach(r => r.onclick = () => openComm(+r.dataset.comm));
  /* #/comms/<id> → ανοίγει την επικοινωνία (08/12/2026). */
  if (arg && /^\d+$/.test(String(arg))) { openComm(+arg); }
  clientAuto('coCli', 'coCliL', 'coCliId');
  $('#coSave').onclick = async () => {
    const cid = +$('#coCliId').value || 0, sum = $('#coSum').value.trim();
    if (!cid) { toast('Διάλεξε πελάτη', true); return; }
    if (!sum) { toast('Γράψε τι ειπώθηκε', true); return; }
    await api('interaction', {client: cid, kind: $('#coKind').value, summary: sum, followup: $('#coFup').value || null,
      detail: $('#coDet').value.trim()});
    toast('Καταγράφηκε'); R.comms();
  };
};

/* ── Καρτέλα επικοινωνίας: όλα όσα γράφτηκαν + νήμα σημειώσεων (08/12/2026) ── */
async function openComm(id) {
  const r = await api('comm_get&id=' + id).catch(e => ({err: e.message}));
  if (r.err) { toast(r.err, true); return; }
  const m = r.comm;
  const ico = {call: '📞', email: '✉️', meeting: '🤝', note: '📝'}[m.kind] || '📝';
  const lbl = {call: 'Τηλεφώνημα', email: 'Email', meeting: 'Συνάντηση', note: 'Σημείωση'}[m.kind] || 'Επικοινωνία';
  closeDrawer();
  const ovl = document.createElement('div'); ovl.className = 'ovl';
  const dr = document.createElement('div'); dr.className = 'drawer';
  dr.innerHTML = `
  <div class="drawer-h"><h2>${ico} ${esc(m.who || '—')}</h2><button class="drawer-x" id="dX">✕</button></div>
  <div class="drawer-b">
    <div class="card"><div class="card-b">
      <div class="mut" style="font-size:12px">${lbl} · ${esc(m.by || '—')} · ${tShort(m.at)}${m.minutes ? ' · ' + m.minutes + '΄' : ''}${m.phone ? ' · ' + esc(m.phone) : ''}</div>
      ${m.lead || m.offer || m.task ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
        ${m.lead ? `<button class="btn btn-sm btn-o" id="cmLead">${I.funnel || ''} Άνοιξε το lead</button>` : ''}
        ${m.offer ? `<button class="btn btn-sm btn-o" id="cmOffer">${I.doc} Προσφορά</button>` : ''}
        ${m.task ? `<button class="btn btn-sm btn-o" id="cmTask">${I.checkSquare || ''} Εργασία #${m.task}</button>` : ''}</div>` : ''}
      <label class="lbl" style="margin-top:12px">Σύνοψη</label>
      ${m.canEdit ? `<input class="inp" id="cmSum" value="${esc(m.summary)}">` : `<div style="font-weight:700;color:var(--ink)">${esc(m.summary)}</div>`}
      <label class="lbl" style="margin-top:12px">Λεπτομέρειες</label>
      ${m.canEdit ? `<textarea class="inp" id="cmDet" rows="7" placeholder="ό,τι ειπώθηκε / συμφωνήθηκε…">${esc(m.detail)}</textarea>`
        : `<div style="white-space:pre-wrap">${m.detail ? esc(m.detail) : '<span class="mut">—</span>'}</div>`}
      <div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-top:12px">
        <div><label class="lbl">Follow-up</label><input type="date" class="inp" id="cmFup" value="${m.followup || ''}" style="width:160px" ${m.canEdit ? '' : 'disabled'}></div>
        ${m.followup && m.followupDone ? '<span class="pill pill-ok">έγινε</span>' : ''}
        ${m.canEdit ? '<button class="btn btn-p" id="cmSave" style="margin-left:auto">Αποθήκευση</button>' : ''}</div>
    </div></div>
    <div class="card"><div class="card-h">💬 Σημειώσεις <span class="kb-n" id="cmN">${r.notes.length}</span></div><div class="card-b">
      <div id="cmNotes"></div>
      <textarea class="inp" id="cmNote" rows="3" placeholder="Γράψε σημείωση — τι έγινε μετά, τι είπαμε, τι μένει…" style="margin-top:8px"></textarea>
      <div style="margin-top:8px"><button class="btn btn-p btn-sm" id="cmAdd">${I.plus} Προσθήκη σημείωσης</button></div>
    </div></div>
  </div>`;
  document.body.append(ovl, dr);
  requestAnimationFrame(() => { ovl.classList.add('show'); dr.classList.add('show'); });
  $('#dX', dr).onclick = () => closeDrawer();
  const renderNotes = list => {
    $('#cmN', dr).textContent = list.length;
    $('#cmNotes', dr).innerHTML = list.length ? list.map(n => `
      <div style="padding:8px 0;border-bottom:1px dashed var(--line)">
        <div class="mut" style="font-size:11px;display:flex;gap:6px;align-items:center"><b style="color:var(--ink)">${esc(n.by || '—')}</b> · ${tShort(n.at)}
          ${n.mine || S.boot.me.full ? `<button class="btn btn-sm btn-o" data-cmdel="${n.id}" style="margin-left:auto;color:var(--bad);padding:1px 7px">✕</button>` : ''}</div>
        <div style="white-space:pre-wrap;margin-top:3px">${esc(n.body)}</div></div>`).join('')
      : '<div class="mut" style="font-size:12px">Καμία σημείωση ακόμη.</div>';
    $$('[data-cmdel]', dr).forEach(b => b.onclick = async () => {
      if (!await cnpConfirm('Διαγραφή της σημείωσης;', {danger: true, ok: 'Διαγραφή', cancel: 'Άκυρο'})) { return; }
      const x = await api('comm_note_del', {note: +b.dataset.cmdel}).catch(e => ({err: e.message}));
      if (x.err) { toast(x.err, true); return; }
      reloadNotes();
    });
  };
  const reloadNotes = async () => {
    const x = await api('comm_get&id=' + id).catch(() => null);
    if (x) { renderNotes(x.notes); }
    if (S.view === 'comms') { R.comms(); }
  };
  renderNotes(r.notes);
  $('#cmAdd', dr).onclick = async () => {
    const v = $('#cmNote', dr).value.trim();
    if (!v) { toast('Γράψε τη σημείωση', true); $('#cmNote', dr).focus(); return; }
    const x = await api('comm_note_add', {id, body: v}).catch(e => ({err: e.message}));
    if (x.err) { toast(x.err, true); return; }
    $('#cmNote', dr).value = ''; toast('Η σημείωση προστέθηκε'); reloadNotes();
  };
  const sv = $('#cmSave', dr);
  if (sv) {
    sv.onclick = async () => {
      const sum = $('#cmSum', dr).value.trim();
      if (!sum) { toast('Η σύνοψη δεν μπορεί να μείνει κενή', true); return; }
      const x = await api('comm_save', {id, summary: sum, detail: $('#cmDet', dr).value, followup: $('#cmFup', dr).value || null}).catch(e => ({err: e.message}));
      if (x.err) { toast(x.err, true); return; }
      toast('Αποθηκεύτηκε'); if (S.view === 'comms') { R.comms(); }
    };
  }
  const bl = $('#cmLead', dr); if (bl) { bl.onclick = () => { closeDrawer(); go('crm', m.lead); }; }
  const bo = $('#cmOffer', dr); if (bo) { bo.onclick = () => { closeDrawer(); go('offers', m.offer); }; }
  const bt = $('#cmTask', dr); if (bt) { bt.onclick = () => { closeDrawer(); openTask(m.task); }; }
}

/* ═════════ ΣΤΟΧΟΙ ΠΡΟΪΟΝΤΩΝ ═════════ */
R.targets = async function (ym) {
  setTop('CRM', 'Στόχοι πωλήσεων — ανά είδος & πωλητή, με πρόοδο');
  const c = $('#content');
  cnpSkel(c, crmTabs('targets') + skel(1, 300));
  let dErr = null;
  const d = await api('targets' + (ym ? '&ym=' + ym : '')).catch(e => { dErr = e; return null; });
  if (!d) { c.innerHTML = crmTabs('targets') + cnpDenied(dErr); return; }
  R.targets._d = d;
  const [Y, M] = d.ym.split('-').map(Number);
  const mn = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'][M - 1];
  const fmtYm = (y, m) => y + '-' + String(m).padStart(2, '0');
  const col4 = pct => pct === null ? 'var(--mut)' : pct >= 100 ? 'var(--ok)' : pct >= 60 ? 'var(--brand)' : 'var(--warn)';
  const ring = (pct, cl) => {
    const r = 24, circ = 2 * Math.PI * r, off = circ * (1 - (pct || 0) / 100);
    return `<div class="su-ring"><svg width="58" height="58" viewBox="0 0 58 58">
      <circle cx="29" cy="29" r="${r}" fill="none" stroke="var(--line)" stroke-width="6"/>
      <circle cx="29" cy="29" r="${r}" fill="none" stroke="${cl}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${off}"/>
    </svg><div class="v" style="font-size:12px">${pct === null ? '—' : pct + '%'}</div></div>`;
  };
  const srcTxt = t => [t.src.lead ? t.src.lead + ' από leads' : '', t.src.manual ? t.src.manual + ' χειροκίνητα' : '',
    t.src.whmcs ? t.src.whmcs + ' από WHMCS' : ''].filter(Boolean).join(' · ');

  c.innerHTML = crmTabs('targets') + `
  <div style="display:flex;gap:11px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
    <button class="btn btn-o btn-sm" id="tgP">←</button><b style="font-size:16px;color:var(--ink)">${mn} ${Y}</b>
    ${d.ym < today().slice(0, 7) ? '<button class="btn btn-o btn-sm" id="tgN">→</button>' : ''}
    <button class="btn btn-p btn-sm" id="tgAdd" style="margin-left:auto">${I.plus} Νέος στόχος</button>
  </div>
  <div class="mut" style="font-size:12px;margin-bottom:14px">Τα είδη είναι <b>ελεύθερα</b> (π.χ. RxVision, PharmacyOne, Notion) — δεν χρειάζεται να υπάρχουν στο WHMCS.
    Οι πωλήσεις μετρούν από <b>κερδισμένα leads</b> (γραμμές προϊόντων του deal), από <b>χειροκίνητη καταχώρηση</b> και, αν το συνδέσεις, από το <b>WHMCS</b>.</div>
  <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px">
  ${d.cards.length ? d.cards.map(t => {
    const pct = t.tUnits > 0 ? Math.round(t.units / t.tUnits * 100) : null;
    const cl = col4(pct);
    return `<div class="su-proj" data-tgo="${t.item}" style="align-items:center">
      <div class="stripe" style="background:${t.color || cl}"></div>
      ${ring(pct === null ? 0 : Math.min(100, pct), cl)}
      <div class="body">
        <div class="title">${esc(t.name)}</div>
        <div class="meta">${+t.units.toFixed(2)} πωλήσεις · <b style="color:var(--ink)">${fmtEur(t.value)}</b></div>
        <div style="margin-top:6px;font-size:12px">${t.tUnits > 0 || t.tValue > 0
          ? `Στόχος: ${t.tUnits > 0 ? `<b>${+(+t.tUnits).toFixed(2)}</b> τεμ.` : ''}${t.tValue > 0 ? (t.tUnits > 0 ? ' / ' : '') + fmtEur(t.tValue) : ''} ${pct !== null ? `<span style="color:${cl};font-weight:800">${pct}%${pct >= 100 ? ' 🎉' : ''}</span>` : ''}`
          : '<span class="mut">χωρίς στόχο — κλικ για ορισμό</span>'}</div>
        ${srcTxt(t) ? `<div class="mut" style="font-size:11px;margin-top:4px">${esc(srcTxt(t))}</div>` : ''}
        ${t.people.length ? `<div class="mut" style="font-size:11px;margin-top:5px;display:inline-flex;align-items:center;gap:4px">${I.users} ${t.people.length} πωλητ${t.people.length > 1 ? 'ές' : 'ής'}</div>` : ''}
      </div></div>`;
  }).join('') : '<div class="empty" style="grid-column:1/-1;padding:34px">Κανένα είδος ακόμη — πάτα «Νέος στόχος» και γράψε π.χ. RxVision</div>'}
  </div>`;

  $('#tgP').onclick = () => R.targets(M === 1 ? fmtYm(Y - 1, 12) : fmtYm(Y, M - 1));
  const nb = $('#tgN'); if (nb) nb.onclick = () => R.targets(M === 12 ? fmtYm(Y + 1, 1) : fmtYm(Y, M + 1));
  $('#tgAdd').onclick = () => openTargetDrawer(null, d);
  $$('[data-tgo]').forEach(x => x.onclick = () => openTargetDrawer(d.cards.find(t => t.item === +x.dataset.tgo), d));
};

/* Μετά από αλλαγή: ξαναφόρτωσε τη σελίδα και ξανάνοιξε την ίδια καρτέλα (η προβολή μένει όπως ήταν). */
async function tgReopen(ym, itemId) {
  closeDrawer();
  await R.targets(ym);
  const nd = R.targets._d;
  const cc = nd && nd.cards.find(x => x.item === itemId);
  if (cc) { openTargetDrawer(cc, nd); }
}

// drill-in: στόχος είδους + ανά πωλητή + πωλήσεις μήνα + ρυθμίσεις είδους
function openTargetDrawer(card, d) {
  closeDrawer();
  const isNew = !card;
  const ovl = document.createElement('div'); ovl.className = 'ovl';   // κλικ έξω ΔΕΝ κλείνει
  const dr = document.createElement('div'); dr.className = 'drawer';
  const col4 = pct => pct === null ? 'var(--mut)' : pct >= 100 ? 'var(--ok)' : pct >= 60 ? 'var(--brand)' : 'var(--warn)';
  const bar = (pct, cl) => `<div class="bar" style="height:8px;flex:1"><span style="width:${Math.min(100, pct || 0)}%;background:${cl};display:block;height:100%;border-radius:6px"></span></div>`;
  const num = n => +(+n || 0).toFixed(2);
  const itemId = card ? card.item : 0;
  const ovPct = card && card.tUnits > 0 ? Math.round(card.units / card.tUnits * 100) : null;
  const actBy = {}; if (card) { card.people.forEach(p => actBy[p.admin] = p); }
  const tgtBy = {}; if (card) { card.people.forEach(p => { if (p.tUnits || p.tValue) tgtBy[p.admin] = p; }); }
  const srcLbl = {lead: ['Lead', 'pill-ok'], manual: ['Χειροκίνητα', 'pill-info'], whmcs: ['WHMCS', 'pill-warn']};
  const names = [...new Set([...d.cards.map(x => x.name), ...(d.suggest || [])])];
  let pids = card ? card.pids.slice() : [];
  const pName = id => { const p = d.products.find(x => x.id === id); return p ? (p.group ? p.group + ' › ' : '') + p.name : '#' + id; };
  dr.innerHTML = `
  <div class="drawer-h"><h2>${isNew ? 'Νέος στόχος' : esc(card.name)}</h2><button class="drawer-x" id="dX">✕</button></div>
  <div class="drawer-b">
    ${isNew ? `<div class="card"><div class="card-b">
      <label class="lbl">Είδος</label>
      <input class="inp" id="tgName" list="tgNameL" autocomplete="off" placeholder="γράψε ελεύθερα — π.χ. RxVision, PharmacyOne, Notion…">
      <datalist id="tgNameL">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="mut" style="font-size:11.5px;margin-top:5px">Δεν χρειάζεται να είναι προϊόν του WHMCS. Αν υπάρχει ήδη είδος με το ίδιο όνομα, χρησιμοποιείται αυτό.</div>
    </div></div>` : `<div class="card"><div class="card-b" style="display:flex;align-items:center;gap:16px">
      <div style="flex:1"><div class="mut" style="font-size:12px">Σύνολο μήνα</div>
        <div style="font-size:22px;font-weight:800;color:var(--ink)">${num(card.units)} πωλήσεις · ${fmtEur(card.value)}</div>
        ${card.tUnits > 0 ? `<div style="display:flex;align-items:center;gap:9px;margin-top:8px">${bar(ovPct, col4(ovPct))}<b style="color:${col4(ovPct)}">${ovPct}%</b></div>
          <div class="mut" style="font-size:11px;margin-top:3px">Στόχος: ${num(card.tUnits)} τεμ.${card.tValue > 0 ? ' / ' + fmtEur(card.tValue) : ''}</div>` : ''}</div>
    </div></div>`}

    <div class="card"><div class="card-h">${I.target} Εταιρικός στόχος (σύνολο)</div><div class="card-b">
      <div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap">
        <div><label class="lbl">Τεμάχια/μήνα</label><input class="inp" type="number" step="0.01" id="ovU" value="${card ? (card.tUnits || '') : ''}" style="width:120px"></div>
        <div><label class="lbl">€/μήνα</label><input class="inp" type="number" step="0.01" id="ovV" value="${card ? (card.tValue || '') : ''}" style="width:130px"></div>
        <button class="btn btn-p" id="ovSave">Αποθήκευση</button>
        ${card && (card.tUnits || card.tValue) ? `<button class="btn btn-o" id="ovDel" style="color:var(--bad)">${I.trash} Διαγραφή</button>` : ''}</div>
    </div></div>

    ${!isNew ? `<div class="card"><div class="card-h">${I.chart} Πωλήσεις μήνα <span class="kb-n">${card.sales.length}</span></div><div class="card-b">
      ${card.sales.length ? card.sales.map(x => `<div style="display:flex;gap:8px;align-items:center;padding:7px 0;border-bottom:1px dashed var(--line);flex-wrap:wrap;font-size:12.5px">
        <span class="mut" style="width:44px">${dShort(x.date)}</span>
        <span class="pill ${srcLbl[x.src][1]}">${srcLbl[x.src][0]}</span>
        <div style="flex:1;min-width:140px"><b>${esc(x.client || '—')}</b>${x.note ? ` <span class="mut">· ${esc(x.note)}</span>` : ''}
          <div class="mut" style="font-size:11px">${esc(x.sellerName || 'χωρίς πωλητή')}</div></div>
        <span style="white-space:nowrap">${num(x.units)} × · <b>${fmtEur(x.value)}</b></span>
        ${x.src === 'manual' && (x.mine || S.boot.me.full) ? `<button class="btn btn-sm btn-o" data-sdel="${x.id}" style="color:var(--bad);padding:1px 7px" title="Διαγραφή καταχώρησης">✕</button>` : ''}
      </div>`).join('') : '<div class="mut" style="font-size:12px">Καμία πώληση αυτόν τον μήνα.</div>'}
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)"><b style="font-size:12.5px">+ Καταχώρηση πώλησης</b>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:6px">
          <div><label class="lbl">Ημερομηνία</label><input type="date" class="inp" id="tsD" value="${d.ym === today().slice(0, 7) ? today() : d.ym + '-01'}" style="width:150px"></div>
          <div><label class="lbl">Πωλητής</label><select class="inp" id="tsS" style="width:160px"><option value="">—</option>${d.sellers.map(s => `<option value="${s.id}" ${s.id === S.boot.me.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
          <div><label class="lbl">Τεμ.</label><input type="number" step="0.01" class="inp" id="tsU" value="1" style="width:80px"></div>
          <div><label class="lbl">Αξία €</label><input type="number" step="0.01" class="inp" id="tsV" style="width:110px"></div>
          <div style="flex:1;min-width:170px"><label class="lbl">Πελάτης</label><input class="inp" id="tsC" list="tsCL" autocomplete="off" placeholder="ψάξε πελάτη… (προαιρετικά)"><datalist id="tsCL"></datalist><input type="hidden" id="tsCI"></div>
          <div style="flex-basis:100%;display:flex;gap:8px"><input class="inp" id="tsN" placeholder="σημείωση (προαιρετικά)" style="flex:1"><button class="btn btn-p" id="tsAdd">Καταχώρηση</button></div>
        </div></div>
    </div></div>

    <div class="card"><div class="card-h">${I.users} Στόχος ανά πωλητή <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">πωλητής = ο υπεύθυνος του lead / όποιος δηλώθηκε στην πώληση</span></div>
      <div class="card-b">
      ${d.sellers.map(s => {
        const a = actBy[s.id] || {units: 0, value: 0};
        const tg = tgtBy[s.id] || {tUnits: 0, tValue: 0};
        const pct = tg.tUnits > 0 ? Math.round(a.units / tg.tUnits * 100) : null;
        const cl = col4(pct);
        return `<div style="display:flex;align-items:center;gap:9px;padding:8px 0;border-bottom:1px solid var(--line);flex-wrap:wrap">
          <b style="width:130px;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.name)}</b>
          <input class="inp" type="number" step="0.01" data-su="${s.id}" value="${tg.tUnits || ''}" placeholder="στόχος τεμ." style="width:90px;font-size:12px" title="στόχος τεμαχίων">
          <span class="mut" style="font-size:11.5px;white-space:nowrap">έκανε <b style="color:var(--ink)">${num(a.units)}</b> · ${fmtEur(a.value)}</span>
          <div style="flex:1;min-width:80px;display:flex;align-items:center;gap:6px">${bar(pct, cl)}<span style="font-size:11px;font-weight:700;color:${cl};width:38px;text-align:right">${pct === null ? '' : pct + '%'}</span></div>
          <button class="btn btn-sm btn-o" data-susave="${s.id}" title="Αποθήκευση">${I.save}</button>
          ${tg.tUnits || tg.tValue ? `<button class="btn btn-sm btn-o" data-sudel="${s.id}" style="color:var(--bad)" title="Διαγραφή στόχου">✕</button>` : ''}</div>`;
      }).join('')}
      ${card.unattrUnits ? `<div class="mut" style="font-size:11.5px;margin-top:8px">${I.alert} <b>${num(card.unattrUnits)}</b> πωλήσεις (${fmtEur(card.unattrValue)}) χωρίς πωλητή.</div>` : ''}
    </div></div>

    <details class="card"><summary class="card-h" style="cursor:pointer">${I.gear} Ρυθμίσεις είδους</summary><div class="card-b">
      <label class="lbl">Όνομα</label><input class="inp" id="tiName" value="${esc(card.name)}">
      <label class="lbl" style="margin-top:10px">Λέξεις αναγνώρισης στα leads</label>
      <input class="inp" id="tiKw" value="${esc(card.keywords)}" placeholder="${esc(card.name)}">
      <div class="mut" style="font-size:11.5px;margin-top:4px">Με κόμμα. Μια γραμμή προϊόντος σε κερδισμένο lead μετρά εδώ όταν το όνομά της περιέχει μία από αυτές. Κενό = το όνομα του είδους.</div>
      <label class="lbl" style="margin-top:10px">Σύνδεση με προϊόντα WHMCS (προαιρετικά)</label>
      <div id="tiPids" style="display:flex;gap:6px;flex-wrap:wrap"></div>
      <select class="inp" id="tiPadd" style="margin-top:6px"><option value="">+ πρόσθεσε προϊόν WHMCS…</option>${d.products.map(p => `<option value="${p.id}">${esc(p.group ? p.group + ' › ' : '')}${esc(p.name)}</option>`).join('')}</select>
      <div style="display:flex;gap:8px;margin-top:12px"><button class="btn btn-p" id="tiSave">Αποθήκευση είδους</button>
        <button class="btn btn-o" id="tiDel" style="margin-left:auto;color:var(--bad)">${I.trash} Απόσυρση είδους</button></div>
    </div></details>` : ''}
  </div>`;
  document.body.append(ovl, dr);
  requestAnimationFrame(() => { ovl.classList.add('show'); dr.classList.add('show'); });
  $('#dX').onclick = () => cnpAskClose(dr);
  const ym = d.ym;
  const ensureItem = async () => {
    if (itemId) { return itemId; }
    const nm = ($('#tgName', dr).value || '').trim();
    if (!nm) { toast('Γράψε είδος', true); $('#tgName', dr).focus(); return 0; }
    const r = await api('target_item_save', {name: nm}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return 0; }
    return r.id;
  };
  $('#ovSave', dr).onclick = async () => {
    const id = await ensureItem(); if (!id) { return; }
    const r = await api('save_ptarget', {item: id, admin: 0, units: +$('#ovU', dr).value || 0, value: +$('#ovV', dr).value || 0}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    toast('Στόχος αποθηκεύτηκε'); tgReopen(ym, id);
  };
  const ovd = $('#ovDel', dr);
  if (ovd) ovd.onclick = async () => {
    if (!(await cnpConfirm('Διαγραφή εταιρικού στόχου για αυτό το είδος;', {danger: true, ok: I.trash + ' Διαγραφή'}))) return;
    await api('save_ptarget', {item: itemId, admin: 0, units: 0, value: 0});
    toast('Διαγράφηκε'); tgReopen(ym, itemId);
  };
  if (isNew) { return; }
  $$('[data-susave]', dr).forEach(b => b.onclick = async () => {
    const u = +$(`[data-su="${b.dataset.susave}"]`, dr).value || 0;
    await api('save_ptarget', {item: itemId, admin: +b.dataset.susave, units: u, value: 0});
    toast('Στόχος πωλητή αποθηκεύτηκε'); tgReopen(ym, itemId);
  });
  $$('[data-sudel]', dr).forEach(b => b.onclick = async () => {
    await api('save_ptarget', {item: itemId, admin: +b.dataset.sudel, units: 0, value: 0});
    toast('Στόχος πωλητή διαγράφηκε'); tgReopen(ym, itemId);
  });
  clientAuto('tsC', 'tsCL', 'tsCI');
  $('#tsAdd', dr).onclick = async () => {
    const r = await api('target_sale_save', {item: itemId, date: $('#tsD', dr).value, seller: +$('#tsS', dr).value || 0,
      units: +$('#tsU', dr).value || 0, value: +$('#tsV', dr).value || 0, client: +$('#tsCI', dr).value || 0, note: $('#tsN', dr).value}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    toast('Η πώληση καταχωρίστηκε'); tgReopen(ym, itemId);
  };
  $$('[data-sdel]', dr).forEach(b => b.onclick = async () => {
    if (!(await cnpConfirm('Διαγραφή αυτής της καταχώρησης πώλησης;', {danger: true, ok: I.trash + ' Διαγραφή'}))) return;
    const r = await api('target_sale_del', {id: +b.dataset.sdel}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    toast('Διαγράφηκε'); tgReopen(ym, itemId);
  });
  const paintPids = () => {
    $('#tiPids', dr).innerHTML = pids.length ? pids.map(id => `<span class="pill pill-info">${esc(pName(id))} <b data-pdel="${id}" style="cursor:pointer;margin-left:4px">✕</b></span>`).join('')
      : '<span class="mut" style="font-size:12px">Καμία σύνδεση — μετρούν μόνο leads & χειροκίνητες.</span>';
    $$('[data-pdel]', dr).forEach(x => x.onclick = () => { pids = pids.filter(p => p !== +x.dataset.pdel); paintPids(); });
  };
  paintPids();
  $('#tiPadd', dr).onchange = e => { const v = +e.target.value; if (v && !pids.includes(v)) { pids.push(v); paintPids(); } e.target.value = ''; };
  $('#tiSave', dr).onclick = async () => {
    const r = await api('target_item_save', {id: itemId, name: $('#tiName', dr).value, keywords: $('#tiKw', dr).value, pids}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    toast('Το είδος αποθηκεύτηκε'); tgReopen(ym, itemId);
  };
  $('#tiDel', dr).onclick = async () => {
    if (!(await cnpConfirm('Απόσυρση του είδους «' + card.name + '»; Σβήνονται οι στόχοι του· οι χειροκίνητες πωλήσεις μένουν ως ιστορικό.', {danger: true, ok: I.trash + ' Απόσυρση'}))) return;
    await api('target_item_del', {id: itemId});
    toast('Το είδος αποσύρθηκε'); closeDrawer(); R.targets(ym);
  };
}

/* Επικοινωνία πελάτη: ένα τηλέφωνο δεν φτάνει ποτέ — υπάρχει το λογιστήριο, ο
   τεχνικός, ο ιδιοκτήτης, και συχνά υποκαταστήματα με δικά τους στοιχεία. Τα
   στοιχεία του WHMCS μένουν η επίσημη έδρα· εδώ ζει η καθημερινή επικοινωνία. */
async function cnpClientContacts(box, cid) {
  if (!box) { return; }
  const canEdit = cnpCan('clients.card.edit');
  let d = null, tab = 0;                       // 0 = έδρα, αλλιώς id υποκαταστήματος
  const load = async () => {
    d = await api('client_contacts&client=' + cid).catch(() => null);
    paint();
  };
  const row = c => `<span class="c3-chip">
    <span class="c3-chip-i">${c.kind === 'email' ? '✉' : '📞'}</span>
    ${c.kind === 'email' ? `<a href="mailto:${esc(c.value)}">${esc(c.value)}</a>`
      : `<a href="tel:${esc(c.value)}">${esc(c.value)}</a>`}
    ${c.label ? `<span class="mut">· ${esc(c.label)}</span>` : ''}
    ${canEdit ? `<button type="button" class="c3-chip-x" data-cdel="${c.id}" title="Διαγραφή">✕</button>` : ''}
  </span>`;
  const paint = () => {
    if (!d) { box.innerHTML = '<div class="mut">Δεν φορτώθηκε</div>'; return; }
    const branches = d.branches || [];
    const mine = (d.contacts || []).filter(c => (c.branch || 0) === tab);
    const cur = branches.find(b => b.id === tab);
    box.innerHTML = `
      <div class="c3-tabs">
        <button type="button" class="c3-tab ${tab === 0 ? 'on' : ''}" data-tab="0">🏛 Έδρα</button>
        ${branches.map(b => `<button type="button" class="c3-tab ${tab === b.id ? 'on' : ''}" data-tab="${b.id}">
          🏪 ${esc(b.name)}${b.active ? '' : ' <span class="mut">(ανενεργό)</span>'}</button>`).join('')}
        ${canEdit ? '<button type="button" class="c3-tab c3-tab-add" id="c3BrAdd">+ Υποκατάστημα</button>' : ''}
      </div>
      <div class="c3-tabbody">
        ${tab === 0
          ? `<div class="mut" style="font-size:11.5px;margin-bottom:7px">Από το WHMCS:
              ${d.whmcs.phone ? '📞 ' + esc(d.whmcs.phone) : ''} ${d.whmcs.email ? '· ✉ ' + esc(d.whmcs.email) : ''}
              ${d.whmcs.address ? '· 📍 ' + esc(d.whmcs.address) : ''}</div>`
          : `<div class="c3-br-h">
              <div><b>${esc(cur ? cur.name : '')}</b>
                <div class="mut" style="font-size:11.5px">${esc([cur && cur.address, cur && cur.city].filter(Boolean).join(', ') || 'χωρίς διεύθυνση')}${
                  cur && cur.note ? ' · ' + esc(cur.note) : ''}</div></div>
              ${canEdit ? `<span style="margin-left:auto;display:flex;gap:6px">
                <button class="btn btn-o btn-sm" id="c3BrEdit">${I.edit} Επεξεργασία</button>
                <button class="btn btn-o btn-sm" id="c3BrDel" style="color:var(--bad)">${I.trash}</button></span>` : ''}
            </div>`}
        <div class="c3-chips">${mine.length ? mine.map(row).join('')
          : '<span class="mut" style="font-size:12px">Κανένα στοιχείο επικοινωνίας ακόμη.</span>'}</div>
        ${canEdit ? `<div class="c3-addrow">
          <select class="inp" id="c3CKind" style="width:auto"><option value="phone">📞 Τηλέφωνο</option><option value="email">✉ Email</option></select>
          <input class="inp" id="c3CVal" placeholder="τιμή…" style="min-width:170px">
          <input class="inp" id="c3CLab" placeholder="ετικέτα (λογιστήριο, τεχνικός…)" style="min-width:160px">
          <button class="btn btn-p btn-sm" id="c3CAdd">Προσθήκη</button></div>` : ''}
      </div>`;

    box.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = +b.dataset.tab; paint(); });
    box.querySelectorAll('[data-cdel]').forEach(b => b.onclick = async () => {
      if (!await cnpConfirm('Διαγραφή στοιχείου;', {danger: true})) { return; }
      await api('client_contact_del', {id: +b.dataset.cdel}); load();
    });
    const add = box.querySelector('#c3CAdd');
    if (add) { add.onclick = async () => {
      const v = box.querySelector('#c3CVal').value.trim();
      if (!v) { box.querySelector('#c3CVal').focus(); return; }
      const r = await api('client_contact_save', {client: cid, kind: box.querySelector('#c3CKind').value,
        value: v, label: box.querySelector('#c3CLab').value, branch: tab})
        .catch(e => ({err: (e && e.message) || 'σφάλμα'}));
      if (r && r.err) { toast(r.err, true); return; }
      load();
    }; }
    const brAdd = box.querySelector('#c3BrAdd');
    if (brAdd) { brAdd.onclick = () => branchDialog(null); }
    const brEd = box.querySelector('#c3BrEdit');
    if (brEd) { brEd.onclick = () => branchDialog(cur); }
    const brDel = box.querySelector('#c3BrDel');
    if (brDel) { brDel.onclick = async () => {
      if (!await cnpConfirm('Διαγραφή υποκαταστήματος; Τα στοιχεία επικοινωνίας του μένουν στην έδρα.',
        {danger: true})) { return; }
      await api('client_branch_del', {id: tab}); tab = 0; load();
    }; }
  };
  const branchDialog = async b => {
    const nm = await cnpPrompt(b ? 'Όνομα υποκαταστήματος' : 'Νέο υποκατάστημα — όνομα',
      {input: b ? b.name : '', ok: 'Αποθήκευση', placeholder: 'π.χ. Κατάστημα Γλυφάδας'});
    if (nm === null || !String(nm).trim()) { return; }
    const ad = await cnpPrompt('Διεύθυνση (προαιρετικά)',
      {input: b ? b.address : '', ok: 'Αποθήκευση', placeholder: 'οδός, αριθμός, πόλη'});
    if (ad === null) { return; }
    const r = await api('client_branch_save', {client: cid, id: b ? b.id : 0, name: nm, address: ad})
      .catch(e => ({err: (e && e.message) || 'σφάλμα'}));
    if (r && r.err) { toast(r.err, true); return; }
    if (!b && r.id) { tab = r.id; }
    load();
  };
  load();
}

/* Το δέντρο πελάτη → προϊόν → τμήμα: η ίδια ραχοκοκαλιά που έχουν tickets, έργα και
   προσφορές — εδώ φαίνεται ολόκληρη με μια ματιά. */
async function cnpClientTree(box, cid) {
  if (!box) { return; }
  const d = await api('client_tree&client=' + cid).catch(() => null);
  if (!d) { box.innerHTML = '<div class="mut">Δεν φορτώθηκε</div>'; return; }
  const bar = b => {
    const bits = [];
    if (b.ticketsOpen) { bits.push(`<span class="pill pill-bad">🎫 ${b.ticketsOpen} ανοιχτά</span>`); }
    else if (b.tickets) { bits.push(`<span class="pill pill-mut">🎫 ${b.tickets}</span>`); }
    if (b.tasksOpen) { bits.push(`<span class="pill pill-warn">🟦 ${b.tasksOpen} tasks</span>`); }
    (b.projects || []).forEach(p => {
      bits.push(`<a href="javascript:" class="pill pill-ok" data-c3pj="${p.id}">📁 ${esc(p.name)}</a>`);
    });
    return bits.join(' ') || '<span class="mut" style="font-size:11.5px">—</span>';
  };
  /* Κουτάκι αντί για ολόκληρη σειρά ανά προϊόν (28/9/2026) — με 8-9 προϊόντα η παλιά
     στοίβα έπιανε όλη την οθόνη ακόμα κι όταν το κάθε προϊόν είχε μία γραμμή δραστηριότητας.
     Ένα τμήμα πάει δίπλα στο όνομα· 2+ τμήματα μένουν από κάτω, σε μικρότερη γραμματοσειρά. */
  const block = p => {
    const depts = p.depts || [];
    const oneDept = depts.length === 1 ? depts[0] : null;
    return `<div class="c3-prod" style="border-left:3px solid ${p.color}">
    <div class="c3-prod-h"><b>${esc(p.name)}</b>${p.status !== 'active' ? '<span class="pill pill-mut">ανενεργό</span>' : ''}</div>
    <div class="mut" style="font-size:11px">${p.services ? p.services + ' υπηρεσίες'
      : (p.source === 'manual' ? 'χειροκίνητα' : 'χωρίς ενεργή υπηρεσία')}${oneDept ? ' · ' + esc(oneDept.name) : ''}</div>
    ${oneDept ? `<div class="c3-dept-b">${bar(oneDept)}</div>`
      : depts.length ? depts.map(dp => `<div class="c3-dept">
          <span class="c3-dept-n">${esc(dp.name)}</span><span class="c3-dept-b">${bar(dp)}</span></div>`).join('')
        : '<div class="mut" style="font-size:11px">καμία δραστηριότητα</div>'}
  </div>`;
  };
  box.innerHTML = (d.products.length ? d.products.map(block).join('')
      : '<div class="mut" style="font-size:12.5px">Δεν έχει δηλωμένα προϊόντα.</div>')
    + (d.orphan && d.orphan.length ? `<div class="c3-prod" style="border-left:3px solid var(--warn)">
        <div class="c3-prod-h"><b>⚠ Χωρίς προϊόν</b></div>
        <div class="mut" style="font-size:11px">δουλειά που δεν κρέμεται πουθενά — θέλει ανάθεση</div>
        ${d.orphan.map(dp => `<div class="c3-dept"><span class="c3-dept-n">${esc(dp.name)}</span>
          <span class="c3-dept-b">${bar(dp)}</span></div>`).join('')}</div>` : '')
    + (d.unmapped && d.unmapped.length ? `<div class="mut" style="font-size:11.5px;margin-top:9px;grid-column:1/-1">
        ⚠ Χρεώνονται χωρίς να ανήκουν σε προϊόν:
        ${d.unmapped.map(u => esc(u.name) + (u.n > 1 ? ' ×' + u.n : '')).join(' · ')}</div>` : '');
  box.querySelectorAll('[data-c3pj]').forEach(a => { a.onclick = () => go('board', +a.dataset.c3pj); });
}

/* ═════════ ΠΕΛΑΤΗΣ 360° ═════════ */
R.client360 = async function (cid) {
  setTop('Πελάτης 360°', 'Το πλήρες ιστορικό ενός πελάτη');
  const c = $('#content');
  c.innerHTML = `<div class="card" style="padding:13px 16px;display:flex;gap:9px;align-items:center;flex-wrap:wrap">
    <input class="inp" id="c3Q" placeholder="Πληκτρολόγησε ID, όνομα, επωνυμία ή email…" autocomplete="off" style="max-width:400px;flex:1">
    ${cnpCan('clients.new') ? `<button class="btn btn-p" id="c3New">${I.plus} Νέος πελάτης</button>` : ''}</div>
    <div id="c3Res">${cid ? '' : `<div class="empty" style="margin-top:60px"><div class="big">${I.users}</div>Γράψε πάνω το όνομα ή τον αριθμό του πελάτη — ή διάλεξε από τη <a href="#/clientlist">Λίστα πελατών</a></div>`}</div>`;
  { const nb = $('#c3New'); if (nb) nb.onclick = () => openNewClient('', r => go('client360', r.id)); }
  const typeIco = {task: '🟦', task_done: '✅', time: '⏱', time_bill: '💶', ticket: '🎫',
    sc_plus: '🔋', sc_minus: '🪫', offer: '📄', offer_won: '🏆', offer_lost: '❌', payment: '💰', contact: '💬'};
  const show = async (id, months) => {
    $('#c3Res').innerHTML = skel(4);
    const d = await api('client360&id=' + id + (months ? '&months=' + months : ''));
    let lastDay = '';
    const ini = (d.client.name || '?').trim().split(/\s+/).map(w => w[0] || '').slice(0, 2).join('').toUpperCase();
    // ── alerts: ό,τι ΠΡΕΠΕΙ να δει αμέσως ο χειριστής ──
    const alerts = [];
    if (d.owed.flag) alerts.push(['bad', '💰', d.owed.canSee ? `Ανοιχτό υπόλοιπο ${fmtEur(d.owed.amount)} · ${d.owed.count} τιμ.` : 'Έχει ανοιχτό υπόλοιπο — παρέπεμψε στο λογιστήριο']);
    if (d.sla && d.sla.enabled && d.sla.priority === 'High') alerts.push(['warn', '⚡', 'Πελάτης προτεραιότητας — SLA Υψηλή']);
    if (d.sla && d.sla.enabled && d.sla.balance <= 0) alerts.push(['bad', '🪫', 'Εξαντλημένο υπόλοιπο ωρών υποστήριξης']);
    const expSoon = (d.services || []).filter(sv => sv.status === 'Active' && sv.due && ((new Date(sv.due) - Date.now()) / 86400000) < 15);
    if (expSoon.length) alerts.push(['warn', '⏰', `${expSoon.length === 1 ? 'Υπηρεσία λήγει' : expSoon.length + ' υπηρεσίες λήγουν'} σε <15 ημέρες`]);
    if (d.summary.openTickets) alerts.push(['info', '🎫', `${d.summary.openTickets} ανοιχτ${d.summary.openTickets === 1 ? 'ό ticket' : 'ά tickets'}`]);
    $('#c3Res').innerHTML = `
    <div class="c3-hero">
      <span class="c3-hero-ava">${esc(ini)}</span>
      <div class="c3-hero-main">
        <div class="c3-hero-name">${esc(d.client.name)}</div>
        <div class="c3-hero-meta">#${d.client.id}${d.client.email ? ' · ' + esc(d.client.email) : ''}${d.client.phone ? ' · ' + esc(d.client.phone) : ''}</div>
      </div>
      <div class="c3-hero-acts">
        ${d.client.phone ? `<a class="btn btn-o btn-sm" href="tel:${esc(d.client.phone)}">${I.phone || '📞'} Κλήση</a>` : ''}
        ${cnpCan('clients.card.edit') ? `<button class="btn btn-o btn-sm" id="c3Edit">${I.edit} Επεξεργασία</button>` : ''}
        ${cnpCan('clients.card.edit') ? `<button class="btn btn-o btn-sm" id="c3Toggle"
          title="${d.client.status === 'Active' ? 'Απενεργοποίηση: ο πελάτης παύει να είναι ενεργός' : 'Ενεργοποίηση πελάτη'}"
          style="${d.client.status === 'Active' ? 'color:var(--warn)' : 'color:var(--ok)'}">
          ${d.client.status === 'Active' ? I.pause || '⏸' : I.check || '✓'} ${d.client.status === 'Active' ? 'Απενεργοποίηση' : 'Ενεργοποίηση'}</button>` : ''}
        ${cnpCan('clients.card.edit') ? `<button class="btn btn-o btn-sm" id="c3Aade" title="Αυτόματη ενημέρωση στοιχείων από το μητρώο ΑΑΔΕ">${I.repeat} Ενημέρωση ΑΑΔΕ</button>` : ''}
        <button class="btn btn-p btn-sm" id="c3Rt">${I.monitor} Remote</button>
        ${(d.full || cnpCan('projects.portfolio.edit'))
          ? `<button class="btn btn-p btn-sm" id="c3NewPjTop">${I.rocket} Νέο έργο</button>` : ''}
      </div>
    </div>
    ${alerts.length ? `<div class="c3-alerts">${alerts.map(([t, ic, txt]) => `<div class="c3-alert ${t}"><span style="font-size:16px">${ic}</span> ${txt}</div>`).join('')}</div>` : ''}
    <div class="card"><div class="card-h">${I.box} Τα προϊόντα του πελάτη
      <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">προϊόν → τμήμα → δουλειά</span></div>
      <div class="card-b" id="c3Tree"><div class="skel" style="height:70px"></div></div></div>
    <div class="card"><div class="card-h">${I.phone || '📞'} Επικοινωνία &amp; υποκαταστήματα</div>
      <div class="card-b" id="c3Contacts"><div class="skel" style="height:60px"></div></div></div>
    <div class="grid g4">
      <div class="stat info"><b>${d.summary.services}</b><small>Ενεργές υπηρεσίες</small></div>
      <div class="stat ${d.summary.openTasks ? 'info' : ''}"><b>${d.summary.openTasks}</b><small>Ανοιχτά tasks</small></div>
      <div class="stat ${d.summary.openTickets ? 'warn' : 'ok'}"><b>${d.summary.openTickets}</b><small>Ανοιχτά tickets</small></div>
      ${d.summary.scBalance !== null ? `<div class="stat ${d.summary.scBalance > 0 ? 'ok' : 'bad'}"><b>${fmtMin(d.summary.scBalance)}</b><small>Υπόλοιπο προαγοράς</small></div>` : ''}
    </div>
    <div class="grid g2" style="margin-bottom:14px">
      <div class="card"><div class="card-h">${I.rocket} Έργα του πελάτη <span class="kb-n" style="margin-left:auto">${d.projects.length}</span></div>
        <div class="card-b">
          ${d.projects.length ? `<table class="tbl"><tbody>${d.projects.map(p => `<tr>
            <td><span class="dot" style="background:${p.color};width:9px;height:9px;margin-right:7px"></span>
              <a href="#/board/${p.id}" style="font-weight:700">${esc(p.name)}</a>
              ${p.manager ? `<span class="mut" style="font-size:11px"> · ${esc(p.manager)}</span>` : ''}</td>
            <td style="width:150px"><div class="bar"><span class="ok" style="width:${p.tasks ? Math.round((p.tasks - p.open) / p.tasks * 100) : 0}%"></span></div>
              <small class="mut">${p.tasks - p.open}/${p.tasks} εργασίες</small></td>
            <td style="width:110px" class="${p.due && p.due < today() ? 'pill pill-bad' : 'mut'}">${p.due ? dShort(p.due) : '—'}</td>
          </tr>`).join('')}</tbody></table>`
            : `<div class="empty" style="padding:16px">Κανένα έργο για αυτόν τον πελάτη.
               <div class="mut" style="font-size:11.5px;margin-top:5px">Φτιάξε ένα και μοίρασε τις εργασίες του στις ομάδες.</div></div>`}
          ${(d.full || cnpCan('projects.portfolio.edit')) ? `<div style="margin-top:10px"><button class="btn btn-o btn-sm" id="c3NewPj">${I.plus} Νέο έργο για ${esc(d.client.name)}</button></div>` : ''}
        </div></div>

      ${d.openTasks.length ? `<div class="card"><div class="card-h">${I.list} Ανοιχτές εργασίες <span class="kb-n" style="margin-left:auto">${d.openTasks.length}</span></div>
        <div class="card-b"><table class="tbl"><tbody>${d.openTasks.map(t => `<tr>
          <td><a href="javascript:" data-c3task="${t.id}" style="font-weight:600">${esc(t.title)}</a>
            <div class="mut" style="font-size:11px">${esc(t.project || '—')}
              ${t.dept ? `· <a href="#/unit/${t.deptId}">${esc(t.dept)}</a>` : '<span class="pill pill-warn" style="padding:0 5px">χωρίς department</span>'}</div></td>
          <td style="width:130px">${esc(t.assignee || '—')}</td>
          <td style="width:110px" class="${t.due && t.due < today() ? 'pill pill-bad' : 'mut'}">${t.due ? dShort(t.due) : '—'}</td>
        </tr>`).join('')}</tbody></table></div></div>` : ''}

      ${d.openTicketList.length ? `<div class="card"><div class="card-h">${I.ticket} Ανοιχτά tickets <span class="kb-n" style="margin-left:auto">${d.openTicketList.length}</span></div>
        <div class="card-b"><table class="tbl"><tbody>${d.openTicketList.map(t => `<tr>
          <td><a href="#/inbox/${t.id}" style="font-weight:600">${esc(t.title)}</a>
            <div class="mut" style="font-size:11px">#${esc(String(t.tid))}${t.dept ? ' · ' + esc(t.dept) : ''}</div></td>
          <td style="width:110px"><span class="pill pill-mut">${esc(t.status)}</span></td>
          <td style="width:120px" class="mut">${t.last ? dShort(t.last) : '—'}</td>
        </tr>`).join('')}</tbody></table></div></div>` : ''}

      <div class="card"><div class="card-h">${I.box} Υπηρεσίες & προγράμματα <span class="kb-n" style="margin-left:auto">${d.services.length}</span></div>
        <div class="card-b" style="display:flex;flex-direction:column;gap:8px">
          ${d.services.length ? d.services.map(sv => {
            const days = sv.due ? Math.round((new Date(sv.due) - Date.now()) / 86400000) : null;
            return `<div class="c3-svc">
              <div style="flex:1;min-width:0"><b style="font-size:13px;color:var(--ink);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(sv.product)}</b>
                <span class="mut" style="font-size:11.5px">${esc(sv.domain || sv.ip || '—')}${d.full && sv.amount ? ' · ' + fmtEur(sv.amount) + '/' + (sv.cycle || '').slice(0, 3) : ''}</span></div>
              <div style="text-align:right;flex:none">
                <span class="pill ${sv.status === 'Active' ? 'pill-ok' : 'pill-warn'}">${sv.status === 'Active' ? 'Ενεργό' : 'Αναστολή'}</span>
                ${sv.due ? `<div class="mut" style="font-size:10.5px;margin-top:3px">λήγει ${dShort(sv.due)}${days !== null && days < 30 ? ` <b style="color:${days < 15 ? 'var(--bad)' : 'var(--warn)'}">(${days}ημ)</b>` : ''}</div>` : ''}
              </div></div>`;
          }).join('') : '<div class="empty" style="padding:20px">Καμία ενεργή υπηρεσία</div>'}
        </div></div>
      <div>
        <div class="card"><div class="card-h">${I.shield} SLA & Συμβόλαιο</div><div class="card-b">
          ${d.full ? `<div class="set-row"><b>${I.ticket} Πακέτο υποστήριξης</b>
            <select class="inp" id="c3Pk" style="width:auto;padding:5px 9px;font-size:12px">
              <option value="0">— χωρίς πακέτο —</option>
              ${d.packages.map(pk => `<option value="${pk.id}" ${pk.id === d.package ? 'selected' : ''}>${esc(pk.name)}</option>`).join('')}
            </select></div>` : (d.package ? '' : '')}
          ${d.sla ? `
            <div class="set-row"><b>Κατάσταση</b><span class="pill ${d.sla.enabled ? 'pill-ok' : 'pill-mut'}">${d.sla.enabled ? '✓ Ενεργό' : 'Ανενεργό'}${d.sla.label ? ' · ' + esc(d.sla.label) : ''}</span></div>
            <div class="set-row"><b>Προτεραιότητα</b><span class="pill ${d.sla.priority === 'High' ? 'pill-bad' : d.sla.priority === 'Medium' ? 'pill-warn' : 'pill-mut'}">${esc(d.sla.priority || '—')}</span></div>
            <div class="set-row"><b>Χρόνος απόκρισης</b><b style="font-size:13px">${esc(d.sla.response || '—')}</b></div>
            <div class="set-row"><b>Υπόλοιπο ωρών</b><span class="pill ${d.sla.balance > 0 ? 'pill-ok' : 'pill-bad'}">${fmtMin(d.sla.balance)}</span></div>
            ${d.sla.met90 !== null ? `<div class="set-row"><b>SLA επίδοση 90ημ</b><span class="pill ${d.sla.met90 >= 90 ? 'pill-ok' : 'pill-warn'}">${d.sla.met90}%</span></div>` : ''}`
            : '<div class="empty" style="padding:14px">Χωρίς συμβόλαιο υποστήριξης</div>'}
        </div></div>
        ${d.remote ? `<div class="card"><div class="card-h">${I.monitor} Remote υποστήριξη</div><div class="card-b">
          <div class="set-row"><b>Τρέχων μήνας</b><span class="pill pill-info">${fmtMin(d.remote.monthMins)}</span></div>
          <div class="set-row"><b>Τελευταίες 90 ημέρες</b><span class="mut" style="font-size:12.5px">${d.remote.sessions90} συνεδρίες · ${fmtMin(d.remote.mins90)}</span></div>
        </div></div>` : ''}
        <div class="card"><div class="card-h">${I.coin} Ανοιχτό υπόλοιπο</div><div class="card-b">
          <div class="set-row"><b>${d.owed.flag ? 'Έχει ανοιχτό υπόλοιπο' : 'Χωρίς οφειλές'}</b>
            <span class="pill ${d.owed.flag ? 'pill-bad' : 'pill-ok'}">${d.owed.flag ? (d.owed.canSee ? fmtEur(d.owed.amount) + ' · ' + d.owed.count + ' τιμ.' : 'ΝΑΙ') : '✓ ΟΧΙ'}</span></div>
          ${!d.owed.canSee && d.owed.flag ? '<div class="mut" style="font-size:11.5px">Ενημέρωσε τον πελάτη να απευθυνθεί στο λογιστήριο για λεπτομέρειες.</div>' : ''}
        </div></div>
        ${(d.client.phone || d.people.length) ? `<div class="card"><div class="card-h">${I.contact} Επικοινωνία</div><div class="card-b">
          ${d.client.phone ? `<div class="set-row"><b>Τηλέφωνο</b><a href="tel:${esc(d.client.phone)}">${esc(d.client.phone)}</a></div>` : ''}
          ${d.people.map(pp => `<div class="set-row"><div><b style="font-size:12.5px">${esc(pp.name)}</b>
            ${pp.title ? `<span class="mut" style="font-size:11px"> · ${esc(pp.title)}</span>` : ''}</div>
            <span class="mut" style="font-size:11.5px">${esc(pp.phone || pp.email || '')}</span></div>`).join('')}
        </div></div>` : ''}
      </div>
    </div>
    <div style="margin:4px 0 12px">${[3, 6, 12, 120].map(m =>
      `<button class="btn btn-sm ${m === d.months ? 'btn-p' : 'btn-o'}" data-m="${m}" style="margin-right:6px">${m === 120 ? 'όλα' : m + ' μήνες'}</button>`).join('')}</div>
    <div class="card"><div class="card-h">Ιστορικό (${d.timeline.length})</div><div class="card-b" style="max-height:560px;overflow:auto">
      ${d.timeline.map(e => {
        const day = dShort(e.ts);
        const hdr = day !== lastDay ? `<div style="font-weight:800;color:var(--ink);border-bottom:1px solid var(--line);margin:12px 0 6px;padding-bottom:3px">${day}</div>` : '';
        lastDay = day;
        return hdr + `<div style="display:flex;gap:9px;padding:4px 0;font-size:13px;align-items:baseline">
          <span>${typeIco[e.type] || '·'}</span><span style="flex:1">${esc(e.title)}
          ${e.meta ? `<span class="mut" style="font-size:11.5px"> — ${esc(e.meta)}</span>` : ''}</span></div>`;
      }).join('') || '<div class="empty">Καμία δραστηριότητα</div>'}
    </div></div>`;
    cnpClientTree($('#c3Tree'), id);
    cnpClientContacts($('#c3Contacts'), id);
    $$('#c3Res [data-m]').forEach(b => b.onclick = () => show(id, +b.dataset.m));
    $$('#c3Res [data-c3task]').forEach(a => a.onclick = () => openTask(+a.dataset.c3task));
    /* Το «Νέο έργο» υπάρχει και ψηλά στην επικεφαλίδα και μέσα στην κάρτα των έργων:
       η δεύτερη θέση είναι εκεί που το ψάχνεις όταν βλέπεις τη λίστα, η πρώτη εκεί
       που το ψάχνεις μόλις ανοίξεις τον πελάτη. Ίδια ενέργεια, ένας χειριστής. */
    const newProject = () => { R.projects._pre = {client: id, clientName: d.client.name}; go('projects'); };
    $$('#c3Res #c3NewPj, #c3Res #c3NewPjTop').forEach(b => { b.onclick = newProject; });
    const rtb = $('#c3Rt');
    if (rtb) rtb.onclick = () => window.CNP.startRemote(id, d.client.name, 0, {email: d.client.email || ''});
    const ceb = $('#c3Edit');
    if (ceb) ceb.onclick = () => openEditClient(id, () => show(id, months));
    /* Ενεργοποίηση/απενεργοποίηση με ένα κλικ — χωρίς να ανοίξει η φόρμα.
       Η απενεργοποίηση ρωτάει: είναι κατάσταση που επηρεάζει χρεώσεις και
       ορατότητα, δεν πρέπει να γίνεται από αστοχία κλικ. */
    const ctg = $('#c3Toggle');
    if (ctg) ctg.onclick = async () => {
      const on = d.client.status === 'Active';
      if (on && !await cnpConfirm(`Απενεργοποίηση του πελάτη «${d.client.name}»;`, {
        body: 'Παύει να μετράει ως ενεργός στις λίστες και τις αναφορές. Οι υπηρεσίες και τα παραστατικά του δεν αλλάζουν.',
        ok: 'Απενεργοποίηση', cancel: 'Άκυρο', danger: true})) { return; }
      const r = await api('client_update', {id, status: on ? 'Inactive' : 'Active'}).catch(e => ({err: e && e.message}));
      if (r && r.err) { toast(r.err, true); return; }
      toast(on ? 'Ο πελάτης απενεργοποιήθηκε' : 'Ο πελάτης ενεργοποιήθηκε');
      show(id, months);
    };
    const cab = $('#c3Aade');
    if (cab) cab.onclick = () => clientAadeSync(id, null, d.client.name, () => show(id, months));
    const pkSel = $('#c3Pk');
    if (pkSel) pkSel.onchange = async () => {
      await api('client_package_set', {client: id, package: +pkSel.value});
      toast('Το πακέτο του πελάτη ενημερώθηκε 🎟');
    };
  };
  // live auto-match: εμφανίζει αποτελέσματα καθώς πληκτρολογείς — επιλέγεις με κλικ (ή Enter για το 1ο)
  let c3t;
  const liveSearch = async q => {
    const d = await api('client360&q=' + encodeURIComponent(q)).catch(() => null);
    if (!d || $('#c3Q').value.trim() !== q) return;   // αγνόησε παλιά/άκυρα responses
    const matches = d.client ? [d.client] : (d.matches || []);
    $('#c3Res').innerHTML = matches.length ? `<div class="card" style="margin-top:2px;overflow:hidden">${matches.map(m =>
      `<div class="trow" data-c="${m.id}" style="gap:10px"><span class="ava" style="flex:none">${esc((m.name || '?').trim().split(/\s+/).map(w => w[0] || '').slice(0, 2).join('').toUpperCase())}</span>
        <div style="flex:1;min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.name)}</b>
        <span class="mut" style="font-size:11.5px">#${m.id}${m.email ? ' · ' + esc(m.email) : ''}</span></div></div>`).join('')}</div>`
      : '<div class="empty" style="padding:22px">Δεν βρέθηκε πελάτης</div>';
    // (το click χειρίζεται με delegation στο #c3Res → δεν χάνεται σε re-render)
  };
  const pick = id => { clearTimeout(c3t); const q = $('#c3Q'); if (q) q.blur(); show(id); };
  $('#c3Res').onclick = e => { const row = e.target.closest('[data-c]'); if (row) pick(+row.dataset.c); };
  $('#c3Q').oninput = e => {
    clearTimeout(c3t);
    const q = e.target.value.trim();
    if (q.length < 2) { $('#c3Res').innerHTML = ''; return; }
    c3t = setTimeout(() => liveSearch(q), 250);
  };
  $('#c3Q').onkeydown = e => { if (e.key === 'Enter') { const first = $('#c3Res [data-c]'); if (first) pick(+first.dataset.c); } };
  if (cid) show(+cid);
};

/* ═════════ ΚΕΡΔΟΦΟΡΙΑ ═════════ */
/* ── Συμφωνία πληρωμών ─────────────────────────────────────────────────────
   Ένας λογαριασμός PayPal μπορεί να πληρώνει πολλούς πελάτες WHMCS, και ένας
   πελάτης να πληρώνεται από πολλά πρόσωπα. Χειροκίνητα η αντιστοίχιση παίρνει
   ώρες· εδώ γίνεται με μία αναζήτηση. ------------------------------------ */
R.paytrace = async function () {
  setTop('Συμφωνία πληρωμών', 'Πού πήγε κάθε είσπραξη — σε ποιον πελάτη και σε ποιο παραστατικό');
  const c = $('#content');
  if (!cnpCan('finance.paytrace')) { c.innerHTML = cnpDenied({message: 'Χρειάζεται «Οικονομικά → Συμφωνία πληρωμών»'}); return; }
  const st = R.paytrace._s = R.paytrace._s || {q: ''};
  // Ορίζεται ΠΡΙΝ από κάθε χρήση: οι έλεγχοι τρέχουν νωρίς και χωρίς αυτό
  // πέφτουν σε «Cannot access before initialization».
  const money = v => (v || 0).toFixed(2).replace('.', ',') + ' €';

  const form = `
    <div class="fbar">
      ${fChip('Αναζήτηση', `<input class="fchip-s" id="ptQ" value="${esc(st.q)}"
        placeholder="email πληρωτή, transaction ID, ποσό ή όνομα…" style="width:280px">`, !!st.q, '')}
      ${fChip('Από', `<input type="date" class="fchip-s" id="ptFrom" value="${esc(st.from || '')}">`, !!st.from, '')}
      ${fChip('Έως', `<input type="date" class="fchip-s" id="ptTo" value="${esc(st.to || '')}">`, !!st.to, '')}
      <button class="fchip fchip-go" id="ptGo">${I.search || ''} Αναζήτηση</button>
      <span class="fbar-sp"></span>
      <button class="fchip" id="ptCsv" title="Κατέβασμα για το λογιστήριο">${I.download || '⤓'} CSV</button>
      <button class="fchip" id="ptCsvAll" title="Όλες οι εισπράξεις, ανεξάρτητα από αναζήτηση">⤓ Όλα</button>
    </div>
    <div class="mut" style="font-size:11.5px;line-height:1.5;margin-bottom:12px">
      Ψάχνει σε όλους τους πελάτες μαζί — και μέσα στα IPN των gateway, εκεί όπου ζει το email του πληρωτή.
      Το «Ποσό παραστατικού» είναι η <b>πραγματική αξία</b>: το WHMCS αποθηκεύει στη θέση του το υπόλοιπο
      μετά την πίστωση, γι' αυτό αλλού φαίνεται 0. Η <b>«Υπερπληρωμή πήγε σε»</b> δείχνει πού πήγε το πλεόνασμα.
    </div>`;

  const auditBox = '<div id="ptAudit"><div class="skel" style="height:120px;margin-bottom:12px"></div></div>';

  if (!st.q) {
    c.innerHTML = form + auditBox;
    bind();
    audit();
    return;
  }

  cnpSkel(c, form + auditBox + skel(3));
  // ΟΧΙ audit() εδώ: θα έτρεχε παράλληλα με την αναζήτηση και όποιο απαντούσε
  // δεύτερο θα έσβηνε το αποτέλεσμα του άλλου. Καλείται αφού χτιστεί η σελίδα.
  const d = await api('pay_trace', {q: st.q}).catch(e => ({err: e.message}));
  if (d.err || !d.rows) {
    c.innerHTML = form + auditBox + `<div class="empty" style="margin-top:30px">${esc(d.err || 'Καμία εγγραφή.')}</div>`;
    bind(); audit();
    return;
  }
  if (!d.rows.length) {
    c.innerHTML = form + auditBox + `<div class="empty" style="margin-top:30px">Καμία πληρωμή δεν ταιριάζει με «${esc(st.q)}».</div>`;
    bind(); audit();
    return;
  }


  c.innerHTML = form + auditBox + `
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px">
      <div class="card" style="padding:13px 15px;flex:1;min-width:150px">
        <div class="mut" style="font-size:11.5px;text-transform:uppercase;font-weight:700">Πληρωμές</div>
        <div style="font-size:25px;font-weight:800">${d.rows.length}</div></div>
      <div class="card" style="padding:13px 15px;flex:1;min-width:150px">
        <div class="mut" style="font-size:11.5px;text-transform:uppercase;font-weight:700">Σύνολο</div>
        <div style="font-size:25px;font-weight:800;color:var(--brand)">${money(d.total)}</div></div>
      <div class="card" style="padding:13px 15px;flex:2;min-width:220px">
        <div class="mut" style="font-size:11.5px;text-transform:uppercase;font-weight:700;margin-bottom:5px">Ανά πελάτη</div>
        ${d.byClient.map(b => `<div style="display:flex;gap:8px;font-size:12.5px;margin-bottom:2px;align-items:center">
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(b.client)}</span>
          <span class="mut">${b.n}×</span><b>${money(b.sum)}</b>
          ${b.id ? `<button class="btn btn-p" data-stmt="${b.id}" style="padding:4px 12px;font-size:12px;font-weight:700;white-space:nowrap">${I.fileText || '▤'} Καρτέλα</button>` : ''}</div>`).join('')}
      </div>
    </div>

    <div class="card" style="padding:0;overflow:hidden">
      <div style="overflow-x:auto">
      <table style="width:100%;border-collapse:collapse;font-size:13px;min-width:900px">
        <thead><tr style="background:var(--bg2)">
          ${['Ημερομηνία','Ποσό','Πληρωτής','Τύπος','Πελάτης WHMCS','Παραστατικό','Υπερπληρωμή πήγε σε','Transaction ID']
            .map(h => `<th style="text-align:left;padding:9px 12px;font-size:11px;text-transform:uppercase;color:var(--mut)">${h}</th>`).join('')}
        </tr></thead>
        <tbody>
        ${d.rows.map(r => `<tr style="border-top:1px solid var(--line)">
          <td style="padding:8px 12px;white-space:nowrap">${esc(String(r.date).slice(0, 16))}</td>
          <td style="padding:8px 12px;font-weight:700;white-space:nowrap">${r.refunded ? `<s style="opacity:.55">${money(r.amount)}</s>` : money(r.amount)}${r.fees ? `<span class="mut" style="font-weight:400;font-size:11px"> −${money(r.fees)}</span>` : ''}${
            r.refunded ? '<div style="color:#16a26a;font-size:10.5px;font-weight:700">επιστράφηκε</div>' : ''}</td>
          <td style="padding:8px 12px">${r.payer ? esc(r.payer) : '<span class="mut">—</span>'}</td>
          <td style="padding:8px 12px"><span class="pill ${r.ptype === 'subscr_payment' ? 'pill-info' : 'pill-mut'}" style="font-size:9.5px">${
            r.ptype === 'subscr_payment' ? 'συνδρομή' : (r.ptype === 'web_accept' ? 'χειροκίνητη' : esc(r.gateway || r.kind || '—'))}</span></td>
          <td style="padding:8px 12px">${r.clientId
            ? `<a href="/cloudonadminpanel/clientssummary.php?userid=${r.clientId}" target="_blank" style="color:var(--brand)">${esc(r.client)}</a>
               <div class="mut" style="font-size:11px">${esc(r.person || '')}</div>`
            : '<span class="mut">—</span>'}</td>
          <td style="padding:8px 12px;white-space:nowrap">${r.invoiceId
            ? `<a href="/cloudonadminpanel/index.php/billing/invoice/${r.invoiceId}" target="_blank" style="color:var(--brand)">${esc(r.invoice || '#' + r.invoiceId)}</a>
               <div class="mut" style="font-size:11px">${r.invTotal !== null ? money(r.invTotal) + ' · ' + esc(r.invStatus || '') : ''}${
                 r.invCredit ? `<br><span style="color:var(--warn)">πίστωση ${money(r.invCredit)}</span>` : ''}</div>`
            : '<span class="mut">—</span>'}</td>
          <td style="padding:8px 12px">${
            (r.onward && r.onward.length)
              ? r.onward.map(o => `<div style="white-space:nowrap"><a href="/cloudonadminpanel/index.php/billing/invoice/${o.invoice}" target="_blank" style="color:var(--brand)">${esc(o.num)}</a>
                  <span class="mut" style="font-size:11px">${money(o.amount)}</span></div>`).join('')
              : (r.invoice ? `<span class="mut" style="font-size:11.5px">—</span>` : '<span class="mut">—</span>')}</td>
          <td style="padding:8px 12px;font-family:ui-monospace,monospace;font-size:11px">${esc(r.transid || '—')}</td>
        </tr>`).join('')}
        </tbody>
      </table></div>
    </div>
    <div id="ptStmt"></div>`;
  bind();
  audit();

  /* ── Οικονομικοί έλεγχοι ────────────────────────────────────────────────
     Τέσσερα σημεία όπου τα χρήματα διαφεύγουν χωρίς να το προσέξει κανείς.
     Κάθε πλακίδιο ανοίγει τη λίστα του. ---------------------------------- */
  async function audit() {
    if (!$('#ptAudit')) return;
    const a = await api('fin_audit', {}).catch(() => null);
    /* ΚΡΙΣΙΜΟ: ξαναβρίσκουμε το στοιχείο ΜΕΤΑ την αναμονή. Στη διαδρομή με
       αναζήτηση, το περιεχόμενο της σελίδας ξαναχτίζεται όσο περιμένουμε —
       το παλιό στοιχείο έχει αποσπαστεί και η εγγραφή σε αυτό χάνεται. */
    const host = $('#ptAudit');
    if (!host) return;
    if (!a) { host.innerHTML = ''; return; }
    const S2 = a.summary;
    const tile = (k, icon, title, sub, col) => `
      <button class="card" data-aud="${k}" style="padding:14px 16px;flex:1;min-width:190px;text-align:left;
        border:1px solid var(--line);cursor:pointer;background:var(--card)">
        <div class="mut" style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.3px">${icon} ${title}</div>
        <div style="font-size:26px;font-weight:800;color:${S2[k].n ? col : 'var(--mut)'};line-height:1.15;margin-top:3px">${S2[k].n}</div>
        <div class="mut" style="font-size:11.5px">${sub} · ${money(S2[k].sum)}</div>
      </button>`;

    host.innerHTML = `
      <div style="font-weight:700;font-size:13.5px;margin:4px 0 9px">Οικονομικοί έλεγχοι</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px">
        ${tile('mismatch', '⚖', 'Ασυμφωνία βιβλίων', 'πελάτες', 'var(--bad)')}
        ${tile('overpaid', '↑', 'Υπερπληρωμένα', 'παραστατικά', '#e0a020')}
        ${tile('zombie', '👻', 'Ζόμπι συνδρομές', 'υπηρεσίες', 'var(--bad)')}
        ${tile('debt', '€', 'Πραγματικές οφειλές', 'πελάτες', '#e0a020')}
        ${tile('legacy', '⌛', 'Πληρωμένα χωρίς αντιστοίχιση', 'παραστατικά', 'var(--mut)')}
      </div>
      <div id="ptAudList"></div>`;

    $$('[data-aud]').forEach(b => b.onclick = () => audList(b.dataset.aud));
  }

  async function audList(sec) {
    const host = $('#ptAudList');
    cnpSkel(host, '<div class="skel" style="height:180px"></div>');
    const a = await api('fin_audit', {section: sec}).catch(() => null);
    if (!a || !a.rows) { host.innerHTML = '<div class="empty">—</div>'; return; }

    const link = (id, txt) => `<a href="/cloudonadminpanel/clientssummary.php?userid=${id}" target="_blank" style="color:var(--brand)">${esc(txt)}</a>`;
    const th = h => `<th style="text-align:left;padding:8px 12px;font-size:11px;text-transform:uppercase;color:var(--mut)">${h}</th>`;
    let head = '', body = '', title = '', hint = '';

    if (sec === 'mismatch') {
      title = 'Ασυμφωνία βιβλίων';
      hint = 'Ο ανεξάρτητος υπολογισμός (τιμολογημένα − εισπράξεις − πιστωτικά) δεν συμφωνεί με τα ανεξόφλητα που δηλώνει το WHMCS. Από κάτω φαίνεται ΠΟΙΑ παραστατικά τη φέρνουν — σχεδόν πάντα παλιά, σημασμένα «Paid» χωρίς καταχωρημένη συναλλαγή.';
      head = th('Πελάτης') + th('Υπολογισμός') + th('WHMCS') + th('Διαφορά') + th('Από πού');
      body = a.rows.map(r => {
        const bad = (r.bad || []).map(x => `<span style="display:inline-block;margin:0 14px 3px 0">
            <a href="/cloudonadminpanel/index.php/billing/invoice/${x.invoice}" target="_blank" style="color:var(--brand)">${esc(x.num)}</a>
            <span class="mut">${esc(dFull(x.date))}</span> <b>${money(x.diff)}</b>
            <span style="color:${x.diff > 0 ? 'var(--bad)' : '#e0a020'}">${esc(x.why)}</span></span>`).join('');
        return `<tr style="border-top:1px solid var(--line)">
        <td style="padding:7px 12px">${link(r.client, r.name)}</td>
        <td style="padding:7px 12px">${money(r.mine)}</td>
        <td style="padding:7px 12px">${money(r.whmcs)}</td>
        <td style="padding:7px 12px;font-weight:700;color:var(--bad)">${money(r.diff)}</td>
        <td style="padding:7px 12px">${r.badN ? r.badN + (r.badN === 1 ? ' παραστατικό' : ' παραστατικά') : '<span class="mut">—</span>'}
          ${r.oldest ? `<div class="mut" style="font-size:10.5px">παλαιότερο ${esc(dFull(r.oldest))}</div>` : ''}
          ${r.unalloc ? `<div style="font-size:10.5px;color:#e0a020">${money(r.unalloc)} πληρωμές χωρίς παραστατικό</div>` : ''}
          ${r.onCancelled ? `<div style="font-size:10.5px;color:#e0a020">${money(r.onCancelled)} σε ${r.onCancelledN} ακυρωμένα παραστατικά</div>` : ''}</td></tr>
        ${bad ? `<tr><td colspan="5" style="padding:0 12px 8px 12px;font-size:11.5px" class="mut">${bad}${r.badN > (r.bad || []).length ? ` <span class="mut">…και ${r.badN - r.bad.length} ακόμη</span>` : ''}</td></tr>` : ''}`;
      }).join('');
    } else if (sec === 'overpaid') {
      title = 'Υπερπληρωμένα παραστατικά';
      hint = 'Εισπράχθηκαν περισσότερα από την αξία του παραστατικού. Όσα το WHMCS μετέτρεψε μόνο του σε πίστωση δεν εκκρεμούν — το πλακίδιο μετράει μόνο τα ατακτοποίητα, που θέλουν επιστροφή ή πίστωση.';
      head = th('Παραστατικό') + th('Πελάτης') + th('Αξία') + th('Εισπράχθηκαν') + th('Πληρωμές') + th('Διαφορά') + th('Τακτοποίηση');
      body = a.rows.map(r => `<tr style="border-top:1px solid var(--line)">
        <td style="padding:7px 12px"><a href="/cloudonadminpanel/index.php/billing/invoice/${r.invoice}" target="_blank" style="color:var(--brand)">${esc(r.num)}</a></td>
        <td style="padding:7px 12px">${link(r.client, r.name)}</td>
        <td style="padding:7px 12px">${money(r.value)}</td>
        <td style="padding:7px 12px">${money(r.paid)}</td>
        <td style="padding:7px 12px">${r.n}×</td>
        <td style="padding:7px 12px;font-weight:700;color:${r.credited > 0 ? 'var(--mut)' : '#e0a020'}">+${money(r.over)}</td>
        <td style="padding:7px 12px;font-size:11px">${r.credited > 0
            ? '<span style="color:#16a26a">μετατράπηκε σε πίστωση</span>'
            : '<span style="color:var(--bad);font-weight:700">εκκρεμεί</span>'}</td></tr>`).join('');
    } else if (sec === 'zombie') {
      title = 'Ζόμπι συνδρομές';
      hint = 'Ακυρωμένη ή τερματισμένη υπηρεσία που κρατά αναγνωριστικό συνδρομής. Το εύρημα δεν είναι η ίδια η συνδρομή — είναι τα χρήματα που ΕΙΣΠΡΑΧΘΗΚΑΝ μετά την ακύρωση και δεν επιστράφηκαν. Οι πληρωμές αντιστοιχίζονται στη συνδρομή μέσω του subscr_id στα IPN της PayPal.';
      head = th('Υπηρεσία') + th('Πελάτης') + th('Ποσό') + th('Συνδρομή') + th('Ακύρωση') + th('Εισπράξεις') + th('Αχρεωστήτως');
      body = a.rows.map(r => {
        const bad = (r.openAmt || 0) + (r.orphan || 0);
        const pay = (r.pays || []).map(p => `<span style="display:inline-block;margin:0 12px 3px 0;${p.refunded ? 'opacity:.55;text-decoration:line-through' : ''}">
            ${esc(dFull(p.date))} <b>${money(p.amount)}</b>
            ${p.refunded ? '<span style="color:#16a26a">επιστράφηκε</span>'
              : p.invoice ? `<a href="/cloudonadminpanel/index.php/billing/invoice/${p.invoice}" target="_blank" style="color:var(--brand)">παρ. ${p.invoice}</a>`
              : '<span style="color:var(--bad);font-weight:700">χωρίς παραστατικό</span>'}</span>`).join('');
        return `<tr style="border-top:1px solid var(--line)">
        <td style="padding:7px 12px">#${r.service}<div class="mut" style="font-size:11px">${esc(r.domain || '')}</div></td>
        <td style="padding:7px 12px">${link(r.client, r.name)}</td>
        <td style="padding:7px 12px">${money(r.amount)}<span class="mut" style="font-size:11px">/${esc(r.cycle)}</span></td>
        <td style="padding:7px 12px;font-family:ui-monospace,monospace;font-size:11px">${esc(r.sub)}
          ${r.realSub ? '' : '<div class="mut" style="font-family:inherit;font-size:10.5px">κατάλοιπο, όχι συνδρομή PayPal</div>'}</td>
        <td style="padding:7px 12px">${r.cancel ? esc(dFull(r.cancel)) + `<div class="mut" style="font-size:10.5px">${esc(r.cancelSrc || '')}</div>` : '<span class="mut">άγνωστη</span>'}</td>
        <td style="padding:7px 12px">${r.payN ? r.payN + '×' : '<span class="mut">—</span>'}</td>
        <td style="padding:7px 12px;font-weight:700;color:${bad ? 'var(--bad)' : 'var(--mut)'}">${bad ? money(bad) : '—'}
          ${r.orphan ? '<div style="font-weight:600;font-size:10.5px">χωρίς παραστατικό</div>' : ''}</td></tr>
        ${pay ? `<tr><td colspan="7" style="padding:0 12px 8px 12px;font-size:11.5px" class="mut">${pay}</td></tr>` : ''}`;
      }).join('');
    } else if (sec === 'legacy') {
      title = 'Πληρωμένα χωρίς αντιστοίχιση πληρωμής';
      hint = 'Παραστατικά σημασμένα «Paid» που δεν έχουν (ή έχουν λιγότερη) καταχωρημένη είσπραξη — αφού μετρηθεί και η πίστωση που εφαρμόστηκε πάνω τους. ΔΕΝ είναι οφειλή — η πλατφόρμα δουλευόταν χειροκίνητα επί χρόνια. Μετριούνται ως εισπραγμένα στους άλλους ελέγχους· η λίστα υπάρχει για να τακτοποιηθούν σιγά σιγά, ξεκινώντας από τα πρόσφατα.';
      head = th('Παραστατικό') + th('Πελάτης') + th('Ημερομηνία') + th('Εξοφλήθηκε') + th('Τρόπος') + th('Αξία') + th('Καταχωρημένα') + th('Πίστωση') + th('Λείπει');
      body = a.rows.map(r => `<tr style="border-top:1px solid var(--line)">
        <td style="padding:7px 12px"><a href="/cloudonadminpanel/index.php/billing/invoice/${r.invoice}" target="_blank" style="color:var(--brand)">${esc(r.num)}</a></td>
        <td style="padding:7px 12px">${link(r.client, r.name)}</td>
        <td style="padding:7px 12px">${esc(dFull(r.date))}</td>
        <td style="padding:7px 12px">${r.datepaid ? esc(dFull(r.datepaid)) : '—'}</td>
        <td style="padding:7px 12px" class="mut">${esc(r.method || '—')}</td>
        <td style="padding:7px 12px">${money(r.gross)}</td>
        <td style="padding:7px 12px">${r.paid ? money(r.paid) : '<span class="mut">—</span>'}</td>
        <td style="padding:7px 12px" class="mut">${r.credit ? money(r.credit) : '—'}</td>
        <td style="padding:7px 12px;font-weight:700">${money(r.gap)}</td></tr>`).join('');
    } else {
      title = 'Πραγματικές οφειλές';
      hint = 'Τιμολογημένα μείον όσα εισπράχθηκαν πραγματικά — ανεξάρτητα από το πώς τα εμφανίζει το WHMCS.';
      head = th('Πελάτης') + th('Οφειλή') + th('Ανεξόφλητα κατά WHMCS');
      body = a.rows.map(r => `<tr style="border-top:1px solid var(--line)">
        <td style="padding:7px 12px">${link(r.client, r.name)}</td>
        <td style="padding:7px 12px;font-weight:700;color:var(--bad)">${money(r.balance)}</td>
        <td style="padding:7px 12px">${money(r.unpaid)}</td></tr>`).join('');
    }

    host.innerHTML = `
      <div class="card" style="padding:0;overflow:hidden">
        <div class="card-h" style="display:flex;align-items:center;gap:9px;flex-wrap:wrap">
          <b>${title}</b><span class="mut" style="font-size:12px">${a.rows.length} εγγραφές</span>
          <span style="flex:1"></span>
          <a class="btn btn-o btn-sm" href="api.php?a=fin_audit_csv&section=${sec}">⤓ CSV</a>
          <button class="btn btn-o btn-sm" id="ptAudX" title="Κλείσιμο" style="padding:2px 9px;font-size:15px">×</button>
        </div>
        <div class="mut" style="padding:9px 15px 0;font-size:12.5px;line-height:1.5">${hint}</div>
        <div style="overflow-x:auto;margin-top:8px">
          <table style="width:100%;border-collapse:collapse;font-size:13px;min-width:640px">
            <thead><tr style="background:var(--bg2)">${head}</tr></thead>
            <tbody>${body}</tbody>
          </table></div>
      </div>`;
    const x = $('#ptAudX');
    if (x) x.onclick = () => { host.innerHTML = ''; };
    host.scrollIntoView({behavior: 'smooth', block: 'nearest'});
  }

  /* Καρτέλα πελάτη — η μόνη μορφή που διαβάζεται λογιστικά:
     ΧΡΕΩΣΗ = αξία παραστατικού, ΠΙΣΤΩΣΗ = χρήματα που μπήκαν, τρέχον υπόλοιπο. */
  async function statement(cid) {
    const host = $('#ptStmt');
    cnpSkel(host, '<div class="skel" style="height:220px;margin-top:12px"></div>');
    const st2 = await api('pay_statement', {client: cid}).catch(e => ({err: e.message}));
    if (st2.err || !st2.rows) { host.innerHTML = `<div class="empty">${esc(st2.err || '—')}</div>`; return; }
    const neg = v => v < -0.005;
    host.innerHTML = `
      <div class="card" style="margin-top:14px;padding:0;overflow:hidden">
        <div class="card-h" style="display:flex;align-items:center;gap:9px;flex-wrap:wrap">
          <b>Καρτέλα — ${esc(st2.client.name)}</b>
          <span class="mut" style="font-size:12px">${esc(st2.client.person)}</span>
          <span style="flex:1"></span>
          <span class="pill ${st2.balance > 0.005 ? 'pill-bad' : (neg(st2.balance) ? 'pill-info' : 'pill-mut')}">
            ${st2.balance > 0.005 ? 'οφειλή ' + money(st2.balance)
              : (neg(st2.balance) ? 'προπληρωμή ' + money(-st2.balance) : 'μηδενικό υπόλοιπο')}</span>
          <a class="btn btn-o btn-sm" href="api.php?a=pay_statement_csv&client=${cid}">⤓ CSV</a>
          <button class="btn btn-o btn-sm" id="ptStmtX" title="Κλείσιμο καρτέλας" aria-label="Κλείσιμο"
            style="padding:2px 9px;font-size:15px;line-height:1.2">×</button>
        </div>
        <div style="overflow-x:auto">
        <table style="width:100%;border-collapse:collapse;font-size:13px;min-width:640px">
          <thead><tr style="background:var(--bg2)">
            <th style="text-align:left;padding:8px 12px;font-size:11px;text-transform:uppercase;color:var(--mut)">Ημερομηνία</th>
            <th style="text-align:left;padding:8px 12px;font-size:11px;text-transform:uppercase;color:var(--mut)">Κίνηση</th>
            <th style="text-align:right;padding:8px 12px;font-size:11px;text-transform:uppercase;color:var(--mut)">Χρέωση</th>
            <th style="text-align:right;padding:8px 12px;font-size:11px;text-transform:uppercase;color:var(--mut)">Πίστωση</th>
            <th style="text-align:right;padding:8px 14px;font-size:11px;text-transform:uppercase;color:var(--mut)">Υπόλοιπο</th>
          </tr></thead>
          <tbody>
          ${st2.rows.map(r => `<tr style="border-top:1px solid var(--line)">
            <td style="padding:7px 12px;white-space:nowrap">${esc(dFull(r.date))}</td>
            <td style="padding:7px 12px">${r.ref
                ? `<a href="/cloudonadminpanel/index.php/billing/invoice/${r.ref}" target="_blank" style="color:var(--brand)">${esc(r.label)}</a>`
                : esc(r.label)}</td>
            <td style="padding:7px 12px;text-align:right${r.kind === 'refund' ? ';color:#e0a020' : ''}">${r.debit ? money(r.debit) : ''}</td>
            <td style="padding:7px 12px;text-align:right;color:${r.kind === 'assumed' ? 'var(--mut)' : '#16a26a'}">${r.credit ? money(r.credit) : ''}${
              r.kind === 'assumed' ? '<div style="font-size:10px">χωρίς παραστατικό πληρωμής</div>' : ''}</td>
            <td style="padding:7px 14px;text-align:right;font-weight:700;color:${r.balance > 0.005 ? 'var(--bad)' : (neg(r.balance) ? 'var(--brand)' : 'var(--mut)')}">${money(r.balance)}</td>
          </tr>`).join('')}
          </tbody>
          <tfoot><tr style="border-top:2px solid var(--line);background:var(--bg2)">
            <td colspan="2" style="padding:9px 12px;font-weight:700">ΣΥΝΟΛΑ</td>
            <td style="padding:9px 12px;text-align:right;font-weight:700">${money(st2.debit)}</td>
            <td style="padding:9px 12px;text-align:right;font-weight:700;color:#16a26a">${money(st2.credit)}</td>
            <td style="padding:9px 14px;text-align:right;font-weight:800">${money(st2.balance)}</td>
          </tr></tfoot>
        </table></div>
      </div>`;
    const x = $('#ptStmtX');
    if (x) x.onclick = () => { host.innerHTML = ''; };
    host.scrollIntoView({behavior: 'smooth', block: 'start'});
  }

  function bind() {
    $$('[data-stmt]').forEach(b => b.onclick = () => statement(+b.dataset.stmt));
    const q = $('#ptQ'), go = $('#ptGo');
    if (!q) return;
    const grab = () => {
      st.q = q.value.trim();
      st.from = ($('#ptFrom') || {}).value || '';
      st.to = ($('#ptTo') || {}).value || '';
    };
    const run = () => { grab(); R.paytrace(); };
    if (go) go.onclick = run;
    q.onkeydown = e => { if (e.key === 'Enter') run(); };

    // Η λήψη γίνεται με απευθείας πλοήγηση: το αρχείο κατεβαίνει, η σελίδα μένει.
    const dl = all => {
      grab();
      const p = new URLSearchParams({a: 'pay_trace_export'});
      if (all) { p.set('all', '1'); } else if (st.q) { p.set('q', st.q); }
      if (st.from) { p.set('from', st.from); }
      if (st.to) { p.set('to', st.to); }
      window.location = 'api.php?' + p.toString();
    };
    const b1 = $('#ptCsv'), b2 = $('#ptCsvAll');
    if (b1) b1.onclick = () => dl(false);
    if (b2) b2.onclick = () => dl(true);
    q.focus();
  }
};

R.profit = async function () {
  setTop('Κερδοφορία', 'Έσοδα − κόστος εργασίας − έξοδα, ανά πελάτη');
  const c = $('#content');
  const f = R.profit._f = R.profit._f || {};
  cnpSkel(c, skel(4));
  const qs = Object.entries(f).filter(([, v]) => v).map(([k, v]) => k + '=' + v).join('&');
  let dErr = null;
  const d = await api('profit' + (qs ? '&' + qs : '')).catch(e => { dErr = e; return null; });
  if (!d) { c.innerHTML = cnpDenied(dErr); return; }
  const tot = d.clients.reduce((a, x) => ({rev: a.rev + x.rev, labor: a.labor + x.labor, exp: a.exp + x.exp}), {rev: 0, labor: 0, exp: 0});
  const net = tot.rev - tot.labor - tot.exp;
  c.innerHTML = `
  <div class="fbar">
    ${fChip('Από', `<input type="date" class="fchip-s" id="pF" value="${d.from}">`, false, '')}
    ${fChip('Έως', `<input type="date" class="fchip-s" id="pT" value="${d.to}">`, false, '')}
    <button class="fchip fchip-go" id="pGo">Προβολή</button>
    <span class="fbar-sp"></span>
    <span class="fbar-note">κόστος ώρας: <b>${fmtEur(d.costH)}</b>${d.costH <= 0 ? ' — όρισέ το στις ρυθμίσεις του module' : ''}</span>
  </div>
  <div class="grid g4">
    <div class="stat ok"><b>${fmtEur(tot.rev)}</b><small>Έσοδα (πελάτες με έργο)</small></div>
    <div class="stat warn"><b>${fmtEur(tot.labor)}</b><small>Κόστος εργασίας</small></div>
    <div class="stat warn"><b>${fmtEur(tot.exp)}</b><small>Έξοδα projects</small></div>
    <div class="stat ${net >= 0 ? 'ok' : 'bad'}"><b>${fmtEur(net)}</b><small>Καθαρό</small></div>
  </div>
  <div class="card"><div class="card-h">Ανά πελάτη <span class="mut" style="font-weight:600">(οι ζημιογόνοι πρώτα)</span></div>
    <table class="tbl"><thead><tr><th>Πελάτης</th><th>Χρόνος</th><th>Κόστος</th><th>Έξοδα</th><th>Έσοδα</th><th>Κέρδος</th><th>Περιθώριο</th></tr></thead><tbody>
    ${d.clients.length ? d.clients.map(x => `<tr>
      <td><b>${esc(x.name)}</b></td><td>${fmtMin(x.mins)}</td><td>${fmtEur(x.labor)}</td><td>${fmtEur(x.exp)}</td>
      <td>${fmtEur(x.rev)}</td><td style="color:${x.profit >= 0 ? 'var(--ok)' : 'var(--bad)'}"><b>${fmtEur(x.profit)}</b></td>
      <td>${x.rev > 0 ? Math.round(x.profit / x.rev * 100) + '%' : '—'}</td></tr>`).join('')
      : '<tr><td colspan="7" class="empty">Καμία εργασία/έξοδο στην περίοδο</td></tr>'}</tbody></table></div>
  <div class="card"><div class="card-h">${I.receipt} Έξοδα projects</div><div class="card-b" style="padding-bottom:8px">
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <select class="inp" id="eP" style="width:auto">${d.projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
      <input class="inp" id="eD" placeholder="περιγραφή" style="flex:1;min-width:150px">
      <input class="inp" id="eA" type="number" step="0.01" placeholder="ποσό €" style="width:110px">
      <input class="inp" id="eAt" type="date" value="${today()}" style="width:auto">
      <button class="btn btn-p btn-sm" id="eAdd">Καταχώρηση</button></div></div>
    ${d.expenses.length ? `<table class="tbl"><tbody>${d.expenses.map(e => `<tr>
      <td>${dShort(e.at)}</td><td>${esc(e.project)}</td><td>${esc(e.client || '—')}</td>
      <td>${esc(e.descr)}</td><td><b>${fmtEur(e.amount)}</b></td>
      <td><button class="btn btn-sm btn-o" data-de="${e.id}">✕</button></td></tr>`).join('')}</tbody></table>` : ''}
  </div>`;
  $('#pGo').onclick = () => { R.profit._f = {from: $('#pF').value, to: $('#pT').value}; R.profit(); };
  $('#eAdd').onclick = async () => {
    if (!+$('#eA').value) return;
    await api('add_expense', {project: +$('#eP').value, descr: $('#eD').value, amount: +$('#eA').value, at: $('#eAt').value});
    toast('Καταχωρήθηκε'); R.profit();
  };
  $$('[data-de]').forEach(b => b.onclick = async () => { await api('del_expense', {id: +b.dataset.de}); toast('Διαγράφηκε'); R.profit(); });
};

/* ═════════ ΟΜΑΔΕΣ ═════════ */
R.teams = async function () {
  setTop('Ομάδες & δικαιώματα', 'Ποιος ανήκει πού — και τι μπορεί να δει');
  const c = $('#content');
  cnpSkel(c, skel(3, 200));
  const d = await api('teams');
  c.innerHTML = `
  ${d.canManage ? `<div class="card" style="padding:13px 16px;display:flex;gap:9px;flex-wrap:wrap">
    <input class="inp" id="tmName" placeholder="Όνομα νέας ομάδας" style="max-width:240px">
    <input class="inp" type="color" id="tmColor" value="#0090dd" style="width:52px;padding:4px">
    <button class="btn btn-p btn-sm" id="tmAdd">${I.plus} Νέα ομάδα</button></div>` : ''}
  ${d.teams.length ? '' : `<div class="card"><div class="card-b" style="padding:20px">
    <b style="font-size:14px">Δεν υπάρχει καμία ομάδα ακόμη</b>
    <div class="mut" style="font-size:12.5px;margin-top:6px;line-height:1.7">
      Η ομάδα είναι που δίνει τα δικαιώματα. Όσο δεν υπάρχουν ομάδες, κάθε χειριστής παίρνει
      ό,τι του έχει οριστεί προσωπικά — ή την ιστορική προεπιλογή.<br>
      Οι ομάδες <b>δεν είναι τα departments</b>: το department είναι πού απευθύνεται το αίτημα
      (Υποστήριξη, Πωλήσεις, Λογιστήριο), η ομάδα είναι η <b>ειδικότητα</b> των ανθρώπων
      (π.χ. Λογιστές, Αναλυτές, R&amp;D, DevOps, Supporters).<br>
      Φτιάξε ομάδες κατά ειδικότητα και μετά δήλωσε <b>ποια departments εξυπηρετεί</b> η καθεμία —
      μία ομάδα μπορεί να εξυπηρετεί πολλά, και ένα department να το εξυπηρετούν πολλές.</div>
  </div></div>`}
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
    ${d.teams.map(t => `<div class="card" style="margin:0;border-top:4px solid ${t.color}">
      <div class="card-h">${esc(t.name)}
        <span class="kb-n" style="margin-left:auto">${t.members.length}</span>
        ${d.canManage ? `<button class="btn btn-sm btn-o" data-tedit="${t.id}" title="Επεξεργασία ομάδας">${I.edit}</button>` : ''}</div>
      <div class="card-b">
        <div class="mut" style="font-size:11px;margin-bottom:8px">${I.tree} Εξυπηρετεί:
          ${t.depts.length ? t.depts.map(id => {
            const dp = d.depts.find(x => x.id === id);
            return dp ? `<a class="pill pill-mut" href="#/unit/${dp.id}">${esc(dp.name)}</a>` : '';
          }).join(' ') : '<span style="color:var(--warn)">κανένα department</span>'}</div>
        <div class="tm-rights">
          <div class="mut" style="font-size:11px;margin-bottom:6px">${I.lock} Δικαιώματα</div>
          ${tmSummary(t, d)}
          ${t.areas.length ? '' : '<div class="mut" style="font-size:11px;margin-top:5px">Καμία — τα μέλη βλέπουν μόνο τα προσωπικά τους.</div>'}
          ${t.members.some(m => !m.full && m.areas.some(x => !t.areas.includes(x)))
            ? '<div class="mut" style="font-size:10.5px;margin-top:5px">Το <b>*</b> σημαίνει δικαίωμα από άλλη ομάδα ή προσωπική εξαίρεση.</div>' : ''}
          ${(() => {
            const real = t.members.filter(m => !m.full);
            if (!real.length || !t.areas.length) { return ''; }
            const useless = real.filter(m => t.areas.every(x => m.otherAreas.includes(x)));
            return useless.length === real.length
              ? `<div class="mut" style="font-size:10.5px;margin-top:5px;color:var(--warn)">⚠ Κανένα μέλος δεν κερδίζει κάτι από αυτή την ομάδα — τα ίδια δικαιώματα τα παίρνουν αλλού.</div>`
              : '';
          })()}
        </div>
        ${t.members.map(m => `<div style="display:flex;gap:9px;align-items:center;padding:5px 0;border-bottom:1px dashed var(--line)">
          <span class="ava" style="background:${t.color}">${esc(m.ini)}</span>
          <div style="flex:1;min-width:0"><b>${m.leader ? (I.crown + ' ') : ''}${esc(m.name)}</b>
            ${m.role ? `<span class="mut" style="font-size:11px"> · ${esc(m.role)}</span>` : ''}
            <div class="mut" style="font-size:10.5px">${m.full
              ? '<span class="pill pill-info" title="Ο ρόλος του στο WHMCS του δίνει τα πάντα — τα δικαιώματα της ομάδας δεν τον αφορούν">διαχειριστής — τα δικαιώματα της ομάδας δεν τον αφορούν</span>'
              : (m.areas.length
                ? 'ισχύει: ' + m.areas.map(x => {
                    const nm = esc((d.areaDefs.find(z => z.id === x) || {}).name || x);
                    /* Ό,τι δεν το δίνει ΑΥΤΗ η ομάδα έρχεται από άλλη ομάδα ή από
                       προσωπική εξαίρεση — αλλιώς μοιάζει ανεξήγητο. */
                    return t.areas.includes(x) ? nm
                      : `<span title="${m.personal.includes(x) ? 'προσωπική εξαίρεση' : 'από άλλη ομάδα'}" style="opacity:.75">${nm}*</span>`;
                  }).join(' · ')
                : '<span style="color:var(--bad)">καμία πρόσβαση</span>')}
            ${(() => {
              /* Συμμετοχή που δεν προσθέτει τίποτα: ή ο ρόλος του τα δίνει όλα,
                 ή άλλη του ομάδα καλύπτει ήδη ό,τι δίνει αυτή. */
              if (m.full || !t.areas.length) { return ''; }
              const extra = t.areas.filter(x => !m.otherAreas.includes(x));
              if (extra.length) { return ''; }
              return `<span class="pill pill-warn" style="font-size:9.5px"
                title="Οι άλλες του ομάδες δίνουν ήδη ό,τι δίνει αυτή">δεν προσθέτει δικαιώματα</span>`;
            })()}</div></div>
          ${d.canManage ? `<button class="btn btn-sm btn-o" data-rm="${t.id}:${m.id}">✕</button>` : ''}</div>`).join('') ||
          '<div class="mut" style="font-size:12.5px">Χωρίς μέλη</div>'}
        ${t.projects.length ? `<div class="mut" style="font-size:11px;margin-top:8px">${I.folder} ${esc(t.projects.slice(0, 4).join(' · '))}${t.projects.length > 4 ? ' +' + (t.projects.length - 4) : ''}</div>` : ''}
        ${d.canManage ? `<div style="display:flex;gap:6px;margin-top:10px;border-top:1px solid var(--line);padding-top:9px;flex-wrap:wrap">
          <select class="inp" data-madm="${t.id}" style="flex:1;min-width:110px;padding:6px 9px;font-size:12px">
            <option value="">— χειριστής —</option>${S.boot.admins.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>
          <select class="inp" data-mrole="${t.id}" style="width:120px;padding:6px 9px;font-size:12px">
            <option value="">— ρόλος —</option>${d.roles.map(r => `<option>${esc(r)}</option>`).join('')}</select>
          <label style="font-size:11px;display:flex;align-items:center;gap:3px"><input type="checkbox" data-mlead="${t.id}">${I.crown} </label>
          <button class="btn btn-sm btn-o" data-mgo="${t.id}">+</button>
          <button class="btn btn-sm btn-o" data-tdel="${t.id}" style="margin-left:auto;color:var(--bad)">Διαγραφή</button></div>` : ''}
      </div></div>`).join('')}
    ${d.solo.length ? `<div class="card" style="margin:0;border:1.5px dashed var(--line);box-shadow:none">
      <div class="card-h mut">Χωρίς ομάδα</div><div class="card-b">
      <div class="mut" style="font-size:11.5px;margin-bottom:8px">Χωρίς ομάδα δεν υπάρχει ρόλος να δώσει δικαιώματα.
        ${d.strict ? 'Με τον αυστηρό κανόνα ενεργό, δεν βλέπουν καμία ενότητα.'
          : 'Σήμερα παίρνουν την ιστορική προεπιλογή (Πελάτες, Υποστήριξη, Έργα & υλοποιήσεις).'}</div>
      ${d.solo.map(s => `<div style="padding:5px 0;border-bottom:1px dashed var(--line)">${esc(s.name)}
        ${s.full ? '<span class="pill pill-info">διαχειριστής — όλα</span>'
          : (s.areas.length ? `<span class="mut" style="font-size:10.5px">ισχύει: ${s.areas.map(x => esc((d.areaDefs.find(z => z.id === x) || {}).name || x)).join(' · ')}</span>`
            : '<span class="pill pill-bad">καμία πρόσβαση</span>')}</div>`).join('')}</div></div>` : ''}
  </div>`;
  if (d.canManage) {
    $('#tmAdd').onclick = async () => {
      if (!$('#tmName').value.trim()) { toast('Γράψε όνομα ομάδας', true); $('#tmName').focus(); return; }
      await api('save_team', {id: 0, name: $('#tmName').value.trim(), color: $('#tmColor').value});
      toast('Δημιουργήθηκε'); R.teams();
    };
    $$('[data-mgo]').forEach(b => b.onclick = async () => {
      const t = b.dataset.mgo;
      /* Ρητή επιλογή (05/11/2026): το ανέγγιχτο select πρόσθετε σιωπηλά τον πρώτο της λίστας. */
      if (!+$(`[data-madm="${t}"]`).value) { toast('Διάλεξε χειριστή', true); return; }
      await api('team_member_add', {team: +t, admin: +$(`[data-madm="${t}"]`).value,
        role: $(`[data-mrole="${t}"]`).value, leader: $(`[data-mlead="${t}"]`).checked});
      toast('Προστέθηκε'); R.teams();
    });
    $$('[data-rm]').forEach(b => b.onclick = async () => {
      const [t, a] = b.dataset.rm.split(':');
      if (!(await cnpConfirm(`Αφαίρεση του/της «${esc(adminName(+a))}» από την ομάδα; Χάνει τα δικαιώματα που του/της έδινε.`, {danger: true, ok: 'Αφαίρεση', cancel: 'Άκυρο'}))) { return; }
      await api('team_member_del', {team: +t, admin: +a}); R.teams();
    });
    $$('[data-tedit]').forEach(b => b.onclick = () => openTeam(d.teams.find(x => x.id === +b.dataset.tedit), d));
    $$('[data-tdel]').forEach(b => b.onclick = async () => {
      if (!(await cnpConfirm('Διαγραφή ομάδας; (τα μέλη δεν διαγράφονται)', {danger: true, ok: I.trash + ' Διαγραφή'}))) return;
      await api('del_team', {id: +b.dataset.tdel}); toast('Διαγράφηκε'); R.teams();
    });
  }
};

/* Επεξεργασία ομάδας σε ένα σημείο: ταυτότητα, δικαιώματα, μέλη. Χωρίς αυτό,
   μια ομάδα μπορούσε μόνο να γεννηθεί και να πεθάνει — όχι να αλλάξει. */

/* ═════════ Δικαιώματα: ενότητα → δυνατότητες ═════════
   Το δικαίωμα δεν είναι «όλη η ενότητα ή τίποτα». Ο πίνακας κρατά είτε το
   κλειδί της ενότητας (= όλα, και ό,τι προστεθεί αύριο) είτε μεμονωμένα
   κλειδιά δυνατοτήτων. Ο γονέας είναι τσεκαρισμένος όταν είναι όλα τα παιδιά,
   και «μισός» (indeterminate) όταν είναι μερικά. */

/** Έχει η ομάδα αυτή τη δυνατότητα; Το κλειδί κυκλώματος καλύπτει τις μη-delete·
   η Διαγραφή δίνεται ΜΟΝΟ ρητά. */
const permHas = (list, cap) => list.includes(cap)
  || (!cap.endsWith('.delete') && cap !== 'clients.offer_delete' && list.includes(cap.split('.')[0]));
/** Ετικέτα & άξονας δυνατότητας. */
const permKindLabel = k => ({view: 'προβολή', edit: 'επεξεργασία', delete: 'διαγραφή',
  screen: 'οθόνη', power: 'ενέργεια'}[k] || k);
const permAxis = k => (k === 'view' || k === 'edit' || k === 'delete') ? 'axis axis-' + k : '';

/** Σύνοψη για την κάρτα: «Πελάτες» ή «Έργα 3/8». */
function tmSummary(t, d) {
  const out = d.areaDefs.map(ar => {
    const mine = ar.caps.filter(c => permHas(t.areas, c.id)).length;
    if (!mine) { return ''; }
    const all = mine === ar.caps.length;
    return `<span class="pill ${all ? 'pill-ok' : 'pill-warn'}" title="${esc(ar.descr)}">${esc(ar.name)}${
      all ? '' : ` <b>${mine}/${ar.caps.length}</b>`}</span>`;
  }).filter(Boolean);
  return out.length ? out.join(' ')
    : '<span class="mut" style="font-size:11.5px">κανένα</span>';
}

/** Το δέντρο επιλογής μέσα στο συρτάρι. */
/* Δέντρο ανά feature: κάθε «οθόνη με εγγραφές» (kind view) εμφανίζεται με inline
   Προβολή/Επεξεργασία/Διαγραφή· οι καθαρές ενέργειες (kind power) ως ένα κουμπί. */
function permTree(areaDefs, have) {
  return areaDefs.map(ar => {
    const byId = {}; ar.caps.forEach(c => { byId[c.id] = c; });
    const feats = ar.caps.filter(c => c.kind === 'view');
    const actions = ar.caps.filter(c => c.kind === 'power');
    const on = ar.caps.filter(c => permHas(have, c.id)).length;
    const nonDel = ar.caps.filter(c => c.kind !== 'delete');
    const allNon = nonDel.length > 0 && nonDel.every(c => permHas(have, c.id));
    const chk = id => permHas(have, id) ? 'checked' : '';
    const ax = (c, kind, lbl) => c ? `<label class="pax pax-${kind} ${permHas(have, c.id) ? 'on' : ''}" title="${esc(c.descr)}">
        <input type="checkbox" data-tar="${c.id}" data-kind="${kind}" data-needs="${c.needs || ''}" ${chk(c.id)}><span>${lbl}</span></label>` : '';
    const featRows = feats.map(f => `<div class="perm-feat">
        <label class="pax pax-view ${permHas(have, f.id) ? 'on' : ''}" title="${esc(f.descr)}">
          <input type="checkbox" data-tar="${f.id}" data-kind="view" ${chk(f.id)}>
          <span class="perm-feat-lb">${esc(f.name)}</span></label>
        <div class="perm-axis">${ax(byId[f.id + '.edit'], 'edit', 'Επεξεργασία')}${ax(byId[f.id + '.delete'], 'delete', 'Διαγραφή')}</div>
      </div>`).join('');
    const actRows = actions.map(c => `<label class="perm-cap ${permHas(have, c.id) ? 'on' : ''}" title="${esc(c.descr)}">
        <input type="checkbox" data-tar="${c.id}" data-kind="power" data-needs="${c.needs || ''}" ${chk(c.id)}>
        <span class="perm-lb">${esc(c.name)}</span><span class="perm-kind power">ενέργεια</span></label>`).join('');
    return `<details class="perm-grp" data-area="${ar.id}" ${on && !allNon ? 'open' : ''}>
      <summary>
        <label class="perm-parent" onclick="event.stopPropagation()">
          <input type="checkbox" data-parent="${ar.id}" ${allNon ? 'checked' : ''}></label>
        <b>${esc(ar.name)}</b>
        <span class="perm-n ${allNon ? 'all' : (on ? 'some' : '')}">${on}/${ar.caps.length}</span>
        <span class="perm-chev">▾</span>
      </summary>
      <div class="perm-caps">
        ${featRows}
        ${actRows ? `<div class="perm-actions-sep">Ενέργειες</div>${actRows}` : ''}
      </div></details>`;
  }).join('');
}
function openTeam(t, d) {
  closeDrawer();
  const ovl = document.createElement('div'); ovl.className = 'ovl';
  const dr = document.createElement('div'); dr.className = 'drawer';
  dr.innerHTML = `
  <div class="drawer-h"><span class="dot" style="background:${t.color};width:12px;height:12px"></span>
    <h2>${esc(t.name)}</h2><button class="drawer-x" id="dX">✕</button></div>
  <div class="drawer-b">
    <div class="card"><div class="card-b">
      <div class="frow">
        <div style="flex:2"><label class="lbl">Όνομα ομάδας</label><input class="inp" id="tmN" value="${esc(t.name)}"></div>
        <div><label class="lbl">Χρώμα</label><input class="inp" type="color" id="tmC" value="${t.color}" style="height:40px;padding:4px"></div>
      </div>
      <label class="lbl" style="margin-top:11px">Τι κάνει αυτή η ομάδα</label>
      <input class="inp" id="tmD" value="${esc(t.descr || '')}" placeholder="π.χ. 1η γραμμή υποστήριξης — tickets & άμεσα αιτήματα">
      <label class="lbl" style="margin-top:13px">${I.tree} Ποια departments εξυπηρετεί</label>
      <div class="mut" style="font-size:11.5px;margin-bottom:7px">Το department είναι <b>πού απευθύνεται</b> το αίτημα·
        η ομάδα είναι <b>ποιοι το αναλαμβάνουν</b>. Ένα department το εξυπηρετούν πολλές ομάδες,
        και μια ομάδα μπορεί να εξυπηρετεί πολλά departments.</div>
      <div>${d.depts.map(dp => `<label class="tm-area ${t.depts.includes(dp.id) ? 'on' : ''}">
        <input type="checkbox" data-tdep="${dp.id}" ${t.depts.includes(dp.id) ? 'checked' : ''}>
        <span class="dot" style="background:${dp.color};width:7px;height:7px"></span>${esc(dp.name)}</label>`).join('')}</div>

      <label class="lbl" style="margin-top:13px">${I.lock} Δικαιώματα</label>
      <div class="mut" style="font-size:11.5px;margin-bottom:8px">Ό,τι επιλέξεις εδώ το αποκτούν <b>όλα τα μέλη</b> της ομάδας.
        Μπορείς να δώσεις <b>μία δυνατότητα</b> χωρίς ολόκληρη την ενότητα —
        π.χ. το Board χωρίς τα Modules, ή τις Αναστολές χωρίς την Κερδοφορία.</div>
      <div class="perm-bar">
        <select class="inp" id="tmPreset" style="flex:1;min-width:140px">
          <option value="">— πρότυπο δικαιωμάτων —</option>
          ${d.presets.map(p => `<option value="${p.id}" title="${esc(p.descr || '')}">${esc(p.name)}</option>`).join('')}
        </select>
        <button class="btn btn-o btn-sm" id="tmPresetApply">Εφαρμογή</button>
        <button class="btn btn-o btn-sm" id="tmPresetSave" title="Αποθήκευση της τρέχουσας επιλογής ως πρότυπο">${I.save} Ως πρότυπο</button>
        <button class="btn btn-o btn-sm" id="tmNone" title="Ξεκαθάρισμα όλων">Κανένα</button>
      </div>
      <div class="mut" style="font-size:11px;margin:0 0 7px;display:flex;gap:6px;align-items:center;flex-wrap:wrap">
        <span class="pill pill-ok" style="font-size:9.5px;flex:none">πάντα</span>
        <span><b>Τα δικά μου</b> (Η μέρα μου, Το πλάνο μου, Ο χρόνος μου, Βιβλιοθήκη, Κωδικοί, Προφίλ) — προσωπικές οθόνες, διαθέσιμες σε κάθε χειριστή χωρίς δικαίωμα. Όλα τα άλλα κυκλώματα δίνονται από εδώ.</span></div>
      <div id="tmTree">${permTree(d.areaDefs, t.areas)}</div>
      <div class="mut" style="font-size:11px;margin-top:8px" id="tmAreaHint"></div>
      <div style="margin-top:14px;display:flex;gap:9px;align-items:center">
        <button class="btn btn-p" id="tmSave">Αποθήκευση</button>
        <button class="btn btn-o" id="tmDel" style="color:var(--bad);margin-left:auto${d.canDelete ? '' : ';display:none'}">${I.trash} Διαγραφή ομάδας</button></div>
    </div></div>

    <div class="card"><div class="card-h">${I.users} Μέλη <span class="kb-n" style="margin-left:auto">${t.members.length}</span></div>
      <div class="card-b">
        ${t.members.map(m => `<div class="set-row" style="gap:9px">
          <span class="ava" style="background:${t.color}">${esc(m.ini)}</span>
          <div style="flex:1;min-width:0"><b>${m.leader ? (I.crown + ' ') : ''}${esc(m.name)}</b>
            ${m.role ? `<span class="mut" style="font-size:11px"> · ${esc(m.role)}</span>` : ''}</div>
          <button class="btn btn-sm btn-o" data-trm="${m.id}" style="color:var(--bad)">✕</button></div>`).join('')
          || '<div class="mut" style="font-size:12.5px">Χωρίς μέλη — η ομάδα δεν δίνει δικαιώματα σε κανέναν.</div>'}
        <div class="set-row" style="gap:7px;margin-top:11px;flex-wrap:wrap">
          <select class="inp" id="tmAdm" style="flex:1;min-width:140px">
            ${(rest => (rest.length ? '<option value="">— διάλεξε χειριστή —</option>' + rest.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')
              : '<option value="">— όλοι είναι ήδη μέλη —</option>'))(S.boot.admins.filter(a => !t.members.some(m => m.id === a.id)))}</select>
          <select class="inp" id="tmRole" style="width:150px"><option value="">— ρόλος —</option>
            ${d.roles.map(r => `<option>${esc(r)}</option>`).join('')}</select>
          <label style="font-size:12px;display:flex;align-items:center;gap:4px"><input type="checkbox" id="tmLead">${I.crown} επικεφαλής</label>
          <button class="btn btn-p btn-sm" id="tmAddM">+</button></div>
      </div></div>

    ${t.projects.length ? `<div class="card"><div class="card-h">${I.folder} Έργα με πρόσβαση</div>
      <div class="card-b mut" style="font-size:12.5px">${t.projects.map(esc).join(' · ')}
      <div style="font-size:11px;margin-top:5px">Ορίζονται μέσα από το κάθε έργο, στο πεδίο «Ομάδες με πρόσβαση».</div></div></div>` : ''}
  </div>`;
  document.body.append(ovl, dr);
  requestAnimationFrame(() => { ovl.classList.add('show'); dr.classList.add('show'); });
  $('#dX').onclick = () => closeDrawer();

  const areasNow = () => $$('[data-tar]', dr).filter(x => x.checked).map(x => x.dataset.tar);
  /** Ο γονέας δείχνει την αλήθεια: όλα, μερικά (μισός), ή κανένα. */
  const syncParents = () => {
    $$('.perm-grp', dr).forEach(g => {
      const kids = $$('[data-tar]', g);
      /* Ο γονέας «όλο το κύκλωμα» αφορά τις ΜΗ-delete δυνατότητες· η Διαγραφή
         δίνεται πάντα ρητά και μετριέται ξεχωριστά. */
      const nonDel = kids.filter(x => x.dataset.kind !== 'delete');
      const onNon = nonDel.filter(x => x.checked).length;
      const on = kids.filter(x => x.checked).length;
      const p = $('[data-parent]', g);
      p.checked = nonDel.length > 0 && onNon === nonDel.length;
      p.indeterminate = onNon > 0 && onNon < nonDel.length;
      const n = $('.perm-n', g);
      n.textContent = on + '/' + kids.length;
      n.className = 'perm-n' + (onNon === nonDel.length && nonDel.length ? ' all' : (on ? ' some' : ''));
      kids.forEach(k => k.closest('.perm-cap, .pax').classList.toggle('on', k.checked));
    });
    hint();
  };
  const hint = () => {
    const n = areasNow().length;
    const scr = $$('[data-tar]', dr).filter(x => x.checked && x.dataset.kind === 'view').length;
    const who = t.members.length === 1 ? 'Το μέλος θα βλέπει' : 'Τα ' + t.members.length + ' μέλη θα βλέπουν';
    $('#tmAreaHint', dr).innerHTML = n
      ? `${who} <b>${scr}</b> ${scr === 1 ? 'οθόνη' : 'οθόνες'} και <b>${n - scr}</b> ${n - scr === 1 ? 'ειδική ενέργεια' : 'ειδικές ενέργειες'}.`
      : '<span style="color:var(--bad)">Χωρίς δικαίωμα, τα μέλη βλέπουν μόνο τα προσωπικά τους.</span>';
  };
  /* Μια ενέργεια χωρίς την οθόνη της δεν έχει νόημα — τσεκάρεται μαζί. */
  $$('[data-tar]', dr).forEach(ch => ch.onchange = () => {
    if (ch.checked && ch.dataset.needs) {
      const need = $(`[data-tar="${ch.dataset.needs}"]`, dr);
      if (need && !need.checked) {
        need.checked = true;
        need.closest('.perm-cap, .pax').classList.add('perm-flash');
        setTimeout(() => need.closest('.perm-cap, .pax').classList.remove('perm-flash'), 900);
      }
    }
    if (!ch.checked) {
      // αν το ξετσεκάρεις, φεύγουν και όσα το προϋποθέτουν
      $$(`[data-needs="${ch.dataset.tar}"]`, dr).forEach(x => { x.checked = false; });
    }
    syncParents();
  });
  $$('[data-parent]', dr).forEach(p => p.onchange = () => {
    // «Όλο το κύκλωμα» = μη-delete δυνατότητες· η Διαγραφή μένει ρητή επιλογή.
    $$('[data-tar]', p.closest('.perm-grp')).forEach(k => {
      if (k.dataset.kind === 'delete') { return; }
      k.checked = p.checked;
    });
    syncParents();
  });
  $('#tmNone', dr).onclick = () => {
    $$('[data-tar]', dr).forEach(k => { k.checked = false; });
    syncParents();
  };
  const applyCaps = list => {
    $$('[data-tar]', dr).forEach(k => {
      // Η Διαγραφή δίνεται μόνο ρητά — δεν προκύπτει από το κλειδί κυκλώματος του προτύπου.
      k.checked = list.includes(k.dataset.tar)
        || (k.dataset.kind !== 'delete' && list.includes(k.dataset.tar.split('.')[0]));
    });
    $$('.perm-grp', dr).forEach(g => {
      const kids = $$('[data-tar]', g);
      g.open = kids.some(x => x.checked) && !kids.every(x => x.checked);
    });
    syncParents();
  };
  $('#tmPresetApply', dr).onclick = () => {
    const p = d.presets.find(x => x.id === +$('#tmPreset', dr).value);
    if (!p) { toast('Διάλεξε πρότυπο', true); return; }
    applyCaps(p.caps);
    toast('Εφαρμόστηκε το πρότυπο «' + p.name + '» — πάτα Αποθήκευση για να ισχύσει');
  };
  $('#tmPresetSave', dr).onclick = async () => {
    const caps = areasNow();
    if (!caps.length) { toast('Δεν έχεις επιλέξει τίποτα', true); return; }
    const nm = await cnpPrompt('Πώς θα λέγεται αυτό το πακέτο δικαιωμάτων;',
      {title: I.save + ' Νέο πρότυπο', input: '', placeholder: 'π.χ. Τεχνικός, Λογιστήριο', ok: 'Αποθήκευση'});
    if (!nm || !nm.trim()) { return; }
    const r = await api('preset_save', {name: nm.trim(), caps}).catch(e => ({ok: false, error: e && e.message}));
    if (!r.ok) { toast(r.error || 'Δεν αποθηκεύτηκε', true); return; }
    toast('Το πρότυπο «' + nm.trim() + '» αποθηκεύτηκε');
  };
  syncParents();  $$('[data-tdep]', dr).forEach(ch => ch.onchange = () =>
    ch.closest('.tm-area').classList.toggle('on', ch.checked));
  $('#tmSave', dr).onclick = async () => {
    await api('save_team', {id: t.id, name: $('#tmN').value.trim() || t.name,
      color: $('#tmC').value, descr: $('#tmD').value.trim(), areas: areasNow(),
      depts: $$('[data-tdep]', dr).filter(x => x.checked).map(x => +x.dataset.tdep)});
    toast('Αποθηκεύτηκε'); closeDrawer(); R.teams();
  };
  $('#tmDel', dr).onclick = async () => {
    if (!(await cnpConfirm(`Διαγραφή της ομάδας «${t.name}»; Τα μέλη δεν διαγράφονται, χάνουν όμως τα δικαιώματα που τους έδινε.`,
      {danger: true, ok: I.trash + ' Διαγραφή'}))) return;
    await api('del_team', {id: t.id}); toast('Διαγράφηκε'); closeDrawer(); R.teams();
  };
  $('#tmAddM', dr).onclick = async () => {
    const a = +$('#tmAdm', dr).value || 0; if (!a) { toast('Διάλεξε χειριστή', true); return; }
    await api('team_member_add', {team: t.id, admin: a, role: $('#tmRole', dr).value,
      leader: $('#tmLead', dr).checked});
    toast('Προστέθηκε');
    const fresh = await api('teams');
    closeDrawer(); R.teams();
    setTimeout(() => openTeam(fresh.teams.find(x => x.id === t.id), fresh), 60);
  };
  $$('[data-trm]', dr).forEach(b => b.onclick = async () => {
    if (!(await cnpConfirm(`Αφαίρεση του/της «${esc(adminName(+b.dataset.trm))}» από την ομάδα; Χάνει τα δικαιώματα που του/της έδινε.`, {danger: true, ok: 'Αφαίρεση', cancel: 'Άκυρο'}))) { return; }
    await api('team_member_del', {team: t.id, admin: +b.dataset.trm});
    const fresh = await api('teams');
    closeDrawer(); R.teams();
    setTimeout(() => openTeam(fresh.teams.find(x => x.id === t.id), fresh), 60);
  });
}

/* ═════════ PROJECTS (PORTFOLIO) ═════════ */
R.projects = async function () {
  setTop('Έργα', 'Τι τρέχει για ποιον, πού κολλάει, πόσο έχει φάει');
  const c = $('#content');
  cnpSkel(c, skel(1, 340));
  const d = await api('portfolio');
  /* Τρεις διαδρομές, τρεις λίστες: δουλειά ΓΙΑ πελάτη, δική μας ανάπτυξη (R&D),
     και η παλιά ουρά τμήματος. Αν η ανάπτυξη έμενε μαζί με τα «λειτουργικά», δεν
     θα φαινόταν ποτέ πόσο επενδύουμε στα δικά μας προϊόντα. */
  const rndPjs = d.projects.filter(p => p.kind === 'internal');
  const roots = d.projects.filter(p => !p.parent && p.kind !== 'client' && p.kind !== 'internal');
  const clientPjs = d.projects.filter(p => p.kind === 'client');
  const kids = pid => d.projects.filter(p => p.parent === pid && p.kind !== 'client' && p.kind !== 'internal');
  const hC = {green: 'var(--ok)', yellow: 'var(--warn)', red: 'var(--bad)'};
  const psL = {new: 'Νέο', active: 'Σε εξέλιξη', hold: 'Σε αναμονή', done: 'Ολοκληρωμένο'};
  const burnBar = p => {
    if (!p.estHours) return p.spentMins ? `<small class="mut">${fmtMin(p.spentMins)}</small>` : '—';
    const pctB = Math.round(p.spentMins / (p.estHours * 60) * 100);
    return `<div class="bar"><span class="${pctB > 100 ? '' : 'ok'}" style="width:${Math.min(100, pctB)}%;${pctB > 100 ? 'background:var(--bad)' : ''}"></span></div>
      <small class="${pctB > 100 ? '' : 'mut'}" style="${pctB > 100 ? 'color:var(--bad);font-weight:700' : ''}">${fmtMin(p.spentMins)} / ${p.estHours}ω (${pctB}%)</small>`;
  };
  const cRow = p => `<tr class="${p.archived ? 'mut' : ''}">
    <td><span class="dot" style="background:${p.health ? hC[p.health] : p.color};width:11px;height:11px;margin-right:8px"></span>
      <a href="#/board/${p.id}" style="font-weight:700">${esc(p.name)}</a>
      ${p.offerId ? `<span class="pill pill-mut" title="Από προσφορά">${I.briefcase} </span>` : ''}
      ${noProd(p) ? `<span class="pill pill-warn" title="Γενική εργασία — δεν έχει δεθεί ακόμη με προϊόν. Άνοιξε το έργο (✎) και διάλεξε προϊόν όταν ανοίξει το είδος.">χωρίς προϊόν</span>` : ''}
      ${noDept(p) ? `<span class="pill pill-warn" title="Παλιό έργο χωρίς τμήμα — το βλέπουν μόνο οι Full. Άνοιξε το έργο (✎) και όρισε τμήμα.">χωρίς τμήμα</span>` : ''}</td>
    <td>${esc(p.clientName || '—')}</td>
    <td>${p.pstatus ? `<span class="pill pill-info">${psL[p.pstatus]}</span>` : '—'}</td>
    <td class="${p.due && p.due < today() && p.pstatus !== 'done' ? 'pill pill-bad' : ''}">${p.due ? dShort(p.due) : '—'}</td>
    <td>${p.budget ? fmtEur(p.budget) : '—'}</td>
    <td>${p.todos ? `<span class="pill ${p.todos[0] === p.todos[1] ? 'pill-ok' : 'pill-info'}">☑ ${p.todos[0]}/${p.todos[1]}</span>` : '—'}</td>
    <td style="min-width:130px">${burnBar(p)}</td>
    <td style="min-width:110px"><div class="bar"><span class="ok" style="width:${p.pct}%"></span></div>
      <small class="mut">${p.done}/${p.total}</small></td>
    ${d.canCreate ? `<td>${p.canEdit ? `<button class="btn btn-sm btn-o" data-edit="${p.id}">${I.edit} </button>
      <button class="btn btn-sm btn-o" data-arch="${p.id}">${p.archived ? '↩' : (I.box)}</button>` : ''}</td>` : ''}</tr>`;
  const row = (p, depth) => `<tr class="${p.archived ? 'mut' : ''}">
    <td style="padding-left:${14 + depth * 24}px">
      <span class="dot" style="background:${p.health ? hC[p.health] : p.color};width:11px;height:11px;margin-right:8px"></span>
      <a href="#/board/${p.id}" style="font-weight:700">${depth ? '↳ ' : ''}${esc(p.name)}</a></td>
    <td>${esc(p.clientName || '—')}</td>
    <td>${p.pstatus ? `<span class="pill pill-info">${psL[p.pstatus]}</span>` : '—'}</td>
    <td>${p.total - p.done}</td>
    <td style="min-width:130px"><div class="bar"><span class="ok" style="width:${p.pct}%"></span></div>
      <small class="mut">${p.done}/${p.total} (${p.pct}%)</small></td>
    <td>${p.trend === null ? '—' : p.trend > 0 ? `<b style="color:var(--bad)">▲ +${p.trend}</b>` : p.trend < 0 ? `<b style="color:var(--ok)">▼ ${p.trend}</b>` : '='}</td>
    ${d.canCreate ? `<td>${p.canEdit ? `<button class="btn btn-sm btn-o" data-edit="${p.id}">${I.edit} </button>
      <button class="btn btn-sm btn-o" data-arch="${p.id}">${p.archived ? '↩' : (I.box)}</button>` : ''}</td>` : ''}</tr>`;
  /* ── Κινητό: κάρτες αντί για πίνακες 8-9 στηλών (που γίνονταν οριζόντιο scroll) ── */
  const MOB = matchMedia('(max-width:768px)').matches;
  const st = R.projects._st = R.projects._st || {q: '', closed: window.CNP.cnpUiObj('grp:projects')};
  const norm = s => String(s || '').toLowerCase()
    .replace(/ά/g, 'α').replace(/έ/g, 'ε').replace(/ή/g, 'η').replace(/[ίϊΐ]/g, 'ι')
    .replace(/ό/g, 'ο').replace(/[ύϋΰ]/g, 'υ').replace(/ώ/g, 'ω').replace(/ς/g, 'σ');
  /* «Χωρίς προϊόν»: έργο πελάτη που δεν δέθηκε ακόμη με είδος — δουλεύει κανονικά,
     αλλά θέλει δέσιμο όταν ανοίξει το προϊόν. Το φίλτρο δείχνει τι εκκρεμεί. */
  const noProd = p => p.kind === 'client' && !p.product && !p.archived;
  const noDept = p => !p.dept && !p.archived;
  const hit = p => (!st.q || norm([p.name, p.clientName, psL[p.pstatus] || ''].join(' ')).includes(norm(st.q)))
    && (!st.noprod || noProd(p)) && (!st.nodept || noDept(p));

  const pjCard = (p, depth) => `<div class="pj-card${p.archived ? ' mut' : ''}">
    <div class="pj-top">
      <span class="kb-dot" style="background:${p.health ? hC[p.health] : p.color};width:10px;height:10px"
        title="Υγεία: ${p.health || '—'}"></span>
      <a href="#/board/${p.id}" class="pj-name">${depth ? '↳ ' : ''}${esc(p.name)}</a>
      ${p.pstatus ? `<span class="kb-tag" style="background:#0090dd18;color:#0374b0">${psL[p.pstatus]}</span>` : ''}
      ${p.offerId ? `<span class="kb-tag kb-tag-mut" title="Από προσφορά">${I.briefcase}</span>` : ''}
      ${noProd(p) ? '<span class="pill pill-warn" title="Δεν έχει δεθεί ακόμη με προϊόν">χωρίς προϊόν</span>' : ''}
      ${noDept(p) ? '<span class="pill pill-warn" title="Χωρίς τμήμα — όρισε τμήμα στο έργο">χωρίς τμήμα</span>' : ''}
    </div>
    <div class="pj-meta">
      ${p.clientName ? `<span>${I.user} ${esc(p.clientName)}</span>` : ''}
      ${p.due ? `<span class="${p.due < today() && p.pstatus !== 'done' ? 'pill pill-bad' : ''}">${I.cal} ${dShort(p.due)}</span>` : ''}
      ${p.budget ? `<span>${fmtEur(p.budget)}</span>` : ''}
      ${p.todos ? `<span class="pill ${p.todos[0] === p.todos[1] ? 'pill-ok' : 'pill-info'}">☑ ${p.todos[0]}/${p.todos[1]}</span>` : ''}
      ${p.estHours ? `<span>${fmtMin(p.spentMins)} / ${p.estHours}ω</span>` : (p.spentMins ? `<span>${fmtMin(p.spentMins)}</span>` : '')}
      ${p.trend === null || p.trend === undefined ? '' : p.trend > 0 ? `<span style="color:var(--bad);font-weight:700">▲ +${p.trend}</span>`
        : p.trend < 0 ? `<span style="color:var(--ok);font-weight:700">▼ ${p.trend}</span>` : ''}
    </div>
    <div class="pj-prog"><div class="bar"><span class="ok" style="width:${p.pct}%"></span></div>
      <small class="mut">${p.done}/${p.total} (${p.pct}%)</small></div>
    ${p.canEdit ? `<button class="btn btn-sm btn-o pj-more" data-pjmore="${p.id}" title="Ενέργειες έργου">⋯</button>` : ''}
  </div>`;

  const group = (key, icon, title, sub, cards, emptyTxt) => `
    <div class="card kb-group">
      <div class="card-h kb-ghead" data-pgrp="${key}">
        <span class="kb-gbar" style="background:${key === 'client' ? '#7b5cd6' : '#0090dd'}"></span>
        ${icon} ${title} <span class="kb-n">${cards.length}</span>
        <span style="flex:1"></span><span class="kb-gchev ${st.closed[key] ? '' : 'open'}">${I.chev}</span></div>
      <div class="card-b kb-gbody" ${st.closed[key] ? 'style="display:none"' : ''}>
        ${sub ? `<div class="mut" style="font-size:11.5px;margin:-4px 0 10px">${sub}</div>` : ''}
        ${cards.length ? cards.join('') : `<div class="mut" style="font-size:12.5px;padding:4px 2px">${emptyTxt}</div>`}
      </div></div>`;

  /* Ένας πελάτης → τα έργα του. Η ιεραρχία φαίνεται στον ίδιο πίνακα, με
     γραμμή-κεφαλίδα ανά πελάτη που οδηγεί στην καρτέλα του. */
  const byClient = list => {
    const m = new Map();
    list.forEach(p => {
      const k = p.client || 0;
      if (!m.has(k)) m.set(k, {name: p.clientName || '— χωρίς πελάτη —', items: []});
      m.get(k).items.push(p);
    });
    return [...m.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name, 'el'))
      .map(([cid, g]) => {
        const tot = g.items.reduce((a, x) => a + x.total, 0);
        const dn = g.items.reduce((a, x) => a + x.done, 0);
        return `<tr class="pj-cgrp"><td colspan="${d.canCreate ? 9 : 8}">
          ${cid ? `<a href="#/client360/${cid}">${I.user} ${esc(g.name)}</a>` : `<span>${esc(g.name)}</span>`}
          <span class="kb-n">${g.items.length} έργα</span>
          <span class="mut" style="font-weight:400;font-size:11.5px">· ${dn}/${tot} εργασίες</span></td></tr>`
          + g.items.map(cRow).join('');
      }).join('');
  };
  const cliList = clientPjs.filter(hit);
  const rndList = rndPjs.filter(hit);
  const opsList = [];
  roots.filter(hit).forEach(p => { opsList.push(pjCard(p, 0)); kids(p.id).filter(hit).forEach(k => opsList.push(pjCard(k, 1))); });

  c.innerHTML = `
  <div class="fbar">
    ${fChip('Αναζήτηση', `<input class="fchip-s" id="prQ" value="${esc(st.q)}"
      placeholder="όνομα έργου, πελάτη, κατάσταση…" style="width:250px">`, !!st.q, '')}
    ${clientPjs.some(noProd) ? `<button type="button" class="fchip fchip-b${st.noprod ? ' on' : ''}" id="prNoProd"
      title="Έργα πελατών που δεν έχουν δεθεί με προϊόν">${st.noprod ? '✓ ' : ''}Χωρίς προϊόν
      <b>${clientPjs.filter(noProd).length}</b></button>` : ''}
    ${d.projects.some(noDept) ? `<button type="button" class="fchip fchip-b${st.nodept ? ' on' : ''}" id="prNoDept"
      title="Έργα χωρίς τμήμα (παλιά) — τα βλέπουν μόνο οι Full· όρισε τμήμα">${st.nodept ? '✓ ' : ''}Χωρίς τμήμα
      <b>${d.projects.filter(noDept).length}</b></button>` : ''}
    <span class="fbar-sp"></span>
    <span class="fbar-note">${d.projects.length} έργα</span>
    ${d.canRecur ? `<button class="fchip" id="prRec">${I.repeat} Επαναλαμβανόμενα</button>` : ''}
    ${d.canCreate ? `<button class="fchip fchip-go" id="prNew">${I.plus} Νέο project</button>` : ''}
  </div>
  ${MOB
    ? group('client', I.rocket, 'Έργα πελατών', 'με budget, εκτίμηση & deadline', cliList.map(p => pjCard(p, 0)),
        'Κανένα έργο πελάτη — φτιάξε ένα με «Νέο project» ή από κερδισμένη προσφορά.')
      + (rndList.length ? group('rnd', '🔬', 'Εσωτερική ανάπτυξη & R&D', 'δικά μας προϊόντα — επένδυση, όχι χρέωση',
        rndList.map(p => pjCard(p, 0)), '') : '')
      + (opsList.length ? group('ops', I.building, 'Λειτουργικά projects', 'τμήματα & καθημερινή λειτουργία (tickets)', opsList,
        'Κανένα λειτουργικό project.') : '')
    : `<div class="card"><div class="card-h">${I.rocket} Έργα πελατών <span class="mut" style="font-weight:400;font-size:11.5px">ένας πελάτης → τα έργα του → οι εργασίες τους στις ομάδες</span></div>
    <table class="tbl"><thead><tr>
    <th>Έργο</th><th>Πελάτης</th><th>Κατάσταση</th><th>Deadline</th><th>Budget</th><th>Παραδοτέα</th><th>Χρόνος / εκτίμηση</th><th>Πρόοδος</th>${d.canCreate ? '<th></th>' : ''}</tr></thead>
    <tbody>${cliList.length ? byClient(cliList) : `<tr><td colspan="9" class="empty">Κανένα έργο πελάτη — φτιάξε ένα με «Νέο project» ή από κερδισμένη προσφορά 💼</td></tr>`}</tbody></table></div>
  ${rndList.length ? `<div class="card"><div class="card-h">🔬 Εσωτερική ανάπτυξη &amp; R&amp;D
    <span class="mut" style="font-weight:400;font-size:11.5px">δικά μας προϊόντα — ο χρόνος εδώ είναι επένδυση, όχι χρέωση</span>
    <span class="kb-n" style="margin-left:auto">${rndList.length}</span></div>
    <table class="tbl"><thead><tr>
    <th>Έργο</th><th>Προϊόν που εξελίσσεται</th><th>Κατάσταση</th><th>Deadline</th><th>Budget</th><th>Χρόνος / εκτίμηση</th><th>Πρόοδος</th>${d.canCreate ? '<th></th>' : ''}</tr></thead>
    <tbody>${rndList.map(p => `<tr class="${p.archived ? 'mut' : ''}">
      <td><span class="dot" style="background:${p.health ? hC[p.health] : p.color};width:11px;height:11px;margin-right:8px"></span>
        <a href="#/board/${p.id}" style="font-weight:700">${esc(p.name)}</a></td>
      <td>${p.productName ? esc(p.productName) : '<span class="mut">νέα έρευνα</span>'}</td>
      <td>${p.pstatus ? `<span class="pill pill-info">${psL[p.pstatus]}</span>` : '—'}</td>
      <td class="${p.due && p.due < today() && p.pstatus !== 'done' ? 'pill pill-bad' : ''}">${p.due ? dShort(p.due) : '—'}</td>
      <td>${p.budget ? fmtEur(p.budget) : '—'}</td>
      <td style="min-width:130px">${burnBar(p)}</td>
      <td style="min-width:110px"><div class="bar"><span class="ok" style="width:${p.pct}%"></span></div>
        <small class="mut">${p.done}/${p.total}</small></td>
      ${d.canCreate ? `<td>${p.canEdit ? `<button class="btn btn-sm btn-o" data-edit="${p.id}">${I.edit} </button>
        <button class="btn btn-sm btn-o" data-arch="${p.id}">${p.archived ? '↩' : (I.box)}</button>` : ''}</td>` : ''}</tr>`).join('')}
    </tbody></table></div>` : ''}
  ${roots.length ? `<div class="card"><div class="card-h">${I.building} Λειτουργικά projects <span class="mut" style="font-weight:400;font-size:11.5px">τμήματα & καθημερινή λειτουργία (tickets)</span></div>
    <table class="tbl"><thead><tr>
    <th>Project</th><th>Πελάτης</th><th>Κατάσταση</th><th>Ανοιχτά</th><th>Πρόοδος</th><th>Τάση 7ημ</th>${d.canCreate ? '<th></th>' : ''}</tr></thead>
    <tbody>${roots.filter(hit).map(p => row(p, 0) + kids(p.id).filter(hit).map(k => row(k, 1)).join('')).join('')}</tbody></table></div>` : ''}`}
  <div id="prExtra"></div>`;
  let pqt;
  cnpSearch('prQ', v => { st.q = v; return R.projects(); }, 300);
  $$('.kb-ghead[data-pgrp]').forEach(h => h.onclick = e => {
    if (e.target.closest('a,button')) { return; }
    const k = h.dataset.pgrp; st.closed[k] = !st.closed[k];
    h.nextElementSibling.style.display = st.closed[k] ? 'none' : '';
    h.querySelector('.kb-gchev').classList.toggle('open', !st.closed[k]);
  });
  if (!d.canCreate) return;
  const openProj = p => {
    closeDrawer();
    p = p || {visible: true, members: [], teams: []};
    const ovl = document.createElement('div'); ovl.className = 'ovl';   // κλικ έξω ΔΕΝ κλείνει
    const dr = document.createElement('div'); dr.className = 'drawer';
    dr.innerHTML = `
    <div class="drawer-h"><h2>${p.id ? esc(p.name) : 'Νέο project'}</h2><button class="drawer-x" id="dX">✕</button></div>
    <div class="drawer-b"><div class="card"><div class="card-b">
      <label class="lbl">Τι είδους έργο είναι</label>
      <div class="kindpick" id="pjKindPick">
        <button type="button" class="kp" data-k="client">
          <span class="kp-h">${I.rocket}<b>Έργο πελάτη</b></span>
          <span class="kp-d">Δουλειά ΓΙΑ πελάτη — χρεώνεται, μπαίνει στην καρτέλα του</span></button>
        <button type="button" class="kp" data-k="internal">
          <span class="kp-h">${I.box}<b>Εσωτερικό / R&amp;D</b></span>
          <span class="kp-d">Δικό μας προϊόν — επένδυση, χωρίς πελάτη</span></button>
        ${p.kind === 'dept' ? `<button type="button" class="kp" data-k="dept">
          <span class="kp-h">${I.building}<b>Ουρά department</b></span>
          <span class="kp-d">Παλαιό — μένει μόνο για τα υπάρχοντα έργα</span></button>` : ''}
      </div>
      <input type="hidden" id="pjKind" value="${p.kind === 'internal' || p.kind === 'dept' ? p.kind : 'client'}">
      <div class="mut" style="font-size:11.5px;margin:7px 0 13px" id="pjKindHint"></div>
      <label class="lbl">Όνομα</label><input class="inp" id="pjName" value="${esc(p.name || '')}">
      <div class="frow" style="margin-top:11px">
        <div id="pjCliBox"><label class="lbl">Πελάτης <span class="mut" style="font-weight:400">— γράψε και <b>διάλεξε</b> από τη λίστα</span></label>
          <input class="inp" id="pjCli" list="pjCliL" autocomplete="off" placeholder="όνομα, επωνυμία ή email…"
          value="${esc(p.clientName ? p.clientName + ' (#' + p.client + ')' : '')}"><datalist id="pjCliL"></datalist>
          <input type="hidden" id="pjCliId" value="${p.client || ''}">
          <div id="pjCliS" class="mut" style="font-size:11px;margin-top:3px"></div></div>
        <div id="pjParBox"><label class="lbl">Υπο-έργο του</label><select class="inp" id="pjPar"><option value="">— αυτοτελές έργο —</option>
          ${clientPjs.filter(r => r.id !== p.id).map(r => `<option value="${r.id}" ${r.id === p.parent ? 'selected' : ''}>${esc(r.name)}${r.clientName ? ' — ' + esc(r.clientName) : ''}</option>`).join('')}</select>
          <div id="pjParS" class="mut" style="font-size:11px;margin-top:3px"></div></div>
        <div><label class="lbl">Χρώμα</label><input class="inp" type="color" id="pjColor" value="${p.color || '#0090dd'}" style="height:40px;padding:4px"></div>
        <div><label class="lbl">Κατάσταση</label><select class="inp" id="pjPs"><option value="">—</option>
          ${Object.entries(psL).map(([k, v]) => `<option value="${k}" ${k === p.pstatus ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div><label class="lbl">Υγεία</label><select class="inp" id="pjH"><option value="">—</option>
          <option value="green" ${p.health === 'green' ? 'selected' : ''}>🟢 Καλά</option>
          <option value="yellow" ${p.health === 'yellow' ? 'selected' : ''}>🟡 Προσοχή</option>
          <option value="red" ${p.health === 'red' ? 'selected' : ''}>🔴 Πρόβλημα</option></select></div>
        <div><label class="lbl">Προϊόν <span class="mut" style="font-weight:400">— προαιρετικό· δένεται και αργότερα</span></label>
          <select class="inp" id="pjProd"><option value="">— χωρίς προϊόν (γενική εργασία) —</option></select>
          <div id="pjProdS" class="mut" style="font-size:11px;margin-top:3px"></div></div>
        <div><label class="lbl">Τμήμα <span class="mut" style="font-weight:400">— ποιο το αναλαμβάνει</span></label>
          <select class="inp" id="pjDept"><option value="">— διάλεξε τμήμα —</option>
          ${d.depts.map(dp => `<option value="${dp.id}" ${dp.id === p.dept ? 'selected' : ''}>${esc(dp.name)}</option>`).join('')}</select>
          <div class="mut" style="font-size:11px;margin-top:3px">${p.kind === 'dept'
            ? 'Τα tickets αυτής της ομάδας γίνονται εργασίες εδώ.'
            : 'Support = δυσλειτουργία · Sales = νέα απαίτηση · Accounting = τιμολόγηση'}</div></div>
        <div><label class="lbl">${I.coin} Budget €</label><input class="inp" id="pjBud" value="${p.budget ?? ''}" placeholder="π.χ. 3000"></div>
        <div><label class="lbl">⏱ Εκτίμηση ωρών</label><input class="inp" id="pjEst" value="${p.estHours ?? ''}" placeholder="π.χ. 40"></div>
        <div><label class="lbl">Έναρξη</label><input type="date" class="inp" id="pjStart" value="${p.start || ''}"></div>
        <div><label class="lbl">Deadline</label><input type="date" class="inp" id="pjDue" value="${p.due || ''}"></div>
        <div><label class="lbl">Υπεύθυνος έργου <span class="mut" style="font-weight:400">— σε αυτόν κλιμακώνουν οι χαμένες προθεσμίες</span></label>
          <select class="inp" id="pjMgr"><option value="">— κανείς —</option>
          ${S.boot.admins.map(a => `<option value="${a.id}" ${a.id === (p.id ? p.manager : S.boot.me.id) ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
      </div>
      ${p.id && p.kind === 'client' ? (() => {
        const cost = +S.boot.costPerHour || 0;
        const spentCost = cost ? p.spentMins / 60 * cost : null;
        return `<div style="margin-top:12px;padding:12px 15px;border-radius:11px;background:var(--line)">
        <b style="font-size:12.5px;color:var(--ink)">${I.chart} Πορεία έργου</b>
        <div class="mut" style="font-size:12px;margin-top:5px;line-height:1.9">
          Tasks: <b>${p.done}/${p.total}</b> (${p.pct}%) · Χρόνος: <b>${fmtMin(p.spentMins)}</b>${p.estHours ? ` από εκτίμηση <b>${p.estHours}ω</b>` : ''}<br>
          ${p.budget ? `Budget: <b>${fmtEur(p.budget)}</b>` : ''}${spentCost !== null && p.budget ? ` · Κόστος ως τώρα: <b style="${spentCost > p.budget ? 'color:var(--bad)' : ''}">${fmtEur(spentCost)}</b> · Περιθώριο: <b style="${p.budget - spentCost < 0 ? 'color:var(--bad)' : 'color:var(--ok)'}">${fmtEur(p.budget - spentCost)}</b>` : ''}
        </div></div>`;
      })() : ''}
      <label style="display:flex;gap:6px;align-items:center;margin-top:11px;font-size:13px">
        <input type="checkbox" id="pjVis" ${p.visible ? 'checked' : ''}> Ορατό στον πελάτη (portal)</label>
      <label class="lbl" style="margin-top:14px">${I.lock} Ποιος βλέπει αυτό το έργο</label>
      <div class="mut" style="font-size:11.5px;margin-bottom:7px">Οι διαχειριστές το βλέπουν πάντα. Αν δεν επιλέξεις κανέναν, το έργο
        είναι <b>ανοιχτό</b> σε όποιον έχει την ενότητα «Έργα & υλοποιήσεις». Μόλις επιλέξεις έστω έναν, <b>περιορίζεται</b> σε αυτούς —
        ονομαστικά ή σε ολόκληρη ομάδα (δεν χρειάζεται να μπει κάποιος στην ομάδα για να πάρει ένα έργο της).</div>
      <div id="pjAccWarn"></div>
      <label class="lbl" style="margin-top:4px">Μέλη (agents με πρόσβαση)</label>
      <div style="display:flex;gap:10px;flex-wrap:wrap">${S.boot.admins.filter(a => !a.full).map(a =>
        `<label style="font-size:12.5px;display:flex;gap:4px"><input type="checkbox" class="pjM" value="${a.id}"
          ${p.members.includes(a.id) ? 'checked' : ''}> ${esc(a.name)}</label>`).join('') || '<span class="mut">όλοι είναι διαχειριστές</span>'}</div>
      <label class="lbl" style="margin-top:10px">Ομάδες με πρόσβαση</label>
      <div style="display:flex;gap:10px;flex-wrap:wrap">${d.teams.map(t =>
        `<label style="font-size:12.5px;display:flex;gap:4px"><input type="checkbox" class="pjT" value="${t.id}"
          ${p.teams.includes(t.id) ? 'checked' : ''}> <span class="dot" style="background:${t.color}"></span>${esc(t.name)}</label>`).join('') || '<span class="mut">—</span>'}</div>
      <div style="margin-top:14px;display:flex;gap:9px;align-items:center">
        <button class="btn btn-p" id="pjSave">Αποθήκευση</button>
        ${p.id ? `<button class="btn btn-o" id="pjArch">${p.archived ? '↩ Επαναφορά' : I.box + ' Αρχειοθέτηση'}</button>` : ''}
        ${p.id && d.canDelete ? `<button class="btn btn-o" id="pjDel" style="color:var(--bad);margin-left:auto">${I.trash} Διαγραφή έργου</button>` : ''}</div>
    </div></div>
    ${p.id && p.canPmNotes ? `<div class="card pm-notes"><div class="card-h">${I.lock} Σημειώσεις υπεύθυνου έργου
        <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">ιδιωτικές — δεν τις βλέπει κανένας εμπλεκόμενος</span></div>
      <div class="card-b">
        <textarea class="inp" id="pjPmN" rows="5" placeholder="Ρίσκα, συνεννοήσεις, τι να προσέξω, τι δεν λέω στον πελάτη…">${esc(p.pmNotes || '')}</textarea>
        <div style="display:flex;gap:9px;align-items:center;margin-top:8px">
          <button class="btn btn-o btn-sm" id="pjPmSave">Αποθήκευση σημειώσεων</button>
          <span class="mut" style="font-size:11px">Ορατές μόνο σε εσένα και στους διαχειριστές.</span></div>
      </div></div>` : ''}
    ${p.id ? `<div class="card"><div class="card-h">${I.box} Modules της υλοποίησης
        <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">κάθε module ανοίγει το checklist του</span></div>
      <div class="card-b" id="pjMods"><div class="skel" style="height:50px"></div></div></div>` : ''}
    ${p.id ? `<div class="card"><div class="card-h">${I.list} Εργασίες του έργου
        <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">η καθεμία ανήκει σε ένα department</span></div>
      <div class="card-b" id="pjTasks"><div class="skel" style="height:60px"></div></div></div>`
      : `<div class="card"><div class="card-b mut" style="font-size:12.5px;padding:14px 16px">
        ${I.list} Οι εργασίες μπαίνουν μόλις αποθηκευτεί το έργο.</div></div>`}
    ${p.id ? `<div class="card"><div class="card-h">${I.clipboard} Τι περιλαμβάνει το έργο — παραδοτέα</div>
      <div class="card-b" id="pjTodos"><div class="skel" style="height:50px"></div></div></div>` : ''}
    ${p.id ? `<div class="card"><div class="card-h">${I.link} Δημόσιο link για τον πελάτη</div>
      <div class="card-b" id="pjShare"><div class="skel" style="height:50px"></div></div></div>` : ''}</div>`;
    document.body.append(ovl, dr);
    requestAnimationFrame(() => { ovl.classList.add('show'); dr.classList.add('show'); });
    $('#dX').onclick = () => cnpAskClose(dr);
    clientAuto('pjCli', 'pjCliL', 'pjCliId', 'pjCliS');
    /* Ο κατάλογος προϊόντων: πρώτα όσα ΕΧΕΙ ο πελάτης, μετά τα υπόλοιπα. Αν διαλέξεις
       προϊόν που δεν έχει, μπαίνει μόνο του στην καρτέλα του — γιατί συχνά το έργο
       ξεκινά πριν βγει η χρέωση. */
    const loadProds = async () => {
      const sel = $('#pjProd', dr); if (!sel) { return; }
      openProj._cat = openProj._cat || await api('catalog_products').catch(() => null);
      const cat = openProj._cat; if (!cat) { return; }
      const cid = +$('#pjCliId', dr).value || 0;
      let owned = [];
      if (cid) {
        const t = await api('client_tree&client=' + cid).catch(() => null);
        owned = t ? t.products.filter(x => x.status === 'active').map(x => +x.id) : [];
      }
      const cur = +(sel.value || p.product || 0);
      const opt = x => `<option value="${x.id}" ${+x.id === cur ? 'selected' : ''}>${esc(x.name)}</option>`;
      const mine = cat.products.filter(x => owned.includes(+x.id));
      const rest = cat.products.filter(x => !owned.includes(+x.id));
      sel.innerHTML = '<option value="">— χωρίς προϊόν (γενική εργασία) —</option>'
        + (mine.length ? `<optgroup label="Τα προϊόντα του πελάτη">${mine.map(opt).join('')}</optgroup>` : '')
        + (rest.length ? `<optgroup label="Υπόλοιπος κατάλογος — θα προστεθεί στον πελάτη">${rest.map(opt).join('')}</optgroup>` : '');
      const st = $('#pjProdS', dr);
      if (st && $('#pjKind', dr) && $('#pjKind', dr).value === 'internal') {
        st.textContent = 'ποιο δικό μας προϊόν εξελίσσεται — κενό = νέα έρευνα ή νέο προϊόν';
      } else if (st) {
        st.textContent = !cid ? 'διάλεξε πρώτα πελάτη'
          : (mine.length ? mine.length + ' προϊόντα στην καρτέλα του πελάτη · χωρίς προϊόν = γενική εργασία, τη δένεις όποτε ανοίξει το είδος'
                         : 'ο πελάτης δεν έχει δηλωμένα προϊόντα — διάλεξε από τον κατάλογο ή άφησέ το κενό και δέσε το αργότερα');
      }
      if ($('#pjKind', dr) && $('#pjKind', dr).value === 'internal') {
        /* Χωρίς πελάτη δεν υπάρχει «τα προϊόντα του» — μόνο ο κατάλογός μας. */
        sel.innerHTML = '<option value="">— νέα έρευνα / νέο προϊόν —</option>'
          + cat.products.map(x => `<option value="${x.id}" ${+x.id === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
      }
    };
    loadProds();
    /* «Υπο-έργο του»: μόνο τα έργα ΤΟΥ πελάτη που διαλέχτηκε — η λίστα όλων των
       πελατών δεν βοηθά να βρεις τίποτα. Χωρίς πελάτη ακόμη, δείχνει όλα. */
    const loadParents = () => {
      const sel = $('#pjPar', dr); if (!sel) { return; }
      const cid = +$('#pjCliId', dr).value || 0;
      const cur = +sel.value || p.parent || 0;
      const list = clientPjs.filter(r => r.id !== p.id && (!cid || r.client === cid || r.id === cur));
      sel.innerHTML = '<option value="">— αυτοτελές έργο —</option>'
        + list.map(r => `<option value="${r.id}" ${r.id === cur ? 'selected' : ''}>${esc(r.name)}${!cid && r.clientName ? ' — ' + esc(r.clientName) : ''}</option>`).join('');
      const hint = $('#pjParS', dr);
      if (hint) { hint.textContent = cid ? (list.length ? list.length + ' έργα του πελάτη' : 'ο πελάτης δεν έχει άλλο έργο') : 'διάλεξε πρώτα πελάτη για να δεις μόνο τα δικά του'; }
    };
    loadParents();
    { let pt = null;
      const again = () => { clearTimeout(pt); pt = setTimeout(() => { loadProds(); loadParents(); }, 350); };
      $('#pjCli', dr).addEventListener('change', again);
      $('#pjCli', dr).addEventListener('blur', again);
      $('#pjCli', dr).addEventListener('cpick', () => { loadProds(); loadParents(); }); }

    /* ── Ο τύπος αλλάζει το νόημα των πεδίων, όχι μόνο μια τιμή ──────────────
       Σε ΕΣΩΤΕΡΙΚΟ έργο δεν υπάρχει πελάτης (η δουλειά είναι δική μας) και το
       «προϊόν» δεν σημαίνει «τι αγόρασε» αλλά «ΤΙ ΕΞΕΛΙΣΣΟΥΜΕ». Αν άφηνα τα
       πεδία ίδια, ο χειριστής θα κόλλαγε εσωτερική ανάπτυξη σε τυχαίο πελάτη —
       και το κόστος της θα φαινόταν ως δουλειά για εκείνον. */
    const kindSync = () => {
      const k = $('#pjKind', dr).value;
      const internal = k === 'internal';
      /* Κρύβουμε ΤΟ ΚΕΛΙ (ετικέτα + πεδίο), όχι το input: ο clientAuto έχει
         παρεμβάλει δικό του .cpick wrapper γύρω από το input. */
      const cliBox = $('#pjCliBox', dr);
      const visBox = $('#pjVis', dr).closest('label');
      /* Υπο-έργο: η λίστα είναι έργα ΠΕΛΑΤΩΝ — σε εσωτερικό έργο δεν σημαίνει τίποτα. */
      const parBox = $('#pjParBox', dr);
      if (cliBox) { cliBox.hidden = internal; }
      if (visBox) { visBox.hidden = internal; }
      if (parBox) { parBox.hidden = internal; }
      if (internal) {
        $('#pjCliId', dr).value = '';
        $('#pjVis', dr).checked = false;
        if ($('#pjPar', dr)) { $('#pjPar', dr).value = ''; }
      }
      $$('.kp', dr).forEach(b => b.classList.toggle('on', b.dataset.k === k));
      const pl = $('#pjProd', dr) ? $('#pjProd', dr).closest('div').querySelector('.lbl') : null;
      if (pl) {
        pl.innerHTML = internal
          ? 'Ποιο προϊόν εξελίσσεται <span class="mut" style="font-weight:400">— κενό = νέα έρευνα / νέο προϊόν</span>'
          : 'Προϊόν <span class="mut" style="font-weight:400">— προαιρετικό· δένεται και αργότερα</span>';
      }
      const hint = $('#pjKindHint', dr);
      if (hint) {
        hint.textContent = internal
          ? 'Δική μας ανάπτυξη: χωρίς πελάτη, ο χρόνος δεν χρεώνεται σε κανέναν, το κόστος μετριέται ανά προϊόν.'
          : (k === 'dept' ? 'Παλιά ουρά τμήματος — μένει μόνο για τα υπάρχοντα έργα.'
                          : 'Δουλειά ΓΙΑ πελάτη: πελάτης και τμήμα υποχρεωτικά.');
      }
      loadProds();
    };
    $$('.kp', dr).forEach(b => b.onclick = () => { $('#pjKind', dr).value = b.dataset.k; kindSync(); });
    kindSync();
    /* Modules του έργου: ποια δικά μας προϊόντα παραδίδονται και πόσο έχει
       προχωρήσει το checklist του καθενός. Κλικ στο module → οι εργασίες του
       με την πρόοδο των ελέγχων· κλικ στην εργασία → το checklist. */
    const modState = openProj._mods = openProj._mods || window.CNP.cnpUiObj('grp:projmods');
    const loadMods = async () => {
      const box = $('#pjMods', dr); if (!box) return;
      const md = await api('project_modules&project=' + p.id).catch(() => null);
      if (!md) { box.innerHTML = '<div class="mut">Δεν φορτώθηκαν</div>'; return; }
      const canEdit = p.canEdit !== false;
      const line = t => `<div class="set-row ${t.delivery ? 'dlv-task' : ''}" style="gap:8px;padding-left:22px;flex-wrap:wrap">
        <span class="dot" style="background:${t.done ? 'var(--ok)' : '#8595ac'};width:8px;height:8px;flex:none"></span>
        <a href="javascript:" data-mtask="${t.id}" style="flex:1;min-width:0;font-weight:600;${t.done ? 'text-decoration:line-through;opacity:.6' : ''}">${t.delivery ? I.checkSquare + ' ' : ''}${esc(t.title)}</a>
        ${t.checks[1] ? `<span class="pill ${t.checks[0] >= t.checks[1] ? 'pill-ok' : 'pill-mut'}" title="${t.delivery ? 'Ενέργειες παράδοσης — υποχρεωτικές' : 'Έλεγχοι'}">☑ ${t.checks[0]}/${t.checks[1]}</span>` : ''}
        <span class="mut" style="font-size:11px">${esc(t.assignee || '—')}</span>
        <span class="${t.due && t.due < today() && !t.done ? 'pill pill-bad' : 'mut'}" style="font-size:11px;white-space:nowrap">${t.due ? dShort(t.due) : '—'}</span>
        ${(t.items || []).length ? `<div class="dlv-items" style="flex-basis:100%">${t.items.map(it => `<label class="${it.done ? 'ok' : ''}">
          <input type="checkbox" data-dchk="${it.id}" ${it.done ? 'checked' : ''}><span>${esc(it.title)}</span></label>`).join('')}</div>` : ''}
      </div>`;
      const mod = m => {
        const open = modState[m.id] !== false;
        const pct = m.total ? Math.round(m.done / m.total * 100) : 0;
        return `<div class="mod-card" style="border-left-color:${m.color}">
          <div class="mod-head" data-modtoggle="${m.id}">
            <span class="kb-gchev ${open ? 'open' : ''}">${I.chev}</span>
            <b>${esc(m.name)}</b>
            ${m.product ? `<span class="pill pill-mut" style="font-size:10px">${esc(m.product)}</span>` : ''}
            <span style="flex:1"></span>
            <div class="bar" style="width:110px"><span class="${pct === 100 ? 'ok' : ''}" style="width:${pct}%;${pct < 100 ? 'background:' + m.color : ''}"></span></div>
            <small class="mut" style="font-variant-numeric:tabular-nums">${m.done}/${m.total}</small>
            <button class="btn btn-sm btn-o" data-modopen="${m.id}" title="Άνοιγμα / επεξεργασία του module (όνομα, προϊόν, βήματα)">${I.edit}</button>
          </div>
          ${open ? `<div class="mod-body">${m.tasks.map(line).join('') || '<div class="mut" style="font-size:12px;padding-left:22px">Χωρίς βήματα.</div>'}</div>` : ''}
        </div>`;
      };
      const avail = md.available.filter(a => !md.modules.some(m => m.id === a.id));
      box.innerHTML = `
        ${md.modules.map(mod).join('') || '<div class="mut" style="font-size:12.5px;padding:2px 0 8px">Κανένα module ακόμη — πρόσθεσε ποιο δικό μας προϊόν παραδίδει αυτό το έργο.</div>'}
        ${canEdit ? `<div style="margin-top:10px"><button class="btn btn-o btn-sm" id="pjModAssign">${I.box} Ανάθεση προϊόντων${avail.length ? '' : ' (όλα μέσα)'}</button></div>` : ''}`;
      $$('[data-modtoggle]', box).forEach(h => h.onclick = e => { if (e.target.closest('[data-modopen]')) return; modState[+h.dataset.modtoggle] = modState[+h.dataset.modtoggle] === false; loadMods(); });
      $$('[data-modopen]', box).forEach(b => b.onclick = e => { e.stopPropagation(); window.CNP.openModule(+b.dataset.modopen); });
      $$('[data-mtask]', box).forEach(a => a.onclick = () => { closeDrawer(); openTask(+a.dataset.mtask); });
      /* Οι ενέργειες παράδοσης τσεκάρονται επί τόπου — δεν χρειάζεται να
         ανοίξεις την εργασία για κάθε μία. */
      $$('[data-dchk]', box).forEach(c => c.onchange = async () => {
        await api('check_toggle', {id: +c.dataset.dchk});
        c.closest('label').classList.toggle('ok', c.checked);
        loadMods();
      });
      const asg2 = $('#pjModAssign', box);
      if (asg2 && window.openAssignModules) {
        asg2.onclick = () => window.openAssignModules(p.id, () => { openProj(p); });
      }
    };
    loadMods();

    /* Εργασίες μέσα στο ίδιο το έργο: εδώ στήνεις το πλάνο παράδοσης χωρίς να
       πας στο board και χωρίς να ψάχνεις το έργο σε dropdown. Η ομάδα ορίζεται
       με τη δημιουργία — αλλιώς η εργασία μένει αζήτητη. */
    const loadTasks = async () => {
      const box = $('#pjTasks', dr); if (!box) return;
      const bd = await api('board&project=' + p.id).catch(() => null);
      if (!bd) { box.innerHTML = '<div class="mut">Δεν φορτώθηκαν</div>'; return; }
      const all = [];
      bd.columns.forEach(col => col.tasks.forEach(t => all.push(Object.assign({st: col.status}, t))));
      const depOf = id => (S.boot.depts || []).find(x => x.id === +id);
      /* Ο λογαριασμός «Support Team / Cloud On» είναι ταυτότητα, όχι άνθρωπος — δεν αναλαμβάνει. */
      const isSvcAcct = a => /support team|\bbot\b/i.test(a.name || '') || String(a.name || '').trim() === 'Cloud On';
      const open = all.filter(t => !t.done), done = all.filter(t => t.done);
      const line = t => {
        const dp = depOf(t.dept);
        return `<div class="set-row" style="gap:8px">
          <span class="dot" style="background:${dp ? dp.color : '#8595ac'};width:8px;height:8px;flex:none"></span>
          <a href="javascript:" data-ptask="${t.id}" style="flex:1;min-width:0;font-weight:600;${t.done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(t.title)}</a>
          ${dp ? `<span class="pill pill-mut">${esc(dp.name)}</span>`
            : '<span class="pill pill-warn">χωρίς department</span>'}
          ${/* (04/11/2026) ΧΡΕΩΝΕΤΑΙ στον κάτοχο: Μπάλα, αλλιώς Ανάθεση (cnpHolder) — όχι πάντα στον ανάδοχο.
               Το ⚡ λέει ότι η μπάλα είναι σε άλλον από τον ανάδοχο· το κλικ αλλάζει την ανάθεση όπως πριν. */''}
          <button type="button" class="pj-asg${cnpHolder(t) ? '' : ' none'}" data-pasg="${t.id}" title="${cnpHolder(t) ? (t.ball && t.ball !== t.assignee ? 'Μπάλα: ' + esc(adminName(t.ball)) + (t.assignee ? ' · Ανάθεση: ' + esc(adminName(t.assignee)) : '') : 'Ανατέθηκε σε ' + esc(adminName(cnpHolder(t)))) + ' — κλικ για αλλαγή ανάθεσης' : 'Χωρίς ανάθεση — κλικ για να αναθέσεις'}">
            ${cnpHolder(t) ? `<span class="ava">${esc(adminIni(cnpHolder(t)))}</span> ${t.ball && t.ball !== t.assignee ? '⚡' : ''}${esc(adminName(cnpHolder(t)).split(' ')[0])}` : '👤 ανάθεση…'}</button>
          <span class="${t.due && t.due < today() && !t.done ? 'pill pill-bad' : 'mut'}" style="font-size:11px;white-space:nowrap">${t.due ? dShort(t.due) : '—'}</span>
        </div>`;
      };
      box.innerHTML = `
        ${bd.meta && bd.meta.deptSplit.length ? `<div class="us-strip" style="margin-bottom:11px">${bd.meta.deptSplit.map(x => {
          const dp = depOf(x.dept);
          return `<span class="us-chip ${x.total === x.done ? 'done' : (x.late ? 'late' : '')}">
            <i style="background:${dp ? dp.color : '#8595ac'}">${esc(dp ? dp.icon : '?')}</i>
            ${esc(dp ? dp.name : 'Χωρίς department')} <b>${x.done}/${x.total}</b></span>`;
        }).join('')}</div>` : ''}
        ${open.map(line).join('')}
        ${done.length ? `<details style="margin-top:6px"><summary class="mut" style="font-size:12px;cursor:pointer">Ολοκληρωμένες (${done.length})</summary>${done.map(line).join('')}</details>` : ''}
        ${!all.length ? '<div class="mut" style="font-size:12.5px;padding:2px 0 8px">Καμία εργασία ακόμη — γράψε την πρώτη παρακάτω.</div>' : ''}
        <div class="set-row" style="gap:7px;margin-top:10px">
          <input class="inp" id="pjTNew" placeholder="Νέα εργασία… (Enter)" style="flex:1;min-width:150px">
          <select class="inp" id="pjTDep" style="width:auto;min-width:150px">
            <option value="">— διάλεξε department —</option>
            ${(S.boot.depts || []).map(u => `<option value="${u.id}">${esc(u.name)}</option>`).join('')}</select>
          <select class="inp" id="pjTAsg" style="width:auto;min-width:150px" title="Σε ποιον ανατίθεται η νέα εργασία">
            <option value="">— ανάθεση σε… —</option>
            <option value="${S.boot.me.id}">σε εμένα (${esc(adminName(S.boot.me.id))})</option>
            ${(S.boot.admins || []).filter(a => a.id !== S.boot.me.id && !isSvcAcct(a)).map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>
          <button class="btn btn-p btn-sm" id="pjTAdd">+</button></div>`;
      $$('[data-ptask]', box).forEach(a => a.onclick = () => { closeDrawer(); openTask(+a.dataset.ptask); });
      const add = async () => {
        const v = $('#pjTNew', box).value.trim(); if (!v) return;
        const dep = +$('#pjTDep', box).value || 0;
        if (!dep) { toast('Διάλεξε department για την εργασία', true); $('#pjTDep', box).focus(); return; }
        const asg = +$('#pjTAsg', box).value || 0;
        const r = await api('quick_task', {project: p.id, dept: dep, title: v, status: 0, assignee: asg}).catch(e => ({err: e && e.message}));
        if (r && r.err) { toast(r.err, true); return; }
        toast(asg ? 'Προστέθηκε και ανατέθηκε στον ' + adminName(asg) : 'Προστέθηκε'); loadTasks();
      };
      $('#pjTAdd', box).onclick = add;
      $('#pjTNew', box).onkeydown = e => { if (e.key === 'Enter') add(); };
      /* Ανάθεση επί τόπου: κλικ στο όνομα/«ανάθεση…» → λίστα συναδέλφων. */
      $$('[data-pasg]', box).forEach(b => b.onclick = e => {
        e.stopPropagation();
        const tid = +b.dataset.pasg;
        const cur = (all.find(x => x.id === tid) || {}).assignee || 0;
        const items = [{icon: I.user, label: 'σε εμένα (' + adminName(S.boot.me.id) + ')', on: () => setAsg(tid, S.boot.me.id)}]
          .concat((S.boot.admins || []).filter(a => a.id !== S.boot.me.id && !isSvcAcct(a)).map(a => ({label: (a.id === cur ? '✓ ' : '') + a.name, on: () => setAsg(tid, a.id)})));
        if (cur) { items.push({icon: I.trash, label: 'Χωρίς ανάθεση', on: () => setAsg(tid, 0)}); }
        window.CNP.miniMenu(b, items);
      });
      const setAsg = async (tid, aid) => {
        const r = await api('save_task', {task: tid, assignee: aid}).catch(e => ({err: e && e.message}));
        if (r && r.err) { toast(r.err, true); return; }
        toast(aid ? 'Ανατέθηκε στον ' + adminName(aid) : 'Αφαιρέθηκε η ανάθεση'); loadTasks();
      };
    };
    loadTasks();

    const loadTodos = async () => {
      const box = $('#pjTodos', dr); if (!box) return;
      const dd = await api('ptodos&project=' + p.id);
      const done = dd.todos.filter(x => x.done).length;
      box.innerHTML = `
        ${dd.todos.length ? `<div class="bar" style="margin-bottom:11px"><span class="ok" style="width:${Math.round(done / dd.todos.length * 100)}%"></span></div>` : ''}
        ${dd.todos.map(x => `<div class="set-row" style="gap:9px">
          <input type="checkbox" data-tdid="${x.id}" ${x.done ? 'checked' : ''} style="width:17px;height:17px;cursor:pointer">
          <div style="flex:1;min-width:0;${x.done ? 'text-decoration:line-through;opacity:.55' : ''}">${esc(x.title)}
            ${x.done ? `<div class="mut" style="font-size:10.5px">✓ ${esc(x.doneBy || '')} · ${dShort(x.doneAt)}</div>` : ''}</div>
          <button class="btn btn-sm btn-o" data-tddel="${x.id}">✕</button></div>`).join('')
          || '<div class="empty" style="padding:14px">Γράψε τι περιλαμβάνει το έργο — ένα παραδοτέο τη φορά</div>'}
        <div style="display:flex;gap:7px;margin-top:10px">
          <input class="inp" id="tdNew" placeholder="π.χ. Στήσιμο eshop + σύνδεση Soft1 (Enter)" style="flex:1">
          <button class="btn btn-p btn-sm" id="tdAdd">+</button></div>`;
      $$('[data-tdid]', box).forEach(c => c.onchange = async () => {
        await api('ptodo_toggle', {id: +c.dataset.tdid}); loadTodos();
      });
      $$('[data-tddel]', box).forEach(b => b.onclick = async () => {
        if (!(await cnpConfirm('Διαγραφή παραδοτέου;', {danger: true, ok: I.trash + ' Διαγραφή'}))) return;
        await api('ptodo_del', {id: +b.dataset.tddel}); loadTodos();
      });
      const add = async () => {
        const v = $('#tdNew', box).value.trim(); if (!v) return;
        await api('ptodo_add', {project: p.id, title: v});
        loadTodos();
      };
      $('#tdAdd', box).onclick = add;
      $('#tdNew', box).onkeydown = e => { if (e.key === 'Enter') add(); };
    };
    loadTodos();
    const loadShare = async () => {
      const box = $('#pjShare', dr); if (!box) return;
      const s = await api('share_info&project=' + p.id).catch(() => null);
      if (!s) { box.innerHTML = '<div class="mut" style="font-size:12.5px">Μη διαθέσιμο</div>'; return; }
      if (!s.exists || s.revoked) {
        box.innerHTML = `<div class="mut" style="font-size:12.5px;margin-bottom:10px">
          Δημιούργησε έναν σύνδεσμο που δείχνει στον πελάτη την πρόοδο του έργου — <b>χωρίς κωδικούς</b>, μόνο για ανάγνωση.</div>
          <label class="lbl">Λήξη (προαιρετικά — κενό = μέχρι το κλείσιμο)</label>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <input type="date" class="inp" id="shExp" style="width:auto">
            <label style="font-size:12.5px;display:flex;gap:5px;align-items:center"><input type="checkbox" id="shCm"> Να μπορεί να στέλνει μηνύματα</label>
            <button class="btn btn-p btn-sm" id="shCreate">${I.link} Δημιουργία link</button></div>`;
        $('#shCreate', box).onclick = async () => {
          const r = await api('share_save', {project: p.id, expires_at: $('#shExp', box).value || '', can_comment: $('#shCm', box).checked});
          if (r && r.url) { toast('Ο σύνδεσμος δημιουργήθηκε'); loadShare(); }
        };
        return;
      }
      const dShort2 = s.last_view ? dShort(s.last_view) : null;
      box.innerHTML = `
        <div style="display:flex;gap:7px;margin-bottom:8px">
          <input class="inp" id="shUrl" readonly value="${esc(s.url)}" style="flex:1;font-size:12px;background:var(--line)">
          <button class="btn btn-p btn-sm" id="shCopy">${I.clipboard} Αντιγραφή</button></div>
        <div class="mut" style="font-size:12px;line-height:1.9;margin-bottom:10px">
          ${I.eye} <b>${s.views}</b> προβολές${dShort2 ? ` · τελευταία: ${dShort2}` : ' · καμία ακόμη'}
          ${s.expires_at ? ` · λήγει <b>${s.expires_at}</b>` : ' · <b>χωρίς λήξη</b> (μέχρι το κλείσιμο)'}
          ${s.can_comment ? ' · ' + I.chat + ' μηνύματα: <b>ναι</b>' : ' · ' + I.chat + ' μηνύματα: όχι'}</div>
        ${(s.comments && s.comments.length) ? `<div style="border-top:1px solid var(--line);padding-top:9px;margin-bottom:9px">
          <b style="font-size:12px">${I.chat} Μηνύματα πελάτη</b>
          ${s.comments.map(c => `<div style="font-size:12.5px;margin-top:6px;padding:7px 10px;border-radius:9px;background:${c.team ? '#eef7ff' : 'var(--line)'}">
            <b>${c.team ? '🛟 ' : ''}${esc(c.author)}</b> <span class="mut" style="font-size:10.5px">${dShort(c.at)}</span><br>${esc(c.body)}</div>`).join('')}
          <div style="display:flex;gap:7px;margin-top:8px">
            <input class="inp" id="shReply" placeholder="Απάντηση στον πελάτη…" style="flex:1;font-size:12.5px">
            <button class="btn btn-p btn-sm" id="shReplyBtn">↩</button></div></div>` : ''}
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:9px">
          <label class="lbl" style="margin:0">Λήξη</label><input type="date" class="inp" id="shExp" value="${s.expires_at || ''}" style="width:auto">
          <label style="font-size:12.5px;display:flex;gap:5px;align-items:center"><input type="checkbox" id="shCm" ${s.can_comment ? 'checked' : ''}> μηνύματα</label>
          <button class="btn btn-o btn-sm" id="shUpd">Ενημέρωση</button>
          <button class="btn btn-o btn-sm" id="shRot">${I.repeat} Νέο token</button>
          <button class="btn btn-o btn-sm" id="shRev" style="color:var(--bad);margin-left:auto">Ανάκληση</button></div>`;
      $('#shCopy', box).onclick = () => {
        const i = $('#shUrl', box); i.select(); navigator.clipboard ? navigator.clipboard.writeText(i.value).then(() => toast('Αντιγράφηκε')) : document.execCommand('copy');
      };
      $('#shUpd', box).onclick = async () => {
        await api('share_save', {project: p.id, expires_at: $('#shExp', box).value || '', can_comment: $('#shCm', box).checked});
        toast('Ενημερώθηκε'); loadShare();
      };
      $('#shRot', box).onclick = async () => {
        if (!(await cnpConfirm('Νέο token; Ο παλιός σύνδεσμος θα πάψει να ισχύει.', {ok: I.repeat + ' Νέο token'}))) return;
        await api('share_save', {project: p.id, expires_at: $('#shExp', box).value || '', can_comment: $('#shCm', box).checked, rotate: 1});
        toast('Νέος σύνδεσμος'); loadShare();
      };
      $('#shRev', box).onclick = async () => {
        if (!(await cnpConfirm('Ανάκληση του συνδέσμου; Ο πελάτης δεν θα έχει πλέον πρόσβαση.', {danger: true, ok: 'Ανάκληση'}))) return;
        await api('share_revoke', {project: p.id}); toast('Ανακλήθηκε'); loadShare();
      };
      const rb = $('#shReplyBtn', box);
      if (rb) {
        rb.onclick = async () => {
          const v = $('#shReply', box).value.trim(); if (!v) return;
          await api('share_reply', {project: p.id, body: v}); loadShare();
        };
      }
    };
    loadShare();
    /* Άδεια και τα δύο = μόνο διαχειριστές. Σιωπηλά μοιάζει «ανοιχτό σε όλους»,
       ενώ στην πράξη κανένας χειριστής δεν βλέπει το έργο. */
    const accWarn = () => {
      const box = $('#pjAccWarn', dr); if (!box) return;
      const n = $$('.pjM:checked', dr).length, g = $$('.pjT:checked', dr).length;
      box.innerHTML = (n || g)
        ? `<div class="mut" style="font-size:11.5px;margin-bottom:6px">Το βλέπουν οι διαχειριστές${n ? ` + ${n} χειριστ${n === 1 ? 'ής' : 'ές'} ονομαστικά` : ''}${g ? ` + τα μέλη ${g} ομάδ${g === 1 ? 'ας' : 'ων'}` : ''}.</div>`
        : '<div class="pill pill-info" style="margin-bottom:6px">Ανοιχτό — το βλέπει όποιος έχει την ενότητα «Έργα & υλοποιήσεις»</div>';
    };
    $$('.pjM, .pjT', dr).forEach(ch => ch.addEventListener('change', accWarn));
    accWarn();

    const pmb = $('#pjPmSave', dr);
    if (pmb) pmb.onclick = async () => {
      await api('project_pm_notes', {id: p.id, notes: $('#pjPmN', dr).value});
      toast('Οι σημειώσεις αποθηκεύτηκαν');
    };
    const arb = $('#pjArch', dr);
    if (arb) arb.onclick = async () => {
      await api('archive_project', {id: p.id});
      toast(p.archived ? 'Επανήλθε' : 'Αρχειοθετήθηκε'); closeDrawer(); R.projects();
    };
    /* Η διαγραφή παίρνει μαζί εργασίες, χρόνο, σχόλια και ιστορικό. Δεύτερη
       επιβεβαίωση όταν υπάρχουν εργασίες — το API αρνείται χωρίς αυτήν. */
    const dlb = $('#pjDel', dr);
    if (dlb) dlb.onclick = async () => {
      const n = p.total || 0;
      const msg = n
        ? `Διαγραφή του «${p.name}»; Θα σβηστούν και οι ${n} εργασίες του μαζί με τον χρόνο, τα σχόλια και το ιστορικό τους. Δεν αναιρείται.`
        : `Διαγραφή του «${p.name}»; Δεν αναιρείται.`;
      if (!(await cnpConfirm(msg, {danger: true, ok: I.trash + ' Διαγραφή'}))) return;
      if (n && !(await cnpConfirm(`Επιβεβαίωσε ξανά: ${n} εργασίες θα χαθούν οριστικά.`,
        {danger: true, ok: 'Ναι, διάγραψέ το'}))) return;
      await api('project_delete', {id: p.id, withTasks: n ? 1 : 0})
        .then(async r => { toast(`Διαγράφηκε${r.tasks ? ' μαζί με ' + r.tasks + ' εργασίες' : ''}`);
          closeDrawer(); S.boot = await api('boot'); R.projects(); })
        .catch(e => toast(e.message, true));
    };
    $('#pjSave', dr).onclick = async () => {
      const kind = $('#pjKind').value, cid = +$('#pjCliId').value || 0;
      /* Έργο πελάτη χωρίς πελάτη είναι αόρατο: δεν βγαίνει στην καρτέλα του,
         δεν χρεώνεται πουθενά. Το μπλοκάρουμε αντί να αποθηκευτεί μισό. */
      if (kind === 'client' && !cid) {
        toast('Διάλεξε πελάτη από τη λίστα — δεν αρκεί να γράψεις το όνομα', true);
        $('#pjCli').focus(); return;
      }
      /* Νέο έργο πελάτη: η αλυσίδα πελάτης → προϊόν → τμήμα δεν σπάει. Τα παλιά έργα
         σώζονται όπως είναι, για να συμπληρωθούν με την ησυχία τους. */
      const prod = $('#pjProd') ? +$('#pjProd').value || 0 : (p.product || 0);
      const dept = $('#pjDept') ? +$('#pjDept').value || 0 : (p.dept || 0);
      if (!p.id && kind === 'client' && !dept) {
        toast('Διάλεξε τμήμα — ποιο αναλαμβάνει το έργο;', true);
        $('#pjDept').focus(); return;
      }
      /* Εσωτερικό έργο: τμήμα υποχρεωτικό (ποιος το κάνει), πελάτης ΠΟΤΕ. */
      if (kind === 'internal' && !dept) {
        toast('Διάλεξε τμήμα — ποιο κάνει την ανάπτυξη;', true);
        $('#pjDept').focus(); return;
      }
      /* Αναπρογραμματισμός: αν μετακινήθηκε ημερομηνία υπάρχοντος έργου, ζητάμε
         αιτιολογία. Χωρίς αυτήν η αναφορά μεταθέσεων δείχνει «τι» αλλά ποτέ
         «γιατί» — και εκεί κρίνεται αν το πρόβλημα είναι δικό μας ή του πελάτη. */
      let reschedReason = '';
      if (p.id) {
        /* Και η ΑΦΑΙΡΕΣΗ ημερομηνίας είναι μετάθεση — αλλιώς θα ήταν ο τρόπος
           να την παρακάμψεις: σβήνεις την προθεσμία και δεν το μαθαίνει κανείς. */
        const moved = (p.start && p.start !== $('#pjStart').value)
          || (p.due && p.due !== $('#pjDue').value);
        if (moved) {
          const why = await cnpDialog({
            title: 'Το έργο μετατίθεται',
            body: `${p.due && p.due !== $('#pjDue').value
              ? ($('#pjDue').value ? 'Παράδοση: ' + dFull(p.due) + ' → ' + dFull($('#pjDue').value)
                                   : 'Αφαιρείται η προθεσμία παράδοσης (ήταν ' + dFull(p.due) + ')')
              : ($('#pjStart').value ? 'Έναρξη: ' + dFull(p.start) + ' → ' + dFull($('#pjStart').value)
                                     : 'Αφαιρείται η ημερομηνία έναρξης (ήταν ' + dFull(p.start) + ')')}\n\nΘα ειδοποιηθούν ο υπεύθυνος του έργου και οι διαχειριστές.`,
            input: '', rows: 2, max: 500, placeholder: 'Γιατί μετατίθεται; (π.χ. καθυστέρηση υλικού από τον πελάτη)',
            hint: 'Προαιρετικό — αλλά χωρίς αυτό η αναφορά δεν εξηγεί την αιτία.',
            ok: 'Αποθήκευση', cancel: 'Άκυρο'});
          if (why === null) { return; }   // «Άκυρο»/ESC σε διάλογο με πεδίο → null
          reschedReason = typeof why === 'string' ? why.trim() : '';
        }
      }
      const r = await api('save_project', {id: p.id || 0, name: $('#pjName').value, reschedReason,
        client: kind === 'internal' ? 0 : cid,
        dept: dept, product: prod,
        parent: +$('#pjPar').value || 0, color: $('#pjColor').value,
        pstatus: $('#pjPs').value, health: $('#pjH').value, visible: $('#pjVis').checked,
        kind: $('#pjKind').value, budget: $('#pjBud').value.trim(), estHours: $('#pjEst').value.trim(),
        start: $('#pjStart').value || null, due: $('#pjDue').value || null,
        manager: +$('#pjMgr').value || 0,
        members: $$('.pjM:checked', dr).map(x => +x.value), teams: $$('.pjT:checked', dr).map(x => +x.value)});
      const isNew = !p.id;
      toast('Αποθηκεύτηκε'); closeDrawer();
      S.boot = await api('boot');
      /* Μόλις γεννήθηκε το έργο, το επόμενο βήμα είναι οι εργασίες του —
         πάμε κατευθείαν στο board του αντί να το ψάχνει στη λίστα. */
      if (isNew && r && r.id) { go('board', r.id); } else { R.projects(); }
    };
  };
  { const np = $('#prNoProd'); if (np) { np.onclick = () => { st.noprod = !st.noprod; R.projects(); }; } }
  { const nd = $('#prNoDept'); if (nd) { nd.onclick = () => { st.nodept = !st.nodept; R.projects(); }; } }
  /* Το κουμπί υπάρχει ΜΟΝΟ με δικαίωμα δημιουργίας — χωρίς τον έλεγχο, όποιος
     δεν το έχει έτρωγε TypeError και η οθόνη έμενε μισοστημένη. */
  { const pn = $('#prNew'); if (pn) { pn.onclick = () => openProj(null); } }
  /* Έρχεσαι από την καρτέλα πελάτη με «Νέο έργο» — ο πελάτης είναι ήδη γνωστός. */
  if (R.projects._pre) {
    const pre = R.projects._pre; R.projects._pre = null;
    openProj({visible: true, members: [], teams: [], kind: 'client',
      client: pre.client, clientName: pre.clientName});
  }
  $$('[data-edit]').forEach(b => b.onclick = () => openProj(d.projects.find(p => p.id === +b.dataset.edit)));
  /* Κινητό: ⋯ → μενού με Επεξεργασία / Αρχειοθέτηση (τα ίδια handlers με τα κουμπιά του desktop). */
  $$('[data-pjmore]').forEach(b => b.onclick = e => {
    e.stopPropagation(); const pid = +b.dataset.pjmore; const p = d.projects.find(x => x.id === pid); if (!p) return;
    window.CNP.miniMenu(b, [
      {icon: I.edit, label: 'Επεξεργασία', on: () => openProj(p)},
      {icon: I.box, label: p.archived ? 'Επαναφορά' : 'Αρχειοθέτηση', on: async () => { await api('archive_project', {id: pid}); R.projects(); }},
    ]);
  });
  $$('[data-arch]').forEach(b => b.onclick = async () => {
    await api('archive_project', {id: +b.dataset.arch}); R.projects();
  });
  /* Οι επαναλαμβανόμενες έχουν πλέον δική τους οθόνη (30/9/2026). */
  if ($('#prRec')) $('#prRec').onclick = () => go('recurring');
};

/* ═════════ ΕΠΑΝΑΛΑΜΒΑΝΟΜΕΝΕΣ ΕΡΓΑΣΙΕΣ ═════════
   Ό,τι πρέπει να γίνεται κάθε εργάσιμη (ή εβδομάδα/μήνα) από συγκεκριμένους
   ανθρώπους. Ένας → πάει κατευθείαν σε αυτόν. Πολλοί → ειδοποιούνται όλοι και ο
   πρώτος που την αναλαμβάνει την παίρνει. Μόνο η σημερινή μετράει: η χθεσινή που
   δεν έγινε κλείνει μόνη της ως «δεν έγινε» και φαίνεται στον ρυθμό 30 ημερών. */
const REC_FREQ = {daily: 'Κάθε εργάσιμη', weekly: 'Εβδομαδιαία', monthly: 'Μηνιαία', yearly: 'Ετήσια'};
const REC_DAY = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
function recWhen(r) {
  const tm = r.start ? ' · ' + r.start + (r.end ? '–' + r.end : '') : '';
  const ev = r.every > 1 ? ' (κάθε ' + r.every + ')' : '';
  if (r.freq === 'daily') { return 'Κάθε εργάσιμη' + (r.every > 1 ? ' (ανά ' + r.every + ')' : '') + tm; }
  if (r.freq === 'weekly') { return 'Κάθε ' + REC_DAY[new Date(r.next + 'T12:00').getDay()] + ev + tm; }
  if (r.freq === 'monthly') { return 'Κάθε μήνα στις ' + (+r.next.slice(8)) + ev + tm; }
  return 'Κάθε χρόνο ' + dShort(r.next) + tm;
}
R.recurring = async function () {
  setTop('Επαναλαμβανόμενες', 'τι πρέπει να γίνεται κάθε μέρα — και αν έγινε σήμερα');
  const c = $('#content');
  if (!cnpCan('projects.recurring')) { c.innerHTML = cnpDenied({message: 'Χρειάζεται «Έργα & υλοποιήσεις → Επαναλαμβανόμενες»'}); return; }
  const st = R.recurring._st || (R.recurring._st = {q: '', mine: false, off: false});
  cnpSkel(c, skel(3, 70));
  const d = await api('recurring').catch(() => ({recurring: []}));
  const me = S.boot.me.id;
  const words = st.q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = d.recurring.filter(r => (st.off || r.active)
    && (!st.mine || r.people.includes(me))
    && words.every(w => (r.title + ' ' + r.pname + ' ' + r.people.map(adminName).join(' ')).toLowerCase().includes(w)));
  const act = list.filter(r => r.active);
  const tDone = act.filter(r => r.today && r.today.done).length;
  const tOpen = act.filter(r => r.today && !r.today.done && r.today.who).length;
  const tFree = act.filter(r => r.today && !r.today.done && !r.today.who).length;
  const s30 = act.reduce((a, r) => ({d: a.d + r.d30.done, m: a.m + r.d30.missed}), {d: 0, m: 0});
  const pct = s30.d + s30.m ? Math.round(s30.d / (s30.d + s30.m) * 100) : null;
  const tile = (n, l, col, tip) => `<div class="su-stat" title="${esc(tip)}"><div class="ic" style="background:${col}1a;color:${col}">${I.repeat}</div>
    <div><div class="n">${n}</div><div class="l">${l}</div></div></div>`;
  const todayPill = r => {
    if (!r.active) { return '<span class="pill pill-mut">σε παύση</span>'; }
    if (!r.today) { return '<span class="pill pill-mut" title="Δεν έχει εμφάνιση σήμερα">σήμερα —</span>'; }
    if (r.today.done) { return `<span class="pill pill-ok" title="Ολοκληρώθηκε">✔ έγινε${r.today.who ? ' · ' + esc(adminIni(r.today.who)) : ''}</span>`; }
    if (r.today.who) { return `<span class="pill pill-warn" title="Την έχει ο/η ${esc(adminName(r.today.who))}">⏳ ${esc(adminIni(r.today.who))}</span>`; }
    return '<span class="pill pill-bad" title="Κανείς δεν την ανέλαβε ακόμη">🔓 αζήτητη</span>';
  };
  const ppl = r => r.people.slice(0, 5).map(a => `<span class="sup-w" title="${esc(adminName(a))}">${esc(adminIni(a))}</span>`).join('')
    + (r.people.length > 5 ? `<span class="mut" style="font-size:11px">+${r.people.length - 5}</span>` : '');
  const rate = r => r.d30.done + r.d30.missed
    ? `<span class="mut" style="font-size:11.5px;white-space:nowrap" title="Τελευταίες 30 ημέρες: έγιναν ${r.d30.done}, δεν έγιναν ${r.d30.missed}">30ημ: <b style="color:${r.d30.missed ? 'var(--warn)' : 'var(--ok)'}">${r.d30.done}/${r.d30.done + r.d30.missed}</b></span>` : '';
  c.innerHTML = `
  <div class="fbar">
    ${fChip('Αναζήτηση', `<input class="fchip-s" id="rcQ" value="${esc(st.q)}" placeholder="τίτλος, άνθρωπος, έργο…" style="width:220px">`, !!st.q, '')}
    <button class="fchip fchip-b${st.mine ? ' on' : ''}" id="rcMine" title="Μόνο όσες καλύπτεις εσύ">Δικές μου</button>
    <button class="fchip fchip-b${st.off ? ' on' : ''}" id="rcOff" title="Δείξε και όσες είναι σε παύση">+ σε παύση</button>
    <span class="fbar-sp"></span>
    <span class="fbar-note">${act.length} ενεργές</span>
    <button class="fchip fchip-go" id="rcNew">${I.plus} Νέα επαναλαμβανόμενη</button>
  </div>
  <div class="cl-tiles">
    ${tile(tDone, 'έγιναν σήμερα', 'var(--ok)', 'Σημερινές εμφανίσεις που ολοκληρώθηκαν')}
    ${tile(tOpen, 'σε εξέλιξη', 'var(--warn)', 'Τις έχει κάποιος, δεν έκλεισαν ακόμη')}
    ${tile(tFree, 'αζήτητες', tFree ? 'var(--bad)' : 'var(--mut)', 'Ομαδικές που δεν ανέλαβε κανείς ακόμη')}
    ${tile(pct === null ? '—' : pct + '%', 'έγιναν (30 ημ.)', pct !== null && pct < 80 ? 'var(--warn)' : 'var(--ok)', 'Από όσες βγήκαν τις τελευταίες 30 ημέρες, πόσες έγιναν: ' + s30.d + ' έγιναν, ' + s30.m + ' δεν έγιναν')}
  </div>
  <div class="card"><div class="card-b" style="padding:0">
    ${list.length ? list.map(r => `<div class="trow rc-row" data-rcrow="${r.id}" style="cursor:pointer${r.active ? '' : ';opacity:.6'}">
      <span class="dot" style="background:${r.pcolor}"></span>
      <div class="rc-main" style="flex:1;min-width:0"><b>${esc(r.title)}</b>
        <div class="mut" style="font-size:11.5px">${esc(recWhen(r))} · ${r.pname ? esc(r.pname) : esc(((S.boot.depts || []).find(x => x.id === r.dept) || {}).name || '—')}${r.steps ? ' · ' + r.steps.split('\n').filter(x => x.trim()).length + ' βήματα' : ''}</div></div>
      <span style="display:flex;gap:3px;align-items:center" title="${esc(r.people.map(adminName).join(', '))}">${ppl(r)}</span>
      ${rate(r)}
      ${todayPill(r)}
      ${r.today ? `<button class="btn btn-sm btn-o" data-rctask="${r.today.id}" title="Άνοιξε τη σημερινή">Σήμερα</button>` : ''}
    </div>`).join('')
    : `<div class="empty">${I.repeat}<div>${d.recurring.length ? 'Καμία δεν ταιριάζει στα φίλτρα.' : 'Καμία επαναλαμβανόμενη ακόμη — πάτα «Νέα επαναλαμβανόμενη» για ό,τι πρέπει να γίνεται κάθε μέρα (π.χ. έλεγχος backups, ανασκόπηση tickets).'}</div></div>`}
  </div></div>`;
  cnpSearch('rcQ', v => { st.q = v; R.recurring(); });
  $('#rcMine').onclick = () => { st.mine = !st.mine; R.recurring(); };
  $('#rcOff').onclick = () => { st.off = !st.off; R.recurring(); };
  $('#rcNew').onclick = () => openRecurring(null);
  $$('[data-rctask]').forEach(b => b.onclick = e => { e.stopPropagation(); openTask(+b.dataset.rctask); });
  $$('[data-rcrow]').forEach(x => x.onclick = () => openRecurring(d.recurring.find(r => r.id === +x.dataset.rcrow)));
};
function openRecurring(r) {
  const isNew = !r;
  r = r || {title: '', descr: '', steps: '', people: [], project: null, dept: null, freq: 'daily', every: 1,
    next: today(), start: '09:00', end: '', prio: 0, active: true};
  const admins = S.boot.admins.filter(a => !a.disabled);
  const depts = (S.boot.depts || []).filter(x => !x.hidden);
  const ovl = document.createElement('div');
  ovl.className = 'ovl show'; ovl.style.zIndex = 320;
  ovl.innerHTML = `<div class="pal-box" style="margin:5vh auto 0;max-width:620px;max-height:90vh;overflow:auto" role="dialog" aria-label="Επαναλαμβανόμενη εργασία">
    <div style="padding:20px 22px 18px;display:flex;flex-direction:column;gap:10px">
      <b style="font-size:15.5px;color:var(--ink)">${I.repeat} ${isNew ? 'Νέα επαναλαμβανόμενη' : 'Επαναλαμβανόμενη'}</b>
      <label class="lbl">Τι πρέπει να γίνεται <span style="color:var(--bad)">*</span></label>
      <input class="inp" id="rTitle" maxlength="200" value="${esc(r.title)}" placeholder="π.χ. Έλεγχος backups πελατών">
      <label class="lbl">Βήματα <span class="mut" style="font-weight:400">— ένα ανά γραμμή· γίνονται οι ενέργειες της εργασίας</span></label>
      <textarea class="inp" id="rSteps" rows="3" placeholder="Έλεγχος Veeam\nΈλεγχος Hetzner snapshots\nΣημείωση αποτυχιών">${esc(r.steps)}</textarea>
      <label class="lbl">Ποιος την καλύπτει <span style="color:var(--bad)">*</span>
        <span class="mut" style="font-weight:400">— ένας: πάει σε αυτόν · πολλοί: ειδοποιούνται όλοι, την παίρνει όποιος την αναλάβει πρώτος</span></label>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
        <select class="inp" id="rDeptAdd" style="width:auto"><option value="">+ όλο το τμήμα…</option>
          ${depts.map(x => `<option value="${x.id}">${esc(x.name)} (${(x.members || []).length})</option>`).join('')}</select>
        <span class="mut" style="font-size:11.5px" id="rPplN"></span></div>
      <div id="rPpl" style="display:flex;gap:6px;flex-wrap:wrap;max-height:130px;overflow:auto">
        ${admins.map(a => `<label class="fchip fchip-b${r.people.includes(a.id) ? ' on' : ''}" style="cursor:pointer"><input type="checkbox" value="${a.id}" ${r.people.includes(a.id) ? 'checked' : ''} style="display:none">${esc(a.name)}</label>`).join('')}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div><label class="lbl">Συχνότητα</label>
          <select class="inp" id="rFreq">${Object.entries(REC_FREQ).map(([k, v]) => `<option value="${k}" ${k === r.freq ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div><label class="lbl">Ανά <span class="mut" style="font-weight:400">(1 = κάθε φορά)</span></label>
          <input class="inp" id="rEvery" type="number" min="1" max="52" value="${r.every}"></div>
        <div><label class="lbl">Από <span class="mut" style="font-weight:400" id="rNextHint"></span></label>
          <input class="inp" id="rNext" type="date" value="${esc(r.next)}"></div>
        <div><label class="lbl">Ώρα <span class="mut" style="font-weight:400">— έναρξη · μέχρι</span></label>
          <div style="display:flex;gap:6px"><input class="inp" id="rStart" type="time" value="${esc(r.start || '')}"><input class="inp" id="rEnd" type="time" value="${esc(r.end || '')}"></div></div>
        <div><label class="lbl">Έργο <span class="mut" style="font-weight:400">— προαιρετικό</span></label>
          <select class="inp" id="rProj"><option value="">— χωρίς έργο —</option>${S.boot.projects.map(p => `<option value="${p.id}" ${p.id === r.project ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
        <div><label class="lbl">Τμήμα <span class="mut" style="font-weight:400">— αν δεν έχει έργο</span></label>
          <select class="inp" id="rDept"><option value="">—</option>${depts.map(x => `<option value="${x.id}" ${x.id === r.dept ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
        <div><label class="lbl">Προτεραιότητα</label>
          <select class="inp" id="rPrio" data-combo data-ic="prio">${[window.CNP.cnpPrioOpts(r.prio)].join('')}</select></div>
        <label style="display:flex;gap:7px;align-items:center;font-size:13px;margin-top:22px"><input type="checkbox" id="rActive" ${r.active ? 'checked' : ''}> Ενεργή</label>
      </div>
      <div id="rErr" class="mut" style="font-size:12px;color:var(--bad)" hidden></div>
      <div style="display:flex;gap:9px;justify-content:flex-end;margin-top:6px">
        ${isNew ? '' : '<button class="btn btn-danger btn-sm" id="rDel" style="margin-right:auto">Διαγραφή κανόνα</button>'}
        <button class="btn btn-o" id="rNo">Άκυρο</button>
        <button class="btn btn-p" id="rGo">${isNew ? 'Δημιουργία' : 'Αποθήκευση'}</button>
      </div>
    </div></div>`;
  document.body.appendChild(ovl);
  const q = s => ovl.querySelector(s);
  const pplSync = () => {
    ovl.querySelectorAll('#rPpl label').forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
    const n = ovl.querySelectorAll('#rPpl input:checked').length;
    q('#rPplN').textContent = n === 0 ? '' : n === 1 ? '1 άτομο — πάει κατευθείαν σε αυτόν' : n + ' άτομα — την παίρνει όποιος την αναλάβει πρώτος';
  };
  ovl.querySelectorAll('#rPpl input').forEach(i => i.onchange = pplSync);
  q('#rDeptAdd').onchange = () => {
    const dp = depts.find(x => x.id === +q('#rDeptAdd').value);
    (dp ? dp.members || [] : []).forEach(id => { const i = ovl.querySelector('#rPpl input[value="' + id + '"]'); if (i) { i.checked = true; } });
    if (dp && !q('#rDept').value && !q('#rProj').value) { q('#rDept').value = String(dp.id); }
    q('#rDeptAdd').value = ''; pplSync();
  };
  const hint = () => { const f = q('#rFreq').value, dt = q('#rNext').value;
    q('#rNextHint').textContent = f === 'weekly' && dt ? '— κάθε ' + REC_DAY[new Date(dt + 'T12:00').getDay()] : f === 'daily' ? '— Σ/Κ & αργίες παραλείπονται' : ''; };
  q('#rFreq').onchange = hint; q('#rNext').onchange = hint; hint(); pplSync();
  setTimeout(() => q('#rTitle').focus(), 40);
  q('#rNo').onclick = () => ovl.remove();
  if (q('#rDel')) q('#rDel').onclick = async () => {
    if (!(await cnpConfirm('Διαγραφή του κανόνα «' + r.title + '»;\n\nΔεν θα βγαίνουν νέες εργασίες. Όσες έχουν ήδη βγει μένουν, με τον χρόνο και το ιστορικό τους.\nΑν θέλεις απλώς να σταματήσει προσωρινά, ξετσέκαρε το «Ενεργή».',
      {ok: I.trash + ' Διαγραφή', cancel: 'Άκυρο', danger: true}))) { return; }
    await api('del_recurring', {id: r.id}); ovl.remove(); toast('Ο κανόνας διαγράφηκε'); R.recurring();
  };
  q('#rGo').onclick = async () => {
    const people = [...ovl.querySelectorAll('#rPpl input:checked')].map(i => +i.value);
    const b = q('#rGo'); b.disabled = true;
    const res = await api('save_recurring', {id: r.id || 0, title: q('#rTitle').value.trim(), steps: q('#rSteps').value,
      people, freq: q('#rFreq').value, every: +q('#rEvery').value || 1, next: q('#rNext').value,
      start: q('#rStart').value, end: q('#rEnd').value, project: +q('#rProj').value || 0, dept: +q('#rDept').value || 0,
      prio: +q('#rPrio').value, active: q('#rActive').checked, descr: r.descr || ''}).catch(e => ({err: (e && e.message) || 'Δεν αποθηκεύτηκε'}));
    b.disabled = false;
    if (res && res.err) { const er = q('#rErr'); er.hidden = false; er.textContent = res.err; return; }
    ovl.remove();
    toast(res.task ? 'Αποθηκεύτηκε — βγήκε και η σημερινή' : 'Αποθηκεύτηκε');
    R.recurring();
  };
}

/* ═════════ CRM ΕΠΙΣΚΟΠΗΣΗ (pipeline analytics) ═════════ */
R.crmov = async function () {
  setTop('CRM', 'Επισκόπηση pipeline — αριθμοί & εκκρεμότητες');
  const c = $('#content');
  cnpSkel(c, crmTabs('crmov') + skel(4));
  const d = await api('crm_overview');
  const mt = await api('my_crm_tasks').catch(() => ({tasks: []}));
  const hl = await api('hot_leads').catch(() => ({leads: [], hot: 0, warm: 0, cold: 0}));
  const tempCol = {hot: '#e0552b', warm: '#e0a020', cold: '#0097e4'};
  const maxC = Math.max(1, ...d.pipe.map(p => p.count));
  const leadRow = l => `<div class="set-row" data-lgo="${l.id}" style="cursor:pointer">
    <div style="flex:1;min-width:0"><b style="font-size:12.5px">${esc(l.name)}</b>
      <span class="mut" style="font-size:11px">${l.assignee ? '· ' + esc(adminName(l.assignee)) : ''}</span></div>
    ${l.value ? `<span class="pill pill-ok">${fmtEur(l.value)}</span>` : ''}
    ${l.next ? `<span class="pill pill-bad">${I.bell} ${dShort(l.next)}</span>` : `<span class="pill pill-warn">${I.snow} χωρίς ενέργεια</span>`}</div>`;
  const pctT = d.target > 0 ? Math.min(100, Math.round(d.wonValueMonth / d.target * 100)) : 0;
  c.innerHTML = crmTabs('crmov') + `
  <div class="grid g4" style="margin-bottom:16px">
    <div class="stat info"><b>${d.openCount}</b><small>Ανοιχτά leads στο pipeline</small></div>
    <div class="stat ok"><b>${fmtEur(d.openValue)}</b><small>Αξία ανοιχτού pipeline</small></div>
    <div class="stat ${d.winRate === null ? 'info' : d.winRate >= 50 ? 'ok' : 'warn'}"><b>${d.winRate === null ? '—' : d.winRate + '%'}</b><small>Win rate (κερδ. / κλεισμένα)</small></div>
    <div class="stat ${pctT >= 100 ? 'ok' : 'info'}"><b>${fmtEur(d.wonValueMonth)}</b>
      <small>Πωλήσεις μήνα${d.target > 0 ? ' · ' + pctT + '% στόχου' : ''}</small></div>
  </div>
  <div class="card" style="margin-bottom:16px"><div class="card-h">${I.checkSquare} Οι εργασίες μου <span class="kb-n" style="margin-left:auto">${mt.tasks.length}</span></div>
    <div class="card-b" style="display:flex;flex-direction:column;gap:2px">
    ${mt.tasks.length ? mt.tasks.map(t => `<div style="display:flex;gap:9px;align-items:center;padding:6px 0;border-bottom:1px dashed var(--line)">
      <input type="checkbox" data-mtog="${t.id}" style="width:17px;height:17px;cursor:pointer">
      <div style="flex:1;min-width:0;cursor:pointer" data-mgo="${t.lead}"><b style="font-size:13px">${esc(t.title)}</b>
        <div class="mut" style="font-size:11px">${esc(t.leadName)}${t.due ? ` · <span style="${t.overdue ? 'color:var(--bad);font-weight:700' : ''}">έως ${dShort(t.due)}</span>` : ''}${t.who ? ' · ' + esc(t.who) : ''}</div></div>
      ${t.overdue ? `<span class="pill pill-bad" style="font-size:9px">εκπρόθεσμο</span>` : ''}</div>`).join('')
      : '<div class="empty" style="padding:18px">Καμία ανοιχτή εργασία 🎉</div>'}
    </div></div>
  <div class="card" style="margin-bottom:16px"><div class="card-h">${I.fire} Θερμότερα leads
    <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">${hl.hot} θερμά · ${hl.warm} χλιαρά · ${hl.cold} ψυχρά</span></div>
    <div class="card-b" style="display:flex;flex-direction:column;gap:2px">
    ${hl.leads.length ? hl.leads.slice(0, 12).map(l => `<div class="set-row" data-lgo="${l.id}" style="cursor:pointer">
      <span style="width:34px;height:24px;flex:none;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;color:#fff;background:${tempCol[l.temp]}">${l.score}</span>
      <div style="flex:1;min-width:0"><b style="font-size:12.5px">${esc(l.company || l.contact || 'Lead #' + l.id)}</b>
        <span class="mut" style="font-size:11px">· ${esc(l.stageLbl)}${l.assignee ? ' · ' + esc(adminName(l.assignee)) : ''}</span></div>
      ${l.value ? `<span class="pill pill-ok">${fmtEur(l.value)}</span>` : ''}</div>`).join('')
      : '<div class="empty" style="padding:18px">Κανένα ανοιχτό lead</div>'}
    </div></div>
  <div class="card"><div class="card-h">${I.target} Pipeline ανά στάδιο</div><div class="card-b">
    ${d.pipe.map(p => `<div style="display:flex;gap:10px;align-items:center;margin:7px 0">
      <span style="width:120px;font-size:12.5px;font-weight:700;color:var(--ink)">${esc(p.title)}</span>
      <div style="flex:1;background:var(--line);border-radius:7px;height:20px;overflow:hidden">
        <div style="width:${Math.round(p.count / maxC * 100)}%;min-width:${p.count ? 26 : 0}px;height:100%;border-radius:7px;background:${p.color};display:flex;align-items:center;justify-content:flex-end;padding-right:7px;color:#fff;font-size:11px;font-weight:700">${p.count || ''}</div></div>
      <span class="mut" style="width:90px;text-align:right;font-size:12px">${p.value ? fmtEur(p.value) : ''}</span></div>`).join('')}
    <div class="mut" style="font-size:11px;margin-top:6px">Μήνας: ${d.wonMonth} κερδισμένα · ${d.lostMonth} χαμένα</div>
  </div></div>
  <div class="grid g2">
    <div class="card"><div class="card-h">${I.fire} Εκπρόθεσμα follow-ups <span class="kb-n" style="margin-left:auto">${d.overdue.length}</span></div>
      <div class="card-b">${d.overdue.length ? d.overdue.map(leadRow).join('') : '<div class="empty" style="padding:18px">Κανένα 🎉</div>'}</div></div>
    <div class="card"><div class="card-h">${I.snow} Χωρίς επόμενη ενέργεια <span class="kb-n" style="margin-left:auto">${d.rotting.length}</span></div>
      <div class="card-b">${d.rotting.length ? d.rotting.map(leadRow).join('') : '<div class="empty" style="padding:18px">Όλα έχουν πλάνο 👏</div>'}</div></div>
    <div class="card"><div class="card-h">${I.megaphone} Ανοιχτά ανά πηγή</div><div class="card-b">
      ${Object.keys(d.bySource).length ? Object.entries(d.bySource).map(([k, v]) =>
        `<div class="set-row"><b style="flex:1;font-size:12.5px">${esc(k)}</b><span class="kb-n">${v}</span></div>`).join('') : '<div class="empty" style="padding:18px">—</div>'}</div></div>
    <div class="card"><div class="card-h">${I.user} Ανοιχτά ανά χειριστή</div><div class="card-b">
      ${Object.keys(d.byAssignee).length ? Object.entries(d.byAssignee).map(([k, v]) =>
        `<div class="set-row"><b style="flex:1;font-size:12.5px">${+k ? esc(adminName(+k)) : '— χωρίς ανάθεση —'}</b><span class="kb-n">${v}</span></div>`).join('') : '<div class="empty" style="padding:18px">—</div>'}</div></div>
  </div>
  ${d.lostReasons.length ? `<div class="card"><div class="card-h">${I.chat} Πρόσφατες αιτίες απώλειας</div><div class="card-b">
    ${d.lostReasons.map(x => `<div class="set-row"><b style="font-size:12.5px">${esc(x.name)}</b>
      <span class="mut" style="flex:1;font-size:12px">${esc(x.reason)}</span>
      <span class="mut" style="font-size:11px">${dShort(x.at)}</span></div>`).join('')}</div></div>` : ''}`;
  $$('[data-lgo]').forEach(r => r.onclick = async () => {
    const dd = await api('crm');
    const l = dd.leads.find(x => x.id === +r.dataset.lgo);
    if (l) openLead(l, dd);
  });
  $$('[data-mtog]').forEach(ch => ch.onclick = async () => { await api('lead_task_toggle', {id: +ch.dataset.mtog}); R.crmov(); });
  $$('[data-mgo]').forEach(x => x.onclick = async () => {
    const dd = await api('crm'); const l = dd.leads.find(y => y.id === +x.dataset.mgo); if (l) openLead(l, dd);
  });
};

/* ═════════ ΚΑΜΠΑΝΙΕΣ (Phase 6) ═════════ */
R.campaigns = async function () {
  setTop('CRM', 'Καμπάνιες — μέλη & απόδοση');
  const c = $('#content');
  cnpSkel(c, crmTabs('campaigns') + skel(1, 200));
  let dErr = null;
  const d = await api('campaigns').catch(e => { dErr = e; return null; });
  if (!d) { c.innerHTML = crmTabs('campaigns') + cnpDenied(dErr); return; }
  const chIco = {email: I.mail, phone: I.phone, event: I.pin, social: I.megaphone, ads: I.megaphone, other: I.tag};
  const stBadge = {draft: ['Πρόχειρη', 'var(--mut)'], active: ['Ενεργή', 'var(--ok)'], done: ['Ολοκληρωμένη', 'var(--brand)']};
  const col = pct => pct === null ? 'var(--mut)' : pct >= 50 ? 'var(--ok)' : pct >= 20 ? 'var(--brand)' : 'var(--warn)';
  const ring = (pct, cl) => {
    const r = 22, circ = 2 * Math.PI * r, off = circ * (1 - (pct || 0) / 100);
    return `<div class="su-ring"><svg width="54" height="54" viewBox="0 0 54 54">
      <circle cx="27" cy="27" r="${r}" fill="none" stroke="var(--line)" stroke-width="6"/>
      <circle cx="27" cy="27" r="${r}" fill="none" stroke="${cl}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${off}"/>
    </svg><div class="v" style="font-size:11px">${pct === null ? '—' : pct + '%'}</div></div>`;
  };
  c.innerHTML = crmTabs('campaigns') + `
  <div style="display:flex;align-items:center;margin-bottom:14px">
    <b style="font-size:15px;color:var(--ink)">${d.campaigns.length} καμπάνιες</b>
    <button class="btn btn-p btn-sm" id="cpAdd" style="margin-left:auto">${I.plus} Νέα καμπάνια</button></div>
  <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px">
  ${d.campaigns.length ? d.campaigns.map(x => {
    const [sl, scol] = stBadge[x.status] || stBadge.draft;
    const cl = col(x.conv);
    return `<div class="su-proj" data-cpo="${x.id}" style="align-items:center">
      <div class="stripe" style="background:${scol}"></div>
      ${ring(x.conv, cl)}
      <div class="body">
        <div class="title" style="display:flex;align-items:center;gap:6px">${chIco[x.channel] || I.tag} ${esc(x.name)}</div>
        <div class="meta"><span class="pill" style="background:${scol}1a;color:${scol};font-size:9.5px">${sl}</span> · ${esc(x.channelLbl)}</div>
        <div style="margin-top:6px;font-size:12px"><b>${x.members}</b> μέλη · <b style="color:var(--ok)">${x.won}</b> έκλεισαν · ${x.open} ανοιχτά</div>
        <div class="mut" style="font-size:11.5px;margin-top:4px">Έσοδα: <b style="color:var(--ink)">${fmtEur(x.wonValue)}</b>${x.roi !== null ? ' · ROI ' + '<b style="color:' + (x.roi >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + x.roi + '%</b>' : ''}</div>
      </div></div>`;
  }).join('') : `<div class="empty" style="grid-column:1/-1;padding:34px">Καμία καμπάνια — πάτα «Νέα καμπάνια»</div>`}
  </div>`;
  $('#cpAdd').onclick = () => openCampaign(null, d);
  $$('[data-cpo]').forEach(x => x.onclick = () => openCampaign(+x.dataset.cpo, d));
};

async function openCampaign(id, listD) {
  closeDrawer();
  const isNew = !id;
  const chOpts = Object.entries(listD.channels);
  const ovl = document.createElement('div'); ovl.className = 'ovl';   // κλικ έξω ΔΕΝ κλείνει
  const dr = document.createElement('div'); dr.className = 'drawer';
  let d = {name: '', channel: 'email', status: 'draft', budget: '', goal: '', start: '', end: '', notes: '', members: [], candidates: []};
  if (!isNew) { d = await api('campaign_detail&id=' + id); }
  dr.innerHTML = `
  <div class="drawer-h"><h2>${isNew ? 'Νέα καμπάνια' : esc(d.name)}</h2><button class="drawer-x" id="dX">✕</button></div>
  <div class="drawer-b">
    <div class="card"><div class="card-b">
      <label class="lbl">Όνομα</label><input class="inp" id="cpN" value="${esc(d.name)}">
      <div class="frow" style="margin-top:10px">
        <div><label class="lbl">Κανάλι</label><select class="inp" id="cpCh">${chOpts.map(([k, v]) => `<option value="${k}" ${d.channel === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div>
        <div><label class="lbl">Κατάσταση</label><select class="inp" id="cpSt">${[['draft', 'Πρόχειρη'], ['active', 'Ενεργή'], ['done', 'Ολοκληρωμένη']].map(([k, v]) => `<option value="${k}" ${d.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      </div>
      <div class="frow" style="margin-top:10px">
        <div><label class="lbl">Προϋπολογισμός (€)</label><input class="inp" type="number" step="0.01" id="cpB" value="${d.budget || ''}"></div>
        <div><label class="lbl">Στόχος</label><input class="inp" id="cpG" value="${esc(d.goal || '')}" placeholder="π.χ. 20 νέοι πελάτες"></div>
      </div>
      <div class="frow" style="margin-top:10px">
        <div><label class="lbl">Έναρξη</label><input class="inp" type="date" id="cpStart" value="${d.start || ''}"></div>
        <div><label class="lbl">Λήξη</label><input class="inp" type="date" id="cpEnd" value="${d.end || ''}"></div>
      </div>
      <label class="lbl" style="margin-top:10px">Σημειώσεις</label><textarea class="inp" id="cpNotes" rows="2">${esc(d.notes || '')}</textarea>
      <div style="margin-top:12px;display:flex;gap:8px;align-items:center">
        <button class="btn btn-p" id="cpSave">Αποθήκευση</button>
        ${!isNew ? `<button class="btn btn-o" id="cpDel" style="color:var(--bad);margin-left:auto">${I.trash} Διαγραφή</button>` : ''}
      </div>
    </div></div>
    ${!isNew ? `<div class="card"><div class="card-h">${I.users} Μέλη (${d.members.length})</div><div class="card-b" id="cpMembers">
      ${d.members.length ? d.members.map(m => `
        <div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)">
          <div style="flex:1;min-width:0"><b style="font-size:12.5px">${esc(m.company || m.contact || 'Lead #' + m.id)}</b>
            <span class="pill" style="background:${m.stageCol}1a;color:${m.stageCol};font-size:9px;margin-left:5px">${esc(m.stageLbl)}</span></div>
          ${m.value > 0 ? `<span class="mut" style="font-size:11.5px">${fmtEur(m.value)}</span>` : ''}
          <button class="btn btn-sm btn-o" data-cprm="${m.id}" style="color:var(--bad)">✕</button></div>`).join('') : '<div class="mut" style="font-size:12px">Κανένα μέλος ακόμη</div>'}
      <div style="display:flex;gap:6px;margin-top:10px">
        <select class="inp" id="cpCand" style="flex:1"><option value="">— πρόσθεσε lead —</option>${d.candidates.map(l => `<option value="${l.id}">${esc(l.company || l.contact || 'Lead #' + l.id)} (${esc(l.stageLbl)})</option>`).join('')}</select>
        <button class="btn btn-p btn-sm" id="cpAddLead">+</button></div>
    </div></div>` : '<div class="mut" style="font-size:12px;padding:2px 4px">Αποθήκευσε πρώτα την καμπάνια για να προσθέσεις μέλη.</div>'}
  </div>`;
  document.body.append(ovl, dr);
  requestAnimationFrame(() => { ovl.classList.add('show'); dr.classList.add('show'); });
  $('#dX', dr).onclick = () => cnpAskClose(dr);
  $('#cpSave', dr).onclick = async () => {
    const name = $('#cpN', dr).value.trim(); if (!name) { toast('Δώσε όνομα'); return; }
    const r = await api('campaign_save', {id: id || 0, name, channel: $('#cpCh', dr).value, status: $('#cpSt', dr).value,
      budget: +$('#cpB', dr).value || 0, goal: $('#cpG', dr).value, start: $('#cpStart', dr).value, end: $('#cpEnd', dr).value, notes: $('#cpNotes', dr).value});
    toast('Αποθηκεύτηκε');
    if (isNew && r.id) { openCampaign(r.id, listD); } else { closeDrawer(); R.campaigns(); }
  };
  const dbtn = $('#cpDel', dr); if (dbtn) { dbtn.onclick = async () => {
    if (!await cnpConfirm('Διαγραφή καμπάνιας;')) return;
    await api('campaign_del', {id}); toast('Διαγράφηκε'); closeDrawer(); R.campaigns();
  }; }
  const al = $('#cpAddLead', dr); if (al) { al.onclick = async () => {
    const lid = +$('#cpCand', dr).value; if (!lid) return;
    await api('campaign_add_lead', {campaign: id, lead: lid}); toast('Προστέθηκε'); openCampaign(id, listD);
  }; }
  $$('[data-cprm]', dr).forEach(b => b.onclick = async () => {
    await api('campaign_remove_lead', {campaign: id, lead: +b.dataset.cprm}); openCampaign(id, listD);
  });
}

/* ═════════ REPORTS ΠΩΛΗΣΕΩΝ (Phase 7) ═════════ */
R.reports = async function () {
  setTop('CRM', 'Reports — αναλυτικά πωλήσεων');
  const c = $('#content');
  cnpSkel(c, crmTabs('reports') + skel(4));
  let dErr = null;
  const d = await api('crm_reports').catch(e => { dErr = e; return null; });
  if (!d) { c.innerHTML = crmTabs('reports') + cnpDenied(dErr); return; }
  const suStat = window.CNP.suStat;
  const maxF = Math.max(1, ...d.funnel.map(f => f.count));
  const maxM = Math.max(1, ...d.byMonth.map(m => m.value));
  const mn = ['Ιαν', 'Φεβ', 'Μαρ', 'Απρ', 'Μαϊ', 'Ιουν', 'Ιουλ', 'Αυγ', 'Σεπ', 'Οκτ', 'Νοε', 'Δεκ'];
  const monLbl = ym => mn[+ym.split('-')[1] - 1];
  const tblHead = '<tr><th style="text-align:left">.</th><th>Leads</th><th>Won</th><th>Conv</th><th style="text-align:right">Αξία</th></tr>';
  const row = (label, s) => `<tr><td style="text-align:left">${esc(label)}</td><td style="text-align:center">${s.leads}</td><td style="text-align:center">${s.won}</td><td style="text-align:center"><b style="color:${s.conv >= 30 ? 'var(--ok)' : 'var(--mut)'}">${s.conv}%</b></td><td style="text-align:right">${fmtEur(s.value)}</td></tr>`;
  c.innerHTML = crmTabs('reports') + `
  <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:11px;margin-bottom:16px">
    ${suStat(I.trophy, (d.winRate === null ? '—' : d.winRate + '%'), 'Win rate', '#1f9d57')}
    ${suStat(I.funnel, fmtEur(d.pipeline), 'Pipeline (ανοιχτά)', '#0097e4')}
    ${suStat(I.receipt, fmtEur(d.wonValue), 'Έσοδα (won)', '#7b5cd6')}
    ${suStat(I.clock, (d.avgCloseDays === null ? '—' : d.avgCloseDays + ' ημ.'), 'Μ.Ο. κλεισίματος', '#e0a020')}
    ${suStat(I.users, d.open, 'Ανοιχτά leads', '#8291a9')}
  </div>
  <div class="grid g2" style="gap:14px">
    <div class="card"><div class="card-h">${I.funnel} Funnel ανά στάδιο</div><div class="card-b">
      ${d.funnel.map(f => `<div style="margin-bottom:9px">
        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px"><span>${esc(f.label)}</span><b>${f.count}${f.value > 0 ? ' · ' + fmtEur(f.value) : ''}</b></div>
        <div class="bar" style="height:9px"><span style="width:${Math.round(f.count / maxF * 100)}%;background:${f.color};display:block;height:100%;border-radius:6px"></span></div></div>`).join('')}
    </div></div>
    <div class="card"><div class="card-h">${I.trendUp} Τάση 6 μηνών (έσοδα won)</div><div class="card-b">
      <div style="display:flex;align-items:flex-end;gap:8px;height:140px;padding-top:8px">
        ${d.byMonth.map(m => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end">
          <div style="font-size:10px;font-weight:700;color:var(--ink)">${m.won || ''}</div>
          <div style="width:70%;background:var(--brand);border-radius:5px 5px 0 0;height:${Math.round(m.value / maxM * 100)}%;min-height:${m.value > 0 ? '4px' : '0'}" title="${fmtEur(m.value)}"></div>
          <div class="mut" style="font-size:10px">${monLbl(m.ym)}</div></div>`).join('')}
      </div></div></div>
  </div>
  <div class="grid g2" style="gap:14px;margin-top:14px">
    <div class="card"><div class="card-h">${I.megaphone} Ανά πηγή</div><div class="card-b" style="overflow-x:auto">
      ${d.bySource.length ? `<table class="tbl" style="width:100%;font-size:12px"><thead>${tblHead.replace('>.<', '>Πηγή<')}</thead><tbody>${d.bySource.map(s => row(s.source, s)).join('')}</tbody></table>` : '<div class="mut" style="font-size:12px">Χωρίς δεδομένα</div>'}
    </div></div>
    <div class="card"><div class="card-h">${I.trophy} Ανά πωλητή</div><div class="card-b" style="overflow-x:auto">
      ${d.bySeller.length ? `<table class="tbl" style="width:100%;font-size:12px"><thead>${tblHead.replace('>.<', '>Πωλητής<')}</thead><tbody>${d.bySeller.map(s => row(s.name, s)).join('')}</tbody></table>` : '<div class="mut" style="font-size:12px">Χωρίς δεδομένα</div>'}
    </div></div>
  </div>`;
};

/* ═════════ IMPORT / EXPORT & ΔΙΠΛΟΤΥΠΑ (Phase 9) ═════════ */
R.crmdata = async function () {
  setTop('CRM', 'Import / Export leads & διπλότυπα');
  const c = $('#content');
  if (!S.boot.me.full) { c.innerHTML = crmTabs('crmdata') + cnpDenied({message: 'Το import/export leads και η συγχώνευση διπλότυπων είναι μόνο για διαχειριστές'}); return; }
  let preview = [];
  c.innerHTML = crmTabs('crmdata') + `
  <div class="grid g2" style="gap:14px">
    <div class="card"><div class="card-h">${I.download} Εξαγωγή leads (CSV)</div><div class="card-b">
      <p class="mut" style="font-size:12.5px;margin:0 0 11px">Κατέβασε όλα τα leads σε αρχείο CSV (ανοίγει σε Excel / Google Sheets).</p>
      <button class="btn btn-p" id="cdExport">${I.download} Κατέβασμα CSV</button>
    </div></div>
    <div class="card"><div class="card-h">${I.alert} Έλεγχος διπλότυπων</div><div class="card-b">
      <p class="mut" style="font-size:12.5px;margin:0 0 11px">Βρες leads που μοιάζουν (ίδιο email / τηλέφωνο / εταιρεία) και συγχώνευσέ τα σε ένα.</p>
      <button class="btn btn-o" id="cdDupes">${I.search} Σάρωση για διπλότυπα</button>
      <div id="cdDupesBox" style="margin-top:12px"></div>
    </div></div>
  </div>
  <div class="card" style="margin-top:14px"><div class="card-h">${I.save} Εισαγωγή leads (CSV)</div><div class="card-b">
    <p class="mut" style="font-size:12.5px;margin:0 0 9px">Επικόλλησε CSV με στήλες <b>company, contact, email, phone, source, stage, value, next_action, descr</b> (η 1η γραμμή μπορεί να είναι κεφαλίδα). Θα εντοπίσουμε διπλότυπα πριν αποθηκεύσεις.</p>
    <textarea class="inp" id="cdCsv" rows="6" style="font-family:monospace;font-size:12px" placeholder="company,contact,email,phone,source,stage,value,next_action,descr
Acme,Γιάννης,info@acme.gr,2101234567,Referral,contacted,500,,"></textarea>
    <div style="margin-top:10px"><button class="btn btn-o" id="cdPrev">${I.search} Προεπισκόπηση</button></div>
    <div id="cdPrevBox" style="margin-top:14px"></div>
  </div></div>`;
  $('#cdExport').onclick = async () => {
    const r = await api('leads_export');
    const b = new Blob(['﻿' + r.csv], {type: 'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(b);
    const a = document.createElement('a'); a.href = url; a.download = r.filename; document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    toast(r.count + ' leads εξήχθησαν');
  };
  $('#cdPrev').onclick = async () => {
    const csv = $('#cdCsv').value.trim(); if (!csv) { toast('Επικόλλησε CSV'); return; }
    const r = await api('leads_import_preview', {csv}).catch(() => null);
    if (!r) { toast('Σφάλμα ανάλυσης CSV'); return; }
    preview = r.rows;
    const box = $('#cdPrevBox');
    if (!r.total) { box.innerHTML = '<div class="mut" style="font-size:12px">Καμία έγκυρη γραμμή.</div>'; return; }
    box.innerHTML = `<div style="margin-bottom:9px;font-size:13px"><b>${r.total}</b> γραμμές · <b style="color:var(--ok)">${r.newN}</b> νέες · <b style="color:var(--warn)">${r.dupN}</b> πιθανά διπλότυπα</div>
    <div style="overflow-x:auto"><table class="tbl" style="width:100%;font-size:12px"><thead><tr><th style="text-align:left">Εταιρεία</th><th style="text-align:left">Επαφή</th><th style="text-align:left">Email</th><th>Στάδιο</th><th>Ενέργεια</th></tr></thead><tbody>
    ${preview.map((p, i) => `<tr>
      <td style="text-align:left">${esc(p.rec.company || '—')}${p.dup ? `<div class="mut" style="font-size:10.5px;color:var(--warn)">${I.alert} ίδιο ${esc(p.dup.by)} με #${p.dup.id} ${esc(p.dup.company || '')}</div>` : ''}</td>
      <td style="text-align:left">${esc(p.rec.contact || '')}</td>
      <td style="text-align:left">${esc(p.rec.email || '')}</td>
      <td style="text-align:center">${esc(p.rec.stage)}</td>
      <td style="text-align:center"><select class="inp" data-cdact="${i}" style="font-size:11px;padding:3px 5px;width:auto">
        <option value="new">Νέο</option>
        ${p.dup ? `<option value="update" selected>Ενημέρωση #${p.dup.id}</option>` : ''}
        <option value="skip">Παράλειψη</option>
      </select></td></tr>`).join('')}
    </tbody></table></div>
    <div style="margin-top:12px"><button class="btn btn-p" id="cdCommit">${I.save} Εισαγωγή</button></div>`;
    $('#cdCommit').onclick = async () => {
      preview.forEach((p, i) => { const sel = $(`[data-cdact="${i}"]`); p.action = sel ? sel.value : 'new'; });
      const rr = await api('leads_import_commit', {rows: preview});
      toast(`${rr.inserted} νέα · ${rr.updated} ενημερώθηκαν · ${rr.skipped} παραλείφθηκαν`);
      $('#cdCsv').value = ''; box.innerHTML = '';
    };
  };
  $('#cdDupes').onclick = async () => {
    const box = $('#cdDupesBox'); box.innerHTML = '<div class="mut" style="font-size:12px">Σάρωση…</div>';
    const r = await api('leads_dupes');
    if (!r.count) { box.innerHTML = '<div class="mut" style="font-size:12px">Δεν βρέθηκαν διπλότυπα 👏</div>'; return; }
    box.innerHTML = `<div style="font-size:12.5px;margin-bottom:8px"><b>${r.count}</b> ομάδες διπλότυπων</div>` + r.clusters.map((cl, ci) => `<div style="border:1px solid var(--line);border-left:3px solid var(--warn);border-radius:9px;padding:10px 12px;margin-bottom:9px">
      <div class="mut" style="font-size:11px;margin-bottom:6px">Ίδιο ${esc(cl.by)} — επίλεξε ποιο θα κρατηθεί:</div>
      ${cl.leads.map((l, li) => `<label style="display:flex;align-items:center;gap:8px;padding:4px 0;cursor:pointer">
        <input type="radio" name="keep${ci}" value="${l.id}" ${li === 0 ? 'checked' : ''}>
        <div style="flex:1;min-width:0"><b style="font-size:12.5px">${esc(l.company || l.contact || 'Lead #' + l.id)}</b>
          <span class="mut" style="font-size:11px">· #${l.id} · ${esc(l.stageLbl)}${l.value ? ' · ' + fmtEur(l.value) : ''}${l.email ? ' · ' + esc(l.email) : ''}</span></div></label>`).join('')}
      <div style="margin-top:7px"><button class="btn btn-sm btn-o" data-cdmerge="${ci}">${I.repeat} Συγχώνευση</button></div>
    </div>`).join('');
    $$('[data-cdmerge]').forEach(b => b.onclick = async () => {
      const ci = +b.dataset.cdmerge; const cl = r.clusters[ci];
      const sel = $(`input[name="keep${ci}"]:checked`);
      const keep = +(sel ? sel.value : cl.leads[0].id);
      const drops = cl.leads.map(l => l.id).filter(id => id !== keep);
      if (!drops.length) { toast('Επίλεξε ποιο να κρατήσεις'); return; }
      if (!await cnpConfirm(`Συγχώνευση ${drops.length + 1} leads σε ένα (#${keep}); Οι επικοινωνίες/tasks/προϊόντα μεταφέρονται.`)) { return; }
      for (const dId of drops) { await api('lead_merge', {keep, drop: dId}); }
      toast('Συγχωνεύτηκαν'); $('#cdDupes').click();
    });
  };
};

/* ═════════ ΤΟ ΠΡΟΦΙΛ ΜΟΥ (κάθε χρήστης) ═════════ */
R.profile = async function () {
  setTop('Το προφίλ μου', 'Στοιχεία, κωδικός, ειδοποιήσεις & δικαιώματα');
  const c = $('#content');
  cnpSkel(c, skel(4));
  const d = await api('profile');
  const p = d.profile;
  const sw = (k, label, descr) => `
    <div class="set-row"><div><b>${label}</b><div class="mut" style="font-size:12px">${descr}</div></div>
      <label class="switch"><input type="checkbox" data-pref="${k}" ${d.prefs[k] === 'on' ? 'checked' : ''}><span></span></label></div>`;
  /* Ειδοποιήσεις Windows/κινητού (23/10/2026): ο ΔΙΑΚΟΠΤΗΣ είναι δικός σου (server)· η ΑΔΕΙΑ είναι
     ανά συσκευή (browser) — γι' αυτό δείχνουμε και τα δύο, και τι να κάνεις αν λείπει κάτι. */
  const pushRow = () => {
    const on = !!S.boot.me.pushOs, st = window.CNP.cnpPushState();
    const dev = {granted: ['pill-ok', '✓ ενεργές σε αυτή τη συσκευή'], denied: ['pill-bad', 'μπλοκαρισμένες από τον browser'],
      default: ['pill-warn', 'δεν έχουν ενεργοποιηθεί εδώ'], unsupported: ['pill-mut', 'ο browser δεν τις υποστηρίζει']}[st];
    return `<div class="set-row"><div><b>Ειδοποιήσεις Windows</b><div class="mut" style="font-size:12px">Όταν σου έρθει εργασία (νέα, ανάθεση, η μπάλα σε σένα) — με το ποιος, τι και το τελευταίο μήνυμα, ακόμη κι αν δεν είσαι στο CloudOn Projects</div>
        ${on ? `<div class="push-dev"><span class="pill ${dev[0]}">${dev[1]}</span>
          ${st === 'default' ? '<button class="btn btn-sm btn-p" id="pushOn">Ενεργοποίηση σε αυτή τη συσκευή</button>' : ''}
          ${st === 'granted' ? '<button class="btn btn-sm btn-o" id="pushTest">Δοκιμή</button>' : ''}
          ${st === 'denied' ? '<span class="mut" style="font-size:11.5px">Ξεμπλόκαρέ τες από το 🔒 δίπλα στη διεύθυνση → Ειδοποιήσεις → Να επιτρέπονται</span>' : ''}</div>` : ''}</div>
      <label class="switch"><input type="checkbox" id="prefPushOs" ${on ? 'checked' : ''}><span></span></label></div>`;
  };
  c.innerHTML = `
  <div class="grid g2">
    <div>
      <div class="card"><div class="card-h">${I.user} Τα στοιχεία μου</div><div class="card-b">
        <div style="display:flex;gap:13px;align-items:center;margin-bottom:14px">
          <span class="ava" style="width:46px;height:46px;font-size:17px">${esc(S.boot.me.ini)}</span>
          <div><b style="font-size:15px;color:var(--ink)">${esc(p.username)}</b>
            <div class="mut" style="font-size:12px">${esc(p.role)} · <span class="pill ${p.full ? 'pill-info' : ''}" style="font-size:9.5px">${p.full ? 'Διαχειριστής' : 'Χειριστής'}</span>
            ${p.since && !String(p.since).startsWith('0000') ? ' · μέλος από ' + dShort(p.since) : ''}</div></div></div>
        <div class="frow">
          <div><label class="lbl">Όνομα</label><input class="inp" id="prF" value="${esc(p.first || '')}"></div>
          <div><label class="lbl">Επώνυμο</label><input class="inp" id="prL" value="${esc(p.last || '')}"></div>
        </div>
        <label class="lbl" style="margin-top:11px">Email <span class="mut" style="font-weight:400">(εδώ έρχονται οι ειδοποιήσεις)</span></label>
        <input class="inp" id="prE" value="${esc(p.email || '')}">
        <label class="lbl" style="margin-top:11px">${I.video} Προσωπικό meeting link <span class="mut" style="font-weight:400">(3CX Meet ή άλλο — μπαίνει αυτόματα στα meetings σου)</span></label>
        <input class="inp" id="prM" value="${esc(d.prefs.meet_link || '')}" placeholder="https://cloudon.3cx.gr/meet/…">
        <div style="margin-top:13px"><button class="btn btn-p" id="prSave">Αποθήκευση</button></div>
      </div></div>
      <div class="card"><div class="card-h">${I.key} Αλλαγή κωδικού</div><div class="card-b">
        <label class="lbl">Τρέχων κωδικός</label><input type="password" class="inp" id="pwCur" autocomplete="current-password">
        <div class="frow" style="margin-top:11px">
          <div><label class="lbl">Νέος κωδικός (8+)</label><input type="password" class="inp" id="pwNew" autocomplete="new-password"></div>
          <div><label class="lbl">Επιβεβαίωση</label><input type="password" class="inp" id="pwCnf" autocomplete="new-password"></div>
        </div>
        <div style="margin-top:13px"><button class="btn btn-o" id="pwSave">Αλλαγή κωδικού</button></div>
      </div></div>
    </div>
    <div>
      <div class="card"><div class="card-h">${I.monitor} Απομακρυσμένη υποστήριξη — στήσιμο</div><div class="card-b">
        <div class="mut" style="font-size:12.5px;margin-bottom:10px">Εγκατέστησε <b>μία φορά</b> το CloudOn Remote στον υπολογιστή σου, για να ανοίγει αυτόματα το κουμπί «${I.monitor} Σύνδεση» από τα tickets.</div>
        <a class="btn btn-p" href="${S.boot.rustdeskDl || 'https://remote.cloudon.gr/download/CloudOn-Remote.exe'}" target="_blank" style="text-decoration:none">⬇ Κατέβασμα CloudOn Remote (Windows)</a>
        <div style="margin-top:13px;font-size:12.5px;line-height:2.1">
          <b style="color:var(--ink)">Βήματα:</b><br>
          <b>1.</b> Κατέβασε & άνοιξε το αρχείο<br>
          <b>2.</b> Πάτα <b>«Install»</b> (κάτω στο παράθυρο)<br>
          <b>3.</b> Έτοιμο — τώρα το κουμπί «${I.monitor} Σύνδεση» στα tickets ανοίγει αυτόματα τον πελάτη</div>
        <div style="margin-top:11px;padding:10px 13px;border-radius:10px;background:color-mix(in srgb, var(--brand) 7%, transparent);font-size:12px;color:var(--txt)">
          ${I.bulb} <b>Για δικούς μας servers:</b> εγκατέστησέ το και εκεί με <b>μόνιμο κωδικό</b> (Settings → Security → «Set permanent password») για πρόσβαση όποτε θες, χωρίς να είναι κανείς μπροστά (unattended).</div>
        <div class="mut" style="font-size:11px;margin-top:9px">Ο πελάτης ΔΕΝ χρειάζεται εγκατάσταση — απλά τρέχει το ίδιο αρχείο και σου διαβάζει το ID.</div>
      </div></div>
      <div class="card"><div class="card-h">${I.gear} Οι προτιμήσεις μου</div><div class="card-b">
        <div class="set-row"><div><b>Γλώσσα διεπαφής / Interface language</b>
          <div class="mut" style="font-size:12px">Σε ποια γλώσσα θα βλέπεις την εφαρμογή όταν συνδέεσαι — ισχύει μόνο για εσένα, σε κάθε συσκευή.</div></div>
          <select class="inp" id="prefLang" style="width:auto;min-width:150px">
            <option value="el" ${(d.prefs.lang || 'el') !== 'en' ? 'selected' : ''}>🇬🇷 Ελληνικά</option>
            <option value="en" ${(d.prefs.lang || 'el') === 'en' ? 'selected' : ''}>🇬🇧 English</option>
          </select></div>
      </div></div>
      <div class="card"><div class="card-h">${I.bell} Οι ειδοποιήσεις μου</div><div class="card-b">
        <div id="pushBox">${pushRow()}</div>
        ${sw('notify_email', 'Ειδοποιήσεις email', 'Αναθέσεις, σχόλια, μπάλες, υπενθυμίσεις — το καμπανάκι μένει πάντα ενεργό')}
        ${sw('digest', 'Πρωινή σύνοψη', 'ΕΝΑ email στις 08:00: ανοιχτές, εκπρόθεσμες, πάνω από εκτίμηση — δικές σου και της ομάδας σου')}
      </div></div>
      <div class="card"><div class="card-h">${I.shield} Τα δικαιώματά μου</div><div class="card-b">
        <div class="set-row"><b>Ρόλος</b><span class="pill pill-info">${esc(p.role)}</span></div>
        <div class="set-row"><b>Πρόσβαση</b><span class="mut" style="font-size:12px">${p.full
          ? 'Πλήρης — όλα τα projects, KPI, διαχείριση' : 'Βλέπεις τα projects όπου είσαι μέλος και ό,τι σου έχει ανατεθεί'}</span></div>
        ${d.teams.length ? `<div class="set-row" style="align-items:flex-start"><b>Ομάδες</b>
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${d.teams.map(t =>
            `<span class="pill" style="background:${t.color}22;color:${t.color}">${t.leader ? (I.crown + ' ') : ''}${esc(t.name)}${t.role ? ' · ' + esc(t.role) : ''}</span>`).join('')}</div></div>` : ''}
      </div></div>
      <div class="card"><div class="card-h">${I.folder} Τα projects μου ${d.allProjects ? '<span class="mut" style="font-weight:400;font-size:11px">(πλήρης πρόσβαση)</span>' : ''}</div><div class="card-b">
        ${d.projects.length ? d.projects.map(pr => `<div class="set-row" data-pgo="${pr.id}" style="cursor:pointer">
          <span class="dot" style="background:${pr.color}"></span><b style="flex:1;font-size:12.5px">${esc(pr.name)}</b><span class="mut">→</span></div>`).join('')
          : '<div class="empty" style="padding:18px">Κανένα project ακόμα</div>'}
      </div></div>
    </div>
  </div>
  <div class="card" style="margin-top:16px"><div class="card-h">${I.key} Θυρίδα κωδικών
    <span class="mut" style="font-weight:400;font-size:11px;margin-left:8px">κρυπτογραφημένα (AES-256) · ${p.full ? 'ως διαχειριστής βλέπεις όλων των χειριστών' : 'οι δικοί σου και όσοι είναι κοινόχρηστοι'}</span>
    <button class="btn btn-p btn-sm" id="vAdd" style="margin-left:auto">${I.plus} Νέος κωδικός</button></div>
    <div class="card-b" id="vaultBox"><div class="mut" style="font-size:12px">Φόρτωση…</div></div>
  </div>`;
  $('#prSave').onclick = async () => {
    const r = await api('profile_save', {first: $('#prF').value, last: $('#prL').value,
      email: $('#prE').value, meetLink: $('#prM').value}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    toast('Τα στοιχεία αποθηκεύτηκαν — θα φανούν πλήρως στην επόμενη σύνδεση');
  };
  $('#pwSave').onclick = async () => {
    const r = await api('profile_pass', {current: $('#pwCur').value, new: $('#pwNew').value,
      confirm: $('#pwCnf').value}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    toast('Ο κωδικός άλλαξε ✓');
    ['#pwCur', '#pwNew', '#pwCnf'].forEach(x => $(x).value = '');
  };
  const wirePush = () => {
    const box = $('#pushBox'); if (!box) { return; }
    const redo = () => { box.innerHTML = pushRow(); wirePush(); };
    const t = $('#prefPushOs'); if (t) { t.onchange = async () => {
      const r = await api('profile_pref', {key: 'push_os', value: t.checked ? '1' : '0'}).catch(e => ({err: e.message}));
      if (r && r.err) { toast(r.err, true); t.checked = !t.checked; return; }
      S.boot.me.pushOs = t.checked; redo();
      toast(t.checked ? 'Ειδοποιήσεις Windows: ενεργές' : 'Ειδοποιήσεις Windows: κλειστές — τα Εισερχόμενα και το καμπανάκι μένουν');
      if (t.checked && window.CNP.cnpPushState() === 'default') { await window.CNP.cnpPushEnable(); redo(); }
    }; }
    const on = $('#pushOn'); if (on) { on.onclick = async () => { await window.CNP.cnpPushEnable(); redo(); }; }
    const ts = $('#pushTest'); if (ts) { ts.onclick = async () => {
      const r = await api('push_test', {}).catch(e => ({err: e.message}));
      toast(r && r.err ? r.err : 'Στάλθηκε — θα εμφανιστεί σε λίγα δευτερόλεπτα', !!(r && r.err));
    }; }
  };
  wirePush();
  $$('[data-pref]').forEach(sw2 => sw2.onchange = async () => {
    await api('profile_pref', {key: sw2.dataset.pref, value: sw2.checked ? 'on' : 'off'});
    toast(sw2.checked ? 'Ενεργοποιήθηκε' : 'Απενεργοποιήθηκε');
  });
  { const lg = $('#prefLang');
    if (lg) { lg.onchange = async () => {
      await api('profile_pref', {key: 'lang', value: lg.value});
      toast(lg.value === 'en' ? 'Language set to English' : 'Η γλώσσα άλλαξε σε Ελληνικά');
      if (window.CNP_I18N) { window.CNP_I18N.set(lg.value); }   // εφαρμογή άμεσα (reload)
    }; } }
  $$('[data-pgo]').forEach(r => r.onclick = () => {
    S.project = +r.dataset.pgo;
    window.CNP.go('board');
  });

  /* ── 🔐 Θυρίδα κωδικών (κοινή λογική με το nav «Κωδικοί») ── */
  mountVault();
};

/* ═════════ 🔐 ΘΥΡΙΔΑ ΚΩΔΙΚΩΝ — standalone view + shared functions ═════════ */
R.vault = async function (arg) {
  { const m = /^v(\d+)$/.exec(arg || ''); if (m) { _vaultFocus = +m[1]; } }
  setTop('Κωδικοί', 'Η θυρίδα κωδικών σου — κρυπτογραφημένα (AES-256)');
  const full = S.boot.me.full;
  $('#content').innerHTML = `<div class="card"><div class="card-h">${I.key} Θυρίδα κωδικών
    <span class="mut" style="font-weight:400;font-size:11px;margin-left:8px">κρυπτογραφημένα · ${full ? 'ως διαχειριστής βλέπεις όλων των χειριστών' : 'οι δικοί σου και όσοι είναι κοινόχρηστοι'}</span>
    <button class="btn btn-p btn-sm" id="vAdd" style="margin-left:auto">${I.plus} Νέος κωδικός</button></div>
    <div class="card-b" id="vaultBox"><div class="mut" style="font-size:12px">Φόρτωση…</div></div></div>`;
  mountVault();
};
/* ═══ 🔐 ΘΥΡΙΔΑ: ΟΜΑΔΕΣ ΚΑΙ ΔΙΚΑ ΤΟΥΣ ΠΕΔΙΑ (23/10/2026) ═══════════════════════════════
   Ομάδα (π.χ. «Skroutz») = ΚΟΙΝΑ στοιχεία για όλες τις καταχωρήσεις της (merchant URL…)
   + ΠΡΟΤΥΠΟ πεδίων (api-key, client_id, client_secret…) + ποια βασικά πεδία χρειάζεται.
   Κάθε καταχώρηση μπορεί να έχει και ΔΙΚΑ της πεδία. Ευαίσθητα (🔒) = κρυπτογραφημένα στον
   server, φαίνονται μόνο με 👁 και αντιγράφονται με ⧉ — ποτέ δεν έρχονται με τη λίστα. */
let _vaultMine = false;
let _vaultQ = '';
let _vaultGrouped = null;            // null = ό,τι λέει ο server (pref vault_grouped, εξ ορισμού ανά ομάδα)
let _vaultClosed = null;             // Set ομάδων που είναι μαζεμένες (-1 = «Χωρίς ομάδα») — pref vault_closed
const vSaveClosed = () => api('profile_pref', {key: 'vault_closed', value: [..._vaultClosed].join(',')}).catch(() => {});
const VAULT_BI = {username: 'User', password: 'Κωδικός', ips: 'IP', url: 'URL', location: 'Τοποθεσία'};
const VAULT_TYPES = [['text', 'Κείμενο'], ['url', 'Σύνδεσμος'], ['email', 'Email'], ['number', 'Αριθμός'], ['note', 'Σημείωση']];
const VAULT_COLORS = ['#0090dd', '#16a26a', '#e0a020', '#e0552b', '#e2515f', '#7b5cd6', '#0aa3a3', '#8595ac'];
const vKey = () => 'f' + Math.random().toString(36).slice(2, 8);
/* Το όνομα ενός βασικού πεδίου ΣΕ ΑΥΤΗ την ομάδα (στο SoftOne το «User» λέγεται «Serial Number»). */
const vLbl = (g, k) => (g && g.labels && g.labels[k]) || VAULT_BI[k];
let _vaultF = {g: '', vis: ''};      // φίλτρα: ομάδα ('' όλες, '0' χωρίς ομάδα, id) · ορατότητα ('' όλες, 'sh', 'own')
let _vaultFocus = 0;                 // από το Ctrl+K: άνοιξε την ομάδα της και δείξε τη
function mountVault() {
  window._vault = null;
  const add = $('#vAdd'); if (add) { add.onclick = () => openVaultForm(null); }
  loadVault();
}
const vGroupOf = id => ((window._vault || {}).groups || []).find(g => g.id === +id) || null;
/* Μία τιμή ως «chip»: ετικέτα + τιμή + ⧉ (+ 👁 για ευαίσθητα). src = από πού αποκαλύπτεται. */
function vChip(label, value, opts) {
  const o = opts || {};
  const ed = o.edit ? `<button type="button" class="vf-b" ${o.edit} title="Αλλαγή">✎</button>` : '';
  const empty = o.secret ? !o.has : (value === undefined || value === null || String(value).trim() === '');
  /* Κενό πεδίο: φαίνεται (για να συμπληρωθεί) — μόνο σε όποιον μπορεί να το αλλάξει. */
  if (empty) { return o.edit ? `<button type="button" class="vf vf-empty" ${o.edit} title="Συμπλήρωση">＋ ${esc(label)}${o.secret ? ' 🔒' : ''}</button>` : ''; }
  if (o.secret) {
    return `<span class="vf vf-sec"><small>${esc(label)}</small><code class="vf-v" data-vmask="1">••••••••</code>
      <button type="button" class="vf-b" data-vrv="1" ${o.src} title="Εμφάνιση">👁</button><button type="button" class="vf-b" data-vcp="1" ${o.src} title="Αντιγραφή">⧉</button>${ed}</span>`;
  }
  const v = String(value);
  const shown = o.type === 'url' ? `<a href="${esc(/^https?:\/\//i.test(v) ? v : 'https://' + v)}" target="_blank" rel="noopener" class="vf-v">${esc(v.replace(/^https?:\/\//, '').slice(0, 48))}</a>`
    : o.type === 'note' ? `<span class="vf-v vf-note">${esc(v.slice(0, 120))}</span>` : `<code class="vf-v">${esc(v.slice(0, 80))}</code>`;
  return `<span class="vf"><small>${esc(label)}</small>${shown}<button type="button" class="vf-b" data-vcpt="${esc(v)}" title="Αντιγραφή">⧉</button>${ed}</span>`;
}
/* Χαρακτηριστικά για επεξεργασία ενός πεδίου επί τόπου. */
const vEd = (v, k, label, opt) => v.canEdit ? `data-vset="${v.id}" data-k="${esc(k)}" data-label="${esc(label)}"${opt && opt.secret ? ' data-secret="1"' : ''}${opt && opt.type ? ` data-type="${esc(opt.type)}"` : ''}` : '';
function vEntryHtml(v, showGroup) {
  const g = vGroupOf(v.groupId);
  const src = `data-id="${v.id}"`;
  /* ΜΟΝΟ πεδία: το πρότυπο της ομάδας + τα δικά της (23/10/2026 — όχι «βασικά πεδία»).
     Τα κενά ως «＋ πεδίο» για συμπλήρωση επί τόπου· τα ευαίσθητα με 👁 / ⧉. */
  const chips = [
    ...((g ? g.fields : []).concat(v.fields || [])).map(f => f.secret
      ? vChip(f.label, '', {secret: true, has: (v.secretsSet || []).includes(f.k), src: `${src} data-field="${esc(f.k)}"`, edit: vEd(v, f.k, f.label, {secret: true})})
      : vChip(f.label, (v.values || {})[f.k], {type: f.type, edit: vEd(v, f.k, f.label, {type: f.type})})),
  ].filter(Boolean).join('');
  const sub = [v.clientName, v.purpose, !v.canEdit && v.shared ? v.ownerName : '']
    .filter(Boolean).map(esc).join(' · ');
  const d = window._vault || {};
  return `<div class="ve" data-ve="${v.id}">
    <div class="ve-h"><b>${esc(v.descr)}</b>${v.shared ? `<span class="pill ve-sh">${I.users} κοινή</span>` : ''}
      ${showGroup && g ? `<span class="pill" style="background:${g.color}1f;color:${g.color}">${esc(g.name)}</span>` : ''}
      ${sub ? `<div class="mut ve-sub">${sub}</div>` : ''}</div>
    <div class="ve-f">${chips || '<span class="mut" style="font-size:11.5px">— χωρίς στοιχεία —</span>'}</div>
    ${d.full ? `<span class="mut ve-own">${esc(v.ownerName)}</span>` : ''}
    <div class="ve-a">${v.canEdit ? `<button class="btn btn-sm btn-o" data-vedit="${v.id}" title="Επεξεργασία">${I.edit}</button>
      <button class="btn btn-sm btn-o" data-vdel="${v.id}" title="Διαγραφή" style="color:var(--bad)">${I.trash}</button>` : '<span class="mut" style="font-size:10px">κοινό</span>'}</div>
  </div>`;
}
function vMatch(v) {
  if (!_vaultQ) { return true; }
  const g = vGroupOf(v.groupId);
  return window.CNP.cnpMatch([v.descr, v.username, v.url, v.ips, v.clientName, v.purpose, v.location, g ? g.name : '',
    ...Object.values(v.values || {})].join(' '), _vaultQ);
}
async function loadVault() {
  const box = $('#vaultBox'); if (!box) { return; }
  const d = await api('vault_list' + (_vaultMine ? '&mine=1' : '')).catch(() => null);
  if (!d) { box.innerHTML = '<div class="mut" style="font-size:12px">Σφάλμα φόρτωσης</div>'; return; }
  window._vault = d; window._vaultItems = d.items;
  if (_vaultGrouped === null) { _vaultGrouped = d.grouped !== false; }
  if (_vaultClosed === null) { _vaultClosed = new Set(d.closed || []); }
  if (_vaultFocus) {   // η ομάδα της καταχώρησης που ζητήθηκε ανοίγει, και φεύγουν φίλτρα που θα την έκρυβαν
    const it = d.items.find(x => x.id === _vaultFocus);
    if (it) { _vaultClosed.delete(it.groupId || -1); _vaultQ = ''; _vaultF = {g: '', vis: ''}; }
  }
  box.innerHTML = `<div class="fbar">
      ${fChip('Αναζήτηση', `<input class="fchip-s" id="vQ" value="${esc(_vaultQ)}" placeholder="περιγραφή, πελάτης, ομάδα, user…" style="width:220px">`, !!_vaultQ, '')}
      <span class="fseg"><button class="fchip${_vaultGrouped ? ' on' : ''}" data-vgrp="1">Ανά ομάδα</button><button class="fchip${_vaultGrouped ? '' : ' on'}" data-vgrp="0">Όλοι μαζί</button></span>
      ${fChip('Ομάδα', fSel('vgf', [['', '— όλες —']].concat((d.groups || []).map(g => [String(g.id), g.name]), [['0', 'Χωρίς ομάδα']]), _vaultF.g), !!_vaultF.g, '')}
      ${fChip('Ορατότητα', fSel('vvis', [['', '— όλες —'], ['sh', 'Κοινές (ομάδας)'], ['own', 'Προσωπικές']], _vaultF.vis), !!_vaultF.vis, '')}
      ${d.full ? `<span class="fseg"><button class="fchip${_vaultMine ? '' : ' on'}" data-vscope="0">Όλων</button><button class="fchip${_vaultMine ? ' on' : ''}" data-vscope="1">Μόνο δικά μου</button></span>` : ''}
      <span class="fbar-sp"></span>
      <span id="vFold"></span>
      <button class="fchip" id="vGrpNew">${I.plus} Νέα ομάδα</button>
    </div><div id="vList"></div>`;
  renderVaultList();
  window.CNP.cnpSearch('vQ', q => { _vaultQ = q; renderVaultList(); }, 180);
  $$('[data-vgrp]', box).forEach(b => b.onclick = () => {
    _vaultGrouped = b.dataset.vgrp === '1';
    $$('[data-vgrp]', box).forEach(x => x.classList.toggle('on', x === b));
    renderVaultList();
    api('profile_pref', {key: 'vault_grouped', value: _vaultGrouped ? '1' : '0'}).catch(() => {});
  });
  $$('[data-vscope]', box).forEach(b => b.onclick = () => { _vaultMine = b.dataset.vscope === '1'; loadVault(); });
  $('#vGrpNew', box).onclick = () => openVaultGroup(null);
  box.querySelector('.fbar').onchange = e => {
    const k = e.target.dataset.fk; if (k !== 'vgf' && k !== 'vvis') { return; }
    _vaultF[k === 'vgf' ? 'g' : 'vis'] = e.target.value;
    e.target.closest('.fchip').classList.toggle('on', !!e.target.value);
    renderVaultList();
  };
  /* Όλα τα κλικ της λίστας σε ένα σημείο (η λίστα ξαναζωγραφίζεται με την αναζήτηση). */
  box.onclick = async e => {
    const hd = e.target.closest('.vg-h[data-vgtog]');
    if (hd && !e.target.closest('button')) {
      const k = +hd.dataset.vgtog;
      if (_vaultClosed.has(k)) { _vaultClosed.delete(k); } else { _vaultClosed.add(k); }
      renderVaultList(); vSaveClosed(); return;
    }
    const t = e.target.closest('button, [data-vgedit], [data-vgadd]'); if (!t || !box.contains(t)) { return; }
    const reveal = async b => api('vault_reveal', b.dataset.group ? {group: +b.dataset.group, field: b.dataset.field}
      : {id: +b.dataset.id, field: b.dataset.field || ''}).then(r => r.password).catch(er => { toast(er.message, true); return null; });
    if (t.dataset.vrv) {
      const code = t.parentElement.querySelector('.vf-v');
      if (code.dataset.shown) { code.textContent = '••••••••'; delete code.dataset.shown; return; }
      const p = await reveal(t); if (p === null) { return; }
      code.textContent = p || '(κενό)'; code.dataset.shown = '1'; return;
    }
    if (t.dataset.vcp) { const p = await reveal(t); if (p !== null) { await navigator.clipboard.writeText(p); toast('Αντιγράφηκε ✓'); } return; }
    if (t.dataset.vcpt !== undefined) { await navigator.clipboard.writeText(t.dataset.vcpt); toast('Αντιγράφηκε ✓'); return; }
    if (t.dataset.vedit) { openVaultForm(d.items.find(x => x.id === +t.dataset.vedit)); return; }
    if (t.dataset.vdel) {
      if (!await cnpConfirm('Διαγραφή καταχώρησης; Χάνονται και οι κωδικοί της.', {danger: true, ok: 'Διαγραφή'})) { return; }
      await api('vault_del', {id: +t.dataset.vdel}); toast('Διαγράφηκε'); loadVault(); return;
    }
    if (t.dataset.vset) { vInlineEdit(t); return; }
    if (t.dataset.vgedit) { openVaultGroup(vGroupOf(t.dataset.vgedit)); return; }
    if (t.dataset.vfold) {   // ⊟ / ⊞ όλες
      const ids = (d.groups || []).map(g => g.id).concat([-1]);
      _vaultClosed = new Set(t.dataset.vfold === 'close' ? ids : []); renderVaultList(); vSaveClosed(); return;
    }
    if (t.dataset.vgadd !== undefined) { openVaultForm(null, +t.dataset.vgadd || 0); }
  };
}
function renderVaultList() {
  const el = $('#vList'), d = window._vault; if (!el || !d) { return; }
  const items = d.items.filter(v => vMatch(v)
    && (!_vaultF.g || (_vaultF.g === '0' ? !v.groupId : v.groupId === +_vaultF.g))
    && (!_vaultF.vis || (_vaultF.vis === 'sh' ? v.shared : !v.shared)));
  if (!d.items.length) {
    el.innerHTML = `<div class="empty" style="padding:26px">${_vaultMine && d.full ? 'Δεν έχεις δικούς σου κωδικούς — πάτα «Όλων» για τους κοινούς της ομάδας.'
      : 'Καμία καταχώρηση ακόμη — πάτα «Νέος κωδικός». Για όμοιους λογαριασμούς (π.χ. όλα τα Skroutz) φτιάξε πρώτα «Νέα ομάδα» με τα κοινά στοιχεία και τα πεδία τους.'}</div>`;
    return;
  }
  if (!_vaultGrouped) {
    const f0 = $('#vFold'); if (f0) { f0.innerHTML = ''; }
    el.innerHTML = items.length ? `<div class="vg-card">${items.map(v => vEntryHtml(v, true)).join('')}</div>` : '<div class="empty" style="padding:22px">Καμία αντιστοιχία στην αναζήτηση.</div>';
    return;
  }
  const fold = $('#vFold');
  if (fold) { fold.innerHTML = `<button class="fchip" data-vfold="close" title="Σύμπτυξη όλων των ομάδων">⊟</button><button class="fchip" data-vfold="open" title="Ανάπτυξη όλων των ομάδων">⊞</button>`; }
  /* Με αναζήτηση όλα ανοιχτά — αλλιώς ένα αποτέλεσμα θα κρυβόταν σε μαζεμένη ομάδα. */
  const isClosed = k => !_vaultQ && _vaultClosed.has(k);
  const chev = k => `<span class="vg-chev${isClosed(k) ? '' : ' open'}">${I.chev}</span>`;
  const groups = (d.groups || []).map(g => ({g, rows: items.filter(v => v.groupId === g.id)}));
  const loose = items.filter(v => !v.groupId);
  /* Ομάδα χωρίς καταχωρήσεις φαίνεται (για να γεμίσει) — εκτός αν ψάχνεις. */
  const filtering = !!(_vaultQ || _vaultF.g || _vaultF.vis);
  const html = groups.filter(x => x.rows.length || !filtering).map(({g, rows}) => {
    const info = (g.info || []).map(f => f.secret ? vChip(f.label, '', {secret: true, has: f.has, src: `data-group="${g.id}" data-field="${esc(f.k)}"`})
      : vChip(f.label, f.value, {type: f.type})).filter(Boolean).join('');
    const shut = isClosed(g.id);
    return `<div class="vg-card${shut ? ' vg-shut' : ''}" style="--vgc:${esc(g.color)}">
      <div class="vg-h" data-vgtog="${g.id}" title="${shut ? 'Ανάπτυξη' : 'Σύμπτυξη'}">${chev(g.id)}<span class="vg-dot"></span><b>${esc(g.name)}</b><span class="kb-n">${rows.length}</span>
        ${(g.fields || []).length ? `<span class="mut vg-tpl" title="Πεδία κάθε καταχώρησης">${g.fields.map(f => esc(f.label) + (f.secret ? ' 🔒' : '')).join(' · ')}</span>` : ''}
        <span style="flex:1"></span>
        <button class="btn btn-sm btn-o" data-vgadd="${g.id}" title="Νέα καταχώρηση σε αυτή την ομάδα">${I.plus}</button>
        <button class="btn btn-sm btn-o" data-vgedit="${g.id}" title="Ομάδα: κοινά στοιχεία, πεδία">${I.edit}</button></div>
      ${shut ? '' : `${info ? `<div class="vg-info"><span class="vg-il">Κοινά</span>${info}</div>` : ''}
      ${rows.map(v => vEntryHtml(v, false)).join('') || '<div class="mut vg-empty">Καμία καταχώρηση — πάτα ＋ για την πρώτη.</div>'}`}
    </div>`;
  }).join('') + (loose.length ? `<div class="vg-card${isClosed(-1) ? ' vg-shut' : ''}" style="--vgc:#8595ac"><div class="vg-h" data-vgtog="-1">${chev(-1)}<span class="vg-dot"></span><b>Χωρίς ομάδα</b><span class="kb-n">${loose.length}</span>
      <span style="flex:1"></span><button class="btn btn-sm btn-o" data-vgadd="0" title="Νέα καταχώρηση χωρίς ομάδα">${I.plus}</button></div>
      ${isClosed(-1) ? '' : loose.map(v => vEntryHtml(v, false)).join('')}</div>` : '');
  el.innerHTML = html || '<div class="empty" style="padding:22px">Καμία αντιστοιχία στην αναζήτηση.</div>';
  if (_vaultFocus) {
    const row = el.querySelector(`[data-ve="${_vaultFocus}"]`); _vaultFocus = 0;
    if (row) { row.scrollIntoView({block: 'center', behavior: 'smooth'}); row.classList.add('ve-hl'); setTimeout(() => row.classList.remove('ve-hl'), 2600); }
  }
}
/* ── Επεξεργασία ΕΝΟΣ πεδίου από τη λίστα: μικρό πλαίσιο κάτω από το chip ── */
function vInlineEdit(btn) {
  document.querySelectorAll('.vf-pop').forEach(x => x.remove());
  const id = +btn.dataset.vset, k = btn.dataset.k, secret = btn.dataset.secret === '1', type = btn.dataset.type || 'text';
  const v = ((window._vault || {}).items || []).find(x => x.id === id); if (!v) { return; }
  const cur = secret ? '' : (['username', 'ips', 'url', 'location'].includes(k) ? (v[k] || '') : ((v.values || {})[k] || ''));
  const has = secret && (k === 'password' ? v.hasPass : (v.secretsSet || []).includes(k));
  const pop = document.createElement('div'); pop.className = 'vf-pop';
  const multi = type === 'note';
  pop.innerHTML = `<b>${esc(btn.dataset.label)}${secret ? ' 🔒' : ''}</b>
    <div class="vf-pop-r">${multi ? `<textarea class="inp" rows="3">${esc(cur)}</textarea>`
      : `<input class="inp" value="${esc(cur)}" ${secret ? `placeholder="${has ? 'νέα τιμή' : 'τιμή'} — κρυπτογραφείται" autocomplete="off" style="font-family:monospace"` : ''}>`}
      ${secret ? '<button type="button" class="btn btn-o btn-sm" data-pg title="Παραγωγή">🎲</button>' : ''}</div>
    <div class="vf-pop-a">${has && k !== 'password' ? '<button type="button" class="btn btn-sm btn-o" data-pclr style="color:var(--bad);margin-right:auto">Καθάρισμα</button>' : ''}
      <span class="mut" style="font-size:11px">${multi ? 'Ctrl+Enter' : 'Enter'} αποθήκευση · Esc</span>
      <button type="button" class="btn btn-sm btn-o" data-pno>Άκυρο</button><button type="button" class="btn btn-sm btn-p" data-pok>Αποθήκευση</button></div>`;
  document.body.appendChild(pop);
  const r = btn.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px';
  pop.style.top = (r.bottom + 6 + pop.offsetHeight > innerHeight ? Math.max(8, r.top - pop.offsetHeight - 6) : r.bottom + 6) + 'px';
  const inp = pop.querySelector('input, textarea');
  const close = () => { pop.remove(); document.removeEventListener('pointerdown', outside, true); };
  const outside = e => { if (!pop.contains(e.target)) { close(); } };
  setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
  const save = async (val) => {
    const value = val !== undefined ? val : inp.value;
    if (secret && value === '' && val === undefined) { inp.focus(); return; }
    const res = await api('vault_field_set', {id, k, value}).catch(e => ({err: e.message}));
    if (res && res.err) { toast(res.err, true); return; }
    if (k === 'password') { v.hasPass = true; }
    else if (secret) { v.secretsSet = (v.secretsSet || []).filter(x => x !== k).concat(value ? [k] : []); }
    else if (['username', 'ips', 'url', 'location'].includes(k)) { v[k] = value.trim(); }
    else { v.values = Object.assign({}, v.values); if (value.trim()) { v.values[k] = value.trim(); } else { delete v.values[k]; } }
    close(); renderVaultList(); toast('Αποθηκεύτηκε ✓');
  };
  pop.querySelector('[data-pok]').onclick = () => save();
  pop.querySelector('[data-pno]').onclick = close;
  { const c = pop.querySelector('[data-pclr]'); if (c) { c.onclick = () => save(''); } }
  { const g = pop.querySelector('[data-pg]'); if (g) { g.onclick = () => { inp.value = vaultGen(); inp.focus(); }; } }
  inp.onkeydown = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    if (e.key === 'Enter' && (!multi || e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
  };
  inp.focus(); if (!secret) { inp.select(); }
}
function vaultGen(len) {
  len = len || 18;
  const cc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+';
  const a = crypto.getRandomValues(new Uint32Array(len));
  return Array.from(a, x => cc[x % cc.length]).join('');
}
/* Επεξεργαστής ΟΡΙΣΜΩΝ πεδίων (όνομα, τύπος, ευαίσθητο· προαιρετικά και τιμή) — ίδιος για
   το πρότυπο της ομάδας, τα κοινά στοιχεία της και τα δικά πεδία μιας καταχώρησης. */
function vFieldRows(host, list, withValue, secretHas) {
  const paint = () => {
    host.innerHTML = list.map((f, i) => `<div class="vfr" data-i="${i}">
      <input class="inp" data-fl placeholder="Όνομα πεδίου (π.χ. API key)" value="${esc(f.label || '')}">
      <select class="inp" data-ft>${VAULT_TYPES.map(([k, l]) => `<option value="${k}" ${f.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <label class="vfr-s" title="Ευαίσθητο: κρυπτογραφείται, φαίνεται μόνο με 👁"><input type="checkbox" data-fs ${f.secret ? 'checked' : ''}> 🔒</label>
      ${withValue ? `<input class="inp" data-fv placeholder="${f.secret && secretHas && secretHas(f) ? '•••••• (κενό = ίδια τιμή)' : 'Τιμή'}" value="${f.secret ? '' : esc(f.value || '')}" ${f.secret ? 'autocomplete="off" style="font-family:monospace"' : ''}>` : ''}
      <button type="button" class="btn btn-sm btn-o" data-fx title="Αφαίρεση">✕</button></div>`).join('')
      || `<div class="mut" style="font-size:12px;padding:4px 0">Κανένα — πάτα «+ Πεδίο».</div>`;
    $$('.vfr', host).forEach(r => {
      const f = list[+r.dataset.i];
      r.querySelector('[data-fl]').oninput = e => { f.label = e.target.value; };
      r.querySelector('[data-ft]').onchange = e => { f.type = e.target.value; };
      r.querySelector('[data-fs]').onchange = e => { f.secret = e.target.checked; paint(); };
      const fv = r.querySelector('[data-fv]'); if (fv) { fv.oninput = e => { f.value = e.target.value; }; }
      r.querySelector('[data-fx]').onclick = () => { list.splice(+r.dataset.i, 1); paint(); };
    });
  };
  paint();
  return {add: () => { list.push({k: vKey(), label: '', type: 'text', secret: false, value: ''}); paint(); const ls = $$('[data-fl]', host); if (ls.length) { ls[ls.length - 1].focus(); } }};
}
const vCleanDefs = list => list.filter(f => String(f.label || '').trim()).map(f => ({k: f.k, label: f.label.trim(), type: f.type, secret: !!f.secret}));

/* ── Ομάδα: όνομα, χρώμα, βασικά πεδία, ΚΟΙΝΑ στοιχεία, ΠΡΟΤΥΠΟ πεδίων ── */
function openVaultGroup(g, onSaved) {
  const isNew = !g;
  const info = (g ? g.info : []).map(f => Object.assign({}, f, {value: f.secret ? '' : f.value}));
  const fields = (g ? g.fields : []).map(f => Object.assign({}, f));
  let color = g ? g.color : VAULT_COLORS[0];
  const ovl = document.createElement('div'); ovl.className = 'ovl show'; ovl.style.zIndex = 400;
  ovl.innerHTML = `<div class="pal-box vg-dlg" role="dialog"><div style="padding:18px 20px">
    <b style="font-size:16px;color:var(--ink)">${I.key} ${isNew ? 'Νέα ομάδα κωδικών' : 'Ομάδα: ' + esc(g.name)}</b>
    <div class="mut" style="font-size:12px;margin:3px 0 14px">Π.χ. «Skroutz»: κοινό το merchant URL, και κάθε πελάτης με τα δικά του στοιχεία.</div>
    <div class="frow" style="gap:14px;align-items:flex-end">
      <div style="flex:2"><label class="lbl">Όνομα *</label><input class="inp" id="vgName" value="${esc(g ? g.name : '')}" placeholder="π.χ. Skroutz, SoftOne"></div>
      <div><label class="lbl">Χρώμα</label><div class="vg-cols">${VAULT_COLORS.map(c => `<button type="button" data-col="${c}" style="background:${c}" class="${c === color ? 'on' : ''}"></button>`).join('')}</div></div>
    </div>
    <label class="lbl" style="margin-top:14px">Κοινά στοιχεία της ομάδας <span class="mut" style="font-weight:400">— ισχύουν για όλους (π.χ. Merchant URL)</span></label>
    <div id="vgInfo"></div><button type="button" class="btn btn-sm btn-o" id="vgInfoAdd">+ Πεδίο</button>
    <label class="lbl" style="margin-top:14px">Πεδία κάθε καταχώρησης <span class="mut" style="font-weight:400">— π.χ. API key, client_id, client_secret</span></label>
    <div id="vgFields"></div><button type="button" class="btn btn-sm btn-o" id="vgFieldAdd">+ Πεδίο</button>
    <div style="display:flex;gap:8px;margin-top:20px;align-items:center">
      ${!isNew && g.canDelete ? `<button class="btn btn-sm btn-o" id="vgDel" style="color:var(--bad)">${I.trash} Διαγραφή ομάδας</button>` : ''}
      <span style="flex:1"></span><button class="btn btn-o" id="vgNo">Άκυρο</button><button class="btn btn-p" id="vgOk" ${isNew || g.canEdit ? '' : 'disabled title="Την ομάδα την αλλάζει όποιος τη δημιούργησε ή διαχειριστής"'}>${I.save} Αποθήκευση</button></div>
  </div></div>`;
  document.body.appendChild(ovl);
  const close = () => ovl.remove();
  const ie = vFieldRows($('#vgInfo', ovl), info, true, f => f.has);
  const fe = vFieldRows($('#vgFields', ovl), fields, false);
  $('#vgInfoAdd', ovl).onclick = ie.add;
  $('#vgFieldAdd', ovl).onclick = fe.add;
  $$('[data-col]', ovl).forEach(b => b.onclick = () => { color = b.dataset.col; $$('[data-col]', ovl).forEach(x => x.classList.toggle('on', x === b)); });
  $('#vgNo', ovl).onclick = close;
  const del = $('#vgDel', ovl);
  if (del) { del.onclick = async () => {
    if (!await cnpConfirm(`Διαγραφή της ομάδας «${g.name}»; Οι καταχωρήσεις της ΔΕΝ σβήνονται — περνούν στο «Χωρίς ομάδα». Τα κοινά στοιχεία της χάνονται.`, {danger: true, ok: 'Διαγραφή ομάδας'})) { return; }
    const r = await api('vault_group_del', {id: g.id}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    close(); toast('Η ομάδα διαγράφηκε'); loadVault();
  }; }
  $('#vgOk', ovl).onclick = async () => {
    const name = $('#vgName', ovl).value.trim(); if (!name) { toast('Δώσε όνομα ομάδας', true); return; }
    const r = await api('vault_group_save', {id: g ? g.id : 0, name, color,
      fields: vCleanDefs(fields),
      info: info.filter(f => String(f.label || '').trim()).map(f => ({k: f.k, label: f.label.trim(), type: f.type, secret: !!f.secret, value: f.value || ''}))})
      .catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    close(); toast(isNew ? 'Η ομάδα δημιουργήθηκε' : 'Η ομάδα αποθηκεύτηκε');
    if (onSaved) { await onSaved(r.id); } else { loadVault(); }
  };
  setTimeout(() => $('#vgName', ovl).focus(), 30);
}

/* ── Καταχώρηση: ομάδα (με «+ Νέα ομάδα…»), βασικά πεδία ανά ομάδα, πεδία προτύπου + δικά της ── */
function openVaultForm(item, presetGroup) {
  const box = $('#vaultBox'); if (!box) { return; }
  const isNew = !item;
  const isShared = !isNew && item.shared;
  let gid = isNew ? (presetGroup || 0) : (item.groupId || 0);
  const own = (isNew ? [] : (item.fields || [])).map(f => Object.assign({}, f));
  const vals = Object.assign({}, isNew ? {} : (item.values || {}));
  const secSet = new Set(isNew ? [] : (item.secretsSet || []));
  box.innerHTML = `<div class="vault-form">
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:18px">
      <h3 style="margin:0;font-size:18px;color:var(--ink);display:flex;align-items:center;gap:9px">${I.key} ${isNew ? 'Νέος κωδικός' : 'Επεξεργασία καταχώρησης'}</h3>
      <button class="btn btn-o btn-sm" id="vBack" style="margin-left:auto">← Πίσω στη λίστα</button></div>
    <div class="frow" style="gap:18px">
      <div style="flex:2"><label class="lbl">Περιγραφή *</label><input class="inp" id="vDescr" value="${isNew ? '' : esc(item.descr)}" placeholder="π.χ. Skroutz — Φαρμακείο Παπαδόπουλου"></div>
      <div style="flex:1"><label class="lbl">Ομάδα</label><select class="inp" id="vGroup"></select></div>
    </div>
    <div id="vGInfo"></div>
    <div id="vTpl"></div>
    <label class="lbl" style="margin-top:18px">Επιπλέον πεδία αυτής της καταχώρησης <span class="mut" style="font-weight:400">— π.χ. API key, client_secret (🔒 = ευαίσθητο)</span></label>
    <div id="vOwn"></div><button type="button" class="btn btn-sm btn-o" id="vOwnAdd">+ Πεδίο</button>
    <div class="frow" style="margin-top:18px;gap:18px">
      <div><label class="lbl">Για ποιον πελάτη</label><input class="inp" id="vCli" list="vCliL" placeholder="αναζήτηση πελάτη…" value="${isNew || !item.clientId ? '' : esc(item.clientName + ' (#' + item.clientId + ')')}"><datalist id="vCliL"></datalist><input type="hidden" id="vCliId" value="${isNew ? '' : (item.clientId || '')}"></div>
      <div><label class="lbl">…ή για ποια χρήση</label><input class="inp" id="vPurp" value="${isNew ? '' : esc(item.purpose)}" placeholder="π.χ. εσωτερικό backup"></div>
    </div>
    <label class="lbl" style="margin-top:20px">Ορατότητα</label>
    <div style="display:flex;gap:12px;flex-wrap:wrap">
      <label class="vis-opt ${isShared ? '' : 'on'}"><input type="radio" name="vShared" value="0" ${isShared ? '' : 'checked'}><span>${I.shield} <b>Προσωπική</b> — μόνο εσύ (& διαχειριστής)</span></label>
      <label class="vis-opt ${isShared ? 'on' : ''}"><input type="radio" name="vShared" value="1" ${isShared ? 'checked' : ''}><span>${I.users} <b>Κοινή (ομάδας)</b> — όλη η ομάδα βλέπει/χρησιμοποιεί</span></label>
    </div>
    <div style="margin-top:26px;display:flex;gap:8px">
      <button class="btn btn-p" id="vSave">${I.save} Αποθήκευση</button><button class="btn btn-o" id="vCancel">Άκυρο</button></div>
  </div>`;
  box.scrollIntoView({behavior: 'smooth', block: 'nearest'});
  window.CNP.clientAuto('vCli', 'vCliL', 'vCliId');
  const grab = () => { $$('[data-tplk]', box).forEach(e => { vals[e.dataset.tplk] = e.value; }); };
  /* Νέα καταχώρηση ΧΩΡΙΣ ομάδα: προτεινόμενα πεδία (σβήνονται με ✕) — αλλιώς θα ξεκινούσε εντελώς άδεια. */
  if (isNew && !gid) { own.push({k: vKey(), label: 'User', type: 'text', secret: false}, {k: vKey(), label: 'Κωδικός', type: 'text', secret: true}, {k: vKey(), label: 'URL', type: 'url', secret: false}); }
  own.forEach(f => { f.value = f.secret ? '' : (vals[f.k] || ''); });   // ευαίσθητα: κενό = ίδια τιμή
  const ownEd = vFieldRows($('#vOwn', box), own, true, f => secSet.has(f.k));
  const paintGroup = () => {
    const sel = $('#vGroup', box);
    sel.innerHTML = `<option value="0">— Χωρίς ομάδα —</option>${((window._vault || {}).groups || []).map(g => `<option value="${g.id}" ${g.id === gid ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}<option value="new">＋ Νέα ομάδα…</option>`;
    const g = vGroupOf(gid);
    const info = g ? (g.info || []).map(f => f.secret ? vChip(f.label, '', {secret: true, has: f.has, src: `data-group="${g.id}" data-field="${esc(f.k)}"`}) : vChip(f.label, f.value, {type: f.type})).filter(Boolean).join('') : '';
    $('#vGInfo', box).innerHTML = info ? `<div class="vg-info" style="margin-top:14px"><span class="vg-il">Κοινά «${esc(g.name)}»</span>${info}</div>` : '';
    const tpl = g ? g.fields : [];
    $('#vTpl', box).innerHTML = tpl.length ? `<label class="lbl" style="margin-top:18px">Πεδία «${esc(g.name)}»</label><div class="frow" style="gap:14px;flex-wrap:wrap">${tpl.map(f => `<div style="min-width:220px">
        <label class="lbl" style="font-weight:600">${esc(f.label)}${f.secret ? ' 🔒' : ''}</label>
        ${f.type === 'note' && !f.secret ? `<textarea class="inp" rows="2" data-tplk="${esc(f.k)}">${esc(vals[f.k] || '')}</textarea>`
          : `<div style="display:flex;gap:6px"><input class="inp" data-tplk="${esc(f.k)}" ${f.secret ? `placeholder="${secSet.has(f.k) ? '•••••• (κενό = ίδια τιμή)' : 'ευαίσθητο — κρυπτογραφείται'}" autocomplete="off" style="font-family:monospace;flex:1"` : `value="${esc(vals[f.k] || '')}" style="flex:1"`}>${f.secret ? `<button type="button" class="btn btn-o" data-gen="${esc(f.k)}" title="Παραγωγή">🎲</button>` : ''}</div>`}
      </div>`).join('')}</div>` : '';
    $$('[data-gen]', box).forEach(b => b.onclick = () => { box.querySelector(`[data-tplk="${b.dataset.gen}"]`).value = vaultGen(); });
  };
  paintGroup();
  $('#vGroup', box).onchange = e => {
    grab();
    if (e.target.value === 'new') {
      e.target.value = String(gid);
      openVaultGroup(null, async newId => {
        const d = await api('vault_list' + (_vaultMine ? '&mine=1' : '')).catch(() => null);
        if (d) { window._vault = d; }
        gid = newId; paintGroup();
      });
      return;
    }
    gid = +e.target.value; paintGroup();
  };
  $('#vOwnAdd', box).onclick = ownEd.add;
  $$('.vis-opt', box).forEach(l => l.querySelector('input').onchange = () => {
    $$('.vis-opt', box).forEach(x => x.classList.toggle('on', x.querySelector('input').checked));
  });
  $('#vBack', box).onclick = () => loadVault();
  $('#vCancel', box).onclick = () => loadVault();
  $('#vSave', box).onclick = async () => {
    const descr = $('#vDescr', box).value.trim(); if (!descr) { toast('Δώσε περιγραφή', true); return; }
    grab();
    const sh = box.querySelector('input[name="vShared"]:checked');
    const values = {};
    $$('[data-tplk]', box).forEach(e => { values[e.dataset.tplk] = e.value; });
    own.forEach(f => { if (String(f.label || '').trim()) { values[f.k] = f.value || ''; } });
    const r = await api('vault_save', {id: isNew ? 0 : item.id, descr, group: gid,
      kind: (vGroupOf(gid) || {}).name || (isNew ? '' : item.kind) || 'Άλλο',
      client: +($('#vCliId', box).value || 0), purpose: $('#vPurp', box).value, shared: sh ? +sh.value : 0,
      fields: vCleanDefs(own), values}).catch(e => ({err: e.message}));
    if (r && r.err) { toast(r.err, true); return; }
    toast('Αποθηκεύτηκε ✓'); loadVault();
  };
}

/* ═══════════ CloudOn Agent — ΔΙΑΣΥΝΔΕΣΗ 3CX ═══════════
   Φάση 0–2: πού είναι το PBX, ποιος είμαστε απέναντί του, τι υποστηρίζει
   πραγματικά, και πόσο κοστίζει η ώρα του καθενός.
   Ο έλεγχος σύνδεσης ΔΕΝ είναι διακοσμητικός: ρωτάει το ίδιο το PBX και
   «παγώνει το συμβόλαιο» — τι υπάρχει, τι όχι, πόσο γρήγορα απαντά. */
'use strict';
const {S, api, esc, toast, setTop, cnpConfirm, cnpDialog, cnpDenied, cnpCan, dShort, drawer, closeDrawer, go, openTask, I, cnpSearch, cnpSkel, fChip, fSel, fAdd, fWire, fBool, fOne, suStat, $, $$} = window.CNP;
const R = window.R;

R.pbx = async function () {
  if (!cnpCan('comms.pbx')) {
    setTop('Διασύνδεση 3CX');
    $('#content').innerHTML = cnpDenied({message: 'Χρειάζεται «Τηλεφωνικό κέντρο → Διασύνδεση 3CX» — η οθόνη ζει στο Σύστημα → Ρυθμίσεις'});
    return;
  }
  setTop('Διασύνδεση 3CX', 'CloudOn Agent — σύνδεση με το τηλεφωνικό κέντρο');
  const c = $('#content');
  /* ΛΕΕΙ ΤΙ ΠΕΡΙΜΕΝΕΙ. Η οθόνη ρωτάει το ίδιο το κέντρο και θέλει ~8 δευτερόλεπτα:
     με σκέτο σκελετό μοιάζει κολλημένη και ο χειριστής ξαναπατάει ή φεύγει. */
  cnpSkel(c, '<div class="card"><div class="card-b mut" style="padding:16px;font-size:13px">'
    + '☎ Ρωτάμε το τηλεφωνικό κέντρο… <span style="opacity:.7">κρατά λίγα δευτερόλεπτα — '
    + 'οι απαντήσεις έρχονται ζωντανά από το 3CX, δεν είναι αποθηκευμένες.</span></div></div>'
    + '<div class="skel" style="height:220px;margin-bottom:14px"></div><div class="skel" style="height:300px"></div>');
  const [d, m, bp, ac] = await Promise.all([
    api('pbx_settings').catch(() => null),
    api('pbx_map').catch(() => null),
    api('pbx_plan').catch(() => null),
    api('pbx_ai_calls').catch(() => null),
  ]);
  if (!d) { c.innerHTML = '<div class="card"><div class="card-b mut">Δεν φορτώθηκε.</div></div>'; return; }
  /* Ξεχωριστά από το Promise.all: δεν είναι κρίσιμο για την οθόνη και δεν έχει
     λόγο να την κρατά πίσω αν λείπει. */
  d.presence = await api('pbx_presence').catch(() => null);
  const ed = d.canEdit;

  const probe = d.probe;
  const state = !d.configured ? ['idle', 'Δεν έχει ρυθμιστεί', 'Συμπλήρωσε τα στοιχεία και πάτα «Έλεγχος σύνδεσης»']
    : !probe ? ['idle', 'Ρυθμισμένο — ανέλεγκτο', 'Πάτα «Έλεγχος σύνδεσης» για να δεις τι υποστηρίζει']
    : probe.ok === probe.total ? ['ok', 'Συνδεδεμένο', 'Όλοι οι έλεγχοι πέρασαν']
    : probe.ok === 0 ? ['bad', 'Δεν συνδέεται', 'Κανένας έλεγχος δεν πέρασε']
    : ['warn', probe.ok + '/' + probe.total + ' έλεγχοι', 'Μερική λειτουργία — δες τι λείπει'];

  const rateRow = p => `<div class="pbx-r">
    <span class="pbx-rn">${esc(p.name)}</span>
    <span class="pbx-rv">${p.rate === null
      ? `<span class="mut">γενικό ${d.fallbackRate}€</span>`
      : `<b>${p.rate.toFixed(2)}€</b><span class="mut">/ώρα</span>`}</span>
    <span class="pbx-rf mut">${p.from ? 'από ' + dShort(p.from) : ''}</span>
    ${ed ? `<button class="btn btn-o btn-sm" data-rate="${p.id}" data-name="${esc(p.name)}"
      data-cur="${p.rate === null ? '' : p.rate}">${p.rate === null ? 'Όρισε' : 'Αλλαγή'}</button>` : ''}
  </div>`;

  c.innerHTML = `
  <div class="card pbx-state ${state[0]}">
    <div class="card-b">
      <div class="pbx-sh"><span class="pbx-dot"></span><b>${esc(state[1])}</b>
        <span class="mut">${esc(state[2])}</span>
        ${probe ? `<span class="mut pbx-when">έλεγχος: ${esc(probe.at)}</span>` : ''}
      </div>
      ${probe ? `<div class="pbx-checks">${Object.entries(probe.checks).map(([k, ch]) => `
        <div class="pbx-c ${ch.ok ? 'ok' : (ch.critical === false ? 'opt' : 'bad')}">
          <span class="pbx-ci">${ch.ok ? '✔' : (ch.critical === false ? '–' : '✕')}</span>
          <span class="pbx-cl"><b>${esc(ch.label)}${ch.critical === false ? '<span class="pbx-opt">προαιρετικό</span>' : ''}</b><span class="mut">${esc(ch.info || '')}</span></span>
          <span class="mut pbx-cm">${ch.ms}ms</span>
        </div>`).join('')}</div>` : ''}
    </div>
  </div>

  <div class="card"><div class="card-h">${I.gear} Στοιχεία σύνδεσης</div>
    <div class="card-b">
      <div class="frow">
        <div><label class="lbl">URL του PBX</label>
          <input class="inp" id="pxUrl" value="${esc(d.url || '')}" placeholder="https://cloudon.3cx.gr" ${ed ? '' : 'disabled'}></div>
        <div><label class="lbl">Client ID</label>
          <input class="inp" id="pxCid" value="${esc(d.clientId || '')}" placeholder="από 3CX → Admin → Integrations → API" ${ed ? '' : 'disabled'}></div>
      </div>
      <label class="lbl" style="margin-top:11px">Client Secret</label>
      <input class="inp" id="pxSec" type="password" autocomplete="new-password"
        placeholder="${d.hasSecret ? '•••••••• — αποθηκευμένο· άφησέ το κενό για να μείνει' : 'επικόλλησε το secret'}" ${ed ? '' : 'disabled'}>
      <div class="mut" style="font-size:11.5px;margin-top:6px">
        🔒 Το secret αποθηκεύεται κρυπτογραφημένο (AES-256-GCM) και <b>δεν επιστρέφει ποτέ</b> στην οθόνη.
        Ο ρόλος του API client <b>γράφει</b> στο κέντρο (τμήματα, ουρές, AI ρεσεψιόν) μέσω της κάρτας «Δομή κέντρου» — κάθε αλλαγή καταγράφεται στο τεχνικό ημερολόγιο.
      </div>
      ${ed ? `<div style="display:flex;gap:9px;margin-top:14px;flex-wrap:wrap">
        <button class="btn btn-p" id="pxSave">${I.save || ''} Αποθήκευση</button>
        <button class="btn btn-o" id="pxTest">${I.zap} Έλεγχος σύνδεσης</button>
        <span style="flex:1"></span>
        <button class="btn btn-o btn-sm" id="pxLog">Τεχνικό ημερολόγιο</button>
      </div>` : '<div class="mut" style="margin-top:12px">Μόνο προβολή — χρειάζεται «Ρύθμιση & κόστη».</div>'}
      <div id="pxMsg" class="mut" style="font-size:12px;margin-top:10px"></div>
    </div></div>

  ${/* ΜΙΑ ΔΗΛΩΣΗ, ΟΧΙ ΔΥΟ. Όταν δηλώνεις «σε σύσκεψη» ή «λείπω» στο εργαλείο,
       αλλάζει και το προφίλ σου στο κέντρο — αλλιώς το τηλέφωνο συνέχιζε να
       χτυπάει επειδή ξέχασες το δεύτερο πρόγραμμα. */''}
  <div class="card"><div class="card-h">${I.user} Κατάσταση χειριστή → τηλέφωνο</div>
    <div class="card-b">
      <label class="px-sw">
        <input type="checkbox" id="pxPres" ${d.presence && d.presence.on ? 'checked' : ''} ${ed ? '' : 'disabled'}>
        <b>Η κατάσταση του Project Manager περνά στο 3CX</b></label>
      <div class="mut" style="font-size:12px;margin-top:7px">
        Δηλώνεις μία φορά, ισχύει και στα δύο. Αν το κέντρο δεν απαντήσει, η κατάσταση
        αλλάζει κανονικά στο εργαλείο και το σφάλμα γράφεται στο τεχνικό ημερολόγιο —
        μια βλάβη του τηλεφωνικού κέντρου δεν σε εμποδίζει να δηλώσεις ότι λείπεις.</div>
      <div style="margin-top:12px;font-weight:700;font-size:12.5px">Τι από τα <u>αυτόματα</u> περνά στο τηλέφωνο;</div>
      <div class="px-modes">
        ${[['manual', 'Τίποτα αυτόματο (προεπιλογή)', 'Μόνο ό,τι δηλώνει ο ίδιος ο χειριστής (Λείπω, Γεύμα, Απασχολημένος…). Ο σφυγμός της εφαρμογής δείχνει απλώς ποιος είναι ενεργός στο Project Manager — δεν αγγίζει το τηλέφωνο.'],
           ['meeting', 'Και οι συσκέψεις', 'Σύσκεψη που αποδέχθηκε στο ημερολόγιο → «Do Not Disturb» για όσο κρατά, μετά επιστροφή σε Available. Το «Λείπω» από αδράνεια της εφαρμογής ΔΕΝ αγγίζει το τηλέφωνο.'],
           ['all', 'Όλα, και η αδράνεια', 'Και το «Λείπω» (90΄΄ χωρίς την εφαρμογή ανοιχτή) και το «Εκτός» (30΄) → Away στο κέντρο. Προσοχή: όποιος δουλεύει σε άλλο πρόγραμμα σταματά να δέχεται κλήσεις.']]
          .map(([k, t, d2]) => `<label class="px-mode${(d.presence && d.presence.mode) === k ? ' on' : ''}">
            <input type="radio" name="pxMode" value="${k}" ${(d.presence && d.presence.mode) === k ? 'checked' : ''} ${ed ? '' : 'disabled'}>
            <span><b>${t}</b><small>${d2}</small></span></label>`).join('')}
      </div>
      ${/* Δείχνουμε το όνομα που βλέπει ο χειριστής στον client του 3CX, ΟΧΙ το
           εσωτερικό όνομα του API — αλλιώς δεν μπορεί να ελέγξει αν ταιριάζει.
           Το τεχνικό όνομα μένει στο tooltip, για όποιον το χρειαστεί. */''}
      <div class="px-map">${Object.entries((d.presence && d.presence.map) || {}).map(([k, v]) =>
        `<span class="px-mrow${v.auto ? ' auto' : ''}" title="Στο 3CX γράφεται ως «${esc(v.api)}»">
          <b>${esc(v.pm)}</b> → ${esc(v.client)}${v.auto ? ' <i>αυτόματο</i>' : ''}</span>`).join('')}</div>
      <div class="mut" style="font-size:11.5px;margin-top:9px">
        ${d.presence && d.presence.dn
          ? `Το δικό σου εσωτερικό: <b>${esc(d.presence.dn)}</b>.`
          : 'Δεν είσαι δεμένος με εσωτερικό — η δική σου κατάσταση δεν στέλνεται πουθενά.'}
        Όσοι χειριστές δεν έχουν εσωτερικό απλώς παραλείπονται.</div>
      <div id="pxPresMsg" class="mut" style="font-size:12px;margin-top:8px"></div>
    </div></div>

  ${m ? `<div class="card"><div class="card-h">${I.tree || I.users} Χάρτης τηλεφωνικού κέντρου
    <span class="mut" style="font-weight:400;font-size:11.5px;margin-left:auto">
      ${m.lastSync ? 'τελευταίος συγχρονισμός: ' + esc(m.lastSync.at) : 'δεν έχει συγχρονιστεί ποτέ'}</span></div>
    <div class="card-b">
      <div class="mut" style="font-size:12px;margin-bottom:10px">
        Ποιο extension ανήκει σε ποιον. Η αντιστοίχιση γίνεται αυτόματα με το <b>email</b> —
        τα ονόματα διαφέρουν («Βασίλης Βάκρινος» vs «Vasilis Vakrinos») και τα DN αλλάζουν.
        Ό,τι ορίσεις χειροκίνητα <b>δεν το ξαναγράφει</b> ο συγχρονισμός.
      </div>
      ${ed ? `<button class="btn btn-o btn-sm" id="pxSync" style="margin-bottom:12px">${I.repeat || I.zap} Συγχρονισμός τώρα</button>` : ''}
      <div class="pbx-map">
        ${m.items.length ? m.items.map(it => `<div class="pbx-m${it.active ? '' : ' off'}">
          <span class="pbx-mt ${esc(it.type)}">${it.type === 'extension' ? 'DN' : it.type === 'queue' ? 'ΟΥΡΑ' : 'ΟΜΑΔΑ'}</span>
          <span class="pbx-md">${esc(it.dn)}</span>
          <span class="pbx-mn">${esc(it.name || '—')}${it.email ? `<span class="mut">${esc(it.email)}</span>` : ''}</span>
          ${ed ? `<select class="inp pbx-ms" data-map="${it.id}">
            <option value="0">— κανένας —</option>
            ${m.admins.map(a => `<option value="${a.id}" ${a.id === it.admin ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}
          </select>` : `<span class="pbx-mn">${esc(it.adminName || '—')}</span>`}
          <span class="pbx-mb ${esc(it.by)}">${it.by === 'email' ? 'από email' : it.by === 'manual' ? 'χειροκίνητα' : ''}</span>
        </div>`).join('') : '<div class="mut" style="font-size:12.5px">Κανένα δεδομένο — πάτα «Συγχρονισμός τώρα».</div>'}
      </div>
    </div></div>` : ''}

  ${bp && bp.plan ? `<div class="card"><div class="card-h">${I.tree || I.list || I.gear} Δομή κέντρου
    <span class="mut" style="font-weight:400;font-size:11.5px;margin-left:auto">έλεγχος: ${esc(bp.plan.at)}</span></div>
    <div class="card-b">
      <div class="mut" style="font-size:12px;margin-bottom:10px">
        Η επιθυμητή δομή (τμήματα, ωράρια, ουρές, AI ρεσεψιόν) είναι γραμμένη στον κώδικα. Εδώ φαίνεται
        <b>τι διαφέρει</b> στο ζωντανό κέντρο. Η <b>δρομολόγηση</b> των γραμμών αλλάζει μόνο με το δικό της κουμπί.</div>
      <div class="pbx-bp">${bp.plan.steps.map(s => `<div class="pbx-bs ${esc(s.state)} ${esc(s.risk)}">
        <span class="pbx-bi">${s.state === 'ok' ? '✔' : s.state === 'change' ? '●' : '✕'}</span>
        <span class="pbx-bl"><b>${esc(s.label)}</b><span class="mut">${esc(s.detail)}</span></span>
        ${ed && s.risk === 'route' && s.state === 'change'
          ? `<button class="btn btn-o btn-sm" data-bp="${esc(s.key)}">${s.key === 'route_ai' ? 'Στείλε τις γραμμές στην AI' : 'Πίσω στο script'}</button>` : ''}
      </div>`).join('')}</div>
      ${ed ? `<div style="display:flex;gap:9px;margin-top:12px;flex-wrap:wrap;align-items:center">
        <button class="btn btn-p" id="pxApply" ${bp.plan.pending ? '' : 'disabled'}>${I.zap} Εφαρμογή ${bp.plan.pending} αλλαγών</button>
        <button class="btn btn-o btn-sm" id="pxPlan">Ξανά έλεγχος</button>
        <span class="mut" style="font-size:11.5px">Κάθε βήμα καταγράφεται στο τεχνικό ημερολόγιο.</span></div>` : ''}
    </div></div>` : ''}

  ${ac ? `<div class="card"><div class="card-h">${I.zap} AI ρεσεψιόν — τελευταίες κλήσεις
    <span class="pbx-mode ${esc(ac.mode)}">${esc(ac.modeLabel)}</span>
    ${ac.canEdit ? `<select class="inp pbx-voice" id="pxVoice" title="Φωνή — αλλάζει αμέσως, κάλεσε το 902 για να την ακούσεις">${Object.entries(ac.voices || {}).map(([k, v]) => `<option value="${esc(k)}" ${k === ac.voice ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>` : `<span class="mut" style="font-size:11.5px;margin-left:8px">φωνή: ${esc(ac.voice || '')}</span>`}
    <span class="mut" style="font-weight:400;font-size:11.5px;margin-left:auto">η εκπαίδευση ξεκινά από εδώ: διάβασε τι είπε, σημείωσε τι θα έλεγε καλύτερα</span></div>
    <div class="card-b">
      ${ac.stats ? `<div class="su-tiles pbx-cbt">
        ${suStat(I.phone, ac.stats.requests, 'αιτήματα επανάκλησης (τελευταίες 30)', '#0097e4')}
        ${suStat(I.check || '✔', ac.stats.calledBack, 'καλέστηκαν πίσω', '#1f9d57')}
        ${suStat(I.clock || '⏱', ac.stats.avgMinutes === null ? '—' : ac.stats.avgMinutes + '΄', 'μέσος χρόνος επανάκλησης', '#7b5cd6')}
        ${suStat(I.zap, ac.stats.pending, ac.stats.late ? 'εκκρεμούν · ' + ac.stats.late + ' πάνω από 2 ώρες' : 'εκκρεμούν', ac.stats.late ? '#e2515f' : '#e0a020')}
      </div>` : ''}
      ${ac.items.length ? `<div class="pbx-ai">${ac.items.map(x => `<details class="pbx-aic">
        <summary>
          <span class="pbx-ait mut">${esc(x.at)}</span>
          <span class="pbx-ain">${esc(x.otherName || x.other || '—')}${x.otherName && x.other ? `<span class="mut">${esc(x.other)}</span>` : ''}</span>
          <span class="mut">${callHm(x.seconds)}</span>
          <span class="pbx-ais">${x.agent === 'callback' ? '<span class="pbx-aitk cb" title="Ο πελάτης πάτησε 1 στο «όλοι κατειλημμένοι» — μίλησε με τον agent Επανάκληση">επανάκληση</span> ' : ''}${x.net && x.net.ticket ? `<a class="pbx-aitk" href="#/inbox/${x.net.ticketId}" title="${esc(x.net.reason)}">ticket #${esc(x.net.ticket)}</a> ${x.callback ? `<span class="pbx-aitk ok" title="${esc(x.callback.at)}${x.callback.answered ? '' : ' — δεν απάντησε'}">κλήθηκε πίσω σε ${x.callback.minutes}΄ από ${esc(x.callback.by)}${x.callback.answered ? '' : ' (χωρίς απάντηση)'}</span> ` : (x.pendingMin !== null ? `<span class="pbx-aitk ${x.pendingMin > 120 ? 'bad' : 'warn'}">εκκρεμεί επανάκληση ${x.pendingMin >= 60 ? Math.floor(x.pendingMin / 60) + 'ω ' + (x.pendingMin % 60) + '΄' : x.pendingMin + '΄'}</span> ` : '')}` : (x.net && x.net.deleted ? '<span class="pbx-aitk mut" title="Το ticket διαγράφηκε">ticket διαγράφηκε</span> ' : (x.net && x.net.decision === 'ticket' ? '<span class="pbx-aitk bad">ticket δεν άνοιξε</span> ' : (x.net && x.net.decision === 'human' ? '<span class="pbx-aitk mut">απάντησε συνάδελφος</span> ' : (x.net && x.net.decision === 'incomplete' ? `<span class="pbx-aitk bad" title="${esc(x.net.reason)}">ελλιπές — χωρίς ticket</span> ` : ''))))}${x.summary ? esc(x.summary.slice(0, 140)) : (x.transcribed ? '<span class="mut">χωρίς περίληψη</span>' : '<span class="mut">χωρίς κείμενο</span>')}</span>
        </summary>
        ${x.summary ? `<div class="pbx-aisum">${esc(x.summary)}</div>` : ''}
        <pre class="pbx-aitr">${esc(x.transcript || 'Χωρίς απομαγνητοφώνηση. Ενεργοποιείται από το βήμα «Ηχογράφηση και απομαγνητοφώνηση» στη Δομή κέντρου — ισχύει για τις επόμενες κλήσεις.')}</pre>
      </details>`).join('')}</div>` : '<div class="mut" style="font-size:12.5px">Καμία κλήση στην AI ρεσεψιόν ακόμη. Κάλεσε το 902 από το εσωτερικό σου.</div>'}
    </div></div>` : ''}

  <div class="card"><div class="card-h">${I.coin} Κόστος ανά χειριστή
    <span class="mut" style="font-weight:400;font-size:11.5px;margin-left:auto">
      όπου δεν έχει οριστεί, ισχύει το γενικό ${d.fallbackRate}€/ώρα</span></div>
    <div class="card-b">
      <div class="mut" style="font-size:12px;margin-bottom:10px">
        Κάθε αλλαγή ισχύει <b>από ημερομηνία</b>, ώστε μια αύξηση να μην ξαναγράψει
        αναδρομικά το κόστος παλιών κλήσεων.</div>
      <div class="pbx-rates">${d.people.map(rateRow).join('')}</div>
    </div></div>

  <div class="card" id="pxLogCard" hidden><div class="card-h">${I.list || I.doc} Τεχνικό ημερολόγιο</div>
    <div class="card-b" id="pxLogBody"></div></div>`;

  const msg = (t, bad) => { const m = $('#pxMsg'); if (m) { m.textContent = t; m.style.color = bad ? 'var(--bad)' : ''; } };

  if (ed) {
    /* Ο διακόπτης του συγχρονισμού κατάστασης. */
    $$('input[name="pxMode"]').forEach(r => r.onchange = async () => {
      const msg = $('#pxPresMsg'); msg.textContent = 'αποθηκεύω…';
      const x = await api('pbx_presence', {mode: r.value}).catch(e => ({err: e.message}));
      if (!x || x.err) { msg.textContent = (x && x.err) || 'Δεν αποθηκεύτηκε'; return; }
      $$('.px-mode').forEach(l => l.classList.toggle('on', l.querySelector('input').value === x.mode));
      msg.textContent = '✔ Αποθηκεύτηκε — ισχύει από την επόμενη αλλαγή κατάστασης.';
    });
    { const pp = $('#pxPres'); if (pp) { pp.onchange = async () => {
        const msg = $('#pxPresMsg');
        msg.textContent = 'αποθηκεύω…';
        const r = await api('pbx_presence', {on: pp.checked ? 1 : 0}).catch(e => ({err: e.message}));
        if (!r || r.err) { msg.textContent = (r && r.err) || 'Δεν αποθηκεύτηκε'; pp.checked = !pp.checked; return; }
        msg.textContent = r.on
          ? '✔ Ενεργό — η επόμενη αλλαγή κατάστασης θα περάσει και στο τηλέφωνο.'
          : 'Ανενεργό — η κατάσταση μένει μόνο στο Project Manager.';
      }; } }

    $('#pxSave').onclick = async () => {
      const r = await api('pbx_save', {url: $('#pxUrl').value.trim(), clientId: $('#pxCid').value.trim(),
        secret: $('#pxSec').value}).catch(e => ({err: e.message}));
      if (r.err) { msg(r.err, true); return; }
      toast('Αποθηκεύτηκε'); R.pbx();
    };
    $('#pxTest').onclick = async () => {
      const b = $('#pxTest'); b.disabled = true; b.textContent = 'Έλεγχος…';
      msg('Ρωτάω το PBX…');
      const r = await api('pbx_probe', {}).catch(e => ({err: e.message}));
      b.disabled = false; b.innerHTML = I.zap + ' Έλεγχος σύνδεσης';
      if (r.err) { msg(r.err, true); return; }
      toast(r.probe.ok === r.probe.total ? 'Όλα καλά' : r.probe.ok + '/' + r.probe.total + ' έλεγχοι πέρασαν',
        r.probe.ok !== r.probe.total);
      R.pbx();
    };
    $('#pxLog').onclick = async () => {
      const card = $('#pxLogCard');
      if (!card.hidden) { card.hidden = true; return; }
      const r = await api('pbx_log').catch(() => ({items: []}));
      $('#pxLogBody').innerHTML = r.items.length
        ? r.items.map(x => `<div class="pbx-lg ${esc(x.status)}">
            <span class="pbx-lt mut">${esc(x.at)}</span>
            <span class="pbx-lc">${esc(x.channel)}</span>
            <span>${esc(x.message)}</span></div>`).join('')
        : '<div class="mut" style="font-size:12.5px">Καμία εγγραφή ακόμη.</div>';
      card.hidden = false;
    };
    const sb = $('#pxSync');
    if (sb) { sb.onclick = async () => {
      sb.disabled = true; sb.textContent = 'Συγχρονισμός…';
      const r = await api('pbx_sync', {}).catch(e => ({err: e.message}));
      sb.disabled = false;
      if (r.err) { toast(r.err, true); R.pbx(); return; }
      const s2 = r.sync;
      toast(s2.errors && s2.errors.length
        ? 'Με σφάλματα: ' + s2.errors[0]
        : `Νέα ${s2.new} · ενημερώθηκαν ${s2.updated} · αντιστοιχισμένα ${s2.matched}`,
        !!(s2.errors && s2.errors.length));
      R.pbx();
    }; }
    $$('[data-map]').forEach(sel => sel.onchange = async () => {
      const r = await api('pbx_map_save', {id: +sel.dataset.map, admin: +sel.value})
        .catch(e => ({err: e.message}));
      if (r.err) { toast(r.err, true); return; }
      toast('Αποθηκεύτηκε — ο συγχρονισμός δεν θα το αλλάξει');
      R.pbx();
    });
    const vs = $('#pxVoice');
    if (vs) { vs.onchange = async () => {
      vs.disabled = true;
      const r = await api('pbx_ai_voice', {voice: vs.value}).catch(e => ({err: e.message}));
      vs.disabled = false;
      if (r.err) { toast(r.err, true); return; }
      toast('Φωνή: ' + vs.options[vs.selectedIndex].text + ' — κάλεσε το 902 για να την ακούσεις');
    }; }
    const ap = $('#pxApply');
    if (ap) { ap.onclick = async () => {
      if (!(await window.CNP.cnpConfirm('Να εφαρμοστούν στο 3CX όλες οι αλλαγές χαμηλού ρίσκου (τμήματα, ωράρια, ουρές, εσωτερικό 900, AI ρεσεψιόν, καθάρισμα παλιών τμημάτων);\n\nΗ δρομολόγηση των γραμμών ΔΕΝ αλλάζει από εδώ.', {ok: 'Εφαρμογή', cancel: 'Άκυρο'}))) { return; }
      ap.disabled = true; ap.textContent = 'Εφαρμογή…';
      const r = await api('pbx_apply', {keys: []}).catch(e => ({err: e.message}));
      if (r.err) { toast(r.err, true); R.pbx(); return; }
      toast(r.result.errors.length ? 'Με σφάλματα: ' + r.result.errors[0] : 'Έγιναν ' + r.result.done.length + ' βήματα', !!r.result.errors.length);
      R.pbx();
    }; }
    const pl = $('#pxPlan'); if (pl) { pl.onclick = () => R.pbx(); }
    $$('[data-bp]').forEach(b => b.onclick = async () => {
      const toAi = b.dataset.bp === 'route_ai';
      if (!(await window.CNP.cnpConfirm(toAi
        ? 'Όλες οι εισερχόμενες κλήσεις (Sip1 και Cyprus) θα απαντώνται από την AI ρεσεψιόν (902).\n\nΤο script 806 μένει ως εφεδρεία — «Πίσω στο script» το επαναφέρει.'
        : 'Οι εισερχόμενες κλήσεις επιστρέφουν στο παλιό script 806.',
        {ok: toAi ? 'Στείλε στην AI' : 'Πίσω στο script', cancel: 'Άκυρο', danger: !toAi}))) { return; }
      b.disabled = true;
      const r = await api('pbx_apply', {keys: [b.dataset.bp]}).catch(e => ({err: e.message}));
      if (r.err) { toast(r.err, true); R.pbx(); return; }
      toast(r.result.errors.length ? 'Σφάλμα: ' + r.result.errors[0] : 'Η δρομολόγηση άλλαξε', !!r.result.errors.length);
      R.pbx();
    });
    $$('[data-rate]').forEach(b => b.onclick = async () => {
      const v = await window.CNP.cnpDialog({
        title: 'Κόστος ώρας — ' + b.dataset.name,
        body: 'Ισχύει από σήμερα και μετά. Οι παλιές κλήσεις κρατούν το κόστος που ίσχυε τότε.',
        input: b.dataset.cur || '', placeholder: 'π.χ. 18.50', ok: 'Αποθήκευση'});
      if (v === null) { return; }
      const r = await api('pbx_rate_save', {admin: +b.dataset.rate, rate: v, from: window.CNP.today()})
        .catch(e => ({err: e.message}));
      if (r.err) { toast(r.err, true); return; }
      toast('Καταχωρήθηκε'); R.pbx();
    });
  }
};


/* ═══════════ ΤΗΛΕΦΩΝΙΚΗ ΔΡΑΣΤΗΡΙΟΤΗΤΑ ═══════════
   Η ερώτηση που απαντά: ποιος μίλησε με ποιον, πόση ώρα, ποιος πελάτης μας
   απασχολεί — και τι έγινε σε κάθε κλήση. Χωρίς αυτό, ο χρόνος στο τηλέφωνο
   είναι αόρατος στη μέρα της ομάδας. */
/* (08/12/2026) ΙΔΙΑ λίστα με τον μαζικό χαρακτηρισμό και τον server (cnp_call_kinds) — πριν
   υπήρχαν δύο λεξιλόγια και η ίδια δουλειά μετριόταν σε δύο κουβάδες. */
const CALL_CAT = {support: 'Τεχνικό πρόβλημα', spec: 'Προδιαγραφές έργου', howto: 'Καθοδήγηση χρήσης',
  sales: 'Πώληση / προσφορά', internal: 'Εσωτερική συνεννόηση', admin: 'Λογιστικά / διαδικαστικά', other: 'Άλλο'};
const CALL_CAT_COL = {support: '#e2515f', spec: '#7b5cd6', howto: '#0090dd', sales: '#16a26a',
  internal: '#8595ac', admin: '#e2a33c', other: '#6b7a90'};
/* Παλιά κλειδιά της καρτέλας κλήσης → η αντίστοιχη ενιαία κατηγορία (μόνο για εμφάνιση). */
const CALL_CAT_OLD = {technical: 'support', training: 'howto', consulting: 'spec', billing: 'admin', complaint: 'other'};
const callCat = k => (k && (CALL_CAT[k] ? k : CALL_CAT_OLD[k])) || '';
const CALL_BILL = {billable: ['Χρεώσιμο', '#16a26a'], free: ['Χωρίς χρέωση', '#8595ac'],
  contract: ['Στο συμβόλαιο', '#0090dd'], internal: ['Εσωτερικό', '#7b5cd6'],
  warranty: ['Εγγύηση', '#e0a020']};

const callHm = s2 => {
  s2 = Math.max(0, +s2 || 0);
  const h = Math.floor(s2 / 3600), m = Math.floor(s2 % 3600 / 60);
  return h ? h + 'ω ' + m + '΄' : (m ? m + '΄ ' + (s2 % 60) + '΄΄' : s2 + '΄΄');
};

/* Η διάρκεια μιας κλήσης λέγεται ΤΡΕΙΣ διαφορετικές ιστορίες και δεν πρέπει να
   μπερδεύονται: μίλησε άνθρωπος, τη σήκωσε η AI ρεσεψιόν εκτός ωραρίου, ή δεν τη
   σήκωσε κανείς. Πριν, όσες σήκωνε η AI εμφανίζονταν «αναπάντητες» — ενώ είχαν
   απαντηθεί και είχαν γίνει ticket. */
const callDur = x => x.handled === 'ai'
  ? `<span class="cl-ai" title="Απάντησε η AI ρεσεψιόν εκτός ωραρίου — ${callHm(x.aiTalk || 0)}">AI</span>`
  : (x.answered ? callHm(x.talk) : '<span class="cl-miss">αναπάντητη</span>');

/* Τα πρόσθετα φίλτρα της τηλεφωνικής δραστηριότητας. */
const CL_F = {
  q:    {label: 'Αναζήτηση', text: 1, ph: 'πελάτης, αριθμός ή περίληψη…'},
  dir:  {label: 'Κατεύθυνση', opts: () => [['', '— κάθε —'], ['in', '↙ εισερχόμενες'], ['out', '↗ εξερχόμενες']]},
  ans:  {label: 'Απάντηση', opts: () => [['', '— όλες —'], ['yes', 'απαντημένες'],
          ['ai', 'AI ρεσεψιόν'], ['no', 'αναπάντητες']]},
  bill: {label: 'Χρέωση', opts: () => [['', '— κάθε —'], ['none', 'δεν καταγράφηκαν']]
          .concat(Object.entries(CALL_BILL).map(([k, v]) => [k, v[0]]))},
  cat:  {label: 'Κατηγορία', opts: d => [['', '— κάθε —']]
          .concat((d.catsSeen || []).map(k => [k.key, (CALL_CAT[k.key] || k.key) + ' (' + k.n + ')']))},
  min:  {label: 'Πάνω από', num: 1},
};

R.calls = async function () {
  if (!cnpCan('comms.calls')) {
    setTop('Τηλεφωνική δραστηριότητα');
    $('#content').innerHTML = cnpDenied({message: 'Χρειάζεται «Τηλεφωνικό κέντρο → Τηλεφωνική δραστηριότητα»'});
    return;
  }
  /* Οι εσωτερικές κλήσεις (συνάδελφος → συνάδελφο) ΔΕΝ μετριούνται: το PBX δεν
     τις δίνει από καμία αναφορά που δουλεύει. Καλύτερα να το λέμε παρά να
     νομίζει κανείς ότι βλέπει όλο τον χρόνο στο τηλέφωνο. */
  setTop('Τηλεφωνική δραστηριότητα', 'Ποιος μίλησε με ποιον, πόση ώρα, ποιος πελάτης απασχολεί — εκτός εσωτερικών κλήσεων');
  const c = $('#content');
  const st = R.calls._s = R.calls._s || {d: window.CNP.today(), days: 1, who: 0,
    dir: '', ans: '', bill: '', cat: '', min: 0, q: '', shown: []};
  /* Ένα φίλτρο με τιμή ΠΡΕΠΕΙ να φαίνεται — αλλιώς τα νούμερα είναι φιλτραρισμένα
     και δεν το ξέρει κανείς. (Π.χ. έρχεσαι εδώ από σύνδεσμο με έτοιμο φίλτρο.) */
  Object.keys(CL_F).forEach(k => { if (st[k] && !st.shown.includes(k)) { st.shown.push(k); } });
  cnpSkel(c, '<div class="skel" style="height:90px;margin-bottom:14px"></div><div class="skel" style="height:420px"></div>');
  const qs = `d=${st.d}&days=${st.days}&who=${st.who}&dir=${st.dir}&ans=${st.ans}`
    + `&bill=${st.bill}&cat=${encodeURIComponent(st.cat)}&min=${st.min}&q=${encodeURIComponent(st.q)}`;
  const d = await api('calls_report&' + qs).catch(() => null);
  if (!d) { c.innerHTML = '<div class="card"><div class="card-b mut">Δεν φορτώθηκε.</div></div>'; return; }
  const t = d.totals;

  const tile = (n, l, col) => `<div class="su-stat"><div><div class="n" style="color:${col || ''}">${n}</div>
    <div class="l">${l}</div></div></div>`;

  const dirIco = x => x === 'in' ? '<span class="cl-d in" title="Εισερχόμενη">↙</span>'
    : x === 'out' ? '<span class="cl-d out" title="Εξερχόμενη">↗</span>'
    : '<span class="cl-d int" title="Εσωτερική">↔</span>';

  const row = x => `<div class="cl-row${x.logged ? ' done' : ''}" data-call="${x.id}">
    ${dirIco(x.dir)}
    <span class="cl-t">${esc((x.at || '').slice(11, 16))}</span>
    <span class="cl-who">${x.adminName ? esc(x.adminName) : '<span class="mut">—</span>'}</span>
    ${/* ΤΟ ΣΗΜΑ ΕΞΩ ΑΠΟ ΤΟ ΚΕΙΜΕΝΟ. Όταν ζούσε μέσα στο κελί που κόβεται, σε
         στενή οθόνη κοβόταν πρώτο αυτό — δηλαδή χανόταν ακριβώς η πληροφορία
         «αυτός δεν είναι πελάτης ακόμη». Τώρα κόβεται το όνομα, το σήμα μένει. */''}
    <span class="cl-other">${x.clientName ? `<b class="cl-ot">${esc(x.clientName)}</b>`
      : x.skipLabel ? `<span class="cl-ot mut">${esc(x.skipLabel)}</span>`
      : x.anon ? '<span class="cl-ot mut" title="Ο καλών απέκρυψε τον αριθμό του">απόκρυψη αριθμού</span>'
      : x.book ? `<span class="cl-ot">${esc(x.book)}</span><span class="cl-3cx" title="Από τον τηλεφωνικό κατάλογο — δεν είναι συνδεδεμένος με πελάτη WHMCS">κατάλογος</span>`
      : `<span class="cl-ot">${esc(x.other || '—')}</span>`}</span>
    <span class="cl-dur">${callDur(x)}</span>
    <span class="cl-sum">${x.summary ? esc(x.summary) : '<span class="mut">—</span>'}</span>
    <span class="cl-bill">${x.bill
      ? `<span class="cl-b" style="--bc:${CALL_BILL[x.bill][1]}">${CALL_BILL[x.bill][0]}</span>`
      : (d.canLog ? '<span class="cl-todo">κατέγραψε</span>' : '')}</span>
  </div>`;

  c.innerHTML = `
  ${/* ΜΙΑ ΣΕΙΡΑ. Πριν ήταν δύο — και η δεύτερη κρυμμένη πίσω από κουμπί
       «Φίλτρα», οπότε δεν έβλεπες τι φιλτράρει χωρίς να την ανοίξεις. Τώρα ό,τι
       ισχύει φαίνεται, και ό,τι δεν χρησιμοποιείς δεν πιάνει χώρο. */''}
  <div class="fbar">
    ${fChip('Ημέρα', `<input type="date" class="fchip-s" data-fk="d" value="${st.d}">`, false, '')}
    ${fChip('Διάστημα', fSel('days', [[1, 'η ημέρα'], [7, '7 ημέρες'], [30, '30 ημέρες']], st.days), st.days !== 1, '')}
    ${fChip('Ομάδα', fSel('who', [[0, '— όλοι —']].concat(d.people.map(p => [p.id, p.name])), st.who), !!st.who, '')}
    ${st.shown.map(k => { const F = CL_F[k]; return fChip(F.label,
        F.num ? `<input type="number" class="fchip-s" data-fk="${k}" min="0" max="600" value="${st[k] || ''}" style="width:52px"><span class="fchip-u">λεπτά</span>`
        : F.text ? `<input class="fchip-s" id="clQ" data-fk="${k}" value="${esc(st[k] || '')}" placeholder="${esc(F.ph || '')}" style="width:190px">`
        : fSel(k, F.opts(d), st[k]), !!st[k], k); }).join('')}
    ${fAdd(CL_F, st.shown)}
    <span class="fbar-sp"></span>
    <button class="fchip" id="clSync" title="Τράβα ό,τι νέο από το τηλεφωνικό κέντρο">↻ Ανανέωση</button>
    <span class="fbar-note">${t.logged}/${t.calls} καταγεγραμμένες</span>
  </div>

  <div class="g4 grid" style="margin-bottom:14px">
    ${tile(t.calls, 'κλήσεις')}
    ${tile(callHm(t.talk), 'χρόνος στο τηλέφωνο', 'var(--brand)')}
    ${tile(t.missed, 'αναπάντητες', t.missed ? 'var(--bad)' : '')}
    ${tile(callHm(t.billable), 'χρεώσιμος χρόνος', 'var(--ok)')}
    ${t.ai ? tile(t.ai, 'απάντησε η AI ρεσεψιόν', 'var(--brand)') : ''}
  </div>

  <div class="cl-cols">
    <div class="card"><div class="card-h">${I.users} Ανά χειριστή</div>
      <div class="card-b">${d.perAdmin.length ? d.perAdmin.map(a => `
        <div class="cl-agg pick" data-adm="${a.id}" title="Δες με ποιους μίλησε"><span class="cl-an"><span class="cl-ant">${esc(a.name)}</span></span>
          <span class="cl-ab"><i style="width:${Math.round(a.talk / Math.max(1, d.perAdmin[0].talk) * 100)}%"></i></span>
          <span class="cl-av">${a.calls} κλήσεις · <b>${callHm(a.talk)}</b>${a.missed ? ` · <span style="color:var(--bad)">${a.missed} χαμένες</span>` : ''}</span>
        </div>`).join('') : '<div class="mut" style="font-size:12.5px">—</div>'}</div></div>

    <div class="card"><div class="card-h">${I.building} Ποιος μας απασχολεί
      <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">κατά χρόνο</span></div>
      <div class="card-b">${d.perClient.length ? d.perClient.map(x => `
        <div class="cl-agg pick" ${x.client ? `data-cli="${x.client}"` : `data-num="${esc(x.num || x.name)}"`}
          title="Δες ποιος τον εξυπηρέτησε">
          <span class="cl-an"><span class="cl-ant">${esc(x.name)}</span>${x.book ? '<span class="cl-3cx" title="Από τον τηλεφωνικό κατάλογο">κατάλογος</span>' : ''}</span>
          <span class="cl-ab"><i style="width:${Math.round(x.talk / Math.max(1, d.perClient[0].talk) * 100)}%;background:#7b5cd6"></i></span>
          <span class="cl-av">${x.calls} · <b>${callHm(x.talk)}</b></span>
        </div>`).join('') : '<div class="mut" style="font-size:12.5px">—</div>'}</div></div>
  </div>

  ${(() => {
    /* ── ΠΟΤΕ ΜΑΣ ΠΙΕΖΟΥΝ ──
       Δεν δείχνουμε μέσο όρο: δείχνουμε ΠΟΤΕ χτυπάει το τηλέφωνο και πότε μας
       ξεφεύγει. Η ένταση του χρώματος είναι ο όγκος· η κόκκινη κουκκίδα κάτω
       λέει ότι εκείνη την ώρα χάνουμε κλήσεις. Οι νεκρές ώρες κόβονται, γιατί
       ένα 24ωρο με άδειες τις μισές στήλες κρύβει αυτό που μετράει. */
    const hrs = d.byHour || [];
    if (!hrs.length || !t.calls) { return ''; }
    /* ΟΧΙ «κάθε ώρα με έστω μία κλήση»: τέσσερις νυχτερινές κλήσεις άπλωναν το
       γράφημα σε 24 στήλες και στρίμωχναν το ωράριο σε ανάγνωστο πλάτος.
       Κρατάμε τις ώρες με ουσιαστικό όγκο και λέμε ρητά πόσες έμειναν απ' έξω. */
    const floor = Math.max(2, Math.round(t.calls * 0.005));
    let lo = 23, hi = 0;
    hrs.forEach((h, i) => { if (h.calls >= floor) { lo = Math.min(lo, i); hi = Math.max(hi, i); } });
    if (lo > hi) { return ''; }
    lo = Math.max(0, lo - 1); hi = Math.min(23, hi + 1);
    const outside = hrs.reduce((n, h, i) => n + ((i < lo || i > hi) ? h.calls : 0), 0);
    const span = [];
    for (let i = lo; i <= hi; i++) { span.push(i); }
    const max = Math.max(...hrs.map(h => h.calls), 1);
    const dayN = ['Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ', 'Κυρ'];
    const heat = d.heat || [];
    const hmax = Math.max(1, ...heat.map(r => Math.max(...r)));
    const busiest = hrs.map((h, i) => ({i, ...h})).sort((a, b) => b.calls - a.calls)[0];
    /* Η χειρότερη ώρα ΔΕΝ είναι αυτή με το μεγαλύτερο ποσοστό απωλειών: μια ώρα
       με 2 κλήσεις και 2 χαμένες βγάζει 100% και δεν σημαίνει τίποτα. Κοιτάμε
       μόνο ώρες με πραγματικό όγκο — τουλάχιστον το 10% της αιχμής. */
    const worst = hrs.map((h, i) => ({i, ...h}))
      .filter(h => h.calls >= Math.max(5, max * 0.1))
      .sort((a, b) => (b.missed / b.calls) - (a.missed / a.calls))[0];
    const perDay = d.activeDays ? Math.round(t.calls / d.activeDays) : 0;
    return `
  <div class="card"><div class="card-h">${I.clock} Πότε μας πιέζουν
    <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">${
      d.activeDays ? `${d.activeDays} ημέρες με κίνηση · κατά μέσο όρο ${perDay} κλήσεις/ημέρα` : ''}</span></div>
    <div class="card-b">
      <div class="pk-bars">
        ${span.map(i => {
          const h = hrs[i] || {calls: 0, missed: 0};
          const pct = Math.round(h.calls / max * 100);
          const mp = h.calls ? Math.round(h.missed / h.calls * 100) : 0;
          return `<div class="pk-c" title="${i}:00 — ${h.calls} κλήσεις${h.missed ? `, ${h.missed} χαμένες (${mp}%)` : ''}">
            <span class="pk-n">${h.calls || ''}</span>
            <span class="pk-b"><i style="height:${pct}%"></i>${
              h.missed ? `<u style="height:${Math.round(h.missed / max * 100)}%"></u>` : ''}</span>
            <span class="pk-h">${i}</span></div>`;
        }).join('')}
      </div>
      <div class="pk-note">
        ${busiest && busiest.calls ? `Αιχμή στις <b>${busiest.i}:00–${busiest.i + 1}:00</b> με ${busiest.calls} κλήσεις.` : ''}
        ${worst && worst.missed ? ` Χειρότερη ώρα οι <b>${worst.i}:00</b> — ${worst.missed} από ${worst.calls} αναπάντητες (${Math.round(worst.missed / worst.calls * 100)}%).` : ''}
        ${outside ? ` <span class="mut">${outside} ${outside === 1 ? 'κλήση' : 'κλήσεις'} εκτός αυτών των ωρών.</span>` : ''}
      </div>
      <div class="pk-grid">
        <div class="pk-gh"><span></span>${span.map(i => `<span>${i}</span>`).join('')}</div>
        ${heat.map((rowD, wd) => `<div class="pk-gr"><span class="pk-gd">${dayN[wd]}</span>${
          span.map(i => {
            const v = rowD[i] || 0;
            return `<span class="pk-gc" style="--o:${v ? (0.14 + 0.86 * v / hmax).toFixed(2) : 0}"
              title="${dayN[wd]} ${i}:00 — ${v} κλήσεις"></span>`;
          }).join('')}</div>`).join('')}
      </div>
    </div></div>`;
  })()}

  <div class="card"><div class="card-h">${I.phone} Οι κλήσεις
    <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">${
      /* Τα πλακίδια μετρούν ΟΛΟ το διάστημα· η λίστα δείχνει τις πιο πρόσφατες.
         Χωρίς αυτή τη φράση θα νόμιζε κανείς ότι λείπουν κλήσεις. */
      d.shown < t.calls
        ? `οι ${d.shown} πιο πρόσφατες από ${t.calls} · κλικ σε γραμμή για καταγραφή`
        : 'κλικ σε γραμμή για καταγραφή'}</span></div>
    <div class="card-b" style="padding:4px 6px 8px">
      ${d.items.length ? `<div class="cl-list">${d.items.map(row).join('')}</div>`
        : `<div class="cl-empty">Καμία κλήση σε αυτό το διάστημα.</div>`}
    </div></div>`;

  const F = $('.cl-filters');
  fWire(st, CL_F, () => R.calls());
  /* Η αναζήτηση θέλει τη δική της μεταχείριση: φιλτράρει καθώς γράφεις, χωρίς
     να χάνει τον κέρσορα όταν ξαναγράφεται η οθόνη. */
  if ($('#clQ')) { cnpSearch('clQ', v => { st.q = v; return R.calls(); }, 350); }
  /* Το pulse το κάνει μόνο του κάθε 10΄. Το κουμπί είναι για όποιον μόλις έκλεισε
     το τηλέφωνο και θέλει να δει την κλήση του τώρα, χωρίς να περιμένει. */
  $('#clSync').onclick = async e => {
    const b = e.currentTarget; const was = b.textContent;
    b.disabled = true; b.textContent = '↻ φέρνω…';
    try {
      const r = await api('calls_sync', {days: 2});
      toast(r.sync.new ? `${r.sync.new} νέες κλήσεις` : 'Δεν υπάρχει κάτι νέο');
      if (r.sync.new || r.sync.updated) { R.calls(); return; }
    } catch (err) { toast(err.message || 'Δεν έγινε η ανανέωση', 'err'); }
    b.disabled = false; b.textContent = was;
  };
  /* Ημέρα, διάστημα και χειριστής είναι μόνιμα — δεν βγαίνουν ποτέ από τη γραμμή. */
  $$('[data-fk="d"], [data-fk="days"], [data-fk="who"]').forEach(el => el.onchange = e => {
    const k = el.dataset.fk;
    st[k] = (k === 'd') ? e.target.value : +e.target.value;
    R.calls();
  });
  $$('[data-cli]').forEach(b => b.onclick = () => window.CNP.go('client360', b.dataset.cli));
  if (d.canLog) {
    $$('[data-call]').forEach(r => r.onclick = () => callNote(d.items.find(x => x.id === +r.dataset.call), d));
  /* Το πλακίδιο λέει ΠΟΣΟ· το κλικ απαντά ΜΕ ΠΟΙΟΝ. */
  $$('[data-adm]').forEach(r => r.onclick = () => callDrill({admin: +r.dataset.adm}, st));
  $$('[data-cli]').forEach(r => r.onclick = () => callDrill({client: +r.dataset.cli}, st));
  $$('[data-num]').forEach(r => r.onclick = () => callDrill({num: r.dataset.num}, st));
  }
};

/** Η καταγραφή του agent: τι έγινε, και αν χρεώνεται — με λόγο. */
/* ═════════ Ανάλυση: με ποιον μίλησε ο χειριστής / ποιος σήκωσε τον πελάτη ═════════
   Και οι δύο κατευθύνσεις είναι η ΙΔΙΑ ερώτηση από την άλλη μεριά, γι' αυτό
   είναι ένας πίνακας και όχι δύο. Κρατάει το διάστημα της αναφοράς — αλλιώς τα
   νούμερα δεν θα έδεναν με αυτά που μόλις κοίταζε ο χρήστης. */
async function callDrill(what, st) {
  const qs = ['d=' + st.d, 'days=' + st.days,
    what.admin ? 'admin=' + what.admin : '',
    what.client ? 'client=' + what.client : '',
    what.num ? 'num=' + encodeURIComponent(what.num) : ''].filter(Boolean).join('&');

  const ovl = document.createElement('div');
  ovl.className = 'ovl show'; ovl.style.zIndex = 320;
  ovl.innerHTML = `<div class="pal-box cd-box" onclick="event.stopPropagation()">
    <div class="cd-b"><div class="skel" style="height:260px"></div></div></div>`;
  document.body.appendChild(ovl);
  const kill = () => ovl.remove();
  ovl.onclick = kill;

  const d = await api('call_drill&' + qs).catch(e => ({error: e && e.message}));
  if (!d || d.error) {
    $('.cd-b', ovl).innerHTML = `<div class="mut" style="padding:20px">${esc((d && d.error) || 'Δεν φορτώθηκε.')}</div>`;
    return;
  }
  const t = d.totals;
  const maxT = Math.max(1, ...d.rows.map(r => r.talk));
  const maxCall = Math.max(0, ...d.items.filter(x => x.answered).map(x => x.talk));
  const period = st.days === 1 ? 'εκείνη την ημέρα' : `σε ${st.days} ημέρες`;

  ovl.querySelector('.cd-box').innerHTML = `
    <div class="cd-h">
      <div>
        <b>${esc(d.title)}</b>
        <div class="mut" style="font-size:12px;margin-top:2px">
          ${t.calls} κλήσεις ${period} · <b>${callHm(t.talk)}</b> στο τηλέφωνο
          ${t.missed ? ` · <span style="color:var(--bad)">${t.missed} αναπάντητες</span>` : ''}
          · ${t.in} εισερχ. / ${t.out} εξερχ.</div>
      </div>
      ${d.mode === 'client' && cnpCan('comms.calls') && (what.client || what.num)
        ? `<a class="btn-s" id="cdFull" href="#/clientcalls/${what.client ? 'c' + what.client : ''}"
             title="Ολόκληρη η κίνησή του σε ελεύθερο διάστημα">Πλήρης κίνηση</a>` : ''}
      <button class="cd-x" title="Κλείσιμο">✕</button>
    </div>
    <div class="cd-b">
      ${cdWhere(d)}
      <div class="cd-sub">${d.mode === 'admin' ? 'Με ποιους μίλησε' : 'Ποιος τον εξυπηρέτησε'}</div>
      ${d.rows.length ? d.rows.map(r => `
        <div class="cl-agg${d.mode === 'admin' && r.id ? ' pick' : ''}" ${d.mode === 'admin' && r.id ? `data-go="${r.id}"` : ''}>
          <span class="cl-an"><span class="cl-ant">${esc(r.name)}</span>${r.book ? '<span class="cl-3cx" title="Από τον τηλεφωνικό κατάλογο">κατάλογος</span>' : ''}</span>
          <span class="cl-ab"><i style="width:${Math.round(r.talk / maxT * 100)}%;background:${d.mode === 'admin' ? '#7b5cd6' : 'var(--brand)'}"></i></span>
          <span class="cl-av">${r.calls} · <b>${callHm(r.talk)}</b>${
            r.missed ? ` · <span style="color:var(--bad)">${r.missed} χαμ.</span>` : ''}</span>
        </div>`).join('') : '<div class="mut" style="font-size:12.5px">—</div>'}

      <div class="cd-sub cd-subrow" style="margin-top:14px"><span>Οι κλήσεις${
        d.shown < t.calls ? ` <span class="mut" style="font-weight:400">— οι ${d.shown} πιο πρόσφατες από ${t.calls}</span>` : ''}</span>
        <span class="cd-sort"><button type="button" class="on" data-cdsort="time">Χρονολογικά</button><button type="button" data-cdsort="long">Μεγαλύτερες πρώτα</button></span></div>
      <div class="cl-list" id="cdCalls">${d.items.map(x => `
        <div class="cl-row${x.logged ? ' done' : ''}" data-dcall="${x.id}" data-talk="${x.answered ? x.talk : 0}">
          <span class="cl-d ${x.dir}">${x.dir === 'out' ? '↗' : '↙'}</span>
          <span class="cl-t">${esc((x.at || '').slice(5, 16).replace('-', '/'))}</span>
          <span class="cl-who">${d.mode === 'admin'
            ? (x.clientName ? esc(x.clientName)
               : x.anon ? '<span class="mut">απόκρυψη</span>'
               : x.book ? `${esc(x.book)} <span class="cl-3cx" title="Από τον τηλεφωνικό κατάλογο">κατάλογος</span>`
               : esc(x.other || '—'))
            : (x.adminName ? esc(x.adminName) : '<span class="mut">—</span>')}</span>
          <span class="cd-dbar" title="${callHm(x.talk)}"><i style="width:${x.answered && maxCall ? Math.max(2, Math.round(x.talk * 100 / maxCall)) : 0}%"></i></span>
          <span class="cl-dur">${callDur(x)}</span>
          <span>${callCat(x.category) ? `<span class="cd-cat" style="--cc:${CALL_CAT_COL[callCat(x.category)]}">${esc(CALL_CAT[callCat(x.category)])}</span>` : ''}</span>
          <span class="cl-sum">${x.summary ? esc(x.summary) : (d.canLog ? '<span class="cl-todo">κατέγραψε</span>' : '')}</span>
        </div>`).join('')}</div>
    </div>`;
  /* Ταξινόμηση της λίστας χωρίς νέο ερώτημα: «Μεγαλύτερες πρώτα» δείχνει πού πήγε ο χρόνος. */
  $$('[data-cdsort]', ovl).forEach(b => b.onclick = e => {
    e.stopPropagation();
    $$('[data-cdsort]', ovl).forEach(x => x.classList.toggle('on', x === b));
    const box = $('#cdCalls', ovl);
    const rows = [...box.children];
    rows.sort((a, z) => b.dataset.cdsort === 'long' ? (+z.dataset.talk - +a.dataset.talk)
      : (d.items.findIndex(i => i.id === +a.dataset.dcall) - d.items.findIndex(i => i.id === +z.dataset.dcall)));
    rows.forEach(r => box.appendChild(r));
  });
  $('.cd-x', ovl).onclick = kill;
  const full = $('#cdFull', ovl);
  if (full) { full.onclick = () => kill(); }   /* ο σύνδεσμος αλλάζει οθόνη — κλείσε το παράθυρο */
  $$('[data-dcall]', ovl).forEach(r => r.onclick = () =>
    callNote(d.items.find(x => x.id === +r.dataset.dcall), d));
  /* Από «με ποιους μίλησε» → μπαίνεις στον πελάτη και βλέπεις ποιοι άλλοι
     τον σηκώνουν. Η ίδια ερώτηση, από την άλλη μεριά. */
  $$('[data-go]', ovl).forEach(r => r.onclick = () => { kill(); callDrill({client: +r.dataset.go}, st); });
}

/**
 * «Πού πήγε ο χρόνος» (08/12/2026): μία μπάρα ανά διάσταση, με λεζάντα.
 *  - με ποιον (χειριστής) / από ποιον (πελάτης): οι 5 μεγαλύτεροι + «άλλοι»,
 *  - τι ήταν: κατηγορίες + «χωρίς χαρακτηρισμό» (από τις κλήσεις της λίστας).
 */
function cdWhere(d) {
  const tot = Math.max(1, d.totals.talk || 0);
  if (!d.totals.talk) { return ''; }
  const PAL = ['#0090dd', '#7b5cd6', '#16a26a', '#e2a33c', '#e2515f'];
  const pct = v => Math.round(v * 100 / tot);
  const bar = segs => `<div class="cd-stack">${segs.filter(s => s.v > 0).map(s =>
      `<i style="width:${Math.max(0.6, s.v * 100 / tot)}%;background:${s.c}" title="${esc(s.l)} — ${callHm(s.v)} (${pct(s.v)}%)"></i>`).join('')}</div>
    <div class="cd-legend">${segs.filter(s => s.v > 0).map(s => `<span><i style="background:${s.c}"></i>${esc(s.l)} <b>${callHm(s.v)}</b> <span class="mut">${pct(s.v)}%</span></span>`).join('')}</div>`;
  const top = d.rows.filter(r => r.talk > 0).slice(0, 5);
  const rest = d.rows.slice(5).reduce((a, r) => a + r.talk, 0);
  const who = top.map((r, i) => ({l: r.name, v: r.talk, c: PAL[i]})).concat(rest ? [{l: 'άλλοι', v: rest, c: '#b6c0cf'}] : []);
  const byCat = {};
  let none = 0;
  d.items.forEach(x => { if (!x.answered) { return; } const k = callCat(x.category); if (k) { byCat[k] = (byCat[k] || 0) + x.talk; } else { none += x.talk; } });
  const cats = Object.keys(byCat).sort((a, z) => byCat[z] - byCat[a]).map(k => ({l: CALL_CAT[k], v: byCat[k], c: CALL_CAT_COL[k]}))
    .concat(none ? [{l: 'χωρίς χαρακτηρισμό', v: none, c: '#d5dbe4'}] : []);
  return `<div class="cd-where">
    <div class="cd-sub">Πού πήγε ο χρόνος — ${d.mode === 'admin' ? 'με ποιους' : 'ποιος'}</div>${bar(who)}
    <div class="cd-sub" style="margin-top:10px">Τι ήταν${none && none === d.totals.talk ? ' <span class="mut" style="font-weight:400;text-transform:none">— καμία κλήση δεν έχει χαρακτηρισμό· πάτα σε μία για να τον βάλεις</span>' : ''}</div>${bar(cats)}
  </div>`;
}

function callNote(x, d0) {
  if (!x) { return; }
  d0 = d0 || {canLog: true};
  const ovl = document.createElement('div');
  ovl.className = 'ovl show'; ovl.style.zIndex = 330;
  ovl.innerHTML = `<div class="pal-box" style="margin:9vh auto 0;max-width:520px" onclick="event.stopPropagation()">
    <div style="padding:17px 20px 6px">
      <b style="font-size:15px;color:var(--ink)">Τι έγινε σε αυτή την κλήση;</b>
      <div class="mut" style="font-size:12px;margin-top:3px">
        ${esc((x.at || '').slice(0, 16))} · ${x.dir === 'in' ? 'εισερχόμενη από' : x.dir === 'out' ? 'εξερχόμενη προς' : 'εσωτερική'}
        <b>${esc(x.clientName || x.skipLabel || x.book || (x.anon ? 'απόκρυψη αριθμού' : x.other) || '—')}</b>${
          x.book && !x.clientName ? ' <span class="cl-3cx" title="Από τον τηλεφωνικό κατάλογο">κατάλογος</span>' : ''}${x.handled === 'ai' ? ' · AI' : x.answered ? ' · ' + callHm(x.talk) : ' · αναπάντητη'}</div>
    </div>
    <div style="padding:8px 20px 4px">
      ${/* Η ΤΑΥΤΙΣΗ ΠΡΩΤΑ: αν δεν ξέρουμε ποιος είναι, τίποτα άλλο δεν έχει
            αξία — ούτε χρέωση, ούτε «ποιος μας απασχολεί». Το WHMCS έχει
            τηλέφωνο μόνο για 210 πελάτες, οπότε το ερώτημα βγαίνει συχνά. */
        (!x.client && x.other && !x.anon && d0.canLog) ? `
      <div class="cn-link" id="cnLinkBox">
        <div style="font-size:12.5px;font-weight:600;color:var(--ink)">Ποιος είναι το ${esc(x.other)};</div>
        <div class="mut" style="font-size:11.5px;margin:2px 0 7px">
          ${x.skipLabel ? 'Καταχωρημένο ως <b>' + esc(x.skipLabel) + '</b> — μπορείς να το αλλάξεις.'
            : x.book ? 'Ο κατάλογος του 3CX λέει <b>' + esc(x.book) + '</b> — βρες τον στο WHMCS για να μετράει κανονικά.'
            : 'Θα ισχύσει για όλες τις κλήσεις του, παλιές και νέες.'}</div>
        <input class="inp" id="cnLq" placeholder="Γράψε όνομα πελάτη…" autocomplete="off"
          value="${esc(x.book ? (x.book.split('—')[0].trim()) : '')}">
        <div id="cnLres"></div>
        <div class="cn-row2">
          ${cnpCan('comms.book') ? `<button type="button" class="btn btn-sm btn-p" id="cnLcard">
            ${x.bookId ? 'Άνοιξε την καρτέλα' : 'Καταχώρηση στον κατάλογο'}</button>` : ''}
          <button type="button" class="btn btn-sm btn-o" id="cnLskip">Δεν είναι πελάτης</button>
        </div>
        ${cnpCan('comms.book.edit') ? `
        <label class="cn-book"><input type="checkbox" id="cnLbook" checked>
          να μπει και στον κατάλογο
          <span class="mut">— για να τον βλέπει η ομάδα στο τηλέφωνο</span></label>` : ''}
      </div>` : ''}
      <label class="lbl">Τι ζήτησε / τι έκανες</label>
      <input class="inp" id="cnS" maxlength="500" value="${esc(x.summary || '')}" placeholder="π.χ. Ρύθμιση XML Skroutz — έγινε επί τόπου">
      <label class="lbl" style="margin-top:11px">Κατηγορία</label>
      <div class="cn-chips" id="cnCat"></div>
      <label class="lbl" style="margin-top:11px">Χρέωση</label>
      <div class="cn-chips" id="cnBill"></div>
      <div id="cnWhyBox" style="margin-top:9px" hidden>
        <label class="lbl">Γιατί χρεώνεται <span class="mut" style="font-weight:400">— υποχρεωτικό</span></label>
        <input class="inp" id="cnWhy" maxlength="255" value="${esc(x.billWhy || '')}" placeholder="π.χ. εκτός συμβολαίου · νέα παραμετροποίηση">
      </div>
      <label style="display:flex;gap:7px;align-items:center;margin-top:11px;font-size:12.5px">
        <input type="checkbox" id="cnF" ${x.followup ? 'checked' : ''}> Χρειάζεται συνέχεια</label>
      <div style="display:flex;gap:8px;margin-top:15px;justify-content:flex-end">
        <button class="btn btn-o" id="cnX">Άκυρο</button>
        <button class="btn btn-p" id="cnOk">Καταχώρηση</button></div>
    </div></div>`;
  document.body.appendChild(ovl);
  const kill = () => ovl.remove();
  ovl.onclick = kill;
  $('#cnX', ovl).onclick = kill;

  /* Αναζήτηση πελάτη — ίδιο endpoint με την υπόλοιπη εφαρμογή. */
  const lq = $('#cnLq', ovl);
  if (lq) {
    let tmr = null;
    const res = $('#cnLres', ovl);
    const link = async body => {
      try {
        const r = await api('call_link', body);
        if (r.skip) { toast('Καταχωρήθηκε ως «' + r.label + '»'); }
        else {
          const bk = r.book === 'created' ? ' · μπήκε και στο τηλεφωνικό κέντρο'
            : r.book === 'updated' ? ' · ενημερώθηκε και το τηλεφωνικό κέντρο'
            : (r.book && r.book.indexOf('error:') === 0) ? ' · ΟΜΩΣ ο κατάλογος 3CX δεν ενημερώθηκε' : '';
          toast(`${r.clientName} — ενημερώθηκαν ${r.updated} κλήσεις${bk}`,
            (r.book && r.book.indexOf('error:') === 0) ? 'err' : '');
        }
        kill(); R.calls();
      } catch (e) { toast(e.message || 'Δεν αποθηκεύτηκε', 'err'); }
    };
    lq.oninput = () => {
      clearTimeout(tmr);
      const v = lq.value.trim();
      if (v.length < 2) { res.innerHTML = ''; return; }
      tmr = setTimeout(async () => {
        const r = await api('client_search&q=' + encodeURIComponent(v)).catch(() => null);
        const list = (r && r.results) || [];
        res.innerHTML = list.length
          ? list.slice(0, 6).map(c => `<div class="cn-pick" data-cid="${c.id}"><b>${esc(c.name)}</b>
              <span class="mut">#${c.id}</span></div>`).join('')
          : '<div class="mut" style="padding:7px 2px;font-size:12px">Κανένα αποτέλεσμα</div>';
        $$('.cn-pick', res).forEach(el => el.onclick = () =>
          link({e164: x.other, client: +el.dataset.cid,
                toBook: !!($('#cnLbook', ovl) || {}).checked}));
      }, 260);
    };
    /* Ο πλήρης δρόμος: ολόκληρη η καρτέλα, με τον αριθμό ήδη μέσα. Εκεί
       μπαίνουν ΑΦΜ, διεύθυνση, υπεύθυνος — όσα δεν χωρούν σε ένα πεδίο. */
    const card = $('#cnLcard', ovl);
    if (card) {
      card.onclick = () => {
        /* ΚΟΥΒΑΛΑΜΕ Ο,ΤΙ ΕΓΡΑΨΕ. Ο συνάδελφος πληκτρολογεί το όνομα εδώ, δεν
           βρίσκεται πελάτης, πατάει «Καταχώρηση» — και μέχρι τώρα η καρτέλα
           άνοιγε άδεια και το ξανάγραφε. Έτσι προέκυψε καρτέλα με το όνομα
           γραμμένο δύο φορές, μία στην επωνυμία και μία στο ονοματεπώνυμο. */
        const typed = (lq.value || '').trim();
        kill();
        bookCard(x.bookId || 0, {phone: x.other, company: x.book || typed});
      };
    }
    $('#cnLskip', ovl).onclick = () => {
      const lbl = prompt('Ποιος είναι; (π.χ. ΔΕΗ, τηλεπωλήσεις, προμηθευτής)', x.skipLabel || '');
      if (lbl && lbl.trim()) { link({e164: x.other, skip: true, label: lbl.trim()}); }
    };
  }

  let cat = callCat(x.category), bill = x.bill || '';
  const paint = () => {
    $('#cnCat', ovl).innerHTML = Object.entries(CALL_CAT).map(([k, l]) =>
      `<button type="button" class="btn btn-sm ${cat === k ? 'btn-p' : 'btn-o'}" data-cat="${k}">${l}</button>`).join('');
    $('#cnBill', ovl).innerHTML = Object.entries(CALL_BILL).map(([k, [l]]) =>
      `<button type="button" class="btn btn-sm ${bill === k ? 'btn-p' : 'btn-o'}" data-bill="${k}">${l}</button>`).join('');
    $('#cnWhyBox', ovl).hidden = bill !== 'billable';
    $$('[data-cat]', ovl).forEach(b => b.onclick = () => { cat = b.dataset.cat; paint(); });
    $$('[data-bill]', ovl).forEach(b => b.onclick = () => { bill = b.dataset.bill; paint(); });
  };
  paint();

  $('#cnOk', ovl).onclick = async () => {
    const r = await api('call_note_save', {id: x.id, summary: $('#cnS', ovl).value,
      category: cat, bill, why: $('#cnWhy', ovl).value, followup: $('#cnF', ovl).checked})
      .catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    kill(); toast('Καταχωρήθηκε'); R.calls();
  };
  setTimeout(() => { const i = $('#cnS', ovl); if (i) { i.focus(); } }, 40);
}

/* ═══════════════════ ΤΗΛΕΦΩΝΙΚΟΣ ΚΑΤΑΛΟΓΟΣ ═══════════════════
   Ο κατάλογος της εταιρείας, με καρτέλα ανά επαφή. Δεν είναι καθρέφτης του
   3CX: εδώ είναι η αλήθεια, και από εδώ ενημερώνεται το τηλεφωνικό κέντρο.

   Ταξινομείται κατά ΧΡΟΝΟ ΣΤΟ ΤΗΛΕΦΩΝΟ, όχι αλφαβητικά — γιατί η ερώτηση που
   κάνει κανείς δεν είναι «ποιος υπάρχει» αλλά «ποιος μας απασχολεί». */
const BK_ST = {active: ['Ενεργός', '#2a9d63'], prospect: ['Υποψήφιος', '#1668dc'],
               supplier: ['Προμηθευτής', '#7b5cd6'], inactive: ['Ανενεργός', '#8595ac']};

/* Τα πρόσθετα φίλτρα του καταλόγου. Η σχέση («τι μας είναι») μπήκε κι αυτή εδώ:
   είναι ο πιο συχνός τρόπος να κοιτάξεις τον κατάλογο μερικώς. */
const BK_F = {
  rel:    {label: 'Σχέση', opts: d => [['', '— κάθε —']]
             .concat(Object.entries(d.rels || {}).map(([k, v]) => [k, v[0]]))},
  status: {label: 'Κατάσταση', opts: d => [['', '— κάθε —']]
             .concat(Object.entries(d.statuses || {}))},
};

R.book = async function () {
  if (!cnpCan('comms.book')) {
    setTop('Τηλεφωνικός κατάλογος');
    $('#content').innerHTML = cnpDenied({message: 'Χρειάζεται «Τηλεφωνικό κέντρο → Τηλεφωνικός κατάλογος»'});
    return;
  }
  setTop('Τηλεφωνικός κατάλογος', 'Ποιος είναι πίσω από κάθε αριθμό — και τι τρέχει μαζί του');
  const c = $('#content');
  const st = R.book._s = R.book._s || {q: '', only: '', status: '', rel: '', sort: 'talk', shown: []};
  Object.keys(BK_F).forEach(k => { if (st[k] && !st.shown.includes(k)) { st.shown.push(k); } });
  cnpSkel(c, '<div class="skel" style="height:80px;margin-bottom:14px"></div><div class="skel" style="height:420px"></div>');
  const d = await api(`book_list&q=${encodeURIComponent(st.q)}&only=${st.only}&status=${st.status}`
    + `&rel=${encodeURIComponent(st.rel)}&sort=${st.sort}`)
    .catch(() => null);
  if (!d) { c.innerHTML = '<div class="card"><div class="card-b mut">Δεν φορτώθηκε.</div></div>'; return; }
  R.book._d = d;

  const K = d.counts;
  const CHIPS = [['', 'όλες', K.all], ['client', 'πελάτες', K.client],
                 ['noclient', 'χωρίς πελάτη', K.all - K.client],
                 ['dup', 'διπλό τηλέφωνο', K.dup],
                 ['due', 'θέλουν κίνηση', K.due]];

  c.innerHTML = `
  <div class="fbar">
    ${fChip('Αναζήτηση', `<input class="fchip-s" id="bkQ" value="${esc(st.q)}"
      placeholder="όνομα, τηλέφωνο, ΑΦΜ, πόλη…" style="width:230px">`, !!st.q, '')}
    ${fChip('Ταξινόμηση', fSel('sort', [['talk', 'κατά χρόνο'], ['recent', 'πιο πρόσφατες'],
      ['name', 'αλφαβητικά']], st.sort), false, '')}
    ${st.shown.map(k => { const F = BK_F[k];
      return fChip(F.label, fSel(k, F.opts(d), st[k]), !!st[k], k); }).join('')}
    ${fAdd(BK_F, st.shown)}
    <span class="fbar-sp"></span>
    ${d.canEdit ? `<button class="fchip" id="bkImp">Εισαγωγή</button>
      <button class="fchip fchip-go" id="bkNew">${I.plus} Νέα καρτέλα</button>` : ''}
  </div>

  <div class="bk-chips">
    ${CHIPS.map(([k, l, n]) => `<button class="kb-chip${st.only === k ? ' on' : ''}" data-bonly="${k}">${l} <b>${n}</b></button>`).join('')}
  </div>

  <div class="card"><div class="card-b" style="padding:4px 6px 8px">
    ${d.items.length ? `<div class="bk-list">${d.items.map(b => {
      const s = BK_ST[b.status] || BK_ST.active;
      /* Γραμμή που κάνει κλικ ΠΡΕΠΕΙ να φτάνεται και με πληκτρολόγιο — αλλιώς
         620 καρτέλες είναι απρόσιτες για όποιον δεν χρησιμοποιεί ποντίκι. */
      return `<div class="bk-row pick" data-bk="${b.id}" role="button" tabindex="0"
        aria-label="${esc(b.name)}">
        <span class="bk-dot" style="background:${s[1]}" title="${s[0]}"></span>
        <span class="bk-n"><span class="bk-nt">${esc(b.name)}</span>${
          b.city ? `<span class="bk-city mut">${esc(b.city)}</span>` : ''}${
          b.dup ? '<span class="bk-dup" title="Ο ίδιος αριθμός υπάρχει και σε άλλη καρτέλα">διπλό</span>' : ''}</span>
        <span class="bk-p">${b.phones.map(p => esc(p.e164)).join(' · ')}</span>
        <span class="bk-c">${b.calls ? `${b.calls} κλήσεις · <b>${callHm(b.talk)}</b>` : '<span class="mut">—</span>'}</span>
        <span class="bk-l">${b.client ? '<span class="bk-ok">πελάτης</span>' : ''}
          ${b.nextAt ? `<span class="bk-due" title="${esc(b.nextNote)}">${esc(b.nextAt.slice(5))}</span>` : ''}</span>
      </div>`; }).join('')}</div>`
      : `<div class="cl-empty">Καμία καρτέλα${st.q ? ' για «' + esc(st.q) + '»' : ''}${
          st.only || st.status ? ' με αυτό το φίλτρο' : ''}.${
          (st.q || st.only || st.status) ? ' <a href="#" id="bkClr">Καθάρισε τα φίλτρα</a>' : ''}</div>`}
  </div></div>`;

  let tmr = null;
  cnpSearch('bkQ', v => { st.q = v; return R.book(); }, 320);
  fWire(st, BK_F, () => R.book());
  { const so = $('[data-fk="sort"]'); if (so) { so.onchange = e => { st.sort = e.target.value; R.book(); }; } }
  $$('[data-bonly]').forEach(b => b.onclick = () => { st.only = b.dataset.bonly; R.book(); });
  const clr = $('#bkClr');
  if (clr) { clr.onclick = e => { e.preventDefault(); st.q = ''; st.only = ''; st.status = ''; R.book(); }; }
  $$('[data-bk]').forEach(r => {
    const open = () => bookCard(+r.dataset.bk);
    r.onclick = open;
    r.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
  });
  if (d.canEdit) {
    $('#bkNew').onclick = () => bookCard(0);
    $('#bkImp').onclick = () => bookImport();
  }
};

/* Η εισαγωγή είναι ΕΦΑΠΑΞ γέμισμα, όχι συγχρονισμός: λέει καθαρά τι θα κάνει,
   γιατί μετά από αυτήν ο κατάλογος εδώ γίνεται η πηγή. */
function bookImport() {
  const ovl = document.createElement('div');
  ovl.className = 'ovl show'; ovl.style.zIndex = 330;
  ovl.innerHTML = `<div class="pal-box" style="margin:12vh auto 0;max-width:460px" onclick="event.stopPropagation()">
    <div style="padding:18px 20px 6px"><b style="font-size:15px">Γέμισμα καταλόγου</b>
      <div class="mut" style="font-size:12px;margin-top:4px">
        Φέρνει ό,τι λείπει. Καρτέλες που έχεις ήδη επεξεργαστεί δεν πειράζονται.</div></div>
    <div style="padding:6px 20px 18px">
      <button class="btn btn-o bk-imp" data-from="pbx">Από το τηλεφωνικό κέντρο (3CX)</button>
      <button class="btn btn-o bk-imp" data-from="whmcs">Από τους πελάτες του WHMCS</button>
      <button class="btn btn-p bk-imp" data-from="both">Και από τα δύο</button>
      <div style="display:flex;justify-content:flex-end;margin-top:14px">
        <button class="btn btn-o" id="biX">Άκυρο</button></div>
    </div></div>`;
  document.body.appendChild(ovl);
  const kill = () => ovl.remove();
  ovl.onclick = kill; $('#biX', ovl).onclick = kill;
  $$('.bk-imp', ovl).forEach(b => b.onclick = async () => {
    $$('.bk-imp', ovl).forEach(x => x.disabled = true);
    b.textContent = 'φέρνω…';
    try {
      const r = await api('book_import', {from: b.dataset.from});
      const p = r.res.pbx, w = r.res.whmcs;
      toast(`${p ? `3CX: ${p.new} νέες · ` : ''}${w ? `WHMCS: ${w.new} νέες` : ''}` || 'Τίποτα νέο');
      kill(); R.book();
    } catch (e) { toast(e.message || 'Δεν έγινε', 'err'); kill(); }
  });
}

/* ── Η ΚΑΡΤΕΛΑ ──────────────────────────────────────────────────────────────
   Τέσσερα πράγματα σε ένα scroll: ποιος είναι, πώς τον βρίσκεις, τι τρέχει
   μαζί του, τι έχει γίνει. Ο κανόνας της καρτέλας task ισχύει και εδώ —
   ένα scroll, χωρίς διπλά. */
async function bookCard(id, pre) {
  const dr = drawer(id ? 'Καρτέλα' : 'Νέα καρτέλα', '<div class="skel" style="height:420px"></div>', true);
  /* Το σώμα του drawer έχει id ppBody — κοινό για όλη την εφαρμογή. */
  const body = $('#ppBody', dr);

  let d;
  if (id) {
    d = await api('book_get&id=' + id).catch(e => ({error: e && e.message}));
    if (!d || d.error) { body.innerHTML = cnpDenied({message: (d && d.error) || 'Δεν φορτώθηκε.'}); return; }
  } else {
    const l = R.book._d || {};
    /* Προσυμπλήρωση όταν ερχόμαστε από κλήση: ο αριθμός είναι ήδη γνωστός και
       δεν έχει νόημα να τον ξαναγράψει κανείς. */
    d = {card: {id: 0, status: 'active', toPbx: 1, company: (pre && pre.company) || ''},
         phones: (pre && pre.phone) ? [{e164: pre.phone, raw: pre.phone, label: 'main'}] : [],
         fields: [], timeline: [], calls: [],
         totals: {calls: 0, talk: 0, missed: 0}, statuses: l.statuses || {active: 'Ενεργός'},
         labels: l.labels || {main: 'Κύριο'}, people: [], canEdit: true, canDel: false};
    /* Τα δικά μας πεδία χρειάζονται και στη νέα καρτέλα. */
    const ff = await api('book_fields').catch(() => null);
    if (ff) { d.fields = (ff.fields || []).filter(f => f.active).map(f => ({...f, value: ''})); }
    d.routing = await api('route_defs').catch(() => null);
  }
  const K = d.card;
  const ed = d.canEdit;
  const inp = (key, label, val, extra) => `<div class="bc-f"><label class="lbl">${label}</label>
    <input class="inp" data-k="${key}" value="${esc(val || '')}" ${ed ? '' : 'disabled'} ${extra || ''}></div>`;

  body.innerHTML = `
  <div class="bc-head">
    <div style="flex:1;min-width:0">
      <b class="bc-title">${esc(K.name || 'Νέα καρτέλα')}</b>
      <div class="mut" style="font-size:12px;margin-top:3px">
        ${d.totals.calls ? `${d.totals.calls} κλήσεις · <b>${callHm(d.totals.talk)}</b> στο τηλέφωνο${
          d.totals.missed ? ` · ${d.totals.missed} αναπάντητες` : ''}` : 'Καμία κλήση ακόμη'}
        ${K.updatedAt ? ` · ενημερώθηκε ${esc(String(K.updatedAt).slice(0, 16))}${K.updatedBy ? ' από ' + esc(K.updatedBy) : ''}` : ''}</div>
    </div>
  </div>

  ${/* Η ΣΕΙΡΑ ΕΧΕΙ ΣΗΜΑΣΙΑ: ποιος είναι και πώς τον βρίσκεις πρώτα. Οι
       λεπτομέρειες (ΑΦΜ, διεύθυνση, ετικέτες) πάνε κάτω — στο κινητό έπρεπε
       να προσπεράσεις δώδεκα πεδία κειμένου για να φτάσεις στα τηλέφωνα. */''}
  ${/* ΤΙ ΜΑΣ ΕΙΝΑΙ — μπαίνει ΠΡΩΤΟ γιατί ορίζει τι άλλο έχει νόημα στην καρτέλα.
       Ο προμηθευτής δεν έχει δικά μας προϊόντα (εμείς έχουμε δικά του), οπότε
       η δρομολόγηση κλήσεων κρύβεται. */''}
  <div class="bc-f" style="margin-bottom:10px">
    <label class="lbl">Τι μας είναι</label>
    <div class="bc-rel">${Object.entries(d.rels || {}).map(([k, v]) => `
      <button type="button" class="bc-relb${K.rel === k ? ' on' : ''}" data-rel="${k}" ${ed ? '' : 'disabled'}>${esc(v[0])}</button>`).join('')}
      <button type="button" class="bc-relb${K.rel ? '' : ' on'}" data-rel="" ${ed ? '' : 'disabled'}>— δεν ξέρουμε —</button>
    </div></div>

  <div class="bc-grid">
    ${inp('company', 'Επωνυμία', K.company)}
    ${inp('title', 'Θέση / ρόλος', K.title)}
    ${inp('first', 'Όνομα', K.first)}
    ${inp('last', 'Επώνυμο', K.last)}
    ${inp('department', 'Τμήμα', K.department)}
  </div>

  <div class="bc-sec">${I.phone} Τηλέφωνα</div>
  <div id="bcPh"></div>
  ${ed ? '<button class="btn btn-o btn-sm" id="bcAddPh" style="margin-top:6px">+ τηλέφωνο</button> <button type="button" class="btn btn-o btn-sm" id="bcLk" style="margin-top:6px" title="Ψάχνει τον πρώτο αριθμό στον κατάλογο του 3CX και στους πελάτες WHMCS και συμπληρώνει ό,τι λείπει">Άντληση από 3CX / WHMCS</button>' : ''}

  <div class="bc-sec">${I.eye} Παρακολούθηση</div>
  <div class="bc-grid">
    <div class="bc-f"><label class="lbl">Κατάσταση</label>
      <select class="inp" data-k="status" ${ed ? '' : 'disabled'}>
        ${Object.entries(d.statuses).map(([k, l]) => `<option value="${k}" ${K.status === k ? 'selected' : ''}>${l}</option>`).join('')}
      </select></div>
    <div class="bc-f"><label class="lbl">Υπεύθυνος</label>
      <select class="inp" data-k="owner" ${ed ? '' : 'disabled'}>
        <option value="0">— κανείς —</option>
        ${(d.people || []).map(p => `<option value="${p.id}" ${K.owner === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
      </select></div>
    ${inp('nextAt', 'Επόμενη κίνηση', K.nextAt, 'type="date"')}
    ${inp('nextNote', 'Τι εκκρεμεί', K.nextNote)}
  </div>

  <div class="bc-f" style="margin-top:10px"><label class="lbl">Πελάτης WHMCS</label>
    <div id="bcCli"></div></div>

  ${/* ΤΑ ΠΡΟΪΟΝΤΑ ΟΜΑΔΟΠΟΙΗΜΕΝΑ ΑΝΑ ΟΥΡΑ.
       Πριν ήταν δώδεκα κουτάκια απλωμένα σε μία σειρά, με το «→ Support»
       επαναλαμβανόμενο έντεκα φορές — θόρυβος που έκρυβε ακριβώς αυτό που
       έχει σημασία: πού καταλήγει η κλήση. Τώρα η ουρά λέγεται ΜΙΑ φορά, ως
       τίτλος της ομάδας της, και τα προϊόντα είναι κουμπιά από κάτω. */''}
  <div id="bcRoute">
  <div class="bc-rhead">
    <div class="bc-sec" style="margin:0;border:0;padding:0">${I.zap} Δρομολόγηση κλήσεων</div>
    ${d.routing && d.routing.decision ? `<span class="bc-dec ${esc(d.routing.decision.decision)}">
      Τώρα: <b>${d.routing.decision.decision === 'queue' ? 'ουρά ' + esc(d.routing.decision.dn) : 'ρεσεψιόν'}</b></span>` : ''}
  </div>
  <div class="mut" style="font-size:12px;margin-bottom:9px">
    Τι έχει από εμάς. Με αυτά το κέντρο στέλνει την κλήση του <b>κατευθείαν στη σωστή ουρά</b>,
    χωρίς ρεσεψιόν.${d.routing && d.routing.decision ? ` <span class="mut">${esc(d.routing.decision.reason)}.</span>` : ''}</div>

  <div class="bc-pgrid">${((d.routing && d.routing.products) || []).map(p => {
    /* ΣΕΙΡΑ ΚΑΤΑΛΟΓΟΥ, ΟΧΙ ΟΜΑΔΕΣ ΟΥΡΑΣ. Η ομαδοποίηση κατά ουρά δούλευε όσο
       κάθε προϊόν είχε ουρά· με 18 προϊόντα τα μισά δεν έχουν, και μαζεύονταν
       όλα σε ένα ανώνυμο κουτί δίπλα σε κουτιά του ενός. Η ουρά είναι ΣΥΝΕΠΕΙΑ
       της επιλογής, όχι ο τρόπος να τη βρεις — μπαίνει ως υποσημείωση, και το
       πού καταλήγει τελικά η κλήση το λέει ήδη η ένδειξη πάνω δεξιά. */
    const on = (K.products || []).includes(p.key);
    const q = String(p.queue || '').replace(/ \(.*\)$/, '');
    return `<label class="bc-prod${on ? ' on' : ''}${p.sub ? ' bc-psub' : ''}"
      title="${esc(p.label)}${q ? ' → ' + esc(q) : ''}">
      <input type="checkbox" data-prod="${esc(p.key)}" ${on ? 'checked' : ''} ${ed ? '' : 'disabled'}>
      <span class="bc-pn">${esc(p.short || p.label)}</span>
      ${q ? `<span class="bc-pq">${esc(q)}</span>` : ''}</label>`;
  }).join('')}</div>

  <div class="bc-grid" style="margin-top:10px">
    <div class="bc-f"><label class="lbl">Τεχνική υποστήριξη</label>
      <select class="inp" data-k="cover" ${ed ? '' : 'disabled'}>
        <option value="" ${!K.cover ? 'selected' : ''}>— δεν ξέρουμε ακόμη —</option>
        <option value="1" ${K.cover === '1' ? 'selected' : ''}>καλύπτεται — συνδέεται με τεχνικό</option>
        <option value="0" ${K.cover === '0' ? 'selected' : ''}>δεν καλύπτεται — ρεσεψιόν, μήνυμα ή email</option>
      </select></div>
    <div class="bc-f"><label class="lbl">Πάντα σε <span class="mut" style="font-weight:400">— υπερισχύει των προϊόντων</span></label>
      <select class="inp" data-k="routeDn" ${ed ? '' : 'disabled'}>
        <option value="">— αυτόματα, από τα προϊόντα —</option>
        ${Object.entries((d.routing && d.routing.queues) || {}).map(([dn, l]) => `<option value="${dn}" ${K.routeDn === dn ? 'selected' : ''}>${esc(l)}</option>`).join('')}
      </select></div>
  </div>
  </div>

  <div class="bc-sec">${I.contact || I.user} Στοιχεία</div>
  <div class="bc-grid">
    ${inp('email', 'Email', K.email, 'type="email"')}
    ${inp('website', 'Ιστοσελίδα', K.website)}
    ${/* ΤΟ ΑΦΜ ΦΤΑΝΕΙ: επωνυμία, ΔΟΥ, διεύθυνση, πόλη και ΤΚ τα φέρνει η ΑΑΔΕ,
         ώστε ο κατάλογος να μην εξαρτάται από το πόσο προσεκτικά πληκτρολογεί
         ο καθένας. Δεν γράφει μόνη της: ο χειριστής βλέπει τι ήρθε και σώζει. */''}
    <div class="bc-f"><label class="lbl">ΑΦΜ</label>
      <div class="bc-afm">
        <input class="inp" data-k="vat" value="${esc(K.vat || '')}" ${ed ? '' : 'disabled'} inputmode="numeric">
        ${ed && d.aade ? '<button type="button" class="btn btn-o btn-sm" id="bcAfm" title="Φέρνει επωνυμία, ΔΟΥ και διεύθυνση από το μητρώο της ΑΑΔΕ">Άντληση από ΑΑΔΕ</button>' : ''}
      </div></div>
    ${inp('taxOffice', 'ΔΟΥ', K.taxOffice)}
    ${inp('address', 'Διεύθυνση', K.address)}
    ${inp('city', 'Πόλη', K.city)}
    ${inp('postcode', 'ΤΚ', K.postcode)}
    ${inp('tags', 'Ετικέτες', K.tags, 'placeholder="χωρισμένες με κόμμα"')}
  </div>

  ${d.fields.length ? `<div class="bc-sec">${I.tree} Δικά μας πεδία</div>
  <div class="bc-grid">${d.fields.map(f => `<div class="bc-f">
    <label class="lbl">${esc(f.label)}${f.hint ? ` <span class="mut" style="font-weight:400">— ${esc(f.hint)}</span>` : ''}</label>
    ${f.type === 'textarea' ? `<textarea class="inp" data-fid="${f.id}" rows="2" ${ed ? '' : 'disabled'}>${esc(f.value)}</textarea>`
      : f.type === 'select' ? `<select class="inp" data-fid="${f.id}" ${ed ? '' : 'disabled'}>
          <option value="">—</option>
          ${f.options.map(o => `<option ${f.value === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
      : f.type === 'check' ? `<label style="display:flex;gap:7px;align-items:center;font-size:12.5px">
          <input type="checkbox" data-fid="${f.id}" ${f.value ? 'checked' : ''} ${ed ? '' : 'disabled'}> ναι</label>`
      : `<input class="inp" data-fid="${f.id}" value="${esc(f.value)}"
          type="${f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'url' ? 'url' : 'text'}" ${ed ? '' : 'disabled'}>`}
  </div>`).join('')}</div>` : ''}

  <div class="bc-f" style="margin-top:12px"><label class="lbl">Σημειώσεις</label>
    <textarea class="inp" data-k="notes" rows="3" ${ed ? '' : 'disabled'}>${esc(K.notes || '')}</textarea></div>


  <div class="bc-actions">
    ${ed && d.canDel && K.id ? '<button class="btn btn-o" id="bcDel" style="color:var(--bad)">Διαγραφή</button>' : ''}
    ${K.id && d.totals.calls && cnpCan('comms.calls')
      ? `<a class="btn btn-o" href="#/clientcalls/${K.client ? 'c' + K.client : 'b' + K.id}">Η κίνησή του</a>` : ''}
    <span style="flex:1"></span>
    ${ed ? `<button class="btn btn-p" id="bcSave">Αποθήκευση</button>` : ''}
  </div>

  ${K.id ? `
  <div class="bc-sec">${I.clock} Τι έγινε</div>
  ${ed ? `<div class="bc-note">
    <input class="inp" id="bcNs" placeholder="Σημείωσε τι έγινε — μία γραμμή">
    <input class="inp" id="bcNf" type="date" style="width:150px" title="Επόμενη κίνηση">
    <button class="btn btn-o btn-sm" id="bcNadd">Προσθήκη</button></div>` : ''}
  <div class="bc-tl">
    ${d.timeline.map(t => `<div class="bc-ti">
      <span class="bc-td">${esc(String(t.at).slice(5, 16))}</span>
      <span class="bc-ts">${esc(t.summary)}${t.detail ? `<div class="mut">${esc(t.detail)}</div>` : ''}</span>
      <span class="bc-tw mut">${esc(t.who)}</span></div>`).join('')
      || '<div class="mut" style="font-size:12.5px;padding:4px 2px">Τίποτα ακόμη.</div>'}
  </div>

  <div class="bc-sec">${I.phone} Οι κλήσεις</div>
  <div class="cl-list">${d.calls.map(x => `
    <div class="cl-row">
      <span class="cl-d ${x.dir}">${x.dir === 'out' ? '↗' : '↙'}</span>
      <span class="cl-t">${esc(String(x.at).slice(5, 16))}</span>
      <span class="cl-who">${esc(x.admin || '—')}</span>
      <span class="cl-dur">${callDur(x)}</span>
      <span class="cl-sum">${esc(x.summary || '')}</span>
    </div>`).join('') || '<div class="mut" style="font-size:12.5px;padding:6px 2px">Καμία κλήση.</div>'}</div>` : ''}`;

  /* ── τηλέφωνα ── */
  let phones = d.phones.length ? d.phones.map(p => ({raw: p.raw || p.e164, label: p.label}))
                               : [{raw: '', label: 'main'}];
  const paintPh = () => {
    $('#bcPh', body).innerHTML = phones.map((p, i) => `<div class="bc-ph">
      <input class="inp" data-ph="${i}" value="${esc(p.raw)}" placeholder="Αριθμός" ${ed ? '' : 'disabled'}>
      <select class="inp" data-phl="${i}" ${ed ? '' : 'disabled'}>
        ${Object.entries(d.labels).map(([k, l]) => `<option value="${k}" ${p.label === k ? 'selected' : ''}>${l}</option>`).join('')}
      </select>
      ${ed ? `<button class="bc-phx" data-phx="${i}" title="Αφαίρεση">✕</button>` : ''}
    </div>`).join('');
    $$('[data-ph]', body).forEach(el => el.oninput = () => { phones[+el.dataset.ph].raw = el.value; });
    $$('[data-phl]', body).forEach(el => el.onchange = () => { phones[+el.dataset.phl].label = el.value; });
    $$('[data-phx]', body).forEach(el => el.onclick = () => {
      phones.splice(+el.dataset.phx, 1);
      if (!phones.length) { phones = [{raw: '', label: 'main'}]; }
      paintPh();
    });
  };
  paintPh();
  if (ed) { $('#bcAddPh', body).onclick = () => { phones.push({raw: '', label: 'mobile'}); paintPh(); }; }

  /* ── πελάτης WHMCS ── */
  let client = {id: K.client || 0, name: K.clientName || ''};
  const paintCli = () => {
    const box = $('#bcCli', body);
    box.innerHTML = client.id
      ? `<div class="bc-cli"><a href="#/client360/${client.id}"><b>${esc(client.name)}</b></a>
         ${ed ? '<button class="bc-phx" id="bcCx" title="Αποσύνδεση">✕</button>' : ''}</div>`
      : (ed ? `<input class="inp" id="bcCq" placeholder="Ψάξε πελάτη…" autocomplete="off"><div id="bcCr"></div>`
            : '<span class="mut">—</span>');
    if (client.id && ed) { $('#bcCx', box).onclick = () => { client = {id: 0, name: ''}; paintCli(); }; }
    if (!client.id && ed) {
      let t2 = null;
      $('#bcCq', box).oninput = e => {
        clearTimeout(t2); const v = e.target.value.trim();
        if (v.length < 2) { $('#bcCr', box).innerHTML = ''; return; }
        t2 = setTimeout(async () => {
          const r = await api('client_search&q=' + encodeURIComponent(v)).catch(() => null);
          $('#bcCr', box).innerHTML = ((r && r.results) || []).slice(0, 6).map(x =>
            `<div class="cn-pick" data-cid="${x.id}"><b>${esc(x.name)}</b> <span class="mut">#${x.id}</span></div>`).join('')
            || '<div class="mut" style="padding:6px 2px;font-size:12px">Κανένα</div>';
          $$('.cn-pick', box).forEach(el => el.onclick = () => {
            client = {id: +el.dataset.cid, name: el.textContent.replace(/#\d+$/, '').trim()};
            paintCli();
          });
        }, 280);
      };
    }
  };
  paintCli();

  /* ── ΤΙ ΜΑΣ ΕΙΝΑΙ ─────────────────────────────────────────────────────────
     Η σχέση κρύβει ή δείχνει τη δρομολόγηση: ένας προμηθευτής δεν έχει δικά μας
     προϊόντα, οπότε δεν έχει νόημα ούτε να τα ρωτάμε ούτε να δρομολογούμε τις
     κλήσεις του στην υποστήριξη προϊόντος. Η απόκρυψη ισχύει και για όποιον
     απλώς κοιτάζει, όχι μόνο για όποιον μπορεί να αλλάξει. */
  let rel = K.rel || '';
  const paintRel = () => {
    const box = $('#bcRoute', body);
    if (box) { box.hidden = !!(rel && d.rels && d.rels[rel] && d.rels[rel][1] === false); }
    $$('[data-rel]', body).forEach(b => b.classList.toggle('on', b.dataset.rel === rel));
  };
  paintRel();

  if (!ed) { return; }

  $$('[data-rel]', body).forEach(b => b.onclick = () => { rel = b.dataset.rel; paintRel(); });

  /* Το κουμπί προϊόντος ανάβει μόλις το τσεκάρεις — αλλιώς η επιλογή φαίνεται
     μόνο από το μικρό τικ και χάνεται μέσα στην ομάδα. */
  $$('[data-prod]', body).forEach(cb => cb.onchange = () => {
    cb.closest('.bc-prod').classList.toggle('on', cb.checked);
  });

  /* ── ΑΡΙΘΜΟΣ → 3CX + WHMCS ───────────────────────────────────────────────
     Νέα καρτέλα από κλήση: πριν γράψει κανείς τίποτα, φέρνουμε ό,τι ξέρει ήδη
     το 3CX (επαφή από app ή συσκευή) και το WHMCS για τον αριθμό. Αυτόματα
     γεμίζουν ΜΟΝΟ τα κενά· με το κουμπί, αν υπάρχει διαφορά, ρωτάμε. */
  const lookupFill = async (auto) => {
    const first = phones.map(p => p.raw.trim()).find(Boolean);
    if (!first) { if (!auto) { toast('Γράψε πρώτα έναν αριθμό', true); } return; }
    const lb = $('#bcLk', body); const was = lb ? lb.textContent : '';
    if (lb) { lb.disabled = true; lb.textContent = 'ψάχνω…'; }
    try {
      const r = await api('book_lookup', {phone: first}).catch(e => ({err: e.message}));
      if (!r || r.err) { if (!auto) { toast(r && r.err || 'Δεν απάντησε', true); } return; }
      /* Ο αριθμός έχει ήδη καρτέλα: δεν φτιάχνουμε δεύτερη, ανοίγουμε εκείνη. */
      if (!K.id && r.book && r.book.id) { toast(`Ο αριθμός υπάρχει ήδη στην καρτέλα «${r.book.name}»`); bookCard(r.book.id); return; }
      if (!r.pbx && !r.whmcs) { if (!auto) { toast('Άγνωστος αριθμός: ούτε στο 3CX ούτε στο WHMCS'); } return; }
      const src = {};                                  // πρώτα το 3CX, μετά το WHMCS για ό,τι λείπει
      const take = (o, keys) => keys.forEach(k => { if (o && o[k] && !src[k]) { src[k] = o[k]; } });
      take(r.pbx, ['company', 'first', 'last', 'title', 'department', 'email']);
      take(r.whmcs, ['company', 'first', 'last', 'email', 'address', 'city', 'postcode', 'vat']);
      const LBL = {company: 'Επωνυμία', first: 'Όνομα', last: 'Επώνυμο', title: 'Θέση', department: 'Τμήμα',
                   email: 'Email', address: 'Διεύθυνση', city: 'Πόλη', postcode: 'ΤΚ', vat: 'ΑΦΜ'};
      const cur = k => { const el = body.querySelector(`[data-k="${k}"]`); return el ? el.value.trim() : null; };
      const clash = Object.keys(src).filter(k => cur(k) && cur(k) !== src[k]);
      let overwrite = false;
      if (clash.length && !auto) {
        overwrite = await cnpConfirm('Υπάρχουν διαφορετικά στοιχεία από αυτά της καρτέλας:\n\n'
          + clash.map(k => `${LBL[k]}: «${cur(k)}» → «${src[k]}»`).join('\n') + '\n\nΝα αντικατασταθούν;',
          {title: 'Άντληση από 3CX / WHMCS', ok: 'Ναι, πάρε τα νέα', cancel: 'Όχι, κράτα τα δικά μου'});
      }
      let filled = 0;
      Object.entries(src).forEach(([k, v]) => { const el = body.querySelector(`[data-k="${k}"]`);
        if (el && (!el.value.trim() || overwrite)) { if (el.value.trim() !== v) { filled++; } el.value = v; } });
      /* Τα υπόλοιπα τηλέφωνα της επαφής του 3CX — ό,τι δεν έχουμε ήδη. */
      const digits = v => (v || '').replace(/\D/g, '').slice(-8);
      ((r.pbx && r.pbx.phones) || []).forEach(p => {
        if (!phones.some(q => digits(q.raw) === digits(p.e164))) { phones.push({raw: p.e164, label: p.label}); filled++; }
      });
      phones = phones.filter(p => p.raw.trim()); if (!phones.length) { phones = [{raw: '', label: 'main'}]; }
      paintPh();
      if (r.whmcs && r.whmcs.id && !client.id) { client = {id: r.whmcs.id, name: r.whmcs.name}; paintCli(); filled++; }
      if (r.whmcs && r.whmcs.id && !rel) { rel = 'client'; paintRel(); }
      const from = [r.pbx ? '3CX' : '', r.whmcs ? 'WHMCS' : ''].filter(Boolean).join(' και ');
      toast(filled ? `Ήρθαν στοιχεία από ${from} — έλεγξε και πάτα Αποθήκευση` : `Βρέθηκε στο ${from}, δεν λείπει κάτι`);
    } finally { if (lb) { lb.disabled = false; lb.textContent = was; } }
  };
  { const lb = $('#bcLk', body); if (lb) { lb.onclick = () => lookupFill(false); } }
  if (!id && pre && pre.phone && ed) { lookupFill(true); }

  /* ── ΑΦΜ → ΑΑΔΕ ──────────────────────────────────────────────────────────
     Δεν γράφουμε πάνω σε ό,τι έχει ήδη συμπληρωθεί χωρίς να το πούμε: αν η ΑΑΔΕ
     φέρνει κάτι διαφορετικό από αυτό που υπάρχει, ρωτάμε πρώτα. Τα κενά πεδία
     γεμίζουν ελεύθερα — εκεί δεν χάνεται τίποτα. */
  { const ab = $('#bcAfm', body); if (ab) { ab.onclick = async () => {
    const vf = body.querySelector('[data-k="vat"]');
    const afm = (vf.value || '').replace(/\D/g, '');
    if (afm.length < 9) { toast('Γράψε πρώτα ΑΦΜ (9 ψηφία)', true); return; }
    ab.disabled = true; const was = ab.textContent; ab.textContent = 'ρωτάω την ΑΑΔΕ…';
    try {
      const r = await api('book_afm', {afm}).catch(e => ({err: e.message}));
      if (!r || r.err) { toast((r && r.err) || 'Η ΑΑΔΕ δεν απάντησε', true); return; }
      const MAP = [['company', r.company, 'Επωνυμία'], ['taxOffice', r.taxOffice, 'ΔΟΥ'],
                   ['address', r.address, 'Διεύθυνση'], ['city', r.city, 'Πόλη'],
                   ['postcode', r.postcode, 'ΤΚ']];
      const clash = MAP.filter(([k, v]) => v && (body.querySelector(`[data-k="${k}"]`) || {}).value.trim()
        && body.querySelector(`[data-k="${k}"]`).value.trim() !== v);
      if (clash.length && !(await cnpConfirm(
        'Η ΑΑΔΕ δίνει διαφορετικά στοιχεία από αυτά που υπάρχουν:\n\n'
        + clash.map(([k, v, l]) => `${l}: «${body.querySelector(`[data-k="${k}"]`).value.trim()}» → «${v}»`).join('\n')
        + '\n\nΝα αντικατασταθούν;', {title: 'Άντληση από ΑΑΔΕ', ok: 'Ναι, πάρε τα της ΑΑΔΕ', cancel: 'Όχι, κράτα τα δικά μου'}))) {
        toast('Συμπληρώθηκαν μόνο τα κενά πεδία');
        MAP.forEach(([k, v]) => { const el = body.querySelector(`[data-k="${k}"]`);
          if (el && v && !el.value.trim()) { el.value = v; } });
        return;
      }
      MAP.forEach(([k, v]) => { const el = body.querySelector(`[data-k="${k}"]`); if (el && v) { el.value = v; } });
      vf.value = r.afm || afm;
      /* Εταιρεία από το μητρώο → η επωνυμία είναι το σωστό πεδίο, όχι το όνομα. */
      if (r.isCompany && !rel) { rel = 'client'; paintRel(); }
      toast(r.active ? 'Ήρθαν τα στοιχεία — πάτα Αποθήκευση'
                     : 'Προσοχή: η ΑΑΔΕ τη δείχνει ΑΝΕΝΕΡΓΗ — πάτα Αποθήκευση αν το θέλεις', r.active ? '' : 'err');
    } finally { ab.disabled = false; ab.textContent = was; }
  }; } }

  $('#bcSave', body).onclick = async e => {
    const btn = e.currentTarget;
    const g = k => { const el = body.querySelector(`[data-k="${k}"]`); return el ? el.value.trim() : ''; };
    const fields = {};
    $$('[data-fid]', body).forEach(el => {
      fields[el.dataset.fid] = el.type === 'checkbox' ? (el.checked ? '1' : '') : el.value;
    });
    const payload = () => ({
      id: K.id, company: g('company'), first: g('first'), last: g('last'), title: g('title'), department: g('department'),
      email: g('email'), website: g('website'), vat: g('vat'), taxOffice: g('taxOffice'),
      address: g('address'), city: g('city'), postcode: g('postcode'), tags: g('tags'),
      notes: g('notes'), status: g('status'), rel, owner: +g('owner') || 0,
      nextAt: g('nextAt'), nextNote: g('nextNote'), client: client.id,
      products: $$('[data-prod]', body).filter(el => el.checked).map(el => el.dataset.prod),
      cover: g('cover'), routeDn: g('routeDn'),
      phones: phones.filter(p => p.raw.trim()), fields});

    const send = async extra => {
      btn.disabled = true; btn.textContent = 'αποθηκεύω…';
      try {
        const r = await api('book_save', {...payload(), ...extra});
        const pbx = r.pbx;
        let msg = 'Αποθηκεύτηκε';
        if (r.moved) { msg += ` — ${r.moved === 1 ? 'το τηλέφωνο μεταφέρθηκε' : `${r.moved} τηλέφωνα μεταφέρθηκαν`}`; }
        if (r.orphans && r.orphans.length) {
          msg += ` · η «${r.orphans[0]}» έμεινε χωρίς τηλέφωνο`;
        }
        toast(msg, (r.orphans && r.orphans.length) ? 'err' : '');
        closeDrawer(); R.book();
        return true;
      } catch (err) {
        /* 409 = το τηλέφωνο ανήκει αλλού. ΔΕΝ είναι αποτυχία, είναι ερώτηση:
           ένα τηλέφωνο ανήκει σε μία καρτέλα, οπότε ή μεταφέρεται ή αλλάζει. */
        const cl = err.data && err.data.clash;
        btn.disabled = false; btn.textContent = 'Αποθήκευση';
        if (cl && cl.length && !extra.takePhones) {
          const list = cl.map(c => `${c.e164} → «${c.name}»`).join('\n');
          if (confirm(`Το τηλέφωνο ανήκει ήδη σε άλλη καρτέλα:\n\n${list}\n\n`
            + 'Να μεταφερθεί εδώ; Η άλλη καρτέλα μένει, απλώς χάνει αυτόν τον αριθμό.')) {
            return send({takePhones: 1});
          }
          return false;
        }
        toast(err.message || 'Δεν αποθηκεύτηκε', 'err');
        return false;
      }
    };
    send({});
  };

  const del = $('#bcDel', body);
  if (del) {
    del.onclick = async () => {
      if (!confirm(`Διαγραφή της καρτέλας «${K.name}»;\n\nΔεν αναιρείται.`)) { return; }
      try { await api('book_del', {id: K.id}); toast('Διαγράφηκε'); closeDrawer(); R.book(); }
      catch (e2) { toast(e2.message || 'Δεν διαγράφηκε', 'err'); }
    };
  }
  const nadd = $('#bcNadd', body);
  if (nadd) {
    nadd.onclick = async () => {
      const s = $('#bcNs', body).value.trim();
      if (!s) { toast('Γράψε τι έγινε', 'err'); return; }
      try {
        await api('book_note', {book: K.id, summary: s, followup: $('#bcNf', body).value || ''});
        toast('Καταγράφηκε'); bookCard(K.id);
      } catch (e3) { toast(e3.message || 'Δεν καταχωρήθηκε', 'err'); }
    };
  }
}

/* ── ΠΕΔΙΑ ΚΑΤΑΛΟΓΟΥ ────────────────────────────────────────────────────────
   Εδώ είναι η ευελιξία: κάθε εταιρεία κρατά κάτι δικό της — ώρες λειτουργίας,
   κωδικό συνεργάτη, αριθμό άδειας. Αν τα βάζαμε σε στήλες, κάθε νέα απαίτηση
   θα ήταν καινούργια έκδοση του προγράμματος. */
const BF_TYPES = {text: 'Κείμενο', textarea: 'Πολλές γραμμές', number: 'Αριθμός',
                  date: 'Ημερομηνία', select: 'Επιλογή από λίστα', check: 'Ναι/όχι', url: 'Σύνδεσμος'};

R.bookfields = async function () {
  if (!cnpCan('comms.book.edit')) {
    setTop('Πεδία καταλόγου');
    $('#content').innerHTML = cnpDenied({message: 'Χρειάζεται «Τηλεφωνικός κατάλογος → Επεξεργασία»'});
    return;
  }
  setTop('Πεδία καταλόγου', 'Τι επιπλέον κρατάμε σε κάθε καρτέλα — το ορίζεις εσύ, χωρίς προγραμματιστή');
  const c = $('#content');
  cnpSkel(c, '<div class="skel" style="height:320px"></div>');
  const d = await api('book_fields').catch(() => null);
  if (!d) { c.innerHTML = '<div class="card"><div class="card-b mut">Δεν φορτώθηκε.</div></div>'; return; }

  c.innerHTML = `
  <div class="cl-bar">
    <span class="mut" style="font-size:12.5px;flex:1">
      Ό,τι προσθέσεις εδώ εμφανίζεται σε κάθε καρτέλα του καταλόγου.</span>
    <button class="btn btn-p btn-sm" id="bfNew">${I.plus} Νέο πεδίο</button>
  </div>
  <div class="card"><div class="card-b" style="padding:4px 6px 8px">
    ${d.fields.length ? `<div class="bk-list">${d.fields.map(f => `
      <div class="bk-row pick" data-bf="${f.id}">
        <span class="bk-dot" style="background:${f.active ? '#2a9d63' : '#8595ac'}"></span>
        <span class="bk-n"><span class="bk-nt">${esc(f.label)}</span>${
          f.hint ? `<span class="bk-city mut">${esc(f.hint)}</span>` : ''}</span>
        <span class="bk-p">${esc(BF_TYPES[f.type] || f.type)}${f.options ? ` · ${esc(f.options)}` : ''}</span>
        <span class="bk-c">${f.used ? `${f.used} καρτέλες` : '<span class="mut">αχρησιμοποίητο</span>'}</span>
        <span class="bk-l">${f.active ? '' : '<span class="bk-no">ανενεργό</span>'}</span>
      </div>`).join('')}</div>`
      : `<div class="cl-empty">Κανένα δικό σου πεδίο ακόμη — πάτα «Νέο πεδίο».</div>`}
  </div></div>`;

  $('#bfNew').onclick = () => bookField(null);
  $$('[data-bf]').forEach(r => r.onclick = () => bookField(d.fields.find(x => x.id === +r.dataset.bf)));
};

function bookField(f) {
  const ovl = document.createElement('div');
  ovl.className = 'ovl show'; ovl.style.zIndex = 330;
  ovl.innerHTML = `<div class="pal-box" style="margin:9vh auto 0;max-width:470px" onclick="event.stopPropagation()">
    <div style="padding:17px 20px 4px"><b style="font-size:15px">${f ? 'Αλλαγή πεδίου' : 'Νέο πεδίο'}</b>
      ${f && f.used ? `<div class="mut" style="font-size:12px;margin-top:3px">Χρησιμοποιείται σε ${f.used} καρτέλες.</div>` : ''}</div>
    <div style="padding:8px 20px 4px">
      <label class="lbl">Όνομα πεδίου</label>
      <input class="inp" id="bfL" maxlength="80" value="${esc(f ? f.label : '')}" placeholder="π.χ. Ώρες λειτουργίας">
      <label class="lbl" style="margin-top:11px">Τύπος</label>
      <select class="inp" id="bfT">
        ${Object.entries(BF_TYPES).map(([k, l]) => `<option value="${k}" ${f && f.type === k ? 'selected' : ''}>${l}</option>`).join('')}
      </select>
      <div id="bfOptBox" style="margin-top:11px" ${f && f.type === 'select' ? '' : 'hidden'}>
        <label class="lbl">Επιλογές <span class="mut" style="font-weight:400">— χωρισμένες με |</span></label>
        <input class="inp" id="bfO" maxlength="400" value="${esc(f ? f.options : '')}" placeholder="Μικρό|Μεσαίο|Μεγάλο">
      </div>
      <label class="lbl" style="margin-top:11px">Βοήθεια <span class="mut" style="font-weight:400">— προαιρετικά</span></label>
      <input class="inp" id="bfH" maxlength="160" value="${esc(f ? f.hint : '')}">
      <label style="display:flex;gap:7px;align-items:center;margin-top:11px;font-size:12.5px">
        <input type="checkbox" id="bfA" ${!f || f.active ? 'checked' : ''}> ενεργό</label>
      <div style="display:flex;gap:8px;margin-top:16px;align-items:center">
        ${f ? '<button class="btn btn-o" id="bfD" style="color:var(--bad)">Διαγραφή</button>' : ''}
        <span style="flex:1"></span>
        <button class="btn btn-o" id="bfX">Άκυρο</button>
        <button class="btn btn-p" id="bfOk">Αποθήκευση</button>
      </div>
    </div></div>`;
  document.body.appendChild(ovl);
  const kill = () => ovl.remove();
  ovl.onclick = kill; $('#bfX', ovl).onclick = kill;
  $('#bfT', ovl).onchange = e => { $('#bfOptBox', ovl).hidden = e.target.value !== 'select'; };
  $('#bfL', ovl).focus();

  $('#bfOk', ovl).onclick = async e => {
    /* Το e.currentTarget μηδενίζεται μόλις τελειώσει ο handler — και επειδή
       είμαστε async, το catch τρέχει ΜΕΤΑ. Κρατάμε το κουμπί σε μεταβλητή,
       αλλιώς η αποτυχία έριχνε «Cannot set properties of null» και το κουμπί
       έμενε κλειδωμένο για πάντα. */
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await api('book_fields', {save: {id: f ? f.id : 0, label: $('#bfL', ovl).value.trim(),
        key: f ? f.key : '', type: $('#bfT', ovl).value, options: $('#bfO', ovl).value.trim(),
        hint: $('#bfH', ovl).value.trim(), off: !$('#bfA', ovl).checked}});
      toast('Αποθηκεύτηκε'); kill(); R.bookfields();
    } catch (err) { toast(err.message || 'Δεν αποθηκεύτηκε', 'err'); btn.disabled = false; }
  };
  const del = $('#bfD', ovl);
  if (del) {
    del.onclick = async () => {
      /* Η διαγραφή πεδίου παίρνει μαζί ΚΑΙ τις τιμές του σε όλες τις καρτέλες —
         γι' αυτό λέει πόσες, και δεν αναιρείται. */
      if (!confirm(`Διαγραφή του πεδίου «${f.label}»;${f.used ? `\n\nΘα χαθούν οι τιμές του σε ${f.used} καρτέλες.` : ''}\n\nΔεν αναιρείται.`)) { return; }
      try { await api('book_fields', {del: f.id}); toast('Διαγράφηκε'); kill(); R.bookfields(); }
      catch (e2) { toast(e2.message || 'Δεν διαγράφηκε', 'err'); }
    };
  }
}

/* ═══════════════ ΚΙΝΗΣΗ ΠΕΛΑΤΗ ═══════════════
   «Πόσο σας απασχόλησα;» — η ερώτηση που κάνει ο πελάτης, όχι εμείς. Γι' αυτό
   εδώ το διάστημα είναι ελεύθερο (μήνας, τρίμηνο, χρονιά), η ανάλυση είναι ανά
   μήνα και ανά χειριστή, και το αποτέλεσμα βγαίνει σε αρχείο που στέλνεται.

   Δεν αντικαθιστά την ανάλυση της ημερήσιας αναφοράς: εκείνη απαντά «τι έγινε
   χθες», αυτή «τι έγινε φέτος». */
const CC_PRESETS = [
  ['μήνας', () => [new Date().toISOString().slice(0, 8) + '01', window.CNP.today()]],
  ['τρίμηνο', () => { const d = new Date(); d.setMonth(d.getMonth() - 2, 1);
    return [d.toISOString().slice(0, 10), window.CNP.today()]; }],
  ['φέτος', () => [new Date().getFullYear() + '-01-01', window.CNP.today()]],
];

/* Τα πρόσθετα φίλτρα της αναφοράς πελάτη. Κάθε ένα ξέρει μόνο πώς λέγεται και
   τι επιλογές δίνει — η γραμμή τα χτίζει από εδώ, οπότε ένα νέο φίλτρο είναι
   μία γραμμή κώδικα και τίποτα άλλο. */
const CC_F = {
  who:  {label: 'Χειριστής', num: 1, opts: d => [['0', '— όλοι —']]
           .concat((d.people || []).map(p => [String(p.id), p.name]))},
  dir:  {label: 'Κατεύθυνση', opts: () => [['', '— κάθε —'], ['in', 'εισερχόμενες'], ['out', 'εξερχόμενες']]},
  ans:  {label: 'Απάντηση', opts: () => [['', '— κάθε —'], ['yes', 'απαντημένες'],
           ['ai', 'AI ρεσεψιόν'], ['no', 'αναπάντητες']]},
  bill: {label: 'Χρέωση', opts: () => [['', '— κάθε —'], ['none', 'δεν καταγράφηκαν']]
           .concat(Object.entries(CALL_BILL).map(([k, v]) => [k, v[0]]))},
  min:  {label: 'Πάνω από', kind: 'num', num: 1},
};

R.clientcalls = async function (arg) {
  if (!cnpCan('comms.calls')) {
    setTop('Κίνηση πελάτη');
    $('#content').innerHTML = cnpDenied({message: 'Χρειάζεται «Τηλεφωνικό κέντρο → Τηλεφωνική δραστηριότητα»'});
    return;
  }
  setTop('Κίνηση πελάτη', 'Πόσες φορές μας πήρε, πόση ώρα, ποιος τον εξυπηρέτησε');
  const c = $('#content');
  const st = R.clientcalls._s = R.clientcalls._s || {client: 0, book: 0, name: '',
    from: new Date().getFullYear() + '-01-01', to: window.CNP.today(),
    /* Ποια πρόσθετα φίλτρα έχει ανοίξει ο χρήστης και με ποια τιμή. Κρατιούνται
       χωριστά από τις τιμές, γιατί ένα φίλτρο μπορεί να είναι ανοιχτό και κενό
       («Χειριστής: όλοι») — και πρέπει να μείνει στη γραμμή για να το αλλάξει. */
    shown: [], who: 0, dir: '', ans: '', bill: '', min: 0, period: 2};
  Object.keys(CC_F).forEach(k => { if (st[k] && !st.shown.includes(k)) { st.shown.push(k); } });
  /* Από σύνδεσμο: #/clientcalls/c212 ή #/clientcalls/b447 */
  if (arg) {
    const m = String(arg).match(/^([cb])(\d+)$/);
    if (m) { st.client = m[1] === 'c' ? +m[2] : 0; st.book = m[1] === 'b' ? +m[2] : 0; }
  }

  if (!st.client && !st.book) {
    c.innerHTML = `<div class="card"><div class="card-b">
      <div class="cc-pick"><b>Ποιον πελάτη;</b>
        <div class="mut" style="font-size:12.5px;margin:3px 0 10px">
          Ψάξε πελάτη του WHMCS ή οποιαδήποτε επαφή του τηλεφωνικού καταλόγου.</div>
        <input class="inp" id="ccQ" placeholder="Όνομα, επωνυμία ή τηλέφωνο…" autocomplete="off">
        <div id="ccRes"></div></div>
    </div></div>`;
    let t = null;
    $('#ccQ').oninput = e => {
      clearTimeout(t); const v = e.target.value.trim();
      if (v.length < 2) { $('#ccRes').innerHTML = ''; return; }
      t = setTimeout(async () => {
        const r = await api(`book_list&q=${encodeURIComponent(v)}`).catch(() => null);
        const list = ((r && r.items) || []).slice(0, 10);
        $('#ccRes').innerHTML = list.length ? list.map(b => `
          <div class="cn-pick" data-cc="${b.client ? 'c' + b.client : 'b' + b.id}">
            <b>${esc(b.name)}</b>
            <span class="mut">${b.phones.map(p => esc(p.e164)).join(' · ')}${
              b.calls ? ` · ${b.calls} κλήσεις` : ''}</span></div>`).join('')
          : '<div class="mut" style="padding:8px 2px;font-size:12.5px">Κανένα αποτέλεσμα.</div>';
        $$('.cn-pick').forEach(el => el.onclick = () => {
          const m2 = el.dataset.cc.match(/^([cb])(\d+)$/);
          st.client = m2[1] === 'c' ? +m2[2] : 0; st.book = m2[1] === 'b' ? +m2[2] : 0;
          R.clientcalls();
        });
      }, 300);
    };
    $('#ccQ').focus();
    return;
  }

  cnpSkel(c, '<div class="skel" style="height:90px;margin-bottom:14px"></div><div class="skel" style="height:420px"></div>');
  const who = st.client ? 'client=' + st.client : 'book=' + st.book;
  const fq = Object.keys(CC_F).filter(k => st[k] !== '' && st[k] !== 0)
    .map(k => `&${k}=${encodeURIComponent(st[k])}`).join('');
  const d = await api(`client_calls&${who}&from=${st.from}&to=${st.to}${fq}`).catch(() => null);
  if (!d) { c.innerHTML = '<div class="card"><div class="card-b mut">Δεν φορτώθηκε.</div></div>'; return; }
  R.clientcalls._d = d;
  const t = d.totals;
  const maxM = Math.max(1, ...d.months.map(m => m.talk));
  const maxA = Math.max(1, ...d.admins.map(a => a.talk));
  const mName = ym => { const [y, m] = ym.split('-');
    return ['Ιαν','Φεβ','Μαρ','Απρ','Μάι','Ιούν','Ιούλ','Αύγ','Σεπ','Οκτ','Νοέ','Δεκ'][+m - 1] + ' ' + y.slice(2); };

  c.innerHTML = `
  ${/* ΜΙΑ ΣΕΙΡΑ, ΠΡΟΟΔΕΥΤΙΚΑ.
       Πριν ήταν τέσσερις σειρές — κουμπί, ημερομηνία, «έως», ημερομηνία,
       προεπιλογές — και έσπρωχναν όλη την αναφορά προς τα κάτω. Τώρα φαίνονται
       μόνο τα δύο που χρειάζονται πάντα (ποιος, πότε) και ό,τι άλλο θέλεις το
       προσθέτεις ΣΤΗΝ ΙΔΙΑ γραμμή με το «+ φίλτρο». Ό,τι δεν χρησιμοποιείς δεν
       πιάνει χώρο. */''}
  <div class="fbar">
    <button class="fchip fchip-who" id="ccBack" title="Αλλαγή πελάτη">
      ${I.user || '👤'} <b>${esc(d.name)}</b> <span class="fchip-x">✕</span></button>

    <label class="fchip"><span class="fchip-l">Περίοδος</span>
      <select class="fchip-s" id="ccPer">
        ${CC_PRESETS.map((p, i) => `<option value="${i}" ${st.period === i ? 'selected' : ''}>${p[0]}</option>`).join('')}
        <option value="x" ${st.period === 'x' ? 'selected' : ''}>προσαρμοσμένη…</option>
      </select></label>
    ${st.period === 'x' ? `<label class="fchip"><span class="fchip-l">Από</span>
      <input type="date" class="fchip-s" id="ccF" value="${st.from}"></label>
    <label class="fchip"><span class="fchip-l">Έως</span>
      <input type="date" class="fchip-s" id="ccT" value="${st.to}"></label>` : ''}

    ${st.shown.map(k => { const F = CC_F[k]; return fChip(F.label,
        F.kind === 'num'
          ? `<input type="number" class="fchip-s" data-fk="${k}" min="0" max="600" value="${st[k] || ''}" style="width:52px"><span class="fchip-u">λεπτά</span>`
          : fSel(k, F.opts(d), st[k]), !!st[k], k); }).join('')}
    ${fAdd(CC_F, st.shown)}

    <span class="fbar-sp"></span>
    <button class="fchip" id="ccCsv">${I.download || '⭳'} CSV</button>
    <button class="fchip" id="ccPrint">Εκτύπωση</button>
  </div>

  <div class="card cc-head"><div class="card-b">
    <div style="display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap">
      <div style="flex:1;min-width:220px">
        <b style="font-size:16px;color:var(--ink)">${esc(d.name)}</b>
        <div class="mut" style="font-size:12px;margin-top:3px">
          ${esc(d.from)} → ${esc(d.to)}${t.firstAt
            ? ` · πρώτη επαφή ${esc(String(t.firstAt).slice(0, 10))}, τελευταία ${esc(String(t.lastAt).slice(0, 10))}` : ''}</div>
        ${d.numbers.length ? `<div class="mut" style="font-size:11.5px;margin-top:4px">
          Τηλέφωνα: ${d.numbers.slice(0, 6).map(esc).join(' · ')}${d.numbers.length > 6 ? ` +${d.numbers.length - 6}` : ''}</div>` : ''}
      </div>
      ${d.client ? `<a class="btn-s" href="#/client360/${d.client}">Καρτέλα πελάτη</a>` : ''}
    </div>
  </div></div>

  <div class="cl-tiles">
    <div class="su-stat"><div><div class="n">${t.calls}</div><div class="l">κλήσεις</div></div></div>
    <div class="su-stat"><div><div class="n" style="color:var(--brand)">${callHm(t.talk)}</div>
      <div class="l">συνολικός χρόνος</div></div></div>
    <div class="su-stat"><div><div class="n">${t.in} / ${t.out}</div><div class="l">εισερχόμενες / εξερχόμενες</div></div></div>
    <div class="su-stat"><div><div class="n" style="color:${t.missed ? 'var(--bad)' : ''}">${t.missed}</div>
      <div class="l">αναπάντητες</div></div></div>
    <div class="su-stat"><div><div class="n" style="color:var(--ok)">${callHm(t.billable)}</div>
      <div class="l">χρεώσιμος χρόνος</div></div></div>
  </div>

  <div class="cl-cols">
    <div class="card"><div class="card-h">${I.users} Ποιος τον εξυπηρέτησε</div>
      <div class="card-b">${d.admins.length ? d.admins.map(a => `
        <div class="cl-agg"><span class="cl-an"><span class="cl-ant">${esc(a.name)}</span></span>
          <span class="cl-ab"><i style="width:${Math.round(a.talk / maxA * 100)}%"></i></span>
          <span class="cl-av">${a.calls} · <b>${callHm(a.talk)}</b>${
            a.missed ? ` · <span style="color:var(--bad)">${a.missed} χαμ.</span>` : ''}</span>
        </div>`).join('') : '<div class="mut" style="font-size:12.5px">—</div>'}</div></div>

    <div class="card"><div class="card-h">${I.chart || I.clock} Ανά μήνα</div>
      <div class="card-b">${d.months.length ? d.months.map(m => `
        <div class="cl-agg"><span class="cl-an"><span class="cl-ant">${mName(m.ym)}</span></span>
          <span class="cl-ab"><i style="width:${Math.round(m.talk / maxM * 100)}%;background:#7b5cd6"></i></span>
          <span class="cl-av">${m.calls} · <b>${callHm(m.talk)}</b></span>
        </div>`).join('') : '<div class="mut" style="font-size:12.5px">—</div>'}</div></div>
  </div>

  ${d.cats.length ? `<div class="card"><div class="card-h">${I.tree} Τι ζητούσε
    <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">από ${t.logged} καταγεγραμμένες κλήσεις</span></div>
    <div class="card-b"><div class="cc-cats">${d.cats.map(k => `
      <div class="cc-cat"><b>${esc(CALL_CAT[k.key] || k.key)}</b>
        <span class="mut">${k.calls} · ${callHm(k.talk)}</span></div>`).join('')}</div></div></div>` : ''}

  <div class="card"><div class="card-h">${I.phone} Οι κλήσεις
    <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">${
      d.shown < t.calls ? `οι ${d.shown} πιο πρόσφατες από ${t.calls}` : `${d.shown} κλήσεις`}</span></div>
    <div class="card-b" style="padding:4px 6px 8px">
      ${d.items.length ? `<div class="cl-list">${d.items.map(x => `
        <div class="cl-row${x.logged ? ' done' : ''}" data-ccall="${x.id}">
          <span class="cl-d ${x.dir}">${x.dir === 'out' ? '↗' : '↙'}</span>
          <span class="cl-t">${esc(String(x.at).slice(0, 16).replace('T', ' ').slice(5))}</span>
          <span class="cl-who">${esc(x.admin || '—')}</span>
          <span class="cl-dur">${callDur(x)}</span>
          <span class="cl-sum">${x.summary ? esc(x.summary) : (d.canLog ? '<span class="cl-todo">κατέγραψε</span>' : '')}</span>
          <span class="cl-bill">${x.bill && CALL_BILL[x.bill]
            ? `<span class="cl-b" style="--bc:${CALL_BILL[x.bill][1]}">${CALL_BILL[x.bill][0]}</span>` : ''}</span>
        </div>`).join('')}</div>`
        : '<div class="cl-empty">Καμία κλήση σε αυτό το διάστημα.</div>'}
    </div></div>`;

  $('#ccBack').onclick = () => { st.client = 0; st.book = 0; R.clientcalls(); };
  $('#ccPer').onchange = e => {
    const v = e.target.value;
    if (v === 'x') { st.period = 'x'; }
    else { st.period = +v; const [f, to] = CC_PRESETS[+v][1](); st.from = f; st.to = to; }
    R.clientcalls();
  };
  { const f1 = $('#ccF'); if (f1) { f1.onchange = e => { st.from = e.target.value; R.clientcalls(); }; } }
  { const t1 = $('#ccT'); if (t1) { t1.onchange = e => { st.to = e.target.value; R.clientcalls(); }; } }

  fWire(st, CC_F, () => R.clientcalls());
  $$('[data-ccall]').forEach(r => r.onclick = () =>
    callNote(d.items.find(x => x.id === +r.dataset.ccall), d));
  $('#ccPrint').onclick = () => window.print();
  $('#ccCsv').onclick = () => {
    /* Το αρχείο φεύγει προς τον πελάτη — γι' αυτό επικεφαλίδες στα ελληνικά,
       ώρες σε λεπτά (όχι δευτερόλεπτα) και ημερομηνίες όπως τις διαβάζει
       άνθρωπος, όχι όπως τις αποθηκεύει η βάση. */
    const q = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const rows = [['Ημερομηνία', 'Ώρα', 'Κατεύθυνση', 'Αριθμός', 'Χειριστής',
      'Διάρκεια (λεπτά)', 'Απαντήθηκε', 'Τι έγινε', 'Χρέωση'].map(q).join(';')];
    d.items.slice().reverse().forEach(x => rows.push([
      String(x.at).slice(0, 10), String(x.at).slice(11, 16),
      x.dir === 'out' ? 'Εξερχόμενη' : 'Εισερχόμενη', x.other, x.admin,
      (x.talk / 60).toFixed(1).replace('.', ','), x.handled === 'ai' ? 'AI ρεσεψιόν' : x.answered ? 'Ναι' : 'Όχι',
      x.summary, (CALL_BILL[x.bill] || [''])[0]].map(q).join(';')));
    rows.push('');
    rows.push([q('ΣΥΝΟΛΟ'), q(t.calls + ' κλήσεις'), q((t.talk / 60).toFixed(1).replace('.', ',') + ' λεπτά')].join(';'));
    /* BOM, αλλιώς το Excel διαβάζει τα ελληνικά ως σύμβολα. */
    const blob = new Blob(['﻿' + rows.join('\r\n')], {type: 'text/csv;charset=utf-8'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `κινηση-${d.name.replace(/[^\wΑ-Ωα-ωά-ώ]+/g, '-').slice(0, 40)}-${d.from}_${d.to}.csv`;
    a.click(); URL.revokeObjectURL(a.href);
  };
};

/* ═══════════ ΔΡΟΜΟΛΟΓΗΣΗ ΚΛΗΣΕΩΝ ═══════════
   Η ερώτηση που απαντά: αν το κέντρο αποφάσιζε μόνο του, με βάση τον κατάλογο,
   πού θα έστελνε κάθε κλήση — και είναι ο κατάλογος αρκετά γεμάτος για να το
   αφήσουμε; Στάδιο 1 = σκιώδες: μόνο καταγραφή, καμία δρομολόγηση. */
const RT_DEC = {queue: ['κατευθείαν σε ουρά', '#16a26a'], ai: ['ρεσεψιόν', '#8595ac'],
  ai_nocover: ['ρεσεψιόν (χωρίς κάλυψη)', '#e0a020'], drop: ['απόρριψη', '#e2515f']};
R.route = async function () {
  if (!cnpCan('comms.route')) {
    setTop('Δρομολόγηση κλήσεων');
    $('#content').innerHTML = cnpDenied({message: 'Χρειάζεται «Τηλεφωνικό κέντρο → Δρομολόγηση κλήσεων»'});
    return;
  }
  setTop('Δρομολόγηση κλήσεων', 'Τι θα αποφάσιζε το κέντρο για κάθε γνωστό πελάτη — και γιατί');
  const c = $('#content');
  const st = R.route._s = R.route._s || {days: 14, only: ''};
  cnpSkel(c, '<div class="skel" style="height:120px;margin-bottom:14px"></div><div class="skel" style="height:400px"></div>');
  const d = await api('route_overview&days=' + st.days).catch(() => null);
  if (!d) { c.innerHTML = '<div class="card"><div class="card-b mut">Δεν φορτώθηκε.</div></div>'; return; }
  const B = d.book, A = d.agg || {};
  const tot = Object.values(A).reduce((s, n) => s + n, 0);
  const items = st.only ? d.items.filter(x => x.decision === st.only) : d.items;
  const chip = (k, l, n) => `<button class="kb-chip${st.only === k ? ' on' : ''}" data-ronly="${k}">${l} <b>${n}</b></button>`;

  c.innerHTML = `
  <div class="fbar">
    ${fChip('Διάστημα', fSel('days', [7, 14, 30, 60].map(n => [String(n), n + ' ημέρες']),
      String(st.days)), false, '')}
    <span class="fbar-sp"></span>
    <span class="pbx-mode ${esc(d.mode)}" style="margin:0">${esc(d.modeLabel)}</span>
    <span class="fbar-note">${d.live ? 'ΖΩΝΤΑΝΗ δρομολόγηση'
      : 'ΣΚΙΩΔΕΣ στάδιο — μόνο καταγραφή, οι κλήσεις πάνε όπως και πριν'}</span>
  </div>
  <div class="fchips">
    ${chip('', 'όλες', tot)}${Object.entries(RT_DEC).map(([k, v]) => A[k] ? chip(k, v[0], A[k]) : '').join('')}
  </div>
  <div class="card"><div class="card-b">
    <div class="su-tiles">
      ${[[B.total, 'καρτέλες στον κατάλογο', '#8595ac', I.users || I.list], [B.covered, 'καλύπτονται από υποστήριξη', '#16a26a', I.check || I.zap],
         [B.nocover, 'δεν καλύπτονται', '#e0a020', I.alert || I.zap], [B.unknown, 'δεν έχει σημειωθεί κάλυψη', '#8595ac', I.help || I.eye || I.zap],
         [B.withProducts, 'με προϊόντα σημειωμένα', '#0090dd', I.tree || I.gear]].map(([n, l, col, ic]) =>
        `<div class="su-stat"><div class="ic" style="background:${col}1a;color:${col}">${ic || ''}</div><div><div class="n">${n}</div><div class="l">${l}</div></div></div>`).join('')}
    </div>
  </div></div>

  <div class="card"><div class="card-h">${I.list || I.doc} Τι θα αποφάσιζε — τελευταίες ${d.days} ημέρες
    <span class="mut" style="font-weight:400;font-size:11.5px;margin-left:auto">${tot} εισερχόμενες</span></div>
    <div class="card-b">
      ${items.length ? `<div class="rt-list">${items.map(x => { const dc = RT_DEC[x.decision] || RT_DEC.ai; return `
        <div class="rt-row">
          <span class="rt-at mut">${esc(String(x.at).slice(5, 16))}</span>
          <span class="rt-who">${x.book ? `<a href="#" data-rbook="${x.book}"><b>${esc(x.name)}</b></a><span class="mut">${esc(x.e164)}</span>` : `<b>${esc(x.e164 || 'ανώνυμος')}</b><span class="mut">άγνωστος</span>`}</span>
          <span class="rt-dec" style="color:${dc[1]}">${x.decision === 'queue' ? '→ ' + esc(x.dnName) : dc[0]}</span>
          <span class="rt-why mut">${esc(x.reason)}</span>
        </div>`; }).join('')}</div>` : '<div class="mut" style="font-size:12.5px">Καμία καταγραφή ακόμη. Γεμίζει με κάθε εισερχόμενη κλήση.</div>'}
    </div></div>

  <div class="card"><div class="card-h">${I.alert} Κενά του καταλόγου
    <span class="mut" style="font-weight:400;font-size:11.5px;margin-left:auto">επαφές που ΚΑΛΟΥΝ (90 ημέρες) χωρίς κάλυψη ή προϊόντα — ξεκίνα από αυτές</span></div>
    <div class="card-b">
      ${d.gaps.length ? `<div class="rt-list">${d.gaps.map(g => `
        <div class="rt-row">
          <span class="rt-at mut">${esc(String(g.last || '').slice(5, 16))}</span>
          <span class="rt-who"><a href="#" data-rbook="${g.id}"><b>${esc(g.name)}</b></a><span class="mut">${g.calls} κλήσεις</span></span>
          <span class="rt-dec mut">${g.cover === '' ? 'κάλυψη;' : (g.cover === '1' ? 'καλύπτεται' : 'δεν καλύπτεται')}</span>
          <span class="rt-why mut">${g.products.length ? g.products.join(', ') : 'χωρίς προϊόντα'}</span>
        </div>`).join('')}</div>` : '<div class="mut" style="font-size:12.5px">Όλες οι επαφές που καλούν έχουν κάλυψη και προϊόντα.</div>'}
    </div></div>

  <div class="card"><div class="card-h">${I.tree || I.gear} Προϊόν → ουρά</div>
    <div class="card-b"><div class="rt-list">${d.products.map(p => `<div class="rt-row">
      <span class="rt-who"><b>${esc(p.label)}</b></span>
      <span class="rt-dec">→ ${esc(p.queue)}</span></div>`).join('')}</div>
      <div class="mut" style="font-size:11.5px;margin-top:8px">Η σειρά των συνεργατών ορίζεται στη Δομή κέντρου (Διασύνδεση 3CX).</div>
    </div></div>`;

  { const rd = $('[data-fk="days"]'); if (rd) { rd.onchange = e => { st.days = +e.target.value; R.route(); }; } }
  $$('[data-ronly]').forEach(b => b.onclick = () => { st.only = b.dataset.ronly; R.route(); });
  $$('[data-rbook]').forEach(a => a.onclick = e => { e.preventDefault(); bookCard(+a.dataset.rbook); });
};

/* ═════════ ☎ Καταγραφές κλήσεων (22/9/2026) ═════════
   Άλλο πράγμα «χτύπησε το τηλέφωνο» (Τηλεφωνική δραστηριότητα, CDR του 3CX),
   άλλο «να τι είπαμε». Εδώ ζουν ΜΟΝΟ όσα έγραψε άνθρωπος — και η οθόνη ρωτά
   ένα πράγμα: ποια κλήση ΔΕΝ έχει συνέχεια πουθενά; */
R.calllog = async function () {
  setTop('\u039a\u03b1\u03c4\u03b1\u03b3\u03c1\u03b1\u03c6\u03ad\u03c2 \u03ba\u03bb\u03ae\u03c3\u03b5\u03c9\u03bd', '\u03a4\u03b9 \u03bc\u03b1\u03c2 \u03b6\u03ae\u03c4\u03b7\u03c3\u03b1\u03bd \u03c3\u03c4\u03bf \u03c4\u03b7\u03bb\u03ad\u03c6\u03c9\u03bd\u03bf, \u03c4\u03b9 \u03b1\u03c0\u03b1\u03bd\u03c4\u03ae\u03c3\u03b1\u03bc\u03b5, \u03c4\u03b9 \u03ad\u03bc\u03b5\u03b9\u03bd\u03b5 \u03b1\u03bd\u03bf\u03b9\u03c7\u03c4\u03cc');
  if (!cnpCan('support.calllog')) { cnpDenied('\u03a5\u03c0\u03bf\u03c3\u03c4\u03ae\u03c1\u03b9\u03be\u03b7 \u2192 \u039a\u03b1\u03c4\u03b1\u03b3\u03c1\u03b1\u03c6\u03ad\u03c2 \u03ba\u03bb\u03ae\u03c3\u03b5\u03c9\u03bd'); return; }
  const c = $('#content');
  const f = R.calllog._f = R.calllog._f || {view: 'all', q: '', admin: 0,
    from: new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10), to: new Date().toISOString().slice(0, 10)};
  const {cnpKpis, cnpPeopleBar, adminIni, tShort, fmtMin, openTask, go, cnpDialog} = window.CNP;

  c.innerHTML = `<div class="fbar">
    ${fChip('\u0391\u03bd\u03b1\u03b6\u03ae\u03c4\u03b7\u03c3\u03b7', `<input class="fchip-s" id="clQ" value="${esc(f.q)}" placeholder="\u03c0\u03b5\u03c1\u03af\u03bb\u03b7\u03c8\u03b7, \u03cc\u03bd\u03bf\u03bc\u03b1, \u03c4\u03b7\u03bb\u03ad\u03c6\u03c9\u03bd\u03bf\u2026" style="width:230px">`, !!f.q, '')}
    ${fChip('\u0391\u03c0\u03cc', `<input class="fchip-s" id="clFrom" type="date" value="${esc(f.from)}">`, false, '')}
    ${fChip('\u0388\u03c9\u03c2', `<input class="fchip-s" id="clTo" type="date" value="${esc(f.to)}">`, false, '')}
    <span class="fbar-sp"></span>
    <button class="fchip fchip-go" id="clNew">${I.plus} \u039a\u03b1\u03c4\u03b1\u03b3\u03c1\u03b1\u03c6\u03ae \u03ba\u03bb\u03ae\u03c3\u03b7\u03c2</button>
  </div>
  <div id="clDash"></div>
  <div id="clPend"></div>
  <div id="clRes"><div class="skel" style="height:260px"></div></div>`;

  clPending();

  const d = await api(`calllog&from=${f.from}&to=${f.to}&view=${f.view}&admin=${f.admin}&q=${encodeURIComponent(f.q)}`)
    .catch(e => ({err: e.message}));
  if (!d || d.err) { $('#clRes').innerHTML = `<div class="card"><div class="card-b mut">${esc((d && d.err) || '\u0394\u03b5\u03bd \u03c6\u03cc\u03c1\u03c4\u03c9\u03c3\u03b5.')}</div></div>`; return; }
  const cn = d.counts || {};

  /* Τα νούμερα ΕΙΝΑΙ τα φίλτρα (κανόνας §8β του UI-STANDARD). */
  const dash = `<div class="dbar">${cnpKpis([
    {n: cn.total || 0, label: '\u03ba\u03b1\u03c4\u03b1\u03b3\u03c1\u03b1\u03c6\u03ad\u03c2', tip: '\u038c\u03c3\u03b5\u03c2 \u03ba\u03bb\u03ae\u03c3\u03b5\u03b9\u03c2 \u03ba\u03b1\u03c4\u03b1\u03b3\u03c1\u03ac\u03c6\u03b7\u03ba\u03b1\u03bd \u03c3\u03c4\u03bf \u03b4\u03b9\u03ac\u03c3\u03c4\u03b7\u03bc\u03b1', act: 'all', on: f.view === 'all' && !f.admin},
    {n: fmtMin(cn.mins || 0), label: '\u03c7\u03c1\u03cc\u03bd\u03bf\u03c2<br>\u03c3\u03c4\u03bf \u03c4\u03b7\u03bb\u03ad\u03c6\u03c9\u03bd\u03bf', tip: '\u03a3\u03cd\u03bd\u03bf\u03bb\u03bf \u03bb\u03b5\u03c0\u03c4\u03ce\u03bd \u03cc\u03c0\u03c9\u03c2 \u03c4\u03b1 \u03b4\u03ae\u03bb\u03c9\u03c3\u03b1\u03bd \u03bf\u03b9 \u03c7\u03b5\u03b9\u03c1\u03b9\u03c3\u03c4\u03ad\u03c2'},
    {n: cn.followup || 0, label: 'follow-up<br>\u03b5\u03ba\u03ba\u03c1\u03b5\u03bc\u03bf\u03cd\u03bd', color: cn.followup ? 'var(--warn)' : null,
      tip: '\u039a\u03bb\u03ae\u03c3\u03b5\u03b9\u03c2 \u03bc\u03b5 \u03c5\u03c0\u03cc\u03c3\u03c7\u03b5\u03c3\u03b7 \u03b5\u03c0\u03b1\u03bd\u03b5\u03c0\u03b9\u03ba\u03bf\u03b9\u03bd\u03c9\u03bd\u03af\u03b1\u03c2 \u03c0\u03bf\u03c5 \u03b4\u03b5\u03bd \u03ad\u03ba\u03bb\u03b5\u03b9\u03c3\u03b5', act: 'followup', on: f.view === 'followup'},
    {n: cn.loose || 0, label: '\u03c7\u03c9\u03c1\u03af\u03c2<br>\u03c3\u03c5\u03bd\u03ad\u03c7\u03b5\u03b9\u03b1', color: cn.loose ? 'var(--bad)' : 'var(--ok)',
      tip: '\u039a\u03b1\u03bc\u03af\u03b1 \u03b5\u03c1\u03b3\u03b1\u03c3\u03af\u03b1, \u03ba\u03b1\u03bd\u03ad\u03bd\u03b1 ticket, \u03ba\u03b1\u03bd\u03ad\u03bd\u03b1 follow-up \u2014 \u03b1\u03c5\u03c4\u03ad\u03c2 \u03c7\u03ac\u03bd\u03bf\u03bd\u03c4\u03b1\u03b9', act: 'loose', on: f.view === 'loose'},
    {n: cn.mine || 0, label: '\u03b4\u03b9\u03ba\u03ad\u03c2<br>\u03bc\u03bf\u03c5', tip: '\u038c\u03c3\u03b5\u03c2 \u03ba\u03b1\u03c4\u03ad\u03b3\u03c1\u03b1\u03c8\u03b5\u03c2 \u03b5\u03c3\u03cd', act: 'mine', on: f.view === 'mine'},
  ])}</div>`;

  /* Ποιος κατέγραψε πόσες — κλικ φιλτράρει. */
  const peep = (d.byWho || []).map(w => ({id: w.id, name: w.name, ini: adminIni(w.id), color: '#0090dd',
    status: 'log', label: w.n + ' \u03ba\u03bb\u03ae\u03c3\u03b5\u03b9\u03c2', sel: f.admin === w.id, n: w.n, mins: w.mins}));
  const pbar = cnpPeopleBar(peep, {attr: 'cladm', title: '\u03a0\u03bf\u03b9\u03bf\u03c2 \u03ba\u03b1\u03c4\u03ad\u03b3\u03c1\u03b1\u03c8\u03b5',
    hint: (d.byWho || []).length + ' \u03c7\u03b5\u03b9\u03c1\u03b9\u03c3\u03c4\u03ad\u03c2' + (f.admin ? ' \u00b7 \u03c6\u03af\u03bb\u03c4\u03c1\u03bf \u03b5\u03bd\u03b5\u03c1\u03b3\u03cc' : ''),
    badge: x => String(x.n), tip: x => x.name + ' \u2014 ' + x.n + ' \u03ba\u03bb\u03ae\u03c3\u03b5\u03b9\u03c2 \u00b7 ' + fmtMin(x.mins),
    right: f.admin ? '<button class="btn btn-sm btn-o" id="clAdmX">\u2715 \u03cc\u03bb\u03bf\u03b9</button>' : ''});
  $('#clDash').innerHTML = dash + pbar;

  const dirIco = x => x === 'out' ? '\u2197' : '\u2199';
  const row = r => `<div class="cl-row" data-cl="${r.id}">
    <span class="cl-t">${esc(tShort(r.at))}</span>
    <span class="cl-d" title="${r.dir === 'out' ? '\u0395\u03be\u03b5\u03c1\u03c7\u03cc\u03bc\u03b5\u03bd\u03b7' : '\u0395\u03b9\u03c3\u03b5\u03c1\u03c7\u03cc\u03bc\u03b5\u03bd\u03b7'}">${dirIco(r.dir)}</span>
    <span class="cl-w"><b>${esc(r.who)}</b>${r.phone ? `<span class="mut"> \u00b7 ${esc(r.phone)}</span>` : ''}</span>
    <span class="cl-s">${esc(r.summary)}</span>
    <span class="cl-m">${esc(fmtMin(r.minutes))}</span>
    <span class="cl-by" title="${esc(r.byName)}">${esc(adminIni(r.by))}</span>
    <span class="cl-lnk">
      ${r.task ? `<span class="pill pill-mut" title="\u0386\u03bd\u03bf\u03b9\u03be\u03b5 \u03b5\u03c1\u03b3\u03b1\u03c3\u03af\u03b1">#${r.task}</span>` : ''}
      ${r.ticket ? `<span class="pill pill-info" title="\u0386\u03bd\u03bf\u03b9\u03be\u03b5 ticket">ticket</span>` : ''}
      ${r.followup && !r.followupDone ? `<span class="pill ${r.followupLate ? 'pill-bad' : 'pill-warn'}" title="\u0395\u03c0\u03b1\u03bd\u03b5\u03c0\u03b9\u03ba\u03bf\u03b9\u03bd\u03c9\u03bd\u03af\u03b1">\u21bb ${esc(dShort(r.followup))}</span>` : ''}
      ${!r.task && !r.ticket && (!r.followup || r.followupDone) ? '<span class="pill pill-warn" title="\u039a\u03b1\u03bc\u03af\u03b1 \u03c3\u03c5\u03bd\u03ad\u03c7\u03b5\u03b9\u03b1">\u03be\u03b5\u03ba\u03c1\u03ad\u03bc\u03b1\u03c3\u03c4\u03b7</span>' : ''}
    </span></div>`;

  $('#clRes').innerHTML = d.rows.length
    ? `<div class="card"><div class="card-b" style="padding:4px 8px">${d.rows.map(row).join('')}</div></div>`
    : `<div class="card"><div class="empty" style="padding:44px 16px"><div class="big">\u260e</div>
        <b style="color:var(--ink)">\u039a\u03b1\u03bc\u03af\u03b1 \u03ba\u03b1\u03c4\u03b1\u03b3\u03c1\u03b1\u03c6\u03ae \u03b5\u03b4\u03ce</b>
        <div class="mut" style="font-size:12.5px;margin-top:6px">\u0391\u03bb\u03bb\u03ac\u03be\u03b5\u03b9\u03c2 \u03b4\u03b9\u03ac\u03c3\u03c4\u03b7\u03bc\u03b1 \u03ae \u03c0\u03ac\u03c4\u03b1 \u00ab\u039a\u03b1\u03c4\u03b1\u03b3\u03c1\u03b1\u03c6\u03ae \u03ba\u03bb\u03ae\u03c3\u03b7\u03c2\u00bb.</div></div></div>`;

  $$('#clDash [data-dkact]').forEach(b => b.onclick = () => { f.view = b.dataset.dkact; f.admin = 0; R.calllog(); });
  $$('#clDash [data-cladm]').forEach(b => b.onclick = () => { const id = +b.dataset.cladm; f.admin = f.admin === id ? 0 : id; R.calllog(); });
  { const x = $('#clAdmX'); if (x) { x.onclick = e => { e.stopPropagation(); f.admin = 0; R.calllog(); }; } }
  $$('#clRes [data-cl]').forEach(r => r.onclick = () => clOpen(d.rows.find(x => x.id === +r.dataset.cl), d.canEdit));
  cnpSearch('clQ', v => { f.q = v; return R.calllog(); }, 350);
  { const a = $('#clFrom'), b = $('#clTo');
    if (a) { a.onchange = () => { f.from = a.value; R.calllog(); }; }
    if (b) { b.onchange = () => { f.to = b.value; R.calllog(); }; } }
  $('#clNew').onclick = () => window.CNP.quickCall && window.CNP.quickCall();
};

/** Η καρτέλα μιας κλήσης: όλο το κείμενο, οι συνδέσεις, και διόρθωση. */
async function clOpen(r, canEdit) {
  if (!r) { return; }
  const {cnpDialog, tShort, dShort, fmtMin, openTask, go, toast} = window.CNP;
  const ovl = document.createElement('div');
  ovl.className = 'ovl ovl-keep show';
  ovl.style.zIndex = 300;
  const mine = r.by === S.boot.me.id;
  const editable = canEdit || mine;
  ovl.innerHTML = `<div class="pal-box qr-box">
    <div class="qr-h"><span class="qr-ic">\u260e</span>
      <div class="qr-hn"><b>${esc(r.who)}</b>
        <span class="mut">${esc(tShort(r.at))} \u00b7 ${esc(fmtMin(r.minutes))} \u00b7 ${r.dir === 'out' ? '\u03b5\u03be\u03b5\u03c1\u03c7\u03cc\u03bc\u03b5\u03bd\u03b7' : '\u03b5\u03b9\u03c3\u03b5\u03c1\u03c7\u03cc\u03bc\u03b5\u03bd\u03b7'} \u00b7 ${esc(r.byName)}${r.phone ? ' \u00b7 ' + esc(r.phone) : ''}</span></div>
      <button class="btn btn-sm btn-o qr-x">\u2715</button></div>
    <div class="qr-body">
      <div class="qr-q">${esc(r.summary)}</div>
      ${r.detail ? `<div class="cl-detail">${esc(r.detail)}</div>` : ''}
      ${r.followup ? `<div class="cl-fup ${r.followupDone ? 'ok' : r.followupLate ? 'bad' : 'warn'}">
        \u21bb \u0395\u03c0\u03b1\u03bd\u03b5\u03c0\u03b9\u03ba\u03bf\u03b9\u03bd\u03c9\u03bd\u03af\u03b1 ${esc(dShort(r.followup))}${r.followupDone ? ' \u2014 \u03ad\u03b3\u03b9\u03bd\u03b5' : r.followupLate ? ' \u2014 \u03ad\u03c7\u03b5\u03b9 \u03c0\u03b5\u03c1\u03ac\u03c3\u03b5\u03b9' : ''}${r.followupNote ? ' \u00b7 ' + esc(r.followupNote) : ''}</div>` : ''}
    </div>
    <div class="qr-a"><div class="qr-btns">
      ${r.clientId ? `<button class="btn btn-sm btn-o" id="clCli">\u03a0\u03b5\u03bb\u03ac\u03c4\u03b7\u03c2</button>` : ''}
      ${editable ? `<button class="btn btn-sm btn-o" id="clWho">${r.clientId ? 'Αλλαγή πελάτη' : 'Ποιος ήταν;'}</button>` : ''}
      ${r.task ? `<button class="btn btn-sm btn-o" id="clTask">\u0395\u03c1\u03b3\u03b1\u03c3\u03af\u03b1 #${r.task}</button>` : ''}
      ${r.ticket ? `<button class="btn btn-sm btn-o" id="clTk">Ticket</button>` : ''}
      <span style="flex:1"></span>
      ${r.followup && !r.followupDone ? '<button class="btn btn-sm btn-ok" id="clFupOk">\u2714 \u0388\u03b3\u03b9\u03bd\u03b5</button>' : ''}
      ${editable ? '<button class="btn btn-sm btn-p" id="clEdit">\u0394\u03b9\u03cc\u03c1\u03b8\u03c9\u03c3\u03b7</button>' : ''}
    </div></div></div>`;
  document.body.appendChild(ovl);
  const close = () => { ovl.remove(); document.removeEventListener('keydown', onK, true); };
  const onK = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  setTimeout(() => document.addEventListener('keydown', onK, true), 0);
  ovl.onclick = e => { if (e.target === ovl) { close(); } };
  ovl.querySelector('.qr-x').onclick = close;
  const b = id => ovl.querySelector(id);
  if (b('#clCli')) { b('#clCli').onclick = () => { close(); go('client360', r.clientId); }; }
  if (b('#clTask')) { b('#clTask').onclick = () => { close(); openTask(r.task); }; }
  if (b('#clTk')) { b('#clTk').onclick = () => { close(); window.CNP.openTicketQuick(r.ticket); }; }
  if (b('#clFupOk')) { b('#clFupOk').onclick = async () => {
    const x = await api('calllog_save', {id: r.id, followup_done: 1}).catch(e => ({err: e.message}));
    if (x && x.err) { toast(x.err, true); return; }
    toast('\u0397 \u03b5\u03c0\u03b1\u03bd\u03b5\u03c0\u03b9\u03ba\u03bf\u03b9\u03bd\u03c9\u03bd\u03af\u03b1 \u03ba\u03bb\u03b5\u03af\u03c3\u03c4\u03b7\u03ba\u03b5'); close(); R.calllog(); }; }
  /* ΠΟΙΟΣ ΗΤΑΝ. Οι καταγραφές γίνονται πάνω στην ώρα και κρατούν μόνο τον
     αριθμό — κανείς δεν σταματά να ψάξει πελάτη ενώ μιλάει. Χωρίς αυτό η κλήση
     έμενε για πάντα «+30694…» και δεν μετρούσε ποτέ στο ιστορικό του πελάτη. */
  if (b('#clWho')) { b('#clWho').onclick = () => {
    const w = document.createElement('div');
    w.className = 'ovl ovl-keep show';
    w.style.zIndex = 320;
    w.innerHTML = `<div class="pal-box qr-box" style="max-width:460px">
      <div class="qr-h"><div class="qr-hn"><b>Ποιος ήταν;</b>
        <span class="mut">${esc(r.phone || r.who)}</span></div>
        <button class="btn btn-sm btn-o qr-x">✕</button></div>
      <div class="qr-body">
        <label class="lbl">Ψάξε πελάτη</label>
        <input class="inp" id="clWq" placeholder="επωνυμία, email, ΑΦΜ…" autocomplete="off">
        <div id="clWr" class="cl-picks"></div>
        <label class="lbl" style="margin-top:12px">…ή γράψε σκέτο όνομα</label>
        <input class="inp" id="clWn" value="${esc(r.whoKind === 'free' ? r.who : '')}"
          placeholder="π.χ. Φαρμακείο Ιωάννη" maxlength="120">
      </div>
      <div class="qr-a"><div class="qr-btns">
        ${r.clientId ? '<button class="btn btn-sm btn-o" id="clWclr">Αποσύνδεση</button>' : ''}
        <span style="flex:1"></span>
        <button class="btn btn-sm btn-p" id="clWok">Αποθήκευση</button>
      </div></div></div>`;
    document.body.appendChild(w);
    const kill = () => w.remove();
    w.querySelector('.qr-x').onclick = kill;
    w.onclick = e => { if (e.target === w) { kill(); } };

    const put = async body => {
      const x = await api('calllog_save', {id: r.id, ...body}).catch(e => ({err: e.message}));
      if (x && (x.err || x.error)) { toast(x.err || x.error, true); return; }
      kill(); close(); toast('Αποθηκεύτηκε'); R.calllog();
    };

    const q = w.querySelector('#clWq');
    const res = w.querySelector('#clWr');
    let tmr;
    q.oninput = () => {
      clearTimeout(tmr);
      const v = q.value.trim();
      if (v.length < 2) { res.innerHTML = ''; return; }
      tmr = setTimeout(async () => {
        const x = await api('client_search&q=' + encodeURIComponent(v)).catch(() => null);
        const list = (x && x.results) || [];
        res.innerHTML = list.length
          ? list.slice(0, 6).map(c => `<div class="cn-pick" data-cid="${c.id}"><b>${esc(c.name)}</b>
              <span class="mut">#${c.id}</span></div>`).join('')
          : '<div class="mut" style="padding:7px 2px;font-size:12px">Κανένα αποτέλεσμα</div>';
        res.querySelectorAll('.cn-pick').forEach(el =>
          el.onclick = () => put({clientid: +el.dataset.cid}));
      }, 260);
    };
    w.querySelector('#clWok').onclick = () => {
      const nm = w.querySelector('#clWn').value.trim();
      if (!nm) { toast('Διάλεξε πελάτη ή γράψε όνομα', true); return; }
      put({caller: nm});
    };
    if (w.querySelector('#clWclr')) { w.querySelector('#clWclr').onclick = () => put({clientid: 0}); }
    setTimeout(() => q.focus(), 60);
  }; }

  if (b('#clEdit')) { b('#clEdit').onclick = async () => {
    const sum = await cnpDialog({title: '\u0394\u03b9\u03cc\u03c1\u03b8\u03c9\u03c3\u03b7 \u03c0\u03b5\u03c1\u03af\u03bb\u03b7\u03c8\u03b7\u03c2', body: '\u03a4\u03b9 \u03b6\u03ae\u03c4\u03b7\u03c3\u03b5 \u03bf \u03c0\u03b5\u03bb\u03ac\u03c4\u03b7\u03c2;',
      input: r.summary, max: 255, ok: '\u03a3\u03c5\u03bd\u03ad\u03c7\u03b5\u03b9\u03b1', cancel: '\u0386\u03ba\u03c5\u03c1\u03bf'});
    if (sum === null || sum === false || !String(sum).trim()) { return; }
    const mins = await cnpDialog({title: '\u03a7\u03c1\u03cc\u03bd\u03bf\u03c2 \u03c3\u03b5 \u03bb\u03b5\u03c0\u03c4\u03ac', input: String(r.minutes), inputType: 'number',
      ok: '\u0391\u03c0\u03bf\u03b8\u03ae\u03ba\u03b5\u03c5\u03c3\u03b7', cancel: '\u0386\u03ba\u03c5\u03c1\u03bf'});
    if (mins === null || mins === false) { return; }
    const x = await api('calllog_save', {id: r.id, summary: String(sum).trim(), minutes: +mins || 0}).catch(e => ({err: e.message}));
    if (x && x.err) { toast(x.err, true); return; }
    toast('\u0391\u03c0\u03bf\u03b8\u03b7\u03ba\u03b5\u03cd\u03c4\u03b7\u03ba\u03b5'); close(); R.calllog(); }; }
}

/* ═══════════ ΧΑΡΑΚΤΗΡΙΣΜΟΣ ΚΛΗΣΕΩΝ ═══════════
   Ο χρόνος ομιλίας μετριέται μόνος του από το κέντρο και μετράει στη μέρα σου
   έτσι κι αλλιώς. Ο χαρακτηρισμός δεν τον προσθέτει — τον ΕΞΗΓΕΙ: χωρίς αυτόν
   ξέρουμε ότι μίλησες δεκαπέντε ώρες, δεν ξέρουμε σε τι.

   ΜΑΖΙΚΑ, ΟΧΙ ΜΙΑ-ΜΙΑ. Με διακόσιες κλήσεις την εβδομάδα, μια φόρμα ανά κλήση
   δεν συμπληρώνεται ποτέ — και μια υποχρέωση που δεν τηρείται είναι χειρότερη
   από καμία. Διαλέγεις πολλές, λες τι ήταν, τέλος. */
async function clPending(boxId, after) {
  /* Το tShort ζει στο window.CNP και το έπαιρνε η R.calllog μέσα στο σώμα της —
     εδώ είμαστε εκτός, οπότε πρέπει να το πάρουμε ξανά. Το ίδιο λάθος με το
     «fChip is not a function»: helper που φαίνεται διαθέσιμος και δεν είναι. */
  const {tShort} = window.CNP;
  const box = $('#' + (boxId || 'clPend'));
  if (!box) { return; }
  const d = await api('calls_pending&days=7').catch(() => null);
  if (!d || !d.total) {
    box.innerHTML = boxId
      ? '<div class="mut" style="font-size:12.5px">Καμία κλήση χωρίς καταγραφή 🎉</div>' : '';
    return;
  }

  const st = clPending._s = {sel: new Set(), kinds: d.kinds, client: 0, clientName: ''};
  const hm = m => m < 60 ? m + '΄' : Math.floor(m / 60) + 'ω ' + (m % 60 ? (m % 60) + '΄' : '');

  /* Ενσωματωμένο (μέσα στη «Μέρα μου»): χωρίς δική του κάρτα και χωρίς δεύτερη
     επικεφαλίδα — η ομάδα του προγράμματος το λέει ήδη. Ίδιος κώδικας, δύο θέσεις. */
  const flat = !!boxId;
  const draw = () => {
    box.innerHTML = `<div class="${flat ? 'cl-pend cl-flat' : 'card cl-pend'}">
      <div class="${flat ? 'cl-flat-h' : 'card-h'}">${flat
        ? `<span class="mut">${d.total} χωρίς χαρακτηρισμό · ${hm(d.mins)} που δεν ξέρουμε πού πήγαν</span>`
        : `<b>${d.total} ${d.total === 1 ? 'κλήση σου δεν έχει' : 'κλήσεις σου δεν έχουν'} χαρακτηριστεί</b>
        <span class="mut"> — ${hm(d.mins)} που δεν ξέρουμε πού πήγαν</span>`}
        <span style="flex:1"></span>
        <button class="btn btn-sm btn-o" id="clpAll">Όλες</button>
        ${d.rows.some(r => r.internal) ? '<button class="btn btn-sm btn-o" id="clpInt">Μόνο εσωτερικές</button>' : ''}
        <button class="btn btn-sm btn-o" id="clpNone">Καμία</button></div>
      <div class="${flat ? 'cl-flat-b' : 'card-b'}">
        <div class="cl-plist">${d.rows.map(r => `
          <label class="cl-p${st.sel.has(r.id) ? ' on' : ''}">
            <input type="checkbox" data-cp="${r.id}"${st.sel.has(r.id) ? ' checked' : ''}>
            <span class="cl-p-t">${esc(tShort(r.at))}</span>
            <span class="cl-p-w">${esc(r.who || r.other)}${
              r.internal ? ' <span class="pill pill-mut">εσωτερική</span>' : ''}</span>
            <span class="cl-p-m">${r.mins < 1 ? '<1΄' : r.mins + '΄'}</span>
          </label>`).join('')}</div>
        ${d.total > d.rows.length ? `<div class="mut" style="font-size:12px;margin-top:8px">
          Δείχνονται οι ${d.rows.length} πιο πρόσφατες από ${d.total}.</div>` : ''}
      </div>
      ${/* ΚΑΙ ΠΟΙΑ ΔΟΥΛΕΙΑ ΑΦΟΡΟΥΣΑΝ. Το «τι ήταν» λέει το είδος· δεν λέει σε
           ποιον πελάτη ή σε ποια εργασία πήγε η ώρα. Χωρίς αυτό ο χρόνος στο
           τηλέφωνο μένει έξω από κάθε λογαριασμό — δεν χρεώνεται, δεν φαίνεται
           στην εργασία, και στο τέλος του μήνα λείπει από το σύνολο. */''}
      <div class="cl-pbar${st.sel.size ? ' on' : ''}">
        <b>${st.sel.size}</b> επιλεγμένες
        <select class="inp" id="clpKind" style="max-width:190px">
          <option value="">τι ήταν;…</option>
          ${Object.keys(d.kinds).map(k => `<option value="${k}">${esc(d.kinds[k][0])}</option>`).join('')}
        </select>
        <input class="inp" id="clpSum" placeholder="με δυο λόγια, τι (προαιρετικό)" maxlength="255" style="flex:1;min-width:150px">
        <input class="inp" id="clpTask" placeholder="εργασία #" maxlength="9" style="width:92px" title="Ο αριθμός της εργασίας που αφορούσε — ο χρόνος πάει εκεί">
        <span class="cl-pcli">
          <input class="inp" id="clpCli" placeholder="πελάτης…" style="width:140px" value="${esc(st.clientName)}"
            title="Άφησέ το κενό αν ο πελάτης βγαίνει ήδη από τον κατάλογο">
          <span class="cl-pres" id="clpCliR"></span>
        </span>
        <button class="btn btn-sm btn-p" id="clpSave">Χαρακτηρισμός</button>
      </div></div>`;

    box.querySelectorAll('[data-cp]').forEach(cb => cb.onchange = () => {
      const id = +cb.dataset.cp;
      if (cb.checked) { st.sel.add(id); } else { st.sel.delete(id); }
      draw();
    });
    const pick = fn2 => { st.sel = new Set(d.rows.filter(fn2).map(r => r.id)); draw(); };
    $('#clpAll', box).onclick = () => pick(() => true);
    $('#clpNone', box).onclick = () => pick(() => false);
    if ($('#clpInt', box)) { $('#clpInt', box).onclick = () => pick(r => r.internal); }

    /* Αναζήτηση πελάτη με τα ίδια δύο γράμματα που χρησιμοποιεί όλη η εφαρμογή. */
    { const q = $('#clpCli', box), res = $('#clpCliR', box); let tmr;
      if (q) { q.oninput = () => {
        clearTimeout(tmr);
        st.client = 0;
        const v = q.value.trim();
        if (v.length < 2) { res.innerHTML = ''; return; }
        tmr = setTimeout(async () => {
          const x = await api('client_search&q=' + encodeURIComponent(v)).catch(() => null);
          const list = (x && x.results) || [];
          res.innerHTML = list.length
            ? list.slice(0, 6).map(c => `<div class="cn-pick" data-cid="${c.id}"><b>${esc(c.name)}</b>
                <span class="mut">#${c.id}</span></div>`).join('')
            : '<div class="mut" style="padding:6px 2px;font-size:12px">Κανένα αποτέλεσμα</div>';
          res.querySelectorAll('.cn-pick').forEach(el => el.onclick = () => {
            st.client = +el.dataset.cid;
            st.clientName = el.querySelector('b').textContent;
            q.value = st.clientName; res.innerHTML = '';
          });
        }, 260);
      }; } }

    $('#clpSave', box).onclick = async () => {
      if (!st.sel.size) { toast('Διάλεξε κλήσεις', true); return; }
      const kind = $('#clpKind', box).value;
      if (!kind) { toast('Πες τι ήταν', true); $('#clpKind', box).focus(); return; }
      const tRaw = ($('#clpTask', box).value || '').replace(/[^0-9]/g, '');
      const payload = {ids: [...st.sel], kind, summary: $('#clpSum', box).value.trim()};
      if (tRaw) { payload.task = +tRaw; }
      if (st.client) { payload.client = st.client; }
      const x = await api('calls_label', payload).catch(e => ({err: e.message}));
      if (x && (x.err || x.error)) { toast(x.err || x.error, true); return; }
      toast(`Χαρακτηρίστηκαν ${x.n}`);
      if (after) { after(); } else { R.calllog(); }
    };
  };
  draw();
}

/* Το ίδιο κουτί χρησιμοποιείται και στη «Μέρα μου» — μία υλοποίηση, δύο θέσεις. */
window.CNP.clPending = clPending;

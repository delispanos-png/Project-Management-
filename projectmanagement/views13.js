/* ═══════════ 📊 ΑΝΑΛΥΣΗ TICKETS — «τι συμβαίνει κάθε μέρα» (11/12/2026) ═══════════
   Πόσα tickets ήρθαν ανά ημέρα και πόσα κλείσαμε, από ποιους πελάτες, για ποιο θέμα,
   από ποιο κανάλι, ποιες ώρες. Ο server (tk_stats) δίνει ΓΡΑΜΜΕΣ — ένα ticket = μία γραμμή —
   και η οθόνη ομαδοποιεί επιτόπου: κλικ σε ημέρα / πελάτη / θέμα / κανάλι / ώρα = επιλογή
   που ισχύει ΠΑΝΤΟΥ (πλακίδια, γραφήματα, λίστα, CSV). Νέο αίτημα μόνο όταν αλλάζει η περίοδος.
   Βλέπει ΟΛΑ τα tickets → μόνο υπεύθυνοι tickets ή Full (ο server το επιβάλλει).
   Χρώματα (επικυρωμένα με τον validator, light+dark): νέα #0090dd, κλεισίματα #c2701a. */
'use strict';
const {S, api, esc, toast, setTop, cnpDenied, cnpCan, cnpSearch, cnpSkel, fChip, fSel, I, $, $$} = window.CNP;
const R = window.R;

const TKS_NEW = '#0090dd', TKS_CLOSED = '#c2701a';
const TKS_CH = {web: 'Web / WordPress', mail: 'Email', ai: 'AI ρεσεψιόν', phone: 'Τηλέφωνο', team: 'Από συνάδελφο'};
const TKS_DOW = ['Δευ', 'Τρι', 'Τετ', 'Πεμ', 'Παρ', 'Σαβ', 'Κυρ'];
const TKS_THEME = [['theme', 'Θέμα'], ['cause', 'Αιτία'], ['words', 'Λέξεις τίτλου']];
/* Λέξεις που δεν λένε τίποτα για το πρόβλημα (χωρίς τόνους, πεζά). */
const TKS_STOP = new Set(('και για στο στην στον στα στις στους του της την των τον απο από με σε δεν δε να θα ειναι εχει εχω '
  + 'μας σας τους τις που πως οτι αλλα ομως οταν μετα πριν παρα κατα προς χωρις μεσα ολα ολες ολοι ενα μια μιας ενος '
  + 'αυτο αυτη αυτα αυτον αυτης αυτου εμας εσας εγω εσυ μου σου του πολυ λιγο ακομα ηδη ξανα μονο τωρα σημερα αυριο χθες '
  + 'καλησπερα καλημερα παρακαλω ευχαριστω ευχαριστουμε θελω θελουμε μπορειτε μπορουμε γινεται γινει εγινε υπαρχει '
  + 'προβλημα προβληματα θεμα θεματα σχετικα ερωτηση αιτημα the and for with from this that have not are was you your our '
  + 'please thanks hello issue problem ticket request help need').split(/\s+/));
const tksFold = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

let tksCss = false;
function tksStyle() {
  if (tksCss) { return; } tksCss = true;
  const st = document.createElement('style');
  st.textContent = `
.tks-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:14px;margin-bottom:14px}
.tks-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px;min-width:0}
.tks-h{display:flex;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap}
.tks-h b{font-size:13.5px;color:var(--ink)}.tks-h .mut{font-size:11.5px}
.tks-leg{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:var(--mut);margin-left:6px}
.tks-leg i{width:10px;height:10px;border-radius:3px;display:inline-block}
.tks-svg{width:100%;height:auto;display:block;overflow:visible}
.tks-svg .bar{cursor:pointer}.tks-svg .hit{fill:transparent;cursor:pointer}
.tks-svg .hit:hover{fill:var(--ink);fill-opacity:.05}.tks-svg .sel{fill:#0090dd;fill-opacity:.09}
.tks-svg text{fill:var(--mut);font-size:10.5px}
.tks-svg .grid{stroke:var(--line);stroke-width:1}
.tks-rk{display:flex;flex-direction:column;gap:3px}
.tks-r{display:grid;grid-template-columns:minmax(0,1fr) 120px 34px;align-items:center;gap:8px;padding:4px 6px;border-radius:8px;cursor:pointer;font-size:12.5px}
.tks-r:hover{background:var(--hover,rgba(0,0,0,.04))}.tks-r.on{background:#0090dd17;box-shadow:inset 3px 0 0 #0090dd}
.tks-r .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink)}
.tks-r .tr{height:8px;background:var(--line);border-radius:4px;overflow:hidden}
.tks-r .tr i{display:block;height:100%;border-radius:4px}
.tks-r b{text-align:right;color:var(--ink);font-size:12.5px}
.tks-r .sub{font-size:10.5px;color:var(--mut)}
.tks-seg{display:inline-flex;border:1px solid var(--line);border-radius:9px;overflow:hidden;margin-left:auto}
.tks-seg button{border:0;background:transparent;padding:4px 10px;font-size:11.5px;color:var(--mut);cursor:pointer}
.tks-seg button.on{background:#0090dd;color:#fff}
.tks-heat{display:grid;grid-template-columns:34px repeat(var(--hc),1fr);gap:2px;font-size:10px;color:var(--mut)}
.tks-heat .c{aspect-ratio:1/1;border-radius:3px;background:var(--line);cursor:pointer;min-height:12px}
.tks-heat .c.on{outline:2px solid var(--ink);outline-offset:-1px}
.tks-heat .lb{display:flex;align-items:center}.tks-heat .hl{text-align:center}
.tks-note{font-size:11.5px;color:var(--mut);margin-top:8px}
.tks-tbl{width:100%;border-collapse:collapse;font-size:12.5px}
.tks-tbl th{text-align:left;font-size:10.5px;letter-spacing:.04em;text-transform:uppercase;color:var(--mut);font-weight:700;padding:6px 8px;border-bottom:1px solid var(--line)}
.tks-tbl td{padding:7px 8px;border-bottom:1px solid var(--line);vertical-align:top}
.tks-tbl tr.go{cursor:pointer}.tks-tbl tr.go:hover td{background:var(--hover,rgba(0,0,0,.03))}
.tks-tbl .tt{color:var(--ink);font-weight:600}
.tks-pill{display:inline-block;font-size:10.5px;padding:1px 7px;border-radius:9px;background:var(--line);color:var(--ink);white-space:nowrap}
.tks-chips{display:flex;gap:6px;flex-wrap:wrap;margin:-4px 0 12px}
/* ── 🎯 Τι να γίνει τώρα ── */
.tkt-wrap{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;align-items:start}
.tkt-lvl{display:flex;align-items:center;gap:8px;margin:16px 2px 8px;font-size:12px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--mut)}
.tkt-lvl:first-child{margin-top:2px}
.tkt-lvl i{font-style:normal;font-size:11px;font-weight:700;padding:1px 8px;border-radius:10px;background:var(--line);color:var(--ink);letter-spacing:0}
.tkt-it{display:grid;grid-template-columns:38px minmax(0,1fr) 300px;gap:14px;background:var(--card);border:1px solid var(--line);border-left:4px solid var(--line);
  border-radius:12px;padding:12px 14px;margin-bottom:8px;cursor:pointer;transition:box-shadow .15s,border-color .15s}
.tkt-it:hover{box-shadow:0 4px 16px rgba(0,60,120,.08);border-color:#0090dd66}
.tkt-it.l4{opacity:.82}.tkt-it.l1{border-left-color:#e2515f}.tkt-it.l2{border-left-color:#e2a33c}.tkt-it.l3{border-left-color:#0090dd}
.tkt-n{font-size:15px;font-weight:800;color:var(--mut);text-align:center;padding-top:1px}
.tkt-it.l1 .tkt-n{color:#c0392b}
.tkt-t{font-weight:700;font-size:13.5px;color:var(--ink);line-height:1.3}
.tkt-m{font-size:11.5px;color:var(--mut);margin-top:3px;display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.tkt-why{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:3px}
.tkt-why li{font-size:12px;color:var(--ink);display:flex;gap:7px;align-items:baseline}
.tkt-why li span{width:16px;flex:none;text-align:center}
.tkt-why li.k-old{color:var(--mut)}
.tkt-who{border-left:1px dashed var(--line);padding-left:14px;display:flex;flex-direction:column;gap:6px;justify-content:center}
.tkt-p{display:flex;gap:9px;align-items:center}
.tkt-av{width:32px;height:32px;border-radius:10px;flex:none;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;background:#0090dd;color:#fff}
.tkt-av.sug{background:#16a26a}.tkt-av.none{background:var(--line);color:var(--mut)}
.tkt-p b{font-size:12.5px;color:var(--ink);display:block}
.tkt-p small{font-size:11px;color:var(--mut);display:block;line-height:1.35}
.tkt-tag{font-size:10px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--mut)}
.tkt-alt{font-size:11.5px;background:#16a26a12;border-radius:8px;padding:6px 8px;color:var(--ink)}
.tkt-alt b{color:#12804f}
.tkt-side{position:sticky;top:12px}
.tkt-it.sel{background:#0090dd08;box-shadow:inset 0 0 0 1px #0090dd55}
.tkt-n{display:flex;flex-direction:column;align-items:center;gap:6px}
.tkt-ck input{width:16px;height:16px;cursor:pointer;accent-color:#0090dd}
.tkt-time{display:flex;gap:14px;flex-wrap:wrap;font-size:11.5px;color:var(--mut);margin-top:8px;padding-top:7px;border-top:1px dashed var(--line)}
.tkt-time b{color:var(--ink)}
.tkt-cur{font-size:11.5px;color:var(--mut)}.tkt-cur b{color:var(--ink)}
.tkt-dlv{margin-top:3px;color:var(--ink)!important}
.tkt-act{cursor:default}
.tkt-ctl{display:grid;grid-template-columns:minmax(0,1fr) 128px;gap:6px;margin-top:2px}
.tkt-ctl .inp{height:32px;font-size:12px;padding:4px 8px;min-width:0}
.tkt-ctl .btn{grid-column:1 / 3}
.tkt-ctl .btn[disabled]{opacity:.45;cursor:default}
.tkt-bulk{display:flex;gap:8px;align-items:center;flex-wrap:wrap;position:sticky;top:0;z-index:3;background:var(--bg,#f5f7fb);padding:8px 0 10px}
.tkt-pp{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:9px;align-items:center;padding:8px 6px;border-radius:9px;cursor:pointer}
.tkt-pp:hover{background:var(--hover,rgba(0,0,0,.04))}.tkt-pp.on{background:#0090dd14;box-shadow:inset 0 0 0 1px #0090dd55}
.tkt-pp .tkt-av{width:30px;height:30px;font-size:11px;background:var(--line);color:var(--ink)}
.tkt-pp b{font-size:12.5px;display:block;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tkt-pp small{font-size:10.5px;color:var(--mut)}
.tkt-ld{height:5px;border-radius:3px;background:var(--line);overflow:hidden;margin-top:4px}.tkt-ld i{display:block;height:100%;background:#0090dd;border-radius:3px}
.tkt-ld i.hot{background:#e2515f}
.tkt-cnt{font-weight:800;font-size:15px;color:var(--ink);text-align:right}
.tkt-cnt small{display:block;font-size:10px;font-weight:600;color:var(--mut)}
@media(max-width:1100px){.tkt-wrap{grid-template-columns:1fr}.tkt-side{position:static}}
@media(max-width:768px){.tkt-it{grid-template-columns:26px minmax(0,1fr);gap:10px;padding:11px 10px}.tkt-who{grid-column:1 / 3;border-left:0;border-top:1px dashed var(--line);padding:9px 0 0}}

/* ── Πίεση πελατών ── */
.tks-mode{display:inline-flex;gap:4px;flex-wrap:wrap;max-width:100%}
.tkp-legend{font-size:11.5px;color:var(--mut);margin:-4px 0 12px;line-height:1.5}
.tkp-legend b{color:var(--ink);font-weight:600}
.tkp-list{display:flex;flex-direction:column;gap:8px}
.tkp-row{display:grid;grid-template-columns:30px 40px minmax(0,1.7fr) repeat(3,minmax(78px,.5fr)) 120px 150px;align-items:center;gap:12px;
  background:var(--card);border:1px solid var(--line);border-radius:14px;padding:11px 14px;cursor:pointer;transition:box-shadow .15s,border-color .15s}
.tkp-row:hover{border-color:#0090dd66;box-shadow:0 4px 16px rgba(0,60,120,.07)}
.tkp-row.open{border-color:#0090dd;box-shadow:0 6px 22px rgba(0,90,160,.10);border-bottom-left-radius:4px;border-bottom-right-radius:4px}
.tkp-rank{font-size:12px;font-weight:800;color:var(--mut);text-align:center}
.tkp-row.top .tkp-rank{color:#0090dd}
.tkp-av{width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;
  background:var(--line);color:var(--ink);letter-spacing:.02em}
.tkp-row.top .tkp-av{background:#0090dd;color:#fff}
.tkp-name{font-weight:700;color:var(--ink);font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tkp-sub{display:flex;gap:5px;flex-wrap:wrap;margin-top:5px}
.tkp-chip{font-size:10.5px;padding:2px 8px;border-radius:10px;background:var(--line);color:var(--ink);white-space:nowrap;max-width:170px;overflow:hidden;text-overflow:ellipsis}
.tkp-flag{font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:10px;white-space:nowrap}
.tkp-flag.bill{background:#e2a33c22;color:#a86b00}.tkp-flag.over{background:#e2515f1f;color:#c0392b}
.tkp-flag.rep{background:#c2701a1c;color:#9a5512}.tkp-flag.pkg{background:#0090dd17;color:#0070b0}.tkp-flag.none{background:var(--line);color:var(--mut);font-weight:600}
.tkp-k b{display:block;font-size:17px;font-weight:800;color:var(--ink);line-height:1.1}
.tkp-k small{font-size:10.5px;color:var(--mut)}
.tkp-score small{display:block;font-size:10.5px;color:var(--mut);margin-top:4px}
.tkp-bar{height:9px;border-radius:5px;background:var(--line);overflow:hidden}
.tkp-bar i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#0090dd,#c2701a)}
.tkp-spark svg{width:100%;height:30px;display:block}
.tkp-det{border:1px solid #0090dd;border-top:0;border-radius:0 0 14px 14px;margin-top:-9px;padding:16px 16px 14px;background:var(--card);
  display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:18px}
.tkp-det h4{margin:0 0 9px;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:var(--mut)}
.tkp-cl{border:1px solid var(--line);border-left:4px solid #c2701a;border-radius:10px;padding:10px 12px;margin-bottom:9px}
.tkp-cl-h{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.tkp-cl-h b{font-size:13.5px;color:var(--ink)}.tkp-cl-h .mut{font-size:11.5px}
.tkp-cl-n{margin-left:auto;font-weight:800;color:#9a5512;font-size:13px}
.tkp-tl{display:flex;flex-direction:column;gap:2px;margin-top:7px}
.tkp-t{display:grid;grid-template-columns:44px 62px minmax(0,1fr) auto;gap:7px;align-items:baseline;font-size:12px;padding:3px 5px;border-radius:6px;cursor:pointer}
.tkp-t:hover{background:var(--hover,rgba(0,0,0,.04))}
.tkp-t .tt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink)}
.tkp-quota{margin-top:12px;padding:10px 12px;border-radius:10px;background:var(--line)}
.tkp-quota .tkp-bar i{background:#0090dd}.tkp-quota.over .tkp-bar i{background:#e2515f}
.tkp-ok{font-size:12.5px;color:var(--mut);padding:8px 2px}
@media(max-width:1100px){.tkp-row{grid-template-columns:26px 36px minmax(0,1fr) repeat(3,64px) 110px}.tkp-spark{display:none}}
@media(max-width:768px){.tkp-row{grid-template-columns:24px 34px minmax(0,1fr) 64px;gap:9px}.tkp-row .tkp-k.m2,.tkp-row .tkp-k.m3,.tkp-spark{display:none}
  .tkp-score{grid-column:3 / 5}.tkp-det{grid-template-columns:1fr;padding:14px 10px}.tkp-k small{font-size:10px;display:block!important;line-height:1.2}
  .tkp-t{grid-template-columns:40px minmax(0,1fr) auto}.tkp-t>span:nth-child(2){display:none}}
@media(max-width:768px){.tks-grid{grid-template-columns:1fr}.tks-r{grid-template-columns:minmax(0,1fr) 70px 30px}
  .tks-tbl .hm{display:none}}`;
  document.head.appendChild(st);
}

R.tkstats = async function () {
  setTop('Ανάλυση tickets', 'Πόσα ήρθαν κάθε μέρα, από ποιους πελάτες, για ποιο θέμα — και πόσα κλείσαμε');
  const me = S.boot.me || {};
  if (!cnpCan('support.tickets') || !me.tkMgr) { cnpDenied('Υποστήριξη → Ανάλυση tickets (μόνο υπεύθυνοι tickets)'); return; }
  tksStyle();
  const c = $('#content');
  const iso = d => d.toISOString().slice(0, 10);
  const f = R.tkstats._f = R.tkstats._f || {range: '30', from: '', to: '', ch: '', dept: '', q: '', pick: {}, theme: 'theme', more: 0, mode: 'overview', open: '', pAll: 0, tWho: 0, tMore: 0};
  const span = () => {
    if (f.range === 'custom' && f.from && f.to) { return [f.from, f.to]; }
    const n = +f.range || 30;
    return [iso(new Date(Date.now() - (n - 1) * 864e5)), iso(new Date())];
  };
  let D = R.tkstats._D || null;

  const load = async () => {
    const [a, b] = span();
    if (D && D.from === a && D.to === b) { return; }
    cnpSkel($('#tksBody'), '<div class="skel" style="height:260px;margin-bottom:14px"></div><div class="skel" style="height:220px"></div>');
    const r = await api('tk_stats&from=' + a + '&to=' + b).catch(e => ({error: e.message}));
    if (r.error) { D = null; $('#tksBody').innerHTML = `<div class="card"><div class="empty" style="padding:36px">${esc(r.error)}</div></div>`; return; }
    D = R.tkstats._D = r;
    wordForms();
  };

  /* ── επιλογή (drill): ισχύει παντού ── */
  const themeOf = r => r.area || r.prod || 'Αταξινόμητο';
  /* Η λέξη μετριέται χωρίς τόνους/κεφαλαία, αλλά φαίνεται όπως τη γράφουν συνήθως («συνταγή», όχι «συνταγη»). */
  const wordShow = {};
  const wordForms = () => { const cnt = {}; (D ? D.rows : []).forEach(r => String(r.title || '').split(/[^\p{L}\p{N}]+/u).forEach(w => { const k = tksFold(w); if (k.length >= 3) { const o = w.toLowerCase(); for (const kk of new Set([k, k.replace(/ς/g, 'σ')])) { cnt[kk] = cnt[kk] || {}; cnt[kk][o] = (cnt[kk][o] || 0) + 1; } } }));
    Object.keys(wordShow).forEach(k => delete wordShow[k]); Object.entries(cnt).forEach(([k, m]) => { wordShow[k] = Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]; }); };
  const wordsOf = r => [...new Set(tksFold(r.title).split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 4 && !TKS_STOP.has(w) && !/^\d+$/.test(w)))];
  const PICK = {
    d: {label: 'Ημέρα', test: (r, v) => r.d === v, show: v => v.split('-').reverse().join('/')},
    client: {label: 'Πελάτης', test: (r, v) => r.client === v},
    theme: {label: 'Θέμα', test: (r, v) => themeOf(r) === v},
    cause: {label: 'Αιτία', test: (r, v) => (r.cause || 'Χωρίς αιτία') === v},
    word: {label: 'Λέξη', test: (r, v) => wordsOf(r).includes(v), show: v => '«' + (wordShow[v] || v) + '»'},
    ch: {label: 'Κανάλι', test: (r, v) => r.ch === v, show: v => TKS_CH[v] || v},
    dept: {label: 'Τμήμα', test: (r, v) => r.dept === v},
    slot: {label: 'Ώρα', test: (r, v) => (r.dow + '-' + r.h) === v, show: v => { const [d, h] = v.split('-'); return TKS_DOW[d - 1] + ' ' + h + ':00'; }},
  };
  const rows = (skip) => {
    if (!D) { return []; }
    const words = tksFold(f.q).split(/\s+/).filter(Boolean);
    return D.rows.filter(r => {
      if (f.ch && r.ch !== f.ch) { return false; }
      if (f.dept && r.dept !== f.dept) { return false; }
      for (const [k, v] of Object.entries(f.pick)) { if (k !== skip && PICK[k] && !PICK[k].test(r, v)) { return false; } }
      if (words.length) { const hay = tksFold([r.tid, r.client, r.title, r.area, r.prod, r.cause, r.flag].join(' ')); if (!words.every(w => hay.includes(w))) { return false; } }
      return true;
    });
  };
  const togglePick = (k, v) => { if (f.pick[k] === v) { delete f.pick[k]; } else { f.pick[k] = v; } f.more = 0; paintBody(); };

  /* ── γραφήματα ── */
  const days = () => { const [a, b] = span(), out = []; for (let t = new Date(a + 'T12:00'); iso(t) <= b; t = new Date(t.getTime() + 864e5)) { out.push(iso(t)); } return out; };
  const dayChart = list => {
    const ds = days(), op = {}, onlyDay = !!f.pick.d;
    list.forEach(r => { op[r.d] = (op[r.d] || 0) + 1; });
    /* Τα κλεισίματα δεν φιλτράρονται ανά πελάτη/θέμα (μετρούν ΟΛΑ τα κλεισίματα της ημέρας) — εκτός αν δεν υπάρχει άλλο φίλτρο. */
    const filt = f.ch || f.dept || f.q || Object.keys(f.pick).some(k => k !== 'd');
    const cl = {};
    if (filt) { list.forEach(r => { if (r.closedAt) { cl[r.closedAt] = (cl[r.closedAt] || 0) + 1; } }); } else { Object.assign(cl, D.closedDays || {}); }
    const max = Math.max(1, ...ds.map(d => Math.max(op[d] || 0, cl[d] || 0)));
    /* Πλάτος = το πραγματικό της οθόνης: στο κινητό οι ετικέτες μένουν αναγνώσιμες (όχι συρρίκνωση 1000→350). */
    const W = Math.max(340, Math.min(1400, (($('#content') || {}).clientWidth || 1000) - 70)), H = 220, L = 28, B = 26, T = 8, pw = (W - L) / ds.length, bw = Math.max(2, Math.min(16, pw / 2 - 2));
    const y = v => H - B - (H - B - T) * v / max;
    const step = Math.ceil(ds.length / Math.max(4, Math.floor(W / 85)));
    const ticks = [...new Set([0, Math.round(max / 2), max])];
    let g = ticks.map(v => `<line class="grid" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 3}" text-anchor="end">${v}</text>`).join('');
    ds.forEach((d, i) => {
      const x0 = L + i * pw, cx = x0 + pw / 2, o = op[d] || 0, k = cl[d] || 0, we = new Date(d + 'T12:00').getDay() % 6 === 0;
      const tip = `${d.split('-').reverse().join('/')} (${TKS_DOW[(new Date(d + 'T12:00').getDay() + 6) % 7]}) — νέα: ${o} · κλεισίματα: ${k}`;
      g += `<rect class="hit${onlyDay && f.pick.d === d ? ' sel' : ''}" x="${x0}" y="${T}" width="${pw}" height="${H - B - T}" data-day="${d}"${we ? ' style="fill:var(--line);fill-opacity:.35"' : ''}><title>${esc(tip)}</title></rect>`;
      const bar = (v, x, col) => v ? `<path class="bar" data-day="${d}" d="M${x},${H - B} V${y(v) + 3} q0,-3 3,-3 h${bw - 6 > 0 ? bw - 6 : 0} q3,0 3,3 V${H - B} Z" fill="${col}"><title>${esc(tip)}</title></path>` : '';
      g += bar(o, cx - bw - 1, TKS_NEW) + bar(k, cx + 1, TKS_CLOSED);
      if (i % step === 0) { g += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${d.slice(8, 10)}/${d.slice(5, 7)}</text>`; }
    });
    g += `<line class="grid" x1="${L}" x2="${W}" y1="${H - B}" y2="${H - B}" style="stroke:var(--mut);stroke-opacity:.5"/>`;
    return `<svg class="tks-svg" viewBox="0 0 ${W} ${H}" style="height:auto" role="img" aria-label="Tickets ανά ημέρα">${g}</svg>`;
  };
  const rank = (key, pairs, total, opts) => {
    opts = opts || {};
    if (!pairs.length) { return `<div class="mut" style="font-size:12px;padding:10px 4px">${opts.empty || 'Τίποτα σε αυτή την επιλογή.'}</div>`; }
    const max = Math.max(...pairs.map(p => p[1]));
    const lim = opts.all ? pairs : pairs.slice(0, opts.n || 10);
    return `<div class="tks-rk">${lim.map(([v, n, sub]) => `<div class="tks-r${f.pick[key] === v ? ' on' : ''}" data-pk="${key}" data-pv="${esc(v)}" title="${esc((opts.show ? opts.show(v) : v) + ': ' + n + ' tickets — κλικ για επιλογή')}">
      <span class="nm">${esc(opts.show ? opts.show(v) : v)}${sub ? ` <span class="sub">${esc(sub)}</span>` : ''}</span>
      <span class="tr"><i style="width:${Math.max(3, n / max * 100)}%;background:${TKS_NEW}"></i></span><b>${n}</b></div>`).join('')}</div>
      ${pairs.length > lim.length ? `<div class="tks-note">+${pairs.length - lim.length} ακόμη (${pairs.slice(lim.length).reduce((a, p) => a + p[1], 0)} tickets)</div>` : ''}`;
  };
  const count = (list, fn) => { const m = new Map(); list.forEach(r => { [].concat(fn(r)).forEach(k => { if (k) { m.set(k, (m.get(k) || 0) + 1); } }); }); return [...m.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), 'el')); };
  const heat = list => {
    const hrs = []; for (let h = 7; h <= 22; h++) { hrs.push(h); }
    const m = {}; let mx = 1, out = 0;
    list.forEach(r => { if (r.h < 7 || r.h > 22) { out++; return; } const k = r.dow + '-' + r.h; m[k] = (m[k] || 0) + 1; mx = Math.max(mx, m[k]); });
    let h = `<div class="tks-heat" style="--hc:${hrs.length}"><span></span>${hrs.map(x => `<span class="hl">${x % 3 === 1 ? x : ''}</span>`).join('')}`;
    for (let d = 1; d <= 7; d++) {
      h += `<span class="lb">${TKS_DOW[d - 1]}</span>` + hrs.map(x => { const k = d + '-' + x, n = m[k] || 0;
        return `<span class="c${f.pick.slot === k ? ' on' : ''}" data-pk="slot" data-pv="${k}" title="${TKS_DOW[d - 1]} ${x}:00–${x}:59 — ${n} tickets" style="${n ? `background:${TKS_NEW};opacity:${(0.18 + 0.82 * n / mx).toFixed(2)}` : ''}"></span>`; }).join('');
    }
    return h + `</div><div class="tks-note">Πιο σκούρο = περισσότερα tickets. ${out ? out + ' ήρθαν εκτός 07:00–22:59.' : ''}</div>`;
  };
  const median = a => { if (!a.length) { return null; } const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const fmtH = h => h === null ? '—' : h < 1 ? Math.round(h * 60) + '΄' : h < 48 ? (Math.round(h * 10) / 10).toString().replace('.', ',') + ' ώρ.' : Math.round(h / 24) + ' ημ.';
  const tkStPill = s => { const col = {Open: '#0090dd', 'In Progress': '#7b5cd6', 'Customer-Reply': '#c2701a', Answered: '#6b7a90', Resolved: '#16a26a', Closed: '#8595ac'}[s] || '#8595ac';
    return `<span class="tks-pill" style="background:${col}1f;color:${col}">${esc({Open: 'Νέο', 'In Progress': 'Σε εξέλιξη', 'Customer-Reply': 'Απάντησε πελάτης', Answered: 'Περιμένει πελάτη', Resolved: 'Ολοκληρώθηκε', Closed: 'Κλειστό'}[s] || s)}</span>`; };

  /* ═══ 🎯 ΤΙ ΝΑ ΓΙΝΕΙ ΤΩΡΑ (11/12/2026) ═══
     Ποια ΑΝΟΙΧΤΑ tickets να εξυπηρετηθούν, με ποια σειρά, από ποιον και γιατί (tk_triage). Είναι ΠΡΟΤΑΣΗ:
     δεν αναθέτει — κλικ ανοίγει το ticket και εκεί αποφασίζει ο υπεύθυνος. Όλα τα ανοιχτά, χωρίς περίοδο. */
  let T = R.tkstats._T || null, tLoading = false;
  const loadT = async force => {
    if (tLoading || (T && !force)) { return; }
    tLoading = true;
    if (!T || force) { cnpSkel($('#tksBody'), '<div class="skel" style="height:90px;margin-bottom:14px"></div><div class="skel" style="height:420px"></div>'); }
    const r = await api('tk_triage').catch(e => ({error: e.message}));
    tLoading = false;
    if (r.error) { $('#tksBody').innerHTML = `<div class="card"><div class="empty" style="padding:36px">${esc(r.error)}</div></div>`; return; }
    T = R.tkstats._T = r;
    Object.keys(sel).forEach(k => { if (!T.items.some(i => i.id === +k)) { delete sel[k]; } });
    if (f.mode === 'triage') { paintBar(); paintTriage(); }
  };
  const TK_ICON = {nores: '🕑', reply: '💬', chase: '🔁', work: '🛠', fresh: '🆕', old: '🗄', sla: '⏱', pkg: '⭐', urg: '❗', prio: '🔺', due: '📅', idle: '💤', rep: '⟳', away: '🌴', nobody: '👤'};
  const lvlOf = i => i.lvl || (i.score >= 60 ? 1 : i.score >= 35 ? 2 : 3);
  const LVL = {1: ['⚡ Άμεσα', 'πρώτα αυτά'], 2: ['Σήμερα', 'μέσα στη μέρα'], 3: ['Όταν βρεθεί χρόνος', 'χωρίς πίεση'], 4: ['🗄 Παλιές εκκρεμότητες', 'ανοιχτά > 2 μήνες, χωρίς κίνηση — να απαντηθούν ή να κλείσουν']};
  const waitTxt = h => h < 1 ? 'λίγα λεπτά' : h < 48 ? Math.round(h) + ' ώρ.' : Math.round(h / 24) + ' ημ.';
  const tItems = () => {
    const q = tksFold(f.q || '').trim().replace(/^#/, '');
    return (T ? T.items : []).filter(i => (!f.dept || i.dept === f.dept) && (!f.tWho || i.holder === f.tWho || i.sug === f.tWho)
      && (!q || tksFold(i.title + ' ' + i.client + ' ' + i.tid + ' ' + (i.holderName || '') + ' ' + (i.sugName || '')).includes(q)));
  };
  /* Επιλογές του υπεύθυνου ανά ticket (άνθρωπος/παράδοση/τσεκ) — μένουν μέχρι την ανάθεση, και σε ανανέωση. */
  const sel = f.tSel = f.tSel || {};
  const selOf = i => (sel[i.id] = sel[i.id] || {who: i.sug || i.holder || 0, due: i.sugDue || i.due || (T && T.start) || '', on: false});
  const dd = d => d ? ['Κυρ', 'Δευ', 'Τρι', 'Τετ', 'Πεμ', 'Παρ', 'Σαβ'][new Date(d + 'T12:00').getDay()] + ' ' + d.slice(8, 10) + '/' + d.slice(5, 7) : '—';
  const effTxt = i => (i.eff >= 60 ? (Math.round(i.eff / 6) / 10).toString().replace('.', ',') + ' ώρ.' : i.eff + '΄') + (i.effSrc === 'est' ? ' (εκτίμηση εργασίας)' : i.effSrc === 'prod' ? ' (τυπικός χρόνος ' + (i.prod || 'προϊόντος') + ')' : ' (τυπικός χρόνος ticket)');
  const changes = i => { const s9 = selOf(i); return !!s9.who && (s9.who !== i.holder || s9.due !== i.due); };
  const paintTriage = () => {
    if (!T) { loadT(); return; }
    const all = T.items, list = tItems();
    { const n = $('#tksN'); if (n) { n.textContent = list.length + ' ανοιχτά · ' + T.at.slice(11); } }
    const cnt = fn => all.filter(fn).length;
    const tile = (n, l, sub, col, ic) => `<div class="su-stat"><div class="ic" style="background:${col}1a;color:${col}">${ic || I.ticket}</div><div><div class="n">${n}</div><div class="l">${l}${sub ? ` · <span>${sub}</span>` : ''}</div></div></div>`;
    const has = k => i => i.why.some(w => w.k === k);
    const tiles = `<div class="cl-tiles">
      ${tile(all.length, 'περιμένουν εμάς', T.waitCust + ' στον πελάτη', TKS_NEW)}
      ${tile(cnt(i => lvlOf(i) === 1), 'άμεσα', 'πρώτα αυτά', '#e2515f')}
      ${tile(cnt(i => has('nores')(i) && lvlOf(i) < 4), 'χωρίς καμία απάντηση', cnt(i => lvlOf(i) === 4) + ' παλιές εκκρεμότητες χωριστά', '#c2701a', I.clock)}
      ${tile(cnt(i => i.sug && i.sug !== i.holder), 'προτείνεται αλλαγή ανθρώπου', cnt(i => !i.holder) + ' χωρίς κανέναν · ' + cnt(i => i.whoKind === 'mgr') + ' σε υπεύθυνο', '#16a26a', I.users)}
      ${tile(cnt(i => i.due && i.due < T.at.slice(0, 10)), 'εκπρόθεσμα', 'λήξη εργασίας πέρασε', '#7b5cd6')}
    </div>`;
    const lim = 40 + f.tMore;
    const opts = i => {
      const s9 = selOf(i), ids = new Set();
      const o = [];
      if (i.cands.length) {
        o.push(`<optgroup label="Προτάσεις (σειρά καταλληλότητας)">${i.cands.map((c, n) => { ids.add(c.id); return `<option value="${c.id}"${s9.who === c.id ? ' selected' : ''}>${n === 0 ? '★ ' : ''}${esc(c.name)} · έως ${dd(c.due)}</option>`; }).join('')}</optgroup>`);
      }
      if (i.holder && !ids.has(i.holder)) { ids.add(i.holder); o.push(`<option value="${i.holder}"${s9.who === i.holder ? ' selected' : ''}>${esc(i.holderName)} (το κρατά τώρα)</option>`); }
      o.push(`<optgroup label="Όλοι">${T.admins.filter(a => !ids.has(a.id)).map(a => `<option value="${a.id}"${s9.who === a.id ? ' selected' : ''}>${esc(a.name)}${T.mgr.includes(a.id) ? ' (υπεύθυνος)' : ''}</option>`).join('')}</optgroup>`);
      return (s9.who ? '' : '<option value="0">— διάλεξε —</option>') + o.join('');
    };
    let html = '', lastL = 0, shown = 0;
    for (const [ix, i] of list.entries()) {
      if (shown >= lim) { break; }
      const L = lvlOf(i);
      if (L !== lastL) { html += `<div class="tkt-lvl">${LVL[L][0]} <i>${list.filter(x => lvlOf(x) === L).length}</i><span style="font-weight:600;text-transform:none;letter-spacing:0">${LVL[L][1]}</span></div>`; lastL = L; }
      shown++;
      const s9 = selOf(i);
      const why = i.why.slice().sort((a, b) => b.p - a.p);
      const late = i.due && i.due < T.at.slice(0, 10);
      const sugIsHolder = i.sug && i.sug === i.holder;
      const cur = i.holder ? `<div class="tkt-cur"><span class="tkt-tag">Το κρατά τώρα</span> <b>${esc(i.holderName)}</b>${T.mgr.includes(i.holder) ? ' <span class="tkp-flag none">υπεύθυνος</span>' : ''}${i.holderDue && !sugIsHolder ? ` · θα το παρέδιδε ~${dd(i.holderDue)}` : ''}</div>`
        : `<div class="tkt-cur"><span class="tkt-tag">Το κρατά τώρα</span> <b style="color:#c0392b">κανείς</b></div>`;
      const prop = i.sug ? `<div class="tkt-p"><div class="tkt-av${sugIsHolder ? '' : ' sug'}">${esc(ini(i.sugName))}</div><div style="min-width:0">
            <span class="tkt-tag">${sugIsHolder ? 'Πρόταση: να μείνει' : 'Πρόταση: να το πάρει'}</span><b>${esc(i.sugName)}</b>
            <small>${esc(sugIsHolder ? i.whyWho.replace(/^Το κρατά ήδη · /, '') : ((i.cands[0] && i.cands[0].id === i.sug) ? i.cands[0].why : i.whyWho))}</small>
            <small class="tkt-dlv">📦 Παράδοση στον πελάτη: <b>${dd(i.sugDue)}</b></small></div></div>`
        : `<div class="tkt-p"><div class="tkt-av none">?</div><div><span class="tkt-tag">Χωρίς πρόταση</span><small>κανείς διαθέσιμος με σχέση — διάλεξε εσύ</small></div></div>`;
      html += `<div class="tkt-it l${L}${s9.on ? ' sel' : ''}" data-tko="${i.id}">
        <div class="tkt-n"><label class="tkt-ck" title="Επιλογή για μαζική ανάθεση"><input type="checkbox" data-tsel="${i.id}"${s9.on ? ' checked' : ''}></label>${ix + 1}</div>
        <div style="min-width:0"><div class="tkt-t" title="Άνοιγμα ticket #${esc(i.tid)}">${esc(i.title)}</div>
          <div class="tkt-m"><b style="color:var(--ink)">${esc(i.client)}</b><span>#${esc(i.tid)}</span>${i.pkg ? `<span class="tkp-flag pkg">${esc(i.pkg)}</span>` : ''}
            ${i.prod || i.area ? `<span class="tkp-chip">${esc(i.prod || i.area)}</span>` : ''}${i.taskSt ? `<span>· εργασία: ${esc(i.taskSt)}</span>` : ''}
            <span>· περιμένει ${waitTxt(i.waitH)}</span></div>
          <ul class="tkt-why">${why.map(w => `<li class="k-${w.k}"><span aria-hidden="true">${TK_ICON[w.k] || '•'}</span>${esc(w.t)}</li>`).join('')}</ul>
          <div class="tkt-time"><span>⏱ Θέλει ~${esc(effTxt(i))}</span><span>📅 Λήξη τώρα: <b${late ? ' style="color:#c0392b"' : ''}>${i.due ? dd(i.due) + (late ? ' · εκπρόθεσμη' : '') : 'καμία'}</b></span></div></div>
        <div class="tkt-who tkt-act">${cur}${prop}${i.note ? `<div class="tkt-alt">↪ ${esc(i.note)}</div>` : ''}
          <div class="tkt-ctl">
            <select class="inp tkt-sw" data-tw="${i.id}" aria-label="Σε ποιον">${opts(i)}</select>
            <input type="date" class="inp tkt-sd" data-td="${i.id}" value="${esc(s9.due)}" min="${esc(T.at.slice(0, 10))}" aria-label="Παράδοση στον πελάτη" title="Παράδοση στον πελάτη (λήξη εργασίας)">
            <button class="btn btn-p btn-sm" data-tgo="${i.id}"${changes(i) ? '' : ' disabled'}>${s9.who && s9.who === i.holder ? 'Ορισμός' : 'Ανάθεση'}</button>
          </div></div>
      </div>`;
    }
    if (!list.length) { html = `<div class="empty" style="padding:36px">${all.length ? 'Κανένα ticket με αυτά τα φίλτρα.' : '✓ Κανένα ticket δεν περιμένει εμάς — όλα είναι στον πελάτη ή κλειστά.'}</div>`; }
    if (list.length > shown) { html += `<button class="btn btn-o btn-sm" id="tktMore" style="margin-top:6px">Δείξε κι άλλα (${list.length - shown})</button>`; }
    const nSel = all.filter(i => selOf(i).on).length;
    const nChg = list.filter(i => i.sug && i.sug !== i.holder).length;
    const bar = `<div class="tkt-bulk">
      <button class="fchip" data-tbulk="sug" title="Τσεκάρει όσα η πρόταση αλλάζει άνθρωπο (στη λίστα που βλέπεις)">☑ Όσα προτείνεται αλλαγή (${nChg})</button>
      <button class="fchip" data-tbulk="none"${nSel ? '' : ' disabled'}>Καμία επιλογή</button>
      <span class="fbar-sp"></span>
      <span class="mut" style="font-size:12px">${nSel ? '<b style="color:var(--ink)">' + nSel + '</b> επιλεγμένα' : 'τσέκαρε tickets για μαζική ανάθεση'}</span>
      <button class="btn btn-p btn-sm" data-tbulk="go"${nSel ? '' : ' disabled'}>Ανάθεση επιλεγμένων…</button></div>`;
    const hot = p => p.urg > 2 * p.hd;
    const side = `<div class="tks-card tkt-side"><div class="tks-h"><b>Ποιος παίρνει τι</b><span class="mut">κλικ = μόνο τα δικά του</span></div>
      ${T.people.map(p => `<div class="tkt-pp${f.tWho === p.id ? ' on' : ''}" data-twho="${p.id}" title="Κρατά ${p.tickets || 0} tickets${p.ticketsWait ? ` (+${p.ticketsWait} σε αναμονή πελάτη)` : ''} · ${p.load} ανοιχτές εργασίες συνολικά (tickets + έργα) · ~${p.hrs} ώρ. δουλειάς · ~${p.urg} ώρ. επείγοντα · ${p.hd} ωφέλιμες ώρες/ημέρα">
        <div class="tkt-av">${esc(ini(p.name))}</div>
        <div style="min-width:0"><b>${esc(p.name)}${p.away ? ' · 🌴 άδεια' : ''}</b><small>${p.load} εργασίες συνολικά · ~${Math.round(p.urg)} ώρ. επείγοντα · ελεύθερος από ${dd(p.free)}</small>
          <div class="tkt-ld"><i class="${hot(p) ? 'hot' : ''}" style="width:${Math.max(3, Math.min(100, p.urg / (5 * p.hd) * 100)).toFixed(0)}%"></i></div></div>
        <div class="tkt-cnt">${p.tickets || 0}<small>tickets${p.ticketsWait ? ` +${p.ticketsWait} ⏳` : ''}</small>${p.next ? `<small style="color:#12804f">+${p.next} ${p.next === 1 ? 'πρόταση' : 'προτάσεις'}</small>` : ''}</div></div>`).join('')}
      <div class="tks-note" style="margin-top:8px">Μπάρα = επείγουσα δουλειά (εκπρόθεσμα, λήξη σε 2 εργάσιμες, Επείγουσα+) σε σχέση με μία εβδομάδα του· κόκκινη πάνω από 2 ημέρες.
        Δεξιά = πόσα tickets <b>κρατά τώρα</b> (ίδιος αριθμός με τον Προθάλαμο) και, με πράσινο, πόσα της λίστας του προτείνονται.
        «Εργασίες συνολικά» = tickets + εργασίες έργων. Ο Ντελής και η Ευστρατιάδου δεν προτείνονται.</div></div>`;
    $('#tksBody').innerHTML = tiles + `<div class="tkp-legend" style="margin:2px 0 10px"><b>Σειρά</b> = πόση ώρα περιμένει ο πελάτης, αν δεν πήρε απάντηση ή ξαναέγραψε, SLA/πακέτο, επείγον, προτεραιότητα, λήξη, ακινησία, επανάληψη.
      <b>Πρόταση</b> = όποιος έχει δουλέψει τον πελάτη/προϊόν και το <b>παραδίδει νωρίτερα</b> με όσα έχει ήδη μπροστά του (κάθε πρόταση γεμίζει το πρόγραμμά του — η σειρά μετράει).
      Χρόνος ticket = εκτίμηση της εργασίας, αλλιώς τυπικός χρόνος παρόμοιων tickets (${T.typ}΄). <b>Αποφασίζετε εσείς</b> — η ανάθεση δίνει εργασία + μπάλα, έναρξη ${dd(T.start)} και λήξη = παράδοση.</div>
      <div class="tkt-wrap"><div>${bar}${html}</div>${side}</div>`;
  };
  /* Ανάθεση: ΙΔΙΟΣ δρόμος με την καρτέλα (save_task) — ανάθεση + μπάλα + έναρξη/λήξη, με τις ειδοποιήσεις της.
     force: η επικάλυψη με άλλες εργασίες του είναι ήδη μέσα στον υπολογισμό της παράδοσης. */
  const assignOne = async i => {
    const s9 = selOf(i);
    const due = s9.due || T.start, start = T.start <= due ? T.start : due;
    const body = {task: i.task, assignee: s9.who, ball: s9.who, start, due, force: 1};
    return api('save_task', body);
  };
  const nameOf = id => (T.admins.find(a => a.id === +id) || {}).name || '';
  const doAssign = async ids => {
    const items = T.items.filter(i => ids.includes(i.id));
    const bad = items.filter(i => !selOf(i).who || !i.task);
    if (bad.length) { toast('Διάλεξε άνθρωπο για: #' + bad.map(i => i.tid).join(', #'), true); return; }
    const lines = items.map(i => `#${i.tid} ${i.title.slice(0, 48)}\n     → ${nameOf(selOf(i).who)} · παράδοση ${dd(selOf(i).due)}${i.holder && i.holder !== selOf(i).who ? ' (από ' + i.holderName + ')' : ''}`).join('\n');
    const ok = await window.CNP.cnpDialog({title: items.length === 1 ? 'Ανάθεση ticket' : 'Ανάθεση ' + items.length + ' tickets',
      body: lines + '\n\nΟ καθένας θα πάρει την εργασία και τη μπάλα, με λήξη την ημερομηνία παράδοσης, και θα ειδοποιηθεί.', ok: 'Ανάθεση'});
    if (!ok) { return; }
    let okN = 0; const errs = [];
    for (const i of items) {
      try { const r = await assignOne(i); if (r && r.error) { errs.push('#' + i.tid + ': ' + r.error); } else { okN++; delete sel[i.id]; } }
      catch (e) { errs.push('#' + i.tid + ': ' + e.message); }
    }
    if (errs.length) { await window.CNP.cnpDialog({title: okN + ' έγιναν · ' + errs.length + ' δεν έγιναν', body: errs.join('\n'), cancel: null, ok: 'Εντάξει'}); }
    else { toast(okN === 1 ? 'Ανατέθηκε' : 'Ανατέθηκαν ' + okN + ' tickets'); }
    await loadT(true);
  };

  /* ═══ 🔥 ΠΙΕΣΗ ΠΕΛΑΤΩΝ (11/12/2026) ═══
     Ποιος πελάτης πιέζει την υποστήριξη, για ποια θέματα, και ΑΝ ΡΩΤΑΕΙ ΤΑ ΙΔΙΑ ξανά και ξανά — η βάση για
     επισήμανση επαναλαμβανόμενων θεμάτων και για το «ποιος πρέπει να αρχίσει να χρεώνεται».
     Βαθμός πίεσης = tickets + ώρες δουλειάς μας + tickets σε επανάληψη + ½ × μηνύματα του πελάτη.
     Επαναλήψεις: ο server (tk_stats → clusters) ενώνει tickets του ίδιου πελάτη με κοινές ουσιαστικές λέξεις. */
  const wd = w => wordShow[w] || String(w).replace(/σ$/, 'ς');
  const fmt1 = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
  const ini = nm => { const p = String(nm).replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean); return ((p[0] || '?')[0] + (p[1] ? p[1][0] : (p[0] || '')[1] || '')).toUpperCase(); };
  const clientAgg = (list, nd) => {
    const months = Math.max(nd / 30.44, 7 / 30.44);
    const inList = new Set(list.map(r => r.id));
    const clus = (D.clusters || []).map(c => Object.assign({}, c, {ids: c.ids.filter(id => inList.has(id))})).filter(c => c.ids.length >= 2);
    const repOf = {}; clus.forEach(c => c.ids.forEach(id => { repOf[id] = c.id; }));
    const m = new Map();
    list.forEach(r => {
      const k = r.cid ? 'c' + r.cid : 'n' + tksFold(r.client).trim();
      let a = m.get(k);
      if (!a) { a = {k, cid: r.cid, names: {}, rows: [], mins: 0, msgs: 0, th: new Map(), rep: 0, clus: []}; m.set(k, a); }
      a.names[r.client] = (a.names[r.client] || 0) + 1; a.rows.push(r); a.mins += r.mins || 0; a.msgs += r.msgs || 0;
      const t = themeOf(r); a.th.set(t, (a.th.get(t) || 0) + 1); if (repOf[r.id]) { a.rep++; }
    });
    clus.forEach(c => { const k = c.cid ? 'c' + c.cid : 'n' + tksFold(c.client).trim(); const a = m.get(k); if (a) { a.clus.push(c); } });
    const out = [...m.values()].map(a => {
      a.name = Object.entries(a.names).sort((x, y) => y[1] - x[1])[0][0];
      a.n = a.rows.length; a.hours = a.mins / 60; a.rate = a.n / months; a.hRate = a.hours / months;
      a.score = a.n + a.hours + a.rep + a.msgs / 2;
      a.pkg = (a.cid && D.pkg && D.pkg[a.cid]) || null;
      a.over = !!(a.pkg && a.pkg.quota && a.rate > a.pkg.quota);
      a.bill = !a.pkg && (a.rate >= 4 || a.hRate >= 3);
      a.themes = [...a.th.entries()].sort((x, y) => y[1] - x[1]);
      return a;
    }).sort((x, y) => y.score - x.score || y.n - x.n);
    return {list: out, clus, months};
  };
  const spark = (rows, nd) => {
    const [a] = span(), t0 = new Date(a + 'T12:00').getTime();
    const byMonth = nd > 190, nb = byMonth ? Math.ceil(nd / 30.44) : Math.ceil(nd / 7);
    const bins = new Array(Math.max(1, nb)).fill(0);
    rows.forEach(r => { const i = Math.min(bins.length - 1, Math.floor((new Date(r.d + 'T12:00').getTime() - t0) / 864e5 / (byMonth ? 30.44 : 7))); if (i >= 0) { bins[i]++; } });
    const mx = Math.max(1, ...bins), W = 120, H = 30, bw = W / bins.length;
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Ρυθμός ανά ${byMonth ? 'μήνα' : 'εβδομάδα'}">${bins.map((v, i) =>
      `<rect x="${(i * bw + 0.6).toFixed(1)}" y="${v ? (H - 2 - (H - 4) * v / mx).toFixed(1) : H - 2}" width="${Math.max(1.2, bw - 1.2).toFixed(1)}" height="${v ? ((H - 4) * v / mx + 2).toFixed(1) : 2}" rx="1.5" fill="${v ? TKS_NEW : 'var(--line)'}"><title>${byMonth ? 'μήνας' : 'εβδομάδα'} ${i + 1}: ${v} tickets</title></rect>`).join('')}</svg>`;
  };
  const tRow = r => `<div class="tkp-t" data-tko="${r.id}" title="Άνοιγμα ticket #${esc(r.tid)}"><span class="mut">${r.d.slice(8, 10)}/${r.d.slice(5, 7)}</span><span class="mut">#${esc(r.tid)}</span><span class="tt">${esc(r.title)}</span><span>${tkStPill(r.status)}</span></div>`;
  const pressureHtml = (list, nd) => {
    const A = clientAgg(list, nd), cls = A.list;
    if (!cls.length) { return `<div class="card"><div class="empty" style="padding:36px">Κανένα ticket με αυτά τα φίλτρα — βγάλε κάποια επιλογή ή άλλαξε περίοδο.</div></div>`; }
    const tot = list.length, top5 = cls.slice(0, 5).reduce((x, a) => x + a.n, 0);
    const hrs = cls.reduce((x, a) => x + a.hours, 0), hrs5 = cls.slice(0, 5).reduce((x, a) => x + a.hours, 0);
    const repT = A.clus.reduce((x, c) => x + c.ids.length, 0);
    const billN = cls.filter(a => a.bill).length, overN = cls.filter(a => a.over).length;
    const maxS = cls[0].score || 1;
    const tile = (n, l, sub, col, ic) => `<div class="su-stat"><div class="ic" style="background:${col}1a;color:${col}">${ic || I.ticket}</div><div><div class="n">${n}</div><div class="l">${l}${sub ? ` · <span>${sub}</span>` : ''}</div></div></div>`;
    const shown = f.pAll ? cls : cls.slice(0, 20);
    const row = (a, i) => {
      const open = f.open === a.k;
      const badges = [
        a.over ? `<span class="tkp-flag over" title="Ρυθμός ${fmt1(a.rate)} tickets/μήνα — το πακέτο ${esc(a.pkg.name)} δίνει ${a.pkg.quota}">⚠ Πάνω από το πακέτο</span>` : '',
        a.bill ? `<span class="tkp-flag bill" title="Χωρίς πακέτο/συμβόλαιο και ${fmt1(a.rate)} tickets/μήνα · ${fmt1(a.hRate)} ώρες/μήνα">💶 Υποψήφιος για χρέωση</span>` : '',
        a.clus.length ? `<span class="tkp-flag rep" title="${a.rep} tickets σε ${a.clus.length} θέματα που ξαναρωτήθηκαν">⟳ ${a.clus.length} ${a.clus.length === 1 ? 'θέμα ξανά' : 'θέματα ξανά'}</span>` : '',
        a.pkg && a.pkg.name ? `<span class="tkp-flag pkg">${esc(a.pkg.name)}${a.pkg.quota ? ' · ' + a.pkg.quota + '/μήνα' : ''}</span>` : '',
        a.pkg && a.pkg.contract ? `<span class="tkp-flag pkg" title="${esc(a.pkg.contract)}">Συμβόλαιο</span>` : '',
        !a.pkg && a.cid ? `<span class="tkp-flag none">χωρίς πακέτο</span>` : ''].join('');
      let h = `<div class="tkp-row${i < 3 ? ' top' : ''}${open ? ' open' : ''}" data-pcl="${esc(a.k)}" aria-expanded="${open}">
        <div class="tkp-rank">${i + 1}</div><div class="tkp-av">${esc(ini(a.name))}</div>
        <div style="min-width:0"><div class="tkp-name" title="${esc(a.name)}">${esc(a.name)}</div>
          <div class="tkp-sub">${badges}${a.themes.filter(([t]) => t !== 'Αταξινόμητο').slice(0, 3).map(([t, n]) => `<span class="tkp-chip" title="${esc(t)}: ${n}">${esc(t)} · ${n}</span>`).join('')}</div></div>
        <div class="tkp-k"><b>${a.n}</b><small>tickets · ${fmt1(a.rate)}/μήνα</small></div>
        <div class="tkp-k m2"><b>${a.hours ? fmt1(a.hours) : '0'}<span style="font-size:11px;font-weight:600"> ώρ.</span></b><small>δουλειά μας</small></div>
        <div class="tkp-k m3"><b>${a.msgs}</b><small>μηνύματα πελάτη</small></div>
        <div class="tkp-spark" title="Ρυθμός στην περίοδο">${spark(a.rows, nd)}</div>
        <div class="tkp-score"><div class="tkp-bar"><i style="width:${Math.max(4, a.score / maxS * 100).toFixed(1)}%"></i></div><small>πίεση <b style="color:var(--ink)">${fmt1(a.score)}</b></small></div>
      </div>`;
      if (open) {
        const usage = a.pkg && a.pkg.quota ? Math.round(a.rate / a.pkg.quota * 100) : 0;
        h += `<div class="tkp-det">
          <div><h4>Επαναλαμβανόμενα θέματα</h4>
            ${a.clus.length ? a.clus.map(c => { const rs = c.ids.map(id => list.find(r => r.id === id)).filter(Boolean);
              const sp = Math.round((new Date(c.last + 'T12:00') - new Date(c.first + 'T12:00')) / 864e5);
              return `<div class="tkp-cl"><div class="tkp-cl-h"><b>${c.words.length ? c.words.map(w => '«' + esc(wd(w)) + '»').join(' · ') : esc(c.theme || 'Ίδιο θέμα')}</b>
                <span class="mut">${sp > 1 ? 'σε ' + sp + ' ημέρες' : sp === 1 ? 'σε 2 διαδοχικές ημέρες' : 'την ίδια μέρα'}${c.theme ? ' · ' + esc(c.theme) : ''}</span><span class="tkp-cl-n">×${rs.length}</span></div>
                <div class="tkp-tl">${rs.map(tRow).join('')}</div></div>`; }).join('')
              : `<div class="tkp-ok">✓ Κανένα θέμα δεν ξαναρωτήθηκε σε αυτή την περίοδο.</div>`}
          </div>
          <div><h4>Θέματα</h4>${rank('theme', a.themes, a.n, {n: 6})}
            <div class="tkp-quota${a.over ? ' over' : ''}">${a.pkg && a.pkg.quota
              ? `<div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px"><b>Πακέτο ${esc(a.pkg.name)}</b><span>${fmt1(a.rate)} / ${a.pkg.quota} tickets τον μήνα · ${usage}%</span></div><div class="tkp-bar"><i style="width:${Math.min(100, usage)}%"></i></div>`
              : `<div style="font-size:12px"><b>${a.pkg && a.pkg.contract ? esc(a.pkg.contract) : 'Χωρίς πακέτο υποστήριξης'}</b> · ${fmt1(a.rate)} tickets και ${fmt1(a.hRate)} ώρες δουλειάς τον μήνα${a.bill ? ' — <b style="color:#a86b00">καλή υποψηφιότητα για χρέωση</b>' : ''}.</div>`}</div>
            <h4 style="margin-top:14px">Όλα τα tickets (${a.n})</h4><div class="tkp-tl">${[...a.rows].reverse().slice(0, 12).map(tRow).join('')}</div>
            ${a.n > 12 ? `<div class="tks-note">+${a.n - 12} ακόμη — δες τα στην Επισκόπηση με επιλογή πελάτη.</div>` : ''}
          </div></div>`;
      }
      return h;
    };
    return `
      <div class="cl-tiles">
        ${tile(cls.length, 'πελάτες με tickets', fmt1(tot / cls.length) + ' ticket ο καθένας', TKS_NEW, I.users)}
        ${tile(Math.round(top5 / tot * 100) + '%', 'των tickets από τους 5 πρώτους', top5 + ' από ' + tot, '#7b5cd6', I.chart)}
        ${tile(A.clus.length, 'θέματα που ξαναρωτήθηκαν', repT + ' tickets', TKS_CLOSED, I.ticket)}
        ${tile(fmt1(hrs) + ' ώρ.', 'δουλειά σε tickets', hrs ? Math.round(hrs5 / hrs * 100) + '% στους 5 πρώτους' : '', '#16a26a', I.clock)}
        ${tile(billN + overN, 'για συζήτηση χρέωσης', billN + ' χωρίς πακέτο · ' + overN + ' πάνω από πακέτο', billN + overN ? '#e2515f' : '#6b7a90', I.coin || I.ticket)}
      </div>
      <div class="tks-card">
        <div class="tks-h"><b>Ποιος πιέζει την υποστήριξη</b><span class="mut">κλικ σε πελάτη → θέματα, επαναλήψεις, πακέτο</span></div>
        <div class="tkp-legend"><b>Πίεση</b> = tickets + ώρες δουλειάς μας + tickets που ξαναρωτήθηκαν + ½ × μηνύματα του πελάτη.
          <b>💶 Υποψήφιος για χρέωση</b>: χωρίς πακέτο/συμβόλαιο και ≥ 4 tickets ή ≥ 3 ώρες δουλειάς τον μήνα.
          <b>⟳ Θέμα ξανά</b>: tickets του ίδιου πελάτη με το ίδιο αντικείμενο.</div>
        <div class="tkp-list">${shown.map(row).join('')}</div>
        ${cls.length > shown.length ? `<button class="btn btn-o btn-sm" data-pall="1" style="margin-top:10px">Όλοι οι πελάτες (${cls.length})</button>` : ''}
      </div>`;
  };

  /* Η γραμμή φίλτρων ξαναγράφεται ΜΟΝΟ όταν αλλάζει φίλτρο της — όχι όσο γράφεις στην αναζήτηση (κέρσορας). */
  const paint = () => { paintBar(); paintBody(); };
  const paintBar = () => {
    const [a, b] = span();
    /* fbar: περίοδος + κανάλι + τμήμα + αναζήτηση — ΜΙΑ σειρά (UI-STANDARD §3) */
    const tri = f.mode === 'triage';
    const depts = tri ? (T ? [...new Set(T.items.map(r => r.dept).filter(Boolean))].sort() : []) : (D ? [...new Set(D.rows.map(r => r.dept))].sort() : []);
    /* ΝΕΟ στοιχείο .fbar κάθε φορά: έτσι το κινητό (cnpFbarMobile) το συμπτύσσει στο «Φίλτρα» όπως παντού. */
    $('#tksBarW').innerHTML = `<div class="fbar" id="tksBar">`
      + `
      <span class="tks-mode" role="group" aria-label="Προβολή">${[['overview', '📊 Επισκόπηση'], ['pressure', '🔥 Πίεση πελατών'], ['triage', '🎯 Τι να γίνει τώρα']].map(([k, l]) => `<button type="button" class="fchip${f.mode === k ? ' on' : ''}" data-mode="${k}">${l}</button>`).join('')}</span>
      ${tri ? '' : fChip('Περίοδος', fSel('range', [['7', 'Τελευταίες 7 ημέρες'], ['30', 'Τελευταίες 30 ημέρες'], ['90', 'Τελευταίοι 3 μήνες'], ['180', 'Τελευταίοι 6 μήνες'], ['365', 'Τελευταίος χρόνος'], ['custom', 'Από – έως…']], f.range), false, '')}
      ${!tri && f.range === 'custom' ? fChip('Από – έως', `<input type="date" class="fchip-s" data-tk="from" value="${f.from || a}" style="width:126px"><span class="fchip-dash">–</span><input type="date" class="fchip-s" data-tk="to" value="${f.to || b}" style="width:126px">`, true, '') : ''}
      ${tri ? '' : fChip('Κανάλι', fSel('ch', [['', '— όλα —']].concat(Object.entries(TKS_CH)), f.ch), !!f.ch, '')}
      ${depts.length > 1 ? fChip('Τμήμα', fSel('dept', [['', '— όλα —']].concat(depts.map(x => [x, x])), f.dept), !!f.dept, '') : ''}
      ${fChip('Αναζήτηση', `<input class="fchip-s" id="tksQ" value="${esc(f.q)}" placeholder="πελάτης, τίτλος, #αριθμός…" style="width:180px">`, !!f.q, '')}
      <span class="fbar-sp"></span>
      <span class="fbar-note" id="tksN"></span>
      ${tri ? `<button class="fchip" id="tktReload" title="Ξανά υπολογισμός τώρα">↻ Ανανέωση</button>` : ''}
      <button class="fchip" id="tksCsv">${I.download || ''} CSV</button></div>`;
    cnpSearch('tksQ', v => { f.q = v; f.more = 0; paintBody(); });
  };
  const paintBody = () => {
    const list = rows();
    const [a, b] = span(), nd = days().length;
    if (f.mode === 'triage') { $('#tksChips').innerHTML = ''; paintTriage(); return; }
    { const n = $('#tksN'); if (n) { n.textContent = list.length + ' tickets'; } }
    const picks = Object.entries(f.pick);
    $('#tksChips').innerHTML = picks.length ? `<span class="mut" style="font-size:12px;align-self:center">Επιλογή:</span>${picks.map(([k, v]) =>
      `<span class="fchip on">${esc(PICK[k].label)}: <b>${esc(PICK[k].show ? PICK[k].show(v) : v)}</b><span class="fchip-x" data-unpick="${k}" title="Αφαίρεση">✕</span></span>`).join('')}
      <button class="fchip" data-unpick="*">Καθαρισμός</button>` : '';
    if (!D) { return; }
    if (f.mode === 'pressure') { $('#tksBody').innerHTML = pressureHtml(list, nd); return; }
    if (f.mode === 'triage') { paintTriage(); return; }

    /* πλακίδια — όλα μετρούν ΜΕ τα φίλτρα */
    const fr = list.map(r => r.firstH).filter(x => x !== null);
    const byDay = count(list, r => r.d);
    const top = byDay[0];
    const closedN = (f.ch || f.dept || f.q || picks.length) ? list.filter(r => r.closedAt && r.closedAt >= a && r.closedAt <= b).length
      : Object.values(D.closedDays || {}).reduce((x, y) => x + y, 0);
    const openSel = list.filter(r => !['Closed', 'Resolved'].includes(r.status)).length;
    const unans = list.filter(r => r.firstH === null && !['Closed', 'Resolved'].includes(r.status)).length;
    const tile = (n, l, sub, col, act) => `<div class="su-stat"${act ? ` data-tkact="${act}" style="cursor:pointer"` : ''}><div class="ic" style="background:${col}1a;color:${col}">${I.ticket}</div><div><div class="n">${n}</div><div class="l">${l}${sub ? ` · <span>${sub}</span>` : ''}</div></div></div>`;
    const body = `
      <div class="cl-tiles">
        ${tile(list.length, 'νέα tickets', (Math.round(list.length / nd * 10) / 10).toString().replace('.', ',') + ' / ημέρα', TKS_NEW)}
        ${tile(closedN, 'κλεισίματα', 'στην περίοδο', TKS_CLOSED)}
        ${tile(openSel, 'ακόμη ανοιχτά', 'από αυτά · ' + D.openNow + ' συνολικά τώρα', '#7b5cd6')}
        ${tile(fmtH(median(fr)), 'πρώτη απάντηση', 'διάμεσος' + (unans ? ' · ' + unans + ' αναπάντητα' : ''), unans ? '#e2515f' : '#16a26a')}
        ${top ? tile(top[1], 'πιο φορτωμένη μέρα', top[0].split('-').reverse().slice(0, 2).join('/'), '#6b7a90', 'topday') : ''}
      </div>
      <div class="tks-card" style="margin-bottom:14px">
        <div class="tks-h"><b>Ανά ημέρα</b><span class="tks-leg"><i style="background:${TKS_NEW}"></i>νέα</span><span class="tks-leg"><i style="background:${TKS_CLOSED}"></i>κλεισίματα</span>
          <span class="mut" style="margin-left:auto">κλικ σε ημέρα → τι ήρθε εκείνη τη μέρα · Σ/Κ σκιασμένα</span></div>
        ${dayChart(rows('d'))}
      </div>
      <div class="tks-grid">
        <div class="tks-card"><div class="tks-h"><b>Πελάτες</b><span class="mut">ποιοι μας έγραψαν περισσότερο</span></div>
          ${rank('client', count(rows('client'), r => r.client).map(([v, n]) => [v, n]), list.length, {n: 12})}</div>
        <div class="tks-card"><div class="tks-h"><b>Για ποιο θέμα</b>
          <span class="tks-seg">${TKS_THEME.map(([k, l]) => `<button type="button" data-theme="${k}" class="${f.theme === k ? 'on' : ''}">${l}</button>`).join('')}</span></div>
          ${f.theme === 'theme' ? rank('theme', count(rows('theme'), themeOf), list.length, {n: 12})
            : f.theme === 'cause' ? rank('cause', count(rows('cause'), r => r.cause || 'Χωρίς αιτία'), list.length, {n: 12})
            : rank('word', count(rows('word'), wordsOf).filter(p => p[1] > 1), list.length, {n: 14, show: v => wordShow[v] || v, empty: 'Καμία λέξη δεν επαναλαμβάνεται σε 2+ tickets.'})}
          ${(() => { const un = list.filter(r => !r.area && !r.prod).length; return un && f.theme !== 'words' ? `<div class="tks-note">${un} από ${list.length} δεν έχουν ταξινόμηση (κουμπί «Κατηγορία» στο ticket) — δες και τις «Λέξεις τίτλου».</div>` : ''; })()}</div>
        <div class="tks-card"><div class="tks-h"><b>Από πού ήρθαν</b><span class="mut">κανάλι · τμήμα</span></div>
          ${rank('ch', count(rows('ch'), r => r.ch), list.length, {show: v => TKS_CH[v] || v})}
          <div style="height:10px"></div>
          ${rank('dept', count(rows('dept'), r => r.dept), list.length)}</div>
        <div class="tks-card"><div class="tks-h"><b>Πότε έρχονται</b><span class="mut">ημέρα × ώρα</span></div>${heat(rows('slot'))}</div>
      </div>
      <div class="tks-card">
        <div class="tks-h"><b>Τα tickets${picks.length ? ' της επιλογής' : ' της περιόδου'}</b><span class="mut">${list.length} · νεότερα πρώτα · κλικ για άνοιγμα</span></div>
        ${list.length ? `<div style="overflow:auto"><table class="tks-tbl"><thead><tr><th>Ημ/νία</th><th>Ticket</th><th>Πελάτης</th><th class="hm">Θέμα</th><th class="hm">Κανάλι</th><th>Κατάσταση</th><th class="hm">1η απάντηση</th></tr></thead><tbody>
          ${[...list].reverse().slice(0, 60 + f.more).map(r => `<tr class="go" data-tk="${r.id}">
            <td style="white-space:nowrap">${r.d.slice(8, 10)}/${r.d.slice(5, 7)} <span class="mut">${String(r.h).padStart(2, '0')}:00</span></td>
            <td><span class="mut">#${esc(r.tid)}</span> <span class="tt">${esc(r.title)}</span></td>
            <td>${esc(r.client)}</td>
            <td class="hm">${esc(themeOf(r))}${r.cause ? ` <span class="mut">· ${esc(r.cause)}</span>` : ''}</td>
            <td class="hm">${esc(TKS_CH[r.ch] || r.ch)}</td>
            <td>${tkStPill(r.status)}${r.taskSt ? ` <span class="mut" style="font-size:11px">${esc(r.taskSt)}</span>` : ''}</td>
            <td class="hm">${r.firstH === null ? '<span class="mut">—</span>' : fmtH(r.firstH)}</td></tr>`).join('')}
          </tbody></table></div>
          ${list.length > 60 + f.more ? `<button class="btn btn-o btn-sm" id="tksMore" style="margin-top:10px">+${Math.min(100, list.length - 60 - f.more)} ακόμη</button>` : ''}`
          : `<div class="empty" style="padding:30px">Κανένα ticket με αυτά τα φίλτρα — βγάλε κάποια επιλογή ή άλλαξε περίοδο.</div>`}
      </div>`;
    $('#tksBody').innerHTML = body;
  };

  c.innerHTML = `<div id="tksBarW"></div><div class="tks-chips" id="tksChips"></div><div id="tksBody"></div>`;
  /* ένα σημείο για τα κλικ (delegation) — η οθόνη ξαναζωγραφίζεται χωρίς να χάνει τίποτα */
  c.onclick = e => {
    const md = e.target.closest('[data-mode]'); if (md) { f.mode = md.dataset.mode; if (f.mode === 'triage') { f.dept = ''; } paint(); return; }
    const tg = e.target.closest('[data-tgo]'); if (tg) { doAssign([+tg.dataset.tgo]); return; }
    const tb = e.target.closest('[data-tbulk]');
    if (tb) {
      const k = tb.dataset.tbulk;
      if (k === 'sug') { tItems().forEach(i => { if (i.sug && i.sug !== i.holder) { const s9 = selOf(i); s9.on = true; s9.who = i.sug; s9.due = i.sugDue || s9.due; } }); paintTriage(); }
      if (k === 'none') { Object.values(sel).forEach(x => { x.on = false; }); paintTriage(); }
      if (k === 'go') { doAssign(T.items.filter(i => selOf(i).on).map(i => i.id)); }
      return;
    }
    if (e.target.closest('.tkt-act, .tkt-ck, [data-tsel]')) { return; }
    const tko = e.target.closest('[data-tko]'); if (tko) { e.stopPropagation(); window.CNP.openTicketQuick(+tko.dataset.tko); return; }
    const pcl = e.target.closest('[data-pcl]'); if (pcl) { f.open = f.open === pcl.dataset.pcl ? '' : pcl.dataset.pcl; paintBody(); return; }
    if (e.target.closest('[data-pall]')) { f.pAll = 1; paintBody(); return; }
    const tw = e.target.closest('[data-twho]'); if (tw) { f.tWho = f.tWho === +tw.dataset.twho ? 0 : +tw.dataset.twho; f.tMore = 0; paintTriage(); return; }
    if (e.target.closest('#tktMore')) { f.tMore += 60; paintTriage(); return; }
    if (e.target.closest('#tktReload')) { loadT(true); return; }
    const un = e.target.closest('[data-unpick]');
    if (un) { if (un.dataset.unpick === '*') { f.pick = {}; } else { delete f.pick[un.dataset.unpick]; } f.more = 0; paintBody(); return; }
    const pk = e.target.closest('[data-pk]'); if (pk) { togglePick(pk.dataset.pk, pk.dataset.pv); return; }
    const dy = e.target.closest('[data-day]'); if (dy) { togglePick('d', dy.dataset.day); return; }
    const th = e.target.closest('[data-theme]'); if (th) { f.theme = th.dataset.theme; paintBody(); return; }
    const ta = e.target.closest('[data-tkact="topday"]'); if (ta) { const t = count(rows(), r => r.d)[0]; if (t) { togglePick('d', t[0]); } return; }
    const tr = e.target.closest('tr[data-tk]'); if (tr) { window.CNP.openTicketQuick(+tr.dataset.tk); return; }
    if (e.target.closest('#tksMore')) { f.more += 100; paintBody(); return; }
    if (e.target.closest('#tksCsv')) {
      const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      if (f.mode === 'triage') {
        const csv = [['Σειρά', 'Επίπεδο', 'Ticket', 'Τίτλος', 'Πελάτης', 'Περιμένει (ώρες)', 'Εργασία', 'Χρόνος (λεπτά)', 'Λήξη τώρα', 'Το κρατά', 'Πρόταση', 'Παράδοση στον πελάτη', 'Γιατί', 'Λόγοι σειράς', 'Βαθμός']]
          .concat(tItems().map((i, n) => [n + 1, LVL[lvlOf(i)][0].replace(/^[^\p{L}]+/u, ''), i.tid, i.title, i.client, i.waitH, i.taskSt, i.eff, i.due || '', i.holderName, i.sugName, i.sugDue || '',
            i.note || ((i.cands[0] && i.cands[0].id === i.sug) ? i.cands[0].why : i.whyWho), i.why.map(w => w.t).join(' | '), i.score]))
          .map(l => l.map(q).join(';')).join('\r\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], {type: 'text/csv;charset=utf-8'}));
        a.download = 'protaseis-tickets-' + T.at.slice(0, 10) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        return;
      }
      if (f.mode === 'pressure') {
        const A = clientAgg(rows(), days().length);
        const csv = [['Πελάτης', 'Tickets', 'Tickets/μήνα', 'Ώρες δουλειάς', 'Μηνύματα πελάτη', 'Tickets σε επανάληψη', 'Θέματα ξανά', 'Πίεση', 'Πακέτο', 'Όριο/μήνα', 'Σήμανση', 'Κύρια θέματα']]
          .concat(A.list.map(a => [a.name, a.n, fmt1(a.rate), fmt1(a.hours), a.msgs, a.rep, a.clus.map(c => c.words.map(wd).join(' ')).join(' | '), fmt1(a.score),
            a.pkg ? (a.pkg.name || a.pkg.contract || '') : '', a.pkg && a.pkg.quota ? a.pkg.quota : '', [a.over ? 'Πάνω από πακέτο' : '', a.bill ? 'Υποψήφιος για χρέωση' : ''].filter(Boolean).join(', '),
            a.themes.slice(0, 3).map(([t, n]) => t + ' (' + n + ')').join(', ')]))
          .map(l => l.map(q).join(';')).join('\r\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], {type: 'text/csv;charset=utf-8'}));
        const [x, y] = span(); a.download = 'piesi-pelaton-' + x + '_' + y + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        return;
      }
      const csv = [['Ημερομηνία', 'Ώρα', 'Ticket', 'Τίτλος', 'Πελάτης', 'Θέμα', 'Αιτία', 'Κανάλι', 'Τμήμα', 'Κατάσταση', 'Εργασία', '1η απάντηση (ώρες)', 'Έκλεισε']]
        .concat(rows().map(r => [r.d, r.h + ':00', r.tid, r.title, r.client, themeOf(r), r.cause, TKS_CH[r.ch] || r.ch, r.dept, r.status, r.taskSt, r.firstH, r.closedAt || '']))
        .map(l => l.map(q).join(';')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], {type: 'text/csv;charset=utf-8'}));
      const [x, y] = span(); a.download = 'tickets-' + x + '_' + y + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
  };
  c.onchange = async e => {
    const el = e.target;
    if (el.dataset.tsel) { const i = T.items.find(x => x.id === +el.dataset.tsel); if (i) { selOf(i).on = el.checked; paintTriage(); } return; }
    if (el.dataset.tw) {
      const i = T.items.find(x => x.id === +el.dataset.tw);
      if (i) { const s9 = selOf(i); s9.who = +el.value; const cc = i.cands.find(x => x.id === s9.who); if (cc) { s9.due = cc.due; } else if (s9.who === i.holder && i.holderDue) { s9.due = i.holderDue; } s9.on = s9.on || changes(i); paintTriage(); }
      return;
    }
    if (el.dataset.td) { const i = T.items.find(x => x.id === +el.dataset.td); if (i) { selOf(i).due = el.value; paintTriage(); } return; }
    if (el.dataset.fk === 'range') { f.range = el.value; if (f.range === 'custom') { const [a, b] = span(); f.from = f.from || a; f.to = f.to || b; } f.pick = {}; paint(); await load(); paint(); return; }
    if (el.dataset.tk === 'from' || el.dataset.tk === 'to') { f[el.dataset.tk] = el.value; f.pick = {}; await load(); paint(); return; }
    if (el.dataset.fk === 'ch' || el.dataset.fk === 'dept') { f[el.dataset.fk] = el.value; f.more = 0; paint(); }
  };
  if (D) { wordForms(); }
  paint();
  await load();
  paint();
};

/* ═══════════════════════════════════════════════════════════════════════════════════════════
   📥 ΠΡΟΘΑΛΑΜΟΣ TICKETS (12/12/2026) — #/desk
   Αριστερά: «Προς ανάθεση» με σειρά 🐞 Bugs → 💶 Προσφορές/νέες δυνατότητες → υπόλοιπα, και μέσα σε
   κάθε ομάδα κρισιμότητα + παλαιότητα. Δεξιά: ένα κουτί ανά agent με ό,τι κρατά.
   Drag & drop (ή «↦» στο κινητό) φτιάχνει ΣΧΕΔΙΟ — δεν αλλάζει τίποτα μέχρι «✓ Εφαρμογή».
   Αποφασίζουν οι υπεύθυνοι tickets· οι προτάσεις (★) έρχονται από το tk_triage (ποτέ Ντελής/Ευστρατιάδου).
   ═══════════════════════════════════════════════════════════════════════════════════════════ */
function dkStyle() {
  if (document.getElementById('dkStyle')) { return; }
  const st = document.createElement('style'); st.id = 'dkStyle';
  st.textContent = `
.dk-wrap{display:grid;grid-template-columns:minmax(330px,400px) minmax(0,1fr);gap:16px;align-items:start}
.dk-desk{position:sticky;top:8px;background:var(--card);border:1px solid var(--line);border-radius:16px;display:flex;flex-direction:column;max-height:calc(100vh - 120px)}
.dk-desk.over,.dk-box.over{box-shadow:0 0 0 3px #0090dd55;border-color:#0090dd}
.dk-dh{padding:14px 16px 10px;border-bottom:1px solid var(--line)}
.dk-dh b{font-size:15px;color:var(--ink)}.dk-dh .n{float:right;font-weight:800;font-size:20px;color:#c2701a}
.dk-dh small{display:block;color:var(--mut);font-size:11.5px;margin-top:3px}
.dk-seg{display:flex;gap:4px;flex-wrap:wrap;margin-top:9px}
.dk-seg button{font-size:11.5px;padding:3px 9px;border-radius:12px;border:1px solid var(--line);background:none;color:var(--ink);cursor:pointer}
.dk-seg button.on{background:#0090dd;border-color:#0090dd;color:#fff}
.dk-list{overflow:auto;padding:8px 10px 12px;flex:1;min-height:120px}
.dk-grp{font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--mut);margin:10px 4px 6px;display:flex;gap:6px;align-items:center}
.dk-grp i{font-style:normal;background:var(--line);color:var(--ink);border-radius:10px;padding:0 7px;letter-spacing:0}
.dk-card{background:var(--card);border:1px solid var(--line);border-left:4px solid #8291a9;border-radius:10px;padding:8px 10px 8px 10px;margin-bottom:6px;cursor:grab;position:relative;transition:box-shadow .12s,transform .12s}
.dk-card:hover{box-shadow:0 3px 12px rgba(0,40,90,.09)}
.dk-card.dragging{opacity:.45;transform:scale(.98)}
.dk-card.k-bug{border-left-color:#e2515f}.dk-card.k-offer{border-left-color:#7b5cd6}
.dk-card.draft{border-style:dashed;border-left-style:solid;background:#0090dd0b}
.dk-card.ghost{opacity:.42;border-style:dashed}
.dk-t{font-weight:700;font-size:12.5px;color:var(--ink);line-height:1.3;padding-right:24px;cursor:pointer}
.dk-t:hover{text-decoration:underline}
.dk-c{font-size:11px;color:var(--mut);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dk-ch{display:flex;gap:4px;flex-wrap:wrap;margin-top:5px;align-items:center}
.dk-b{font-size:10px;font-weight:700;padding:1px 7px;border-radius:9px;background:var(--line);color:var(--ink);white-space:nowrap}
.dk-b.bug{background:#e2515f1c;color:#c0392b}.dk-b.offer{background:#7b5cd61c;color:#5a3fb0}
.dk-b.l1{background:#e2515f;color:#fff}.dk-b.l2{background:#e2a33c26;color:#a86b00}.dk-b.l4{background:var(--line);color:var(--mut)}
.dk-b.sug{background:#16a26a17;color:#12804f}.dk-b.cw{background:#f86c4920;color:#c04a28}
.dk-b.due{background:#0090dd17;color:#0070b0}.dk-b.late{background:#e2515f17;color:#c0392b}
.dk-go{position:absolute;top:6px;right:6px;width:24px;height:24px;border-radius:7px;border:1px solid var(--line);background:var(--card);cursor:pointer;color:var(--mut);font-size:13px;line-height:20px}
.dk-go:hover{color:#0090dd;border-color:#0090dd}
.dk-boxes{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}
.dk-box{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 12px 10px;min-height:150px;display:flex;flex-direction:column;transition:box-shadow .12s,border-color .12s}
.dk-box.mgr{background:transparent;border-style:dashed}
.dk-bh{display:grid;grid-template-columns:38px minmax(0,1fr) auto;gap:9px;align-items:center}
.dk-av{width:38px;height:38px;border-radius:12px;background:#0090dd;color:#fff;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center}
.dk-box.mgr .dk-av{background:var(--line);color:var(--ink)}
.dk-bh b{font-size:13.5px;color:var(--ink);display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dk-bh small{font-size:11px;color:var(--mut);display:block}
.dk-bn{text-align:right;font-weight:800;font-size:19px;color:var(--ink);line-height:1}
.dk-bn small{font-size:10px;font-weight:600;color:var(--mut)}
.dk-cap{height:7px;border-radius:4px;background:var(--line);overflow:hidden;margin:9px 0 3px;display:flex}
.dk-cap i{display:block;height:100%;background:#0090dd}.dk-cap i.hot{background:#e2515f}.dk-cap i.add{background:repeating-linear-gradient(45deg,#16a26a,#16a26a 4px,#16a26aaa 4px,#16a26aaa 8px)}
.dk-capt{font-size:10.5px;color:var(--mut);display:flex;justify-content:space-between;gap:6px;margin-bottom:6px}
.dk-bl{flex:1;display:flex;flex-direction:column;gap:5px;min-height:40px}
.dk-drop{border:2px dashed var(--line);border-radius:10px;color:var(--mut);font-size:11.5px;text-align:center;padding:10px;margin-top:4px}
.dk-more{font-size:11.5px;color:#0090dd;cursor:pointer;background:none;border:0;padding:3px 0;text-align:left}
.dk-plan{position:sticky;bottom:10px;z-index:20;margin-top:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;
  background:#0d2a45;color:#fff;border-radius:14px;padding:11px 14px;box-shadow:0 10px 30px rgba(0,30,60,.28)}
.dk-plan b{font-size:14px;color:#fff}.dk-plan span{font-size:12px;opacity:.85;color:#fff}
.dk-plan .btn-o{background:transparent;color:#fff;border-color:#ffffff55}
.dk-due{width:122px;flex:none;font-size:11px;border:1px solid var(--line);border-radius:6px;padding:1px 4px;height:22px;background:var(--card);color:var(--ink)}
.dk-empty{color:var(--mut);font-size:12.5px;text-align:center;padding:26px 14px;line-height:1.5}
.dk-legend{font-size:11.5px;color:var(--mut);margin:0 0 12px;line-height:1.5}
.dk-legend b{color:var(--ink)}
.dk-fill label{display:grid;grid-template-columns:20px 12px minmax(0,1fr) auto;gap:8px;align-items:center;padding:6px 4px;border-bottom:1px solid var(--line);font-size:13px;cursor:pointer}
.dk-fill .dot{width:10px;height:10px;border-radius:50%}
.dk-fill small{color:var(--mut);font-size:11px;display:block}
@media(max-width:1000px){.dk-wrap{grid-template-columns:minmax(0,1fr)}.dk-desk{position:static;max-height:none;min-width:0}.dk-list{max-height:60vh}}
.dk-desk,.dk-box,.dk-card{min-width:0}
@media(max-width:768px){.dk-boxes{grid-template-columns:1fr}.dk-card{cursor:default}}`;
  document.head.appendChild(st);
}

R.desk = async function () {
  setTop('Προθάλαμος tickets', 'Τα «Προς ανάθεση» και ποιος παίρνει τι — σύρε σε κουτί, μετά «Εφαρμογή»');
  const me = S.boot.me || {};
  if (!cnpCan('support.tickets') || !me.tkMgr) { cnpDenied('Υποστήριξη → Προθάλαμος tickets (μόνο υπεύθυνοι tickets)'); return; }
  dkStyle();
  const c = $('#content');
  const LS = 'cnpDeskPlan';
  const f = R.desk._f = R.desk._f || {kind: '', sort: 'prio', q: '', open: {}};
  let D = null, T = null;
  let plan = {};
  try { plan = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { plan = {}; }
  const savePlan = () => { try { localStorage.setItem(LS, JSON.stringify(plan)); } catch (e) { /* ιδιωτική περιήγηση */ } };
  const ini = nm => { const p = String(nm || '?').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean); return ((p[0] || '?')[0] + (p[1] ? p[1][0] : (p[0] || '')[1] || '')).toUpperCase(); };
  const dd = d => d ? ['Κυρ', 'Δευ', 'Τρι', 'Τετ', 'Πεμ', 'Παρ', 'Σαβ'][new Date(d + 'T12:00').getDay()] + ' ' + d.slice(8, 10) + '/' + d.slice(5, 7) : '—';
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ς/g, 'σ');
  const todayIso = () => new Date().toISOString().slice(0, 10);

  const load = async () => {
    cnpSkel(c, '<div class="skel" style="height:80px;margin-bottom:14px"></div><div class="skel" style="height:520px"></div>');
    const [a, b] = await Promise.all([api('desk').catch(e => ({error: e.message})), api('tk_triage').catch(e => ({error: e.message}))]);
    if (a.error) { c.innerHTML = `<div class="card"><div class="empty" style="padding:36px">${esc(a.error)}</div></div>`; return false; }
    D = a; T = b.error ? {items: [], people: []} : b;
    /* σχέδιο: κρατάμε μόνο ό,τι υπάρχει ακόμη και ΔΕΝ έχει ήδη γίνει */
    const byT = new Map(D.cards.map(x => [x.task, x]));
    Object.keys(plan).forEach(k => { const x = byT.get(+k); if (!x || plan[k].to === locOrig(x)) { delete plan[k]; } });
    savePlan();
    return true;
  };
  const tri = x => (T.items || []).find(i => i.id === x.ticket) || null;
  const pplOf = id => (T.people || []).find(p => p.id === id) || {urg: 0, hd: 6, free: D.workdays[0], load: 0};
  const locOrig = x => x.desk ? 0 : x.holder;
  const loc = x => (plan[x.task] ? plan[x.task].to : locOrig(x));
  const KR = {bug: 0, offer: 1, '': 2};
  const lvl = x => { const t = tri(x); return t ? t.lvl : 3; };
  const score = x => { const t = tri(x); return (t ? t.score : 15) + Math.min(x.age, 120) / 4; };
  const effM = x => { const t = tri(x); return t && t.eff ? t.eff : 30; };
  /* Παράδοση στον πελάτη για άνθρωπο a: ό,τι επείγον έχει μπροστά του + όσα του βάλαμε στο σχέδιο + ο χρόνος του ticket. */
  const dueFor = (x, a) => {
    const p = pplOf(a), L = lvl(x), hd = p.hd || 6;
    const ahead = (L === 1 ? Math.min((p.urg || 0) * 0.25, hd / 2) : (L === 2 ? 0.5 : 1) * (p.urg || 0))
      + D.cards.filter(y => y.task !== x.task && plan[y.task] && plan[y.task].to === a).reduce((s, y) => s + effM(y) / 60, 0);
    const days = Math.max(1, Math.ceil((ahead + effM(x) / 60) / hd));
    return D.workdays[Math.min(days - 1, D.workdays.length - 1)];
  };
  const setPlan = (task, to) => {
    const x = D.cards.find(y => y.task === task); if (!x) { return; }
    if (to === locOrig(x)) { delete plan[task]; }
    else { plan[task] = {to, due: to ? dueFor(x, to) : null, manual: false}; }
    /* οι υπόλοιπες ημερομηνίες του ίδιου ανθρώπου ξαναϋπολογίζονται (εκτός από όσες άλλαξε ο χρήστης) */
    Object.entries(plan).forEach(([k, v]) => { if (v.to && !v.manual) { const y = D.cards.find(z => z.task === +k); if (y) { v.due = dueFor(y, v.to); } } });
    savePlan(); paint();
  };
  const sorted = arr => arr.slice().sort((a, b) => {
    if (f.sort === 'age') { return b.age - a.age; }
    if (f.sort === 'crit') { return lvl(a) - lvl(b) || score(b) - score(a); }
    return KR[a.kind] - KR[b.kind] || (lvl(a) === 4) - (lvl(b) === 4) || score(b) - score(a);
  });
  const LV = {1: ['l1', '⚡ Κρίσιμο'], 2: ['l2', '▲ Υψηλό'], 3: ['', 'Κανονικό'], 4: ['l4', '🗄 Παλιό']};
  const card = (x, where) => {
    const t = tri(x), L = lvl(x), pl = plan[x.task];
    const late = x.due && x.due < todayIso();
    const sugB = where === 'desk' && t && t.sug ? `<span class="dk-b sug" title="${esc((t.cands && t.cands[0] && t.cands[0].id === t.sug) ? t.cands[0].why : (t.whyWho || ''))}">★ ${esc((t.sugName || '').split(' ')[0])} · ${dd(t.sugDue)}</span>` : '';
    const dueB = pl && pl.to ? `<input type="date" class="dk-due" data-pdue="${x.task}" value="${esc(pl.due || '')}" min="${todayIso()}" title="Παράδοση στον πελάτη">`
      : (x.due ? `<span class="dk-b ${late ? 'late' : 'due'}">📅 ${dd(x.due)}${late ? ' · εκπρόθ.' : ''}</span>` : '');
    const why = t ? t.why.slice().sort((a, b) => b.p - a.p).slice(0, 3).map(w => '• ' + w.t).join('\n') : '';
    return `<div class="dk-card k-${x.kind || 'n'}${pl ? ' draft' : ''}" draggable="true" data-tk="${x.task}" title="${esc(why)}">
      <div class="dk-t" data-open="${x.ticket}">${esc(x.title)}</div>
      <button class="dk-go" data-go="${x.task}" title="Μεταφορά σε…" aria-label="Μεταφορά σε">↦</button>
      <div class="dk-c">${esc(x.client)} · #${esc(x.tid)} · πριν ${x.age} ημ.</div>
      <div class="dk-ch">${x.kind ? `<span class="dk-b ${x.kind}" title="${esc(x.kindWhy)}">${x.kind === 'bug' ? '🐞 Bug' : '💶 Προσφορά / νέο'}</span>` : ''}
        ${L !== 3 ? `<span class="dk-b ${LV[L][0]}">${LV[L][1]}</span>` : ''}
        ${x.custWait ? '<span class="dk-b cw">⏳ περιμένει πελάτη</span>' : ''}
        ${where !== 'desk' && !pl ? `<span class="dk-b" style="background:${esc(x.stColor || '#8291a9')}22">${esc(x.stTitle)}</span>` : ''}
        ${where === 'desk' && x.prev && !pl ? `<span class="dk-b" title="Ποιος το είχε πριν τον προθάλαμο">ήταν: ${esc((nameOf(x.prev) || '').split(' ')[0])}</span>` : ''}
        ${pl ? `<span class="dk-b sug">σχέδιο${pl.to ? '' : ' → προθάλαμος'}</span>` : ''}
        ${sugB}${dueB}${x.timer ? `<span class="dk-b cw" title="Τρέχει χρονόμετρο">⏱ ${esc((nameOf(x.timer) || '').split(' ')[0])}</span>` : ''}</div>
    </div>`;
  };
  const nameOf = id => (D.admins.find(a => a.id === +id) || {}).name || '';
  const paint = () => {
    const cards = D.cards;
    const q = fold(f.q);
    const match = x => !q || fold(x.title + ' ' + x.client + ' ' + x.tid).includes(q);
    const desk = sorted(cards.filter(x => loc(x) === 0 && match(x) && (!f.kind || (f.kind === 'n' ? !x.kind : x.kind === f.kind))));
    const deskAll = cards.filter(x => loc(x) === 0);
    const nPlan = Object.keys(plan).length;
    /* κουτιά: agents με ιστορικό tickets (tk_triage.people) + όποιος κρατά τώρα κάτι· υπεύθυνοι στο τέλος, διακεκομμένοι */
    const ids = new Set((T.people || []).map(p => p.id));
    cards.forEach(x => { const l = loc(x); if (l) { ids.add(l); } });
    const boxIds = [...ids].filter(id => D.admins.some(a => a.id === id)).sort((a, b) => (D.mgr.includes(a) - D.mgr.includes(b)) || nameOf(a).localeCompare(nameOf(b), 'el'));
    const tile = (n, l, sub, col, ic) => `<div class="su-stat"><div class="ic" style="background:${col}1a;color:${col}">${ic || I.ticket}</div><div><div class="n">${n}</div><div class="l">${l}${sub ? ` · <span>${sub}</span>` : ''}</div></div></div>`;
    const grpHead = (k, n) => `<div class="dk-grp">${k === 'bug' ? '🐞 Bugs / βλάβες' : k === 'offer' ? '💶 Προσφορές & νέες δυνατότητες' : 'Υπόλοιπα'} <i>${n}</i></div>`;
    let deskHtml = '';
    if (f.sort === 'prio') {
      for (const k of ['bug', 'offer', '']) { const g = desk.filter(x => x.kind === k); if (g.length) { deskHtml += grpHead(k, g.length) + g.map(x => card(x, 'desk')).join(''); } }
    } else { deskHtml = desk.map(x => card(x, 'desk')).join(''); }
    if (!desk.length) {
      deskHtml = `<div class="dk-empty">${deskAll.length ? 'Κανένα με αυτά τα φίλτρα.' : (D.desk ? '✓ Ο προθάλαμος είναι άδειος — όλα έχουν άνθρωπο.' : 'Ο προθάλαμος δεν έχει στηθεί ακόμη.<br>Πάτα <b>«📥 Μεταφορά στον προθάλαμο…»</b> για να μαζέψεις εδώ τα tickets όλων — ή σύρε ένα ticket εδώ από κουτί.')}</div>`;
    }
    const box = id => {
      const mine = sorted(cards.filter(x => loc(x) === id).filter(match));
      const p = pplOf(id), hd = p.hd || 6, wk = 5 * hd;
      const addH = cards.filter(x => plan[x.task] && plan[x.task].to === id).reduce((s, x) => s + effM(x) / 60, 0);
      const inN = cards.filter(x => plan[x.task] && plan[x.task].to === id).length;
      const outN = cards.filter(x => plan[x.task] && locOrig(x) === id && plan[x.task].to !== id).length;
      const isMgr = D.mgr.includes(id);
      const open = f.open[id];
      const show = open ? mine : mine.slice(0, 6);
      return `<div class="dk-box${isMgr ? ' mgr' : ''}" data-drop="${id}">
        <div class="dk-bh"><div class="dk-av">${esc(ini(nameOf(id)))}</div>
          <div style="min-width:0"><b>${esc(nameOf(id))}${p.away ? ' · 🌴' : ''}</b><small>${isMgr ? 'υπεύθυνος — δεν προτείνεται' : `ελεύθερος από ${dd(p.free)}`}</small></div>
          <div class="dk-bn" title="${mine.filter(x => !x.custWait).length} tickets για δουλειά${mine.some(x => x.custWait) ? ' + ' + mine.filter(x => x.custWait).length + ' σε αναμονή πελάτη' : ''}">${mine.filter(x => !x.custWait).length}<br><small>tickets${mine.some(x => x.custWait) ? ' +' + mine.filter(x => x.custWait).length + ' ⏳' : ''}</small></div></div>
        ${isMgr ? '' : `<div class="dk-cap" title="Επείγουσα δουλειά ~${Math.round(p.urg || 0)} ώρ. + σχέδιο ~${(Math.round(addH * 10) / 10).toString().replace('.', ',')} ώρ. σε μία εβδομάδα (${wk} ώρ.)">
          <i class="${(p.urg || 0) > 2 * hd ? 'hot' : ''}" style="width:${Math.min(100, (p.urg || 0) / wk * 100).toFixed(0)}%"></i><i class="add" style="width:${Math.min(100, addH / wk * 100).toFixed(0)}%"></i></div>
        <div class="dk-capt"><span>${p.load || 0} εργασίες συνολικά · ~${Math.round(p.urg || 0)} ώρ. επείγοντα</span><span>${inN ? '<b style="color:#12804f">+' + inN + '</b>' : ''}${outN ? ' <b style="color:#c0392b">−' + outN + '</b>' : ''}</span></div>`}
        <div class="dk-bl">${show.map(x => card(x, 'box')).join('')}
          ${mine.length > show.length ? `<button class="dk-more" data-bopen="${id}">+${mine.length - show.length} ακόμη</button>` : ''}
          ${open && mine.length > 6 ? `<button class="dk-more" data-bopen="${id}">λιγότερα</button>` : ''}
          ${mine.length ? '' : '<div class="dk-drop">σύρε εδώ</div>'}</div></div>`;
    };
    const lvlN = n => deskAll.filter(x => lvl(x) === n).length;
    c.innerHTML = `
      <div class="fbar" id="dkBar">
        <button class="fchip" id="dkFill">📥 Μεταφορά στον προθάλαμο…</button>
        ${D.lastBatch ? `<button class="fchip" id="dkUndo" title="Από ${esc(D.lastBatch.by)} · ${esc(D.lastBatch.at.slice(8, 10) + '/' + D.lastBatch.at.slice(5, 7) + ' ' + D.lastBatch.at.slice(11, 16))}">↶ Αναίρεση μεταφοράς (${D.lastBatch.n})</button>` : ''}
        <button class="fchip" id="dkSug" title="Βάζει κάθε ticket του προθαλάμου στο κουτί της πρότασης (★) — ως σχέδιο">★ Προτάσεις στο σχέδιο</button>
        ${fChip('Σειρά', fSel('dksort', [['prio', 'Bugs → Προσφορές → λοιπά'], ['crit', 'Κρισιμότητα'], ['age', 'Παλαιότητα']], f.sort), f.sort !== 'prio', '')}
        ${fChip('Αναζήτηση', `<input class="fchip-s" id="dkQ" value="${esc(f.q)}" placeholder="τίτλος, πελάτης, #…" style="width:170px">`, !!f.q, '')}
        <span class="fbar-sp"></span><span class="fbar-note">${esc(D.at.slice(11))}</span>
        <button class="fchip" id="dkReload">↻</button>
      </div>
      <div class="cl-tiles">
        ${tile(deskAll.length, 'προς ανάθεση', D.desk ? 'στον προθάλαμο' : 'δεν έχει στηθεί', '#c2701a')}
        ${tile(deskAll.filter(x => x.kind === 'bug').length, 'bugs / βλάβες', 'πρώτα αυτά', '#e2515f')}
        ${tile(deskAll.filter(x => x.kind === 'offer').length, 'προσφορές & νέα', 'πωλήσεις', '#7b5cd6', I.coin)}
        ${tile(lvlN(1), 'κρίσιμα', lvlN(2) + ' υψηλά · ' + lvlN(4) + ' παλιά', '#0090dd', I.clock)}
        ${tile(nPlan, 'στο σχέδιο', nPlan ? 'δεν έχουν εφαρμοστεί' : 'σύρε για να ξεκινήσεις', '#16a26a', I.users)}
      </div>
      <div class="dk-legend"><b>Σειρά στον προθάλαμο</b>: 🐞 bugs/βλάβες και 💶 προσφορές/νέες δυνατότητες πάνω (από τον τύπο εργασίας ή την αιτία, αλλιώς από λέξεις του τίτλου — φαίνεται στο κουτάκι),
        μετά κρισιμότητα (αναμονή πελάτη, χωρίς απάντηση, SLA/πακέτο, επείγον, λήξη) και παλαιότητα. <b>★</b> = πρόταση με ημερομηνία παράδοσης. Πέρνα το ποντίκι πάνω σε ticket για τους λόγους.
        <b>Σύρε</b> σε κουτί (ή «↦»): γίνεται <b>σχέδιο</b> — τίποτα δεν αλλάζει μέχρι «✓ Εφαρμογή».</div>
      <div class="dk-wrap">
        <div class="dk-desk" data-drop="0">
          <div class="dk-dh"><span class="n">${deskAll.length}</span><b>📥 Προς ανάθεση</b><small>${desk.length !== deskAll.length ? desk.length + ' με τα φίλτρα · ' : ''}σύρε εδώ για να γυρίσει ticket χωρίς άνθρωπο</small>
            <div class="dk-seg">${[['', 'Όλα'], ['bug', '🐞 Bugs'], ['offer', '💶 Προσφορές'], ['n', 'Λοιπά']].map(([k, l]) => `<button data-kind="${k}" class="${f.kind === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
          <div class="dk-list">${deskHtml}</div>
        </div>
        <div class="dk-boxes">${boxIds.map(box).join('')}</div>
      </div>
      ${nPlan ? `<div class="dk-plan"><b>Σχέδιο: ${nPlan} ${nPlan === 1 ? 'αλλαγή' : 'αλλαγές'}</b>
        <span>${[...new Set(Object.values(plan).map(v => v.to))].map(to => (to ? nameOf(to).split(' ')[0] : 'προθάλαμος') + ' ' + Object.values(plan).filter(v => v.to === to).length).join(' · ')}</span>
        <span class="fbar-sp" style="flex:1"></span>
        <button class="btn btn-o btn-sm" id="dkClear">Καθαρισμός</button>
        <button class="btn btn-p btn-sm" id="dkApply">✓ Εφαρμογή</button></div>` : ''}`;
    window.CNP.cnpSearch && cnpSearch('dkQ', v => { f.q = v; paint(); const i = $('#dkQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
  };

  /* ── μεταφορά «σε…» (κινητό / χωρίς σύρσιμο) ── */
  const chooser = async x => {
    const t = tri(x);
    const ids = [...new Set([...(t && t.cands ? t.cands.map(cc => cc.id) : []), ...(T.people || []).map(p => p.id)])].filter(id => D.admins.some(a => a.id === id));
    const opts = [['0', '📥 Προθάλαμος (χωρίς άνθρωπο)']].concat(ids.map(id => [String(id), (t && t.sug === id ? '★ ' : '') + nameOf(id) + ' · έως ' + dd(dueFor(x, id))]))
      .concat(D.admins.filter(a => !ids.includes(a.id)).map(a => [String(a.id), a.name + (D.mgr.includes(a.id) ? ' (υπεύθυνος)' : '')]));
    const ovl = document.createElement('div'); ovl.className = 'ovl show'; ovl.style.zIndex = window.CNP.cnpTopZ() + 10;
    ovl.innerHTML = `<div class="pal-box" style="margin:14vh auto 0;max-width:420px" role="dialog" data-cnp-dlg="1"><div style="padding:18px 20px">
      <b style="font-size:15px;color:var(--ink)">Μεταφορά σε…</b><div class="mut" style="font-size:12px;margin:4px 0 10px">${esc(x.title)}</div>
      <div style="display:flex;flex-direction:column;gap:4px;max-height:56vh;overflow:auto">${opts.map(([v, l]) => `<button class="btn btn-o" style="justify-content:flex-start;text-align:left" data-pick="${v}"${+v === loc(x) ? ' disabled' : ''}>${esc(l)}</button>`).join('')}</div>
      <div style="text-align:right;margin-top:12px"><button class="btn btn-o" data-pick="x">Άκυρο</button></div></div></div>`;
    document.body.appendChild(ovl);
    return new Promise(res => { ovl.onclick = e => { const b = e.target.closest('[data-pick]'); if (b || e.target === ovl) { ovl.remove(); res(b && b.dataset.pick !== 'x' ? +b.dataset.pick : null); } }; });
  };

  /* ── «Μεταφορά στον προθάλαμο…» ── */
  const fillDialog = async () => {
    const st = D.statuses;
    const sel = new Set(st.filter(s => s.def).map(s => s.id));
    const ovl = document.createElement('div'); ovl.className = 'ovl show'; ovl.style.zIndex = window.CNP.cnpTopZ() + 10;
    const holderSum = () => {
      const m = {};
      Object.entries(D.fillHolder).forEach(([k, n]) => { const [s9, h] = k.split(':').map(Number); if (sel.has(s9)) { m[h] = (m[h] || 0) + n; } });
      return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([h, n]) => (+h ? nameOf(+h).split(' ')[0] : 'χωρίς άνθρωπο') + ' ' + n).join(' · ');
    };
    const total = () => st.filter(s => sel.has(s.id)).reduce((a, s) => a + s.n, 0);
    const draw = () => {
      ovl.innerHTML = `<div class="pal-box" style="margin:8vh auto 0;max-width:520px" role="dialog" data-cnp-dlg="1"><div style="padding:20px 22px">
        <b style="font-size:16px;color:var(--ink)">📥 Μεταφορά στον προθάλαμο</b>
        <div class="mut" style="font-size:12.5px;margin:6px 0 12px;line-height:1.5">Τα tickets των καταστάσεων που διαλέγεις πάνε στο «Προς ανάθεση» <b>χωρίς άνθρωπο</b>
          (ανάθεση και μπάλα αδειάζουν). Κρατιέται ποιος τα είχε — φαίνεται «ήταν: …» και υπάρχει <b>αναίρεση</b>. Όσα τρέχει χρονόμετρο μένουν εκεί που είναι.</div>
        <div class="dk-fill">${st.map(s => `<label><input type="checkbox" data-fst="${s.id}"${sel.has(s.id) ? ' checked' : ''}><span class="dot" style="background:${esc(s.color || '#8291a9')}"></span>
          <span>${esc(s.title)}<small>${s.custWait ? 'περιμένει πελάτη — καλύτερα να μείνει' : s.phase === 'after' ? 'η δουλειά έγινε, μένει έλεγχος/τιμολόγηση' : s.phase === 'work' ? 'κάποιος το δουλεύει τώρα' : 'αναμονή'}</small></span><b>${s.n}</b></label>`).join('')}</div>
        <div style="font-size:12px;color:var(--mut);margin-top:10px">Από: ${esc(holderSum() || '—')}</div>
        <div style="display:flex;gap:9px;justify-content:flex-end;margin-top:16px"><button class="btn btn-o" data-fx="no">Άκυρο</button>
          <button class="btn btn-p" data-fx="go"${total() ? '' : ' disabled'}>Μεταφορά ${total()} tickets</button></div></div></div>`;
    };
    draw(); document.body.appendChild(ovl);
    return new Promise(res => {
      ovl.onchange = e => { const id = +e.target.dataset.fst; if (id) { if (e.target.checked) { sel.add(id); } else { sel.delete(id); } draw(); } };
      ovl.onclick = e => { const b = e.target.closest('[data-fx]'); if (b || e.target === ovl) { ovl.remove(); res(b && b.dataset.fx === 'go' ? [...sel] : null); } };
    });
  };

  const run = async () => { if (await load()) { paint(); } };
  /* ── κλικ ── */
  c.onclick = async e => {
    const op = e.target.closest('[data-open]'); if (op) { window.CNP.openTicketQuick(+op.dataset.open, () => run()); return; }
    const go = e.target.closest('[data-go]');
    if (go) { const x = D.cards.find(y => y.task === +go.dataset.go); const to = x ? await chooser(x) : null; if (to !== null && x) { setPlan(x.task, to); } return; }
    const kd = e.target.closest('[data-kind]'); if (kd) { f.kind = kd.dataset.kind; paint(); return; }
    const bo = e.target.closest('[data-bopen]'); if (bo) { f.open[bo.dataset.bopen] = !f.open[bo.dataset.bopen]; paint(); return; }
    if (e.target.closest('#dkReload')) { run(); return; }
    if (e.target.closest('#dkClear')) { plan = {}; savePlan(); paint(); return; }
    if (e.target.closest('#dkSug')) {
      let n = 0;
      D.cards.filter(x => loc(x) === 0).forEach(x => { const t = tri(x); if (t && t.sug && !plan[x.task]) { plan[x.task] = {to: t.sug, due: null, manual: false}; n++; } });
      Object.entries(plan).forEach(([k, v]) => { if (v.to && !v.manual) { const y = D.cards.find(z => z.task === +k); if (y) { v.due = dueFor(y, v.to); } } });
      savePlan(); paint(); toast(n ? n + ' tickets μπήκαν στο σχέδιο — έλεγξε και πάτα «Εφαρμογή»' : 'Δεν υπάρχουν προτάσεις για τον προθάλαμο', !n); return;
    }
    if (e.target.closest('#dkFill')) {
      const sts = await fillDialog(); if (!sts || !sts.length) { return; }
      const r = await api('desk_fill', {statuses: sts}).catch(er => ({error: er.message}));
      if (r.error) { toast(r.error, true); return; }
      toast(r.moved + ' tickets στον προθάλαμο' + (r.skipped.length ? ' · ' + r.skipped.length + ' έμειναν (τρέχει χρόνος)' : ''));
      run(); return;
    }
    if (e.target.closest('#dkUndo')) {
      const ok = await window.CNP.cnpDialog({title: 'Αναίρεση μεταφοράς', body: `Τα ${D.lastBatch.n} tickets της μεταφοράς (${D.lastBatch.by}) γυρίζουν στον άνθρωπο και στην κατάσταση που είχαν — όσα είναι ακόμη στον προθάλαμο. Όσα ανατέθηκαν στο μεταξύ μένουν όπως είναι.`, ok: 'Αναίρεση'});
      if (!ok) { return; }
      const r = await api('desk_undo', {batch: D.lastBatch.batch}).catch(er => ({error: er.message}));
      if (r.error) { toast(r.error, true); return; }
      toast(r.back + ' γύρισαν' + (r.kept ? ' · ' + r.kept + ' είχαν ήδη ανατεθεί' : '')); run(); return;
    }
    if (e.target.closest('#dkApply')) {
      const mv = Object.entries(plan).map(([k, v]) => ({task: +k, to: v.to, due: v.due}));
      const lines = mv.map(m => { const x = D.cards.find(y => y.task === m.task); return `#${x.tid} ${x.title.slice(0, 46)}\n     ${x.desk ? 'προθάλαμος' : (nameOf(x.holder) || 'κανείς')} → ${m.to ? nameOf(m.to) + ' · παράδοση ' + dd(m.due) : 'προθάλαμος'}`; }).join('\n');
      const ok = await window.CNP.cnpDialog({title: 'Εφαρμογή σχεδίου · ' + mv.length, body: lines + '\n\nΚάθε άνθρωπος παίρνει εργασία + μπάλα, κατάσταση «Ανατέθηκε», έναρξη και λήξη = παράδοση, και ειδοποιείται.', ok: '✓ Εφαρμογή'});
      if (!ok) { return; }
      const r = await api('desk_apply', {moves: mv}).catch(er => ({error: er.message}));
      if (r.error) { toast(r.error, true); return; }
      plan = {}; savePlan();
      if (r.errors && r.errors.length) { await window.CNP.cnpDialog({title: r.done + ' έγιναν · ' + r.errors.length + ' όχι', body: r.errors.map(x => 'εργασία #' + x.task + ': ' + x.why).join('\n'), cancel: null, ok: 'Εντάξει'}); }
      else { toast(r.done + (r.done === 1 ? ' ανάθεση έγινε' : ' αναθέσεις έγιναν')); }
      run(); return;
    }
  };
  c.onchange = e => {
    const el = e.target;
    if (el.dataset.fk === 'dksort') { f.sort = el.value; paint(); return; }
    if (el.dataset.pdue) { const p = plan[+el.dataset.pdue]; if (p) { p.due = el.value; p.manual = true; savePlan(); } }
  };
  /* ── drag & drop ── */
  c.ondragstart = e => { const k = e.target.closest && e.target.closest('.dk-card'); if (!k) { return; } e.dataTransfer.setData('text/plain', k.dataset.tk); e.dataTransfer.effectAllowed = 'move'; k.classList.add('dragging'); };
  c.ondragend = e => { const k = e.target.closest && e.target.closest('.dk-card'); if (k) { k.classList.remove('dragging'); } $$('.over', c).forEach(x => x.classList.remove('over')); };
  c.ondragover = e => { const z = e.target.closest && e.target.closest('[data-drop]'); if (!z) { return; } e.preventDefault(); e.dataTransfer.dropEffect = 'move'; $$('.over', c).forEach(x => { if (x !== z) { x.classList.remove('over'); } }); z.classList.add('over'); };
  c.ondrop = e => { const z = e.target.closest && e.target.closest('[data-drop]'); if (!z) { return; } e.preventDefault(); z.classList.remove('over'); const tk = +e.dataTransfer.getData('text/plain'); if (tk) { setPlan(tk, +z.dataset.drop); } };
  await run();
};

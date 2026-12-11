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
/* ── Πίεση πελατών ── */
.tks-mode{display:inline-flex;gap:4px}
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
  const f = R.tkstats._f = R.tkstats._f || {range: '30', from: '', to: '', ch: '', dept: '', q: '', pick: {}, theme: 'theme', more: 0, mode: 'overview', open: '', pAll: 0};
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
  const stPill = s => { const col = {Open: '#0090dd', 'In Progress': '#7b5cd6', 'Customer-Reply': '#c2701a', Answered: '#6b7a90', Resolved: '#16a26a', Closed: '#8595ac'}[s] || '#8595ac';
    return `<span class="tks-pill" style="background:${col}1f;color:${col}">${esc({Open: 'Νέο', 'In Progress': 'Σε εξέλιξη', 'Customer-Reply': 'Απάντησε πελάτης', Answered: 'Περιμένει πελάτη', Resolved: 'Ολοκληρώθηκε', Closed: 'Κλειστό'}[s] || s)}</span>`; };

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
  const tRow = r => `<div class="tkp-t" data-tko="${r.id}" title="Άνοιγμα ticket #${esc(r.tid)}"><span class="mut">${r.d.slice(8, 10)}/${r.d.slice(5, 7)}</span><span class="mut">#${esc(r.tid)}</span><span class="tt">${esc(r.title)}</span><span>${stPill(r.status)}</span></div>`;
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
    const depts = D ? [...new Set(D.rows.map(r => r.dept))].sort() : [];
    /* ΝΕΟ στοιχείο .fbar κάθε φορά: έτσι το κινητό (cnpFbarMobile) το συμπτύσσει στο «Φίλτρα» όπως παντού. */
    $('#tksBarW').innerHTML = `<div class="fbar" id="tksBar">`
      + `
      <span class="tks-mode" role="group" aria-label="Προβολή">${[['overview', '📊 Επισκόπηση'], ['pressure', '🔥 Πίεση πελατών']].map(([k, l]) => `<button type="button" class="fchip${f.mode === k ? ' on' : ''}" data-mode="${k}">${l}</button>`).join('')}</span>
      ${fChip('Περίοδος', fSel('range', [['7', 'Τελευταίες 7 ημέρες'], ['30', 'Τελευταίες 30 ημέρες'], ['90', 'Τελευταίοι 3 μήνες'], ['180', 'Τελευταίοι 6 μήνες'], ['365', 'Τελευταίος χρόνος'], ['custom', 'Από – έως…']], f.range), false, '')}
      ${f.range === 'custom' ? fChip('Από – έως', `<input type="date" class="fchip-s" data-tk="from" value="${f.from || a}" style="width:126px"><span class="fchip-dash">–</span><input type="date" class="fchip-s" data-tk="to" value="${f.to || b}" style="width:126px">`, true, '') : ''}
      ${fChip('Κανάλι', fSel('ch', [['', '— όλα —']].concat(Object.entries(TKS_CH)), f.ch), !!f.ch, '')}
      ${depts.length > 1 ? fChip('Τμήμα', fSel('dept', [['', '— όλα —']].concat(depts.map(x => [x, x])), f.dept), !!f.dept, '') : ''}
      ${fChip('Αναζήτηση', `<input class="fchip-s" id="tksQ" value="${esc(f.q)}" placeholder="πελάτης, τίτλος, #αριθμός…" style="width:180px">`, !!f.q, '')}
      <span class="fbar-sp"></span>
      <span class="fbar-note" id="tksN"></span>
      <button class="fchip" id="tksCsv">${I.download || ''} CSV</button></div>`;
    cnpSearch('tksQ', v => { f.q = v; f.more = 0; paintBody(); });
  };
  const paintBody = () => {
    const list = rows();
    const [a, b] = span(), nd = days().length;
    { const n = $('#tksN'); if (n) { n.textContent = list.length + ' tickets'; } }
    const picks = Object.entries(f.pick);
    $('#tksChips').innerHTML = picks.length ? `<span class="mut" style="font-size:12px;align-self:center">Επιλογή:</span>${picks.map(([k, v]) =>
      `<span class="fchip on">${esc(PICK[k].label)}: <b>${esc(PICK[k].show ? PICK[k].show(v) : v)}</b><span class="fchip-x" data-unpick="${k}" title="Αφαίρεση">✕</span></span>`).join('')}
      <button class="fchip" data-unpick="*">Καθαρισμός</button>` : '';
    if (!D) { return; }
    if (f.mode === 'pressure') { $('#tksBody').innerHTML = pressureHtml(list, nd); return; }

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
            <td>${stPill(r.status)}${r.taskSt ? ` <span class="mut" style="font-size:11px">${esc(r.taskSt)}</span>` : ''}</td>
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
    const md = e.target.closest('[data-mode]'); if (md) { f.mode = md.dataset.mode; paint(); return; }
    const tko = e.target.closest('[data-tko]'); if (tko) { e.stopPropagation(); window.CNP.openTicketQuick(+tko.dataset.tko); return; }
    const pcl = e.target.closest('[data-pcl]'); if (pcl) { f.open = f.open === pcl.dataset.pcl ? '' : pcl.dataset.pcl; paintBody(); return; }
    if (e.target.closest('[data-pall]')) { f.pAll = 1; paintBody(); return; }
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
    if (el.dataset.fk === 'range') { f.range = el.value; if (f.range === 'custom') { const [a, b] = span(); f.from = f.from || a; f.to = f.to || b; } f.pick = {}; paint(); await load(); paint(); return; }
    if (el.dataset.tk === 'from' || el.dataset.tk === 'to') { f[el.dataset.tk] = el.value; f.pick = {}; await load(); paint(); return; }
    if (el.dataset.fk === 'ch' || el.dataset.fk === 'dept') { f[el.dataset.fk] = el.value; f.more = 0; paint(); }
  };
  if (D) { wordForms(); }
  paint();
  await load();
  paint();
};

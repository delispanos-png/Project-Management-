/* ═══════════ CloudOn Projects — standalone SPA ═══════════ */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtMin = m => { m = +m || 0; const h = Math.floor(m / 60), r = m % 60; return h && r ? `${h}ω ${r}΄` : h ? `${h}ω` : `${r}΄`; };
const fmtEur = v => (+v || 0).toLocaleString((window.CNP_LOCALE||'el-GR'), {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' €';
/* ═══ ΩΡΑ 24ΩΡΗ, ΠΑΝΤΟΥ ═══
   Το <input type="time"> το ζωγραφίζει ο browser με τη ΔΙΚΗ του γλώσσα: στο ίδιο
   πεδίο άλλος έβλεπε «02:30 PM» κι άλλος «14:30». Ούτε το lang του πεδίου ούτε η
   γλώσσα της σελίδας το αλλάζουν — το μετρήσαμε (23/09/2026). Και η ώρα δεν είναι
   προτίμηση συσκευής: όταν λέμε «η σύσκεψη λήγει 23:40» πρέπει να το διαβάζουν
   όλοι το ίδιο.
   Γι' αυτό γράφουμε δικό μας πεδίο. Η ΤΙΜΗ μένει ακριβώς η ίδια («ΩΩ:ΛΛ»), ώστε
   κάθε υπάρχον `.value` να δουλεύει χωρίς αλλαγή. */
function timeInput(id, value, extra) {
  return `<input type="text" class="inp tinp" ${id ? 'id="' + id + '" ' : ''}value="${esc(value || '')}"`
    + ` maxlength="5" inputmode="numeric" autocomplete="off" placeholder="ωω:λλ"`
    + ` aria-label="Ώρα, 24ωρη μορφή"${extra ? ' ' + extra : ''}>`;
}
/** «9» → 09:00 · «930» → 09:30 · «9:5» → 09:05 · ό,τι δεν στέκει → κενό. */
function cnpTimeNorm(v) {
  const d = String(v || '').replace(/\D/g, '');
  if (!d) { return ''; }
  let h, m;
  if (d.length <= 2) { h = +d; m = 0; }
  else if (d.length === 3) { h = +d.slice(0, 1); m = +d.slice(1); }
  else { h = +d.slice(0, 2); m = +d.slice(2, 4); }
  if (h > 23 || m > 59) { return ''; }
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}
document.addEventListener('input', e => {
  const el = e.target;
  if (!el.classList || !el.classList.contains('tinp')) { return; }
  /* Μόνο ψηφία· η άνω-κάτω τελεία μπαίνει μόνη της ΜΟΛΙΣ βγάζει νόημα. Αν τα δύο
     πρώτα ψηφία δεν είναι ώρα (π.χ. γράφεις «930» για 9:30), δεν τη βάζουμε — θα
     έδειχνε «93:0». Το blur το τακτοποιεί. */
  const raw = el.value.replace(/\D/g, '').slice(0, 4);
  el.value = (raw.length > 2 && +raw.slice(0, 2) <= 23) ? raw.slice(0, 2) + ':' + raw.slice(2, 4) : raw;
});
document.addEventListener('blur', e => {
  const el = e.target;
  if (!el.classList || !el.classList.contains('tinp')) { return; }
  const before = el.value;
  el.value = cnpTimeNorm(el.value);
  /* Η αυτόματη αποθήκευση ακούει το `change` — αν διορθώσαμε τη μορφή, ειδοποίησέ τη. */
  if (el.value !== before) { el.dispatchEvent(new Event('change', {bubbles: true})); }
}, true);

const dShort = d => d ? new Date(d.replace(' ', 'T')).toLocaleDateString((window.CNP_LOCALE||'el-GR'), {day: '2-digit', month: '2-digit'}) : '';
/* ΠΑΝΤΟΥ 24ΩΡΟ. Χωρίς hour12:false η μορφή ακολουθεί τον browser: ο ίδιος χρόνος
   έβγαινε «02:31 μ.μ.» σε έναν υπολογιστή και «14:31» σε άλλον — και σε λίστες
   κλήσεων ή συσκέψεων αυτό διαβάζεται λάθος. Η ώρα είναι δεδομένο, όχι προτίμηση
   συσκευής. */
const tShort = d => d ? new Date(d.replace(' ', 'T')).toLocaleString((window.CNP_LOCALE||'el-GR'), {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false}) : '';
/* Πλήρης ημερομηνία, ΠΑΝΤΑ ηη/μμ/εεεε. Το ISO (2026-08-18) και η αμερικανική
   σειρά δεν εμφανίζονται πουθενά στην εφαρμογή. */
const dFull = d => {
  if (!d) { return ''; }
  const t = new Date(String(d).replace(' ', 'T'));
  if (isNaN(t)) { return String(d); }
  const p2 = n => String(n).padStart(2, '0');
  return `${p2(t.getDate())}/${p2(t.getMonth() + 1)}/${t.getFullYear()}`;
};
/* ── Αναζήτηση: χωρίς τόνους + Greeklish (16/10/2026) ──────────────────────
   cnpFold: πεζά, χωρίς τόνους/διαλυτικά, ς→σ.
   cnpMatch(κείμενο, ερώτημα): ταιριάζει αν το ερώτημα υπάρχει (χωρίς τόνους) Ή αν
   είναι Greeklish που «διαβάζεται» σαν το ελληνικό κείμενο: «giannis» → Γιάννης,
   «ilias»/«hlias» → Ηλίας, «xristos»/«christos» → Χρήστος, «8ess» → Θεσσ…
   Κάθε λατινικό γράμμα/δίψηφο γίνεται σύνολο ελληνικών επιλογών (regex). */
const cnpFold = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ς/g, 'σ');
const CNP_GL = [
  ['th', 'θ'], ['ps', 'ψ'], ['ks', 'ξ'], ['ch', 'χ'], ['kh', 'χ'], ['ou', '(?:ου|υ)'], ['mp', '(?:μπ|β)'], ['nt', '(?:ντ|δ)'],
  ['ev', '(?:ευ|εβ)'], ['ef', '(?:ευ|εφ)'], ['av', '(?:αυ|αβ)'], ['af', '(?:αυ|αφ)'], ['ng', '(?:γγ|γκ|νγ)'],
  ['gk', '(?:γκ|γγ)'], ['gg', '(?:γγ|γκ)'], ['ai', '(?:αι|ε)'], ['ei', '(?:ει|ι)'], ['oi', '(?:οι|ι)'], ['ui', '(?:υι|ι)'],
  ['a', 'α'], ['b', '(?:β|μπ)'], ['c', '(?:κ|σ|τσ)'], ['d', '(?:δ|ντ)'], ['e', '(?:ε|αι|η)'], ['f', 'φ'], ['g', '(?:γ|γκ)'],
  ['h', '(?:η|χ)'], ['i', '(?:ι|η|υ|ει|οι)'], ['j', '(?:τζ|γ)'], ['k', '(?:κ|χ)'], ['l', 'λ'], ['m', 'μ'], ['n', 'ν'],
  ['o', '(?:ο|ω)'], ['p', 'π'], ['q', 'κ'], ['r', 'ρ'], ['s', 'σ'], ['t', 'τ'], ['u', '(?:ου|υ)'], ['v', 'β'], ['w', '(?:ω|ου)'],
  ['x', '(?:ξ|χ)'], ['y', '(?:υ|ι|η)'], ['z', 'ζ'], ['8', 'θ'], ['3', 'ξ'], ['9', 'θ']];
const cnpGlCache = new Map();
function cnpGlRegex(q) {
  if (cnpGlCache.has(q)) { return cnpGlCache.get(q); }
  let re = null;
  if (/[a-z]/.test(q) && !/[^a-z0-9 .\-_']/.test(q)) {
    let out = '', i = 0;
    while (i < q.length) {
      const hit = CNP_GL.find(([l]) => q.startsWith(l, i));
      if (hit) { out += hit[1]; i += hit[0].length; continue; }
      out += q[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); i++;
    }
    try { re = new RegExp(out); } catch (e) { re = null; }
  }
  if (cnpGlCache.size > 300) { cnpGlCache.clear(); }
  cnpGlCache.set(q, re);
  return re;
}
function cnpMatch(hay, q) {
  const fq = cnpFold(q).trim();
  if (!fq) { return true; }
  const fh = cnpFold(hay);
  if (fh.includes(fq)) { return true; }
  /* Πολλές λέξεις: όλες πρέπει να ταιριάζουν (με οποιαδήποτε σειρά). */
  const words = fq.split(/\s+/).filter(Boolean);
  /* Greeklish συχνά χάνει τα διπλά γράμματα («gianis» = Γιάννης): δοκιμάζουμε και με «μονά». */
  const fh1 = fh.replace(/([^\s])\1+/g, '$1');
  return words.every(w => fh.includes(w) || (() => {
    const re = cnpGlRegex(w), re1 = cnpGlRegex(w.replace(/([^\s])\1+/g, '$1'));
    return !!((re && re.test(fh)) || (re1 && re1.test(fh1)));
  })());
}

/* ── Ονόματα με λατινικούς χαρακτήρες (05/11/2026) ─────────────────────────────
   Το αντίστροφο του Greeklish: τα ονόματα χειριστών είναι γραμμένα λατινικά, οπότε το «@Θύμ» δεν
   έβρισκε κανέναν. cnpMatchName = cnpMatch + ελληνικά που διαβάζονται σαν το λατινικό όνομα:
   «Θύμ» → Thimios, «Βασ» → Vasilis, «Γιάννης» → John ΟΧΙ (άλλο όνομα, όχι μεταγραφή). */
const CNP_LG = [
  ['ου', '(?:ou|u)'], ['αι', '(?:ai|e)'], ['ει', '(?:ei|i)'], ['οι', '(?:oi|i)'], ['υι', '(?:yi|i)'], ['μπ', '(?:mp|b)'], ['ντ', '(?:nt|d)'],
  ['γκ', '(?:gk|g|nk)'], ['γγ', '(?:ng|gg)'], ['αυ', '(?:av|af|au)'], ['ευ', '(?:ev|ef|eu)'], ['τσ', 'ts'], ['τζ', '(?:tz|j)'],
  ['α', 'a'], ['β', '(?:v|b)'], ['γ', '(?:g|gh|y)'], ['δ', '(?:d|dh)'], ['ε', 'e'], ['ζ', 'z'], ['η', '(?:i|e|y)'], ['θ', 'th'], ['ι', '(?:i|y|j)'],
  ['κ', '(?:k|c|q)'], ['λ', 'l'], ['μ', 'm'], ['ν', 'n'], ['ξ', '(?:x|ks)'], ['ο', 'o'], ['π', 'p'], ['ρ', 'r'], ['σ', '(?:s|c)'], ['τ', 't'],
  ['υ', '(?:y|i|u)'], ['φ', '(?:f|ph)'], ['χ', '(?:ch|h|x|kh)'], ['ψ', 'ps'], ['ω', 'o']];
function cnpGrRegex(w) {
  let out = '', i = 0;
  while (i < w.length) {
    const hit = CNP_LG.find(([g]) => w.startsWith(g, i));
    if (hit) { out += hit[1]; i += hit[0].length; continue; }
    out += w[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); i++;
  }
  try { return new RegExp('(?:^|[\\s.\\-_])' + out); } catch (e) { return null; }   // στην αρχή λέξης: όχι ό,τι τύχει μέσα στο όνομα
}
function cnpMatchName(name, q) {
  if (cnpMatch(name, q)) { return true; }
  const fq = cnpFold(q).trim();
  if (!/[α-ω]/.test(fq)) { return false; }
  const fh = cnpFold(name);
  return fq.split(/\s+/).every(w => { const re = cnpGrRegex(w); return !!(re && re.test(fh)); });
}

/* ── Εικονίδια προτεραιότητας & τύπου εργασίας (16/10/2026) ───────────────────
   Οι τύποι κρατούν στη βάση όνομα εικονιδίου «fa-…» (από το παλιό admin) + χρώμα· εδώ
   ζωγραφίζονται ως inline SVG στο χρώμα του τύπου. Άγνωστο όνομα → ◆. Με title = το όνομα,
   ώστε σε «μόνο εικονίδιο» το όνομα φαίνεται στο πέρασμα του ποντικιού. */
const CNP_SVG = (d, extra) => `<svg class="cnp-ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"${extra || ''}>${d}</svg>`;
const CNP_TYPE_ICONS = {
  'fa-tasks': ['Εργασία', '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 3 3 5-6"/>'],
  'fa-bug': ['Bug', '<rect x="8" y="6" width="8" height="14" rx="4"/><path d="M12 6V3M8 10H4M8 14H3M8 18H4M16 10h4M16 14h5M16 18h4M9 3l1.5 3M15 3l-1.5 3"/>'],
  'fa-briefcase': ['Επίσκεψη', '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'],
  'fa-truck': ['Onsite', '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>'],
  'fa-bolt': ['Νέα δυνατότητα', '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'],
  'fa-lightbulb': ['Ιδέα', '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.7 1 2.5h6c0-.8.2-1.7 1-2.5A6 6 0 0 0 12 3z"/>'],
  'fa-life-ring': ['Υποστήριξη', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="m5.6 5.6 3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6"/>'],
  'fa-flask': ['Δοκιμή / testing', '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M7.5 15h9"/>'],
  'fa-clock': ['Αναμονή', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
  'fa-pause': ['Παύση', '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>'],
  'fa-user-clock': ['Αναμονή πελάτη', '<circle cx="9" cy="8" r="4"/><path d="M3 21v-1a6 6 0 0 1 9-5.2"/><circle cx="17.5" cy="17.5" r="4"/><path d="M17.5 15.5v2l1.3 1"/>'],
  'fa-file-signature': ['Προσφορά', '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 17c1.5-2 2.5-2 3 0s1.5 2 3 0"/>'],
  'fa-rocket': ['Υλοποίηση', '<path d="M5 15c-1.5 1.3-2 5-2 5s3.7-.5 5-2M9 15l-3-3c1-4 5-9 12-9 0 7-5 11-9 12z"/><circle cx="14.5" cy="9.5" r="1.5"/>'],
  'fa-sync': ['Update', '<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>'],
  'fa-code': ['Ανάπτυξη', '<path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 4l-4 16"/>'],
  'fa-wrench': ['Συντήρηση', '<path d="M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-3-3 8-8-1.3-1.3a4 4 0 0 1-5-5L13 2z"/>'],
  'fa-phone': ['Κλήση', '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.8 2z"/>'],
  'fa-envelope': ['Email', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'],
  'fa-shopping-cart': ['Αγορά', '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L22 7H6"/>'],
  'fa-calendar': ['Ραντεβού', '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'],
  'fa-shield-alt': ['Ασφάλεια', '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>'],
  'fa-graduation-cap': ['Εκπαίδευση', '<path d="m22 9-10-5L2 9l10 5 10-5zM6 11v5c3 2 9 2 12 0v-5"/>'],
  'fa-flag': ['Ορόσημο', '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>'],
  'fa-star': ['Σημαντικό', '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>'],
  'fa-comments': ['Συζήτηση', '<path d="M21 12a8 8 0 0 1-11.8 7L3 21l2-5.2A8 8 0 1 1 21 12z"/>'],
};
const CNP_TYPE_FALLBACK = '<path d="M12 3 21 12 12 21 3 12z"/>';
function cnpTypeIcon(type, opts) {
  const o = opts || {}, show = o.show || (o.label ? 'both' : 'icon');
  const ty = type && typeof type === 'object' ? type : ((S.boot && S.boot.types) || []).find(x => x.id === +type);
  if (!ty) { return o.empty === undefined ? '' : o.empty; }
  const ic = CNP_TYPE_ICONS[ty.icon] || [ty.name, CNP_TYPE_FALLBACK];
  if (show === 'text') { return `<span class="cnp-tyi cnp-prt" title="Τύπος: ${esc(ty.name)}">${esc(ty.name)}</span>`; }
  return `<span class="cnp-tyi" style="color:${esc(ty.color || '#8595ac')}" title="${esc(ty.name)}">${CNP_SVG(ic[1])}${show === 'both' ? `<span class="cnp-icl">${esc(ty.name)}</span>` : ''}</span>`;
}
/* ΠΡΟΤΕΡΑΙΟΤΗΤΑ — 7 επίπεδα (16/10/2026, όπως το παλιό εργαλείο). Τιμή στη βάση (signed tinyint):
   4 Έκτακτη · 3 Μπλοκάρει · 2 Κρίσιμη · 1 Υψηλή · 0 Κανονική · −1 Χαμηλή · −2 Πολύ χαμηλή.
   Οι παλιές τιμές 0/1/2 κρατούν το νόημά τους. Η ΜΟΝΗ λίστα — επιλογές, χρώματα, εικονίδια, φίλτρα. */
const CNP_PRIO = [
  [4, 'Έκτακτη', '#e5484d', '<path d="M10.3 4.3 2.7 17.5a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4M12 16.9v.01"/>'],
  [3, 'Μπλοκάρει', '#e5484d', '<circle cx="12" cy="12" r="8.6"/><path d="m5.9 5.9 12.2 12.2"/>'],
  [2, 'Κρίσιμη', '#f0763c', '<path d="m4.5 9.6 7.5-4.6 7.5 4.6M4.5 14.1 12 9.5l7.5 4.6M4.5 18.6 12 14l7.5 4.6"/>'],
  [1, 'Υψηλή', '#f2994a', '<path d="m4.5 12.1 7.5-4.6 7.5 4.6M4.5 16.6 12 12l7.5 4.6"/>'],
  [0, 'Κανονική', '#8b95a7', '<circle cx="12" cy="12" r="2.7"/>'],
  [-1, 'Χαμηλή', '#4a9fe8', '<path d="m4.5 9.7 7.5 4.6 7.5-4.6"/>'],
  [-2, 'Πολύ χαμηλή', '#4a9fe8', '<path d="m4.5 5.4 7.5 4.6 7.5-4.6M4.5 9.9l7.5 4.6 7.5-4.6M4.5 14.4 12 19l7.5-4.6"/>']];
const CNP_PRIO_MIN = -2, CNP_PRIO_MAX = 4;
const cnpPrio = p => CNP_PRIO.find(x => x[0] === (+p || 0)) || CNP_PRIO[4];
const cnpPrioName = p => cnpPrio(p)[1];
const cnpPrioColor = p => cnpPrio(p)[2];
/* <option> για κάθε <select> προτεραιότητας — από το πιο επείγον στο λιγότερο */
const cnpPrioOpts = sel => CNP_PRIO.map(x => `<option value="${x[0]}" ${x[0] === (+sel || 0) ? 'selected' : ''}>${x[1]}</option>`).join('');
/* show: 'both' (εικονίδιο + όνομα) · 'icon' (όνομα μόνο στο hover) · 'text' (μόνο όνομα, χρωματιστό).
   Παλιό API: {label: true|false}. */
function cnpPrioIcon(p, opts) {
  const o = opts || {}, x = cnpPrio(p), show = o.show || (o.label ? 'both' : 'icon');
  if (show === 'text') { return `<span class="cnp-pri cnp-prt" style="color:${x[2]}" title="Προτεραιότητα: ${x[1]}">${x[1]}</span>`; }
  return `<span class="cnp-pri" style="color:${x[2]}" title="Προτεραιότητα: ${x[1]}">${CNP_SVG(x[3], ' stroke-width="2"')}${show === 'both' ? `<span class="cnp-icl">${x[1]}</span>` : ''}</span>`;
}

/* ΤΟΠΙΚΗ ημερομηνία (όχι toISOString = UTC: 00:00–03:00 ώρα Ελλάδας έδινε τη χθεσινή). */
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
/* Τοπική χρονοσφραγίδα «ΕΕΕΕ-ΜΜ-ΗΗ ΩΩ:ΛΛ:ΔΔ» — ίδια μορφή με τις ώρες του server, συγκρίνεται ως κείμενο. */
const nowStamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return today() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); };

const I = { // inline icons
  board: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="18" rx="2"/><rect x="14" y="3" width="7" height="12" rx="2"/></svg>',
  sun: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  target: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
  chart: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10m6 10V4m6 16v-7m4 7H2"/></svg>',
  bell: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
  sos: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><path d="M4.9 4.9l4.2 4.2M14.9 14.9l4.2 4.2M19.1 4.9l-4.2 4.2M9.1 14.9l-4.2 4.2"/></svg>',
  plus: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14"/></svg>',
  eye: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  play: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  stop: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  ticket: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3v4m0 10v4M3 12h4m10 0h4"/></svg>',
  list: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  cal: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  clock: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>',
  doc: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 15h6M9 11h2"/></svg>',
  book: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4a2 2 0 0 0-2-2H6.5A2.5 2.5 0 0 0 4 4.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>',
  chat: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  send: '<svg width="15" height="15" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
  lock: '<svg width="14" height="14" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  sparkle: '<svg width="15" height="15" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3z"/></svg>',
  fileText: '<svg width="15" height="15" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
  clip: '<svg width="16" height="16" style="vertical-align:-3px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',
  monitor: '<svg width="16" height="16" style="vertical-align:-3px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
  clipboard: '<svg width="15" height="15" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="M9 12l2 2 4-4"/></svg>',
  phone: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.85.57 2.8.7a2 2 0 0 1 1.7 2.05z"/></svg>',
  flag: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/></svg>',
  user: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  coin: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.6-1-1.7-1.5-3-1.5-1.8 0-3 1-3 2.2 0 3 6 1.5 6 4.3 0 1.3-1.3 2.2-3 2.2-1.4 0-2.5-.5-3-1.5M12 6v2m0 8v2"/></svg>',
  tree: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v4m0 0H5v6m7-6h7v6"/></svg>',
  gantt: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 5h8m-8 7h13M3 19h6"/><rect x="13" y="3" width="7" height="4" rx="1.5"/><rect x="18" y="10" width="4" height="4" rx="1.5"/><rect x="11" y="17" width="9" height="4" rx="1.5"/></svg>',
  gear: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  folder: '<svg width="16" height="16" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
  tag: '<svg width="15" height="15" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
  link: '<svg width="14" height="14" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
  copy: '<svg width="14" height="14" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  chev: '<svg width="14" height="14" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  grip: '<svg width="14" height="14" style="vertical-align:-2px" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>',
  trash: '<svg width="14" height="14" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>',
  funnel: '<svg width="15" height="15" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 3H2l8 9.46V19l4 2v-8.54z"/></svg>',
  users: '<svg width="15" height="15" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
};
// επιπλέον inline icons (headers/labels) — ίδιο Feather-style
const _mkI = (p) => '<svg width="15" height="15" style="vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
Object.assign(I, {
  box: _mkI('<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>'),
  shield: _mkI('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
  rocket: _mkI('<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>'),
  repeat: _mkI('<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>'),
  lab: _mkI('<path d="M9 3h6v5l4.4 8.3a2 2 0 0 1-1.77 2.94H6.37A2 2 0 0 1 4.6 16.3L9 8z"/><path d="M9 3v5M15 3v5M7 14h10"/>'),
  checkSquare: _mkI('<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>'),
  compass: _mkI('<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>'),
  zap: _mkI('<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>'),
  trophy: _mkI('<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z"/>'),
  scale: _mkI('<path d="M12 3v18M3 7h18M6 7l-3 6a3 3 0 0 0 6 0zM18 7l-3 6a3 3 0 0 0 6 0zM7 21h10"/>'),
  contact: _mkI('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M6 16a3 3 0 0 1 6 0"/><line x1="15" y1="9" x2="18" y2="9"/><line x1="15" y1="13" x2="18" y2="13"/>'),
  receipt: _mkI('<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8M8 11h8M8 15h5"/>'),
  building: _mkI('<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>'),
  fire: _mkI('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>'),
  snow: _mkI('<line x1="12" y1="2" x2="12" y2="22"/><path d="m20 16-4-4 4-4M4 8l4 4-4 4M16 4l-4 4-4-4M8 20l4-4 4 4"/><line x1="2" y1="12" x2="22" y2="12"/>'),
  megaphone: _mkI('<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>'),
  key: _mkI('<path d="M21 2l-2 2m-7.6 7.6a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.77-7.78zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3"/>'),
  brain: _mkI('<path d="M12 5a3 3 0 0 0-5.99.14 3 3 0 0 0-2.2 4.9 3 3 0 0 0 .7 4.86A3 3 0 0 0 9 19a3 3 0 0 0 3-1zM12 5a3 3 0 0 1 5.99.14 3 3 0 0 1 2.2 4.9 3 3 0 0 1-.7 4.86A3 3 0 0 1 15 19a3 3 0 0 1-3-1z"/>'),
  bot: _mkI('<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4M8 16h.01M16 16h.01"/>'),
  heart: _mkI('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>'),
  bulb: _mkI('<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V17h6v-.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z"/>'),
  trendUp: _mkI('<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>'),
  puzzle: _mkI('<path d="M4 7h3a1 1 0 0 0 1-1V5a2 2 0 0 1 4 0v1a1 1 0 0 0 1 1h3v3a1 1 0 0 0 1 1h1a2 2 0 0 1 0 4h-1a1 1 0 0 0-1 1v3h-3a1 1 0 0 1-1-1v-1a2 2 0 0 0-4 0v1a1 1 0 0 1-1 1H4v-3a1 1 0 0 0-1-1H2a2 2 0 0 1 0-4h1a1 1 0 0 0 1-1z"/>'),
  save: _mkI('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>'),
  download: _mkI('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>'),
  edit: _mkI('<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>'),
  video: _mkI('<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>'),
  pin: _mkI('<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>'),
  search: _mkI('<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>'),
  mail: _mkI('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/>'),
  crown: _mkI('<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7z"/><path d="M5 20h14"/>'),
  briefcase: _mkI('<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>'),
  handshake: _mkI('<path d="M11 17l2 2a1 1 0 1 0 3-3"/><path d="M14 14l2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="M3 4h8"/><path d="M3 3l-1 11 6.5 6.5a1 1 0 1 0 3-3"/>'),
  moon: _mkI('<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'),
  alert: _mkI('<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>'),
});

// stat tile (icon + αριθμός + label) — ενιαίο στυλ dashboards
const suStat = (ic, n, l, col, extra) => `<div class="su-stat" ${extra || ''}><div class="ic" style="background:${col}1a;color:${col}">${ic}</div>
  <div><div class="n">${n}</div><div class="l">${l}</div></div></div>`;
const S = {boot: null, view: 'myday', project: 0, theme: localStorage.cnpTheme || 'light'};
document.documentElement.dataset.theme = S.theme;

/* HTML από επικόλληση/εισαγωγή: ξαναπερνά από τον parser σε απομονωμένο <template>, ώστε
   κάθε ανοιχτό tag να κλείσει ΜΕΣΑ στο απόσπασμα. Αλλιώς ένα ανισόρροπο <div> σε μία ενέργεια
   «κατάπινε» ό,τι ακολουθούσε στην καρτέλα (εργασία #191). */
/* ΚΑΙ ΦΙΛΤΡΟ (28/9/2026): ίδια λίστα επιτρεπόμενων με το cnp_dom_scrub του server, ώστε
   και ό,τι αποθηκεύτηκε ΠΡΙΝ φτιαχτεί εκείνο (π.χ. «<img src=x onerror=…>») να μην
   εκτελείται. Το <template> δεν τρέχει ποτέ κώδικα όσο το επεξεργαζόμαστε. */
const CNP_OK_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'UL', 'OL', 'LI', 'A', 'BR', 'P', 'DIV', 'SPAN', 'H3', 'H4',
  'BLOCKQUOTE', 'CODE', 'PRE', 'IMG', 'FIGURE', 'FIGCAPTION', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'MARK']);
const CNP_OK_ATTR = new Set(['href', 'src', 'alt', 'title', 'style', 'class', 'target', 'rel', 'colspan', 'rowspan', 'width', 'height', 'data-lang', 'start']);
const CNP_DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'NOSCRIPT', 'TEMPLATE', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'LINK', 'META', 'BASE']);
function cnpScrubNode(root) {
  [...root.childNodes].forEach(n => {
    if (n.nodeType === 8) { n.remove(); return; }
    if (n.nodeType !== 1) { return; }
    const tag = n.nodeName.toUpperCase();
    if (!CNP_OK_TAGS.has(tag)) {
      if (CNP_DROP.has(tag)) { n.remove(); return; }
      cnpScrubNode(n);                     // πρώτα τα παιδιά του, μετά ξετύλιγμα
      n.replaceWith(...n.childNodes);
      return;
    }
    [...n.attributes].forEach(a => {
      const an = a.name.toLowerCase();
      if (!CNP_OK_ATTR.has(an)) { n.removeAttribute(a.name); return; }
      if (an === 'href' || an === 'src') {
        const u = String(a.value).replace(/[\x00-\x20]/g, '');
        const safe = u === '' || u[0] === '#' || u[0] === '/' || /^(https?:|mailto:|tel:)/i.test(u) || !/^[a-z0-9.+-]*:/i.test(u);
        if (!safe) { n.setAttribute(a.name, '#'); }
      }
      if (an === 'style' && /expression|url\s*\(|javascript:|@import|behavior/i.test(a.value)) { n.removeAttribute(a.name); }
      /* ίδιος κανόνας με τον server: «start» μόνο σε <ol>, μόνο ακέραιος */
      if (an === 'start' && (tag !== 'OL' || !/^\d{1,4}$/.test(a.value))) { n.removeAttribute(a.name); }
    });
    cnpToneEl(n);   // παλιό inline χρώμα → τόνος θέματος (αναγνώσιμο σε φωτεινό ΚΑΙ σκοτεινό)
    cnpScrubNode(n);
  });
}
/* Για κείμενα ΜΕΣΑ ΣΤΗ ΔΙΕΠΑΦΗ (τίτλοι/σώματα διαλόγων) που περιέχουν σκόπιμα εικονίδια
   SVG και <b>: κρατά τη μορφή, πετά ό,τι εκτελείται (on*, javascript:, script/iframe…).
   Οι τίτλοι εργασιών/ονόματα πελατών μπαίνουν συχνά αυτούσιοι εδώ (28/9/2026). */
function cnpSafeMarkup(html) {
  const s = String(html == null ? '' : html); if (s.indexOf('<') < 0) { return s; }
  const t = document.createElement('template'); t.innerHTML = s;
  t.content.querySelectorAll('script,iframe,object,embed,link,meta,base,form,style,foreignObject,animate,set,animateTransform,animateMotion').forEach(n => n.remove());
  t.content.querySelectorAll('*').forEach(n => [...n.attributes].forEach(a => {
    const an = a.name.toLowerCase(), v = String(a.value).replace(/[\x00-\x20]/g, '');
    if (an.startsWith('on') || (/(^|:)(href|src|action|formaction|xlink:href)$/.test(an) && /^(javascript|data|vbscript):/i.test(v))) { n.removeAttribute(a.name); }
  }));
  return t.innerHTML;
}
function cnpBalanced(html) {
  const s = String(html || ''); if (s.indexOf('<') < 0) { return s; }
  const t = document.createElement('template'); t.innerHTML = s; cnpScrubNode(t.content); return t.innerHTML;
}
/* ── Συγχρονισμός ανάμεσα σε ανοιχτές καρτέλες/παράθυρα (23/10/2026) ──────────────────
   Κάθε πετυχημένη ΑΛΛΑΓΗ (χρονόμετρο, κατάσταση, αποθήκευση, απάντηση…) αναγγέλλεται στις
   άλλες καρτέλες του ίδιου browser· εκείνες ενημερώνονται ΑΘΟΡΥΒΑ σε ~¼΄΄ (cnpSyncNow) —
   χωρίς ανανέωση σελίδας. Άλλοι χρήστες / άλλες συσκευές: ο σφυγμός των 12΄΄. */
const CNP_TAB = Math.random().toString(36).slice(2);
const CNP_NOSYNC = new Set(['version', 'boot', 'topstats', 'feed', 'views_list', 'view_ui', 'profile_pref', 'presence_sweep',
  'push_subscribe', 'push_unsubscribe', 'task_stamp', 'ksearch', 'search', 'ai_proofread', 'file_presign_put', 'notif_read']);
let cnpBus = null;
try { cnpBus = new BroadcastChannel('cnp-sync'); } catch (e) { cnpBus = null; }
window._cnpMyMut = {};
function cnpAnnounce(a, data) {
  const task = +((data && (data.task || (/^(task|save_task|move_task|timer|check)/.test(a) ? data.id : 0))) || 0);
  if (task) { window._cnpMyMut[task] = Date.now(); }
  const msg = {tab: CNP_TAB, a, task, at: Date.now()};
  try { if (cnpBus) { cnpBus.postMessage(msg); } else { localStorage.setItem('cnpSync', JSON.stringify(msg)); } } catch (e) { }
}
function cnpOnSync(m) {
  if (!m || m.tab === CNP_TAB) { return; }
  clearTimeout(window._cnpSyncTm);
  window._cnpSyncTm = setTimeout(() => { if (window.cnpSyncNow) { window.cnpSyncNow(m); } }, 250);
}
if (cnpBus) { cnpBus.onmessage = e => cnpOnSync(e.data); }
else { window.addEventListener('storage', e => { if (e.key === 'cnpSync' && e.newValue) { try { cnpOnSync(JSON.parse(e.newValue)); } catch (x) { } } }); }

/* Σύνδεσμος που ανοίγει browser: μόνο http(s)· χωρίς σχήμα → https· ό,τι άλλο → '' (ίδιο με cnp_http_url, 05/11/2026). */
const cnpHttpUrl = u => {
  const s = String(u || '').trim();
  if (/^https?:\/\/\S+$/i.test(s)) { return s; }
  return /^[\p{L}\d.-]+\.[a-z]{2,}([/:?#]\S*)?$/iu.test(s) ? 'https://' + s : '';
};
async function api(a, data) {
  const opt = data ? {method: 'POST', body: JSON.stringify(data), headers: {'Content-Type': 'application/json'}} : {};
  const r = await fetch('api.php?a=' + a + (data ? '' : '&_=' + Date.now()), {credentials: 'same-origin', ...opt});
  if (r.status === 401) { location.href = '/cloudonadminpanel/addonmodules.php?module=cloudonprojects&pmlaunch=1'; throw new Error('auth'); }
  /* Αν ο server δεν έστειλε JSON (σελίδα σφάλματος), δείξε κατανοητό μήνυμα — όχι «Unexpected token '<'». */
  if (!/json/i.test(r.headers.get('content-type') || '')) { const e = new Error('Σφάλμα διακομιστή (HTTP ' + r.status + ') — δοκίμασε ξανά σε λίγο'); e.data = {}; e.status = r.status; throw e; }
  const j = await r.json();
  /* Το σφάλμα κουβαλά ΟΛΟ το σώμα: ο server στέλνει και δομημένα πεδία (π.χ.
     need:'due') που το UI χρειάζεται για να αντιδράσει, όχι μόνο το μήνυμα. */
  if (j.error) { const e = new Error(j.error); e.data = j; e.status = r.status; throw e; }   // status: 403 = άρνηση (05/11/2026)
  if (data && !CNP_NOSYNC.has(a)) { cnpAnnounce(a, data); }
  return j;
}
function toast(msg, err) {
  let w = $('#toasts'); if (!w) { w = document.createElement('div'); w.id = 'toasts'; document.body.appendChild(w); }
  const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : '');
  t.innerHTML = (err ? '⚠️ ' : '✓ ') + esc(msg); w.appendChild(t);
  setTimeout(() => { t.style.opacity = 0; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 320); }, 2600);
}
/** Toast με κουμπιά — για ενέργειες που έγιναν μόνες τους και θέλουν αναίρεση. */
function toastDo(msg, actions, ms) {
  let w = $('#toasts'); if (!w) { w = document.createElement('div'); w.id = 'toasts'; document.body.appendChild(w); }
  const t = document.createElement('div');
  t.className = 'toast toast-do';
  t.innerHTML = '<span>' + esc(msg) + '</span>'
    + (actions || []).map((a, i) => `<button data-ta="${i}">${esc(a.label)}</button>`).join('');
  w.appendChild(t);
  const kill = () => { t.style.opacity = 0; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 320); };
  (actions || []).forEach((a, i) => {
    const b = t.querySelector(`[data-ta="${i}"]`);
    if (b) { b.onclick = () => { kill(); if (a.on) { a.on(); } }; }
  });
  setTimeout(kill, ms || 9000);
}

/* ── Ένα σφάλμα JS δεν επιτρέπεται να είναι αόρατο ───────────────────────────
   Αν σκάσει μέσα σε handler, η οθόνη συνεχίζει να ΦΑΙΝΕΤΑΙ σωστή αλλά δεν
   αποθηκεύει τίποτα — και ο χειριστής νομίζει ότι φταίει αυτός («ό,τι κι αν
   κάνω, δεν καταχωρεί»). Σχεδόν πάντα η αιτία είναι καρτέλα που έμεινε ανοιχτή
   πάνω σε παλιά έκδοση, γι' αυτό λέμε ΚΑΙ τι να κάνει. */
let _cnpErrAt = 0;
function cnpFatal(msg, stack) {
  if (Date.now() - _cnpErrAt < 60000) { return; }     // όχι καταιγισμός
  _cnpErrAt = Date.now();
  /* (05/11/2026) Το ΠΡΑΓΜΑΤΙΚΟ σφάλμα πάει και στον server (error_log: «[CNP client]»): χωρίς
     αυτό, η κόκκινη κάρτα έμενε στον browser του χρήστη και η αιτία δεν βρισκόταν ποτέ. */
  try {
    fetch('api.php?a=client_err', {method: 'POST', credentials: 'same-origin', keepalive: true,
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({msg: String(msg).slice(0, 300), stack: String(stack || '').slice(0, 900),
        view: (typeof S !== 'undefined' && S.view) || '', build: window.CNP_BUILD || ''})}).catch(() => {});
  } catch (e) { /* ignore */ }
  try { toast('Σφάλμα στην οθόνη — οι αλλαγές ίσως δεν αποθηκεύονται. Ανανέωσε (Ctrl+Shift+R).', true); } catch (e) { /* ignore */ }
  /* (04/11/2026) ΟΧΙ πια η κάρτα «Νέα έκδοση» εδώ: έβγαινε σε κάθε σφάλμα, χωρίς να έχει
     αλλάξει κώδικας. Η κάρτα βγαίνει ΜΟΝΟ όταν ο server πει ότι άλλαξε η έκδοση. */
  try { console.error('[CNP]', msg); } catch (e) { /* ignore */ }
}
/* Μόνο ΔΙΚΑ ΜΑΣ σφάλματα: όχι επεκτάσεις browser / ξένα scripts («Script error.» χωρίς αρχείο),
   ούτε το αθώο «ResizeObserver loop» που ρίχνει ο ίδιος ο browser. */
window.addEventListener('error', e => {
  const m = (e && e.message) || '', f = (e && e.filename) || '';
  if (!f || f.indexOf(location.origin + '/project/') !== 0) { return; }
  if (/ResizeObserver loop|Script error\.?$/i.test(m)) { return; }
  cnpFatal(m || 'error', e.error && e.error.stack);
});
window.addEventListener('unhandledrejection', e => {
  const r = e && e.reason;
  if (r && (r.message === 'auth' || String(r).includes('auth'))) { return; }   // το login το χειρίζεται το api()
  const m = String((r && r.message) || r || '');
  /* (05/11/2026) ΟΧΙ «σφάλμα οθόνης» για ό,τι δεν είναι σφάλμα του κώδικά μας:
     1) ο server απάντησε με λόγο (r.data, π.χ. «δεν επιτρέπεται»): το λέμε όπως είναι.
     2) δίκτυο: κόψιμο, αναμονή υπολογιστή, αίτημα που κόπηκε από φόρτωση σελίδας. Ξαναδοκιμάζεται μόνο του.
     3) ξένος κώδικας (επεκτάσεις browser): στοίβα χωρίς κανένα δικό μας αρχείο. */
  if (r && r.data) { try { toast(m, true); } catch (x) { /* ignore */ } return; }
  if (/failed to fetch|networkerror|load failed|network request|aborterror|aborted|the operation was aborted|σφάλμα διακομιστή/i.test(m + ' ' + ((r && r.name) || ''))) { return; }
  const st = String((r && r.stack) || '');
  if (st.indexOf('/project/') < 0) { return; }
  cnpFatal(m, st);
});

const adminName = id => (S.boot.admins.find(a => a.id === +id) || {}).name || '—';
const adminIni = id => (S.boot.admins.find(a => a.id === +id) || {}).ini || '';
const statusOf = id => S.boot.statuses.find(s => s.id === +id) || {};
/* Η ΜΙΑ ετικέτα κατάστασης εργασίας — παντού η ίδια: κάρτα, λίστες, kanban, ημερολόγιο,
   μέρα ομάδας. Κανένα άλλο σημείο δεν χρωματίζει κατάσταση μόνο του (20/09/2026). */
const stPill = (id, extra) => {
  const s = statusOf(id); const c = s.color || '#8291a9';
  return `<span class="st-pill${s.phase ? ' st-' + s.phase : ''}" style="color:${c};background:${c}22;border-color:${c}55" title="Κατάσταση: ${esc(s.title || '—')}"${extra ? ' ' + extra : ''}>${esc(s.title || '—')}</span>`;
};
/* Η ίδια κατάσταση ως ΚΟΥΚΚΙΔΑ, για στενά κελιά (ημερολόγιο): ίδιο χρώμα, το όνομα στο title. */
const stDot = id => { const s = statusOf(id); return `<i class="st-dot" style="background:${s.color || '#8291a9'}" title="Κατάσταση: ${esc(s.title || '—')}"></i>`; };
/* Η κατάσταση «Ολοκληρώθηκε» — η φάση done, ΟΧΙ το «Ακυρωμένο» (κι αυτό είναι τελικό). */
const doneStatus = () => S.boot.statuses.find(x => x.phase === 'done') || S.boot.statuses.find(x => x.done && !x.cancel) || S.boot.statuses.find(x => x.done);
const typeOf = id => S.boot.types.find(t => t.id === +id);

/* ───────── shell ───────── */
/* ── edge swipe (native feel): σύρσιμο από την αριστερή άκρη → πίσω ή άνοιγμα μενού ── */
(function edgeSwipe() {
  let x0 = null, y0 = 0, t0 = 0;
  document.addEventListener('touchstart', e => {
    x0 = null;
    if (e.touches.length !== 1) { return; }
    const t = e.touches[0];
    if (t.clientX > 30) { return; }              // μόνο από την αριστερή άκρη
    x0 = t.clientX; y0 = t.clientY; t0 = Date.now();
  }, {passive: true});
  document.addEventListener('touchend', e => {
    if (x0 === null) { return; }
    const t = e.changedTouches[0];
    const dx = t.clientX - x0, dy = Math.abs(t.clientY - y0), dt = Date.now() - t0;
    x0 = null;
    if (dx < 70 || dy > 55 || dt > 700) { return; }   // καθαρό, γρήγορο οριζόντιο swipe
    if (!matchMedia('(max-width:768px)').matches) { return; }
    if (document.querySelector('.drawer.show, .ovl.show')) { return; }   // ανοιχτό πάνελ → μην παρεμβαίνεις
    const back = document.querySelector('#ibBack, #chBack');
    if (document.body.classList.contains('detail-open') && back) { back.click(); }
  }, {passive: true});
})();

/* ══ Ο ΕΠΙΛΟΓΕΑΣ ΤΟΥ ΔΙΚΟΥ ΣΟΥ ΜΕΝΟΥ ══════════════════════════════════════
   Δείχνει ΟΛΟ το μενού που δικαιούσαι, ομαδοποιημένο, και σε αφήνει να κρατήσεις
   όσα πιάνεις στα χέρια σου. Ολόκληρο κύκλωμα με ένα κλικ, ή μεμονωμένες οθόνες.

   Δύο κανόνες που δεν παραβιάζονται:
   • Κρύβει, δεν απαγορεύει — τα δικαιώματα δίνονται από τις Ομάδες και δεν τα
     αγγίζει αυτό εδώ. Ό,τι κρύψεις το φτάνεις πάντα με Ctrl+K.
   • Ζει στον server, όχι στον browser: σε ακολουθεί σε κάθε συσκευή. */
function cnpMyMenu() {
  const groups = S.navAll || [];
  const pick = new Set(S.menuMine || []);
  const ovl = document.createElement('div'); ovl.className = 'ovl mym-ovl';
  const box = document.createElement('div'); box.className = 'mym-box';
  const startMine = S.boot.me.menuMode === 'mine';
  box.innerHTML = `
    <div class="mym-h"><div><b>Το μενού μου</b>
      <div class="mut">Διάλεξε ολόκληρα κυκλώματα ή μεμονωμένες οθόνες — όσες θέλεις.</div></div>
      <span class="mym-n" id="mymN">${pick.size}</span></div>
    <div class="mym-b">${groups.map(([g, items], gi) => `
      <div class="mym-g" data-g="${gi}">
        <label class="mym-gh"><input type="checkbox" data-gall="${gi}"><span class="mym-gt">${esc(g)}</span>
          <span class="mym-gn">${items.length}</span><span class="mym-all">όλο το κύκλωμα</span></label>
        ${items.map(([k, ic, lb]) => `<label class="mym-i"><input type="checkbox" data-mk="${esc(k)}"${
          pick.has(k) ? ' checked' : ''}><span>${esc(lb)}</span></label>`).join('')}
      </div>`).join('')}</div>
    <div class="mym-f">
      <label class="mym-def"><input type="checkbox" id="mymStart"${startMine ? ' checked' : ''}>
        <span>Να ξεκινώ με το δικό μου μενού όταν συνδέομαι</span></label>
      <div class="mym-btns">
        <button class="btn btn-o btn-sm" id="mymNo">Άκυρο</button>
        <button class="btn btn-p btn-sm" id="mymOk">Αποθήκευση</button></div>
    </div>`;
  ovl.appendChild(box); document.body.appendChild(ovl);
  requestAnimationFrame(() => ovl.classList.add('show'));   /* το .ovl ξεκινά διάφανο */

  const chks = () => [...box.querySelectorAll('[data-mk]')];
  const paint = () => {
    $('#mymN', box).textContent = chks().filter(x => x.checked).length;
    box.querySelectorAll('[data-gall]').forEach(ga => {
      const its = [...ga.closest('.mym-g').querySelectorAll('[data-mk]')];
      const on = its.filter(x => x.checked).length;
      ga.checked = on === its.length && its.length > 0;
      ga.indeterminate = on > 0 && on < its.length;   // «κάτι από αυτό το κύκλωμα»
    });
  };
  box.querySelectorAll('[data-gall]').forEach(ga => ga.onchange = () => {
    ga.closest('.mym-g').querySelectorAll('[data-mk]').forEach(x => { x.checked = ga.checked; });
    paint();
  });
  chks().forEach(c => c.onchange = paint);
  paint();

  const close = () => ovl.remove();
  $('#mymNo', box).onclick = close;
  ovl.onclick = e => { if (e.target === ovl) { close(); } };
  $('#mymOk', box).onclick = async () => {
    const keys = chks().filter(x => x.checked).map(x => x.dataset.mk);
    const start = $('#mymStart', box).checked;
    /* Καμία επιλογή + «ξεκίνα με τα δικά μου» θα έδινε άδειο πλαϊνό μενού.
       Κρατάμε τον άνθρωπο στο Κεντρικό μέχρι να διαλέξει κάτι. */
    const mode = (start && keys.length) ? 'mine' : 'all';
    S.boot.me.menuMine = keys.join(',');
    S.boot.me.menuMode = keys.length ? (start ? 'mine' : (S.menuMode === 'mine' ? 'mine' : 'all')) : 'all';
    close();
    renderShell(); go(S.view);
    await api('profile_pref', {key: 'menu_mine', value: keys.join(',')}).catch(() => null);
    await api('profile_pref', {key: 'menu_mode', value: mode}).catch(() => null);
    toast(keys.length ? `Το μενού σου: ${keys.length} οθόνες` : 'Καθαρίστηκε — βλέπεις ξανά τα πάντα');
  };
}

function renderShell() {
  const me = S.boot.me;
  /* Το δικαίωμα είναι πια **δυνατότητα** μέσα σε ενότητα: `projects.board`.
     Όποιος κρατά ολόκληρη την ενότητα (`projects`) τις έχει όλες. */
  const caps = me.caps || [];
  /* Οι «ονομαστικές» δυνατότητες δεν κληρονομούνται από το κύκλωμα (βλ. server:
     cnp_explicit_caps) — αφορούν δεδομένα άλλων ανθρώπων. */
  const explicit = me.explicitCaps || [];
  const has1 = c => me.full || caps.includes(c)
    || (!explicit.includes(c) && (me.areas || []).includes(c.includes('.') ? c.split('.')[0] : c));
  const has = c => c.split('|').some(has1);   // «a|b» = όπως στο cnp_action_cap (05/11/2026)
  /* ── Το μενού ΕΙΝΑΙ τα δικαιώματα ────────────────────────────────────
     Κάθε ενότητα απαντά σε μία ερώτηση· κάθε στοιχείο της κρατά τη δική του
     δυνατότητα. Έτσι μπορείς να δώσεις το Board χωρίς τα Modules, ή τις
     Αναστολές χωρίς την Κερδοφορία. Ενότητα που δεν έμεινε με κανένα ορατό
     στοιχείο εξαφανίζεται μόνη της.
     Οι δύο χωρίς δικαίωμα («Τα δικά μου», «Η ομάδα») είναι η δική σου δουλειά
     και η συνεννόηση: δεν κλειδώνονται, γιατί χωρίς αυτές δεν δουλεύει κανείς. */
  const groups = [
    ['Τα δικά μου', 'ό,τι αφορά εμένα σήμερα', [
      ['myday', I.sun, 'Η μέρα μου'],
      ['feed', I.mail, 'Εισερχόμενα'],   /* ό,τι ήρθε σε μένα (μπάλα, μήνυμα, αλλαγή) — ροή, νεότερο πρώτο */
      ['todos', I.checkSquare, 'Το πλάνο μου'],
      ['supervised', I.eye, 'Επιβλέπω'],   /* εργασίες που άνοιξα εγώ — ανοιχτές / ολοκληρωμένες */
      ['requests', I.sos || I.chat, 'Αιτήματα'],   /* «σε ζητούν» με ιστορικό: ποιος ρώτησε, τι απαντήθηκε */
      ...((S.boot.me.cardsPm || S.boot.me.cardsEsc) ? [['cards', I.clipboard, 'Κάρτες διαχείρισης']] : []),
      ['time', I.clock, 'Ο χρόνος μου'],   /* ΜΟΝΟ δικός μου — η ομάδα είναι στις Αναφορές */
      ['library', I.book, 'Η βιβλιοθήκη μου'],
      ['vault', I.key, 'Κωδικοί'],
      ['profile', I.contact || I.user, 'Το προφίλ μου'],
    ]],
    ['Πελάτες', 'ποιοι είναι, τι θέλουν, τι τους έχουμε προτείνει', [
      ['clientlist', I.users || I.list, 'Λίστα πελατών', 'clients.card'],
      ['client360', I.user, 'Πελάτης 360°', 'clients.card'],
      ['crm', I.target, 'CRM & leads', 'clients.crm'],
      ['offers', I.doc, 'Προσφορές', 'clients.offers'],
    ]],
    ['Υποστήριξη', 'τα αιτήματα που περιμένουν απάντηση', [
      ['inbox', I.ticket, 'Tickets', 'support.tickets'],
      /* Ανάλυση tickets (11/12/2026): βλέπει ΟΛΑ τα tickets → μόνο υπεύθυνοι tickets / Full (ίδιο με τον server). */
      ...((S.boot.me && S.boot.me.tkMgr) ? [['desk', I.board, 'Προθάλαμος tickets', 'support.tickets'], ['tkstats', I.chart, 'Ανάλυση tickets', 'support.tickets']] : []),
      ['calllog', I.phone, 'Καταγραφές κλήσεων', 'support.calllog'],
      ['complaints', I.alert, 'Παράπονα', 'support.complaints'],
      ['knowledge', I.book, 'Βάση γνώσης', 'support.kb'],
    ]],
    /* ΟΛΟ ΤΟ ΚΕΝΤΡΟ ΣΕ ΕΝΑ ΣΗΜΕΙΟ (20/09/2026).
       Οι οθόνες του τηλεφωνικού κέντρου ήταν σκορπισμένες σε ΤΡΕΙΣ ενότητες:
       ο κατάλογος και η δρομολόγηση στους «Πελάτες», οι κλήσεις και η κίνηση
       πελάτη στις «Αναφορές», η διασύνδεση στο «Σύστημα». Κανείς δεν ήξερε
       πού να ψάξει τι. Εξαίρεση μένει μόνο ο ΟΡΙΣΜΟΣ των πεδίων του καταλόγου,
       που είναι ρύθμιση και ζει στο «Σύστημα». */
    ['Τηλεφωνικό κέντρο', 'ποιος μας πήρε, ποιος απάντησε, πού πάει η επόμενη κλήση', [
      ['calls', I.phone, 'Τηλεφωνική δραστηριότητα', 'comms.calls'],
      ['book', I.contact || I.users, 'Τηλεφωνικός κατάλογος', 'comms.book'],
      ['clientcalls', I.building || I.user, 'Κίνηση πελάτη', 'comms.calls'],
      ['route', I.zap, 'Δρομολόγηση κλήσεων', 'comms.route'],
    ]],
    ['Έργα & υλοποιήσεις', 'τι παραδίδουμε, σε ποιον, με ποια βήματα', [
      ['projects', I.folder, 'Έργα', 'projects.portfolio'],   /* πελατών ΚΑΙ εσωτερικά (R&D) */
      ['board', I.board, 'Board', 'projects.board'],
      ['list', I.list, 'Λίστα tasks', 'projects.board'],   /* ανοίγει στα δικά σου — δεν υπόσχεται «όλα» */
      ['gantt', I.gantt, 'Χρονοδιάγραμμα', 'projects.board'],
      ['scheduler', I.cal, 'Πρόγραμμα ομάδας', 'projects.board'],
      ['recurring', I.repeat, 'Επαναλαμβανόμενες', 'projects.recurring'],   /* ό,τι γίνεται κάθε μέρα — ποιος, και αν έγινε σήμερα */
      ['templates', I.box, 'Modules', 'projects.modules'],
      ['units', I.tree, 'Departments', 'projects.depts'],
    ]],
    /* «Η ομάδα» είναι πλέον κανονικό κύκλωμα δικαιωμάτων (team.*) — δίνεται από
       τις ομάδες όπως όλα τα άλλα, δεν είναι «ανοιχτό σε όλους». */
    ['Η ομάδα', 'συνεννόηση και διαθεσιμότητα', [
      ['chat', I.chat || I.ticket, 'Chat', 'team.chat'],
      ['calendar', I.cal, 'Ημερολόγιο', 'team.calendar'],
      ['standup', I.clipboard, 'Standup', 'team.standup'],
      ['remotebook', I.monitor, 'Απομακρυσμένες', 'team.remote'],
    ]],
    ['Προαγορά χρόνου', 'πόσο χρόνο έχουν αγοράσει, πόσο έχει μείνει, τι δεν καλύφθηκε', [
      ['prepaid', I.clock, 'Υπόλοιπα πελατών', 'prepaid.view'],
      ['uncovered', I.alert, 'Ακάλυπτος χρόνος', 'prepaid.view'],
    ]],
    ['Αναφορές & απόδοση', 'τι προχωράει, τι κολλάει, ποιος παραδίδει', [
      ...((me.leads || []).length || me.full ? [['myteam', I.crown || I.users, 'Η ομάδα μου']] : []),
      ['activity', I.zap, 'Δραστηριότητα', 'reports.activity'],
      ['teamday', I.sun, 'Η μέρα της ομάδας', 'reports.activity'],
      ['reschedules', I.cal, 'Αναπρογραμματισμοί', 'reports.activity|projects.portfolio'],
      ['triage', I.flag, 'Πλάνο ημέρας', 'reports.triage'],
      ['kpi', I.chart, 'KPI Dashboard', 'reports.kpi'],
      ['rootcause', I.chart, 'Ανάλυση ριζών', 'reports.rootcause'],
      ['perf', I.chart, 'Απόδοση χειριστών', 'reports.perf'],
      ['pool', I.users || I.tree, 'Οι χειριστές σήμερα', 'reports.pool'],
      ['timeteam', I.clock, 'Χρόνος ομάδας', 'reports.time'],
    ]],
    ['Οικονομικά', 'τι μπαίνει, τι βγαίνει, τι δεν πληρώθηκε', [
      ['profit', I.coin, 'Κερδοφορία', 'finance.profit'],
      ['paytrace', I.search || I.coin, 'Συμφωνία πληρωμών', 'finance.paytrace'],
      ['balances', I.receipt, 'Ανοιχτά υπόλοιπα', 'finance.balances'],
      ['suspend', I.alert, 'Αναστολές', 'finance.suspend'],
    ]],
    /* Το όνομα της ενότητας ταυτίζεται με την περιοχή δικαιωμάτων (`hr`). Οι άδειες
       προσωπικού ΔΕΝ ζουν εδώ — καταργήθηκαν 22/10/2026 (εξωτερικό σύστημα). */
    ['Προσωπικό', 'ρόλοι και υποψήφιοι', [
      ['roles', I.tree || I.users, 'Ρόλοι & ειδικότητες', 'hr.roles'],
      ['recruit', I.contact || I.users, 'Βιογραφικά', 'hr.cv'],
    ]],
    ['Σύστημα', 'ποιος μπαίνει, τι βλέπει, πώς δουλεύει', [
      ['teams', I.tree, 'Ομάδες & δικαιώματα', 'admin.teams'],
      /* ΟΙ ΡΥΘΜΙΣΕΙΣ ΕΝΟΣ ΚΥΚΛΩΜΑΤΟΣ ΖΟΥΝ ΕΔΩ, ΟΧΙ ΣΤΟ ΚΥΚΛΩΜΑ.
         Η «Διασύνδεση 3CX» δείχνει URL, client id και κρυπτογραφημένο secret του
         τηλεφωνικού κέντρου — δεν είναι οθόνη καθημερινής δουλειάς και δεν έχει
         λόγο να βρίσκεται σε κοινή θέα δίπλα στις κλήσεις. Ίδια λογική με τα
         «Πεδία καταλόγου»: ο ΟΡΙΣΜΟΣ είναι ρύθμιση, η ΧΡΗΣΗ είναι το κύκλωμα.
         Τα δικαιώματα μένουν στο κύκλωμα που αφορούν (comms.*), ώστε όποιος
         δίνει το τηλεφωνικό κέντρο να βλέπει μαζεμένο τι δίνει. */
      ['pbx', I.link || I.gear, 'Διασύνδεση 3CX', 'comms.pbx'],
      ['bookfields', I.tree, 'Πεδία καταλόγου', 'comms.book.edit'],
      ['settings', I.gear, 'Ρυθμίσεις', 'admin.settings'],
    ]],
  ].map(([title, hint, items]) => [title, hint, items.filter(it => !it[3] || has(it[3]))]);
  // Ενότητα χωρίς στοιχεία δεν εμφανίζεται καθόλου.
  const navAll = groups.filter(g => g[2].length).map(g => [g[0], g[2], g[1]]);
  navAll.push(['Βοήθεια', [['help', I.bulb, 'Οδηγός χρήσης']], 'πώς δουλεύει το εργαλείο']);

  /* ══ ΤΟ ΔΙΚΟ ΣΟΥ ΜΕΝΟΥ ═══════════════════════════════════════════════════
     Τα κυκλώματα είναι πολλά γιατί η δουλειά είναι πολλή — αλλά κανείς δεν τα
     χρησιμοποιεί όλα. Εδώ ο καθένας κρατά στο πλάι μόνο όσα πιάνει στα χέρια
     του, και μπορεί να ξεκινά με αυτά μόλις συνδεθεί.

     ΚΡΥΒΕΙ, ΔΕΝ ΑΠΑΓΟΡΕΥΕΙ. Το Ctrl+K και ο διακόπτης «Όλα» φτάνουν πάντα
     παντού — τα δικαιώματα είναι αλλού, και δεν τα αγγίζει αυτό εδώ. */
  const mineSet = new Set(String(me.menuMine || '').split(',').map(x => x.trim()).filter(Boolean));
  /* Κενή επιλογή = δεν έχει διαλέξει ακόμη· τότε «τα δικά μου» δεν κρύβει τίποτα,
     αλλιώς θα έβλεπε άδειο πλαϊνό και θα νόμιζε ότι χάλασε. */
  S.menuMode = (me.menuMode === 'mine' && mineSet.size) ? 'mine' : 'all';
  S.menuMine = mineSet;
  S.navAll = navAll;
  const nav = S.menuMode === 'mine'
    ? navAll.map(([g, items, hint]) => [g, items.filter(([k]) => mineSet.has(k)), hint]).filter(g => g[1].length)
    : navAll;
  /* Το ίδιο μενού, σε επίπεδη μορφή, για το Ctrl+K: ό,τι βλέπεις στο πλάι μπορείς να το
     φτάσεις και γράφοντας. Φιλτραρισμένο ήδη από τα δικαιώματα — μία πηγή, όχι δύο. */
  /* Η παλέτα (Ctrl+K) βλέπει ΟΛΟ το μενού, όχι το προσωπικό: το προσωπικό
     μενού είναι συντόμευση, όχι τοίχος. */
  S.nav = [];
  navAll.forEach(([g, items]) => items.forEach(([k, ic, lb]) => S.nav.push({k, icon: ic, label: lb, group: g})));
  $('#app').innerHTML = `
  <div class="shell${(localStorage.cnpSideCollapsed === '1' && !matchMedia('(max-width:768px)').matches) ? ' collapsed' : ''}">
    <aside class="side">
      <div class="brand"><div class="brand-ico">P</div>
        <div class="brand-t">Cloudon<b>Projects</b><small>Project Manager</small></div></div>
      ${/* Ο διακόπτης του προσωπικού μενού. Το μολύβι ανοίγει τον επιλογέα. */''}
      <div class="mymenu" role="group" aria-label="Μορφή μενού">
        <button class="mym-t${S.menuMode === 'all' ? ' on' : ''}" data-menumode="all" title="Όλα τα κυκλώματα">Κεντρικό</button>
        <button class="mym-t${S.menuMode === 'mine' ? ' on' : ''}" data-menumode="mine" title="Μόνο όσα διάλεξες">Δικά μου</button>
        <button class="mym-e" id="myMenuEdit" title="Διάλεξε τι θα βλέπεις εδώ" aria-label="Επεξεργασία του μενού μου">${I.edit}</button>
      </div>
      <nav class="snav">
      <div class="snav-grp open snav-pins" id="snavPins" hidden></div>
      ${(() => {
        let openSet = null;
        if (localStorage.cnpNavOpen) { try { openSet = new Set(JSON.parse(localStorage.cnpNavOpen)); } catch (e) {} }
        return nav.map(([g, items, hint]) => {
          const hasActive = items.some(([k]) => k === S.view);
          const open = openSet ? openSet.has(g) : hasActive;   // default: ανοιχτή η ενότητα του τρέχοντος view
          return `<div class="snav-grp ${open ? 'open' : ''}">
            <button class="sgroup" data-grptoggle="${esc(g)}"${hint ? ` title="${esc(hint)}"` : ''}><span class="sgroup-t">${esc(g)}</span>
              <svg class="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg></button>
            <div class="snav-items">${items.map(([k, ic, lb]) => `<a class="sitem" href="#/${k}" data-nav="${k}" data-lb="${esc(lb)}" data-grp="${esc(g)}">${ic}<span>${lb}</span></a>`).join('')}</div>
          </div>`;
        }).join('');
      })()}
      </nav>
      <div class="side-foot">
        <span class="ava" data-profile style="cursor:pointer" title="Το προφίλ μου">${esc(me.ini)}</span>
        <div data-profile style="cursor:pointer" title="Το προφίλ μου"><div class="side-foot-name">${esc(me.name)}</div>
        <div class="side-foot-role">${me.full ? 'Διαχειριστής' : 'Agent'}</div></div>
        <button class="theme-btn" id="themeBtn" title="Θέμα">${S.theme === 'dark' ? '☀️' : '🌙'}</button>
        <button class="theme-btn" id="logoutBtn" title="Αποσύνδεση"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg></button>
      </div>
    </aside>
    <div class="main">
      <div class="top">
        <button class="hamb" id="hambBtn" aria-label="Μενού" title="Μενού"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button>
        <div class="top-l"><h1 id="topTitle"></h1><small id="topSub"></small></div>
        <button class="top-search" id="palBtn" title="Αναζήτηση (Ctrl+K)">${I.search}<span>Αναζήτηση…</span><kbd>Ctrl K</kbd></button>
        <div class="top-pulse" id="topPulse"></div>
        <div class="top-acts">
          <button id="remoteChip" style="display:none;border:0;border-radius:99px;background:var(--bad);color:#fff;font-weight:800;padding:7px 14px;cursor:pointer;font-size:12.5px" title="Κλικ για τερματισμό & χρέωση"></button>
          <button class="status-btn" id="statusBtn" title="Κατάσταση διαθεσιμότητας"><span class="dot" id="statusDot"></span><span id="statusLbl">Online</span></button>
          <button class="btn btn-p btn-sm" id="newBtn" title="Δημιουργία">${I.plus} Νέο</button>
          <div class="bell-wrap"><button class="btn btn-o btn-ico" id="attnBtn" style="position:relative"
            title="Τι να προσέξεις — ανανεώνεται κάθε ώρα">${I.eye}
            <span class="bell-n" id="attnN" style="display:none"></span></button></div>
          <button class="btn btn-o btn-ico" id="helpBtn" title="Βοήθεια για αυτή την οθόνη">${I.bulb}</button>
          <div class="bell-wrap"><button class="btn btn-o btn-ico" id="chatBtn" style="position:relative" title="Chat ομάδας">${I.chat}
            <span class="bell-n" id="chatN" style="display:none"></span></button></div>
          <div class="bell-wrap"><button class="btn btn-o btn-ico" id="bellBtn" style="position:relative">${I.bell}
            <span class="bell-n" id="bellN" style="display:none"></span></button></div>
          <button class="ava top-ava" id="topAva" title="Ο λογαριασμός μου">${esc(me.ini)}</button>
          <button class="btn btn-o btn-ico" id="sideTgl" title="Μεγέθυνση/σμίκρυνση μενού"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button>
        </div>
      </div>
      <div class="content" id="content"></div>
    </div>
    <div class="side-scrim" id="sideScrim"></div>
    ${(() => {
      // ── bottom tab bar (μόνο κινητό): ΟΛΟ το μενού σε μία μπάρα που σέρνεται ──
      const flat = nav.flatMap(([, items]) => items);
      const SHORT = {myday: 'Σήμερα', feed: 'Εισερχ.', inbox: 'Tickets', calendar: 'Ημερολόγιο', todos: 'Πλάνο',
        library: 'Βιβλιοθήκη', vault: 'Κωδικοί', remotebook: 'Απομακρ.', client360: 'Πελάτης', clientlist: 'Πελάτες',
        knowledge: 'Γνώση', list: 'Tasks', projects: 'Έργα', offers: 'Προσφορές',
        profile: 'Προφίλ', gantt: 'Χρονοδ.', time: 'Χρόνος', crm: 'CRM',
        triage: 'Πλάνο ημ.', rootcause: 'Ρίζες', kpi: 'KPI', profit: 'Κέρδη',
        units: 'Depts', templates: 'Modules', teams: 'Ομάδες', perf: 'Απόδοση', suspend: 'Αναστολές',
        settings: 'Ρυθμίσεις', pbx: 'Διασύνδεση 3CX', book: 'Τηλεφωνικός κατάλογος', bookfields: 'Πεδία καταλόγου', calls: 'Τηλεφωνική δραστηριότητα', clientcalls: 'Κίνηση πελάτη', recruit: 'Βιογραφικά', paytrace: 'Πληρωμές', standup: 'Standup',
        chat: 'Chat', board: 'Board', prepaid: 'Προαγορά', activity: 'Δραστηρ.', complaints: 'Παράπονα', uncovered: 'Ακάλυπτα', help: 'Οδηγός'};
      const FIRST = ['myday', 'feed', 'inbox', 'chat', 'calendar', 'board', 'todos'];
      const ordered = FIRST.map(k => flat.find(x => x[0] === k)).filter(Boolean)
        .concat(flat.filter(x => !FIRST.includes(x[0])));
      return `<nav class="tabbar" id="tabBar" aria-label="Κύρια πλοήγηση">
        ${ordered.map(([k, ic, lb]) => `<a class="tab" href="#/${k}" data-tab="${k}">${ic}<span>${esc(SHORT[k] || lb)}</span></a>`).join('')}
      </nav>`;
    })()}
  </div>`;
  /* ΤΟ ΜΕΝΟΥ ΕΙΝΑΙ ΣΥΝΔΕΣΜΟΙ (23/10/2026): δεξί κλικ → «Άνοιγμα σε νέα καρτέλα», Ctrl/⌘/μεσαίο κλικ → νέα
     καρτέλα, όπως σε κάθε web app. Το απλό κλικ μένει μέσα στην εφαρμογή (χωρίς φόρτωμα σελίδας). */
  $$('.sitem').forEach(b => b.onclick = e => { if (cnpNewTabClick(e)) { return; } e.preventDefault(); $('.shell').classList.remove('nav-open'); go(b.dataset.nav); });
  cnpRenderPins();
  cnpFeedBadge(window._cnpFeedN !== undefined ? window._cnpFeedN : (S.boot.inboxUnread || 0));
  // ── mobile off-canvas menu ──
  {
    const _sh = $('.shell');
    const _hb = $('#hambBtn'); if (_hb) _hb.onclick = () => _sh.classList.toggle('nav-open');
    const _sc = $('#sideScrim'); if (_sc) _sc.onclick = () => _sh.classList.remove('nav-open');
    // bottom tabs (όλο το μενού — σέρνεται οριζόντια)
    $$('#tabBar [data-tab]').forEach(b => b.onclick = e => { if (cnpNewTabClick(e)) { return; } e.preventDefault(); _sh.classList.remove('nav-open'); go(b.dataset.tab); });
    // avatar header → λογαριασμός (προφίλ / θέμα / αποσύνδεση)
    const _av = $('#topAva');
    if (_av) {
      _av.onclick = e => {
        e.stopPropagation();
        miniMenu(_av, [
          {icon: I.user || I.contact, label: 'Το προφίλ μου', on: () => { const p = $('[data-profile]'); if (p) { p.click(); } }},
          {icon: I.edit, label: 'Το μενού μου', on: () => cnpMyMenu()},
          {icon: I.bulb, label: S.theme === 'dark' ? 'Φωτεινό θέμα' : 'Σκοτεινό θέμα', on: () => $('#themeBtn').click()},
          {icon: I.lock, label: 'Αποσύνδεση', on: () => $('#logoutBtn').click()},
        ]);
      };
    }
    if (!window._cnpNavEsc) {
      window._cnpNavEsc = 1;
      document.addEventListener('keydown', e => { if (e.key === 'Escape') { const s = document.querySelector('.shell'); if (s) s.classList.remove('nav-open'); } });
    }
  }
  /* ── Ο διακόπτης και ο επιλογέας του προσωπικού μενού ────────────────── */
  $$('[data-menumode]').forEach(b => b.onclick = async () => {
    const mode = b.dataset.menumode;
    if (mode === S.menuMode) { return; }
    if (mode === 'mine' && !S.menuMine.size) { cnpMyMenu(); return; }   // δεν έχει διαλέξει ακόμη
    S.boot.me.menuMode = mode;
    renderShell(); go(S.view);
    await api('profile_pref', {key: 'menu_mode', value: mode}).catch(() => null);
  });
  { const me2 = $('#myMenuEdit'); if (me2) { me2.onclick = () => cnpMyMenu(); } }
  $$('[data-grptoggle]').forEach(b => b.onclick = () => {
    b.closest('.snav-grp').classList.toggle('open');
    /* Μόνο όσες έχουν κεφαλίδα: η άδεια «Τα views μου» (#snavPins) δεν έχει — έριχνε το
       κόκκινο «Σφάλμα στην οθόνη» σε κάθε άνοιγμα ενότητας (βρέθηκε από [CNP client], 05/11/2026). */
    localStorage.cnpNavOpen = JSON.stringify($$('.snav-grp.open > .sgroup').map(x => x.dataset.grptoggle));
  });
  $('#sideTgl').onclick = () => {
    const sh = $('.shell'); const col = sh.classList.toggle('collapsed');
    localStorage.cnpSideCollapsed = col ? '1' : '0';
    sideTipHide();
    if (col) { scrollActiveIntoView(); }
  };
  sideTips();
  $('#themeBtn').onclick = () => {
    S.theme = S.theme === 'dark' ? 'light' : 'dark';
    localStorage.cnpTheme = S.theme; document.documentElement.dataset.theme = S.theme;
    $('#themeBtn').textContent = S.theme === 'dark' ? '☀️' : '🌙';
  };  $('#logoutBtn').onclick = async () => {
    if (!await cnpConfirm('Αποσύνδεση από την εφαρμογή;', {ok: 'Αποσύνδεση'})) { return; }
    location.href = '?logout=1';
  };
  $('#bellBtn').onclick = toggleBell;
  const hb = $('#helpBtn'); if (hb) hb.onclick = () => window.CNP.openHelp && window.CNP.openHelp(S.view);
  { const ab = $('#attnBtn'); if (ab) { ab.onclick = e => { e.stopPropagation(); toggleAttn(); }; } }
  { const cb = $('#chatBtn'); if (cb) { cb.onclick = () => { stopChatTitle(); go('chat', window._cnpChatUnreadCh || ''); }; } }   // αδιάβαστο → σε εκείνη τη συνομιλία
  const pb = $('#palBtn'); if (pb) pb.onclick = () => window.CNP.palette && window.CNP.palette();
  // ── Πάνω μενού: «+ Νέο» quick-create ──
  $('#newBtn').onclick = e => {
    e.stopPropagation();
    miniMenu($('#newBtn'), [
      {icon: I.checkSquare, label: 'Νέο task', on: () => window.CNP.quickNew && window.CNP.quickNew()},
      /* Μόνο ό,τι μπορεί ΝΑ ΑΠΟΘΗΚΕΥΣΕΙ ο χρήστης (28/9/2026): πριν έβλεπε φόρμες που ο server
         αρνιόταν στο τέλος (π.χ. «Νέο lead» χωρίς δικαίωμα CRM). */
      cnpCan('clients.crm.edit') ? {icon: I.target, label: 'Νέο lead', on: async () => { const d = await api('crm').catch(() => null); openLead(null, d || {stages: [], leads: []}); }} : null,
      {icon: I.users, label: 'Νέα σύσκεψη', on: () => newMeeting()},
      cnpCan('clients.calls') ? {icon: I.phone, label: 'Καταγραφή κλήσης', on: () => window.CNP.quickCall && window.CNP.quickCall()} : null,
      cnpCan('support.complaints.edit') ? {icon: I.alert, label: 'Παράπονο πελάτη', on: () => window.CNP.quickCx && window.CNP.quickCx()} : null,
      {icon: I.clock, label: 'Καταγραφή χρόνου', on: () => go('time')},
      {icon: I.sos, label: 'Ζήτα βοήθεια', on: () => window.CNP.quickHelp && window.CNP.quickHelp()},
    ].filter(Boolean));
  };
  // ── Κατάσταση διαθεσιμότητας ──
  $('#statusBtn').onclick = e => { e.stopPropagation(); statusPicker(); };
  loadTopStats();
  if (!window._cnpTopTimer) { window._cnpTopTimer = setInterval(loadTopStats, 60000); }
  /* Η εποπτεία ανανεώνεται ΚΑΘΕ ΩΡΑ — δεν είναι σφυγμός. */
  loadAttention();
  if (!window._cnpAttnTimer) { window._cnpAttnTimer = setInterval(loadAttention, 3600000); }
  updateBell(S.boot.unread);
}
/* ═══ ΚΑΤΑΣΤΑΣΗ ΔΙΑΘΕΣΙΜΟΤΗΤΑΣ ════════════════════════════════════════════════
   Η κατάσταση δηλώνεται με το χέρι και ισχύει όπως δηλώθηκε — δεν «βγαίνει» μόνη
   της. Ο αυτόματος παλμός μπαίνει μόνο όταν δεν έχει δηλωθεί τίποτα. Γι' αυτό
   κάθε δήλωση έχει και διάρκεια: λήγει μόνη της, ώστε να μη μείνει ξεχασμένη. */
/* ΙΔΙΕΣ ΜΕ ΤΟ ΤΗΛΕΦΩΝΟ. Οι πέντε επιλέξιμες καταστάσεις είναι ακριβώς αυτές που
   δείχνει ο client του 3CX, ώστε να μη λέμε «Απασχολημένος» εδώ και «Do Not
   Disturb» εκεί και να μην ξέρει κανείς αν εννοούμε το ίδιο. Το αγγλικό όνομα
   μπαίνει δίπλα, γιατί έτσι το βλέπει ο καθένας στο τηλέφωνό του.
   Το «Σε σύσκεψη» και το «Εκτός» ΔΕΝ επιλέγονται: τα βάζει το ημερολόγιο και ο
   παλμός αντίστοιχα — μένουν εδώ μόνο για να ζωγραφίζονται σωστά. */
const CNP_ST = [
  ['online', 'Διαθέσιμος', '#36B213', 'Δουλεύω κανονικά — γράψτε μου', 'Available'],
  ['away', 'Λείπω', '#FF9A0C', 'Γυρίζω σε λίγο', 'Away'],
  ['dnd', 'Μην ενοχλείτε', '#E05B4A', 'Μη με διακόπτετε — σιγάζουν οι ειδοποιήσεις', 'Do Not Disturb'],
  ['lunch', 'Διάλειμμα', '#2FBBB3', 'Φαγητό ή διάλειμμα — σιγάζουν οι ειδοποιήσεις', 'Lunch'],
  ['trip', 'Εκτός έδρας', '#1D8FD2', 'Σε πελάτη ή μετακίνηση', 'Business Trip'],
  ['meeting', 'Σε σύσκεψη', '#E05B4A', 'Σε σύσκεψη — το τηλέφωνο πάει «Out of office»', 'Out of office'],
  ['offline', 'Εκτός', '#5d6b85', 'Δεν είσαι στην εφαρμογή', '', 1],
];
const CNP_ST_REASONS = {
  online: ['Στο γραφείο', 'Τηλεργασία'],
  away: ['Σύντομο διάλειμμα', 'Σε μετακίνηση'],
  dnd: ['Deep work', 'Σε άλλον πελάτη', 'Επείγον περιστατικό'],
  lunch: ['Φαγητό', 'Διάλειμμα'],
  trip: ['Σε πελάτη', 'Ταξίδι εργασίας', 'Εκτός γραφείου'],
  meeting: ['Σύσκεψη ομάδας', 'Με πελάτη', 'Παρουσίαση', 'Συνέντευξη'],
};
const CNP_ST_DUR = [['0', 'μέχρι να το αλλάξω'], ['30', '30 λεπτά'], ['60', '1 ώρα'],
  ['120', '2 ώρες'], ['240', '4 ώρες'], ['eod', 'μέχρι το τέλος της ημέρας']];
/* Η ΣΥΣΚΕΨΗ ΘΕΛΕΙ ΠΑΝΤΑ ΛΗΞΗ. Κατεβάζει το τηλέφωνο σε «Out of office» — μια
   σύσκεψη χωρίς τέλος σημαίνει χειριστής άφαντος για ώρες. Ο server το επιβάλλει·
   εδώ απλώς δεν προσφέρουμε την επιλογή που θα απορριπτόταν. */
const cnpStDur = k => (k === 'meeting' ? CNP_ST_DUR.filter(d => d[0] !== '0') : CNP_ST_DUR);
const cnpStDef = k => CNP_ST.find(x => x[0] === k) || CNP_ST[0];

/** Ζωγραφίζει την κουκκίδα/ετικέτα στην πάνω μπάρα από ένα αντικείμενο presence. */
/** «+ Νέο → Νέα σύσκεψη»: ανοίγει τη φόρμα με λογική προεπιλογή ώρας. */
function newMeeting() {
  if (!cnpCan('team.calendar.edit')) { toast('Δεν έχεις δικαίωμα δημιουργίας — χρειάζεται «Ημερολόγιο → Επεξεργασία»', true); return; }
  const n = new Date();
  n.setMinutes(n.getMinutes() < 30 ? 30 : 60, 0, 0);     // επόμενο μισάωρο
  const p2 = x => String(x).padStart(2, '0');
  const fmt = d2 => d2.getFullYear() + '-' + p2(d2.getMonth() + 1) + '-' + p2(d2.getDate())
    + 'T' + p2(d2.getHours()) + ':' + p2(d2.getMinutes());
  const e2 = new Date(n.getTime() + 3600000);
  window.CNP.openEvent({kind: 'meeting', start: fmt(n), end: fmt(e2), attendees: [S.boot.me.id]});
}

function setStatusUI(p) {
  const dot = $('#statusDot'), l = $('#statusLbl'), b = $('#statusBtn');
  if (!dot || !p) { return; }
  dot.style.background = p.color || cnpStDef(p.status)[2];
  l.innerHTML = esc(p.label || cnpStDef(p.status)[1])
    + (p.manual ? '' : ' <span class="st-tag">auto</span>');
  /* Σε σύσκεψη με σύνδεσμο → «🎥 Μπες» δίπλα στην κατάσταση, σε κάθε οθόνη (16/10/2026). */
  { let jb = $('#statusJoin');
    const j = p.status === 'meeting' && p.meeting && cnpHttpUrl(p.meeting.join);
    if (j && b) {
      if (!jb) { jb = document.createElement('a'); jb.id = 'statusJoin'; jb.className = 'btn btn-sm btn-p st-join'; jb.target = '_blank'; jb.rel = 'noopener'; b.after(jb); }
      jb.href = j; jb.textContent = '🎥 Μπες'; jb.title = 'Μπες στη σύσκεψη: ' + (p.meeting.title || '');
    } else if (jb) { jb.remove(); } }
  if (b) {
    b.title = (p.manual ? 'Το δήλωσες εσύ — αυτόματο: OFF' : 'Αυτόματο: ON — από τον παλμό της εφαρμογής')
      + (p.reason ? ' · ' + p.reason : '') + (p.untilTxt ? ' · ' + p.untilTxt : '');
    b.classList.toggle('is-manual', !!p.manual);
  }
  window._cnpPresence = p;
}

/** Ο διάλογος επιλογής: κατάσταση + λόγος + διάρκεια. */
function statusPicker() {
  const cur = window._cnpPresence || {status: 'online', manual: false, reason: '', until: 0};
  let pick = cur.manual ? cur.status : 'online';
  const ovl = document.createElement('div');
  ovl.className = 'ovl show'; ovl.style.zIndex = 330;
  ovl.innerHTML = `<div class="pal-box st-box" style="margin:10vh auto 0;max-width:430px" role="dialog" onclick="event.stopPropagation()">
    <div class="st-head"><b>Η κατάστασή μου</b>
      <div class="mut">Την επιλέγεις εσύ — η ομάδα βλέπει ακριβώς ό,τι δηλώσεις.</div></div>
    <button class="st-auto" id="stAuto" role="switch">
      <span class="sw"><span class="sw-k"></span></span>
      <span class="st-t"><b>Αυτόματη κατάσταση <span class="sw-v" id="stAutoV"></span></b>
        <span class="mut" id="stAutoH"></span></span></button>
    ${/* Μόνο οι επιλέξιμες. Το «εκτός» το βάζει ο παλμός, δεν δηλώνεται.
         Τη σύσκεψη τη βάζει και το ημερολόγιο, αλλά δηλώνεται και με το χέρι
         — με υποχρεωτική λήξη, ώστε το τηλέφωνο να ξανανοίξει μόνο του. */''}
    <div class="st-list" id="stList">${CNP_ST.filter(x => !x[5]).map(([k, lbl, col, hint, pbx]) => `
      <button class="st-opt${k === pick ? ' on' : ''}" data-st="${k}">
        <span class="dot" style="background:${col}"></span>
        <span class="st-t"><b>${esc(lbl)}</b>${pbx ? `<span class="st-pbx" title="Έτσι το βλέπεις στο τηλέφωνό σου">${esc(pbx)}</span>` : ''}<span class="mut">${esc(hint)}</span></span>
        <span class="st-chk">✓</span></button>`).join('')}</div>
    <div class="st-form">
      <label>Λόγος <span class="mut">(προαιρετικό — φαίνεται δίπλα στο όνομά σου)</span></label>
      <div class="st-chips" id="stChips"></div>
      <input class="inp" id="stReason" maxlength="80" placeholder="…ή γράψε δικό σου" value="${esc(cur.manual ? (cur.reason || '') : '')}">
      <div id="stDurBox">
        <label style="margin-top:11px">Για πόσο</label>
        <select class="inp" id="stDur">${cnpStDur(pick).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
      </div>
    </div>
    <div class="st-foot">
      <span style="flex:1"></span>
      <button class="btn btn-o" id="stCancel">Άκυρο</button>
      <button class="btn btn-p" id="stOk">Εφαρμογή</button></div></div>`;
  document.body.appendChild(ovl);
  /* Ο λόγος και η διάρκεια ανήκουν στην κατάσταση που διάλεξες: αλλάζεις
     κατάσταση → καθαρίζουν. Αν γυρίσεις πίσω μέσα στον ίδιο διάλογο, βρίσκεις
     ό,τι είχες γράψει — δεν ξαναπληκτρολογείς. */
  const mem = {};
  if (cur.manual) { mem[cur.status] = {r: cur.reason || '', d: '0'}; }
  const stash = () => { mem[pick] = {r: $('#stReason', ovl).value, d: $('#stDur', ovl).value}; };
  const chips = () => {
    $('#stChips', ovl).innerHTML = (CNP_ST_REASONS[pick] || []).map(r =>
      `<button class="btn btn-o btn-sm stR" data-r="${esc(r)}">${esc(r)}</button>`).join('');
    $$('.stR', ovl).forEach(b => b.onclick = () => { $('#stReason', ovl).value = b.dataset.r; });
    /* Και η διάρκεια: η σύσκεψη δεν δέχεται «μέχρι να το αλλάξω». */
    const ds = $('#stDur', ovl);
    if (ds) {
      const keep = ds.value;
      ds.innerHTML = cnpStDur(pick).map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('');
      ds.value = [...ds.options].some(o => o.value === keep) ? keep : ds.options[0].value;
    }
  };
  let auto = !cur.manual;                 // ON = αποφασίζει ο παλμός · OFF = το δηλώνω εγώ
  const paintAuto = () => {
    const btn = $('#stAuto', ovl);
    btn.classList.toggle('on', auto);
    btn.setAttribute('aria-checked', auto ? 'true' : 'false');
    $('#stAutoV', ovl).textContent = auto ? 'ON' : 'OFF';
    $('#stAutoH', ovl).textContent = auto
      ? 'Αποφασίζει η εφαρμογή από τον παλμό σου — τώρα: ' + (cur.label || 'Διαθέσιμος')
      : 'Ισχύει ό,τι διαλέξεις παρακάτω';
    $('#stList', ovl).classList.toggle('off', auto);
    $('.st-form', ovl).classList.toggle('off', auto);
  };
  const sel = k => {
    if (auto) { auto = false; paintAuto(); }   // διαλέγεις → το αυτόματο κλείνει
    if (k === pick) { return; }
    stash();
    pick = k;
    $$('.st-opt', ovl).forEach(o => o.classList.toggle('on', o.dataset.st === k));
    const m = mem[k] || {r: '', d: '0'};
    $('#stReason', ovl).value = m.r;
    $('#stDur', ovl).value = m.d;
    /* «Διαθέσιμος για 30 λεπτά» δεν σημαίνει τίποτα — η διάρκεια αφορά απουσία. */
    $('#stDurBox', ovl).hidden = (k === 'online');
    chips();
  };
  $$('.st-opt', ovl).forEach(o => o.onclick = () => sel(o.dataset.st));
  chips();
  $('#stDurBox', ovl).hidden = (pick === 'online');
  $('#stAuto', ovl).onclick = () => { auto = !auto; paintAuto(); };
  /* Κάθε επέμβαση στον λόγο ή στη διάρκεια σημαίνει «το αναλαμβάνω εγώ». */
  const offAuto = () => { if (auto) { auto = false; paintAuto(); } };
  $('#stReason', ovl).onfocus = offAuto;
  $('#stDur', ovl).onchange = offAuto;
  paintAuto();
  const close = () => ovl.remove();
  ovl.onclick = e => { if (e.target === ovl) { close(); } };
  $('#stCancel', ovl).onclick = close;
  const apply = async body => {
    const r = await api('chat_status', body).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    close();
    setStatusUI(r.presence);
    toast(r.presence.manual
      ? '● ' + r.presence.label + (r.presence.reason ? ' · ' + r.presence.reason : '')
        + (r.presence.untilTxt ? ' (' + r.presence.untilTxt + ')' : '')
      : 'Αυτόματη κατάσταση');
    if (S.view === 'chat' && window.R && window.R.chat) { window.R.chat(); }
  };
  $('#stOk', ovl).onclick = () => apply(auto ? {status: 'auto'} : {status: pick,
    reason: $('#stReason', ovl).value.trim(),
    mins: pick === 'online' ? '0' : $('#stDur', ovl).value});
}
/* ═══════════ ΤΙ ΝΑ ΠΡΟΣΕΞΩ — επόπτης & coach στην πάνω μπάρα ═══════════
   ΓΙΑΤΙ ΕΔΩ ΚΑΙ ΟΧΙ ΣΤΗ «ΜΕΡΑ ΜΟΥ»: ο coach υπήρχε ήδη, αλλά έπρεπε να ανοίξεις
   τη «Μέρα μου» για να τον δεις. Όποιος δούλευε όλη μέρα μέσα στα tickets δεν
   τον έβλεπε ποτέ. Εδώ είναι μπροστά σου σε κάθε οθόνη.

   ΚΑΘΕ ΩΡΑ, ΟΧΙ ΚΑΘΕ ΛΕΠΤΟ: δεν είναι σφυγμός, είναι εποπτεία. Τίποτα από αυτά
   δεν αλλάζει μέσα σε ένα λεπτό, και μια ένδειξη που αναβοσβήνει συνέχεια
   παύει να προσέχεται. */
let cnpAttn = null;

async function loadAttention() {
  cnpAttn = await api('attention').catch(() => null);
  const b = $('#attnBtn'), n = $('#attnN');
  if (!b || !n) { return; }
  const cnt = cnpAttn ? cnpAttn.n : 0;
  n.textContent = cnt;
  n.style.display = cnt ? '' : 'none';
  n.style.background = cnpAttn && cnpAttn.lvl === 'bad' ? 'var(--bad)'
    : (cnpAttn && cnpAttn.lvl === 'warn' ? 'var(--warn,#b45309)' : 'var(--brand)');
  b.title = cnt ? `${cnt} ${cnt === 1 ? 'θέμα θέλει' : 'θέματα θέλουν'} την προσοχή σου`
    : 'Τίποτα δεν χρειάζεται την προσοχή σου';
}

function toggleAttn() {
  const old = $('.pop'); if (old) { old.remove(); return; }
  const wrap = $('#attnBtn') && $('#attnBtn').parentElement;
  if (!wrap) { return; }
  const d = cnpAttn;
  const pop = document.createElement('div'); pop.className = 'pop';
  const refRow = r => `<a class="attn-ref" data-rk="${r.kind}" data-ri="${r.id}">${esc(r.label)}</a>`;
  const body = (d && d.groups && d.groups.length)
    ? d.groups.map(g => `<div class="pop-sec">${esc(g.title)}</div>`
        /* Μια γραμμή που λέει «κάνε κάτι» πρέπει να ΠΑΕΙ κάπου. Με `go` όλη η
           γραμμή γίνεται σύνδεσμος προς την οθόνη που το λύνει. */
        + g.items.map(it => `<div class="attn-row ${it.lvl}${it.go ? ' link' : ''}"${
            it.go ? ` data-attgo="${esc(it.go)}"` : ''}>
            <span class="attn-ic">${it.icon}</span>
            <div class="attn-b"><div>${esc(it.text)}</div>
              ${(it.refs || []).length ? `<div class="attn-refs">${it.refs.map(refRow).join('')}</div>` : ''}
              ${/* ΜΙΑ ΚΙΝΗΣΗ, ΟΧΙ ΜΙΑ ΔΙΑΠΙΣΤΩΣΗ. Το «7 εκπρόθεσμες» δεν λέει γιατί
                   αργούν — και το να ανοίξεις επτά καρτέλες για να ρωτήσεις είναι
                   δουλειά που κανείς δεν κάνει. Ένα κουμπί, μία ερώτηση στον
                   άνθρωπο, με τη λίστα του μέσα. */''}
              ${it.ask ? `<div class="attn-act"><button class="btn btn-o btn-sm attn-ask"
                data-ask="${it.ask}" data-askn="${esc(it.askName || '')}"
                data-askids="${(it.refs || []).filter(r => r.kind === 'task').map(r => r.id).join(',')}"
                title="Στείλε του ερώτηση — γίνεται κανονικό αίτημα που περιμένει απάντηση">💬 Ζήτα ενημέρωση</button></div>` : ''}
            </div></div>`).join('')).join('')
    : '<div class="empty" style="padding:24px">Τίποτα δεν χρειάζεται την προσοχή σου αυτή τη στιγμή.</div>';
  pop.innerHTML = `<div class="pop-h">Τι να προσέξεις
    <a href="#" id="attnRef" style="font-size:11px;font-weight:600">ανανέωση</a></div>${body}
    ${d && d.at ? `<div class="mut" style="padding:7px 12px;font-size:11px">τελευταίος έλεγχος ${esc(String(d.at).slice(11, 16))} · ανανεώνεται κάθε ώρα</div>` : ''}`;
  wrap.appendChild(pop);
  pop.querySelector('#attnRef').onclick = async e => {
    e.preventDefault(); e.stopPropagation();
    pop.remove(); await loadAttention(); toggleAttn();
  };
  pop.querySelectorAll('.attn-ask').forEach(b => b.onclick = async e => {
    e.stopPropagation();
    const who = +b.dataset.ask, name = b.dataset.askn || 'τον συνάδελφο';
    const ids = (b.dataset.askids || '').split(',').filter(Boolean);
    const lst = ids.length ? ids.map(i => '#' + i).join(', ') : '';
    const def = 'Έχεις ' + (ids.length || '') + (ids.length === 1 ? ' εργασία' : ' εργασίες')
      + ' με περασμένη ημερομηνία' + (lst ? ' (' + lst + ')' : '')
      + '. Δες τες και ενημέρωσέ με τι παίζει με την καθεμιά: αν χρειάζεσαι κάτι, '
      + 'αν κολλάει κάπου, ή αν πρέπει να βάλουμε νέα ημερομηνία.';
    const msg = await cnpDialog({
      title: '💬 Ζήτα ενημέρωση από ' + name,
      body: 'Θα φτάσει ως αίτημα που μένει ανοιχτό μέχρι να απαντηθεί — δεν είναι ειδοποίηση που αγνοείται.',
      input: def, rows: 5, max: 500, ok: 'Στείλ᾽ το', cancel: 'Άκυρο'});
    if (msg === null || !String(msg).trim()) { return; }
    const r = await api('team_ask', {id: who, message: String(msg).trim()}).catch(er => ({err: er && er.message}));
    if (r && r.err) { toast(r.err, true); return; }
    toast('Στάλθηκε στον/στην ' + name + ' — περιμένει απάντηση');
    pop.remove();
  });
  pop.querySelectorAll('[data-attgo]').forEach(r => r.onclick = () => {
    const v = r.dataset.attgo;
    pop.remove();
    go(v);
  });
  pop.querySelectorAll('.attn-ref').forEach(a => a.onclick = e => {
    e.preventDefault(); e.stopPropagation();
    const k = a.dataset.rk, id = +a.dataset.ri;
    pop.remove();
    if (k === 'task') { openTask(id); }
    else if (k === 'project') { go('board', id); }
    else if (k === 'request') { go('requests'); }
  });
}

/* Σβήσιμο στο τέλος των δεικτών ΜΟΝΟ όταν δεν χωρούν (αλλιώς έμοιαζε κομμένος ο τελευταίος). */
function cnpTopPulseFit() {
  const box = document.getElementById('topPulse'); if (!box) { return; }
  box.classList.toggle('ovf', box.scrollWidth > box.clientWidth + 1);
}
window.addEventListener('resize', () => { clearTimeout(window._cnpPulseFitT); window._cnpPulseFitT = setTimeout(cnpTopPulseFit, 120); }, {passive: true});
async function loadTopStats() {
  const box = $('#topPulse'); if (!box) return;
  const d = await api('topstats').catch(() => null); if (!d) return;
  if (d.presence) { setStatusUI(d.presence); }
  const chips = [
    {k: 'inbox', ic: I.ticket, n: d.tickets, lbl: 'tickets', col: '#0097e4', tt: 'Ανοιχτά tickets που κρατάς (ίδιο με Tickets → Δικά μου)'},
    {k: 'inbox', ic: I.alert, n: d.sla, lbl: 'SLA', col: '#e0552b', warn: 1},
    {k: 'myday', ic: I.checkSquare, n: d.today, lbl: 'ως σήμερα', col: '#e0a020', tt: 'Δικές σου εργασίες εκπρόθεσμες ή με λήξη σήμερα'},
    {k: 'myday', ic: I.zap, n: d.ball, lbl: 'δικές μου', col: '#7b5cd6', tt: 'Όλες οι ανοιχτές εργασίες σου (μπάλα ή ανάθεση) — ίδιο με Λίστα → Δικές μου'},
  ];
  /* 🆘 Σε ζητούν: εκκλήσεις βοήθειας, ερωτήσεις «τι γίνεται», κλήσεις στη φωνή και
     προσκλήσεις σε σύσκεψη που δεν απάντησες. Ανοίγει το καμπανάκι, όπου απαντιούνται. */
  chips.push({k: 'needs', ic: I.sos || I.bell, n: d.needs || 0, lbl: 'σε ζητούν', col: '#e2515f', warn: 1});
  /* Εκκρεμείς εγκρίσεις χρέωσης — το chip βγαίνει μόνο σε όποιον τις δίνει. */
  if (d.billPend) { chips.push({k: 'billq', ic: I.coin, n: d.billPend, lbl: 'εγκρίσεις', col: '#e0a020', warn: 1}); }
  const sil = window._cnpSilent; window._cnpSilent = !!box.children.length;   // ήδη ζωγραφισμένο → morph + μετρητές που κυλούν
  cnpPut(box, chips.map(c => `<button class="pulse-chip${c.n && c.warn ? ' hot' : ''}${c.n ? '' : ' zero'}" data-pgo="${c.k}" data-key="pc-${c.k}-${c.lbl}" title="${c.tt || c.lbl}">
    <span class="pc-ic" style="color:${c.col}">${c.ic}</span><span class="n">${c.n}</span><span class="pc-l">${c.lbl}</span></button>`).join(''));
  window._cnpSilent = sil;
  cnpTopPulseFit();
  $$('#topPulse [data-pgo]').forEach(b => b.onclick = () => {
    if (b.dataset.pgo === 'billq') { billingQueue(); return; }
    if (b.dataset.pgo === 'needs') { const old = $('.pop'); if (old) { old.remove(); } go('requests'); return; }
    go(b.dataset.pgo);
  });
  /* Pop-up: μία φορά ανά συνεδρία, και ξανά μόλις εμφανιστεί ΚΑΙΝΟΥΡΓΙΑ έγκριση.
     Ο σκοπός είναι να μην περιμένει η εργασία — όχι να γίνει ενοχλητικό. */
  const seen = window._cnpBillSeen;
  if (d.billPend && (seen === undefined || d.billPend > seen) && !window._cnpQuiet) { billingQueue(); }
  window._cnpBillSeen = d.billPend || 0;
}

/* Η ουρά εγκρίσεων χρέωσης — εγκρίνεις επί τόπου, χωρίς να ανοίξεις κάθε καρτέλα. */
async function billingQueue() {
  /* Ο αυτόματος έλεγχος και το κλικ στο chip μπορούν να συμπέσουν — ένα παράθυρο
     αρκεί, δύο στοιβαγμένα είναι σκέτη σύγχυση. */
  if (document.querySelector('#bqBox')) { return; }
  const d = await api('billing_pending').catch(() => null);
  if (!d || !d.mine || !d.items.length) { return; }
  if (document.querySelector('#bqBox')) { return; }
  const ovl = document.createElement('div');
  ovl.className = 'ovl show'; ovl.style.zIndex = 320;
  const row = i => `<div class="bq-row" data-bq="${i.id}">
    <div style="flex:1;min-width:0">
      <b style="font-size:13px;color:var(--ink)">${esc(i.title)}</b>
      <div class="mut" style="font-size:11px">#${i.id}${i.project ? ' · ' + esc(i.project) : ''}${i.who ? ' · ' + esc(i.who) : ''}</div>
    </div>
    <span class="pill pill-warn" style="white-space:nowrap" title="Δουλεμένος χρόνος${i.charged && i.charged !== i.mins ? ' · χρεώνεται ' + fmtMin(i.charged) + ' (στρογγύλευση χρέωσης)' : ''}">${fmtMin(i.mins)}${i.charged && i.charged !== i.mins ? ' → ' + fmtMin(i.charged) : ''}</span>
    <button class="btn btn-sm btn-p" data-bqok="${i.id}">Έγκριση</button>
    <button class="btn btn-sm btn-o" data-bqno="${i.id}" title="Δεν χρεώνεται — κλείνει το θέμα">Χωρίς χρέωση</button>
    <button class="btn btn-sm btn-o" data-bqopen="${i.id}">Άνοιγμα</button>
  </div>`;
  ovl.innerHTML = `<div class="pal-box" id="bqBox" style="margin:12vh auto 0;max-width:620px" role="dialog">
    <div style="padding:20px 22px 18px">
      <b style="font-size:15.5px;color:var(--ink)">${I.coin} Εκκρεμούν εγκρίσεις χρέωσης</b>
      <div class="mut" style="font-size:12px;margin-top:5px">Αυτές οι εργασίες <b>δεν κλείνουν</b> πριν εγκρίνεις τη χρέωση.</div>
      <div id="bqList" style="margin-top:13px;max-height:52vh;overflow:auto">${d.items.map(row).join('')}</div>
      <div style="display:flex;gap:9px;margin-top:16px;justify-content:flex-end">
        <button class="btn btn-o" id="bqClose">Αργότερα</button>
      </div>
    </div></div>`;
  document.body.appendChild(ovl);
  const shut = () => ovl.remove();
  $('#bqClose', ovl).onclick = shut;
  /* Πριν ήταν <a href="#/task/N">: η αλλαγή hash ΔΕΝ άνοιγε την εργασία (ο router
     ψάχνει «οθόνη», και «task» δεν είναι οθόνη) — γι' αυτό χρειαζόταν refresh.
     Τώρα ανοίγει κατευθείαν την καρτέλα. */
  $$('[data-bqopen]', ovl).forEach(a => a.onclick = () => { shut(); openTask(+a.dataset.bqopen); });
  $$('[data-bqno]', ovl).forEach(b => b.onclick = async () => {
    const id = +b.dataset.bqno;
    const why = await cnpDialog({title: 'Χωρίς χρέωση;',
      body: 'Ο χρόνος θα γίνει μη χρεώσιμος και το αίτημα φεύγει από την ουρά.\nΑν έχει ήδη περάσει στο πακέτο του πελάτη, αναιρείται.',
      input: '', placeholder: 'Λόγος (προαιρετικό) — π.χ. δικό μας bug', ok: 'Ναι, χωρίς χρέωση'});
    if (why === null) { return; }
    b.disabled = true; b.textContent = '…';
    const r = await api('task_billing_none', {task: id, note: why}).catch(e => ({err: e.message}));
    if (r && r.err) { toast(r.err, true); b.disabled = false; b.textContent = 'Χωρίς χρέωση'; return; }
    const line = ovl.querySelector(`[data-bq="${id}"]`);
    if (line) { line.remove(); }
    toast('Χωρίς χρέωση — το θέμα έκλεισε');
    if (!$$('[data-bq]', ovl).length) { shut(); }
    loadTopStats();
  });
  $$('[data-bqok]', ovl).forEach(b => b.onclick = async () => {
    b.disabled = true; b.textContent = '…';
    const r = await api('task_billing_ok', {task: +b.dataset.bqok, ok: true}).catch(e => ({err: e.message}));
    if (r && r.err) { toast(r.err, true); b.disabled = false; b.textContent = 'Έγκριση'; return; }
    const line = ovl.querySelector(`[data-bq="${b.dataset.bqok}"]`);
    if (line) { line.remove(); }
    toast('Η χρέωση εγκρίθηκε');
    if (!$$('[data-bq]', ovl).length) { shut(); }
    loadTopStats();
  });
}
/* ═══ ΠΑΝΩ ΜΕΝΟΥ: ΚΛΕΙΝΟΥΝ ΜΕ ΚΛΙΚ ΕΞΩ (19/10/2026) ══════════════════════════════
   «Τι να προσέξεις», «Ειδοποιήσεις», «+ Νέο» (miniMenu): ΟΠΟΙΟ κλικ γίνει έξω τους τα κλείνει.
   Πριν: το ένα δεν έκλεινε ποτέ, τα άλλα άκουγαν 'click' στο document — και κάθε handler με
   stopPropagation (γραμμές λίστας, καρτέλα εργασίας, κουμπιά) το έκοβε, οπότε έμεναν ανοιχτά
   πάνω από τη νέα οθόνη. Τώρα: pointerdown στη φάση capture (δεν κόβεται από κανέναν), αλλαγή
   οθόνης (hashchange) και Esc. Το κουμπί που τα άνοιξε εξαιρείται — εκείνο κάνει το toggle. */
const CNP_TOP_POPS = '.pop, #miniMenu, .ch-rxpick';
const CNP_FMENU_OPEN = '[data-fmenu]:not([hidden])';   // το «+ φίλτρο» κρύβεται, δεν αφαιρείται (05/11/2026)
function cnpTopPopsClose() { document.querySelectorAll(CNP_TOP_POPS).forEach(p => p.remove()); document.querySelectorAll(CNP_FMENU_OPEN).forEach(m => { m.hidden = true; }); }
document.addEventListener('pointerdown', e => {
  document.querySelectorAll(CNP_FMENU_OPEN).forEach(m => { if (!m.parentElement.contains(e.target)) { m.hidden = true; } });
  document.querySelectorAll(CNP_TOP_POPS).forEach(p => {
    if (p.contains(e.target)) { return; }
    const owner = p.id === 'miniMenu' ? p._anchor : p.closest('.bell-wrap');
    if (owner && owner.contains(e.target)) { return; }
    p.remove();
  });
}, true);
window.addEventListener('hashchange', cnpTopPopsClose);
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !document.querySelector(CNP_TOP_POPS + ', ' + CNP_FMENU_OPEN)) { return; }
  e.stopPropagation(); e.preventDefault(); cnpTopPopsClose();      // μόνο το μενού — όχι και η καρτέλα από κάτω
}, true);
function miniMenu(anchor, items) {
  const ex = $('#miniMenu'); if (ex) { const same = ex._anchor === anchor; ex.remove(); if (same) { return; } }   // 2ο κλικ στο ίδιο κουμπί = κλείσιμο
  const r = anchor.getBoundingClientRect();
  const m = document.createElement('div'); m.id = 'miniMenu'; m.className = 'mini-menu'; m._anchor = anchor;
  m.style.top = (r.bottom + 6) + 'px'; m.style.right = (window.innerWidth - r.right) + 'px';
  m.innerHTML = items.map((it, i) => `<button class="mini-row" data-i="${i}">${it.dot ? `<span class="dot" style="background:${it.dot}"></span>` : (it.icon || '')}<span>${esc(it.label)}</span></button>`).join('');
  document.body.appendChild(m);
  requestAnimationFrame(() => m.classList.add('show'));
  items.forEach((it, i) => { const b = m.querySelector(`[data-i="${i}"]`); if (b) { b.onclick = () => { m.remove(); if (it.on) { it.on(); } }; } });
}
/* ── Δυνατή ειδοποίηση chat ────────────────────────────────────────────────
   Κάρτα κάτω δεξιά που ΔΕΝ μπλοκάρει την οθόνη (μήνυμα δεν είναι επείγον σαν
   το 🆘), αλλά συνοδεύεται από ήχο και αναβοσβήνει ο τίτλος — τα δύο πράγματα
   που σε φτάνουν όταν κοιτάς αλλού. */
let chatTitleTimer = null;
const CHAT_TITLE0 = document.title;
/**
 * ΕΝΑΣ AudioContext, όχι ένας ανά μήνυμα.
 *
 * Έφτιαχνε καινούργιο σε κάθε ήχο και δεν τον έκλεινε ποτέ. Οι browsers
 * επιτρέπουν λίγους ταυτόχρονα (Chrome ~6): μετά το έκτο μήνυμα η δημιουργία
 * πετούσε σφάλμα, το `catch` το κατάπινε σιωπηλά, και ο ήχος έσβηνε για τα
 * καλά μέχρι να ξαναφορτώσεις τη σελίδα. Γι' αυτό «δεν ακουγόταν».
 *
 * Και δεύτερο: ο browser κρατά το AudioContext σε αναστολή μέχρι ο χρήστης
 * αγγίξει τη σελίδα. Το ξυπνάμε στην πρώτη αλληλεπίδραση, μία φορά.
 */
let cnpAudio = null;
function cnpAudioCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { return null; }
  if (!cnpAudio) { try { cnpAudio = new AC(); } catch (e) { return null; } }
  if (cnpAudio.state === 'suspended') { cnpAudio.resume().catch(() => {}); }
  return cnpAudio;
}
['pointerdown', 'keydown'].forEach(ev =>
  window.addEventListener(ev, () => cnpAudioCtx(), {once: true, passive: true}));

/**
 * Ο ήχος παραλαβής: δύο νότες που ανεβαίνουν, με σώμα μια οκτάβα κάτω.
 *
 * Το ημιτονοειδές μόνο του ακουγόταν λεπτό και χανόταν σε ανοιχτό γραφείο. Το
 * τρίγωνο έχει αρμονικές, άρα «κόβει» χωρίς να τσιρίζει, και η χαμηλή νότα του
 * δίνει βάρος. Η ένταση ανέβηκε από 0,13 σε 0,34 — δυνατά, αλλά όχι συναγερμός:
 * δέκα μηνύματα την ώρα δεν πρέπει να γίνουν λόγος να κλείσει κανείς τον ήχο.
 */
function chatBeep() {
  try {
    const a = cnpAudioCtx();
    if (!a) { return; }
    //   συχνότητα, πότε, ένταση, κυματομορφή
    [[880.0,   0,    0.34, 'triangle'],
     [1174.7,  0.10, 0.34, 'triangle'],
     [440.0,   0,    0.14, 'sine']].forEach(([hz, at, vol, type]) => {
      const o = a.createOscillator(), g = a.createGain();
      o.connect(g); g.connect(a.destination);
      o.type = type; o.frequency.value = hz;
      const t = a.currentTime + at;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      o.start(t); o.stop(t + 0.34);
    });
  } catch (e) { /* χωρίς ήχο — η κάρτα φτάνει */ }
}
function chatPop(m) {
  let w = $('#chatPops');
  if (!w) { w = document.createElement('div'); w.id = 'chatPops'; document.body.appendChild(w); }
  if (w.children.length >= 3) { w.firstElementChild.remove(); }
  const el = document.createElement('div');
  el.className = 'chat-pop';
  el.innerHTML = `<div class="cp-h"><span class="cp-ava">${esc(adminIni(m.fromId) || '?')}</span>
      <b>${esc(m.from)}</b>${m.where ? `<span class="mut">· ${esc(m.where)}</span>` : ''}
      <span style="flex:1"></span><button class="cp-x" title="Κλείσιμο">✕</button></div>
    <div class="cp-b">${esc(m.text)}</div>
    <div class="cp-f"><button class="btn btn-sm btn-p">${I.chat} Άνοιξε</button></div>`;
  w.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const kill = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 220); };
  el.querySelector('.cp-x').onclick = kill;
  el.querySelector('.btn').onclick = () => { kill(); stopChatTitle(); go('chat', m.channel || ''); };   // στη ΣΥΓΚΕΚΡΙΜΕΝΗ συνομιλία (πριν: στο τελευταίο κανάλι, συνήθως «# Ομάδα»)
  setTimeout(kill, 14000);
  chatBeep();
  if (!chatTitleTimer) {
    let on = false;
    chatTitleTimer = setInterval(() => { on = !on; document.title = on ? '💬 Νέο μήνυμα' : CHAT_TITLE0; }, 1100);
    window.addEventListener('focus', stopChatTitle, {once: true});
  }
}
/* ═══ ΠΡΟΣΚΛΗΣΗ ΣΕ ΣΥΣΚΕΨΗ — δυνατά, με απάντηση επί τόπου ═══════════════════
   Μια πρόσκληση δεν πρέπει να περιμένει να κοιτάξεις καμπανάκι. Κάρτα που
   μένει μέχρι να απαντήσεις (δεν σβήνει μόνη της), με ήχο και αναβοσβήνον
   τίτλο — και με τα «Θα είμαι εκεί / Δεν μπορώ» πάνω της, ώστε να μη χρειάζεται
   να ανοίξεις τίποτα. Η υπενθύμιση πριν την έναρξη φέρνει το κουμπί συμμετοχής. */
function meetPop(a) {
  if (!a || !a.id) { return; }
  window._cnpMeetPop_ = window._cnpMeetPop_ || {};
  const key = a.id + ':' + a.alert;
  if (window._cnpMeetPop_[key]) { return; }
  window._cnpMeetPop_[key] = 1;
  const seen = () => api('event_alert_seen', {id: a.id, alert: a.alert}).catch(() => {});
  let w = $('#chatPops');
  if (!w) { w = document.createElement('div'); w.id = 'chatPops'; document.body.appendChild(w); }
  const soon = a.alert === 'soon';
  /* ΞΕΠΕΡΑΣΕ ΤΗΝ ΩΡΑ ΤΗΣ. Δεν είναι υπενθύμιση — είναι ερώτηση, και δεν φεύγει
     μόνη της: όσο δεν απαντηθεί, ο χειριστής φαίνεται διαθέσιμος ενώ δεν είναι. */
  const over = a.alert === 'over';
  const el = document.createElement('div');
  el.className = 'chat-pop meet-pop' + (soon ? ' soon' : '') + (over ? ' over' : '');
  el.innerHTML = `<div class="cp-h"><span class="mp-ic">${over ? '⏳' : soon ? '⏰' : '📅'}</span>
      <b>${over ? 'Πέρασε η ώρα της' : soon ? (a.inMin > 0 ? 'Σε ' + a.inMin + '΄ αρχίζει' : 'Αρχίζει τώρα') : 'Πρόσκληση σε σύσκεψη'}</b>
      <span style="flex:1"></span><button class="cp-x" title="Κλείσιμο">✕</button></div>
    <div class="cp-b"><b class="mp-t">${esc(a.title)}</b>
      <div class="mp-meta">${esc(a.whenTxt)}${a.how ? ' · ' + esc(a.how) : ''}</div>
      ${a.client ? `<div class="mp-meta">👤 ${esc(a.client)}</div>` : ''}
      ${over ? `<div class="mp-over">+${a.overMin}΄ πάνω από την ώρα της${
        a.extended ? ` · έχεις ήδη πάρει ${a.extended}΄ παράταση` : ''}</div>
        <div class="mp-meta">Η απάντηση αφορά <b>εσένα</b> — οι υπόλοιποι μπορεί να συνεχίζουν.
        Όσο δεν απαντάς, φαίνεσαι <b>διαθέσιμος</b>.</div>` : ''}
      ${!soon && !over && a.by ? `<div class="mp-meta">από ${esc(a.by)}</div>` : ''}</div>
    <div class="cp-f">
      ${over
        ? `<button class="btn btn-sm btn-p" data-go="done" title="Για εσένα — οι υπόλοιποι μπορεί να συνεχίζουν">✔ Βγήκα</button>
           <button class="btn btn-sm btn-o" data-go="ext15">+15΄</button>
           <button class="btn btn-sm btn-o" data-go="ext30">+30΄</button>
           <button class="btn btn-sm btn-o" data-go="openend" title="Δεν ξέρω πότε — ξαναρωτάμε σε μισή ώρα">Συνεχίζεται</button>`
        : soon
        ? (a.join ? `<button class="btn btn-sm btn-p" data-go="join">${a.mode === 'phone' ? I.phone : I.video} Συμμετοχή</button>` : '')
          + `<button class="btn btn-sm btn-o" data-go="open">Άνοιγμα</button>`
        : `<button class="btn btn-sm btn-p" data-go="acc">✔ Θα είμαι εκεί</button>
           <button class="btn btn-sm btn-o" data-go="dec">✖ Δεν μπορώ</button>
           <button class="btn btn-sm btn-o" data-go="open">Λεπτομέρειες</button>`}
    </div>`;
  w.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const kill = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 220); };
  el.querySelector('.cp-x').onclick = () => { seen(); kill(); };
  el.querySelectorAll('[data-go]').forEach(b => b.onclick = async () => {
    const go2 = b.dataset.go;
    if (go2 === 'acc' || go2 === 'dec') {
      await api('event_rsvp', {id: a.id, status: go2 === 'acc' ? 'accepted' : 'declined'}).catch(() => {});
      toast(go2 === 'acc' ? '✔ Δήλωσες συμμετοχή — η κατάστασή σου θα γίνει «Σε σύσκεψη» την ώρα της'
        : 'Καταγράφηκε ότι δεν μπορείς');
    } else if (go2 === 'done' || go2.indexOf('ext') === 0 || go2 === 'openend') {
      const body = go2 === 'done' ? {what: 'done'}
        : go2 === 'openend' ? {what: 'open'}
        : {what: 'extend', minutes: +go2.slice(3)};
      const x = await api('event_outcome', {id: a.id, ...body}).catch(e => ({err: e.message}));
      if (x && (x.err || x.error)) { toast(x.err || x.error, true); return; }
      toast(x.msg || 'Καταγράφηκε');
      /* Η κάρτα «over» ΔΕΝ σημειώνεται ως «την είδα»: αν πήρε παράταση πρέπει
         να ξαναρωτήσει όταν περάσει και η νέα ώρα. Ο server τη σβήνει. */
      kill(); stopChatTitle();
      return;
    } else if (go2 === 'join' && a.join) {
      if (a.mode === 'phone') { location.href = 'tel:' + String(a.join).replace(/\s/g, ''); }
      else { const ju = cnpHttpUrl(a.join); if (ju) { window.open(ju, '_blank', 'noopener'); } }
    } else { go('calendar'); }
    seen(); kill(); stopChatTitle();
  });
  if (soon) { setTimeout(() => { seen(); kill(); }, 60000); }   // η υπενθύμιση φεύγει μόνη
  /* Η ερώτηση της υπέρβασης ΔΕΝ φεύγει μόνη: θέλει απάντηση. */
  chatBeep();
  if (!chatTitleTimer) {
    let on = false;
    const txt = over ? '⏳ Είσαι ακόμη στη σύσκεψη;' : soon ? '⏰ Σύσκεψη τώρα' : '📅 Πρόσκληση σε σύσκεψη';
    chatTitleTimer = setInterval(() => { on = !on; document.title = on ? txt : CHAT_TITLE0; }, 1100);
    window.addEventListener('focus', stopChatTitle, {once: true});
  }
}

function stopChatTitle() {
  if (chatTitleTimer) { clearInterval(chatTitleTimer); chatTitleTimer = null; document.title = CHAT_TITLE0; }
}

function updateBell(n) { const b = $('#bellN'); if (!b) return; b.style.display = n ? '' : 'none'; b.textContent = n > 99 ? '99+' : n; }

/* ── Web Push: ειδοποιήσεις συσκευής (κινητό/desktop) ακόμη κι με κλειστή εφαρμογή ── */
function urlB64ToU8(str) {
  const pad = '='.repeat((4 - str.length % 4) % 4);
  const bin = atob((str + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...bin].map(c => c.charCodeAt(0)));
}
async function cnpPushSubscribe(reg) {
  const pk = await api('push_pubkey').catch(() => null);
  if (!pk || !pk.enabled || !pk.key) { return false; }
  let sub = await reg.pushManager.getSubscription();
  /* Άλλαξε το κλειδί VAPID του server (rotation): η παλιά εγγραφή της συσκευής είναι δεμένη
     με το παλιό κλειδί και δεν θα ξαναχτυπούσε ποτέ — τη σβήνουμε και γράφουμε νέα (22/10/2026). */
  if (sub) {
    const cur = sub.options && sub.options.applicationServerKey;
    const want = urlB64ToU8(pk.key);
    if (cur && (cur.byteLength !== want.length || !new Uint8Array(cur).every((b, i) => b === want[i]))) {
      await api('push_unsubscribe', {endpoint: sub.endpoint}).catch(() => null);
      await sub.unsubscribe().catch(() => null);
      sub = null;
    }
  }
  if (!sub) { sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: urlB64ToU8(pk.key)}); }
  const j = sub.toJSON();
  await api('push_subscribe', {endpoint: sub.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth});
  return true;
}
async function cnpPushInit() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) { return; }
    if (Notification.permission !== 'granted') { return; }   // αυτόματα ΔΕΝ ρωτάμε
    const reg = await navigator.serviceWorker.ready;
    await cnpPushSubscribe(reg);
  } catch (e) {}
}
async function cnpPushEnable() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    toast('Η συσκευή/browser δεν υποστηρίζει ειδοποιήσεις', true); return;
  }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast('Δεν δόθηκε άδεια ειδοποιήσεων', true); return; }
  try {
    const reg = await navigator.serviceWorker.ready;
    const ok = await cnpPushSubscribe(reg);
    toast(ok ? '🔔 Ειδοποιήσεις ενεργές σε αυτή τη συσκευή' : 'Δεν ενεργοποιήθηκαν', !ok);
    const b = $('#pushEnable'); if (b) { b.remove(); }
  } catch (e) { toast('Σφάλμα ενεργοποίησης', true); }
}
/* ── Ειδοποιήσεις Windows/κινητού για τα Εισερχόμενα (23/10/2026) ──────────────────────
   Ο server δεν μπορεί να «ανοίξει» ειδοποιήσεις σε μια συσκευή — την άδεια τη δίνει ο browser,
   μόνο με κλικ του ανθρώπου. Γι' αυτό: η ρύθμιση είναι εξ ορισμού ΑΝΟΙΧΤΗ (pref push_os) και όποιος
   δεν έχει δώσει ακόμη άδεια βλέπει ΜΙΑ ευγενική κάρτα· «Όχι τώρα» = ξανά σε 7 ημέρες. */
function cnpPushState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { return 'unsupported'; }
  return Notification.permission;   // granted | denied | default
}
function cnpPushPrompt() {
  if (window._cnpQuiet) { setTimeout(cnpPushPrompt, 30000); return; }
  if (!S.boot.me.pushOs || cnpPushState() !== 'default' || document.getElementById('pushAsk')) { return; }
  try { if (+localStorage.getItem('cnpPushSnooze') > Date.now()) { return; } } catch (e) { }
  const c = document.createElement('div');
  c.id = 'pushAsk'; c.className = 'push-ask'; c.setAttribute('role', 'dialog');
  c.innerHTML = `<div class="push-ask-ic">${I.bell}</div>
    <div class="push-ask-t"><b>Να σε ειδοποιούμε στα Windows;</b>
      <span>Όταν σου έρθει μια εργασία — νέα, ανάθεση ή η μπάλα πίσω σε σένα — θα το βλέπεις αμέσως, ακόμη κι αν δεν έχεις ανοιχτό το CloudOn Projects.</span>
      <div class="push-ask-demo"><i>${I.mail}</i><div><b>#782 · Πρόβλημα υπολογισμού τιμής</b><small>Emma σου πέρασε τη μπάλα · «Δες το συνημμένο…»</small></div></div>
      <div class="push-ask-a"><button class="btn btn-p btn-sm" data-pa="yes">Ενεργοποίηση</button><button class="btn btn-o btn-sm" data-pa="no">Όχι τώρα</button></div>
      <small class="mut">Αλλάζει όποτε θες: Το προφίλ μου → Οι ειδοποιήσεις μου</small></div>
    <button class="push-ask-x" data-pa="no" aria-label="Κλείσιμο">✕</button>`;
  document.body.appendChild(c);
  requestAnimationFrame(() => c.classList.add('show'));
  const close = () => { c.classList.remove('show'); setTimeout(() => c.remove(), 250); };
  c.querySelectorAll('[data-pa]').forEach(b => b.onclick = async () => {
    if (b.dataset.pa === 'yes') { close(); await cnpPushEnable(); return; }
    try { localStorage.setItem('cnpPushSnooze', String(Date.now() + 7 * 86400000)); } catch (e) { }
    close();
  });
}
async function toggleBell() {
  const old = $('.pop'); if (old) { old.remove(); return; }
  const d = await api('notifs'); updateBell(d.unread + (d.pendingCount || 0));
  const pop = document.createElement('div'); pop.className = 'pop';
  /* Εκκρεμότητες: ό,τι ζητήθηκε από εμένα (βοήθεια, ερώτηση, φωνή, σύσκεψη) και δεν
     απαντήθηκε — μένει εδώ μέχρι να το τακτοποιήσω, ακόμη κι αν έκλεισα το popup. */
  const pd = d.pending || {help: [], meetings: [], mine: []};
  const hk = k => k === 'voice' ? '🔊' : (k === 'checkin' ? '❓' : (k === 'offer' ? '📄' : (k === 'mention' ? '💬' : '🆘')));
  const pendHtml = (pd.help.length || pd.meetings.length || pd.mine.length) ? `
    <div class="pop-sec">Εκκρεμούν — θέλουν απάντηση</div>
    ${pd.help.map(h => `<div class="prow" data-help="${h.id}">
      <span class="prow-ic">${hk(h.kind)}</span>
      <span class="prow-t"><b>${esc(h.from)}</b> ${h.kind === 'voice' ? 'σε καλεί στη φωνή' : (h.kind === 'checkin' ? 'ρωτά τι γίνεται' : (h.kind === 'offer' ? 'ζητά να φτιάξεις προσφορά' : (h.kind === 'mention' ? 'σε ρωτά σε εργασία — περιμένει απάντηση' : 'χρειάζεται τη βοήθειά σου')))}
        <span class="mut">${esc(h.message.slice(0, 90))}${h.taskTitle ? ' · ' + esc(h.taskTitle.slice(0, 50)) : ''}</span></span>
      <span class="prow-a"><button class="btn btn-sm btn-p" data-hopen="${h.id}" title="Ξανανοίγει το αίτημα για να απαντήσεις">Άνοιξε</button>
        ${h.kind !== 'checkin' ? `<button class="btn btn-sm btn-o" data-hdone="${h.id}" title="Τακτοποιήθηκε — φεύγει από εδώ">✓</button>` : ''}</span>
      <span class="tm">${tShort(h.at)}</span></div>`).join('')}
    ${pd.meetings.map(m => `<div class="prow" data-meet="${m.id}">
      <span class="prow-ic">📅</span>
      <span class="prow-t"><b>Πρόσκληση:</b> ${esc(m.title)} <span class="mut">${esc(m.whenTxt)}${m.by ? ' · από ' + esc(m.by) : ''}</span></span>
      <span class="prow-a"><button class="btn btn-sm btn-p" data-mrsvp="accepted" title="Θα είμαι εκεί">✔</button>
        <button class="btn btn-sm btn-o" data-mrsvp="declined" title="Δεν μπορώ">✖</button>
        <button class="btn btn-sm btn-o" data-mopen="${m.id}" title="Λεπτομέρειες">…</button></span></div>`).join('')}
    ${pd.mine.map(h => `<div class="prow mine" data-help="${h.id}">
      <span class="prow-ic">${hk(h.kind)}</span>
      <span class="prow-t"><span class="mut">${h.kind === 'mention' ? 'Τον ανέφερες, περιμένεις απάντηση από' : 'Περιμένεις απάντηση από'}</span> <b>${esc(h.to)}</b> <span class="mut">${esc(h.message.slice(0, 70))}${h.seen ? ' · το είδε' : ' · δεν το έχει δει'}</span></span>
      <span class="prow-a"><button class="btn btn-sm btn-o" data-hdone="${h.id}" title="Ακύρωση / τακτοποιήθηκε">✓</button></span>
      <span class="tm">${tShort(h.at)}</span></div>`).join('')}` : '';
  const pushRow = ('Notification' in window && 'PushManager' in window && Notification.permission !== 'granted')
    ? `<a href="#" id="pushEnable" class="push-enable">${I.bell} Ενεργοποίηση ειδοποιήσεων σε αυτή τη συσκευή</a>` : '';
  pop.innerHTML = `<div class="pop-h">Ειδοποιήσεις <a href="#" id="readAll" style="font-size:11px;font-weight:600">όλα ως διαβασμένα</a></div>` + pushRow + pendHtml +
    (d.items.length ? d.items.map(n => `<a class="nrow ${n.read ? '' : 'unread'}" data-id="${n.id}" data-url="${esc(n.url || '')}">
      <span>${n.type === 'inbox' ? '<i class="nrow-ic">' + I.mail + '</i>' : ''}${esc(n.title)}${n.body ? `<small class="nrow-b">${esc(String(n.body).split('\n')[0])}</small>` : ''}</span><span class="tm">${tShort(n.at)}</span></a>`).join('')
    : '<div class="empty" style="padding:22px">Καμία ειδοποίηση</div>');
  ($('#bellBtn').parentElement || $('.bell-wrap')).appendChild(pop);   // στο ΔΙΚΟ του κουτί (πριν: στο πρώτο .bell-wrap = του «Τι να προσέξεις»)
  const pe = pop.querySelector('#pushEnable'); if (pe) { pe.onclick = e => { e.preventDefault(); e.stopPropagation(); cnpPushEnable(); }; }
  /* Εκκρεμότητες: ξανάνοιγμα του ίδιου popup (με απάντηση), τακτοποίηση, RSVP επί τόπου. */
  pop.querySelectorAll('[data-hopen]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    const h = pd.help.find(x => x.id === +b.dataset.hopen); if (!h) { return; }
    pop.remove();
    if (window.CNP.showHelpAlert) { window.CNP.showHelpAlert(h, true); }
  });
  pop.querySelectorAll('[data-hdone]').forEach(b => b.onclick = async e => {
    e.stopPropagation();
    await api('help_done', {id: +b.dataset.hdone}).catch(() => {});
    toast('Τακτοποιήθηκε'); pop.remove(); toggleBell();
  });
  pop.querySelectorAll('[data-mrsvp]').forEach(b => b.onclick = async e => {
    e.stopPropagation();
    const id = +b.closest('[data-meet]').dataset.meet;
    await api('event_rsvp', {id, status: b.dataset.mrsvp}).catch(() => {});
    toast(b.dataset.mrsvp === 'accepted' ? '✔ Δήλωσες συμμετοχή' : 'Καταγράφηκε ότι δεν μπορείς');
    pop.remove(); toggleBell();
  });
  pop.querySelectorAll('[data-mopen]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    const m = pd.meetings.find(x => x.id === +b.dataset.mopen); if (!m) { return; }
    pop.remove();
    window._cnpMeetPop_ = window._cnpMeetPop_ || {}; delete window._cnpMeetPop_[m.id + ':' + m.alert];
    meetPop(m);
  });
  pop.onclick = async e => {
    if (e.target.closest('.prow')) { return; }
    const a = e.target.closest('.nrow'); const ra = e.target.closest('#readAll');
    if (ra) { e.preventDefault(); const r0 = await api('notif_read', {id: 0}); updateBell(r0.pending || 0); toggleBell(); return; }
    if (!a) return; e.preventDefault();
    const r = await api('notif_read', {id: +a.dataset.id}); updateBell(r.unread + (r.pending || 0));
    const url = a.dataset.url;
    /* ΚΑΘΕ ΕΠΟΧΗ ΣΥΝΔΕΣΜΟΥ ΑΝΟΙΓΕΙ. Οι νέες ειδοποιήσεις γράφονται πλέον ως
       `/project/#/task/N` (Db::appLink), αλλά στη βάση ζουν ακόμη 520 παλιές με
       `tab=task&id=N`. Και οι δύο μορφές πρέπει να ανοίγουν την κάρτα — αλλιώς
       πατάς την ειδοποίηση και δεν βρίσκεις τίποτα. */
    const m = url && (url.match(/tab=task&id=(\d+)/) || url.match(/(?:\/project(?:management)?\/|^)#\/task\/(\d+)/));
    const mt = url && url.match(/supporttickets\.php\?action=view&id=(\d+)/);
    /* (05/11/2026) και σκέτο «#/requests/12» (help_resend, ημερολόγιο): ό,τι αρχίζει από #/ ανοίγει εδώ. */
    const hv = url && url.match(/(?:\/project(?:management)?\/|^)#\/(\w+)(?:\/([\w-]+))?/);
    if (m) { pop.remove(); openTask(+m[1]); }
    else if (mt) { pop.remove(); go('inbox', +mt[1]); }
    else if (/^https?:\/\//.test(url || '') && !hv) { pop.remove(); window.open(url, '_blank'); }   // π.χ. link meeting
    else if (hv) { pop.remove(); go(hv[1], hv[2] || ''); }                                                        // εσωτερικά views
    else if (url && S.boot.me.full) window.open('/cloudonadminpanel/' + url, '_blank');
  };
}
/* ═══ 🖥 Remote συνεδρίες: καθολικό χρονόμετρο + χρέωση ═══ */
let _remote = null, _remoteTick = null;
function remoteChipUpdate() {
  const c = document.getElementById('remoteChip');
  if (!c) return;
  if (!_remote) { c.style.display = 'none'; clearInterval(_remoteTick); return; }
  const s = Math.max(0, Math.floor((Date.now() - _remote.t0) / 1000));
  c.style.display = '';
  c.textContent = '🖥 ' + _remote.clientName.slice(0, 18) + ' · ' +
    String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
async function remoteRefresh() {
  try {
    const r = await api('remote_active');
    _remote = r.session ? Object.assign(r.session, {t0: Date.now() - r.session.secs * 1000}) : null;
  } catch (e) { _remote = null; }
  clearInterval(_remoteTick);
  if (_remote) _remoteTick = setInterval(remoteChipUpdate, 1000);
  remoteChipUpdate();
}
function startRemote(clientId, clientName, ticketId, opts) {
  opts = opts || {};
  const dl = (S.boot.rustdeskDl || 'https://remote.cloudon.gr/download/CloudOn-Remote.exe');
  const ovl = document.createElement('div'); ovl.className = 'ovl show'; ovl.style.zIndex = 300;
  
  ovl.innerHTML = `<div class="pal-box" style="margin:9vh auto 0;max-width:480px" onclick="event.stopPropagation()">
    <div style="padding:20px 22px">
      <b style="font-size:15.5px;color:var(--ink)">${I.monitor} Απομακρυσμένη υποστήριξη</b>
      <div class="mut" style="font-size:12.5px;margin-top:2px">${esc(clientName)}${opts.ticketLabel ? ' · ' + I.ticket + ' ' + esc(opts.ticketLabel) : ''}</div>

      <div style="margin-top:14px;padding:12px 14px;border:1px solid var(--line);border-radius:11px">
        <b style="font-size:12.5px;color:var(--ink)">① Ο πελάτης δεν έχει το πρόγραμμα;</b>
        <div style="display:flex;gap:7px;margin-top:8px">
          <input class="inp" id="rmEmail" value="${esc(opts.email || '')}" placeholder="email πελάτη" style="flex:1">
          <button class="btn btn-o btn-sm" id="rmSend" style="white-space:nowrap">${I.mail} Στείλε πρόγραμμα</button></div>
        <div class="mut" style="font-size:11px;margin-top:6px">Ή δώσ' του τον σύνδεσμο:
          <a href="${dl}" id="rmDl" style="font-weight:700">CloudOn Remote ⬇</a>
          <button class="btn btn-o" id="rmCopy" style="padding:1px 7px;font-size:10px;margin-left:4px">Αντιγραφή</button></div>
      </div>

      <div style="margin-top:12px;padding:12px 14px;border:1px solid var(--line);border-radius:11px">
        <b style="font-size:12.5px;color:var(--ink)">② Σύνδεση</b>
        <div class="mut" style="font-size:11px;margin-top:3px" id="rmPeerHint">Ο πελάτης ανοίγει το πρόγραμμα και σου διαβάζει το <b>ID (9 ψηφία)</b>.</div>
        <input class="inp" id="rmPeer" placeholder="RustDesk ID πελάτη — π.χ. 123 456 789" style="margin-top:8px;font-size:16px;letter-spacing:1px">
        <input class="inp" id="rmNote" placeholder="Τι θα κάνεις (για τη χρέωση)…" style="margin-top:8px">
        <div class="mut" style="font-size:10.5px;margin-top:6px">Το ID αποθηκεύεται αυτόματα για αυτόν τον πελάτη — την επόμενη φορά θα είναι έτοιμο.</div>
      </div>

      <div style="display:flex;gap:9px;margin-top:15px;justify-content:flex-end">
        <button class="btn btn-o" id="rmNo">Άκυρο</button>
        <button class="btn" id="rmGo" style="background:var(--ok);color:#fff">${I.monitor} Σύνδεση</button></div>
    </div></div>`;
  document.body.appendChild(ovl);
  $('#rmDl', ovl).href = dl;
  // 📇 φέρε το αποθηκευμένο RustDesk ID αυτού του πελάτη (αν υπάρχει) → prefill
  if (opts.savedPeer) {
    ovl.querySelector('#rmPeer').value = opts.savedPeer.replace(/(\d{3})(?=\d)/g, '$1 ');
  } else if (clientId) {
    api('remote_peer&client=' + clientId).then(r => {
      const inp = ovl.querySelector('#rmPeer');
      if (r && r.rustdesk_id && inp && !inp.value) {
        inp.value = r.rustdesk_id.replace(/(\d{3})(?=\d)/g, '$1 ');
        const h = ovl.querySelector('#rmPeerHint');
        if (h) { h.innerHTML = '💾 <b>Αποθηκευμένο ID</b> — έτοιμο για σύνδεση (μπορείς να το αλλάξεις).'; }
      }
    }).catch(() => {});
  }
  setTimeout(() => ovl.querySelector('#rmPeer').focus(), 30);
  ovl.querySelector('#rmNo').onclick = () => ovl.remove();
  ovl.querySelector('#rmCopy').onclick = () => navigator.clipboard.writeText(dl).then(() => toast('Ο σύνδεσμος αντιγράφηκε 📋'));
  ovl.querySelector('#rmSend').onclick = async () => {
    const r = await api('remote_send_client', {client: clientId, email: ovl.querySelector('#rmEmail').value.trim()}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    toast('📧 Στάλθηκε στο ' + r.sent);
  };
  const go = async () => {
    const peer = ovl.querySelector('#rmPeer').value.replace(/\D/g, '');
    if (peer.length < 6) { toast('Δώσε το ID (9 ψηφία) του πελάτη', true); return; }
    const r = await api('remote_start', {client: clientId, ticket: ticketId || 0,
      peer, note: ovl.querySelector('#rmNote').value}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    ovl.remove();
    remoteRefresh();
    if (r.gatewayUrl) window.location.href = r.gatewayUrl;   // ανοίγει το RustDesk του χειριστή
    toast('🖥 Σύνδεση — ο χρόνος μετράει. Αν δεν άνοιξε το RustDesk, εγκατέστησέ το μία φορά.');
  };
  ovl.querySelector('#rmGo').onclick = go;
  ovl.querySelector('#rmPeer').onkeydown = e => { if (e.key === 'Enter') go(); };
}

// 📇 Address book: αποθηκευμένες RustDesk συνδέσεις πελατών — ένα κλικ, χωρίς να ξαναρωτάς
window.R = window.R || {};
const rbId = s => String(s || '').replace(/(\d{3})(?=\d)/g, '$1 ');   // 123456789 → 123 456 789
const rbIni = n => (String(n || '?').trim().split(/\s+/).map(w => w[0] || '').slice(0, 2).join('') || '?').toUpperCase();
/** «πριν 3 ημέρες» / «σήμερα» — σύντομη σχετική ώρα. */
function rbAgo(dt) {
  if (!dt) return '';
  const days = Math.floor((Date.now() - new Date(String(dt).replace(' ', 'T')).getTime()) / 86400000);
  if (days <= 0) return 'σήμερα';
  if (days === 1) return 'χθες';
  if (days < 30) return `πριν ${days} ημ.`;
  const m = Math.round(days / 30);
  return m < 12 ? `πριν ${m} μήνα${m > 1 ? 'ς' : ''}` : `πριν ${Math.round(days / 365)} χρόνια`;
}

window.R.remotebook = async function () {
  /* Φρουρός κυκλώματος «Η ομάδα» (12/9/2026): ό,τι κόβει ο server, δεν ανοίγει καν. */
  if (!cnpCan('team.remote')) { setTop('Απομακρυσμένες'); $('#content').innerHTML = cnpDenied({message: 'Το βιβλίο απομακρυσμένων δίνεται από το κύκλωμα «Η ομάδα → Απομακρυσμένες»'}); return; }
  setTop('Απομακρυσμένες', 'Αποθηκευμένες συνδέσεις πελατών — ένα κλικ για σύνδεση');
  const c = $('#content');
  const st = R.remotebook._s = R.remotebook._s || {q: '', form: false, edit: null};
  cnpSkel(c, `<div class="grid g4" style="margin-bottom:14px">${'<div class="skel" style="height:56px"></div>'.repeat(4)}</div>
    <div class="skel" style="height:300px"></div>`);
  const d = await api('remote_book').catch(() => null);
  if (!d) { c.innerHTML = '<div class="empty"><div class="big">' + I.monitor + '</div>Δεν φορτώθηκε</div>'; return; }
  const rows = d.book || [], recent = d.recent || [], sx = d.stats || {};
  const dl = d.dl || S.boot.rustdeskDl || '';

  const card = r => `<div class="rbk" data-rbcard="${r.clientid}">
    <div class="rbk-top">
      <span class="rbk-ava">${esc(rbIni(r.name))}</span>
      <div class="rbk-id-wrap">
        <div class="rbk-name" title="${esc(r.name)}">${esc(r.name)}</div>
        <div class="rbk-id">${esc(rbId(r.rustdesk_id))}
          <button class="rbk-copy" data-rbcopy="${esc(r.rustdesk_id)}" title="Αντιγραφή ID">${I.copy || I.link}</button></div>
      </div>
    </div>
    ${r.label ? `<div class="rbk-label">${esc(r.label)}</div>` : ''}
    <div class="rbk-meta">${r.sessions
      ? `<span>${I.clock} ${r.sessions} ${r.sessions === 1 ? 'συνεδρία' : 'συνεδρίες'}</span><span class="sep">·</span><span>${esc(rbAgo(r.lastAt))}</span>`
      : '<span class="mut">Καμία συνεδρία ακόμη</span>'}</div>
    <div class="rbk-acts">
      <button class="btn btn-sm rb-go" data-rbgo="${r.clientid}" data-name="${esc(r.name)}" data-peer="${esc(r.rustdesk_id)}">${I.monitor} Σύνδεση</button>
      <button class="btn btn-sm btn-o rbk-ico" data-rbedit="${r.clientid}" title="Επεξεργασία">${I.edit}</button>
      <button class="btn btn-sm btn-o rbk-ico rb-del" data-rbdel="${r.clientid}" title="Αφαίρεση">${I.trash}</button>
    </div></div>`;

  c.innerHTML = `
  <div class="grid g4" style="margin-bottom:14px">
    ${suStat(I.contact, sx.saved || 0, 'Αποθηκευμένες', '#0090dd')}
    ${suStat(I.monitor, sx.n30 || 0, 'Συνεδρίες 30 ημ.', '#7b5cd6')}
    ${suStat(I.clock, fmtMin(sx.mins30 || 0), 'Χρόνος 30 ημ.', '#1f9d57')}
    ${suStat(I.coin, fmtMin(sx.bmins30 || 0), 'Χρεώσιμος χρόνος', '#e0a020')}
  </div>

  <div class="card rbk-bar">
    <input class="inp" id="rbQ" placeholder="Αναζήτηση πελάτη ή ID…" value="${esc(st.q)}">
    <button class="btn btn-p btn-sm" id="rbNew">${I.plus} Νέα σύνδεση</button>
    <button class="btn btn-o btn-sm" id="rbSend">${I.mail} Στείλε το πρόγραμμα</button>
  </div>
  <div id="rbForm"></div>

  <div id="rbGrid" class="rbk-grid"></div>

  ${recent.length ? `<div class="card" style="margin-top:16px"><div class="card-h">${I.clock} Πρόσφατες συνεδρίες</div>
    <div class="card-b" style="padding-top:4px">
      ${recent.map(s => `<div class="rbk-hrow">
        <span class="rbk-hdot" style="background:${s.billable ? '#1f9d57' : '#8291a9'}"></span>
        <div style="flex:1;min-width:0">
          <div class="rbk-hname">${esc(s.name)}</div>
          <div class="rbk-hmeta">${esc(tShort(s.startedAt))}${s.by ? ' · ' + esc(s.by) : ''}${s.note ? ' · ' + esc(s.note) : ''}</div>
        </div>
        <span class="su-chip" style="background:${s.billable ? '#1f9d5718' : '#8291a918'};color:${s.billable ? '#1f9d57' : '#8291a9'}">${fmtMin(s.minutes)}</span>
      </div>`).join('')}
    </div></div>` : ''}`;

  /* ── λίστα (φιλτραρίσιμη) ── */
  const paint = () => {
    const q = st.q.toLowerCase();
    const list = q ? rows.filter(r => (r.name || '').toLowerCase().includes(q)
      || (r.rustdesk_id || '').includes(q.replace(/\D/g, '')) && q.replace(/\D/g, '')
      || (r.label || '').toLowerCase().includes(q)) : rows;
    $('#rbGrid').innerHTML = list.length ? list.map(card).join('')
      : (rows.length ? `<div class="empty" style="padding:34px;grid-column:1/-1">Κανένα αποτέλεσμα για «${esc(st.q)}»</div>`
        : `<div class="empty rbk-empty" style="grid-column:1/-1"><div class="big">${I.monitor}</div>
           <b style="color:var(--ink);font-size:15px">Καμία αποθηκευμένη σύνδεση ακόμη</b>
           <div class="mut" style="font-size:12.5px;margin-top:6px;max-width:420px;line-height:1.6">
             Κάθε φορά που συνδέεσαι σε πελάτη (από ticket ή Πελάτη 360°) το RustDesk ID του αποθηκεύεται εδώ αυτόματα.
             Μπορείς και να το καταχωρήσεις μόνος σου.</div>
           <button class="btn btn-p" id="rbNew2" style="margin-top:14px">${I.plus} Πρόσθεσε σύνδεση</button></div>`);
    $$('[data-rbgo]').forEach(b => b.onclick = e => { e.stopPropagation(); startRemote(+b.dataset.rbgo, b.dataset.name, 0, {savedPeer: b.dataset.peer}); });
    $$('[data-rbcopy]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      navigator.clipboard.writeText(b.dataset.rbcopy).then(() => toast('Το ID αντιγράφηκε'));
    });
    $$('[data-rbedit]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      openForm(rows.find(r => r.clientid === +b.dataset.rbedit));
    });
    $$('[data-rbdel]').forEach(b => b.onclick = async e => {
      e.stopPropagation();
      const r = rows.find(x => x.clientid === +b.dataset.rbdel);
      if (!(await cnpConfirm(`Αφαίρεση της σύνδεσης «${r ? r.name : ''}» από τη λίστα;`, {danger: true, ok: 'Αφαίρεση'}))) return;
      await api('remote_save_peer', {client: +b.dataset.rbdel, peer: ''});
      toast('Αφαιρέθηκε'); R.remotebook();
    });
    const n2 = $('#rbNew2'); if (n2) n2.onclick = () => openForm(null);
  };

  /* ── inline φόρμα (νέα / επεξεργασία) ── */
  const openForm = (rec) => {
    st.edit = rec;
    $('#rbForm').innerHTML = `<div class="card rbk-form">
      <div class="card-h">${rec ? I.edit + ' Επεξεργασία σύνδεσης' : I.plus + ' Νέα σύνδεση'}</div>
      <div class="card-b">
        <div class="frow">
          <div><label>Πελάτης</label>
            ${rec ? `<input class="inp" value="${esc(rec.name)}" disabled>`
              : `<input class="inp" id="rbCli" list="rbCliL" placeholder="Όνομα ή email πελάτη…" autocomplete="off">
                 <datalist id="rbCliL"></datalist><input type="hidden" id="rbCliId">`}</div>
          <div><label>RustDesk ID</label>
            <input class="inp" id="rbPeer" placeholder="π.χ. 123 456 789" style="letter-spacing:1px" value="${esc(rbId(rec ? rec.rustdesk_id : ''))}"></div>
        </div>
        <div style="margin-top:10px"><label>Περιγραφή <span class="mut">(προαιρετικά — π.χ. «PC λογιστηρίου»)</span></label>
          <input class="inp" id="rbLabel" placeholder="Ποιο μηχάνημα είναι;" value="${esc(rec ? (rec.label || '') : '')}"></div>
        <div style="display:flex;gap:9px;margin-top:14px;justify-content:flex-end">
          <button class="btn btn-o" id="rbCancel">Άκυρο</button>
          <button class="btn btn-p" id="rbSave">${I.save} Αποθήκευση</button></div>
      </div></div>`;
    if (!rec && window.CNP.clientAuto) window.CNP.clientAuto('rbCli', 'rbCliL', 'rbCliId');
    setTimeout(() => { const f = $(rec ? '#rbPeer' : '#rbCli'); if (f) f.focus(); }, 30);
    $('#rbCancel').onclick = () => { $('#rbForm').innerHTML = ''; st.edit = null; };
    $('#rbSave').onclick = async () => {
      const cid = rec ? rec.clientid : +($('#rbCliId').value || 0);
      if (!cid) { toast('Διάλεξε πελάτη από τη λίστα', true); return; }
      const peer = $('#rbPeer').value.replace(/\D/g, '');
      if (peer.length < 6) { toast('Δώσε το RustDesk ID (9 ψηφία)', true); return; }
      const r = await api('remote_save_peer', {client: cid, peer, label: $('#rbLabel').value.trim()}).catch(e => ({err: e.message}));
      if (r.err) { toast(r.err, true); return; }
      toast(rec ? 'Αποθηκεύτηκε' : 'Η σύνδεση προστέθηκε');
      R.remotebook();
    };
  };

  paint();
  let qt;
  cnpSearch('rbQ', v => { st.q = v; paint(); }, 200);
  $('#rbNew').onclick = () => openForm(null);
  $('#rbSend').onclick = async () => {
    const em = await cnpPrompt('Σε ποιο email να σταλεί το πρόγραμμα «CloudOn Remote»;', {placeholder: 'email πελάτη', ok: 'Αποστολή'});
    if (!em) return;
    const r = await api('remote_send_client', {client: 0, email: em.trim()}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    toast('Στάλθηκε στο ' + r.sent);
  };
};

async function stopRemote() {
  if (!_remote) return;
  const mins = Math.max(1, Math.round((Date.now() - _remote.t0) / 60000));
  const ovl = document.createElement('div'); ovl.className = 'ovl show'; ovl.style.zIndex = 300;
  ovl.innerHTML = `<div class="pal-box" style="margin:20vh auto 0;max-width:440px" onclick="event.stopPropagation()">
    <div style="padding:20px 22px">
      <b style="font-size:15.5px;color:var(--ink)">⏹ Τέλος remote — ${esc(_remote.clientName)}</b>
      <div style="font-size:13px;margin-top:8px">Διάρκεια: <b>${mins}΄</b></div>
      <label style="display:flex;gap:6px;align-items:center;margin-top:10px;font-size:13px">
        <input type="checkbox" id="rsBill" checked>${I.coin} Χρεώσιμη (αφαιρείται από το πακέτο ωρών του πελάτη)</label>
      <input class="inp" id="rsNote" placeholder="Σημείωση για την αναφορά…" value="${esc(_remote.note || '')}" style="margin-top:10px">
      <div style="display:flex;gap:9px;margin-top:15px;justify-content:flex-end">
        <button class="btn btn-o" id="rsNo">Συνέχισε</button>
        <button class="btn btn-p" id="rsGo">Καταχώρηση</button></div>
    </div></div>`;
  document.body.appendChild(ovl);
  ovl.querySelector('#rsNo').onclick = () => ovl.remove();
  ovl.querySelector('#rsGo').onclick = async () => {
    const r = await api('remote_stop', {id: _remote.id, billable: ovl.querySelector('#rsBill').checked,
      note: ovl.querySelector('#rsNote').value}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    ovl.remove();
    toast(`⏹ Καταχωρήθηκε: ${r.minutes}΄` + (r.charged ? ` (χρέωση ${r.charged}΄)` : ' (χωρίς χρέωση)'));
    remoteRefresh();
  };
}

/* ═══ Rich-text editor — ΕΝΑ component για όλα τα πεδία κειμένου ═══
   Χρήση:  rteHtml('fDescr', htmlΉΚείμενο, 'placeholder…')  → markup
           rteVal('fDescr')                                  → το HTML για αποθήκευση
   Το wiring γίνεται με ΚΑΘΟΛΙΚΟ delegation (παρακάτω) — δεν χρειάζεται bind ανά χρήση,
   δουλεύει και σε drawers/modals που χτίζονται δυναμικά.
   ΠΡΟΣΟΧΗ: κάθε πεδίο που γίνεται RTE πρέπει (α) να περνά από cnp_clean_html στο api.php
   και (β) να εμφανίζεται ως HTML (όχι esc()) όπου προβάλλεται read-only. */
const _rteB = (cmd, label, title, arg) =>
  `<button type="button" class="rte-b" data-cmd="${cmd}"${arg ? ` data-arg="${arg}"` : ''} title="${title}">${label}</button>`;

/** Αν η τιμή είναι σκέτο κείμενο (χωρίς tags), τα newlines γίνονται <br> ώστε να μη χαθεί η μορφή. */
function _rteSeed(v) {
  const s = String(v == null ? '' : v);
  return /<(p|div|br|ul|ol|li|b|strong|i|em|u|h3|h4|blockquote|pre|code|span|a)\b/i.test(s)
    ? cnpBalanced(s) : esc(s).replace(/\n/g, '<br>');   // φιλτραρισμένο — το πεδίο είναι contenteditable
}

/* Η ΕΡΓΑΛΕΙΟΘΗΚΗ ΤΗΣ ΣΥΖΗΤΗΣΗΣ, ΜΙΑ ΦΟΡΑ. Ήταν γραμμένη μόνο μέσα στον συνθέτη
   νέου μηνύματος — οπότε όταν πήγαινες να ΔΙΟΡΘΩΣΕΙΣ ένα καταχωρημένο, έχανες
   έντονα, χρώματα και κουκκίδες. Ίδιο πεδίο, άλλες δυνατότητες. */
function actTbHtml() {
  /* (16/10/2026) ΙΔΙΑ εργαλειοθήκη με το ζητούμενο — ↶↷, στυλ, χρώματα, μεγέθη, στοίχιση, λίστες,
     λίστα ελέγχου, παράθεση/κώδικας, ＋ (εικόνα/αρχείο/emoji/πίνακας/στοιχεία εργασίας). */
  return `<div class="act-tb rte-tb"><div class="rte-tools">${rteToolsHtml()}</div></div>`;
}

/* ── Εργαλειοθήκη editor (16/10/2026): στυλ, χρώμα κειμένου/φόντου, 3 μεγέθη, στοίχιση,
   λίστες + λίστα ελέγχου, παράθεση/κώδικας, ＋ (εικόνα, αρχείο, emoji, πίνακας, και
   ΣΤΟΙΧΕΙΑ εργασίας: λίστα ελέγχου, υποεργασία, εξάρτηση, σύνδεσμος), αναίρεση/επανάληψη,
   σύρσιμο αρχείων. Τα μενού είναι αναδυόμενα (.rte-pop) — τα κουμπιά τους είναι κι αυτά
   .rte-b, οπότε περνούν από τον ίδιο χειριστή και ΔΕΝ χαλούν την επιλογή κειμένου. */
/* ΧΡΩΜΑΤΑ ΩΣ ΤΟΝΟΙ, ΟΧΙ ΩΣ HEX (23/10/2026). Ένα σταθερό #131f30 στο φωτεινό θέμα είναι
   αόρατο στο σκοτεινό. Αποθηκεύουμε ΚΛΑΣΗ (cc-τόνος = γράμματα, cb-τόνος = ετικέτα με φόντο)
   και το CSS δίνει τιμή ανά θέμα — ίδια ανάγνωση και στα δύο. Τα παλιά inline χρώματα
   μεταφράζονται στον πλησιέστερο τόνο (cnpToneOf, μέσα στο cnpScrubNode). */
const RTE_TONES = [['sky', 'Γαλάζιο'], ['blue', 'Μπλε'], ['green', 'Πράσινο'], ['yellow', 'Κίτρινο'],
  ['orange', 'Πορτοκαλί'], ['red', 'Κόκκινο'], ['purple', 'Μωβ'], ['gray', 'Γκρι']];
const RTE_EMOJI = '😀 😃 😄 😁 😅 😂 🙂 😉 😊 😍 🤔 😐 😕 😮 😢 😡 👍 👎 👏 🙏 💪 👀 👋 🤝 ✅ ❌ ⚠️ ❗ ❓ 💡 🔥 ⭐ 🎉 🚀 📌 📎 📅 ⏰ 📞 📧 💬 🔒 🔑 🛠️ 🐞 📈 📉 💶 🏁 ➡️ ⬅️ ⬆️ ⬇️'.split(' ');
const _rteM = (name, label, title) => `<button type="button" class="rte-b rte-mb" data-cmd="__menu" data-arg="${name}" title="${title}" aria-haspopup="menu">${label}<span class="rte-car">▾</span></button>`;
const RTE_MENUS = {
  style: () => [['formatBlock', 'Κείμενο', 'p'], ['formatBlock', '<b style="font-size:15px">Επικεφαλίδα</b>', 'h3'], ['formatBlock', '<b>Υπότιτλος</b>', 'h4'],
    ['formatBlock', '“ Παράθεση', 'blockquote'], ['__code', '&lt;/&gt; Κώδικας']].map(x => _rteB(x[0], x[1], '', x[2])).join(''),
  tone: () => _rteB('__tone', '↺ Χωρίς χρώμα', '', 'none')
    + '<div class="rte-tone"><div class="rte-pop-h">Χρώμα γραμμάτων</div><div class="rte-pop-h">Χρώμα ετικέτας</div>'
    + RTE_TONES.map(([k, n]) => _rteB('__tone', `<span class="rte-tn cc-${k}">A</span> ${n}`, '', 'c-' + k)
      + _rteB('__tone', `<span class="rte-tn cb-${k}">A</span> ${n}`, '', 'b-' + k)).join('') + '</div>',
  size: () => [['s', '<span style="font-size:12px">Μικρό</span>'], ['m', 'Κανονικό'], ['l', '<span style="font-size:17px">Μεγάλο</span>']].map(x => _rteB('__size', x[1], '', x[0])).join(''),
  align: () => [['justifyLeft', '⯇ Αριστερά'], ['justifyCenter', '≡ Κέντρο'], ['justifyRight', 'Δεξιά ⯈'], ['justifyFull', '☰ Πλήρης']].map(x => _rteB(x[0], x[1], '')).join(''),
  emoji: () => '<div class="rte-emo">' + RTE_EMOJI.map(e => `<button type="button" class="rte-b" data-cmd="insertText" data-arg="${e}">${e}</button>`).join('') + '</div>',
  insert: ed => _rteB('__img', '🖼 Εικόνα', '') + _rteB('__file', '📎 Αρχείο', '') + _rteB('__menu', '😀 Emoji', '', 'emoji') + _rteB('__table', '▦ Πίνακας', '')
    + '<div class="rte-pop-h">Στοιχεία εργασίας</div>' + _rteB('__check', '☑ Λίστα ελέγχου (to-do)', '')
    + (ed && ed.dataset.task ? _rteB('__sub', '↳ Υποεργασία', '') + _rteB('__dep', '⛓ Εξάρτηση', '') : '')
    + _rteB('__linkcard', '🔗 Σύνδεσμος', ''),
};
/* Τα εργαλεία — ΜΙΑ πηγή για όλους τους editors εργασίας (ζητούμενο, νέα ενέργεια, διόρθωση ενέργειας). */
function rteToolsHtml() {
  return `${_rteB('undo', '↶', 'Αναίρεση (Ctrl+Z)')}${_rteB('redo', '↷', 'Επανάληψη (Ctrl+Y)')}
        <span class="rte-sep"></span>
        ${_rteM('style', 'Στυλ', 'Στυλ κειμένου')}
        ${_rteB('bold', '<b>B</b>', 'Έντονα (Ctrl+B)')}
        ${_rteB('italic', '<i>I</i>', 'Πλάγια (Ctrl+I)')}
        ${_rteB('underline', '<u>U</u>', 'Υπογράμμιση (Ctrl+U)')}
        ${_rteB('strikeThrough', '<s>S</s>', 'Διαγράμμιση')}
        ${_rteM('tone', '<span class="rte-a">A</span>', 'Χρώμα γραμμάτων ή ετικέτας')}
        ${_rteM('size', 'Aa', 'Μέγεθος γραμμάτων')}
        <span class="rte-sep"></span>
        ${_rteM('align', '≡', 'Στοίχιση')}
        ${_rteB('insertUnorderedList', '&bull;&nbsp;<span class="rte-l">Λίστα</span>', 'Κουκκίδες')}
        ${_rteB('insertOrderedList', '1.&nbsp;<span class="rte-l">Λίστα</span>', 'Αρίθμηση')}
        ${_rteB('__check', '☑', 'Λίστα ελέγχου')}
        <span class="rte-sep"></span>
        ${_rteB('formatBlock', '&ldquo;&rdquo;', 'Παράθεση', 'blockquote')}
        ${_rteB('__code', '&lt;/&gt;', 'Κώδικας')}
        ${_rteB('__link', I.link, 'Σύνδεσμος')}
        ${_rteM('insert', '＋', 'Εισαγωγή: εικόνα, αρχείο, emoji, πίνακας, στοιχεία εργασίας')}
        ${_rteB('removeFormat', '✕', 'Καθαρισμός μορφοποίησης')}`;
}
function rteHtml(id, value, placeholder, opts) {
  const o = opts || {};
  return `<div class="rte-wrap"${o.style ? ` style="${o.style}"` : ''}>
    <div class="rte-tb">
      <div class="rte-tools">${rteToolsHtml()}</div>
      ${_rteB('__ai', I.sparkle + ' <span class="rte-ai-l">Έλεγχος</span>', 'Ορθογραφικός & συντακτικός έλεγχος με AI')}
    </div>
    <div class="rte" id="${id}" contenteditable="true"${o.min ? ` style="min-height:${o.min}px"` : ''}${o.task ? ` data-task="${+o.task}"` : ''}
      data-ph="${esc(placeholder || '')}">${_rteSeed(value)}</div>
  </div>`;
}
/* ── Τόνοι χρώματος (23/10/2026) ───────────────────────────────────────────────
   Εφαρμογή: το foreColor με «σημάδι» αφήνει τον browser να κόψει σωστά την επιλογή
   (μισές λέξεις, πολλές γραμμές, φωλιασμένα έντονα)· μετά το σημάδι γίνεται span με κλάση.
   Ό,τι χρώμα υπήρχε ΜΕΣΑ στην επιλογή φεύγει — αλλιώς το εσωτερικό θα νικούσε το νέο. */
const RTE_MARK = '#010203';
function rteToneStrip(el) {
  if (el.classList) { [...el.classList].filter(c => /^c[cb]-/.test(c)).forEach(c => el.classList.remove(c)); if (!el.classList.length) { el.removeAttribute('class'); } }
  if (el.style) { el.style.removeProperty('color'); el.style.removeProperty('background-color'); el.style.removeProperty('background'); if (!el.getAttribute('style')) { el.removeAttribute('style'); } }
  if (el.tagName === 'FONT' && el.getAttribute('color') !== RTE_MARK) { el.removeAttribute('color'); }
  if ((el.tagName === 'SPAN' || el.tagName === 'FONT') && !el.attributes.length) { el.replaceWith(...el.childNodes); }
}
function rteTone(ed, arg) {
  try { document.execCommand('styleWithCSS', false, false); } catch (e) { }
  document.execCommand('foreColor', false, RTE_MARK);
  const [kind, tone] = arg === 'none' ? ['none', ''] : arg.split('-');
  const marks = [...ed.querySelectorAll('font[color="' + RTE_MARK + '"]')];
  if (!marks.length) { return; }
  /* Δείκτες αρχής/τέλους: η επιλογή ΜΕΝΕΙ μετά το χρώμα, ώστε να αλλάξεις τόνο ή να τον
     βγάλεις αμέσως χωρίς να ξαναεπιλέξεις (αλλιώς η αντικατάσταση κόμβων την έσβηνε). */
  const m0 = document.createComment('s'), m1 = document.createComment('e');
  marks[0].before(m0); marks[marks.length - 1].after(m1);
  marks.forEach(f => {
    f.querySelectorAll('span, font').forEach(rteToneStrip);
    /* Γονικό χρώμα που καλύπτει ΑΚΡΙΒΩΣ την επιλογή (π.χ. ξαναχρωματίζεις μια ετικέτα): φεύγει κι αυτό. */
    for (let a = f.parentElement; a && a !== ed && a.textContent === f.textContent; ) {
      const up = a.parentElement;
      if (a.tagName === 'SPAN' || a.tagName === 'FONT') { rteToneStrip(a); }
      a = up;
    }
    if (kind === 'none') { f.replaceWith(...f.childNodes); return; }
    const sp = document.createElement('span');
    sp.className = (kind === 'b' ? 'cb-' : 'cc-') + tone;
    sp.append(...f.childNodes);
    f.replaceWith(sp);
  });
  if (m0.isConnected && m1.isConnected) {
    const rg = document.createRange(); rg.setStartAfter(m0); rg.setEndBefore(m1);
    const sl = getSelection(); sl.removeAllRanges(); sl.addRange(rg);
  }
  m0.remove(); m1.remove();
}
/* Παλιό inline χρώμα → πλησιέστερος τόνος. null = ουδέτερο (σχεδόν μαύρο/λευκό/γκρι): φεύγει
   εντελώς και το κείμενο παίρνει το χρώμα του θέματος. */
function cnpToneOf(css, isBg) {
  const c = String(css || '').trim().toLowerCase();
  if (!c || c === 'transparent' || c === 'inherit' || c === 'initial' || c === 'currentcolor') { return null; }
  const probe = document.createElement('i'); probe.style.color = c;
  const m = (probe.style.color || '').match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/);
  if (!m) { return null; }
  if (m[4] !== undefined && +m[4] < 0.15) { return null; }
  const [r, g, b] = [+m[1] / 255, +m[2] / 255, +m[3] / 255];
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  /* Πολύ σκούρο (π.χ. το παλιό «μελάνι» #131f30 = rgb(19,31,48)) ή πολύ ανοιχτό = «το κανονικό
     κείμενο» του θέματος όπου γράφτηκε, όχι επιλογή χρώματος → φεύγει. */
  if (sat < 0.2 || l > (isBg ? 0.93 : 0.85) || l < 0.22) { return (!isBg && l > 0.3 && l < 0.7 && sat < 0.2) ? 'gray' : null; }
  let h = d === 0 ? 0 : mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  if (h < 0) { h += 360; }
  return h < 15 || h >= 330 ? 'red' : h < 40 ? 'orange' : h < 68 ? 'yellow' : h < 170 ? 'green'
    : h < 205 ? 'sky' : h < 250 ? 'blue' : 'purple';
}
function cnpToneEl(n) {
  const st = n.style; if (!st) { return; }
  const fg = st.color, bg = st.backgroundColor || (n.tagName === 'MARK' ? 'yellow' : '');
  const fgAttr = n.tagName === 'FONT' ? n.getAttribute('color') : '';
  if (!fg && !bg && !fgAttr) { return; }
  const tb = bg ? cnpToneOf(bg, true) : null, tc = cnpToneOf(fg || fgAttr, false);
  st.removeProperty('color'); st.removeProperty('background-color'); st.removeProperty('background');
  if (!n.getAttribute('style')) { n.removeAttribute('style'); }
  if (fgAttr) { n.removeAttribute('color'); }
  [...n.classList].filter(x => /^c[cb]-/.test(x)).forEach(x => n.classList.remove(x));
  if (tb) { n.classList.add('cb-' + tb); } else if (tc) { n.classList.add('cc-' + tc); }
  if (!n.classList.length) { n.removeAttribute('class'); }
}

/* ── Η εργαλειοθήκη ΔΕΙΧΝΕΙ τι ισχύει εκεί που στέκεσαι (23/10/2026) ─────────────
   Χωρίς αυτό δεν ήξερες αν το B είναι ήδη πατημένο — το ξαναπατούσες και το έσβηνες. */
function rteSync(ed) {
  if (!ed) { return; }
  const wrap = ed.closest('.rte-wrap, .act-composer'); if (!wrap) { return; }
  const s = getSelection(), n = s && s.anchorNode;
  /* Επιλογή που ΞΕΚΙΝΑ πριν από ένα στοιχείο (π.χ. μόλις χρωματίστηκε): μετράει το στοιχείο, όχι ο γονιός. */
  const el = n && (n.nodeType === 1 ? (n.childNodes[s.anchorOffset] && n.childNodes[s.anchorOffset].nodeType === 1 ? n.childNodes[s.anchorOffset] : n) : n.parentElement);
  const inside = el && ed.contains(el);
  const q = c => { try { return inside && document.queryCommandState(c); } catch (e) { return false; } };
  const at = sel => !!(inside && el.closest(sel) && ed.contains(el.closest(sel)));
  const blk = inside ? ((document.queryCommandValue('formatBlock') || '').toLowerCase().replace(/[<>]/g, '')) : '';
  wrap.querySelectorAll('.rte-tb .rte-b[data-cmd]').forEach(b => {
    const c = b.dataset.cmd, a = b.dataset.arg;
    let on = false;
    if (['bold', 'italic', 'underline', 'strikeThrough', 'insertOrderedList'].includes(c)) { on = q(c); }
    else if (c === 'insertUnorderedList') { on = q(c) && !at('ul.rte-check'); }
    else if (c === '__check') { on = at('ul.rte-check'); }
    else if (c === 'formatBlock') { on = blk === a; }
    else if (c === '__code') { on = at('pre'); }
    else if (c === '__link') { on = at('a'); }
    else if (c === '__menu' && a === 'style') { on = ['h3', 'h4', 'blockquote', 'pre'].includes(blk); }
    else if (c === '__menu' && a === 'tone') {
      const t = inside && el.closest('[class*="cc-"], [class*="cb-"]');
      const k = t && ed.contains(t) ? [...t.classList].find(x => /^c[cb]-/.test(x)) : '';
      b.dataset.tone = k || '';
      const ai = b.querySelector('.rte-a'); if (ai) { ai.style.borderBottomColor = k ? 'var(--tc-' + k.slice(3) + ')' : ''; }
      on = !!k;
    }
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}
document.addEventListener('selectionchange', () => {
  const s = getSelection(), n = s && s.anchorNode, el = n && (n.nodeType === 1 ? n : n.parentElement);
  const ed = el && el.closest && el.closest('.rte[contenteditable="true"], .act-edit[contenteditable="true"]');
  if (ed) { rteSync(ed); }
});

/* Αναδυόμενο μενού της εργαλειοθήκης (ένα κάθε φορά). */
let rtePop = null;
function rteClosePop() { if (rtePop) { rtePop.remove(); rtePop = null; } }
function rteOpenPop(btn, wrap, name) {
  const ed = wrap.querySelector('.rte, .act-edit');
  const r = btn.getBoundingClientRect();          // ΠΡΙΝ κλείσει το γονικό μενού (το κουμπί μπορεί να είναι μέσα του)
  rteClosePop();
  rtePop = document.createElement('div');
  rtePop.className = 'rte-pop rte-pop-' + name;
  rtePop._wrap = wrap;
  rtePop.style.zIndex = cnpTopZ() + 20;
  rtePop.innerHTML = RTE_MENUS[name](ed);
  document.body.appendChild(rtePop);
  const w = rtePop.offsetWidth, h = rtePop.offsetHeight;
  rtePop.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
  rtePop.style.top = (r.bottom + h + 6 > innerHeight && r.top - h - 4 > 0 ? r.top - h - 4 : r.bottom + 4) + 'px';
}
document.addEventListener('mousedown', e => { if (rtePop && !rtePop.contains(e.target) && !(e.target.closest && e.target.closest('.rte-mb'))) { rteClosePop(); } }, true);
/* stopImmediate (05/11/2026): στο ίδιο document υπάρχει το Esc των popups — με σκέτο stopPropagation έκλεινε ΚΑΙ η καρτέλα. */
document.addEventListener('keydown', e => { if (e.key === 'Escape' && rtePop) { e.stopImmediatePropagation(); rteClosePop(); } }, true);
/* Ανέβασμα αρχείου ΜΕΣΑ στο κείμενο: εικόνα → inline· άλλο → σύνδεσμος 📎. Σε εργασία το αρχείο
   πάει και στα «Συνημμένα ζητουμένου» (ref_type task), ώστε να μη χάνεται αν σβηστεί ο σύνδεσμος. */
/* Ανέβασμα αρχείου — ΚΟΙΝΟ. ΠΡΩΤΑ κατευθείαν στο S3 (presign → PUT → confirm): το
   multipart περνά από την PHP, που κόβει στα 8MB (upload_max_filesize) και τα μεγαλύτερα
   «χάνονταν» (21/10/2026). Multipart μόνο με local driver. Επιστρέφει {file} ή {err}. */
async function cnpUploadFile(file, meta0) {
  /* onProgress(0..100): μεγάλα αρχεία θέλουν ορατή πρόοδο — ένα 98MB έκανε 80΄΄ και έμοιαζε
     ότι «δεν επισυνάφθηκε» (22/10/2026). Γι' αυτό το PUT γίνεται με XHR (το fetch δεν δίνει πρόοδο). */
  const {onProgress, ...meta} = meta0 || {};
  const mime = file.type || 'application/octet-stream';
  try {
    const pre = await api('file_presign_put', {...meta, filename: file.name, mime, size: file.size});
    if (pre && pre.mode === 'direct') {
      const status = await new Promise((ok, no) => {
        const x = new XMLHttpRequest();
        x.open('PUT', pre.uploadUrl);
        Object.entries(pre.headers || {'Content-Type': mime}).forEach(([k, v]) => x.setRequestHeader(k, v));
        if (onProgress) { x.upload.onprogress = e => { if (e.lengthComputable) { onProgress(Math.floor(e.loaded * 100 / e.total)); } }; }
        x.onload = () => ok(x.status);
        x.onerror = () => no(new Error('δίκτυο'));
        x.send(file);
      });
      if (status < 200 || status >= 300) { throw new Error('cloud HTTP ' + status); }
      const c = await api('file_confirm', {...meta, key: pre.key, orig_name: file.name, mime, size: file.size});
      return c && c.file ? {file: c.file} : {err: 'δεν καταχωρήθηκε'};
    }
    const fd = new FormData();
    fd.append('module', meta.module); fd.append('ref_type', meta.ref_type || ''); fd.append('ref_id', String(meta.ref_id || 0));
    fd.append('file', file);
    const r = await fetch('api.php?a=file_upload', {method: 'POST', body: fd, credentials: 'same-origin'})
      .then(x => x.json()).catch(() => null);
    return r && r.file ? {file: r.file} : {err: (r && r.error) || 'σφάλμα ανεβάσματος'};
  } catch (er) { return {err: (er && er.message) || 'σφάλμα ανεβάσματος'}; }
}
window.cnpUploadFile = cnpUploadFile;

/* Μπάρα προόδου ανεβάσματος — σταθερή κάτω στην οθόνη, ώστε να επιζεί από ανανεώσεις της
   καρτέλας· όσο τρέχει, το κλείσιμο της σελίδας ζητά επιβεβαίωση (22/10/2026). */
function cnpUploadBar(total) {
  const el = document.createElement('div');
  el.className = 'up-bar';
  el.innerHTML = '<div class="up-bar-t"></div><div class="up-bar-p"><i></i></div>';
  document.body.appendChild(el);
  const guard = e => { e.preventDefault(); e.returnValue = ''; };
  window.addEventListener('beforeunload', guard);
  const set = (k, name, pct) => {
    el.querySelector('.up-bar-t').textContent = `📎 Ανέβασμα ${total > 1 ? (k + 1) + '/' + total + ' · ' : ''}${name} — ${pct}% · μην κλείσεις τη σελίδα`;
    el.querySelector('i').style.width = pct + '%';
  };
  return {set, done: () => { window.removeEventListener('beforeunload', guard); el.remove(); }};
}
window.cnpUploadBar = cnpUploadBar;
async function cnpRteUpload(ed, file) {
  if (/^image\//.test(file.type || '')) { return cnpPasteImage(ed, file); }
  const sel = getSelection(), range = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
  toast('Ανέβασμα «' + file.name + '»…');
  const tid = +(ed.dataset.task || 0);
  const r = await cnpUploadFile(file, {module: 'task', ref_type: tid ? 'task' : 'rte', ref_id: tid});
  if (!r.file) { toast('Το αρχείο δεν ανέβηκε: ' + r.err, true); return false; }
  ed.focus();
  if (range && ed.contains(range.startContainer)) { sel.removeAllRanges(); sel.addRange(range); }
  document.execCommand('insertHTML', false, `<a href="api.php?a=file_get&id=${r.file.id}" class="rte-file">📎 ${esc(file.name)}</a>&nbsp;`);
  if (window.CNP_markDirty) { window.CNP_markDirty(ed); }
  return true;
}
/* Διαλέγεις εργασία (τίτλος ή #ID) — για το στοιχείο «Εξάρτηση». */
function cnpPickTask(title, excludeId) {
  return new Promise(resolve => {
    const ovl = document.createElement('div');
    ovl.className = 'ovl show'; ovl.style.zIndex = cnpTopZ() + 10;
    ovl.innerHTML = `<div class="pal-box" style="margin:18vh auto 0;max-width:480px" role="dialog" data-cnp-dlg="1">
      <div style="padding:18px 20px"><b style="font-size:15px;color:var(--ink)">${esc(title)}</b>
        <input class="inp" id="ptQ" placeholder="Τίτλος ή #ID…" autocomplete="off" style="margin-top:10px;width:100%">
        <div id="ptRes" class="pt-res"></div>
        <div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-o" id="cnpDlgNo">Άκυρο</button></div></div></div>`;
    document.body.appendChild(ovl);
    const q = ovl.querySelector('#ptQ'), res = ovl.querySelector('#ptRes');
    let hits = [], at = 0, seq = 0, tm = 0;
    const done = v => { ovl.remove(); document.removeEventListener('keydown', key, true); resolve(v); };
    const paint = () => { res.innerHTML = hits.map((h, i) => `<button type="button" class="sub-link-row${i === at ? ' on' : ''}" data-i="${i}"><span class="sub-link-dot" style="background:${esc(h.pcolor || '#8595ac')}"></span><span class="sub-link-t">${esc(h.title)}</span><span class="mut">${esc(h.pname || '')}</span></button>`).join('')
      || (q.value.trim().length >= 2 ? '<div class="mut" style="padding:8px">Καμία εργασία</div>' : ''); };
    q.oninput = () => { clearTimeout(tm); tm = setTimeout(async () => {
      const v = q.value.trim(), my = ++seq; if (v.length < 2 && !/^#?\d+$/.test(v)) { hits = []; paint(); return; }
      const r = await api('search&q=' + encodeURIComponent(v)).catch(() => ({tasks: []})); if (my !== seq) { return; }
      hits = (r.tasks || []).filter(h => h.id !== excludeId).slice(0, 8); at = 0; paint(); }, 200); };
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) { at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; paint(); } }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (hits[at]) { done(hits[at]); } }
    };
    document.addEventListener('keydown', key, true);
    res.onmousedown = e => { const b = e.target.closest('[data-i]'); if (b) { e.preventDefault(); done(hits[+b.dataset.i]); } };
    ovl.querySelector('#cnpDlgNo').onclick = () => done(null);
    setTimeout(() => q.focus(), 30);
  });
}

/**
 * Εικόνες άρθρων που δεν φορτώνουν (σπασμένος σύνδεσμος στην ΠΗΓΗ) αντικαθίστανται
 * με διακριτική σήμανση — αλλιώς το width/height τους άφηνε τεράστιο κενό στη σελίδα.
 * Καθολικό: πιάνει και ό,τι ζωγραφίζεται αργότερα.
 */
document.addEventListener('error', e => {
  const img = e.target;
  if (!img || img.tagName !== 'IMG' || !img.closest('.kb-sol,.rt-view,.sol-html')) { return; }
  const span = document.createElement('span');
  span.className = 'kb-img-bad';
  span.textContent = '🖼 Η εικόνα δεν είναι διαθέσιμη στην πηγή';
  span.title = img.getAttribute('src') || '';
  img.replaceWith(span);
}, true);

/** Το περιεχόμενο ενός RTE (κενό → '' ώστε να μη σώζεται σκέτο <br>). */
function rteVal(id, root) {
  const el = (root || document).querySelector('#' + id);
  if (!el) { return ''; }
  const h = el.innerHTML.trim();
  return (h === '<br>' || h === '<div><br></div>' || el.textContent.trim() === '') ? '' : h;
}

/* Καθολικό wiring της μπάρας εργαλείων — ισχύει για ΚΑΘΕ .rte στη σελίδα.
   ΣΗΜΑΝΤΙΚΟ: capture phase (true). Τα modals (.pal-box) έχουν
   onclick="event.stopPropagation()" ώστε να μην κλείνει το overlay — που σημαίνει
   ότι στο bubble phase το κλικ ΔΕΝ φτάνει ποτέ στο document και η μπάρα ήταν νεκρή
   μέσα σε modal (βιβλιοθήκη, ταξινόμηση ticket, kbCapture). Το capture τρέχει πριν. */
/* ⚠️ ΚΡΙΣΙΜΟ: mousedown → preventDefault. Το <button> παίρνει focus με το mousedown και
   ΚΑΤΑΣΤΡΕΦΕΙ την επιλογή μέσα στο contenteditable — γι' αυτό «δεν εφάρμοζε τίποτα»
   (bold/underline/H σε επιλεγμένο κείμενο). Έτσι η επιλογή μένει άθικτη. */
document.addEventListener('mousedown', e => {
  if (e.target.closest && e.target.closest('.rte-b')) { e.preventDefault(); }
}, true);

document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.rte-b');
  if (!b) { return; }
  e.preventDefault();
  /* Ο ίδιος μηχανισμός για τον πλήρη editor (.rte-wrap > .rte) και για τη σύνθεση ενέργειας (.act-composer > .act-edit). */
  const pop = b.closest('.rte-pop');
  const wrap = b.closest('.rte-wrap, .act-composer') || (pop && pop._wrap);
  const ed = wrap ? wrap.querySelector('.rte, .act-edit') : null;
  if (!ed) { return; }
  const cmd = b.dataset.cmd, arg = b.dataset.arg || null;
  if (cmd === '__menu') {
    if (!pop && rtePop && rtePop._name === arg) { rteClosePop(); return; }
    rteOpenPop(pop ? b : b, wrap, arg); rtePop._name = arg; return;
  }
  if (pop) { rteClosePop(); }
  if (/^(foreColor|hiliteColor|justify)/.test(cmd)) { try { document.execCommand('styleWithCSS', false, true); } catch (e) {} }
  const selNow = getSelection();
  const saved = selNow.rangeCount && ed.contains(selNow.getRangeAt(0).startContainer) ? selNow.getRangeAt(0).cloneRange() : null;
  const restore = () => { ed.focus(); if (saved) { const s2 = getSelection(); s2.removeAllRanges(); s2.addRange(saved); } };
  const dirty = () => { ed.dispatchEvent(new Event('input', {bubbles: true})); if (window.CNP_markDirty) { window.CNP_markDirty(ed); } };
  if (cmd === '__tone') {
    restore();
    const sl = getSelection();
    if (!sl.rangeCount || sl.isCollapsed) { toast('Επίλεξε πρώτα το κείμενο που θα χρωματιστεί'); return; }
    rteTone(ed, arg);
    dirty(); rteSync(ed); return;
  }
  if (cmd === '__size') {
    if (!ed.contains(document.activeElement) && document.activeElement !== ed) { ed.focus(); }
    try { document.execCommand('styleWithCSS', false, false); } catch (e) {}
    document.execCommand('fontSize', false, '7');
    ed.querySelectorAll('font[size="7"]').forEach(f => {
      const sp = document.createElement('span');
      if (arg !== 'm') { sp.className = 'rte-fs-' + arg; }
      sp.innerHTML = f.innerHTML;
      sp.querySelectorAll('.rte-fs-s, .rte-fs-l').forEach(x => x.classList.remove('rte-fs-s', 'rte-fs-l'));
      f.replaceWith(sp);
    });
    dirty(); return;
  }
  if (cmd === '__check') {
    restore();
    const inUl = () => { const n = getSelection().anchorNode; const el = n && (n.nodeType === 1 ? n : n.parentElement); return el ? el.closest('ul') : null; };
    let ul = inUl();
    if (ul && ed.contains(ul) && ul.classList.contains('rte-check')) { ul.classList.remove('rte-check'); dirty(); return; }
    if (!ul || !ed.contains(ul)) { document.execCommand('insertUnorderedList'); ul = inUl(); }
    if (ul && ed.contains(ul)) { ul.classList.add('rte-check'); }
    dirty(); rteSync(ed); return;
  }
  if (cmd === '__table') {
    cnpPrompt('Πίνακας — γραμμές × στήλες:', {input: '3x3', ok: 'Εισαγωγή'}).then(v => {
      const m = String(v || '').match(/(\d+)\s*[x×χ*]\s*(\d+)/i); if (!m) { return; }
      const R = Math.min(30, Math.max(1, +m[1])), C = Math.min(10, Math.max(1, +m[2]));
      const row = tag => '<tr>' + Array.from({length: C}, () => `<${tag}><br></${tag}>`).join('') + '</tr>';
      restore();
      document.execCommand('insertHTML', false, `<table class="rte-tbl" data-new="1"><thead>${row('th')}</thead><tbody>${Array.from({length: Math.max(1, R - 1)}, () => row('td')).join('')}</tbody></table><p><br></p>`);
      /* Ο κέρσορας ΜΕΣΑ στο πρώτο κελί — αλλιώς έμενε κάτω από τον πίνακα και «δεν δούλευε» (23/10/2026). */
      const nt = ed.querySelector('table[data-new]');
      if (nt) { nt.removeAttribute('data-new'); rteCaretIn(nt.querySelector('th, td')); }
      dirty();
    });
    return;
  }
  if (cmd === '__img' || cmd === '__file') {
    const fi = document.createElement('input'); fi.type = 'file'; fi.multiple = true;
    if (cmd === '__img') { fi.accept = 'image/*'; }
    fi.onchange = async () => { restore(); for (const f of [...fi.files]) { await cnpRteUpload(ed, f); } dirty(); };
    fi.click(); return;
  }
  if (cmd === '__linkcard') {
    cnpPrompt('Σύνδεσμος (URL):', {ok: 'Επόμενο', placeholder: 'https://…'}).then(u => {
      if (!u) { return; }
      const url = /^(https?:|mailto:)/i.test(u) ? u : 'https://' + u;
      cnpPrompt('Τίτλος συνδέσμου:', {input: url.replace(/^https?:\/\//, '').slice(0, 60), ok: 'Εισαγωγή'}).then(lbl => {
        if (lbl === null) { return; }
        restore();
        document.execCommand('insertHTML', false, `<a href="${esc(url)}" class="rte-ref rte-ref-link">🔗 ${esc(lbl || url)}</a>&nbsp;`);
        dirty();
      });
    });
    return;
  }
  if (cmd === '__sub' || cmd === '__dep') {
    const tid = +(ed.dataset.task || 0);
    if (!tid) { toast('Διαθέσιμο μέσα σε εργασία', true); return; }
    (async () => {
      let chip = '';
      if (cmd === '__sub') {
        const tt = await cnpPrompt('Νέα υποεργασία — τι πρέπει να γίνει;', {ok: 'Δημιουργία', placeholder: 'Τίτλος υποεργασίας'});
        if (!tt || !tt.trim()) { return; }
        const r = await api('task_sub_add', {task: tid, title: tt.trim()}).catch(e => ({err: e.message}));
        if (r.err) { toast(r.err, true); return; }
        chip = `<a href="#/task/${+r.id}" class="rte-ref rte-ref-sub">↳ #${+r.id} ${esc(tt.trim())}</a>`;
        toast('Δημιουργήθηκε υποεργασία #' + r.id);
      } else {
        const pk = await cnpPickTask('Εξάρτηση — ποια εργασία πρέπει να τελειώσει πρώτα;', tid);
        if (!pk) { return; }
        const r = await api('dep_add', {task: tid, on: pk.id}).catch(e => ({err: e.message}));
        if (r.err) { toast(r.err, true); return; }
        chip = `<a href="#/task/${+pk.id}" class="rte-ref rte-ref-dep">⛓ Περιμένει: ${esc(String(pk.title).replace(/^#\d+\s*/, '#' + pk.id + ' '))}</a>`;
        toast('Προστέθηκε εξάρτηση');
      }
      restore();
      document.execCommand('insertHTML', false, chip + '&nbsp;');
      dirty();
    })();
    return;
  }
  // αν χάθηκε η εστίαση (π.χ. tab/πρόγραμμα ανάγνωσης), επανέφερέ τη στον editor
  if (!ed.contains(document.activeElement) && document.activeElement !== ed) { ed.focus(); }
  if (cmd === '__ai') {
    rteProof(ed, b);
    return;
  }
  if (cmd === '__link') {
    const sel = getSelection();
    const saved = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    cnpPrompt('Διεύθυνση συνδέσμου (URL):', {ok: 'Εισαγωγή', placeholder: 'https://…'}).then(u => {
      if (!u) { return; }
      ed.focus();
      if (saved) { const s2 = getSelection(); s2.removeAllRanges(); s2.addRange(saved); }
      document.execCommand('createLink', false, /^https?:|^mailto:/.test(u) ? u : 'https://' + u);
    });
    return;
  }
  if (cmd === '__code') {
    /* ΕΝΑΛΛΑΓΗ, όπως η επικεφαλίδα και η παράθεση. Πριν έμπαινε μόνο: πατούσες
       το κουμπί και ΟΛΟ το υπόλοιπο μήνυμα γραφόταν μέσα στο <pre>, χωρίς
       τρόπο να βγεις. Ένα κείμενο οδηγιών κατέληγε να φαίνεται ως κώδικας και
       ο χρήστης δεν καταλάβαινε γιατί. */
    const cur = (document.queryCommandValue('formatBlock') || '').toLowerCase().replace(/[<>]/g, '');
    document.execCommand('formatBlock', false, cur === 'pre' ? '<p>' : '<pre>');
    rteSync(ed); return;
  }
  if (cmd === 'formatBlock') {
    // toggle: αν είσαι ήδη σε h3/blockquote, γύρνα σε παράγραφο
    const tag = (b.dataset.arg || 'p').toLowerCase();
    const cur = (document.queryCommandValue('formatBlock') || '').toLowerCase().replace(/[<>]/g, '');
    document.execCommand('formatBlock', false, cur === tag ? '<p>' : '<' + tag + '>');
    rteSync(ed); return;
  }
  document.execCommand(cmd, false, b.dataset.arg || null);
  rteSync(ed);
}, true);
/* Πίνακας στον editor: Tab / Shift+Tab ανάμεσα στα κελιά· Tab στο τελευταίο κελί = νέα γραμμή. */
function rteCaretIn(cell) {
  if (!cell) { return; }
  const rg = document.createRange(); rg.selectNodeContents(cell); rg.collapse(true);
  const sl = getSelection(); sl.removeAllRanges(); sl.addRange(rg);
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey) { return; }
  const n = getSelection().anchorNode, el = n && (n.nodeType === 1 ? n : n.parentElement);
  const cell = el && el.closest && el.closest('td, th');
  const ed = cell && cell.closest('.rte[contenteditable="true"], .act-edit[contenteditable="true"]');
  if (!ed) { return; }
  e.preventDefault();
  const tbl = cell.closest('table'), cells = [...tbl.querySelectorAll('th, td')], i = cells.indexOf(cell);
  if (e.shiftKey) { rteCaretIn(cells[Math.max(0, i - 1)]); return; }
  if (i < cells.length - 1) { rteCaretIn(cells[i + 1]); return; }
  const tr = cell.closest('tr'), nr = document.createElement('tr');
  nr.innerHTML = [...tr.children].map(() => '<td><br></td>').join('');
  (tbl.tBodies[0] || tbl).appendChild(nr);
  rteCaretIn(nr.firstElementChild);
  ed.dispatchEvent(new Event('input', {bubbles: true}));
}, true);
/* Σύνδεσμοι «#/task/N» (στοιχεία υποεργασίας/εξάρτησης στο κείμενο): ο router δεν ανοίγει
   εργασίες από το hash — το κάνουμε εδώ. Μέσα σε editor μόνο με Ctrl/⌘+κλικ (αλλιώς γράφεις). */
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href^="#/task/"]');
  if (!a) { return; }
  const inEd = a.closest('[contenteditable="true"]');
  if (inEd && !(e.ctrlKey || e.metaKey)) { e.preventDefault(); return; }
  const m = a.getAttribute('href').match(/^#\/task\/(\d+)/);
  if (m) { e.preventDefault(); e.stopPropagation(); openTask(+m[1]); }
}, true);
/* ☑ Λίστα ελέγχου: κλικ στο κουτάκι (αριστερά του στοιχείου) = έγινε / δεν έγινε. Μέσα στον editor
   αποθηκεύεται με το autosave· στην ανάγνωση (χωρίς δικαίωμα επεξεργασίας) δεν αλλάζει. */
document.addEventListener('click', e => {
  const li = e.target.closest && e.target.closest('.rte ul.rte-check > li, .act-edit[contenteditable="true"] ul.rte-check > li');
  if (!li) { return; }
  if (e.clientX - li.getBoundingClientRect().left > 24) { return; }
  e.preventDefault();
  li.classList.toggle('done');
  const ed = li.closest('.rte, .act-edit');
  ed.dispatchEvent(new Event('input', {bubbles: true}));
  if (window.CNP_markDirty) { window.CNP_markDirty(ed); }
});
/* Ζώνη με δικό της χειρισμό αρχείων (data-file-drop) — εκτός αν πιο κοντά είναι
   επεξεργασία υπάρχουσας ενέργειας: εκεί το αρχείο μπαίνει inline, όπως πριν. */
const cnpInDropZone = e => { const z = e.target.closest && e.target.closest('[data-file-drop], .act-editing'); return !!(z && z.hasAttribute('data-file-drop')); };
/* Σύρσιμο αρχείων ΜΕΣΑ στον editor: μπαίνουν εκεί που τα άφησες (εικόνα inline, άλλο ως 📎). */
document.addEventListener('dragover', e => {
  if (cnpInDropZone(e)) { return; }   // η ζώνη έχει δικό της χειρισμό
  const ed = e.target.closest && e.target.closest('.rte[contenteditable="true"], .act-edit[contenteditable="true"]');
  if (ed && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); ed.classList.add('rte-drop'); }
}, true);
document.addEventListener('dragleave', e => { const ed = e.target.closest && e.target.closest('.rte, .act-edit'); if (ed) { ed.classList.remove('rte-drop'); } }, true);
document.addEventListener('drop', async e => {
  if (cnpInDropZone(e)) { return; }
  const ed = e.target.closest && e.target.closest('.rte[contenteditable="true"], .act-edit[contenteditable="true"]');
  if (!ed || !e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) { return; }
  e.preventDefault(); e.stopPropagation(); ed.classList.remove('rte-drop');
  ed.focus();
  const rg = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
  if (rg && ed.contains(rg.startContainer)) { const s2 = getSelection(); s2.removeAllRanges(); s2.addRange(rg); }
  for (const f of [...e.dataTransfer.files]) { await cnpRteUpload(ed, f); }
  ed.dispatchEvent(new Event('input', {bubbles: true}));
}, true);
/** ✨ Ορθογραφικός/συντακτικός έλεγχος του editor — δείχνει ΤΙ αλλάζει πριν εφαρμοστεί. */
async function rteProof(ed, btn) {
  if (!ed.textContent.trim()) { toast('Γράψε πρώτα κείμενο', true); return; }
  const before = ed.innerHTML;
  const old = btn.innerHTML;
  btn.innerHTML = '<span class="rte-spin"></span>';
  btn.disabled = true;
  const r = await api('ai_proofread', {html: before, mode: 'fix'}).catch(e => ({err: e.message}));
  btn.innerHTML = old; btn.disabled = false;
  if (r.err) { toast(r.err, true); return; }
  if (r.clean) { toast('Κανένα λάθος — το κείμενο είναι σωστό'); return; }

  const rows = (r.changes || []).map(c => `<div class="pf-row">
      <span class="pf-from">${esc(c.from)}</span><span class="pf-arr">→</span><span class="pf-to">${esc(c.to)}</span>
      ${c.why ? `<span class="pf-why">${esc(c.why)}</span>` : ''}</div>`).join('');
  const ovl = document.createElement('div'); ovl.className = 'ovl show'; ovl.style.zIndex = 320;
  
  ovl.innerHTML = `<div class="pal-box pf-box" onclick="event.stopPropagation()">
    <div style="padding:18px 20px">
      <b style="font-size:15.5px;color:var(--ink);display:flex;align-items:center;gap:8px">${I.sparkle} Προτεινόμενες διορθώσεις</b>
      ${r.summary ? `<div class="mut" style="font-size:12.5px;margin-top:4px">${esc(r.summary)}</div>` : ''}
      <div class="pf-list">${rows || '<div class="mut">—</div>'}</div>
      <div class="pf-prev"><div class="mut" style="font-size:11px;font-weight:700;margin-bottom:5px">ΠΡΟΕΠΙΣΚΟΠΗΣΗ</div>
        <div class="rt-view">${r.html}</div></div>
      <div style="display:flex;gap:9px;margin-top:15px;justify-content:flex-end;flex-wrap:wrap">
        <button class="btn btn-o" id="pfNo">Άκυρο</button>
        <button class="btn btn-o" id="pfPolish">${I.sparkle} Και βελτίωση ύφους</button>
        <button class="btn btn-p" id="pfYes">Εφαρμογή</button></div>
    </div></div>`;
  document.body.appendChild(ovl);
  ovl.querySelector('#pfNo').onclick = () => ovl.remove();
  ovl.querySelector('#pfYes').onclick = () => {
    ed.innerHTML = cnpBalanced(r.html);
    ovl.remove();
    toast('Οι διορθώσεις εφαρμόστηκαν — μην ξεχάσεις Αποθήκευση');
  };
  ovl.querySelector('#pfPolish').onclick = async () => {
    const btn2 = ovl.querySelector('#pfPolish');
    btn2.innerHTML = '<span class="rte-spin"></span>'; btn2.disabled = true;
    const r2 = await api('ai_proofread', {html: before, mode: 'polish'}).catch(e => ({err: e.message}));
    if (r2.err) { toast(r2.err, true); btn2.disabled = false; return; }
    ed.innerHTML = r2.html;
    ovl.remove();
    toast('Το κείμενο βελτιώθηκε — μην ξεχάσεις Αποθήκευση');
  };
}

/**
 * Ανεβάζει εικόνα του προχείρου και τη βάζει ΜΕΣΑ στο κείμενο.
 * Κοινό για όλα τα πεδία πλούσιου κειμένου (ζητούμενο, ενέργειες, σημειώσεις).
 * Κρατάμε τη θέση του δρομέα πριν το ανέβασμα και την επαναφέρουμε μετά — αλλιώς
 * η εικόνα θα προσγειωνόταν στην αρχή ή έξω από το πεδίο.
 */
async function cnpPasteImage(el, file) {
  if (!file) { return false; }
  const sel = window.getSelection();
  const range = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
  toast('Ανέβασμα εικόνας…');
  /* Μέσω cnpUploadFile (05/11/2026): το multipart έκοβε τα μεγάλα screenshots στα 8MB της PHP. */
  const r = await cnpUploadFile(file, {module: 'task', ref_type: 'rte', ref_id: 0});
  if (!r.file) { toast('Η εικόνα δεν ανέβηκε: ' + r.err, true); return false; }
  el.focus();
  if (range) { sel.removeAllRanges(); sel.addRange(range); }
  document.execCommand('insertHTML', false,
    `<img src="api.php?a=file_get&id=${r.file.id}" alt="${esc(r.file.name || '')}">`);
  if (window.CNP_markDirty) { window.CNP_markDirty(el); }
  return true;
}
/** Η εικόνα μέσα σε ένα paste event, αν υπάρχει. */
function cnpClipImage(e) {
  const items = [...(((e.clipboardData || window.clipboardData) || {}).items || [])];
  const it = items.find(x => x.type && x.type.startsWith('image/'));
  return it ? it.getAsFile() : null;
}

/* Επικόλληση σε πεδίο πλούσιου κειμένου:
   — εικόνα → ανεβαίνει και μπαίνει στη ροή (ίδια συμπεριφορά με τις Ενέργειες)
   — κείμενο → ΠΑΝΤΑ χωρίς μορφοποίηση από Word/σελίδες (αλλιώς μπαίνουν styles/fonts) */
document.addEventListener('paste', e => {
  /* Και ο συνθέτης της συζήτησης (.act-edit): εκεί έλειπε, και ό,τι επικολλούσες έφερνε
     μαζί γραμματοσειρές, χρώματα και φόντα της πηγής (23/10/2026). Το κείμενο μπαίνει
     σκέτο — η μορφή δίνεται από τη δική μας εργαλειοθήκη. */
  const ed = e.target.closest && e.target.closest('.rte, .act-edit[contenteditable="true"]');
  if (!ed) { return; }
  const img = cnpClipImage(e);
  if (img && ed.classList.contains('act-edit')) { return; }   // εικόνα: τη χειρίζεται το wireEditor (με ένδειξη)
  if (img) { e.preventDefault(); cnpPasteImage(ed, img); return; }
  e.preventDefault();
  const t = (e.clipboardData || window.clipboardData).getData('text/plain');
  document.execCommand('insertText', false, t);
}, true);

/* ═══ ΚΕΙΜΕΝΟ ΜΗΝΥΜΑΤΟΣ → ΠΑΤΗΣΙΜΟ ΠΕΡΙΕΧΟΜΕΝΟ ════════════════════════════════
   Ένα link προς εργασία μέσα σε μήνυμα δεν έχει νόημα ως κείμενο: ο συνάδελφος
   θέλει να ΤΟ ΑΝΟΙΞΕΙ, όχι να αντιγράψει URL και να αλλάξει παράθυρο. Ό,τι
   δείχνει μέσα στην εφαρμογή ανοίγει ΕΔΩ· ό,τι είναι απ' έξω ανοίγει σε νέα
   καρτέλα. Γράφουμε μόνο <b> και <a> — το υπόλοιπο μένει escaped. */
function cnpMsgHtml(text) {
  const raw = String(text || '');
  let h = esc(raw);
  /* Κώδικας ΠΡΩΤΑ και σε «θήκες»: μέσα του δεν ισχύει καμία άλλη σήμανση ούτε σύνδεσμοι. */
  const box = [];
  const keep = html => '\u0000' + (box.push(html) - 1) + '\u0000';
  h = h.replace(/```\n?([\s\S]*?)\n?```/g, (m, x) => keep('<pre class="msg-pre">' + x + '</pre>'));
  h = h.replace(/`([^`\n]{1,500})`/g, (m, x) => keep('<code class="msg-code">' + x + '</code>'));
  /* **έντονα** — έτσι τα στέλνει το «Στείλε εργασία» και η επικόλληση κειμένου με μορφή */
  h = h.replace(/\*\*([^*\n]{1,300})\*\*/g, (m, x) => '<b>' + x + '</b>');
  /* _πλάγια_ και ~~διαγραμμένα~~ — μόνο ανάμεσα σε κενά/στίξη, ώστε ονόματα αρχείων
     (my_file_name) και διευθύνσεις να μένουν όπως είναι. */
  h = h.replace(/(^|[\s(>])_([^_\n]{1,300}?)_(?=$|[\s).,!?:;<])/gm, (m, a, x) => a + '<i>' + x + '</i>');
  h = h.replace(/~~([^~\n]{1,300})~~/g, (m, x) => '<s>' + x + '</s>');
  /* Σύνδεσμοι. Το esc έχει ήδη κάνει & → &amp;, γι' αυτό το βλέπουμε κι έτσι. */
  h = h.replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]}"'])|(?:^|\s)(#\/\w+(?:\/\d+)?)/g, (m, url, hash) => {
    const pre = url ? '' : m.slice(0, m.length - hash.length);
    const u = url || hash;
    const inApp = /\/project(?:management)?\/?#\//.test(u) || /^#\//.test(u);
    if (inApp) {
      const r = /#\/(\w+)(?:\/(\d+))?/.exec(u);
      if (r) {
        const view = r[1], id = r[2] || '';
        const label = view === 'task' && id ? 'Άνοιγμα εργασίας #' + id
          : view === 'task' ? 'Άνοιγμα εργασίας'
          : 'Άνοιγμα: ' + view;
        return pre + `<a class="msg-go" href="${u}" data-view="${view}" data-id="${id}">`
          + I.link + ' ' + label + '</a>';
      }
    }
    return pre + `<a href="${u}" target="_blank" rel="noopener noreferrer">${u.replace(/^https?:\/\//, '')}</a>`;
  });
  /* Εσοχή στην αρχή γραμμής (υπο-λίστες) — αλλιώς το HTML τη «μαζεύει». */
  h = h.replace(/^( +)/gm, m => '&nbsp;'.repeat(m.length * 2));
  return h.replace(/\n/g, '<br>').replace(/\u0000(\d+)\u0000/g, (m, i) => box[+i]);
}
/** Δένει τα εσωτερικά links ενός κόμβου ώστε να ανοίγουν ΜΕΣΑ στην εφαρμογή. */
function cnpWireMsgLinks(root) {
  (root || document).querySelectorAll('a.msg-go:not([data-wired])').forEach(a => {
    a.dataset.wired = '1';
    a.onclick = e => {
      e.preventDefault();
      const view = a.dataset.view, id = +a.dataset.id || 0;
      if (view === 'task' && id) { openTask(id); return; }
      go(view, id || undefined);
    };
  });
}

/** Το ψηλότερο z-index ανοιχτού overlay — ώστε το επόμενο να μπει από πάνω. */
function cnpTopZ() {
  let z = 300;
  /* (04/11/2026) και τα ανοιχτά μενού (Views λίστας, pop, miniMenu): μια ερώτηση που ανοίγει
     από μενού πρέπει να βγαίνει ΠΑΝΩ του, όχι από κάτω. */
  document.querySelectorAll('.ovl, .drawer, .lv-menu, .pop, #miniMenu').forEach(el => {
    const v = parseInt(getComputedStyle(el).zIndex, 10);
    if (!isNaN(v) && v > z) { z = v; }
  });
  return z;
}

/* ═══ In-app διαλογικά (αντί για browser confirm/prompt) ═══ */
/* ═══════════ ΓΡΑΜΜΗ ΦΙΛΤΡΩΝ — κοινός τρόπος για όλες τις οθόνες ═══════════
   Ένα φίλτρο = ένα κουμπάκι με ετικέτα και τιμή. Όσα χρειάζονται πάντα είναι
   μόνιμα· τα υπόλοιπα μπαίνουν προοδευτικά με το «+ φίλτρο», ΣΤΗΝ ΙΔΙΑ γραμμή,
   και βγαίνουν με το ✕ τους. Έτσι η οθόνη δεν ξεκινά με δέκα άδεια πεδία. */
const fSel = (key, opts, val) => `<select class="fchip-s" data-fk="${key}">${opts.map(([v, l]) =>
  `<option value="${v}" ${String(val) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;

const fChip = (label, inner, on, rm) =>
  `<label class="fchip${on ? ' on' : ''}"><span class="fchip-l">${esc(label)}</span>${inner}${
    rm ? `<span class="fchip-x" data-fx="${rm}" title="Αφαίρεση">✕</span>` : ''}</label>`;

/* Φίλτρο «ναι/όχι» (π.χ. «μόνο ανοιχτά»). Δεν έχει ετικέτα+τιμή σαν τα άλλα:
   ΕΙΝΑΙ η τιμή του. Γι' αυτό είναι κουμπί που ανάβει, όχι κουτάκι με λεζάντα —
   ένα checkbox μέσα σε κουμπάκι διαβαζόταν σαν δεύτερη φόρμα. */
const fBool = (key, label, on, rm) =>
  `<button type="button" class="fchip fchip-b${on ? ' on' : ''}" data-fb="${key}">${
    on ? '✓ ' : ''}${esc(label)}${rm ? `<span class="fchip-x" data-fx="${rm}" title="Αφαίρεση">✕</span>` : ''}</button>`;

/* Χτίζει ΜΟΝΟ του το κουμπάκι ενός πρόσθετου φίλτρου από τον ορισμό του, ώστε
   κάθε οθόνη να μη γράφει ξανά την ίδια τριάδα if. */
const fOne = (k, F, st, d) => F.bool ? fBool(k, F.label, !!st[k], k)
  : F.dateRange ? fChip(F.label,
      `<input type="date" class="fchip-s" data-fk="${k}_from" value="${st[k + '_from'] || ''}" style="width:126px">
       <span class="fchip-dash">–</span>
       <input type="date" class="fchip-s" data-fk="${k}_to" value="${st[k + '_to'] || ''}" style="width:126px">`,
      !!(st[k + '_from'] || st[k + '_to']), k)
  : fChip(F.label,
      F.num ? `<input type="number" class="fchip-s" data-fk="${k}" min="0" max="${F.max || 600}" value="${st[k] || ''}" style="width:52px">${
                F.unit ? `<span class="fchip-u">${esc(F.unit)}</span>` : ''}`
      : F.text ? `<input class="fchip-s" ${F.id ? `id="${F.id}"` : ''} data-fk="${k}" value="${esc(st[k] || '')}" placeholder="${esc(F.ph || '')}" style="width:${F.w || 190}px">`
      : fSel(k, F.opts(d), st[k]), !!st[k], k);

/* Το «+ φίλτρο» δείχνει ΜΟΝΟ όσα δεν είναι ήδη στη γραμμή. Όταν δεν μένει
   κανένα, εξαφανίζεται — κουμπί που δεν κάνει τίποτα είναι θόρυβος. */
const fAdd = (defs, shown) => {
  const left = Object.entries(defs).filter(([k]) => !shown.includes(k));
  return left.length ? `<div class="fadd"><button class="fchip fchip-add" data-fadd-btn>+ φίλτρο</button>
    <div class="fmenu" data-fmenu hidden>${left.map(([k, v]) =>
      `<button data-fadd="${k}">${esc(v.label)}</button>`).join('')}</div></div>` : '';
};

/* Δένει τα κουμπάκια μιας γραμμής με την κατάσταση και ξαναζωγραφίζει. */
const fWire = (st, defs, redraw) => {
  const ad = $('[data-fadd-btn]'), mn = $('[data-fmenu]');
  if (ad && mn) {
    ad.onclick = e => { e.preventDefault(); e.stopPropagation(); mn.hidden = !mn.hidden; };
    $$('[data-fadd]', mn).forEach(b => b.onclick = () => { st.shown.push(b.dataset.fadd); redraw(); });
  }
  $$('[data-fk]').forEach(el => el.onchange = () => {
    const k = el.dataset.fk;
    st[k] = el.type === 'number' ? Math.max(0, +el.value || 0) : el.value;
    if (defs[k] && defs[k].num) { st[k] = Math.max(0, +el.value || 0); }
    redraw();
  });
  $$('[data-fb]').forEach(el => el.onclick = e => {
    if (e.target.dataset.fx) { return; }          // το ✕ έχει δική του δουλειά
    const k = el.dataset.fb;
    st[k] = st[k] ? 0 : 1;
    redraw();
  });
  $$('[data-fx]').forEach(el => el.onclick = e => {
    e.preventDefault(); e.stopPropagation();
    const k = el.dataset.fx;
    st.shown = st.shown.filter(x => x !== k);
    if (defs[k] && defs[k].dateRange) { st[k + '_from'] = ''; st[k + '_to'] = ''; }
    else { st[k] = (defs[k] && (defs[k].num || defs[k].bool)) ? 0 : ''; }
    redraw();
  });
};

/**
 * Πεδίο αναζήτησης που ΔΕΝ χάνει τον κέρσορα.
 *
 * Το πρόβλημα: κάθε γράμμα ξαναέγραφε ολόκληρη την οθόνη. Το παλιό <input>
 * καταστρεφόταν μαζί με τα υπόλοιπα, οπότε η εστίαση έφευγε και το επόμενο
 * γράμμα πήγαινε στο κενό — έπρεπε να ξανακλικάρεις μετά από κάθε πληκτρολόγηση.
 *
 * Εδώ κρατάμε ό,τι χρειάζεται ΠΡΙΝ το ξαναγράψιμο (κείμενο, θέση δρομέα, τυχόν
 * επιλεγμένο κομμάτι) και το επαναφέρουμε μετά, βρίσκοντας το ΝΕΟ πεδίο με το
 * ίδιο id. Αν ο χρήστης συνέχισε να γράφει όσο γινόταν το ξαναγράψιμο, κρατάει
 * ό,τι έγραψε — δεν του «γυρίζει» την οθόνη πίσω.
 *
 * @param id     το id του πεδίου, χωρίς δίεση
 * @param apply  τι κάνουμε με το κείμενο (συνήθως: κράτα το και ξαναζωγράφισε)
 * @param ms     πόσο περιμένουμε να σταματήσει να γράφει
 */
cnpSearch._on = 0;                 // πόσα φιλτραρίσματα τρέχουν αυτή τη στιγμή
function cnpSearch(id, apply, ms = 280) {
  const el = $('#' + id);
  if (!el) { return; }
  let t = null, last = el.value, pos = el.selectionStart;
  el.oninput = () => {
    last = el.value;
    pos = el.selectionStart;
    clearTimeout(t);
    t = setTimeout(async () => {
      const typed = last;
      cnpSearch._on++;
      try { await apply(typed.trim(), typed); }
      catch (e) { /* το φιλτράρισμα δεν ρίχνει την οθόνη */ }
      finally { cnpSearch._on--; }
      const n = $('#' + id);
      if (!n) { return; }
      /* Ο χρήστης μπορεί να έγραψε κι άλλο όσο τρέχαμε — προτεραιότητα ΠΑΝΤΑ σε
         αυτόν: κρατάμε το ΤΕΛΕΥΤΑΙΟ κείμενο (last), όχι αυτό που είχε όταν
         ξεκίνησε το φιλτράρισμα. Αλλιώς του «έτρωγε» γράμματα. */
      if (n.value !== last) { n.value = last; }
      if (document.activeElement !== n) { n.focus({preventScroll: true}); }
      try { n.setSelectionRange(pos, pos); } catch (e) { }
    }, ms);
  };
}

/**
 * Σκελετός φόρτωσης — ΕΚΤΟΣ αν ο χρήστης πληκτρολογεί σε αναζήτηση.
 *
 * Το «σβήνω τα πάντα και βάζω γκρι πλαίσια» είναι σωστό όταν μπαίνεις σε μια
 * οθόνη. Όταν όμως γράφεις στο πεδίο αναζήτησης, παίρνει μαζί του και το ΙΔΙΟ
 * το πεδίο: η οθόνη «αναβοσβήνει» και όσα πλήκτρα πατήθηκαν όσο έλειπε πήγαν
 * στο κενό. Σε αυτή την περίπτωση η παλιά οθόνη μένει στη θέση της μέχρι να
 * είναι έτοιμη η καινούργια.
 */
function cnpSkel(el, html) { if (el && !cnpSearch._on && !window._cnpSilent) { el.innerHTML = html; } }

/* ═══ ΑΘΟΡΥΒΗ ΑΝΑΝΕΩΣΗ ΧΩΡΙΣ FLASH (5/10/2026) ═══
   Η αυτόματη ανανέωση ξαναέγραφε ολόκληρη την οθόνη (σκελετός → περιεχόμενο): flash,
   χαμένο scroll. Τώρα το νέο HTML «ταιριάζεται» πάνω στο υπάρχον: ίδια στοιχεία
   μένουν (με το scroll και την κατάστασή τους), αλλάζει μόνο ό,τι διαφέρει. Κλειδί
   ανά στοιχείο: id / data-task / data-key / data-lgrp — μια εργασία που άλλαξε
   ενημερώνει μόνο τη δική της γραμμή. Πεδία που γράφει ο χρήστης δεν αγγίζονται. */
/* ── Η προβολή μένει όπως την άφησε ο χρήστης (26/11/2026) ──────────────────────
   Ό,τι ανοίγει/κλείνει ο χρήστης (ενότητες, «+N ακόμη», ομάδες, <details>) ΔΕΝ ξανακλείνει
   μόνο του: ούτε στην αθόρυβη ανανέωση (12΄΄ / αλλαγή συναδέλφου), ούτε στο F5.
   Αποθήκευση: localStorage, ένα αντικείμενο ανά χρήστη ('cnpUi:<id>'), με όριο εγγραφών
   (κρατά τις πιο πρόσφατες — κλειδιά ανά εργασία δεν μεγαλώνουν απεριόριστα).
   Τρεις τρόποι χρήσης:
   1) Δηλωτικά: στοιχείο με data-ui="κλειδί" (+ data-ui-cls, προεπιλογή 'ui-open') παίρνει την
      κλάση από την αποθηκευμένη κατάσταση· κλικ σε [data-ui-toggle="κλειδί"] την αλλάζει και
      τη σώζει. Για κείμενο ανοιχτό/κλειστό: .ui-when-open / .ui-when-closed μέσα στο toggle.
   2) Αντικείμενο που σώζεται μόνο του: st.closed = cnpUiObj('grp:offers') — κάθε st.closed[k] = v
      αποθηκεύεται (Proxy). Για τις ομάδες των οθονών που κρατούσαν κατάσταση μόνο στη μνήμη.
   3) <details>: κρατά το open του στο morph και θυμάται το κλικ του χρήστη (data-ui ή αυτόματο
      κλειδί από οθόνη + τίτλο summary χωρίς αριθμούς). */
const CNP_UI_MAX = 600;
let _cnpUiC = null, _cnpUiU = null;
function _cnpUiKey() { return 'cnpUi:' + ((S.boot && S.boot.me && S.boot.me.id) || 0); }
function _cnpUiAll() {
  const k = _cnpUiKey();
  if (_cnpUiC && _cnpUiU === k) { return _cnpUiC; }
  let a = {};
  try { a = JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { a = {}; }
  _cnpUiC = a; _cnpUiU = k;
  return a;
}
let _cnpUiSaveT = 0;
function _cnpUiSave() {
  clearTimeout(_cnpUiSaveT);
  _cnpUiSaveT = setTimeout(() => {
    const a = _cnpUiAll(), ks = Object.keys(a);
    if (ks.length > CNP_UI_MAX) { ks.sort((x, y) => (a[x][1] || 0) - (a[y][1] || 0)).slice(0, ks.length - CNP_UI_MAX).forEach(k => delete a[k]); }
    try { localStorage.setItem(_cnpUiKey(), JSON.stringify(a)); } catch (e) { }
  }, 150);
}
function cnpUiGet(k, def) { const a = _cnpUiAll(); return Object.prototype.hasOwnProperty.call(a, k) ? a[k][0] : (def === undefined ? null : def); }
function cnpUiSet(k, v) {
  const a = _cnpUiAll();
  if (v === null || v === undefined) { delete a[k]; } else { a[k] = [v, Date.now()]; }
  _cnpUiSave();
}
/** Αντικείμενο {κλειδί: τιμή} που σώζεται σε κάθε ανάθεση/διαγραφή. */
function cnpUiObj(key, init) {
  const base = Object.assign({}, init || {}, cnpUiGet(key, {}) || {});
  const save = t => cnpUiSet(key, Object.keys(t).length ? Object.assign({}, t) : null);
  return new Proxy(base, {
    set(t, p, v) { t[p] = v; save(t); return true; },
    deleteProperty(t, p) { delete t[p]; save(t); return true; },
  });
}
function cnpUiApplyEl(el) {
  const k = el.getAttribute('data-ui'); if (!k) { return; }
  const v = cnpUiGet(k); if (v === null) { return; }
  if (el.tagName === 'DETAILS') { if (el.open !== !!v) { el.open = !!v; } return; }
  el.classList.toggle(el.getAttribute('data-ui-cls') || 'ui-open', !!v);
}
/** <details> χωρίς data-ui: κλειδί = οθόνη + τίτλος summary (χωρίς αριθμούς) + σειρά εμφάνισης. */
function _cnpDetKey(d) {
  if (d.hasAttribute('data-ui')) { return d.getAttribute('data-ui'); }
  if (d.hasAttribute('data-ui-skip')) { return null; }
  const sm = d.querySelector(':scope > summary'); if (!sm) { return null; }
  const t = sm.textContent.replace(/[\d.,:%€+#/\-–—()·]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50);
  if (!t) { return null; }
  const route = (location.hash || '#/').replace(/\d+/g, '#').split('?')[0];
  const base = 'det:' + route + '|' + (d.id || t);
  if (d.id) { return base; }
  let n = 0;
  for (const o of document.querySelectorAll('details')) { if (o === d) { break; } if (!o.id && !o.hasAttribute('data-ui') && _cnpDetKeyRaw(o) === t) { n++; } }
  return base + (n ? '#' + n : '');
}
function _cnpDetKeyRaw(d) {
  const sm = d.querySelector(':scope > summary');
  return sm ? sm.textContent.replace(/[\d.,:%€+#/\-–—()·]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50) : '';
}
function cnpUiApplyDet(d) {
  const k = _cnpDetKey(d); if (!k) { return; }
  const v = cnpUiGet(k); if (v === null) { return; }
  if (d.open !== !!v) { d.open = !!v; }
}
function cnpUiApply(root) {
  if (!root || root.nodeType !== 1) { return; }
  if (root.hasAttribute('data-ui')) { cnpUiApplyEl(root); }
  else if (root.tagName === 'DETAILS') { cnpUiApplyDet(root); }
  if (!root.firstElementChild) { return; }
  root.querySelectorAll('[data-ui]').forEach(cnpUiApplyEl);
  root.querySelectorAll('details:not([data-ui])').forEach(cnpUiApplyDet);
}
/* Ό,τι μπαίνει στη σελίδα (πλήρες ζωγράφισμα, καρτέλα εργασίας…) παίρνει την κατάσταση του χρήστη
   ΠΡΙΝ ζωγραφιστεί (ο observer τρέχει ως microtask, πριν το paint — χωρίς αναβόσβημα). */
new MutationObserver(ms => {
  for (const m of ms) { for (const n of m.addedNodes) { if (n.nodeType === 1) { cnpUiApply(n); } } }
}).observe(document.documentElement, {childList: true, subtree: true});
/* Κλικ του ΧΡΗΣΤΗ: toggle δηλωτικών στοιχείων + σημείωση <details>. */
document.addEventListener('click', e => {
  const tg = e.target.closest && e.target.closest('[data-ui-toggle]');
  if (tg) {
    e.preventDefault();
    const k = tg.getAttribute('data-ui-toggle');
    const els = [...document.querySelectorAll(`[data-ui="${CSS.escape(k)}"]`)];
    const first = els[0]; if (!first) { return; }
    const on = !first.classList.contains(first.getAttribute('data-ui-cls') || 'ui-open');
    cnpUiSet(k, on ? 1 : 0);
    els.forEach(cnpUiApplyEl);
    return;
  }
  const sm = e.target.closest && e.target.closest('summary');
  const d = sm && sm.parentElement;
  if (d && d.tagName === 'DETAILS' && d.querySelector(':scope > summary') === sm) {
    setTimeout(() => { const k = _cnpDetKey(d); if (k) { cnpUiSet(k, d.open ? 1 : 0); } }, 0);
  }
}, true);

function cnpMorphKey(n) {
  if (n.nodeType !== 1) { return null; }
  return n.id || n.getAttribute('data-task') && ('t' + n.getAttribute('data-task'))
    || n.getAttribute('data-key') || n.getAttribute('data-lgrp') && ('g' + n.getAttribute('data-lgrp')) || null;
}
/* Μετρητές που ΚΥΛΑΝΕ στη νέα τιμή (αντί να αλλάζουν απότομα) στην αθόρυβη ανανέωση. */
const CNP_TWEEN = '.n, .kb-n, .myd-kpi-n, .bell-n, .myd-ring b, .fbar-note';
function cnpTween(node, from, to, suffix) {
  const t0 = performance.now(), dur = 650;
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    node.nodeValue = Math.round(from + (to - from) * e) + suffix;
    if (k < 1 && node.isConnected) { requestAnimationFrame(step); }
  };
  requestAnimationFrame(step);
}
/* Ό,τι άλλαξε από άλλον: σύντομη, διακριτική επισήμανση. */
function cnpFlash(el) { el.classList.remove('cnp-flash'); void el.offsetWidth; el.classList.add('cnp-flash'); setTimeout(() => el.classList.remove('cnp-flash'), 1700); }
function cnpMorphNode(o, n) {
  if (o.nodeType === 3 || o.nodeType === 8) {
    if (o.nodeValue !== n.nodeValue) {
      const pe = o.parentElement, a = /^(\d+)(.*)$/.exec(String(o.nodeValue).trim()), b = /^(\d+)(.*)$/.exec(String(n.nodeValue).trim());
      if (window._cnpSilent && o.nodeType === 3 && pe && pe.matches && pe.matches(CNP_TWEEN) && a && b && a[2] === b[2] && Math.abs(+b[1] - +a[1]) < 100000) {
        cnpTween(o, +a[1], +b[1], b[2]);
      } else { o.nodeValue = n.nodeValue; }
    }
    return;
  }
  /* Περιοχή που γεμίζει ΑΣΥΓΧΡΟΝΑ μετά το ζωγράφισμα: κρατά ό,τι δείχνει ώσπου να
     έρθουν τα νέα της δεδομένα — αλλιώς θα αναβόσβηνε «φόρτωση…» σε κάθε ανανέωση. */
  if (o.hasAttribute('data-async') && (o.childNodes.length || o.hidden !== n.hidden)) { return; }
  /* «Γράφει εδώ» = πεδίο με focus ή editable — ΟΧΙ οποιοδήποτε στοιχείο με focus: ένα κουμπί που μόλις
     πατήθηκε (π.χ. ⊞ υποεργασιών) κρατά focus και έμενε με το παλιό κείμενο (20/10/2026). */
  const typing = (o === document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(o.tagName)) || o.isContentEditable;
  /* (26/11/2026) <details>: το open είναι επιλογή του χρήστη — το morph δεν το αγγίζει. */
  const keepOpen = o.tagName === 'DETAILS';
  for (const a of [...o.attributes]) { if (!n.hasAttribute(a.name) && a.name !== 'style' && !(typing && a.name === 'contenteditable') && !(keepOpen && a.name === 'open')) { o.removeAttribute(a.name); } }
  for (const a of [...n.attributes]) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(o.tagName) && a.name === 'value') { continue; }   // η τιμή που γράφει ο χρήστης μένει
    if (keepOpen && a.name === 'open') { continue; }
    if (o.getAttribute(a.name) !== a.value) { o.setAttribute(a.name, a.value); }
  }
  /* style: μόνο αν όντως άλλαξε στο νέο HTML (κρατά π.χ. display:none από σύμπτυξη ομάδας) */
  if (!n.hasAttribute('style') && o.hasAttribute('style') && !o.dataset.keepStyle) { o.removeAttribute('style'); }
  if (o.hasAttribute('data-ui')) { cnpUiApplyEl(o); }   // η κλάση ήρθε από το νέο HTML — ξαναμπαίνει η επιλογή του χρήστη
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(o.tagName) || typing) { return; }
  cnpMorphChildren(o, n);
}
function cnpMorphChildren(op, np) {
  const olds = [...op.childNodes], keyed = new Map(), used = new Set();
  olds.forEach(x => { const k = cnpMorphKey(x); if (k && !keyed.has(k)) { keyed.set(k, x); } });
  let i = 0;
  [...np.childNodes].forEach(nn => {
    const k = cnpMorphKey(nn);
    let m = null;
    if (k) { m = keyed.get(k) || null; if (m && (m.nodeName !== nn.nodeName || used.has(m))) { m = null; } }
    else { m = olds.find(x => !used.has(x) && !cnpMorphKey(x) && x.nodeType === nn.nodeType && x.nodeName === nn.nodeName) || null; }
    const at = op.childNodes[i] || null;
    if (m) {
      used.add(m);
      /* εργασία (data-task) που άλλαξε στην αθόρυβη ανανέωση → σύντομη επισήμανση */
      const flash = window._cnpSilent && k && k[0] === 't' && m.outerHTML !== nn.outerHTML;
      cnpMorphNode(m, nn);
      if (m !== at) { op.insertBefore(m, at); }
      if (flash) { cnpFlash(m); }
    } else {
      const add = document.importNode(nn, true);
      op.insertBefore(add, at);
      if (window._cnpSilent && k && k[0] === 't' && add.classList) { cnpFlash(add); }
    }
    i++;
  });
  olds.forEach(x => { if (!used.has(x) && x.parentNode === op) { op.removeChild(x); } });
}
function cnpMorph(el, html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  cnpMorphChildren(el, tpl.content);
}
/**
 * Αθόρυβη ανανέωση της τρέχουσας οθόνης. Δεν τρέχει όσο γράφεις ή έχεις ανοιχτό
 * πάνελ/διάλογο (επιστρέφει false → ξαναδοκιμάζει στον επόμενο κύκλο). Σε σφάλμα
 * σιωπηλά. Οθόνες χωρίς υποστήριξη morph δεν ξαναζωγραφίζονται αυτόματα.
 */
/* Μετρητής αδιάβαστων Εισερχομένων στο πλαϊνό μενού και στην κάτω μπάρα (κινητό). */
function cnpFeedBadge(n) {
  window._cnpFeedN = n;
  document.querySelectorAll('.sitem[data-nav="feed"], #tabBar [data-tab="feed"]').forEach(it => {
    const cls = it.classList.contains('tab') ? 'tab-n' : 'chat-n';   // κάτω μπάρα κινητού: δικό της σήμα
    let b = it.querySelector('.' + cls);
    if (n > 0) {
      if (!b) { b = document.createElement('span'); b.className = cls; it.appendChild(b); }
      b.textContent = n > 99 ? '99+' : n;
      it.title = n + (n === 1 ? ' αδιάβαστο' : ' αδιάβαστα');
    } else if (b) { b.remove(); it.removeAttribute('title'); }
  });
}
/* ΜΕΤΑ ΑΠΟ ΜΙΑ ΕΝΕΡΓΕΙΑ (αποθήκευση, κλείσιμο καρτέλας, χρόνος…): η οθόνη από πίσω ενημερώνεται
   ΑΘΟΡΥΒΑ — ίδιο scroll, χωρίς σκελετό φόρτωσης, χωρίς «ανανέωση σελίδας» (23/10/2026). Πριν
   ξανατρεχόταν ολόκληρη (R[S.view]()) και η Λίστα ξαναχτιζόταν από το μηδέν. */
async function cnpReRender() {
  const view = S.view, R0 = window.R || {};
  const ct = $('#content'), cs = ct ? ct.scrollTop : 0, sx = window.scrollX, sy = window.scrollY;
  window._cnpSilent = true;
  try {
    if (R0[view] && R0[view]._reload) { await R0[view]._reload(); }
    else if (view === 'board') { await vBoard(); }
    else if (view === 'myday') { await vMyDay(); }
    else if (R0[view]) { await R0[view](S.viewArg || undefined); }
  } catch (e) { /* σιωπηλά — ο επόμενος σφυγμός ξαναδοκιμάζει */ }
  finally {
    window._cnpSilent = false;
    if (ct && ct.scrollTop !== cs) { ct.scrollTop = cs; }
    if (window.scrollX !== sx || window.scrollY !== sy) { window.scrollTo(sx, sy); }
  }
}
async function cnpSilentRefresh() {
  /* (16/10/2026) Λιγότερο «δειλή»: ανανεώνει ΚΑΙ με ανοιχτή καρτέλα εργασίας (η οθόνη πίσω της
     ενημερώνεται· η καρτέλα έχει δικό της έλεγχο — cnpDrawerLive). Δεν τρέχει μόνο όσο:
     γράφεις κείμενο ΜΕΣΑ στην οθόνη, σέρνεις, ή είναι ανοιχτός διάλογος/αναδυόμενο. Το morph
     κρατά scroll, focus και ό,τι πληκτρολογείς στα πεδία αναζήτησης. */
  const ae = document.activeElement || {};
  const inContent = ae.closest && ae.closest('#content');
  if (inContent && (ae.tagName === 'TEXTAREA' || ae.isContentEditable)) { return false; }
  if (window._cnpDragging) { return false; }
  /* διάλογοι (.pal-box) και αναδυόμενα — η καρτέλα εργασίας (.drawer) ΔΕΝ μετράει εδώ */
  if (document.querySelector('.ovl.show .pal-box, .cb-pan, .rte-pop, .lv-menu, .cnp-dpop, .ment-box, .fv-ovl')) { return false; }
  const view = S.view, R0 = window.R || {};
  /* Οθόνες της μηχανής views (Λίστα, Εισερχόμενα) ξαναφορτώνουν μόνο τα δεδομένα (_reload). */
  const run = R0[view] && R0[view]._reload ? R0[view]._reload
    : (['board', 'myday'].includes(view) && R0[view]) ? R0[view] : null;
  if (!run) { return true; }
  const sx = window.scrollX, sy = window.scrollY;
  window._cnpSilent = true;
  try { await run(); } catch (e) { /* σιωπηλά — ξανά στον επόμενο κύκλο */ }
  finally {
    window._cnpSilent = false;
    if (window.scrollX !== sx || window.scrollY !== sy) { window.scrollTo(sx, sy); }
  }
  return true;
}
/* ── Ζωντανή ανοιχτή καρτέλα εργασίας (16/10/2026) ──────────────────────────────
   Σε κάθε σφυγμό, αν είναι ανοιχτή καρτέλα, ελαφρύ «άλλαξε;» (task_stamp). Αν την άλλαξε ΑΛΛΟΣ:
   • δεν γράφεις/δεν έχεις αλλαγές → ανανεώνεται αθόρυβα (ίδιο scroll, χωρίς animation)·
   • αλλιώς διακριτική ειδοποίηση πάνω στην καρτέλα με «Φέρε τις αλλαγές» — τα πρόχειρά σου
     (μήνυμα, ζητούμενο, χρόνος) κρατιούνται. Αληθινή σύγκρουση (άλλαξε το ζητούμενο που γράφεις)
     λέγεται ρητά. Δικές μου αλλαγές απλώς ενημερώνουν τη σφραγίδα. */
/** Έχει η καρτέλα αλλαγές σε πεδία που δεν σώθηκαν; Μετράμε ΤΙ ΔΙΑΦΕΡΕΙ από τα φορτωμένα (05/11/2026):
    η σημαία formDirty άναβε και από πεδία εκτός φόρμας (υποεργασία, τίτλος) και έμενε αναμμένη. */
function cnpTkFormDirty(dr) { return dr._formChanged ? dr._formChanged() : dr.dataset.formDirty === '1'; }
/** Η «σφραγίδα» εργασίας ως ένα κείμενο — ίδια για το «task» και το «task_stamp». */
function cnpStampSig(st) { return st.updatedAt + '|' + st.act + '|' + st.chk + '|' + (st.tm || ''); }
async function cnpDrawerLive(force) {
  const dr = document.querySelector('.drawer.tk-modal.show');
  if (!dr || !dr.dataset.task || window._cnpDrawerBusy) { return; }
  const id = +dr.dataset.task;
  const st0 = await api('task_stamp&id=' + id).catch(() => null);
  if (!st0 || !document.body.contains(dr)) { return; }
  const sig = cnpStampSig(st0);
  if (!dr.dataset.stamp) { dr.dataset.stamp = sig; return; }
  /* Αλλαγή συναδέλφου που ΔΕΝ εφαρμόστηκε επειδή έγραφες: εφαρμόζεται μόλις σταματήσεις. */
  const owed = dr.dataset.liveOwed === '1';
  if (dr.dataset.stamp === sig && !owed) { return; }
  dr.dataset.stamp = sig;
  /* Αλλαγή που έκανε ΑΥΤΗ η καρτέλα μόλις τώρα: έχει ήδη ξαναζωγραφιστεί. Ό,τι άλλο — συνάδελφος,
     ή εγώ από άλλη καρτέλα/συσκευή (23/10/2026: πριν αγνοούνταν, π.χ. Stop σε άλλη καρτέλα) — φέρνει ενημέρωση. */
  const mineHere = Date.now() - ((window._cnpMyMut || {})[id] || 0) < 8000;
  if (!owed && !force && mineHere) { return; }
  const ae = document.activeElement;
  const typing = ae && dr.contains(ae) && (/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) || ae.isContentEditable);
  /* ΑΥΤΑ ΔΕΝ ΕΠΙΖΟΥΝ ΤΟΥ ΞΑΝΑΣΧΕΔΙΑΣΜΟΥ (23/10/2026): διόρθωση ενέργειας στη μέση, αρχεία που
     περιμένουν να επισυναφθούν, ζητούμενο που αλλάζεις. Εκεί ΔΕΝ ανανεώνουμε μόνοι μας. */
  const fragile = !!(dr.querySelector('.act-editing') || (dr.querySelector('#chkFiles') && !dr.querySelector('#chkFiles').hidden)
    || (dr.querySelector('#fDescr') && dr.querySelector('#fDescr').dataset.dirty === '1') || cnpTkFormDirty(dr));
  const pop = document.querySelector('.cb-pan, .rte-pop, .ment-box, .cnp-dpop, .ovl.show .pal-box');
  const refresh = async () => { window._cnpDrawerBusy = true; try { await openTask(id, 0, {silent: true}); } finally { window._cnpDrawerBusy = false; }
    const d2 = document.querySelector('.drawer.tk-modal.show'); if (d2) { d2.dataset.stamp = sig; d2.dataset.liveOwed = ''; } };
  /* Το μισογραμμένο μήνυμα, η μπάλα/κατάσταση του συνθέτη και ο χρόνος ΚΡΑΤΙΟΥΝΤΑΙ στην ανανέωση
     (cnpTaskDraftGrab/Put) — άρα ανανεώνουμε αθόρυβα. Μόνο ΕΝΩ πληκτρολογείς περιμένουμε (θα έχανες τον κέρσορα). */
  if (!typing && !fragile && !pop) { await refresh(); return; }
  if (typing && !fragile) { dr.dataset.liveOwed = '1'; return; }
  /* ειδοποίηση — μία, ενημερώνεται αν ξανααλλάξει */
  let bar = dr.querySelector('.tk-live');
  if (!bar) { bar = document.createElement('div'); bar.className = 'tk-live'; dr.prepend(bar); }
  const conflict = st0.what === 'edit' && dr.querySelector('#fDescr') && dr.querySelector('#fDescr').dataset.dirty === '1';
  bar.innerHTML = `<span>🔄 ${esc(st0.by === S.boot.me.id ? 'Εσύ (από άλλη καρτέλα)' : (st0.byName || 'Συνάδελφος'))} ενημέρωσε αυτή την εργασία μόλις τώρα${conflict ? ' — <b>επεξεργάζεσαι κι εσύ το ζητούμενο</b>: έλεγξε πριν αποθηκεύσεις' : ''}.</span>
    <button type="button" class="btn btn-sm btn-o" data-livego>Φέρε τις αλλαγές</button><span class="mut">τα πρόχειρά σου κρατιούνται</span>
    <button type="button" class="tk-live-x" data-livex title="Αργότερα">✕</button>`;
  bar.querySelector('[data-livego]').onclick = refresh;
  bar.querySelector('[data-livex]').onclick = () => bar.remove();
}

/* ── Αλλαγή κατάστασης ΕΠΙ ΤΟΠΟΥ (23/10/2026) ─────────────────────────────────
   Κλικ στο χρωματιστό σήμα κατάστασης μιας γραμμής (Λίστα, Εισερχόμενα, Η μέρα μου) →
   μενού καταστάσεων, χωρίς να ανοίξει η εργασία. Περνά από το cnpMoveTask: ΟΛΟΙ οι κανόνες
   (λήξη στο κλείσιμο, δικαιώματα στον server, σταμάτημα χρονομέτρου) ισχύουν όπως στην καρτέλα. */
document.addEventListener('click', e => {
  const pill = e.target.closest && e.target.closest('[data-stpick]');
  if (!pill) { return; }
  e.preventDefault(); e.stopPropagation();
  const id = +pill.dataset.stpick, cur = +pill.dataset.st;
  const sts = (S.boot.statuses || []).filter(x => x.id !== cur);
  miniMenu(pill, sts.map(x => ({dot: x.color || '#8291a9', label: x.title, on: async () => {
    const r = await cnpMoveTask(id, x.id);
    if (r && r.ok) { toast('#' + id + ' → ' + x.title); _cnpTaskPre.delete(id);
      /* Κάθε σήμα της ΙΔΙΑΣ εργασίας στην οθόνη αλλάζει αμέσως (11/12/2026: Tickets — λίστα + κεφαλίδα),
         ακόμη κι όπου η οθόνη δεν έχει αθόρυβη ανανέωση. */
      document.querySelectorAll('[data-stpick="' + id + '"]').forEach(el => { el.outerHTML = stPick({id, status: x.id, done: x.done}); });
      cnpSilentRefresh(); }
    else if (r && !r.cancelled) { toast((r && r.error) || 'Η κατάσταση δεν άλλαξε', true); }
  }})));
}, true);
const stPick = (t) => t && !t.done ? stPill(t.status, `data-stpick="${+t.id}" data-st="${+t.status}"`) : stPill(t.status);

/** Γράψε HTML σε στοιχείο: κανονικά αντικατάσταση· στην αθόρυβη ανανέωση morph — και τίποτα αν δεν άλλαξε.
 *  opts.morph: morph ΚΑΙ σε αλλαγές του ίδιου του χρήστη (χωρίς αναβόσβημα· η επισήμανση «άλλαξε»
 *  γίνεται μόνο στην αθόρυβη ανανέωση, για αλλαγές άλλων). */
function cnpPut(el, html, opts) {
  if (!el) { return; }
  if ((window._cnpSilent || (opts && opts.morph)) && el.dataset.cnpH !== undefined) {
    if (el.dataset.cnpH === String(html.length) + ':' + cnpHash(html)) { return; }
    cnpMorph(el, html);
  } else {
    el.innerHTML = html;
  }
  el.dataset.cnpH = String(html.length) + ':' + cnpHash(html);
}
function cnpHash(str) { let h = 0; for (let i = 0; i < str.length; i++) { h = (h * 31 + str.charCodeAt(i)) | 0; } return h; }

function cnpDialog(opts) {
  return new Promise(resolve => {
    const o = Object.assign({title: '', body: '', ok: 'OK', cancel: 'Άκυρο', input: null, danger: false}, opts);
    const ovl = document.createElement('div');
    ovl.className = 'ovl show';
    /* Ένας διάλογος επιβεβαίωσης πρέπει ΠΑΝΤΑ να κάθεται πάνω από αυτό που τον
       κάλεσε. Με σταθερό z-index 300 άνοιγε πίσω από παράθυρα με μεγαλύτερο
       (π.χ. η ουρά εγκρίσεων στο 320) και έμοιαζε να μην ανταποκρίνεται. */
    ovl.style.zIndex = cnpTopZ() + 10;
    /* noClose: ερώτηση που ΠΡΕΠΕΙ να απαντηθεί — χωρίς ✕, χωρίς ESC, χωρίς κλικ
       έξω. Χρειάζεται όπου το «έκλεισα το παράθυρο» θα παρέκαμπτε κανόνα (π.χ.
       η ερώτηση «ξεκινάς τον χρόνο;»: ο ✕ άφηνε την καρτέλα ξεκλείδωτη). */
    ovl.innerHTML = `<div class="pal-box" style="margin:22vh auto 0;max-width:440px" role="dialog"
      data-cnp-dlg="1"${o.noClose ? ' data-noclose="1"' : ''}>
      <div style="padding:20px 22px 18px">
        ${o.title ? `<b style="font-size:15.5px;color:var(--ink)">${cnpSafeMarkup(o.title)}</b>` : ''}
        ${o.body ? `<div style="font-size:13px;color:var(--txt);margin-top:8px;white-space:pre-wrap;max-height:46vh;overflow:auto">${cnpSafeMarkup(o.body)}</div>` : ''}
        ${o.input !== null ? (o.rows
          ? `<textarea class="inp" id="cnpDlgIn" rows="${+o.rows}" maxlength="${+o.max || 2000}" placeholder="${esc(o.placeholder || '')}" style="margin-top:12px;width:100%;resize:vertical">${esc(o.input || '')}</textarea>`
          : `<div style="margin-top:12px"><input class="inp" type="${o.inputType || 'text'}" id="cnpDlgIn" placeholder="${esc(o.placeholder || '')}" value="${esc(o.input || '')}"${o.min ? ` min="${esc(o.min)}"` : ''}></div>`) : ''}
        ${o.hint ? `<div class="mut" style="font-size:11.5px;margin-top:7px">${o.hint}</div>` : ''}
        <div style="display:flex;gap:9px;margin-top:16px;justify-content:flex-end;flex-wrap:wrap">
          ${o.cancel === null ? '' : `<button class="btn btn-o" id="cnpDlgNo">${o.cancel}</button>`}
          ${o.third ? `<button class="btn btn-o" id="cnpDlgTh"${o.thirdPlain ? '' : ' style="color:var(--bad)"'}>${o.third}</button>` : ''}
          <button class="btn ${o.danger ? '' : 'btn-p'}" id="cnpDlgOk" style="${o.danger ? 'background:var(--bad);color:#fff' : ''}">${o.ok}</button>
        </div>
      </div></div>`;
    document.body.appendChild(ovl);
    const inp = ovl.querySelector('#cnpDlgIn');
    const done = v => { if (cnpCalBox) { cnpCalClose(); } ovl.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
    const ok = () => done(o.input !== null ? (inp ? inp.value : '') : true);
    const onKey = e => {
      if (e.key === 'Escape' && !o.noClose) { e.stopPropagation(); done(o.input !== null ? null : false); }
      if (e.key === 'Escape' && o.noClose) {
        e.stopPropagation(); e.preventDefault();
        if (o.escNo) { done(false); }                     // ερώτηση με ασφαλές «όχι»: ESC = όχι
        return;
      }
      /* Enter πάνω σε ΚΟΥΜΠΙ = εκείνο το κουμπί (το κάνει ο browser), όχι πάντα το κύριο —
         πριν, Enter με εστίαση στο «Όχι» πατούσε το «Ναι» (ξεκινούσε χρονόμετρο, 28/9/2026). */
      if (e.key === 'Enter' && !inp && document.activeElement && document.activeElement.tagName === 'BUTTON'
          && ovl.contains(document.activeElement)) { return; }
      if (e.key === 'Enter' && (!inp || document.activeElement === inp)) {
        if (o.rows && !(e.ctrlKey || e.metaKey)) { return; }   // πολυγραμμικό: Enter = νέα γραμμή
        e.preventDefault(); ok();
      }
    };
    document.addEventListener('keydown', onKey);
    ovl.querySelector('#cnpDlgOk').onclick = ok;
    { const nb = ovl.querySelector('#cnpDlgNo'); if (nb) { nb.onclick = () => done(o.input !== null ? null : false); } }
    const th = ovl.querySelector('#cnpDlgTh');
    if (th) { th.onclick = () => done('third'); }
    // ΟΧΙ κλείσιμο με κλικ έξω — μόνο από τα κουμπιά ή ESC
    /* safeFocus: η εστίαση ξεκινά στο ΑΣΦΑΛΕΣ κουμπί (όταν το κύριο κάνει κάτι μη αναστρέψιμο). */
    setTimeout(() => (inp || (o.safeFocus && ovl.querySelector('#cnpDlgNo')) || ovl.querySelector('#cnpDlgOk')).focus(), 30);
    /* Ερώτηση ημερομηνίας: το ημερολόγιο ανοίγει αμέσως (ένα κλικ λιγότερο). */
    if (inp && o.inputType === 'date' && CNP_CAL_FINE) {
      setTimeout(() => { cnpDatesScan(); if (document.body.contains(inp)) { cnpCalOpen(inp); } }, 60);
    }
  });
}
/* Ερώτηση με ΠΟΛΛΕΣ επιλογές (16/10/2026): μία στήλη κουμπιών, το καθένα με εξήγηση από κάτω.
   choices: [{k, label, hint, primary}] → επιστρέφει το k ή opts.esc (προεπιλογή null) με ESC. */
function cnpChoice(opts) {
  return new Promise(resolve => {
    const o = Object.assign({title: '', body: '', choices: [], esc: null}, opts);
    const ovl = document.createElement('div'); ovl.className = 'ovl show'; ovl.style.zIndex = cnpTopZ() + 10;
    /* δικό του ✕ (= ESC) — αλλιώς ο γενικός παρατηρητής βάζει ✕ που κλείνει χωρίς απάντηση */
    ovl.innerHTML = `<div class="pal-box cnp-choice" style="margin:20vh auto 0;max-width:460px;position:relative" role="dialog" data-cnp-dlg="1">
      <button type="button" class="pal-x" data-chx title="Κλείσιμο">✕</button>
      <div style="padding:20px 22px 18px">
        ${o.title ? `<b style="font-size:15.5px;color:var(--ink)">${cnpSafeMarkup(o.title)}</b>` : ''}
        ${o.body ? `<div style="font-size:13px;color:var(--txt);margin-top:8px;white-space:pre-wrap">${cnpSafeMarkup(o.body)}</div>` : ''}
        <div class="cnp-ch-list">${o.choices.map((c, i) => `<button type="button" class="btn ${c.primary ? 'btn-p' : 'btn-o'} cnp-ch" data-ch="${i}">
          <span class="cnp-ch-l">${cnpSafeMarkup(c.label)}</span>${c.hint ? `<span class="cnp-ch-h">${cnpSafeMarkup(c.hint)}</span>` : ''}</button>`).join('')}</div>
      </div></div>`;
    document.body.appendChild(ovl);
    const done = v => { ovl.remove(); document.removeEventListener('keydown', onKey, true); resolve(v); };
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); done(o.esc); } };
    document.addEventListener('keydown', onKey, true);
    ovl.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => done(o.choices[+b.dataset.ch].k));
    ovl.querySelector('[data-chx]').onclick = () => done(o.esc);
    setTimeout(() => { const f = ovl.querySelector('.cnp-ch.btn-p') || ovl.querySelector('.cnp-ch'); if (f) { f.focus(); } }, 30);
  });
}
/**
 * Ο ΚΑΝΟΝΑΣ ΤΗΣ ΜΠΑΛΑΣ — δίδυμο του `cnp_scope_mine` του server.
 *
 * Μια εργασία είναι ΔΙΚΗ ΜΟΥ όταν έχω τη μπάλα, ή όταν είναι δική μου ΚΑΙ η
 * μπάλα δεν έχει δοθεί σε κανέναν. Ανάθεση σε εμένα ΔΕΝ σημαίνει ότι περιμένει
 * εμένα: όταν η εργασία πήγε «Προς τιμολόγηση» και περιμένει το λογιστήριο, η
 * δική μου δουλειά τελείωσε.
 *
 * ΓΙΑΤΙ ΕΔΩ: ο server είχε τον κανόνα, η οθόνη όχι — και το φίλτρο «μόνο δικά
 * μου» στα «Όλα τα tasks» κοίταζε σκέτο τον ανάδοχο. Αποτέλεσμα: η ίδια εργασία
 * φαινόταν ταυτόχρονα σε δύο ανθρώπους, και κανείς δεν ήξερε ποιος την κρατά.
 * Μία εργασία, ΕΝΑΣ άνθρωπος κάθε φορά.
 */
/**
 * ΠΟΙΟΣ ΚΡΑΤΑΕΙ ΤΗΝ ΕΡΓΑΣΙΑ — ο ίδιος κανόνας με το cnpIsMine, σε μορφή «ποιος».
 *
 * Κάθε οθόνη που δείχνει ή ομαδοποιεί «ανά χειριστή» περνά από εδώ. Η Λίστα
 * tasks ομαδοποιούσε με την ΑΝΑΘΕΣΗ, οπότε ο Βάκρινος έβλεπε κάτω από το όνομά
 * του εργασίες που τις τρέχει άλλος — ενώ το «Πλάνο μου» τις είχε ήδη πάψει να
 * δείχνει. Δύο οθόνες, δύο απαντήσεις για το ίδιο πράγμα.
 */
function cnpHolder(t) { return +(t.ball || 0) || +(t.assignee || 0) || 0; }

function cnpIsMine(t, meId) {
  const me = meId || (S.boot && S.boot.me && S.boot.me.id);
  const ball = +(t.ball || 0);
  if (ball) { return ball === me; }
  return +(t.assignee || 0) === me;
}

const cnpConfirm = (body, opts) => cnpDialog(Object.assign({title: 'Επιβεβαίωση', body, ok: 'Ναι', cancel: 'Όχι'}, opts));
const cnpPrompt = (body, opts) => cnpDialog(Object.assign({title: '', body, input: '', ok: 'OK'}, opts));

function crmTabs(act) {
  const tabs = [['crm', I.funnel, 'Funnel'], ['crmov', I.chart, 'Επισκόπηση'], ['contacts', I.users, 'Επαφές'], ['comms', I.phone, 'Επικοινωνίες'], ['campaigns', I.megaphone, 'Καμπάνιες']];
  if (S.boot.me.full) { tabs.push(['targets', I.target, 'Στόχοι πωλήσεων'], ['reports', I.chart, 'Reports'], ['crmdata', I.save, 'Import/Export']); }
  // κινητό: dropdown αντί για 3 σειρές pills (ίδιο μοτίβο με τις Ρυθμίσεις)
  return `<select class="inp set-subsel" id="crmSubSel" aria-label="Ενότητα CRM">
      ${tabs.map(([k, , l]) => `<option value="${k}" ${act === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <div class="ib-tabs set-subtabs" style="margin-bottom:16px;flex-wrap:wrap;border:0;background:0">
    ${tabs.map(([k, ic, l]) => `<button class="ib-tab ${act === k ? 'on' : ''}" data-crmtab="${k}"><span class="tico">${ic}</span>${l}</button>`).join('')}</div>`;
}
// το select του κινητού (delegation — το markup ξαναχτίζεται σε κάθε render)
document.addEventListener('change', e => {
  const s = e.target.closest('#crmSubSel');
  if (!s) { return; }
  go(s.value);
  $$('.sitem').forEach(b => b.classList.toggle('on', b.dataset.nav === 'crm'));
});
document.addEventListener('click', e => {
  if (e.target.closest('[data-profile]')) { go('profile'); $$('.sitem').forEach(b => b.classList.remove('on')); return; }
  const ct = e.target.closest('[data-crmtab]');
  if (ct) {
    go(ct.dataset.crmtab);
    $$('.sitem').forEach(b => b.classList.toggle('on', b.dataset.nav === 'crm'));  // CRM section μένει αναμμένο
    return;
  }
  const a = e.target.closest('[data-ibgo]');
  if (a) { e.preventDefault(); closeDrawer(); go('inbox', +a.dataset.ibgo); }
  const c3 = e.target.closest('[data-c360]');
  if (c3) { e.preventDefault(); closeDrawer(); go('client360', +c3.dataset.c360); }
});
/* ── Ημερομηνίες πάντα ηη/μμ/εεεε ──────────────────────────────────────────
   Το native input[type=date] το ζωγραφίζει ο browser και ακολουθεί ΤΗ ΓΛΩΣΣΑ
   ΤΟΥ BROWSER — ούτε το <html lang> ούτε τίποτα δικό μας το αλλάζει (το
   επιβεβαιώσαμε: με locale el-GR έδειχνε πάλι mm/dd/yyyy).

   Λύση: κρατάμε το ίδιο το input (άρα μένουν το ημερολόγιο, η ρόδα στο κινητό
   και το .value σε ISO — καμία αλλαγή στον υπόλοιπο κώδικα), κάνουμε το κείμενό
   του διαφανές και ζωγραφίζουμε από πάνω τη δική μας μορφή. */
function cnpDateSkin(inp) {
  if (inp.dataset.cnpDs) { return; }
  inp.dataset.cnpDs = '1';
  const wrap = document.createElement('span');
  wrap.className = 'cnp-dw';
  inp.parentNode.insertBefore(wrap, inp);
  wrap.appendChild(inp);
  const lbl = document.createElement('span');
  lbl.className = 'cnp-dt';
  wrap.appendChild(lbl);
  const paint = () => {
    const v = inp.value;
    lbl.textContent = v ? dFull(v) : 'ηη/μμ/εεεε';
    lbl.classList.toggle('empty', !v);
  };
  inp.addEventListener('input', paint);
  inp.addEventListener('change', paint);
  inp.addEventListener('blur', paint);
  /* Ο κώδικας αλλάζει τιμές και προγραμματιστικά (π.χ. «σε 1 εβδομάδα»), οπότε
     δεν αρκούν τα events του χρήστη. */
  wrap._cnpPaint = paint;
  paint();
}
/* ΠΡΟΣΟΧΗ: η ζωγραφική της ένδειξης είναι κι αυτή αλλαγή στο DOM. Αν ο
   observer ζωγράφιζε σε κάθε μεταβολή, θα αυτοτροφοδοτούνταν σε ατέρμονο
   βρόχο. Γι' αυτό εδώ γίνεται ΜΟΝΟ ντύσιμο των καινούριων πεδίων. */
function cnpDatesScan() {
  const fresh = document.querySelectorAll('input[type=date]:not([data-cnp-ds])');
  fresh.forEach(cnpDateSkin);
  document.querySelectorAll('select[data-combo]:not([data-cnp-cb])').forEach(cnpCombo);
  /* (16/10/2026) ΚΑΘΕ μεγάλη λίστα (≥ CNP_COMBO_MIN επιλογές) γίνεται αυτόματα λίστα με αναζήτηση —
     έργα, πελάτες, συνάδελφοι… όπου κι αν εμφανίζονται. Εξαίρεση: data-no-combo, multiple/size. */
  document.querySelectorAll('select:not([data-cnp-cb]):not([multiple]):not([size]):not([data-no-combo]):not(.set-subsel):not(.act-sel)').forEach(s => {
    if (s.options.length < CNP_COMBO_MIN || s.hidden || s.closest('.cb-pan')) { return; }
    if (getComputedStyle(s).display === 'none') { return; }      // κρυμμένο σκόπιμα (π.χ. μόνο για κινητό)
    cnpCombo(s);
  });
  /* κουμπί που έμεινε ορφανό (ο κώδικας αντικατέστησε μόνο το select) */
  document.querySelectorAll('.cb-btn').forEach(b => { if (b._sel && !b._sel.isConnected) { b.remove(); } });
}
const CNP_COMBO_MIN = 10;

/* ── Λίστα επιλογής με αναζήτηση (16/10/2026) ──────────────────────────────
   <select data-combo> → κουμπί + πάνελ με πεδίο αναζήτησης (χωρίς τόνους, και
   Greeklish μέσω cnpMatch), ↑/↓/Enter/Esc, ομάδες (optgroup) ως επικεφαλίδες.
   Το ίδιο το <select> ΜΕΝΕΙ (κρυφό) — .value, 'change', disabled δουλεύουν όπως
   πριν, οπότε κανένας άλλος κώδικας δεν αλλάζει. */
function cnpCombo(sel) {
  if (sel.dataset.cnpCb) { return; }
  sel.dataset.cnpCb = '1';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = (sel.className || 'inp') + ' cb-btn';
  btn.setAttribute('aria-haspopup', 'listbox');
  if (sel.id) { btn.dataset.for = sel.id; }
  if (sel.title) { btn.title = sel.title; }
  btn.style.cssText = sel.style.cssText;
  btn._sel = sel;
  /* Ίδιο πλάτος με το select: όλο το κουτί αν το γέμιζε, αλλιώς το πλάτος του. */
  if (!sel.style.width) {
    const par = sel.parentElement, sw = sel.offsetWidth;
    if (!sw || (par && sw >= par.clientWidth - 6)) { btn.style.width = '100%'; } else { btn.style.width = sw + 'px'; }
  }
  sel.style.display = 'none';
  sel.after(btn);
  /* (16/10/2026) data-ic="prio" | "type": εικονίδιο δίπλα σε κάθε επιλογή και στην επιλεγμένη */
  const icOf = o => {
    const k = sel.dataset.ic; if (!k || !o) { return ''; }
    if (k === 'prio') { return cnpPrioIcon(o.value, {show: 'icon'}); }
    if (k === 'type') { return o.value ? cnpTypeIcon(+o.value, {show: 'icon', empty: '<span class="cb-ic0"></span>'}) : '<span class="cb-ic0"></span>'; }
    return '';
  };
  const label = () => {
    const o = sel.options[sel.selectedIndex];
    btn.innerHTML = `<span class="cb-l${!o || !o.value ? ' cb-ph' : ''}">${icOf(o)}${esc(o ? o.textContent : '—')}</span><span class="cb-car">▾</span>`;
    btn.disabled = sel.disabled;
  };
  /* Ο κώδικας αλλάζει τιμή και προγραμματιστικά (sel.value = …) χωρίς event — το πιάνουμε. */
  const P = HTMLSelectElement.prototype;
  for (const k of ['value', 'selectedIndex']) {
    const d0 = Object.getOwnPropertyDescriptor(P, k);
    Object.defineProperty(sel, k, {configurable: true, get() { return d0.get.call(this); }, set(v) { d0.set.call(this, v); label(); }});
  }
  sel.addEventListener('change', label);
  new MutationObserver(label).observe(sel, {attributes: true, attributeFilter: ['disabled'], childList: true, subtree: true});
  let box = null;
  const close = () => { if (box) { box.remove(); box = null; document.removeEventListener('mousedown', away, true); } };
  const away = e => { if (box && !box.contains(e.target) && e.target !== btn && !btn.contains(e.target)) { close(); } };
  const open = () => {
    if (box) { close(); return; }
    if (sel.disabled) { return; }
    box = document.createElement('div');
    box.className = 'cb-pan' + (sel.dataset.ic ? ' cb-icl' : '') + (sel.dataset.ic && sel.options.length < CNP_COMBO_MIN ? ' cb-nq' : '');
    box.style.zIndex = cnpTopZ() + 20;
    box.innerHTML = `<input class="inp cb-q" placeholder="Αναζήτηση… (και greeklish)" autocomplete="off"><div class="cb-list" role="listbox"></div>`;
    document.body.appendChild(box);
    const q = box.querySelector('.cb-q'), list = box.querySelector('.cb-list');
    const items = [];
    [...sel.children].forEach(ch => {
      if (ch.tagName === 'OPTGROUP') { [...ch.children].forEach(o => items.push({o, g: ch.label})); }
      else { items.push({o: ch, g: ''}); }
    });
    let shown = [], at = 0;
    const paint = () => {
      const v = q.value;
      shown = items.filter(x => !x.o.disabled && !x.o.hidden && (!v || cnpMatch(x.o.textContent + ' ' + x.g, v)));
      at = Math.max(0, shown.findIndex(x => x.o.selected));
      if (v) { at = 0; }
      let g = null, h = '';
      shown.forEach((x, i) => {
        if (x.g !== g) { g = x.g; if (g) { h += `<div class="cb-g">${esc(g)}</div>`; } }
        h += `<button type="button" class="cb-o${i === at ? ' on' : ''}${x.o.selected ? ' sel' : ''}" data-i="${i}" role="option">${icOf(x.o)}${esc(x.o.textContent)}</button>`;
      });
      list.innerHTML = h || '<div class="cb-none">Τίποτα — δοκίμασε άλλη λέξη</div>';
      const on = list.querySelector('.cb-o.on'); if (on) { on.scrollIntoView({block: 'nearest'}); }
    };
    const pick = i => {
      const x = shown[i]; if (!x) { return; }
      sel.value = x.o.value;
      sel.dispatchEvent(new Event('input', {bubbles: true}));
      sel.dispatchEvent(new Event('change', {bubbles: true}));
      close(); btn.focus();
    };
    const mv = dlt => {
      const bs = [...list.querySelectorAll('.cb-o')]; if (!bs.length) { return; }
      at = (at + dlt + bs.length) % bs.length;
      bs.forEach((b, i) => b.classList.toggle('on', i === at)); bs[at].scrollIntoView({block: 'nearest'});
    };
    q.onkeydown = e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); mv(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); mv(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); pick(at); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); btn.focus(); }
      else if (e.key === 'Tab') { close(); }
    };
    q.oninput = paint;
    list.onmousedown = e => { const b = e.target.closest('[data-i]'); if (b) { e.preventDefault(); pick(+b.dataset.i); } };
    paint();
    const r = btn.getBoundingClientRect(), w = Math.max(r.width, 240);
    box.style.width = Math.min(w, innerWidth - 16) + 'px';
    box.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    const bh = box.offsetHeight;
    box.style.top = (r.bottom + bh + 6 > innerHeight && r.top - bh - 4 > 0 ? r.top - bh - 4 : r.bottom + 4) + 'px';
    setTimeout(() => document.addEventListener('mousedown', away, true), 0);
    q.focus();
  };
  btn.onclick = open;
  btn.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      /* πληκτρολόγηση πάνω στο κουμπί = ξεκίνα αναζήτηση με αυτό το γράμμα */
      e.preventDefault(); open(); const qq = box && box.querySelector('.cb-q'); if (qq) { qq.value = e.key; qq.dispatchEvent(new Event('input')); }
    }
  };
  /* Το focus() του κώδικα στο select (π.χ. «διάλεξε έργο») πάει στο κουμπί. */
  sel.focus = () => btn.focus();
  label();
}
let cnpDsQueued = false;
new MutationObserver(() => {
  if (cnpDsQueued) { return; }
  cnpDsQueued = true;
  requestAnimationFrame(() => { cnpDsQueued = false; cnpDatesScan(); });
}).observe(document.documentElement, {childList: true, subtree: true});
document.addEventListener('DOMContentLoaded', cnpDatesScan);
setTimeout(cnpDatesScan, 300);

/* Όταν ο κώδικας βάζει τιμή μόνος του (π.χ. «σε 1 εβδομάδα»), το input δεν
   στέλνει event — το κάνουμε εμείς, ώστε να ενημερωθεί η ένδειξη. */
function cnpSetDate(inp, iso) {
  if (!inp) { return; }
  inp.value = iso || '';
  inp.dispatchEvent(new Event('change'));
}

/* ── Προβολή αρχείου χωρίς λήψη (16/10/2026) ──────────────────────────────
   Εικόνα / PDF / βίντεο / ήχος ανοίγουν σε παράθυρο πάνω από την εργασία, με
   ←/→ ανάμεσα στα αρχεία της ίδιας ομάδας (data-fgroup). Ό,τι δεν προβάλλεται
   (docx, zip…) δείχνει όνομα + «Λήψη». Το file_get κάνει ήδη τον έλεγχο πρόσβασης
   και σερβίρει inline μόνο ασφαλείς τύπους (όχι SVG/HTML). */
function cnpFileKind(name, mime) {
  const m = String(mime || '').toLowerCase(), x = (String(name || '').split('.').pop() || '').toLowerCase();
  if (/^image\/(png|jpe?g|gif|webp|bmp|avif)$/.test(m) || /^(png|jpe?g|gif|webp|bmp|avif)$/.test(x)) { return 'image'; }
  if (m === 'application/pdf' || x === 'pdf') { return 'pdf'; }
  if (/^video\//.test(m) || /^(mp4|webm|mov|m4v|ogv)$/.test(x)) { return 'video'; }
  if (/^audio\//.test(m) || /^(mp3|wav|ogg|m4a|oga)$/.test(x)) { return 'audio'; }
  return 'other';
}
function cnpViewFile(list, idx) {
  if (!list || !list.length) { return; }
  let i = Math.max(0, Math.min(idx || 0, list.length - 1));
  const ovl = document.createElement('div');
  ovl.className = 'fv-ovl';
  ovl.style.zIndex = cnpTopZ() + 30;
  const close = () => { ovl.remove(); document.removeEventListener('keydown', key, true); };
  const draw = () => {
    const f = list[i], k = cnpFileKind(f.name, f.mime), u = f.url;
    const dl = u + (u.indexOf('?') >= 0 ? '&' : '?') + 'dl=1';
    const body = k === 'image' ? `<img src="${esc(u)}" alt="${esc(f.name)}">`
      : k === 'pdf' ? `<iframe src="${esc(u)}" title="${esc(f.name)}"></iframe>`
      : k === 'video' ? `<video src="${esc(u)}" controls autoplay></video>`
      : k === 'audio' ? `<audio src="${esc(u)}" controls autoplay></audio>`
      : `<div class="fv-none">📎 <b>${esc(f.name)}</b><div class="mut">Αυτός ο τύπος αρχείου δεν προβάλλεται εδώ.</div><a class="btn btn-p" href="${esc(dl)}">${I.download} Λήψη</a></div>`;
    ovl.innerHTML = `<div class="fv-bar"><b class="fv-name" title="${esc(f.name)}">${esc(f.name)}</b>
        ${list.length > 1 ? `<span class="mut">${i + 1} / ${list.length}</span>` : ''}<span style="flex:1"></span>
        <a class="btn btn-sm btn-o" href="${esc(u)}" target="_blank" rel="noopener" title="Άνοιγμα σε νέα καρτέλα">↗</a>
        <a class="btn btn-sm btn-o" href="${esc(dl)}" title="Λήψη">${I.download}</a>
        <button type="button" class="btn btn-sm btn-o" data-fvx title="Κλείσιμο (Esc)">✕</button></div>
      <div class="fv-stage" data-fvstage>${list.length > 1 ? '<button type="button" class="fv-nav fv-prev" data-fvn="-1" aria-label="Προηγούμενο">‹</button>' : ''}
        <div class="fv-body fv-${k}">${body}</div>
        ${list.length > 1 ? '<button type="button" class="fv-nav fv-next" data-fvn="1" aria-label="Επόμενο">›</button>' : ''}</div>`;
  };
  const key = e => {
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight' && list.length > 1) { e.preventDefault(); i = (i + 1) % list.length; draw(); }
    else if (e.key === 'ArrowLeft' && list.length > 1) { e.preventDefault(); i = (i - 1 + list.length) % list.length; draw(); }
  };
  ovl.addEventListener('click', e => {
    if (e.target.closest('[data-fvx]') || e.target.matches('[data-fvstage]')) { close(); return; }
    const n = e.target.closest('[data-fvn]'); if (n) { i = (i + +n.dataset.fvn + list.length) % list.length; draw(); }
  });
  document.addEventListener('keydown', key, true);
  draw();
  document.body.appendChild(ovl);
}
/* Οποιοδήποτε στοιχείο με data-fview="url" ανοίγει την προβολή· τα αδέρφια με το ίδιο
   data-fgroup γίνονται η σειρά ←/→. Και εικόνες μέσα σε κείμενο (επικολλημένες). */
window.cnpFileKind = cnpFileKind;
window.cnpViewFile = cnpViewFile;
document.addEventListener('click', async e => {
  /* ✕ σε συνημμένο της συζήτησης — μόνο στον αποστολέα (και ο server το ελέγχει). */
  const xd = e.target.closest && e.target.closest('[data-thfdel]');
  if (xd) {
    e.preventDefault(); e.stopPropagation();
    if (!await cnpConfirm('Διαγραφή αρχείου;', {danger: true})) { return; }
    try { await api('file_delete', {id: +xd.dataset.thfdel}); } catch (er) { toast((er && er.message) || 'Δεν διαγράφηκε', true); return; }
    const w = xd.closest('.th-file-w'); if (w) { w.remove(); }
    toast('Διαγράφηκε');
    return;
  }
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) { return; }
  let el = e.target.closest && e.target.closest('[data-fview]');
  if (!el) {
    const img = e.target.closest && e.target.closest('.th-body img, .act-body img, .rte-view img, .tk-descr img');
    if (img && /a=file_get/.test(img.getAttribute('src') || '')) {
      e.preventDefault();
      cnpViewFile([{url: img.getAttribute('src'), name: img.getAttribute('alt') || 'εικόνα', mime: 'image/png'}], 0);
    }
    return;
  }
  if (cnpFileKind(el.dataset.fname, el.dataset.fmime) === 'other') { return; }   // μη προβλέψιμο → κανονική λήψη/άνοιγμα
  e.preventDefault();
  const g = el.dataset.fgroup;
  const all = g ? [...document.querySelectorAll('[data-fview][data-fgroup="' + CSS.escape(g) + '"]')] : [el];
  const seen = new Set(), list = [];
  let at = 0;
  all.forEach(x => {
    if (seen.has(x.dataset.fview)) { if (x === el) { at = list.findIndex(y => y.url === x.dataset.fview); } return; }
    seen.add(x.dataset.fview);
    if (x === el) { at = list.length; }
    list.push({url: x.dataset.fview, name: x.dataset.fname || '', mime: x.dataset.fmime || ''});
  });
  cnpViewFile(list, at);
});

/* ── Ημερολόγιο (16/10/2026) ───────────────────────────────────────────────
   Σε υπολογιστή (ποντίκι) το ημερολόγιο του browser βγαίνει στη γλώσσα του
   browser (mm/dd/yyyy) και ανοιχτόχρωμο στο σκούρο θέμα. Το αντικαθιστούμε με
   δικό μας: ηη/μμ/εεεε, Δευτέρα πρώτη, «Σήμερα», πληκτρολόγηση. Το input μένει
   ΤΟ ΙΔΙΟ (τιμή ISO, ίδια events) — κανένας άλλος κώδικας δεν αλλάζει.
   Στο κινητό μένει η ρόδα του συστήματος (είναι καλύτερη εκεί). */
const CNP_CAL_FINE = window.matchMedia && matchMedia('(pointer: fine)').matches;
const cnpIsoLocal = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
/* «ηη/μμ/εεεε» (και 1/2/26, 01.02.2026, 1-2-2026) → ISO ή null */
function cnpParseDmy(s) {
  const m = String(s || '').trim().match(/^(\d{1,2})[\/.\-\s](\d{1,2})[\/.\-\s](\d{2}|\d{4})$/);
  if (!m) { return null; }
  const y = m[3].length === 2 ? 2000 + +m[3] : +m[3], mo = +m[2], d = +m[1];
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d ? cnpIsoLocal(dt) : null;
}
let cnpCalBox = null;
function cnpCalClose() { if (cnpCalBox) { cnpCalBox._done && cnpCalBox._done(); cnpCalBox.remove(); cnpCalBox = null; } }
function cnpCalOpen(inp) {
  cnpCalClose();
  const MON = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];
  const box = document.createElement('div');
  box.className = 'cnp-dpop';   // ΟΧΙ cnp-cal: είναι η κλάση του πλέγματος μήνα στο Ημερολόγιο (12/11/2026)
  box.style.zIndex = cnpTopZ() + 20;
  const pick = iso => {
    if (iso && inp.min && iso < inp.min) { return; }
    if (iso && inp.max && iso > inp.max) { return; }
    inp.value = iso || '';
    inp.dispatchEvent(new Event('input', {bubbles: true}));
    inp.dispatchEvent(new Event('change', {bubbles: true}));
    cnpCalClose(); inp.focus();
  };
  const now = cnpIsoLocal(new Date());
  let view = new Date(((inp.value || now) + 'T12:00:00'));
  const draw = () => {
    const y = view.getFullYear(), mo = view.getMonth();
    const first = new Date(y, mo, 1), off = (first.getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate();
    let cells = '';
    for (let i = 0; i < off; i++) { cells += '<span></span>'; }
    for (let d = 1; d <= days; d++) {
      const iso = cnpIsoLocal(new Date(y, mo, d));
      const out = (inp.min && iso < inp.min) || (inp.max && iso > inp.max);
      cells += `<button type="button" data-d="${iso}" class="${iso === inp.value ? 'on' : ''}${iso === now ? ' now' : ''}"${out ? ' disabled' : ''}>${d}</button>`;
    }
    box.innerHTML = `<div class="cnp-cal-h"><button type="button" data-m="-1" aria-label="Προηγούμενος μήνας">‹</button>
        <b>${MON[mo]} ${y}</b><button type="button" data-m="1" aria-label="Επόμενος μήνας">›</button></div>
      <input class="inp cnp-cal-in" placeholder="ηη/μμ/εεεε" value="${inp.value ? dFull(inp.value) : ''}" aria-label="Ημερομηνία (ηη/μμ/εεεε)">
      <div class="cnp-cal-w">${['Δε', 'Τρ', 'Τε', 'Πε', 'Πα', 'Σα', 'Κυ'].map(x => `<span>${x}</span>`).join('')}</div>
      <div class="cnp-cal-g">${cells}</div>
      <div class="cnp-cal-f"><button type="button" class="btn btn-sm btn-o" data-t="today">Σήμερα</button>
        ${inp.required ? '' : '<button type="button" class="btn btn-sm btn-o" data-t="clear">Καθαρισμός</button>'}</div>`;
    const ti = box.querySelector('.cnp-cal-in');
    ti.onkeydown = e => {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); const v = cnpParseDmy(ti.value); if (v) { pick(v); } else { ti.classList.add('gd-err'); } }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cnpCalClose(); inp.focus(); }
    };
    ti.oninput = () => { const v = cnpParseDmy(ti.value); ti.classList.remove('gd-err'); if (v) { view = new Date(v + 'T12:00:00'); const keep = ti.value; draw(); const t2 = box.querySelector('.cnp-cal-in'); t2.value = keep; t2.focus(); } };
  };
  box.addEventListener('mousedown', e => { if (!e.target.closest('input')) { e.preventDefault(); } });
  box.addEventListener('click', e => {
    const m = e.target.closest('[data-m]'); if (m) { view = new Date(view.getFullYear(), view.getMonth() + +m.dataset.m, 1, 12); draw(); return; }
    const d = e.target.closest('[data-d]'); if (d && !d.disabled) { pick(d.dataset.d); return; }
    const t = e.target.closest('[data-t]'); if (t) { pick(t.dataset.t === 'today' ? now : ''); }
  });
  draw();
  document.body.appendChild(box);
  const r = inp.getBoundingClientRect(), bh = box.offsetHeight, bw = box.offsetWidth;
  box.style.left = Math.max(8, Math.min(r.left, innerWidth - bw - 8)) + 'px';
  box.style.top = (r.bottom + bh + 8 > innerHeight && r.top - bh - 6 > 0 ? r.top - bh - 6 : r.bottom + 6) + 'px';
  const away = e => { if (!box.contains(e.target) && e.target !== inp) { cnpCalClose(); } };
  const esc = e => { if (e.key === 'Escape' && cnpCalBox) { e.stopPropagation(); e.preventDefault(); cnpCalClose(); inp.focus(); } };
  setTimeout(() => document.addEventListener('mousedown', away, true), 0);
  document.addEventListener('keydown', esc, true);
  box._done = () => { document.removeEventListener('mousedown', away, true); document.removeEventListener('keydown', esc, true); };
  cnpCalBox = box;
  setTimeout(() => { const ti = box.querySelector('.cnp-cal-in'); if (ti) { ti.focus(); ti.select(); } }, 0);
}
if (CNP_CAL_FINE) {
  document.addEventListener('click', e => {
    const inp = e.target.closest && e.target.closest('.cnp-dw > input[type=date]');
    if (!inp || inp.disabled || inp.readOnly) { return; }
    e.preventDefault(); cnpCalOpen(inp);
  }, true);
  document.addEventListener('keydown', e => {
    const inp = e.target;
    if (!inp || !inp.matches || !inp.matches('.cnp-dw > input[type=date]') || inp.disabled || inp.readOnly) { return; }
    if (e.key === 'Enter' && e.target.closest('[data-cnp-dlg]')) { return; }        // στον διάλογο το Enter = «Συνέχεια»
    if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 'Enter' || /^\d$/.test(e.key)) {
      e.preventDefault(); cnpCalOpen(inp);
      if (/^\d$/.test(e.key)) { setTimeout(() => { const ti = cnpCalBox && cnpCalBox.querySelector('.cnp-cal-in'); if (ti) { ti.value = e.key; } }, 1); }
    }
  }, true);
  document.documentElement.classList.add('cnp-cal-fine');
}

function setTop(t, sub) {
  /* Ο υπότιτλος έτρωγε τη μισή μπάρα (21/9/2026): έμεινε μόνο ως επεξήγηση στον τίτλο, ώστε η
     αναζήτηση και οι δείκτες να πιάνουν από αριστερά όλο τον χώρο. */
  const el = $('#topTitle');
  el.textContent = t;
  el.title = sub || '';
  $('#topSub').textContent = '';
}
/* Κινητό: η γραμμή φίλτρων (.fbar) έπιανε 3-4 σειρές. Μένει η αναζήτηση + κουμπί «Φίλτρα» που
   ανοίγει τα υπόλοιπα. Δένεται αυτόματα σε κάθε οθόνη που τη σχεδιάζει (MutationObserver). */
function cnpFbarMobile() {
  if (!matchMedia('(max-width:768px)').matches) { return; }
  document.querySelectorAll('#content .fbar:not([data-mob])').forEach(bar => {
    bar.dataset.mob = '1';
    const kids = [...bar.children].filter(el => !el.classList.contains('fbar-sp'));
    if (kids.length < 3) { return; }
    const first = kids[0];
    const rest = kids.slice(1);
    const go2 = rest.find(el => el.classList.contains('fchip-go'));
    const active = rest.filter(el => el.classList.contains('on') || (el.querySelector && el.querySelector('.fchip.on, .on'))).length;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'fchip fbar-toggle'; btn.innerHTML = I.funnel + ' Φίλτρα' + (active ? ' <b>' + active + '</b>' : '');
    first.after(btn);
    rest.forEach(el => { if (el !== go2) { el.classList.add('fbar-hide'); } });
    /* Η προβολή μένει όπως την άφησε ο χρήστης (10/12/2026): αλλαγή φίλτρου ξαναζωγραφίζει την οθόνη
       και το πάνελ έκλεινε στη μέση της δουλειάς. Θυμάται «ανοιχτό» ανά οθόνη. */
    const uk = 'fbar:' + (location.hash || '#/').replace(/\d+/g, '#').split('?')[0];
    if (cnpUiGet(uk)) { bar.classList.add('open'); btn.classList.add('on'); }
    btn.onclick = () => { const open = bar.classList.toggle('open'); btn.classList.toggle('on', open); cnpUiSet(uk, open ? 1 : null); };
  });
}
new MutationObserver(() => cnpFbarMobile()).observe(document.body, {childList: true, subtree: true});
/* 📌 Καρφιτσωμένα views στο μενού (16/10/2026) — «#/list/v12» ανοίγει το συγκεκριμένο view. */
function cnpPinArg(k) { return String(k || '').replace(':', ''); }
function cnpRenderPins() {
  const box = document.getElementById('snavPins'); if (!box) { return; }
  const can = (S.boot.me && (S.boot.me.full || (S.boot.me.caps || []).includes('projects.board') || (S.boot.me.areas || []).includes('projects')));
  const pins = (S.boot.viewPins || []).filter(p => p.menu);
  box.hidden = !pins.length || !can;
  box.innerHTML = pins.length ? `<button class="sgroup" data-grptoggle="📌 Τα views μου" title="Τα καρφιτσωμένα views σου — καρφίτσωμα από τη Λίστα tasks (📌)"><span class="sgroup-t">📌 Τα views μου</span></button>
    <div class="snav-items">${pins.map(p => `<a class="sitem spin" href="#/list/${esc(cnpPinArg(p.k))}" data-nav="list" data-navarg="${esc(cnpPinArg(p.k))}" title="${esc(p.label)}">${I.list}<span>${esc(p.label)}</span></a>`).join('')}</div>` : '';
  box.querySelectorAll('.spin').forEach(b => b.onclick = e => {
    if (cnpNewTabClick(e)) { return; }
    e.preventDefault();
    const sh = document.querySelector('.shell'); if (sh) { sh.classList.remove('nav-open'); }
    if (S.view === 'list' && window.R && window.R.list) { S.viewArg = b.dataset.navarg; location.hash = '#/list/' + b.dataset.navarg; window.R.list(b.dataset.navarg); }
    else { go('list', b.dataset.navarg); }
    box.querySelectorAll('.spin').forEach(x => x.classList.toggle('on', x === b));
  });
}
/** Κλικ που ο browser πρέπει να ανοίξει ΜΟΝΟΣ του σε νέα καρτέλα/παράθυρο (Ctrl/⌘/Shift/μεσαίο). */
function cnpNewTabClick(e) { return !!(e && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || (e.button !== undefined && e.button !== 0))); }
/** Πλοήγηση σε εξέλιξη (05/11/2026): `const stale = cnpNavGuard(); … await …; if (stale()) { return; }`
    Το #content είναι ήδη φυλαγμένο από το go(). Αυτό χρειάζεται μόνο ό,τι μια οθόνη κάνει ΕΚΤΟΣ
    #content μετά από await (τίτλος, πλήκτρα, στήσιμο χρονομέτρων). */
function cnpNavGuard() { const n = S.navSeq; return () => n !== S.navSeq; }
/** Οθόνη που δεν υπάρχει (παλιός σύνδεσμος): καταλήγει στη «Η μέρα μου», αλλά το ΛΕΕΙ (05/11/2026). */
function cnpNoView(view) {
  if (view === 'leave' || view === 'myleave') {   // καταργημένο κύκλωμα· δεν είναι σφάλμα του χρήστη
    toastDo('Οι άδειες δεν καταχωρούνται πια εδώ· απουσία = σήμανση «Άδεια» στο Ημερολόγιο.', [], 6000);
  } else { toast('Η οθόνη «' + view + '» δεν υπάρχει — σε πήγαμε στη «Η μέρα μου»', true); }
}
function go(view, arg) {
  if (!(window.R && window.R[view])) { cnpNoView(view); view = 'myday'; arg = undefined; }
  /* ΜΙΑ ΠΛΟΗΓΗΣΗ, ΜΙΑ ΟΘΟΝΗ (05/11/2026). Κάθε οθόνη κρατά το $('#content'), περιμένει τα δεδομένα
     και μετά γράφει — αν στο μεταξύ πήγες αλλού, η αργή παλιά οθόνη ζωγράφιζε ΠΑΝΩ στην τωρινή.
     Κάθε πλοήγηση βάζει ΝΕΟ #content (ίδια id/κλάσεις, με μεταφορά των παιδιών ώστε να μη
     «αναβοσβήνει»)· ό,τι κρατά το παλιό γράφει σε αποκομμένο στοιχείο και δεν φαίνεται πουθενά. */
  S.navSeq = (S.navSeq || 0) + 1;
  const navSeq = S.navSeq;
  if (CNP_KB) { CNP_KB.destroy(); }   // τα πλήκτρα μιας οθόνης τελειώνουν μαζί της (το «n» έμενε ενεργό παντού)
  if (view !== 'list' && view !== 'feed') { document.querySelectorAll('.lv-side').forEach(x => x.remove()); document.body.classList.remove('lv-side-on'); }
  S.view = view;
  S.viewArg = arg ? String(arg) : '';
  location.hash = '#/' + view + (arg ? '/' + arg : '');
  $$('.sitem').forEach(b => b.classList.toggle('on', b.dataset.nav === view));
  $$('#tabBar [data-tab]').forEach(b => {
    const on = b.dataset.tab === view;
    b.classList.toggle('on', on);
    if (on && matchMedia('(max-width:768px)').matches) {   // φέρε το ενεργό tab στο κέντρο
      try { b.scrollIntoView({inline: 'center', block: 'nearest', behavior: 'smooth'}); } catch (e) { }
    }
  });
  document.body.classList.remove('detail-open');   // νέα οθόνη → επαναφορά tab bar
  const c0 = $('#content'), c = c0.cloneNode(false);
  c0.replaceWith(c);
  while (c0.firstChild) { c.appendChild(c0.firstChild); }
  c.classList.remove('enter'); void c.offsetWidth; c.classList.add('enter');
  c.scrollTop = 0;   // νέα οθόνη → ξεκίνα από την κορυφή (όπως σε native app)
  /* Deep link ή bookmark σε οθόνη χωρίς δικαίωμα: δείξε καθαρό μήνυμα αντί να
     σκάσει ανεπιτήρητο σφάλμα. */
  try {
    const r = ((window.R && window.R[view]) || vMyDay)(arg);
    if (r && typeof r.catch === 'function') {
      r.catch(err => {
        if (navSeq !== S.navSeq) { return; }   // το σφάλμα αφορά οθόνη που άφησες (05/11/2026)
        c.innerHTML = cnpDenied(err);
      });
    }
  } catch (e) {
    if (navSeq === S.navSeq) { c.innerHTML = `<div class="empty"><div class="big">⚠️</div>Κάτι πήγε στραβά.</div>`; }
  }
  if (typeof loadTopStats === 'function') { loadTopStats(); }
}
window.R = window.R || {};
Object.assign(window.R, {get board() { return vBoard; }, get myday() { return vMyDay; },
  get crm() { return vCrm; }, get kpi() { return vKpi; }});

/* ───────── generic pointer drag&drop ───────── */
function dnd(cardSel, colSel, onDrop, onClick) {
  /* ΜΙΑ φορά ανά selector (5/10/2026): καλούνταν σε κάθε ανανέωση του board και κάθε
     φορά πρόσθετε νέους document listeners — μετά από Ν ανανεώσεις, ένα σύρσιμο
     έστελνε την ίδια αλλαγή Ν φορές. Τώρα στο ξανακάλεσμα αλλάζουν μόνο οι callbacks. */
  window._cnpDnd = window._cnpDnd || {};
  if (window._cnpDnd[cardSel]) { Object.assign(window._cnpDnd[cardSel], {colSel, onDrop, onClick}); return; }
  const cb = window._cnpDnd[cardSel] = {colSel, onDrop, onClick};
  onDrop = (...a) => cb.onDrop(...a);
  onClick = cb.onClick ? (...a) => cb.onClick && cb.onClick(...a) : onClick;
  let down = null, ghost = null, dragEl = null;
  document.addEventListener('pointerdown', e => {
    const c = e.target.closest(cardSel); if (!c || e.button !== 0) return;
    if (e.target.closest('input,button,select,a,textarea')) return;
    down = {x: e.clientX, y: e.clientY, el: c};
  });
  document.addEventListener('pointermove', e => {
    if (!down) return;
    if (!ghost && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) {
      dragEl = down.el; dragEl.classList.add('drag');
      ghost = dragEl.cloneNode(true); ghost.classList.add('ghost'); ghost.classList.remove('drag');
      document.body.appendChild(ghost);
    }
    if (ghost) {
      ghost.style.left = (e.clientX - 120) + 'px'; ghost.style.top = (e.clientY - 20) + 'px';
      $$(colSel).forEach(col => col.classList.toggle('over', col.contains(document.elementFromPoint(e.clientX, e.clientY))));
    }
  });
  document.addEventListener('pointerup', e => {
    if (!down) return;
    const wasDrag = !!ghost;
    if (ghost) {
      ghost.remove(); ghost = null;
      const col = $$(colSel).find(c => c.classList.contains('over'));
      $$(colSel).forEach(c => c.classList.remove('over'));
      dragEl.classList.remove('drag');
      if (col && !col.contains(dragEl)) onDrop(dragEl, col);
      dragEl = null;
    } else if (onClick) onClick(down.el);
    down = null;
  });
}

/* ═════════ BOARD ═════════ */
/**
 * Ξαναδιαβάζει τη λίστα έργων από τον server.
 *
 * Η `S.boot.projects` φορτώνεται ΜΙΑ φορά, όταν ανοίγει η σελίδα. Έργο που
 * δημιουργήθηκε μετά — ή που μόλις σου δόθηκε πρόσβαση — δεν υπάρχει σε αυτήν,
 * και μια ανοιχτή καρτέλα δεν το μαθαίνει ποτέ μόνη της.
 */
/* 📁 ΜΕΤΑΦΟΡΑ ΣΕ ΕΡΓΟ — μία ή πολλές εργασίες, σε υπάρχον ή ΝΕΟ έργο (11/12/2026).
   Π.χ. 4-5 εργασίες για την παραγγελιοληψία → «➕ Νέο έργο» → όλες μέσα, με τις υποεργασίες τους.
   Κοινό για την καρτέλα εργασίας και τη Λίστα (επιλογή ☑). ctx: {cur, curName, client, clientName, dept}.
   Επιστρέφει το αποτέλεσμα του server ή null αν ακυρώθηκε. */
async function cnpMoveToProject(ids, ctx) {
  ctx = ctx || {};
  ids = (ids || []).map(Number).filter(Boolean);
  if (!ids.length) { return null; }
  if (!S.boot.projects.length) { await cnpRefreshProjects(); }
  const many = ids.length > 1, cur = +ctx.cur || 0;
  const canNew = cnpCan('projects.portfolio.edit');
  const inter = S.boot.projects.filter(p => !p.client), cli = S.boot.projects.filter(p => p.client);
  /* Πρώτα τα έργα του ίδιου πελάτη — εκεί καταλήγει συνήθως μια εργασία πελάτη. */
  const same = ctx.client ? cli.filter(p => +p.client === +ctx.client) : [];
  const rest = cli.filter(p => !same.includes(p));
  const opt = p => `<option value="${p.id}"${p.id === cur ? ' selected' : ''}>${esc(p.name)}${p.clientName ? ' — ' + esc(p.clientName) : ''}</option>`;
  const depts = S.boot.depts || [];
  const html = [
    `<div style="margin-bottom:10px">${many ? '<b>' + ids.length + ' εργασίες</b> θα μεταφερθούν.' : (cur ? 'Τώρα: <b>' + esc(ctx.curName || '') + '</b>.' : 'Τώρα δεν ανήκει σε έργο.')} Ο χρόνος, η συζήτηση και το ιστορικό μένουν — αλλάζει μόνο πού κρέμεται.</div>`,
    `<select class="inp" id="pjMoveSel" data-combo style="width:100%">`,
    canNew ? `<option value="new">➕ Νέο έργο…</option>` : '',
    `<option value="0"${cur || many ? '' : ' selected'}>— Χωρίς έργο (μόνο department) —</option>`,
    same.length ? `<optgroup label="Έργα του ${esc(ctx.clientName || 'πελάτη')}">${same.map(opt).join('')}</optgroup>` : '',
    inter.length ? `<optgroup label="Εσωτερικά / R&amp;D">${inter.map(opt).join('')}</optgroup>` : '',
    rest.length ? `<optgroup label="Έργα πελατών">${rest.map(opt).join('')}</optgroup>` : '',
    `</select>`,
    canNew ? `<div id="pjNewBox" hidden style="margin-top:10px;padding:10px;border:1px solid var(--line);border-radius:10px">`
      + `<label class="lbl">Όνομα νέου έργου</label><input class="inp" id="pjNewName" maxlength="120" placeholder="π.χ. Παραγγελιοληψία PharmacyOne" style="width:100%">`
      + `<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><select class="inp" id="pjNewKind" style="flex:1;min-width:150px">`
      + (ctx.client ? `<option value="client">Έργο πελάτη — ${esc(ctx.clientName || '')}</option>` : '')
      + `<option value="internal">Εσωτερικό / R&amp;D (χωρίς πελάτη)</option></select>`
      + `<select class="inp" id="pjNewDept" style="flex:1;min-width:150px"><option value="0">— τμήμα —</option>${depts.map(d => `<option value="${d.id}"${+d.id === +ctx.dept ? ' selected' : ''}>${esc(d.name)}</option>`).join('')}</select></div>`
      + (ctx.client || !many ? '' : `<div class="mut" style="font-size:11px;margin-top:5px">Οι εργασίες είναι διαφορετικών πελατών (ή χωρίς πελάτη) — γι' αυτό μόνο εσωτερικό έργο. Για έργο πελάτη, φτιάξ' το από τα Έργα.</div>`)
      + `</div>` : '',
    many ? `<label style="display:flex;gap:7px;align-items:center;margin-top:10px;font-size:12.5px"><input type="checkbox" id="pjMoveSubs" checked> μαζί με τις υποεργασίες τους</label>` : '',
  ].join('');
  const dlg = cnpDialog({title: many ? '📁 Μεταφορά σε έργο' : 'Σε ποιο έργο ανήκει;', body: html, ok: 'Μεταφορά', cancel: 'Άκυρο'});
  /* Κράτα τα στοιχεία ΤΩΡΑ: ο διάλογος τα βγάζει από τη σελίδα πριν επιστρέψει. */
  const sel = document.getElementById('pjMoveSel'), box = document.getElementById('pjNewBox');
  const nm = document.getElementById('pjNewName'), kd = document.getElementById('pjNewKind'), dp = document.getElementById('pjNewDept');
  const subs = document.getElementById('pjMoveSubs');
  if (sel && many && !cur) { sel.value = canNew ? 'new' : '0'; }
  const sync = () => { if (box) { box.hidden = sel.value !== 'new'; if (!box.hidden && nm) { setTimeout(() => nm.focus(), 0); } } };
  if (sel) { sel.addEventListener('change', sync); cnpCombo(sel); sync(); }
  if (!await dlg || !sel) { return null; }
  let pid = sel.value === 'new' ? 'new' : +sel.value;
  if (pid === 'new') {
    const name = (nm.value || '').trim(), kind = kd.value, dept = +dp.value || 0;
    if (!name) { toast('Γράψε όνομα για το νέο έργο', true); return null; }
    if (!dept) { toast('Διάλεξε τμήμα για το νέο έργο', true); return null; }
    const pr = await api('save_project', {id: 0, name, kind, client: kind === 'client' ? +ctx.client : 0, dept, visible: false}).catch(e => ({err: e.message}));
    if (!pr || pr.err || !pr.id) { toast((pr && pr.err) || 'Το έργο δεν δημιουργήθηκε', true); return null; }
    pid = +pr.id;
    await cnpRefreshProjects();
  }
  if (!many && pid === cur) { return null; }
  const r = await api('task_project_bulk', {tasks: ids, project: pid, subs: subs && subs.checked ? 1 : 0}).catch(e => ({err: e.message}));
  if (!r || r.err) { toast((r && r.err) || 'Η μεταφορά απέτυχε', true); return null; }
  const sk = r.skipped || [];
  if (!r.moved.length && sk.length) { toast('Δεν μεταφέρθηκε: ' + sk.map(x => '#' + x.id + ' ' + x.why).join(' · '), true); return r; }
  toast('📁 ' + r.name + ' · ' + r.moved.length + (r.moved.length === 1 ? ' εργασία' : ' εργασίες')
    + (sk.length ? ' · ' + sk.length + ' όχι (' + sk.slice(0, 3).map(x => '#' + x.id + ' ' + x.why).join(', ') + (sk.length > 3 ? '…' : '') + ')' : ''), !!sk.length);
  return r;
}

async function cnpRefreshProjects() {
  try {
    const b = await api('boot');
    if (b && Array.isArray(b.projects)) {
      S.boot.projects = b.projects;
      if (Array.isArray(b.statuses)) { S.boot.statuses = b.statuses; }
      if (Array.isArray(b.types)) { S.boot.types = b.types; }
      return true;
    }
  } catch (e) { }
  return false;
}

async function vBoard(arg) {
  if (arg) S.project = +arg;
  const known = () => S.boot.projects.some(p => p.id === +S.project);
  /* ΖΗΤΗΘΗΚΕ ΣΥΓΚΕΚΡΙΜΕΝΟ ΕΡΓΟ ΠΟΥ ΔΕΝ ΞΕΡΟΥΜΕ.
     Πριν, εδώ έπεφτε σιωπηλά στο ΠΡΩΤΟ έργο της λίστας: το URL έλεγε «/board/128»
     και η οθόνη έδειχνε το board ΑΛΛΟΥ ΠΕΛΑΤΗ, χωρίς καμία ένδειξη. Συνέβαινε σε
     κάθε έργο που φτιάχτηκε αφότου άνοιξε η καρτέλα. Τώρα πρώτα ρωτάμε τον server,
     και αν πάλι δεν υπάρχει το λέμε — δεν ανοίγουμε ξένο έργο. */
  if (arg && S.project && !known()) { const stale = cnpNavGuard(); await cnpRefreshProjects(); if (stale()) { return; } }
  if (arg && S.project && !known()) {
    setTop('Board', 'Πού βρίσκεται κάθε εργασία του έργου');
    $('#content').innerHTML = `<div class="empty"><div class="big">${I.lock}</div>
      <b style="color:var(--ink);font-size:15px">Αυτό το έργο δεν είναι διαθέσιμο</b>
      <div class="mut" style="font-size:12.5px;margin-top:8px;max-width:440px;margin-inline:auto;line-height:1.7">
        Το έργο #${esc(String(+S.project))} είτε διαγράφηκε είτε δεν σου έχει δοθεί πρόσβαση.
        Δες τα δικά σου στο <a href="#/projects">Χαρτοφυλάκιο</a>.</div></div>`;
    S.project = 0;
    return;
  }
  /* Χωρίς ρητό id (σκέτο #/board): η πτώση στο πρώτο έργο είναι λογική. */
  if (S.project && !known()) { S.project = 0; }
  if (!S.project && S.boot.projects[0]) S.project = S.boot.projects[0].id;
  setTop('Board', 'Πού βρίσκεται κάθε εργασία του έργου');
  const c = $('#content');
  if (!S.boot.projects.length) {
    c.innerHTML = `<div class="empty"><div class="big">${I.folder}</div>Δεν έχεις πρόσβαση σε κανένα έργο.
      <div class="mut" style="font-size:12.5px;margin-top:8px;max-width:460px;margin-inline:auto;line-height:1.7">
        Το board δείχνει έργα πελατών. Οι εργασίες που δεν ανήκουν σε έργο (π.χ. από tickets)
        βρίσκονται στα <a href="#/units">Departments</a> και στη <a href="#/list">Λίστα tasks</a>.</div></div>`;
    return;
  }
  cnpPut(c, `<div style="display:flex;gap:10px;margin-bottom:16px;align-items:center">
    <select class="inp" id="projSel" style="max-width:340px">
      ${S.boot.projects.map(p => `<option value="${p.id}" ${p.id === S.project ? 'selected' : ''}>${esc(p.name)}${p.clientName ? ' — ' + esc(p.clientName) : ''}</option>`).join('')}
    </select><div style="flex:1"></div></div>
    <div id="kbHead" data-async></div>
    <div class="kb" id="kb" data-async>${S.boot.statuses.map(() => '<div class="skel" style="flex:1;min-height:300px"></div>').join('')}</div>`);
  $('#projSel').onchange = e => { S.project = +e.target.value; vBoard(); };
  const d = await api('board&project=' + S.project);
  const kb = $('#kb'); if (!kb) return;
  if (d.meta) { boardHead(d.meta); }
  /* Γραμμή chips με ΟΛΕΣ τις στήλες (και μετρητές) που πηδά στη στήλη — αρχικά μόνο
     για κινητό (21/9/2026: οι στήλες είναι 84vw, το «Backlog» άδειο έπιανε όλη την
     οθόνη). Τώρα ΠΑΝΤΟΤΕ, και σε desktop (28/9/2026): με 13 καταστάσεις και στήλες
     ~280px χωράνε μόνο ~6 πριν χρειαστεί οριζόντιο scroll, χωρίς καμία ένδειξη ότι
     υπάρχουν κι άλλες — ο χρήστης έβλεπε 6/13 καταστάσεις νομίζοντας ότι είναι όλες. */
  /* Αθόρυβη ανανέωση: η μπάρα στηλών ενημερώνεται στη θέση της (όχι σβήσιμο/ξαναφτιάξιμο). */
  let navOld = $('#kbMobNav');
  if (navOld && !window._cnpSilent) { navOld.remove(); navOld = null; }
  {
    const nav = navOld || document.createElement('div'); nav.id = 'kbMobNav'; nav.className = 'kb-mobnav';
    cnpPut(nav, d.columns.map(col => { const st = statusOf(col.status); return `<button type="button" data-kbjump="${st.id}" style="--c:${st.color}">${esc(st.title)} <b>${col.tasks.length}</b></button>`; }).join(''));
    if (!navOld) { kb.before(nav); }
    const jump = id => { const colEl = kb.querySelector('.kb-col[data-status="' + id + '"]'); if (!colEl) return; kb.scrollTo({left: colEl.offsetLeft - 8, behavior: 'smooth'}); nav.querySelectorAll('[data-kbjump]').forEach(b => b.classList.toggle('on', +b.dataset.kbjump === +id)); };
    nav.querySelectorAll('[data-kbjump]').forEach(b => b.onclick = () => jump(+b.dataset.kbjump));
    const firstFull = d.columns.find(c => c.tasks.length) || d.columns[0];
    if (!window._cnpSilent) { setTimeout(() => { if (firstFull) jump(statusOf(firstFull.status).id); }, 60); }   // η αθόρυβη ανανέωση δεν μετακινεί τη θέση σου
    if (!kb._navWired) kb._navWired = 1, kb.addEventListener('scroll', () => { let best = null, bd = 1e9; kb.querySelectorAll('.kb-col').forEach(c => { const dd = Math.abs(c.offsetLeft - kb.scrollLeft); if (dd < bd) { bd = dd; best = c; } }); if (best) nav.querySelectorAll('[data-kbjump]').forEach(b => b.classList.toggle('on', b.dataset.kbjump === best.dataset.status)); }, {passive: true});
  }
  const kbHtml = d.columns.map(col => {
    const st = statusOf(col.status);
    return `<div class="kb-col" data-status="${st.id}">
      <div class="kb-h" style="border-color:${st.color}">${esc(st.title)}<span class="kb-n">${col.tasks.length}</span></div>
      <div class="kb-cards">${col.tasks.map(cardHtml).join('')}</div>
      <div class="kb-add"><input placeholder="+ Νέο task… (Enter)" data-status="${st.id}">
        ${(S.boot.depts || []).length ? `<select class="kb-add-u" title="Department στο οποίο θα ανήκει">
          <option value="">department: αυτόματα</option>
          ${S.boot.depts.map(u => `<option value="${u.id}">${esc(u.name)}</option>`).join('')}</select>` : ''}</div>
    </div>`;
  }).join('');
  cnpPut(kb, kbHtml);
  /* Νέα εργασία κατευθείαν στη στήλη. Το department το διαλέγεις εδώ: σε έργο
     πελάτη δεν υπάρχει τι να κληρονομήσει, οπότε αλλιώς θα έμενε αζήτητη. */
  $$('.kb-add', kb).forEach(box => {
    const inp = box.querySelector('input'), sel = box.querySelector('select');
    inp.onkeydown = async e => {
      if (e.key !== 'Enter' || !inp.value.trim()) return;
      const r = await api('quick_task', {project: S.project, status: +inp.dataset.status,
        dept: sel ? +sel.value || 0 : 0, title: inp.value.trim()});
      if (r.ok) { toast('Δημιουργήθηκε'); cnpReRender(); }
    };
  });
}
/* Διάλογος ολοκλήρωσης: δυο λόγια για το πώς έκλεισε η εργασία.
   Επιστρέφει το κείμενο (μπορεί και κενό) ή null αν ακυρώθηκε. */
const askDone = title => cnpDialog({
  title: '✔ Ολοκλήρωση',
  body: title || '',
  input: '', rows: 3, max: 500,
  placeholder: 'π.χ. Έγινε ρύθμιση DNS και επιβεβαιώθηκε με τον πελάτη',
  hint: 'Προαιρετικό — Ctrl+Enter για γρήγορο κλείσιμο',
  ok: 'Ολοκλήρωση', cancel: 'Άκυρο',
});

/* Κεφαλίδα έργου: ΣΕ ΠΟΙΟΝ παραδίδεται και ΠΟΙΑ ΤΜΗΜΑΤΑ το κρατάνε πίσω.
   Χωρίς αυτό, το board είναι μια στοίβα εργασιών χωρίς παραλήπτη. */
function boardHead(m) {
  const h = $('#kbHead'); if (!h) return;
  const uOf = id => (S.boot.depts || []).find(u => u.id === id);
  const tot = m.deptSplit.reduce((a, x) => a + x.total, 0);
  const dn = m.deptSplit.reduce((a, x) => a + x.done, 0);
  const chips = m.deptSplit.map(x => {
    const u = uOf(x.dept);
    const left = x.total - x.done;
    return `<a class="us-chip ${left ? (x.late ? 'late' : '') : 'done'}"
      href="${u ? '#/unit/' + u.id : 'javascript:'}"
      title="${u ? esc(u.name) : 'Χωρίς department'}: ${x.done}/${x.total} ολοκληρωμένες${x.late ? ' — ' + x.late + ' εκπρόθεσμες' : ''}">
      <i style="background:${u ? u.color : '#8595ac'}">${esc(u ? u.icon : '?')}</i>
      ${esc(u ? u.name : 'Χωρίς department')} <b>${x.done}/${x.total}</b>
      ${x.late ? `<span class="pill pill-bad" style="padding:0 5px">${x.late}</span>` : ''}</a>`;
  }).join('');
  cnpPut(h, `<div class="card" style="margin-bottom:14px"><div class="card-b" style="padding:11px 15px;display:flex;flex-direction:column;gap:9px">
    <div style="display:flex;align-items:center;gap:9px;flex-wrap:wrap">
      ${m.clientId
        ? `<a class="pill pill-info" href="#/client360/${m.clientId}" title="Καρτέλα πελάτη">${I.user} ${esc(m.client)}</a>`
        : '<span class="pill pill-mut">Λειτουργικό project — χωρίς πελάτη</span>'}
      ${m.manager ? `<span class="pill pill-mut">Υπεύθυνος: ${esc(m.manager)}</span>` : ''}
      ${m.due ? `<span class="pill ${m.due < today() && m.pstatus !== 'done' ? 'pill-bad' : 'pill-mut'}">${I.cal} Παράδοση ${dShort(m.due)}</span>` : ''}
      <span style="flex:1"></span>
      ${m.clientId && m.canEdit ? `<button class="btn btn-sm btn-o" id="kbAssign" title="Ανάθεση δικών μας προϊόντων/modules σε αυτό το έργο">${I.box} Ανάθεση προϊόντων</button>` : ''}
      <b style="font-variant-numeric:tabular-nums">${dn}/${tot}</b><small class="mut">εργασίες</small>
    </div>
    ${(m.modules || []).length ? `<div class="us-strip" title="Modules της υλοποίησης">${m.modules.map(x =>
      `<a class="us-chip ${x.total && x.done === x.total ? 'done' : ''}" href="javascript:" data-modfilter="${x.id}"
         title="${esc(x.name)}: ${x.done}/${x.total} εργασίες — κλικ για να δεις μόνο αυτές">
        <i style="background:${x.color}">${I.box}</i>${esc(x.name)} <b>${x.done}/${x.total}</b></a>`).join('')}</div>` : ''}
    ${chips ? `<div class="us-strip">${chips}</div>` : ''}
  </div></div>`);
  /* Ανάθεση προϊόντων από εδώ: το έργο είναι ανοιχτό, δεν χρειάζεται να πάει
     κανείς στη φόρμα επεξεργασίας για να δηλώσει τι παραδίδει. */
  const asg = $('#kbAssign', h);
  if (asg && window.openAssignModules) {
    asg.onclick = () => window.openAssignModules(m.id, () => cnpReRender());
  }
  /* Κλικ σε module → μένουν μόνο οι κάρτες του στο board· ξανά κλικ → όλες. */
  $$('[data-modfilter]', h).forEach(a => a.onclick = () => {
    const id = +a.dataset.modfilter, on = a.classList.toggle('sel');
    $$('[data-modfilter]', h).forEach(o => { if (o !== a) o.classList.remove('sel'); });
    $$('.tcard').forEach(c => { c.style.display = (!on || +c.dataset.module === id) ? '' : 'none'; });
  });
}

function cardHtml(t) {
  const ty = t.type ? typeOf(t.type) : null;
  const over = t.due && t.due < today() && !t.done;
  return `<div class="tcard ${over ? 'overdue' : ''}" data-task="${t.id}" data-module="${t.module || 0}">
    <div class="tcard-t">${ty ? cnpTypeIcon(ty) + ' ' : ''}${esc(t.title)}</div>
    <div class="tcard-m">
      ${/* (16/10/2026) το «fas fa-…» δεν φαινόταν ποτέ (δεν φορτώνεται FontAwesome) — τώρα inline SVG */''}${cnpPrioIcon(t.prio)}
      <span class="tk-idc" title="Αριθμός εργασίας">#${t.id}</span>
      ${(t.ticket || t.ticketRef)
        ? `<span class="tk-flag tk-flag-tk" title="Από ticket — προτεραιότητα στην ανάθεση">${I.ticket} ${
            t.ticketNo ? '#' + esc(t.ticketNo) : t.ticketRef ? '#' + esc(t.ticketRef) : 'ticket'}</span>` : ''}
      ${t.isOffer ? `<span class="tk-flag tk-flag-of" title="Αφορά προσφορά — προτεραιότητα">${I.doc} προσφορά</span>` : ''}
      ${/* ΠΟΙΟΣ ΤΟ ΚΡΑΤΑΕΙ, όχι ποιανού είναι στα χαρτιά. Μια κάρτα με το
           αρχικό του αναδόχου ενώ την τρέχει άλλος λέει ψέματα σε όποιον
           κοιτάζει το board για να καταλάβει ποιος κάνει τι. */''}
      ${cnpHolder(t) ? `<span class="ava" title="${esc(adminName(cnpHolder(t)))}${
        cnpHolder(t) !== +(t.assignee || 0) && t.assignee
          ? ' — ανάθεση: ' + esc(adminName(t.assignee)) : ''}">${esc(adminIni(cnpHolder(t)))}</span>` : ''}
      ${t.ball ? `<span class="ball ${t.ball === S.boot.me.id ? 'me' : ''}" title="Η μπάλα: περιμένει ενέργεια από ${esc(adminName(t.ball))}">⚡${esc(adminIni(t.ball))}</span>` : ''}
      ${t.due ? `<span class="${over ? 'pill pill-bad' : ''}">${I.cal} ${dShort(t.due)}</span>` : ''}
      ${t.mins ? `<span>⏱ ${fmtMin(t.mins)}</span>` : ''}
      ${t.est ? `<span class="mut">~${fmtMin(t.est)}</span>` : ''}
      ${t.check ? `<span class="${t.check[0] >= t.check[1] ? 'pill pill-ok' : ''}">☑ ${t.check[0]}/${t.check[1]}</span>` : ''}
      ${t.att ? `<span class="tk-flag tk-flag-att" title="${t.att} συνημμένα">${I.clip} ${t.att}</span>` : ''}
      ${t.blocked ? `<span class="pill pill-bad" title="Μπλοκάρεται από ${t.blocked} tasks">⛓ ${t.blocked}</span>` : ''}
    </div>
    ${t.done && t.doneNote ? `<div class="tcard-done" title="${esc(t.doneNote)}">✔ ${esc(t.doneNote)}</div>` : ''}</div>`;
}
/* Οι κάρτες προσφορών δανείζονται τα ίδια class (.tcard/.kb-col) για την εμφάνιση,
   και το delegation του dnd είναι καθολικό: χωρίς αυτό το φίλτρο, ένα κλικ σε προσφορά
   ζητούσε task «NaN» και ένα σύρσιμο θα καλούσε move_task για ανύπαρκτη εργασία. */
/* Υπάρχουσα εργασία → υποεργασία της parent (αναζήτηση, σύρσιμο από board/λίστα/σύνδεσμο). */
/* ── To-do λίστες εργασίας (25/11/2026) ─────────────────────────────────────────
   Λίστες με τίτλο και σημεία που τσεκάρονται: τι από τα ζητούμενα έχει γίνει. Ζουν
   στην κύρια στήλη, κάτω από το ζητούμενο (όπως στο GoodDay). Κάθε σημείο αλλάζει,
   σβήνει, μετακινείται (σύρσιμο ή ⋯) ή ΓΙΝΕΤΑΙ υποεργασία· και μια υπάρχουσα
   υποεργασία μπαίνει σε λίστα. Σημείο-υποεργασία: το «έγινε» το λέει η υποεργασία.
   Αποθήκευση: κάθε κίνηση πάει αμέσως στον server και ξαναζωγραφίζεται ΜΟΝΟ η κάρτα. */
const todoTxt = s => esc(s || '').replace(/&amp;#(\d{2,7});/g, '&#$1;').replace(/\n/g, '<br>');
const todoPlain = s => String(s || '').replace(/&#(\d{2,7});/g, (m, n) => { try { return String.fromCodePoint(+n); } catch (e) { return m; } });
function cnpTodoHtml(d) {
  /* Ολοκληρωμένη εργασία: μόνο τσεκάρισμα (26/11/2026) — καμία άλλη αλλαγή στις λίστες. */
  const L = d.todo || [], w = !!d.canWrite && !(d.task && d.task.done), tick = !!d.canTick;
  if (!L.length) { return ''; }   // (26/11/2026) χωρίς λίστες δεν πιάνει χώρο — «＋ Προσθήκη → To-do λίστα» στην κεφαλίδα
  const inList = new Set(); L.forEach(l => l.items.forEach(i => { if (i.sub) { inList.add(i.sub.id); } }));
  const subsFree = (d.subs || []).filter(sb => !inList.has(sb.id));
  const tot = L.reduce((a, l) => a + l.total, 0), dn = L.reduce((a, l) => a + l.done, 0);
  const item = it => `<div class="tdl-it${it.done ? ' done' : ''}${it.gone ? ' gone' : ''}" data-tdit="${it.id}"${w ? ' draggable="true"' : ''}>
      ${w ? '<span class="tdl-grip" title="Σύρε για αλλαγή σειράς ή λίστας">⠿</span>' : ''}
      <button type="button" class="tdl-ck" data-tdck="${it.id}"${!tick || it.sub ? ' disabled' : ''}
        title="${it.sub ? 'Υποεργασία — τσεκάρεται μόνη της όταν ολοκληρωθεί η #' + it.sub.id : (it.done ? 'Έγινε' + (it.doneBy ? ' — ' + esc(it.doneBy) + ' ' + esc(tShort(it.doneAt)) : '') + ' · κλικ για αναίρεση' : 'Σημείωσέ το ως έγινε')}">${it.done ? '✔' : ''}</button>
      <div class="tdl-body">
        <div class="tdl-t" data-tdt="${it.id}">${todoTxt(it.title)}</div>
        ${it.note ? `<div class="tdl-note">${todoTxt(it.note)}</div>` : ''}
        ${it.sub || it.assignee || it.due || (it.done && it.doneBy) || it.gone ? `<div class="tdl-meta">
          ${it.sub ? `<a class="tdl-sub" data-dgo="${it.sub.id}" title="Άνοιγμα υποεργασίας">↳ #${it.sub.id}${it.sub.done ? ' ✔' : ''}${it.sub.assignee ? ' · ' + esc(adminName(it.sub.assignee)) : ''}</a>` : ''}
          ${!it.sub && it.assignee ? `<span class="sub-a" title="${esc(it.assigneeName || '')}">${esc(adminIni(it.assignee))}</span>` : ''}
          ${it.due ? `<span class="pill ${!it.done && it.due < today() ? 'pill-bad' : 'pill-mut'}">${esc(dShort(it.due))}</span>` : ''}
          ${it.done && it.doneBy && !it.sub ? `<span class="mut">✔ ${esc(it.doneBy)} · ${esc(tShort(it.doneAt))}</span>` : ''}
          ${it.gone ? '<span class="pill pill-warn" title="Το σημείο σβήστηκε στο GoodDay· κρατήθηκε εδώ γιατί είχε αλλάξει">όχι πια στο GoodDay</span>' : ''}
        </div>` : ''}
      </div>
      ${w ? `<button type="button" class="th-btn tdl-more" data-tdmore="${it.id}" title="Επεξεργασία, μετατροπή σε υποεργασία, διαγραφή">⋯</button>` : ''}
    </div>`;
  return `<div class="card-h">☑ <b>To-do λίστες</b>
      <span class="mut" style="font-weight:600;font-size:11px">— τι από τα ζητούμενα έχει γίνει</span>
      ${tot ? `<span class="pill ${dn === tot ? 'pill-ok' : 'pill-mut'}" style="flex:none">${dn}/${tot}</span>` : ''}
      ${w ? '<button type="button" class="btn btn-sm btn-o tdl-newlist" data-tdnewlist title="Νέα to-do λίστα με τίτλο">+ Λίστα</button>' : ''}</div>
    <div class="card-b">
      ${L.length ? L.map(l => `<div class="tdl-list" data-tdlist="${l.id}">
        <div class="tdl-lh">
          <b class="tdl-lt">${todoTxt(l.title)}</b>
          <span class="tdl-n">${l.done}/${l.total}</span>
          <span class="tdl-bar"><i style="width:${l.total ? Math.round(l.done / l.total * 100) : 0}%"></i></span>
          ${w ? `<button type="button" class="th-btn" data-tdlmore="${l.id}" title="Μετονομασία / διαγραφή λίστας">⋯</button>` : ''}
        </div>
        <div class="tdl-items" data-tddrop="${l.id}">${l.items.map(item).join('') || (w ? '' : '<div class="mut" style="font-size:12px;padding:4px 0">Κενή λίστα</div>')}</div>
        ${w ? `<div class="tdl-add">
          <textarea class="inp tdl-new" data-tdnew="${l.id}" rows="1" maxlength="2000" placeholder="+ Νέο σημείο… (Enter · Shift+Enter για νέα γραμμή)"></textarea>
          ${subsFree.length ? `<button type="button" class="btn btn-sm btn-o" data-tdlink="${l.id}" title="Βάλε σε αυτή τη λίστα μια υπάρχουσα υποεργασία">↳ Υποεργασία</button>` : ''}
        </div>` : ''}
      </div>`).join('')
      : '<div class="mut" style="font-size:12px;padding:2px 0">Καμία λίστα — σπάσε το ζητούμενο σε σημεία που τσεκάρεις όσο γίνονται (π.χ. «Ρυθμίσεις», «Έλεγχοι παράδοσης»).</div>'}
    </div>`;
}
/** Συνδέει την κάρτα (μία φορά — event delegation, επιζεί του ξαναζωγραφίσματος). */
function cnpTodoBind(card, d, id) {
  if (!card) { return; }
  const paint = () => {
    const html = cnpTodoHtml(d);
    card.hidden = !html;
    card.innerHTML = html;
  };
  const findItem = iid => { for (const l of d.todo || []) { const it = l.items.find(x => x.id === iid); if (it) { return [it, l]; } } return [null, null]; };
  const run = async (a, data, opts) => {
    const r = await api(a, Object.assign({task: id}, data)).catch(e => ({err: (e && e.message) || 'Δεν έγινε'}));
    if (!r || r.err) { toast((r && r.err) || 'Δεν έγινε', true); paint(); return null; }
    if (opts && opts.reload) { openTask(id, 0, {silent: true}); return r; }   // νέα υποεργασία: αλλάζει και η κάρτα «Υποεργασίες»
    if (r.todo) { d.todo = r.todo; }
    paint();
    return r;
  };
  const focusNew = lid => { const t = card.querySelector(`[data-tdnew="${lid}"]`); if (t) { t.scrollIntoView({block: 'center', behavior: 'smooth'}); t.focus({preventScroll: true}); } };
  card._newList = async () => {
    const t = await cnpDialog({title: 'Νέα to-do λίστα', body: 'Τίτλος λίστας (π.χ. «Αρχικές ρυθμίσεις», «Έλεγχοι πριν την παράδοση»):', input: '', ok: 'Δημιουργία'});
    if (t === null || !String(t).trim()) { return; }
    const r = await run('todo_list_save', {title: String(t).trim()});
    if (r && r.id) { focusNew(r.id); }
  };
  const grow = t => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 200) + 'px'; };
  const askAssignee = async (title, def) => {
    const dlg = cnpDialog({title, ok: 'Δημιουργία υποεργασίας', cancel: 'Άκυρο',
      body: `<div style="margin-bottom:8px">Το σημείο μένει στη λίστα, δεμένο με τη νέα υποεργασία — τσεκάρεται μόνο του όταν εκείνη ολοκληρωθεί.</div>
        <select class="inp" id="tdSubA" data-combo style="width:100%"><option value="">— χωρίς ανάδοχο —</option>
        ${(S.boot.admins || []).filter(a => !a.disabled).map(a => `<option value="${a.id}"${a.id === def ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select>`});
    const sel = document.getElementById('tdSubA');   // κρατιέται ΤΩΡΑ: ο διάλογος το βγάζει από τη σελίδα πριν επιστρέψει
    const ok = await dlg;
    return ok ? {assignee: sel && sel.value ? +sel.value : 0} : null;
  };
  card.addEventListener('click', async e => {
    const b = e.target.closest('button,[data-tdt]');
    if (!b || b.disabled || !card.contains(b)) { return; }
    if (b.matches('[data-tdnewlist]')) { card._newList(); return; }
    if (b.dataset.tdck) {
      const iid = +b.dataset.tdck, [it] = findItem(iid);
      if (it) { it.done = !it.done; it.doneBy = it.done ? (S.boot.me && S.boot.me.name) || '' : null; it.doneAt = it.done ? new Date().toISOString().slice(0, 16).replace('T', ' ') : null;
        (d.todo || []).forEach(l => { l.done = l.items.filter(x => x.done).length; }); paint(); }   // αμέσως — ο server επιβεβαιώνει
      run('todo_item_toggle', {id: iid});
      return;
    }
    if (b.dataset.tdlmore) {
      const lid = +b.dataset.tdlmore, l = (d.todo || []).find(x => x.id === lid); if (!l) { return; }
      miniMenu(b, [
        {icon: '✎ ', label: 'Μετονομασία', on: async () => {
          const t = await cnpDialog({title: 'Μετονομασία λίστας', input: todoPlain(l.title), ok: 'Αποθήκευση'});
          if (t !== null && String(t).trim()) { run('todo_list_save', {id: lid, title: String(t).trim()}); } }},
        {icon: '🗑 ', label: 'Διαγραφή λίστας', on: async () => {
          if (!await cnpConfirm(`Διαγραφή της λίστας «${todoPlain(l.title)}» με ${l.total} σημεία;` + (l.items.some(i => i.sub) ? '\n\nΟι υποεργασίες της ΜΕΝΟΥΝ — φεύγει μόνο ο σύνδεσμος.' : ''), {danger: true})) { return; }
          run('todo_list_del', {id: lid}); }},
      ]);
      return;
    }
    if (b.dataset.tdlink) {
      const lid = +b.dataset.tdlink;
      const inList = new Set(); (d.todo || []).forEach(l => l.items.forEach(i => { if (i.sub) { inList.add(i.sub.id); } }));
      const free = (d.subs || []).filter(sb => !inList.has(sb.id));
      if (!free.length) { toast('Όλες οι υποεργασίες είναι ήδη σε λίστα'); return; }
      miniMenu(b, free.map(sb => ({icon: sb.done ? '✔ ' : '○ ', label: '#' + sb.id + ' ' + sb.title, on: () => run('todo_item_link', {list: lid, sub: sb.id})})));
      return;
    }
    if (b.dataset.tdmore) {
      const iid = +b.dataset.tdmore, [it, l] = findItem(iid); if (!it) { return; }
      const others = (d.todo || []).filter(x => x.id !== l.id);
      miniMenu(b, [
        {icon: '✎ ', label: 'Επεξεργασία', on: () => editItem(iid)},
        it.sub ? {icon: '↗ ', label: 'Άνοιγμα υποεργασίας #' + it.sub.id, on: () => openTask(it.sub.id)}
          : {icon: '↳ ', label: 'Μετατροπή σε υποεργασία', on: async () => {
            const a = await askAssignee('Υποεργασία από σημείο to-do', it.assignee || 0);
            if (a) { const r = await run('todo_item_sub', Object.assign({id: iid}, a), {reload: true}); if (r && r.sub) { toast('Έγινε υποεργασία #' + r.sub); } } }},
        ...others.map(o => ({icon: '⇄ ', label: 'Μετακίνηση στη «' + todoPlain(o.title) + '»', on: () => run('todo_item_move', {id: iid, list: o.id, index: 9999})})),
        {icon: '🗑 ', label: it.sub ? 'Αφαίρεση από τη λίστα (η υποεργασία μένει)' : 'Διαγραφή', on: async () => {
          if (!it.sub && !await cnpConfirm('Διαγραφή του σημείου;\n\n«' + todoPlain(it.title).slice(0, 160) + '»', {danger: true})) { return; }
          run('todo_item_del', {id: iid}); }},
      ]);
      return;
    }
  });
  /* Επεξεργασία επί τόπου: Enter αποθηκεύει, Shift+Enter νέα γραμμή, Esc ακυρώνει. */
  const editItem = iid => {
    const [it] = findItem(iid); const el = card.querySelector(`[data-tdt="${iid}"]`); if (!it || !el) { return; }
    const ta = document.createElement('textarea'); ta.className = 'inp tdl-edit'; ta.rows = 1; ta.maxLength = 2000; ta.value = todoPlain(it.title);
    el.replaceWith(ta); grow(ta); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    let gone = false;
    const save = () => { if (gone) { return; } gone = true; const v = ta.value.trim();
      if (!v || v === todoPlain(it.title)) { paint(); return; } run('todo_item_save', {id: iid, title: v}); };
    ta.onkeydown = e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); gone = true; paint(); }
    };
    ta.oninput = () => grow(ta);
    ta.onblur = save;
  };
  card.addEventListener('dblclick', e => { const t = e.target.closest('[data-tdt]'); if (t && d.canWrite && !t.closest('.tk-locked')) { editItem(+t.dataset.tdt); } });
  /* Νέο σημείο: Enter = καταχώριση και ο κέρσορας μένει εκεί για το επόμενο. */
  card.addEventListener('keydown', async e => {
    const t = e.target.closest && e.target.closest('[data-tdnew]');
    if (!t || e.key !== 'Enter' || e.shiftKey || e.isComposing) { return; }
    e.preventDefault();
    const v = t.value.trim(), lid = +t.dataset.tdnew; if (!v) { return; }
    t.value = ''; t.disabled = true;
    const r = await run('todo_item_save', {list: lid, title: v});
    if (!r) { const t2 = card.querySelector(`[data-tdnew="${lid}"]`); if (t2) { t2.value = v; } }
    focusNew(lid);
  });
  card.addEventListener('input', e => { const t = e.target.closest && e.target.closest('.tdl-new'); if (t) { grow(t); } });
  /* Σύρσιμο: αλλαγή σειράς μέσα στη λίστα ή μεταφορά σε άλλη. */
  let dragId = 0;
  card.addEventListener('dragstart', e => {
    const r = e.target.closest && e.target.closest('[data-tdit]'); if (!r) { return; }
    dragId = +r.dataset.tdit; r.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-cnp-todo', String(dragId));
  });
  card.addEventListener('dragend', () => { dragId = 0; card.querySelectorAll('.dragging,.tdl-over').forEach(x => x.classList.remove('dragging', 'tdl-over')); });
  const spot = (zone, y) => { const rows = [...zone.querySelectorAll('[data-tdit]')].filter(x => +x.dataset.tdit !== dragId);
    const i = rows.findIndex(x => { const r = x.getBoundingClientRect(); return y < r.top + r.height / 2; }); return i < 0 ? rows.length : i; };
  card.addEventListener('dragover', e => {
    const z = dragId && e.target.closest && e.target.closest('[data-tddrop]'); if (!z) { return; }
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    card.querySelectorAll('.tdl-over').forEach(x => x !== z && x.classList.remove('tdl-over')); z.classList.add('tdl-over');
  });
  card.addEventListener('drop', e => {
    const z = dragId && e.target.closest && e.target.closest('[data-tddrop]'); if (!z) { return; }
    e.preventDefault(); e.stopPropagation();
    const iid = dragId, lid = +z.dataset.tddrop, idx = spot(z, e.clientY);
    const [it, l] = findItem(iid);
    if (it && l.id === lid && l.items.filter(x => x.id !== iid).findIndex(x => x === it) === -1 && l.items.indexOf(it) === idx) { paint(); return; }   // ίδια θέση
    run('todo_item_move', {id: iid, list: lid, index: idx});
  });
  paint();
}

async function cnpLinkSub(parent, child) {
  if (!parent || !child) { return; }
  if (parent === child) { toast('Μια εργασία δεν γίνεται υποεργασία του εαυτού της', true); return; }
  const r = await api('task_parent', {task: child, parent}).catch(e => ({err: (e && e.message) || 'Δεν έγινε'}));
  if (r && r.err) { toast(r.err, true); return; }
  toast('Η #' + child + ' έγινε υποεργασία');
  openTask(parent);
  if (S.view === 'board') { cnpReRender(); }
}
/* Γραμμές λίστας / κάρτες: σύρσιμο με τον browser κουβαλά «#id» (για την περιοχή υποεργασιών). */
document.addEventListener('dragstart', e => {
  const el = e.target.closest && e.target.closest('[data-sublink], tr.lv-tr[data-task], [data-task][draggable="true"]');
  if (!el) { return; }
  const tid = el.dataset.sublink || el.dataset.task;
  if (tid) { e.dataTransfer.setData('text/x-cnp-task', '#' + tid); e.dataTransfer.setData('text/plain', '#' + tid);
    /* linkMove: «link» για την περιοχή υποεργασιών της καρτέλας ΚΑΙ «move» για σύρσιμο στη λίστα (σε ομάδα / σε εργασία).
       Με σκέτο 'link' ο browser απέρριπτε σιωπηλά κάθε drop στη λίστα (dropEffect 'move' ≠ επιτρεπτό). */
    e.dataTransfer.effectAllowed = 'linkMove'; }
});
dnd('.tcard[data-task]', '.kb-col[data-status], .sub-drop[data-subparent]', async (card, col) => {
  /* Κάρτα του board πάνω στην περιοχή «σύρε εδώ» μιας ανοιχτής εργασίας → γίνεται υποεργασία της. */
  if (col.matches('.sub-drop')) { cnpLinkSub(+col.dataset.subparent, +card.dataset.task); return; }
  const st = +col.dataset.status;
  let note = '';
  if (S.boot.statuses.find(x => x.id === st && x.done)) {
    note = await askDone(card.querySelector('.tcard-t')?.textContent || '');
    if (note === null) { return; }          // άκυρο = η κάρτα μένει όπου ήταν
  }
  const r = await cnpMoveTask(+card.dataset.task, st, note);
  if (r.cancelled) { cnpReRender(); return; }
  if (r.ok) {
    col.querySelector('.kb-cards').appendChild(card);
    $$('.kb-col').forEach(c => c.querySelector('.kb-n').textContent = c.querySelectorAll('.tcard').length);
  } else { toast(r.error || 'Δεν επιτρέπεται', true); cnpReRender(); }
}, el => openTask(+el.dataset.task));

/* Ο άνθρωπος δεν είναι ελεύθερος σε αυτό το διάστημα.
   Δεν το απαγορεύουμε — υπάρχουν νόμιμες επικαλύψεις — αλλά δεν επιτρέπεται να
   γίνει στα τυφλά: δείχνουμε ΠΟΙΕΣ εργασίες πέφτουν πάνω, με ώρες, και ο
   χειριστής αποφασίζει ρητά.
   Επιστρέφει 'force' (ανάθεσε έτσι κι αλλιώς), 'again' (άλλαξε ώρες) ή null. */
function askBusy(info) {
  return new Promise(resolve => {
    const rng = c => `${dShort(c.start)}${c.startT ? ' ' + c.startT : ''} → ${dShort(c.due)}${c.dueT ? ' ' + c.dueT : ''}`;
    const ovl = document.createElement('div');
    ovl.className = 'ovl show'; ovl.style.zIndex = 340;
    ovl.innerHTML = `<div class="pal-box" style="margin:12vh auto 0;max-width:560px" role="dialog">
      <div style="padding:20px 22px 18px">
        <b style="font-size:15.5px;color:var(--ink)">${I.alert} ${esc(info.name || '')} δεν είναι διαθέσιμος/η</b>
        <div style="font-size:13px;color:var(--txt);margin-top:8px">${esc(info.error || '')}</div>
        <div style="margin-top:12px;max-height:40vh;overflow:auto">
          ${(info.clashes || []).map(c => `<div class="bq-row">
            <div style="flex:1;min-width:0">
              <b style="font-size:12.5px;color:var(--ink)">${esc(c.title)}</b>
              <div class="mut" style="font-size:11px">#${c.id}${c.project ? ' · ' + esc(c.project) : ''}</div>
            </div>
            <span class="pill pill-warn" style="white-space:nowrap">${rng(c)}</span>
          </div>`).join('')}
        </div>
        <div style="display:flex;gap:9px;margin-top:16px;justify-content:flex-end;flex-wrap:wrap">
          <button class="btn btn-o" id="buNo">Άκυρο</button>
          <button class="btn btn-o" id="buAgain">Άλλαξε ώρες</button>
          <button class="btn" id="buGo" style="background:var(--warn);color:#fff">Ανάθεσέ το έτσι κι αλλιώς</button>
        </div>
      </div></div>`;
    document.body.appendChild(ovl);
    const done = v => { ovl.remove(); resolve(v); };
    $('#buNo', ovl).onclick = () => done(null);
    $('#buAgain', ovl).onclick = () => done('again');
    $('#buGo', ovl).onclick = () => done('force');
  });
}

/* Χωρίς χρόνο υλοποίησης δεν ανατίθεται εργασία σε agent.
   Ο διάλογος δεν λέει απλώς «όχι»: δίνει τις δύο νόμιμες εξόδους —
   πρόχειρο στον διαχειριστή, ή ανάθεση με σαφείς ημερομηνίες.
   Επιστρέφει {start,due} ή {assignee:<admin>} ή null (άκυρο). */
function askImplDates(info, me) {
  return new Promise(resolve => {
    const d0 = (info.start || today());
    /* Προεπιλογή: σήμερα (τοπική ώρα — το toISOString έδινε UTC). */
    const dEnd = info.due || today();
    const ovl = document.createElement('div');
    ovl.className = 'ovl show'; ovl.style.zIndex = 330;
    ovl.innerHTML = `<div class="pal-box" style="margin:14vh auto 0;max-width:520px" role="dialog">
      <div style="padding:20px 22px 18px">
        <b style="font-size:15.5px;color:var(--ink)">${I.alert} Χωρίς χρόνο υλοποίησης δεν ανατίθεται</b>
        <div style="font-size:13px;color:var(--txt);margin-top:8px">${esc(info.error || '')}</div>
        <div class="frow" style="margin-top:14px">
          <div><label class="lbl">Έναρξη</label>
            <div class="dt2"><input type="date" class="inp" id="idStart" value="${d0}">
              ${timeInput('idStartT', info.startT)}</div></div>
          <div><label class="lbl">Λήξη</label>
            <div class="dt2"><input type="date" class="inp" id="idDue" value="${dEnd}">
              ${timeInput('idDueT', info.dueT)}</div></div>
        </div>
        <div class="mut" style="font-size:11px;margin-top:2px">Η ώρα είναι προαιρετική — κενή σημαίνει ότι πιάνει όλη τη μέρα.</div>
        <div id="idErr" class="mut" style="font-size:11.5px;color:var(--bad);margin-top:4px" hidden></div>
        <div style="display:flex;gap:9px;margin-top:14px;justify-content:flex-end;flex-wrap:wrap">
          <button class="btn btn-o" id="idNo">Άκυρο</button>
          ${info.noDraft ? '' : '<button class="btn btn-o" id="idDraft">Κράτησέ το πρόχειρο σε μένα</button>'}
          <button class="btn btn-p" id="idGo">Ανάθεση με αυτές τις ημερομηνίες</button>
        </div>
        ${info.noDraft ? '' : '<div class="mut" style="font-size:11px;margin-top:8px">Πρόχειρη κρατάς μόνο στον εαυτό σου — σε άλλον χρειάζονται ημερομηνίες.</div>'}
      </div></div>`;
    document.body.appendChild(ovl);
    const done = v => { ovl.remove(); resolve(v); };
    $('#idNo', ovl).onclick = () => done(null);
    if (!info.noDraft) { $('#idDraft', ovl).onclick = () => done({assignee: me.id, start: null, due: null}); }
    $('#idGo', ovl).onclick = () => {
      const a = $('#idStart', ovl).value, b = $('#idDue', ovl).value, er = $('#idErr', ovl);
      if (!a || !b) { er.hidden = false; er.textContent = 'Χρειάζονται και οι δύο ημερομηνίες.'; return; }
      if (a > b) { er.hidden = false; er.textContent = 'Η λήξη δεν μπορεί να είναι πριν την έναρξη.'; return; }
      done({start: a, due: b,
        startT: $('#idStartT', ovl).value || null, dueT: $('#idDueT', ovl).value || null});
    };
    setTimeout(() => $('#idStart', ovl).focus(), 40);
  });
}

/* ΜΙΑ απάντηση σε save_task που ΖΗΤΑ κάτι (05/11/2026): ημερομηνίες υλοποίησης ή σύγκρουση ώρας.
   Κοινό για καρτέλα και σύρσιμο στη Λίστα. Γεμίζει το extra και λέει 'retry' / 'cancel' / 'no'. */
async function cnpSaveNeed(r, extra, me) {
  const need = r.data && r.data.need;
  if (need === 'dates') {
    const pick = await askImplDates(r.data, me);
    if (!pick) { return 'cancel'; }                // άκυρο = δεν αποθηκεύεται τίποτα
    Object.assign(extra, pick);
    if (pick.assignee === me.id) { extra.force = 1; }   // πρόχειρο σε μένα: χωρίς έλεγχο διαθεσιμότητας
    return 'retry';
  }
  if (need === 'conflict') {
    const what = await askBusy(r.data);
    if (!what) { return 'cancel'; }
    if (what === 'force') { extra.force = 1; return 'retry'; }
    /* «Άλλαξε ώρες»: ξαναζητάμε διάστημα, κρατώντας ό,τι είχε γράψει. */
    const again = await askImplDates(Object.assign({}, r.data, extra,
      {error: 'Διάλεξε διάστημα που δεν πέφτει πάνω στα υπόλοιπα.'}), me);
    if (!again) { return 'cancel'; }
    Object.assign(extra, again);
    return 'retry';
  }
  return 'no';
}
/** save_task εκτός καρτέλας, με τους ίδιους διαλόγους. Επιστρέφει {ok, res} ή {ok:false, error|cancelled}. */
async function cnpSaveTaskAsk(id, fields) {
  const extra = {};
  const send = () => api('save_task', Object.assign({task: id}, fields, extra)).then(d => ({ok: true, res: d}))
    .catch(e => ({ok: false, error: e && e.message, data: e && e.data}));
  let r = await send();
  for (let round = 0; round < 4 && !r.ok; round++) {
    const step = await cnpSaveNeed(r, extra, S.boot.me);
    if (step === 'cancel') { return {ok: false, cancelled: true}; }
    if (step !== 'retry') { break; }
    r = await send();
  }
  return r;
}

/* Αλλαγή κατάστασης εργασίας — ΜΙΑ διαδρομή για όλα τα σημεία (σύρσιμο στο
   board, dropdown της καρτέλας, «Ολοκλήρωση»). Αν ο server ζητήσει προθεσμία
   επειδή η εργασία φεύγει από το Backlog, τη ζητάμε εδώ και ξαναστέλνουμε —
   ο χειριστής δεν πρέπει να χάσει την κίνησή του για μια ημερομηνία. */
/* «Πότε τελείωσε;» — κοινό για αλλαγή κατάστασης από board ΚΑΙ από απάντηση στη ροή. */
const cnpAskDueTime = () => new Promise(resolve => {
  const ovl = document.createElement('div');
  ovl.className = 'ovl show'; ovl.style.zIndex = 330;
  const now = new Date();
  ovl.innerHTML = `<div class="pal-box" style="margin:16vh auto 0;max-width:460px" role="dialog">
    <div style="padding:20px 22px 18px">
      <b style="font-size:15.5px;color:var(--ink)">✔ Πότε τελείωσε;</b>
      <div style="font-size:13px;color:var(--txt);margin-top:8px">Συμπλήρωσε τη λήξη για να κλείσει η εργασία.</div>
      ${/* Προσυμπληρώνουμε ΤΩΡΑ, όχι την προγραμματισμένη λήξη: η ερώτηση είναι
           «πότε τελείωσε», και η προγραμματισμένη μπορεί να είναι στο μέλλον —
           θα κατέγραφε παράδοση που δεν έχει γίνει ακόμη. */''}
      <div style="margin-top:14px"><label class="lbl">Λήξη <span class="mut" style="font-weight:400">— ημ/νία &amp; ώρα</span></label>
        <div class="dt2"><input type="date" class="inp" id="dtD" value="${today()}">
          ${timeInput('dtT', String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'))}</div></div>
      <div id="dtErr" class="mut" style="font-size:11.5px;color:var(--bad);margin-top:6px" hidden></div>
      <div style="display:flex;gap:9px;margin-top:15px;justify-content:flex-end">
        <button class="btn btn-o" id="dtNo">Άκυρο</button>
        <button class="btn btn-ok" id="dtGo">Ολοκλήρωση</button></div>
    </div></div>`;
  document.body.appendChild(ovl);
  const fin = v => { ovl.remove(); resolve(v); };
  $('#dtNo', ovl).onclick = () => fin(null);
  $('#dtGo', ovl).onclick = () => {
    const dd = $('#dtD', ovl).value, tt = $('#dtT', ovl).value, er = $('#dtErr', ovl);
    if (!dd || !tt) { er.hidden = false; er.textContent = 'Χρειάζονται και η ημερομηνία και η ώρα.'; return; }
    fin({due: dd, dueT: tt});
  };
  setTimeout(() => $('#dtT', ovl).focus(), 40);
});


/**
 * Απάντηση στη ροή + μπάλα + κατάσταση με ΜΙΑ υποβολή (task_reply, όλα ή τίποτα).
 * Αν η κατάσταση ζητήσει λήξη ή προθεσμία, ρωτά όπως το board και ξαναστέλνει.
 */
async function cnpTaskReply(id, payload, action) {
  /* action: 'task_reply' (ροή εργασίας) ή 'help_reply' (απάντηση σε αναφορά) — ίδιοι
     κανόνες και ίδιες ερωτήσεις, ένας κώδικας. */
  const base = action === 'help_reply' ? {} : {task: id};
  const send = extra => api(action || 'task_reply', Object.assign(base, payload, extra || {}))
    .then(r => ({ok: true, res: r}))
    .catch(e => ({ok: false, error: e && e.message, data: e && e.data}));
  let r = await send(null);
  if (!r.ok && r.data && r.data.need === 'duetime') {
    const pick = await cnpAskDueTime();
    if (!pick) { return {ok: false, cancelled: true}; }
    r = await send(pick);
  } else if (!r.ok && r.data && r.data.need === 'due') {
    const pick = await cnpDialog({title: 'Πότε παραδίδεται;',
      body: r.error + '\n\nΜπαίνει ως προθεσμία της εργασίας — μπορείς να την αλλάξεις αργότερα.',
      input: today(), inputType: 'date', min: today(), ok: 'Συνέχεια', cancel: 'Άκυρο'});
    if (!pick) { return {ok: false, cancelled: true}; }
    r = await send({due: pick});
  }
  return r;
}

/** Τα δύο προαιρετικά πεδία «Μπάλα σε» / «Νέα κατάσταση» — ίδια σε κάθε φόρμα απάντησης.
 *  withStatus=false: όποιος ρωτήθηκε (@mention) δίνει μπάλα αλλά δεν αλλάζει κατάσταση (canBall ≠ canWrite). */
function cnpReplySelects(curBall, curStatus, prefix, withStatus = true) {
  const me = S.boot.me;
  return `<select class="inp act-sel" id="${prefix}Ball" title="Μπάλα σε — ποιος συνεχίζει μετά την απάντηση (προαιρετικό)">
      <option value="">⚡ Μπάλα: χωρίς αλλαγή</option>
      ${S.boot.admins.filter(a => !a.disabled && a.id !== (curBall || 0)).map(a => `<option value="${a.id}">⚡ ${esc(a.id === me.id ? 'Σε μένα' : a.name)}</option>`).join('')}</select>
    ${withStatus ? `<select class="inp act-sel" id="${prefix}St" title="Νέα κατάσταση μαζί με την απάντηση (προαιρετικό)">
      <option value="">◉ Κατάσταση: χωρίς αλλαγή</option>
      ${(S.boot.statuses || []).filter(x => x.id !== curStatus).map(x => `<option value="${x.id}">◉ ${esc(x.title)}</option>`).join('')}</select>` : ''}`;
}

async function cnpMoveTask(id, status, note) {
  const send = extra => api('move_task', Object.assign({task: id, status, note: note || ''}, extra || {}))
    .then(r => {
      /* Ο server σταματά το χρονόμετρο όταν αλλάζεις κατάσταση — πες το, με
         δρόμο επιστροφής αν συνεχίζεις να δουλεύεις. */
      if (r && r.timerStopped) { cnpTimerStoppedToast(id, r.timerStopped.mins); }
      return {ok: !!r.ok};
    })
    .catch(e => ({ok: false, error: e && e.message, data: e && e.data}));
  /* ΤΟ ΚΛΕΙΣΙΜΟ ΘΕΛΕΙ ΛΗΞΗ: ΗΜΕΡΟΜΗΝΙΑ ΚΑΙ ΩΡΑ. Δεν είναι τυπικότητα — είναι η
     μόνη στιγμή που κάποιος ξέρει πότε τελείωσε πραγματικά. Μόλις κλείσει, η
     εργασία φεύγει από τις οθόνες και κανείς δεν ξαναγυρίζει να το συμπληρώσει. */
  const askDueTime = cnpAskDueTime;

  let r = await send(null);
  if (!r.ok && r.data && r.data.need === 'duetime') {
    const pick = await askDueTime();
    if (!pick) { return {ok: false, cancelled: true}; }
    /* Από το ίδιο send: πριν εδώ χανόταν το timerStopped και ο χρόνος σταματούσε χωρίς λέξη (05/11/2026). */
    return send({due: pick.due, dueT: pick.dueT});
  }
  if (!r.ok && r.data && r.data.need === 'due') {
    const pick = await cnpDialog({
      title: 'Πότε παραδίδεται;',
      body: r.error + '\n\nΜπαίνει ως προθεσμία της εργασίας — μπορείς να την αλλάξεις αργότερα.',
      input: today(), inputType: 'date', min: today(),
      ok: 'Ξεκίνα την', cancel: 'Άκυρο'});
    if (pick === null || !pick) { return {ok: false, cancelled: true}; }
    r = await send({due: pick});
  }
  return r;
}

/* Ποιες εργασίες έχουν ήδη ρωτηθεί «ξεκινάς;» σε αυτή τη συνεδρία. */
window._cnpTimerAsked_ = window._cnpTimerAsked_ || {};

/* ═════════ TASK DRAWER ═════════ */
let timerInt = null;
/* ΟΤΙ ΕΓΡΑΨΕΣ ΚΑΙ ΔΕΝ ΚΑΤΑΧΩΡΗΣΕΣ, ΕΠΙΖΕΙ ΤΟΥ ΞΑΝΑΣΧΕΔΙΑΣΜΟΥ (23/09/2026).
   Η καρτέλα ξαναχτίζεται ολόκληρη σε δεκαπέντε αφορμές: αποθήκευση, χρονόμετρο,
   καταχώρηση χρόνου, δέσιμο προσφοράς… Ό,τι είχες μισογραμμένο αριστερά —
   μια απάντηση στη συζήτηση, μια διόρθωση στο ζητούμενο — έσβηνε μαζί.
   Τα κρατάμε εδώ, σε ΕΝΑ σημείο απ' όπου περνούν όλες οι αφορμές, αντί να
   θυμάται η καθεμιά να τα σώσει. */
/* Τιμή πεδίου συνθέτη. ΟΧΙ isContentEditable: είναι false όσο η καρτέλα είναι κρυφή (κλείσιμο),
   οπότε διαβαζόταν div.value === undefined και γραφόταν πρόχειρο «undefined» (12/11/2026). */
function cnpFieldVal(e) {
  if (!e) { return null; }
  const v = e.hasAttribute('contenteditable') ? e.innerHTML : e.value;
  return (v === undefined || v === null) ? null : v;
}
function cnpTaskDraftGrab(id) {
  const dr = document.querySelector('.drawer.tk-modal');
  if (!dr || +dr.dataset.task !== +id) { return null; }
  const g = sel => cnpFieldVal(dr.querySelector(sel));
  const chk = g('#chkNew');
  /* Ζητούμενο που ΣΩΘΗΚΕ δεν είναι πρόχειρο (05/11/2026): ξαναγύριζε στο ξανασχεδίασμα, έκρυβε αλλαγή
     συναδέλφου, έμενε «βρόμικο» για πάντα και ξαναστελνόταν με κάθε αποθήκευση. */
  const fd0 = dr.querySelector('#fDescr');
  return {
    chk: (chk && chk.trim() && chk.trim() !== '<br>') ? chk : null,
    descr: (fd0 && fd0.innerHTML === dr._descrHtml) ? null : g('#fDescr'),
    mins: g('#tMins') || null,
    note: g('#tNote') || null,
    /* (23/10/2026) και ό,τι διάλεξες στον συνθέτη — «Μπάλα σε…» / «Κατάσταση…» — χανόταν στην ανανέωση */
    ball: g('#chkBall') || null,
    st: g('#chkSt') || null,
  };
}

/* ── ΠΡΟΧΕΙΡΑ ΑΝΑ ΕΡΓΑΣΙΑ (02/11/2026) ───────────────────────────────────────
   Κλείνεις μια εργασία στη μέση ενός μηνύματος (για να δεις κάτι άλλο): δεν ρωτάμε τίποτα,
   το κρατάμε. Ζει στο localStorage ΑΥΤΗΣ της συσκευής, ανά χρήστη και εργασία, 14 ημέρες.
   Μήνυμα συζήτησης + λεπτά/σημείωση χρόνου· «μπάλα σε…»/«κατάσταση…» μόνο μαζί με μήνυμα. */
const CNP_DRAFT_TTL = 14 * 864e5;
function cnpDraftKey(id) { return 'cnpTkDraft:' + ((S.boot && S.boot.me && S.boot.me.id) || 0) + ':' + (+id); }
function cnpDraftLoad(id) {
  try {
    const v = JSON.parse(localStorage.getItem(cnpDraftKey(id)) || 'null');
    if (v) { ['chk', 'mins', 'note', 'ball', 'st'].forEach(k => { if (v[k] === 'undefined' || v[k] === 'null') { v[k] = ''; } }); }
    if (v && !v.chk && !v.mins && !v.note) { localStorage.removeItem(cnpDraftKey(id)); return null; }
    if (v && Date.now() - (v.at || 0) < CNP_DRAFT_TTL) { return v; }
    if (v) { localStorage.removeItem(cnpDraftKey(id)); }
  } catch (e) { /* χωρίς αποθήκευση στη συσκευή: απλώς δεν κρατιέται */ }
  return null;
}
function cnpDraftForget(id) { try { localStorage.removeItem(cnpDraftKey(id)); } catch (e) { } }
/** Καθρέφτης του συνθέτη στη συσκευή: γράφει ό,τι υπάρχει, σβήνει όταν άδειασε. */
function cnpDraftStore(dr) {
  if (!dr || !dr.dataset.task) { return; }
  const id = +dr.dataset.task;
  const g = sel => String(cnpFieldVal(dr.querySelector(sel)) || '').trim();
  let chk = g('#chkNew'); if (chk === '<br>') { chk = ''; }
  const v = {chk, mins: g('#tMins'), note: g('#tNote')};
  if (chk) { v.ball = g('#chkBall'); v.st = g('#chkSt'); }
  const has = !!(v.chk || v.mins || v.note);
  try {
    if (!has) { localStorage.removeItem(cnpDraftKey(id)); }
    else {
      const o = cnpDraftLoad(id);
      v.at = o && o.chk === v.chk && o.mins === v.mins && o.note === v.note ? o.at : Date.now();
      localStorage.setItem(cnpDraftKey(id), JSON.stringify(v));
    }
  } catch (e) { }
  const tag = dr.querySelector('#chkDraft'); if (tag) { tag.hidden = !has; }
}
/** «Καθαρισμός»: αδειάζει συνθέτη, χρόνο και επιλογές — και το πρόχειρο της συσκευής. */
function cnpDraftClear(dr) {
  const ed = dr.querySelector('#chkNew'); if (ed) { ed.innerHTML = ''; }
  ['#tMins', '#tNote'].forEach(sel => { const e = dr.querySelector(sel); if (e) { e.value = ''; } });
  ['#chkBall', '#chkSt'].forEach(sel => {
    const e = dr.querySelector(sel);
    if (e && e.value && e.value !== '0' && [...e.options].some(o => o.value === '0')) { e.value = '0'; e.dispatchEvent(new Event('change', {bubbles: true})); }
  });
  dr.dataset.dirty = '';
  cnpDraftForget(dr.dataset.task);
  const tag = dr.querySelector('#chkDraft'); if (tag) { tag.hidden = true; }
}
/* ΑΡΧΕΙΑ ΣΕ ΑΝΑΜΟΝΗ ΑΝΑ ΕΡΓΑΣΙΑ (05/11/2026): ζούσαν μέσα στο render, οπότε χάνονταν σε κάθε
   ξανασχεδίασμα (χρονόμετρο, υποεργασία, εξάρτηση…). Φεύγουν μόνο με καταχώρηση ή πραγματικό κλείσιμο. */
const _cnpPendFiles = new Map();
function cnpPendFiles(id) { if (!_cnpPendFiles.has(+id)) { _cnpPendFiles.set(+id, []); } return _cnpPendFiles.get(+id); }
function cnpPendForget(id) {
  (_cnpPendFiles.get(+id) || []).forEach(f => { if (f._u) { URL.revokeObjectURL(f._u); f._u = null; } });
  _cnpPendFiles.delete(+id);
}
/* ΜΕΤΑ ΤΟ ΚΛΕΙΣΙΜΟ ΕΡΓΑΣΙΑΣ: η οθόνη πίσω μένει όπως την άφησες (ανοιχτά πάνελ, scroll).
   Αν άλλαξε κάτι σε αυτή την εργασία όσο ήταν ανοιχτή → ΑΘΟΡΥΒΗ ενημέρωση (morph)· αλλιώς
   τίποτα. Πριν ξανατρεχόταν ολόκληρη η Board/Η μέρα μου και χάνονταν τα ανοιγμένα. */
function cnpAfterTaskClose(id, changed) {
  const op = window._cnpTkOpen || {};
  const at = (window._cnpMyMut || {})[+id] || 0;
  if (changed || (+op.id === +id && at >= (op.at || 0)) || +op.id !== +id) { setTimeout(() => cnpSilentRefresh(), 320); }
}

function cnpTaskDraftPut(dr, draft) {
  if (!draft) { return; }
  const put = (sel, v) => {
    if (v === null || v === undefined || v === '') { return; }
    const e = dr.querySelector(sel); if (!e) { return; }
    if (e.hasAttribute('contenteditable')) { e.innerHTML = v; } else { e.value = v; }
  };
  put('#chkNew', draft.chk);
  put('#tMins', draft.mins);
  put('#tNote', draft.note);
  /* Η νέα καρτέλα ΚΡΑΤΑ ότι υπάρχει κάτι μη καταχωρημένο — αλλιώς το ✕ δεν θα ρωτούσε. */
  if (draft.chk || draft.mins || draft.note || (draft.ball && draft.ball !== '0') || (draft.st && draft.st !== '0')) { dr.dataset.dirty = '1'; _cnpPaintSave(dr); }
  [['#chkBall', draft.ball], ['#chkSt', draft.st]].forEach(([sel, v]) => {
    const e = dr.querySelector(sel);
    if (e && v && v !== '0' && [...e.options].some(o => o.value === v)) { e.value = v; e.dispatchEvent(new Event('change', {bubbles: true})); }
  });
  /* Το ζητούμενο μόνο αν όντως διαφέρει από αυτό που μόλις ήρθε — αλλιώς θα
     «επανέφερε» παλιό κείμενο πάνω σε αποθηκευμένο. */
  const fd = dr.querySelector('#fDescr');
  if (fd && draft.descr !== null && draft.descr !== undefined && draft.descr !== fd.innerHTML) {
    fd.innerHTML = cnpBalanced(draft.descr);
    fd.dataset.dirty = '1';
  }
}

/* ── Προφόρτωση καρτέλας (23/10/2026) ─────────────────────────────────────────
   Το άνοιγμα περίμενε το αίτημα «task» (~0,4΄΄) πριν δείξει οτιδήποτε. Όταν ο δείκτης
   σταθεί πάνω σε εργασία, τη ζητάμε ήδη· το κλικ τη βρίσκει έτοιμη. Ζωή 10΄΄ — ό,τι
   παλιότερο ξαναζητείται. ΧΩΡΙΣ seen=1: το να περάσει το ποντίκι από πάνω δεν είναι «το είδα». */
const _cnpTaskPre = new Map();
function cnpTaskPrefetch(id) {
  id = +id; if (!id) { return; }
  const c = _cnpTaskPre.get(id);
  if (c && Date.now() - c.at < 10000) { return; }
  _cnpTaskPre.set(id, {at: Date.now(), p: api('task&id=' + id).catch(() => null)});
  if (_cnpTaskPre.size > 30) { _cnpTaskPre.delete(_cnpTaskPre.keys().next().value); }
}
document.addEventListener('pointerover', e => {
  const r = e.target.closest && e.target.closest('[data-task], [data-mdtask], [data-dltask]');
  if (!r || r.closest('.drawer') || document.querySelector('.drawer.tk-modal.show') || Date.now() - (window._cnpOpening || 0) < 2000) { return; }   // καρτέλα ανοιχτή: όχι προφόρτωση πίσω της
  clearTimeout(window._cnpPreTm);
  window._cnpPreTm = setTimeout(() => cnpTaskPrefetch(r.dataset.task || r.dataset.mdtask || r.dataset.dltask), 120);
}, {passive: true});

let _cnpOpenSeq = 0;
async function openTask(id, entryId, opts) {
  opts = opts || {};
  clearTimeout(window._cnpPreTm); window._cnpOpening = Date.now();   // το κλικ δεν ξαναπροφορτώνει την ίδια
  /* Ξανασχεδίασμα της ΙΔΙΑΣ ανοιχτής καρτέλας (χρονόμετρο, αποθήκευση, χρόνος…) = ίδιο scroll,
     χωρίς animation. Πριν, το ▶ Start σε γύριζε στην κορυφή ενώ έγραφες στο τέλος (23/10/2026). */
  { const od = document.querySelector('.drawer.tk-modal.show');
    if (!opts.silent && !entryId && od && +od.dataset.task === +id) { opts = Object.assign({}, opts, {silent: true}); } }
  let draft = cnpTaskDraftGrab(id);
  /* Νέο άνοιγμα (όχι ξανασχεδίασμα): ό,τι έμεινε πρόχειρο σε αυτή τη συσκευή. */
  if (!draft) { const sv = cnpDraftLoad(id); if (sv) { draft = {chk: sv.chk || null, mins: sv.mins || null, note: sv.note || null, ball: sv.ball || null, st: sv.st || null, descr: null}; } }
  if (!opts.silent && +((window._cnpTkOpen || {}).id) !== +id) { window._cnpTkOpen = {id: +id, at: Date.now()}; }
  /* ΤΟ ΤΕΛΕΥΤΑΙΟ ΚΛΙΚ ΚΕΡΔΙΖΕΙ (05/11/2026): η αργή απάντηση της Α δεν ανοίγει πάνω από τη Β. Το
     αθόρυβο ξανασχεδίασμα δεν παίρνει θέση στη σειρά — αλλιώς θα ακύρωνε ένα κλικ σε εξέλιξη. */
  const openSeq = opts.silent ? _cnpOpenSeq : ++_cnpOpenSeq;
  /* seen=1: άνοιξα την καρτέλα = το είδα → σβήνει το LED στα Εισερχόμενα. */
  const pre = !opts.silent && _cnpTaskPre.get(+id);
  _cnpTaskPre.delete(+id);
  let d = pre && Date.now() - pre.at < 10000 ? await pre.p : null;
  if (d) { api('feed_read', {task: +id}).catch(() => {}); }          // προφορτωμένη: το «διαβάστηκε» χωριστά
  let loadErr = null;
  if (!d) { d = await api('task&id=' + id + '&seen=1').catch(e => { loadErr = e; return null; }); }
  /* η νέα κάρτα (fresh) είναι ροή δημιουργίας: δεν εγκαταλείπεται στη μέση */
  if (openSeq !== _cnpOpenSeq && !opts.fresh) { return; }
  if (!d) {
    /* άρνηση = 404/403 του server· ό,τι άλλο (δίκτυο, 500) ΔΕΝ είναι «δεν έχεις πρόσβαση» */
    if (loadErr && (loadErr.status === 404 || loadErr.status === 403)) { toast('Δεν έχεις πρόσβαση σε αυτή την εργασία ή δεν υπάρχει πια', true); }
    else if (!opts.silent) { toast('Η εργασία δεν φορτώθηκε — έλεγξε τη σύνδεση και δοκίμασε ξανά', true); }
    return;
  }
  /* Το πάνελ ρύθμισης view (.lv-side) είναι ψηλότερα από την καρτέλα και την έκρυβε: κλείνει.
     Οι αλλαγές του view μένουν μέχρι να αποθηκευτούν ή να απορριφθούν. */
  if (!opts.silent) { const sp = document.querySelector('.lv-side'); if (sp && sp._close) { sp._close(); } }
  /* ΧΡΟΝΟΣ ΣΥΝΤΑΞΗΣ (30/9/2026): όποιος γράφει μια νέα εργασία δουλεύει — και ο
     χρόνος αυτός χανόταν (μετρήθηκαν εργασίες που γράφονταν 2–4΄ χωρίς χρονόμετρο).
     Ξεκινά μόλις ανοίξει η νέα κάρτα· όταν κλείσει, αν η εργασία πάει σε άλλον,
     σταματά μόνο του ως «σύνταξη εργασίας» (βλ. closeDrawer). */
  if (opts.fresh && opts.setup && !d.timerHere && d.canTimer !== false) {
    const prev = d.timerElsewhere || 0;   // έτρεχε χρόνος αλλού; ξαναξεκινά εκεί μετά τη σύνταξη
    const st0 = await api('timer_start', {task: id}).catch(() => null);
    if (st0) {
      window._cnpSetup = {task: id, prev};
      d = await api('task&id=' + id).catch(() => d);
    }
  }
  /* (16/10/2026) ΑΘΟΡΥΒΗ ανανέωση ανοιχτής καρτέλας: ίδιο scroll μέσα της, χωρίς animation. */
  const scrollKeep = opts.silent ? [...document.querySelectorAll('.drawer.tk-modal *')].filter(e => e.scrollTop > 0).map(e => [e.className, e.scrollTop]) : null;
  window._cnpReopen = id;      // ξανασχεδίασμα της ΙΔΙΑΣ κάρτας δεν είναι κλείσιμο
  closeDrawer();
  window._cnpReopen = 0;
  /* Το closeDrawer αφαιρεί την παλιά καρτέλα μετά από 300ms (animation). Στο ξανασχεδίασμα
     (Start/Stop/αποθήκευση) η νέα μπαίνει ΑΜΕΣΩΣ — και για 300ms υπήρχαν δύο #dX: το ✕ της
     νέας δενόταν στην παλιά και έμενε νεκρό («δεν με αφήνει να βγω»). Εδώ φεύγει τώρα. */
  $$('.drawer.tk-modal').forEach(el => { const o = el.closest('.ovl'); el.remove(); if (o) { o.remove(); } });
  const t = d.task, me = S.boot.me;
  /* Το «ζητούμενο» το επεξεργάζεται μόνο ο δημιουργός της εργασίας ή Full admin·
     οι υπόλοιποι το βλέπουν read-only (ο server επιβάλλει τον ίδιο κανόνα). */
  const creatorId = d.creatorId || 0;
  const canEditBrief = !!(me.full || (creatorId && me.id === creatorId));
  /* Ποιος κρατάει την εργασία — ο ίδιος κανόνας με παντού (cnpHolder). */
  const dueHolder = cnpHolder(t);
  /* Ποιος αλλάζει τι το αποφασίζει ο server (canDue / canDeadline) — ίδιος κανόνας με
     το save_task: λήξη = χειριστής + ανάδοχος + επιβλέπων· deadline = ανάδοχος + επιβλέπων. */
  const dueLock = d.canDue === undefined ? !!(dueHolder && dueHolder !== me.id) : !d.canDue;
  const schedLock = !!(t.sched && d.canDeadline === false);
  /* ball-rule: ok — δικαίωμα αλλαγής deadline (ανάδοχος/επιβλέπων), όχι «ποιανού είναι». */
  const schedWho = [t.assignee ? adminName(t.assignee) + ' (ανάδοχος)' : '', creatorId ? adminName(creatorId) + ' (επιβλέπων)' : '', 'τον Project Manager']
    .filter(Boolean).join(' ή ');
  const ovl = document.createElement('div'); ovl.className = 'ovl';   // κλικ έξω ΔΕΝ κλείνει
  const dr = document.createElement('div'); dr.className = 'drawer tk-modal';
  dr.dataset.task = id;            // ώστε να ξέρει ο επόμενος ξανασχεδιασμός σε ποια εργασία ανήκε το πρόχειρο
  /* Η αφετηρία της ζωντανής ενημέρωσης = η κατάσταση ΠΟΥ ΖΩΓΡΑΦΙΣΤΗΚΕ (όχι ο πρώτος σφυγμός). */
  if (d.stamp) { dr.dataset.stamp = cnpStampSig(d.stamp); }
  /* Το department δεν εκτελεί — εκτελεί ένας άνθρωπος από τις ομάδες που το
     εξυπηρετούν. Τους φέρνουμε πρώτους· οι υπόλοιποι μένουν διαθέσιμοι. */
  const admOpts = (sel, didFor) => {
    const dep = didFor ? (d.depts || []).find(x => x.id === +didFor) : null;
    const mem = dep ? (dep.members || []) : [];
    const opt = a => `<option value="${a.id}" ${a.id === +sel ? 'selected' : ''}>${esc(a.name)}</option>`;
    const head = '<option value="">— κανείς —</option>';
    if (!mem.length) { return head + S.boot.admins.map(opt).join(''); }
    const inD = S.boot.admins.filter(a => mem.includes(a.id));
    const out = S.boot.admins.filter(a => !mem.includes(a.id));
    return head
      + `<optgroup label="${esc(dep.name)}">${inD.map(opt).join('')}</optgroup>`
      + (out.length ? `<optgroup label="Εκτός department">${out.map(opt).join('')}</optgroup>` : '');
  };
  /* Χωρίς τόνους, ώστε η αναζήτηση στη συνομιλία να βρίσκει «Νικος» και «Νίκος». */
  const norm = x => String(x || '').toLowerCase()
    .replace(/ά/g, 'α').replace(/έ/g, 'ε').replace(/ή/g, 'η').replace(/[ίϊΐ]/g, 'ι')
    .replace(/ό/g, 'ο').replace(/[ύϋΰ]/g, 'υ').replace(/ώ/g, 'ω');
  /* Σταθερό χρώμα avatar ανά όνομα — για να ξεχωρίζει ο ομιλητής με τη ματιά
     όταν η κουβέντα έχει εκατοντάδες μηνύματα. */
  const avColor = n => { let h = 0; for (const ch of String(n)) { h = (h * 31 + ch.charCodeAt(0)) % 360; } return `hsl(${h} 42% 46%)`; };
  /* Ένα βήμα είναι είτε μια φράση είτε ένα κομμάτι κώδικα/λάθους. Ό,τι έχει αλλαγές
     γραμμής ή ```fences βγαίνει σε μονόστοιχο μπλοκ — αλλιώς δεν διαβάζεται. */
  const stepHtml = txt => {
    const v = String(txt || '');
    const fence = v.match(/^```[a-zA-Z0-9+#-]*\r?\n?([\s\S]*?)```\s*$/);
    const code = fence ? fence[1] : (v.includes('\n') ? v : null);
    return code !== null ? `<pre class="chk-code">${esc(code.replace(/\s+$/, ''))}</pre>` : esc(v);
  };
  const dayLabel = iso => {
    const ss = (iso || '').slice(0, 10); if (!ss) { return ''; }
    const d0 = new Date(ss + 'T00:00:00'), now = new Date();
    const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.round((t0 - d0) / 86400000);
    if (diff === 0) { return 'Σήμερα'; }
    if (diff === 1) { return 'Χθες'; }
    return d0.toLocaleDateString('el-GR', {day: 'numeric', month: 'long',
      year: d0.getFullYear() === now.getFullYear() ? undefined : 'numeric'});
  };
  /* Ένα μήνυμα της συνομιλίας μαζί με τα συνημμένα του. Οι εικόνες φαίνονται
     επί τόπου — δεν έχει νόημα να ανοίγεις αρχείο για να δεις screenshot.
     Τα data-* τροφοδοτούν την αναζήτηση και τα φίλτρα. */
  const cmHtml = cm => {
    const toMe = cm.to === me.id || cm.to === -1;
    const hasF = (cm.files || []).length > 0;
    return `<div class="msg ${cm.byId === me.id ? 'mine' : ''}" data-me="${toMe ? 1 : 0}" data-f="${hasF ? 1 : 0}" data-s="${esc(norm(cm.by + ' ' + cm.body))}">
    <div class="msg-h"><span class="msg-av" style="background:${avColor(cm.by)}">${esc(adminIni(cm.byId) || (cm.by || '?').slice(0, 2))}</span><b>${esc(cm.by)}</b>${cm.to !== null ? ` <span class="msg-to">→ ${cm.to === -1 ? 'όλοι' : esc(adminName(cm.to))}</span>` : ''}<span class="mut msg-t">${tShort(cm.at)}</span></div>
    <div class="msg-b">${esc(cm.body)}</div>
    ${hasF ? `<div class="msg-files">${cm.files.map(f => f.kind === 'image'
      ? `<a href="${esc(f.url)}" target="_blank" class="msg-img" title="${esc(f.name)}"><img src="${esc(f.url)}" loading="lazy" alt="${esc(f.name)}"></a>`
      : `<a href="${esc(f.url + '&dl=1')}" class="msg-file" title="${esc(f.name)}">${f.kind === 'video' ? '🎬' : f.kind === 'audio' ? '🎵' : '📎'} ${esc(f.name)}</a>`
    ).join('')}</div>` : ''}
  </div>`;
  };
  /* Η ροή με διαχωριστικά ημέρας — αλλιώς 560 μηνύματα είναι ένας τοίχος. */
  const threadHtml = () => {
    let last = '', h = '';
    (d.comments || []).forEach(cm => {
      const day = (cm.at || '').slice(0, 10);
      if (day !== last) { last = day; h += `<div class="msg-day"><span>${esc(dayLabel(cm.at))}</span></div>`; }
      h += cmHtml(cm);
    });
    return h;
  };

  /* Ο χρόνος ήταν χαμένος στη μέση της στήλης — ανεβαίνει στην κεφαλίδα, μαζί
     με την κατάσταση της χρέωσης, γιατί αυτά κοιτάς πρώτα. */
  const billMins = (d.timelogs || []).filter(l => l.billable && !l.running)
    .reduce((a, l) => a + (l.charged || l.mins || 0), 0);
  const stO = statusOf(t.status);
  /* Ο επιβλέπων = όποιος άνοιξε την εργασία (ορίζεται αυτόματα, δεν επιλέγεται). */
  const supId = creatorId || t.ball || 0;
  const chkDone = d.check.filter(x => x.done).length;
  /* Αντιδράσεις: ο κωδικός ζει στη βάση (utf8mb3 — όχι emoji), το emoji ζει εδώ. */
  const REACT = {up: '👍', ok: '✅', eyes: '👀', heart: '❤️', party: '🎉', think: '🤔', down: '👎'};
  const REACT_LBL = {up: 'Συμφωνώ', ok: 'Έγινε', eyes: 'Το είδα', heart: 'Μπράβο', party: 'Τέλεια', think: 'Το σκέφτομαι', down: 'Διαφωνώ'};
  const avaColor = aid => { const P = ['#0090dd', '#7b5cd6', '#1f9d57', '#e0a020', '#e2515f', '#0aa5a8', '#c2569b', '#5c6bc0']; return P[(+aid || 0) % P.length]; };
  const tkD = d.ticket || null;
  /* Χρεώσιμο: η απόφαση ανήκει στην ΕΡΓΑΣΙΑ και μένει. Μέχρι τις 15/9/2026 η
     προεπιλογή ήταν σκέτο «υπάρχει πελάτης → ναι» και ξαναγύριζε σε «ναι» σε κάθε
     ξαναχτίσιμο — ο χειριστής το ξετσέκαρε και δεν έμενε ποτέ. */
  const billOn = t.billDefault === null || t.billDefault === undefined ? !!d.owner : !!t.billDefault;
  dr.innerHTML = `
  <div class="drawer-h">
    <span class="dot" style="background:${d.project.color};width:12px;height:12px"></span>
    <div class="tk-head-main">
      <div class="tk-head-t" id="dTitleBox">
        <span class="tk-id" title="Αριθμός εργασίας — γράψε #${t.id} στην αναζήτηση (Ctrl+K) ή στη λίστα">#${t.id}</span>
        <h2 id="dTitle">${esc(t.title)}</h2>
        <button type="button" class="tk-ttl-edit" id="dTitleEdit" title="Αλλαγή τίτλου">${I.edit}</button>
        ${d.owner ? `<a class="tk-cust-tag" href="#/client360/${d.owner.id}" data-navclose
           title="${d.owner.via === 'project' ? 'Πελάτης του έργου' : 'Πελάτης του ticket'}">${I.user} ${esc(d.owner.name)}</a>` : ''}
        ${!d.owner ? (t.internal || d.project.kind === 'internal'
          ? `<span class="tk-cust-tag tk-internal" title="Εσωτερική διαδικασία / R&D / βελτίωση — δεν κρέμεται σε πελάτη, ο χρόνος μετρά ως κόστος">${I.box} Εσωτερικό / R&D</span>`
          : `<span class="tk-cust-tag tk-noclient" title="Δεν έχει δηλωθεί πελάτης ούτε ότι είναι εσωτερική — όρισέ το από τα πεδία δεξιά">${I.user} χωρίς πελάτη</span>`) : ''}
        ${d.project && !d.project.none ? `<a class="tk-cust-tag tk-pj-tag" href="#/board/${d.project.id}" data-navclose
           title="Το έργο στο οποίο ανήκει η εργασία${d.project.product ? ' · προϊόν: ' + esc(d.project.product) : ''}">📁 ${esc(d.project.name)}${
             d.project.product ? ` <span class="tk-pj-prod">· ${esc(d.project.product)}</span>` : ''}</a>` : ''}
        <button type="button" class="pill tk-st st-pill" id="dStPill" style="background:${stO.color || '#8291a9'}22;color:${stO.color || '#8291a9'}" title="Αλλαγή κατάστασης">${esc(stO.title || '—')} ▾</button>
        ${d.canWrite && !t.done ? `<button type="button" class="pill tk-addc" id="dAddComp" title="Πρόσθεσε στην εργασία: to-do λίστα, υποεργασία, εξάρτηση">＋ Προσθήκη ▾</button>` : ''}
        ${t.ticket
          ? `<span class="tk-flag tk-flag-tk" title="Προήλθε από ticket — προτεραιότητα στην ανάθεση">${I.ticket} Ticket${tkD ? ' #' + esc(tkD.tid) : ''}</span>`
          : t.ticketRef
            ? `<span class="tk-flag tk-flag-tk" title="Προήλθε από ticket της παλιάς πλατφόρμας — προτεραιότητα στην ανάθεση">${I.ticket} Ticket #${esc(t.ticketRef)}</span>` : ''}
        ${t.isOffer ? `<span class="tk-flag tk-flag-of" title="Αφορά προσφορά — προτεραιότητα">${I.doc} Προσφορά${t.offerRef ? ' ' + esc(t.offerRef) : (d.offer ? ' #' + d.offer.id : '')}</span>` : ''}
      </div>
      <div class="tk-sub">
        ${supId ? `<span class="tk-sup" title="Άνοιξε την εργασία και έχει την ευθύνη να την παρακολουθεί — ορίζεται αυτόματα από τον χρήστη">${I.eye} Επιβλέπων: <b>${esc(adminName(supId))}</b></span>` : ''}
        ${t.createdAt ? `<span class="tk-sup" title="Πότε άνοιξε η εργασία">${I.cal} Άνοιξε: <b>${dShort(t.createdAt)}</b></span>` : ''}
        ${t.ball ? `<span class="tk-sup tk-ball${t.ball === me.id ? ' me' : ''}" title="Η εργασία περιμένει ενέργεια από αυτόν — όσο την κρατά, της εμφανίζεται στη «Μέρα μου» του">${I.zap} Μπάλα: <b>${t.ball === me.id ? 'εσύ' : esc(adminName(t.ball))}</b></span>` : ''}
        ${((d.collabs || []).length || (d.canCollab && !t.done)) ? `<span class="tk-sup tk-collabs" title="Δουλεύουν μαζί στην εργασία, ο καθένας με το δικό του χρονόμετρο — η μπάλα μένει σε έναν">${I.users} Συνεργάτες:
          ${(d.collabs || []).map(c => `<span class="tk-collab">${esc(c.id === me.id ? 'εσύ' : c.name)}${(d.canCollab || c.id === me.id) && !t.done ? `<button type="button" data-collab-del="${c.id}" title="${c.id === me.id ? 'Αποχώρηση' : 'Αφαίρεση'}" aria-label="Αφαίρεση συνεργάτη">×</button>` : ''}</span>`).join('') || '<span class="mut">κανένας</span>'}
          ${d.canCollab && !t.done ? `<button type="button" class="tk-collab-add" id="dCollabAdd" title="Πρόσθεσε συνάδελφο που δουλεύει μαζί σου σε αυτή την εργασία">+ Πρόσθεσε</button>` : ''}</span>` : ''}
        ${(d.path && d.path.length) ? `<span class="tk-crumb" title="Διαδρομή φακέλων">${
          d.path.map(p => `<a href="#/board/${p.id}" data-navclose>${esc(p.name)}</a>`).join('<span class="tk-crumb-sep">›</span>')
        }</span>` : ''}
      </div>
    </div>
    <span class="tk-hdr">
      <span class="tk-hdr-i" title="Καταγεγραμμένος χρόνος${d.live ? ' + χρονόμετρο που τρέχει' : ''}${d.subTotal ? ' + υποεργασίες' : ''}${t.est ? ' / εκτίμηση' : ''}">⏱ <b>${fmtMin(d.total + (d.live || 0) + (d.subTotal || 0))}</b>${d.live ? `<small> (${fmtMin(d.live)} τρέχει)</small>` : ''}${d.subTotal ? `<small> (${fmtMin(d.subTotal)} υποεργασίες)</small>` : ''}${t.est ? `<small>/ ~${fmtMin(t.est)}</small>` : ''}</span>
      ${billMins ? `<span class="tk-hdr-i ${t.billOk ? 'ok' : 'warn'}" title="${t.billOk ? 'Εγκρίθηκε από το λογιστήριο' : 'Χρεώσιμος χρόνος — χρειάζεται έγκριση λογιστηρίου πριν κλείσει'}">💶 <b>${fmtMin(billMins)}</b> ${t.billOk ? '✔' : '⏳'}</span>` : ''}
      ${d.timerHere ? `<span class="tk-hdr-i live">▶ <span class="timer-live" id="tLive" style="font-size:12.5px"></span></span><button class="btn btn-sm btn-danger" id="tStop">${I.stop} Stop</button>`
        : d.canClaim ? `<button class="btn btn-sm btn-ok" id="tClaim" title="Επαναλαμβανόμενη ομάδας — ο πρώτος που την αναλαμβάνει την παίρνει">✋ Την αναλαμβάνω</button>`
        : d.canTimer === false ? ''
        : d.timerElsewhere ? `<span class="tk-hdr-i warn" title="Τρέχει χρονόμετρο σε άλλη εργασία">τρέχει αλλού</span><button class="btn btn-sm btn-ok" id="tStart">${I.play} Εδώ</button>`
        : `<button class="btn btn-sm btn-ok" id="tStart" title="Ξεκίνα χρονόμετρο σε αυτή την εργασία">${I.play} Start</button>`}
      ${(d.othersRunning || []).map(o => `<span class="tk-hdr-i live" title="Μετρά χρόνο σε αυτή την εργασία από ${esc(String(o.since || '').slice(11, 16))}">▶ ${esc(o.name)} <small>από ${esc(String(o.since || '').slice(11, 16))}</small></span>`).join('')}
    </span>
    <button class="btn btn-sm ${d.watching ? 'btn-p' : 'btn-o'}" id="dWatch"
      title="${d.watching ? 'Την παρακολουθείς — ειδοποιήσεις σε κάθε αλλαγή. Κλικ για διακοπή.' : 'Παρακολούθηση: ειδοποίηση σε κάθε αλλαγή αυτής της εργασίας.'}"
      aria-label="Παρακολούθηση εργασίας">${I.eye}${d.watchers ? ' ' + d.watchers : ''}</button>
    <button class="drawer-x" id="dX">✕</button>
  </div>
  <div class="drawer-b tk-modal-b">
    ${(() => {
      /* ⚠ Υπέρβαση εκτίμησης: φαίνεται σε όλους· ο επικεφαλής/υπεύθυνος μπορεί να ρωτήσει
         «τι γίνεται» με ένα κλικ, και εδώ φαίνεται και η απάντηση. */
      const ov = d.overrun || {};
      if (!ov.hours && !ov.days) { return ''; }
      const worst = Math.max(ov.hours ? ov.hours.pct : 0, ov.days ? ov.days.pct : 0);
      const ck = ov.checkin;
      const ckHtml = ck
        ? (ck.status === 'done'
          ? `<div class="tk-over-ck ${ck.answer === 'help' ? 'help' : 'ok'}">${ck.answer === 'help' ? '🆘' : '✅'} <b>${esc(ck.to)}</b> απάντησε ${esc(tShort(ck.doneAt || ck.at))}: ${ck.answer === 'help' ? 'χρειάζεται βοήθεια' : 'όλα καλά'}${ck.answerNote ? ` — «${esc(ck.answerNote)}»` : ''}</div>`
          : `<div class="tk-over-ck wait">💬 <b>${esc(ck.by)}</b> ρώτησε ${esc(tShort(ck.at))} — περιμένει απάντηση από ${esc(ck.to)}</div>`)
        : '';
      return `<div class="tk-over ${worst >= 100 ? 'l3' : (worst >= 50 ? 'l2' : 'l1')}">
        <div class="tk-over-h">⚠ <b>Υπέρβαση εκτίμησης</b>
          ${ov.hours ? `<span class="pill pill-warn" title="Καταγεγραμμένος χρόνος σε σχέση με την εκτίμηση">⏱ ${esc(ov.hoursText)}</span>` : ''}
          ${ov.days ? `<span class="pill pill-bad" title="Ημέρες από την έναρξη σε σχέση με το πλάνο">📅 ${esc(ov.daysText)}</span>` : ''}
          <span style="flex:1"></span>
          ${ov.canAsk ? `<button class="btn btn-sm btn-p" id="dAsk" title="Στέλνει στον ${esc(adminName(ov.agent))} ερώτηση «τι γίνεται; χρειάζεσαι βοήθεια;» — η απάντηση γυρίζει σε σένα">💬 Ρώτα τι γίνεται</button>` : ''}
        </div>
        ${ckHtml}
      </div>`;
    })()}
    <div class="card tk-brief"><div class="card-h">${I.doc || ''} <b>Το ζητούμενο</b>
      <span class="mut" style="font-weight:600;font-size:11px">— τι ακριβώς πρέπει να γίνει · γράψε <b>@Όνομα</b> για να ειδοποιήσεις συνάδελφο</span>
      ${canEditBrief ? '' : '<span class="pill pill-mut" style="margin-left:auto;flex:none" title="Το ορίζει μόνο ο δημιουργός της εργασίας">read-only</span>'}</div>
      <div class="card-b">
        ${canEditBrief
          ? rteHtml('fDescr', d.descr || '', 'Περιγραφή, βήματα, σύνδεσμοι… (@Όνομα = ειδοποίηση) · σύρε εδώ αρχεία', {min: 110, task: t.id})
            /* ΜΙΑ ΑΠΟΘΗΚΕΥΣΗ, ΣΤΑ ΔΕΞΙΑ. Εδώ υπήρχε δεύτερο κουμπί μόνο για το
               ζητούμενο — δύο «αποθηκεύσεις» στην ίδια καρτέλα, και έπρεπε να
               ξέρεις ποια σώζει τι. Το δεξί «Αποθήκευση» τα σώζει όλα, και το
               ζητούμενο μαζί. */
            + `<div class="tk-brief-foot"><span class="mut" id="dBriefHint" style="font-size:11.5px">Αποθηκεύεται αυτόματα καθώς γράφεις.</span></div>`
          : `<div class="tk-brief-ro">${d.descr && d.descr.trim() ? cnpBalanced(d.descr) : '<span class="mut">— Δεν έχει οριστεί ζητούμενο.</span>'}</div>`}
        <details class="tk-att" open><summary id="dFilesSum">${I.clip} Συνημμένα ζητουμένου<b data-attn></b></summary>
          <div id="dFiles"><div class="mut" style="font-size:12px">Φόρτωση…</div></div></details>
      </div></div>
    <div class="card tk-todo" id="dTodo" hidden></div>

    ${(() => {
      /* ── Η ροή της εργασίας, όπως συζήτηση: οι ενέργειες (posts), τα παλιά μηνύματα
         και τα ΣΥΜΒΑΝΤΑ του ιστορικού (κατάσταση, μπάλα, χρέωση, χρόνος) σε ένα
         χρονολόγιο — ποιος είπε τι, πότε, και τι άλλαξε ανάμεσα. ── */
      const EV_SKIP = {edit: 1, comment: 1};
      const evText = a => {
        const dt = esc(a.detail || '');
        if (a.action === 'status') { const m = String(a.detail || '').split('→'); return m.length === 2 ? `άλλαξε την κατάσταση σε <b class="th-st">${esc(m[1].trim())}</b> <span class="mut">(από ${esc(m[0].trim())})</span>` : `άλλαξε την κατάσταση — ${dt}`; }
        if (a.action === 'create') { return `δημιούργησε την εργασία <span class="mut">${dt}</span>`; }
        if (a.action === 'auto') { return `<span class="mut">${dt}</span>`; }
        if (a.action === 'assign') { return dt; }
        if (a.action === 'billing') { return `💶 ${dt}`; }
        if (a.action === 'time' || a.action === 'timer') { return `⏱ ${dt}`; }
        if (a.action === 'checkin') { return `❓ ${dt}`; }
        if (a.action === 'rating') { return `${/Θετική/.test(a.detail || '') ? '👍' : '👎'} <b>${dt}</b>`; }
        return dt || esc(a.action);
      };
      const items = [];
      (d.check || []).forEach(it => items.push({k: 'post', at: it.at || '', it}));
      (d.comments || []).forEach(c => items.push({k: 'msg', at: c.at || '', c}));
      (d.activity || []).forEach(a => { if (!EV_SKIP[a.action]) { items.push({k: 'ev', at: a.at || '', a}); } });
      /* Ιστορικό από GoodDay: μόνο-ανάγνωση, με τον ΑΡΧΙΚΟ συγγραφέα και ώρα. */
      const gx = d.ext;
      (gx ? gx.messages : []).forEach((m, i) => items.push({k: 'gd', at: m.at || gx.at || '', m, i}));
      items.sort((x, y) => String(x.at).localeCompare(String(y.at)) || ((x.i || 0) - (y.i || 0)));
      const SHOW = 12, hidden = Math.max(0, items.length - SHOW);
      /* Συνημμένα συζήτησης (16/10/2026): εικόνες ως μικρογραφίες, προβολή χωρίς λήψη
         (←/→ σε όλα τα αρχεία της εργασίας), ✕ μόνο σε όποιον το ανέβασε. */
      const files = list => (list || []).length ? `<div class="th-files">${list.map(f => {
        const u = f.url || (f.id ? 'api.php?a=file_get&id=' + f.id : '');
        if (!u) { return `<span class="th-file th-file-miss" title="Δεν ήρθε από το GoodDay"><span class="th-file-ic">${I.fileText || I.clip}</span><span class="th-file-n">${esc(f.name)}</span></span>`; }
        const k = cnpFileKind(f.name, f.mime);
        const fv = k !== 'other' ? ` data-fview="${esc(u)}" data-fname="${esc(f.name)}" data-fmime="${esc(f.mime || '')}" data-fgroup="th-${id}"` : '';
        const del = f.by && f.by === me.id ? `<button type="button" class="th-file-x" data-thfdel="${f.id}" title="Διαγραφή (μόνο όποιος το ανέβασε)">✕</button>` : '';
        return `<span class="th-file-w">${k === 'image' ? `<img class="th-thumb" src="${esc(u)}" loading="lazy" alt="${esc(f.name)}"${fv}>` : ''}<a class="th-file" href="${esc(u)}" target="_blank" rel="noopener" title="${esc(f.name)}"${fv}>
          <span class="th-file-ic">${I.fileText || I.clip}</span><span class="th-file-n">${esc(f.name)}</span>${f.sizeh ? `<span class="mut">${esc(f.sizeh)}</span>` : ''}</a>${del}</span>`;
      }).join('')}</div>` : '';
      const groupReacts = rs => { const g = {}; (rs || []).forEach(r => { (g[r.code] = g[r.code] || {code: r.code, n: 0, who: [], mine: false}); g[r.code].n++; g[r.code].who.push(r.by); if (r.byId === me.id) { g[r.code].mine = true; } }); return Object.values(g); };
      /* Χωρίς συγγραφέα (βήμα από module ή παλιά εγγραφή): ουδέτερο avatar, όχι «?». */
      const ava = (aid, name) => aid
        ? `<span class="th-ava" style="background:${avaColor(aid)}" title="${esc(name || '')}">${esc(adminIni(aid) || String(name || '?').slice(0, 2).toUpperCase())}</span>`
        : `<span class="th-ava th-ava-sys" title="Βήμα εργασίας">${I.checkSquare}</span>`;
      const GD_FLAG = {fallback_plain: 'απλό κείμενο', link_dropped: 'αφαιρέθηκε μη ασφαλής σύνδεσμος', bad_date: 'χωρίς αναγνώσιμη ώρα', rtf_no_root: 'άγνωστη μορφή κειμένου', draft_atomic: 'ενσωματωμένο αντικείμενο → σύνδεσμος', gone_in_source: 'σβήστηκε στο GoodDay'};
      const gdRow = (m, hide) => {
        const tag = `<span class="th-gd" title="Από GoodDay${m.byId ? '' : ' — ' + esc(m.srcName + (m.srcEmail ? ' <' + m.srcEmail + '>' : '')) + ': χωρίς αντίστοιχο συνάδελφο'}">GoodDay${m.byId ? '' : ' · χωρίς αντιστοίχιση'}</span>`;
        const av = m.byId ? ava(m.byId, m.by) : `<span class="th-ava th-ava-gd" title="${esc(m.srcName || '')}">${esc(String(m.srcName || '?').split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase())}</span>`;
        const when = m.at ? tShort(m.at) : 'χωρίς ώρα';
        if (m.kind !== 'text') {
          const what = m.kind === 'status' ? 'άλλαξε κατάσταση στο GoodDay' : (m.kind === 'time' ? 'κατέγραψε χρόνο στο GoodDay' : 'κενή καταχώρηση στο GoodDay');
          return `<div class="th-item th-ev th-gdi${hide}">${av}<div class="th-main"><span class="th-evt"><b>${esc(m.by)}</b> ${what} ${tag}</span><span class="th-time">${esc(when)}</span></div></div>`;
        }
        const fl = (m.flags || []).filter(f => GD_FLAG[f] || f.indexOf('unknown_node:') === 0 || f.indexOf('unknown_block:') === 0)
          .map(f => `<span class="pill pill-mut">${esc(GD_FLAG[f] || 'άγνωστο στοιχείο — κρατήθηκε το κείμενο')}</span>`).join(' ');
        return `<div class="th-item th-post th-gdi${hide}">${av}<div class="th-main">
          <div class="th-head"><b>${esc(m.by)}</b>${tag}${m.toName ? `<span class="mut" style="font-size:11px">προς ${esc(m.toName)}</span>` : ''}<span class="th-time" title="GoodDay: ${esc(m.atSrc || '')}">${esc(when)}${m.editAt ? ' · διορθώθηκε' : ''}</span></div>
          <div class="th-body">${cnpBalanced(m.html || '')}</div>
          ${fl ? `<div class="th-gdf">${fl}</div>` : ''}
          ${m.attachments && m.attachments.length ? files(m.attachments.filter(a => a.id).map(a => ({id: a.id, name: a.name, sizeh: a.size ? (a.size > 1048576 ? (a.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(a.size / 1024)) + ' KB') : ''})))
            + (m.attachments.some(a => !a.id) ? `<div class="th-gdf"><span class="pill pill-warn">δεν ήρθε</span> ${m.attachments.filter(a => !a.id).map(a => esc(a.name)).join(', ')}</div>` : '') : ''}
        </div></div>`;
      };
      const row = (x, i) => {
        const hide = i < hidden ? ' th-hid' : '';
        if (x.k === 'gd') { return gdRow(x.m, hide); }
        if (x.k === 'ev') { const a = x.a; return `<div class="th-item th-ev${hide}">${ava(a.byId, a.by)}<div class="th-main"><span class="th-evt"><b>${esc(a.by)}</b> ${evText(a)}</span><span class="th-time">${tShort(a.at)}</span></div></div>`; }
        if (x.k === 'msg') { const c = x.c; return `<div class="th-item th-post th-legacy${hide}">${ava(c.byId, c.by)}<div class="th-main">
          <div class="th-head"><b>${esc(c.by)}</b><span class="mut" style="font-size:11px">μήνυμα${c.to && c.to > 0 ? ' προς ' + esc(adminName(c.to)) : ''}</span><span class="th-time">${tShort(c.at)}</span></div>
          <div class="th-body">${esc(c.body || '').replace(/\n/g, '<br>')}</div>${files(c.files)}</div></div>`; }
        const it = x.it; const reacts = groupReacts(it.reacts);
        return `<div class="th-item th-post${it.done ? ' done' : ''}${hide}" data-crow="${it.id}" id="thp${it.id}">
          ${ava(it.byId, it.by)}
          <div class="th-main">
            <div class="th-head">
              ${t.isDelivery ? `<input type="checkbox" class="act-chk" data-chk="${it.id}" ${it.done ? 'checked' : ''} title="Ενέργεια παράδοσης">` : ''}
              <b>${esc(it.by || 'Βήμα εργασίας')}</b>
              <span class="th-time">${tShort(it.at)}</span>
              <span style="flex:1"></span>
              <button type="button" class="th-btn" data-react="${it.id}" title="Αντίδραση">☺</button>
              <button type="button" class="th-btn" data-more="${it.id}" title="Ενέργειες πάνω σε αυτό">⋯</button>
            </div>
            <div class="act-body th-body" data-ctext="${it.id}">${it.fmt === 'html' ? cnpBalanced(it.title) : stepHtml(it.title)}</div>
            ${files(it.files)}
            ${reacts.length ? `<div class="th-reacts">${reacts.map(r => `<button type="button" class="th-react${r.mine ? ' mine' : ''}" data-rc="${r.code}" data-rid="${it.id}" title="${esc(r.who.join(', '))}">${REACT[r.code] || r.code} ${r.n}</button>`).join('')}</div>` : ''}
            <span hidden><button type="button" data-cedit="${it.id}"></button><button type="button" data-cattach="${it.id}"></button><button type="button" data-cdelstep="${it.id}"></button></span>
          </div></div>`;
      };
      return `<div class="card tk-step"><div class="card-h">💬 <b>Συζήτηση & ενέργειες</b>
      <span class="pill ${t.isDelivery ? (chkDone >= d.check.length && d.check.length ? 'pill-ok' : 'pill-mut') : 'pill-mut'}" style="flex:none">${t.isDelivery ? chkDone + '/' + d.check.length : d.check.length}</span>
      <span class="mut" style="font-weight:600;font-size:11px">— ποιος είπε τι και τι άλλαξε · <b>@Όνομα</b> ειδοποιεί · επικόλλησε εικόνα · <b>Enter</b> νέα γραμμή, <b>Ctrl+Enter</b> ή «Καταχώριση» καταχωρεί</span></div>
      <div class="card-b">
        ${!gx && d.canWrite && cnpCan('projects.goodday') ? `<div class="th-gdlink"><button type="button" class="btn btn-sm btn-o" id="gdLinkGo">🔗 Σύνδεση με εργασία GoodDay</button>
          <span class="mut">αν η εργασία μεταφέρθηκε με το χέρι — φέρνει ιστορικό, αρχεία, υποεργασίες και όσα πεδία διαλέξεις</span></div>` : ''}
        ${gx ? `<div class="th-gdbar">${I.link} Εισαγωγή από GoodDay <a href="${esc(gx.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(gx.ext)}</b></a>
          ${gx.sourceStatus && gx.sourceStatus.name ? `· εκεί: <b>${esc(gx.sourceStatus.name)}</b>` : ''}
          · ${gx.messages.filter(m => m.kind === 'text').length} μηνύματα ιστορικού · ${esc(gx.by)}, ${esc(tShort(gx.at))}
          <span class="mut">— μόνο ανάγνωση, με αρχικό συντάκτη &amp; ώρα${gx.syncedAt ? ' · τελευταίος συγχρονισμός ' + esc(tShort(gx.syncedAt)) + (gx.syncedBy ? ' (' + esc(gx.syncedBy) + ')' : '') : ''}</span>
          ${gx.transfer === 'ok' ? '<span class="pill pill-ok" title="Στο GoodDay σημειώθηκε TRANSFERRED to CloudOn Projects">TRANSFERRED ✓</span>'
            : `<span class="pill pill-warn" title="${esc(gx.transfer || 'Η εργασία εισήχθη πριν μπει η σήμανση — πάτα «Ξανά από GoodDay»')}">GoodDay: όχι ακόμη TRANSFERRED</span>`}
          ${d.canWrite ? '<button type="button" class="btn btn-sm btn-o" id="gdResyncGo" title="Ξαναδιαβάζει όλη την εργασία από το GoodDay: νέα μηνύματα, αρχεία, υποεργασίες· πεδία αλλάζουν μόνο αν δεν τα πείραξε κανείς εδώ">↻ Ξανά από GoodDay</button>' : ''}
          ${gx.subs && gx.subs.total > gx.subs.imported && d.canWrite ? `<button type="button" class="btn btn-sm btn-p" id="gdSubsGo">Φέρε τις ${gx.subs.total - gx.subs.imported} υποεργασίες από GoodDay</button>` : ''}
          ${gx.filesMissing && d.canWrite ? `<button type="button" class="btn btn-sm btn-o" id="gdFilesGo">Ξαναδοκίμασε ${gx.filesMissing} αρχεία που δεν ήρθαν</button>` : ''}</div>` : ''}
        <div id="dCheck" class="th" data-ui="th:${t.id}" data-ui-cls="th-all">
          ${hidden ? `<button type="button" class="th-more" id="thMore" data-ui="th:${t.id}" data-ui-toggle="th:${t.id}"><span class="ui-when-closed">${I.chev} ${hidden} παλαιότερα</span><span class="ui-when-open">${I.chev} Απόκρυψη ${hidden} παλαιότερων</span></button>` : ''}
          ${items.map(row).join('') || '<div class="mut" style="font-size:12.5px;padding:8px 2px">Καμία ενέργεια ακόμη — γράψε την πρώτη από κάτω.</div>'}
        </div>
        <div class="act-composer">
          ${actTbHtml()}
          <div class="act-edit" id="chkNew" contenteditable="true" data-task="${t.id}" data-ph="Τι έκανες ή τι πρέπει να γίνει… · @όνομα για να ειδοποιήσεις · επικόλλησε εικόνα με Ctrl+V"></div>
          ${/* ΚΑΤΑΧΩΡΕΙ ΤΟ ENTER. Το κουμπί ήταν μια τρίτη κίνηση για κάτι που
               γράφεις σαν μήνυμα — και κρατούσε ύψος που έσπρωχνε τη συζήτηση
               κάτω. Shift+Enter για νέα γραμμή, όπως παντού. */''}
          ${/* Αρχεία που περιμένουν την καταχώρηση: προβολή πριν φύγουν, ✕ για αφαίρεση. */''}
          <div class="act-files" id="chkFiles" hidden></div>
          <div class="act-foot">
            <button type="button" class="btn btn-sm btn-o" id="chkClip" title="Επισύναψη αρχείου στη νέα ενέργεια">${I.clip}</button>
            ${/* ΜΕ ΜΙΑ ΥΠΟΒΟΛΗ: μήνυμα + μπάλα σε + νέα κατάσταση (2/10/2026). Κενά = όπως πριν. */''}
            ${(d.canBall || d.canWrite) && !t.done ? cnpReplySelects(t.ball, t.status, 'chk', !!d.canWrite) : ''}
            <span class="tk-draft" id="chkDraft" hidden title="Ό,τι έγραψες και δεν καταχώρησες κρατιέται σε αυτή τη συσκευή όταν κλείνεις την εργασία">📝 πρόχειρο
              <button type="button" class="btn btn-sm btn-o" id="chkDraftClr" title="Άδειασε μήνυμα, χρόνο και επιλογές">Καθαρισμός</button></span>
            <span class="mut" id="chkHint" style="font-size:11px;flex:1"></span>
            <span class="mut act-tip"><b>Enter</b> νέα γραμμή · <b>Ctrl+Enter</b> καταχώριση</span>
            ${/* (23/10/2026) Η καταχώριση γίνεται ΜΟΝΟ ρητά: το Enter έστελνε μισές λίστες και
                 μισά μηνύματα. Κουμπί με όνομα, όχι εικονίδιο — είναι η κύρια πράξη εδώ. */''}
            <button type="button" class="btn btn-sm btn-p act-send" id="chkGo" title="Καταχώριση (Ctrl+Enter)">${I.send} Καταχώριση</button>
          </div>
          <input type="file" id="chkFile" multiple hidden>
        </div>
        ${d.legacyFiles && d.legacyFiles.length ? `<details class="tk-att" id="dCheckAtt" style="margin-top:10px">
          <summary>${I.clip} Παλαιά συνημμένα ενεργειών <b>${d.legacyFiles.length}</b></summary>
          <div id="dCheckFiles"><div class="mut" style="font-size:12px">Φόρτωση…</div></div></details>` : ''}
      </div></div>`;
    })()}

    ${t.done ? `<div class="card done-card"><div class="card-b">
      <b>✔ Ολοκληρώθηκε</b> <span class="mut">${esc(tShort(t.doneAt))}${t.doneBy ? ' — ' + esc(adminName(t.doneBy)) : ''}</span>
      ${t.doneNote ? `<div class="done-note">${esc(t.doneNote)}</div>` : '<div class="mut" style="font-size:12px;margin-top:4px">Χωρίς σημείωμα.</div>'}
      <div class="mut" style="font-size:12px;margin-top:7px">🔒 Κλειδωμένη — τίποτα δεν αλλάζει όσο είναι ολοκληρωμένη.
        Την πάτησες κατά λάθος; Το ξανάνοιγμα τη γυρίζει εκεί που ήταν.</div>
      <button class="btn btn-sm btn-p" id="dReopen" style="margin-top:9px">↩ Ξανάνοιγμα για επεξεργασία</button>
    </div></div>` : ''}

    <div class="card tk-side tk-time"><div class="card-h">⏱ Χρόνος
      <span class="mut" style="font-weight:600">${fmtMin(d.total + (d.live || 0) + (d.subTotal || 0))}${d.live ? ' (' + fmtMin(d.live) + ' τρέχει)' : ''}${d.subTotal ? ' (' + fmtMin(d.subTotal) + ' υποεργασίες)' : ''}${t.est ? ' / ~' + fmtMin(t.est) : ''}</span>
      ${d.timelogs.length > 3 ? `<span class="mut" style="margin-left:auto;font-size:11px">${d.timelogs.length} καταχωρήσεις</span>` : ''}</div>
    <div class="card-b">
      ${t.est ? `<div class="bar" style="margin-bottom:9px"><span class="${(statusOf(t.status) || {}).noOverrun ? 'ok' : (d.total + (d.live || 0) + (d.subTotal || 0)) > t.est ? 'bad' : (d.total + (d.live || 0) + (d.subTotal || 0)) > t.est * .8 ? 'warn' : 'ok'}" style="width:${Math.min(100, Math.round((d.total + (d.live || 0) + (d.subTotal || 0)) / t.est * 100))}%"></span></div>` : ''}
      <div class="tk-time-row">
        <input class="inp" id="tMins" type="number" min="1" placeholder="λεπτά">
        ${d.owner ? `<label class="tk-bill" title="Χρεώσιμος χρόνος προς τον πελάτη — χρειάζεται έγκριση λογιστηρίου.&#10;Η επιλογή ΜΕΝΕΙ στην εργασία: ό,τι ορίσεις εδώ ισχύει και την επόμενη φορά."><input type="checkbox" id="tBill" ${billOn ? 'checked' : ''}> ${I.coin} Χρεώσιμο</label>` : ''}
        <input class="inp" id="tNote" placeholder="σημείωση">
        <button class="btn btn-sm btn-p" id="tAdd">Καταχώρηση</button>
      </div>
      ${!d.owner ? `<div class="mut" style="font-size:11px;margin-top:6px">${d.project.kind === 'internal'
        ? 'Εσωτερική ανάπτυξη — ο χρόνος μετριέται ως κόστος, δεν χρεώνεται σε πελάτη.'
        : 'Χωρίς πελάτη — ο χρόνος δεν χρεώνεται πουθενά.'}</div>` : ''}
      ${d.scClient ? `<div class="mut" style="font-size:11px;margin-top:6px">Πελάτης: <b>${esc(d.scClient)}</b> — τα χρεώσιμα αφαιρούν προαγορά</div>` : ''}
      ${billMins ? `<div class="bill-gate ${t.billOk ? 'ok' : ''}">
        <div><b>${t.billOk ? '✔ Η χρέωση εγκρίθηκε' : '⏳ Εκκρεμεί έγκριση χρέωσης'}</b>
          <div class="mut" style="font-size:11px">${t.billOk
            ? `${esc(t.billOkBy ? adminName(t.billOkBy) : '')}${t.billOkAt ? ' · ' + tShort(t.billOkAt) : ''}`
            : `${fmtMin(billMins)} χρεώσιμος χρόνος — η εργασία δεν κλείνει πριν εγκριθεί`}</div></div>
        ${(d.billApprover || {}).me
          ? `<button class="btn btn-sm ${t.billOk ? 'btn-o' : 'btn-p'}" id="dBillOk">${t.billOk ? 'Ανάκληση' : 'Έγκριση χρέωσης'}</button>`
          : `<span class="mut" style="font-size:11px;text-align:right">${(d.billApprover || {}).name
              ? 'εγκρίνει μόνο<br><b>' + esc(d.billApprover.name) + '</b>' : 'μόνο ο διαχειριστής'}</span>`}
      </div>` : ''}
      ${(() => {
        if (!d.timelogs.length) { return ''; }
        /* Ομαδοποίηση ανά χειριστή — μία γραμμή/χρόνος συνολικά, με ανάλυση σε
           κλικ (28/9/2026): μια εργασία με πολλούς χειριστές γέμιζε το πλάι με
           δεκάδες καταχωρήσεις ("κατεβατάρι"), δεν φαινόταν καθόλου ποιος πήρε
           πόσο χρόνο χωρίς να τα προσθέσεις όλα με το μάτι. Ταξινόμηση φθίνουσα
           κατά σύνολο — ο βαρύτερος χειριστής πρώτος, αυτός που "ξέφυγε" φαίνεται αμέσως. */
        const groups = new Map();
        d.timelogs.forEach(l => {
          const key = l.byId || l.by;
          if (!groups.has(key)) { groups.set(key, {name: l.by, mins: 0, running: false, items: []}); }
          const g = groups.get(key);
          if (l.running) { g.running = true; } else { g.mins += l.mins; }
          g.items.push(l);
        });
        /* Ανάλυση ανά καταχώρηση σε στοιχισμένες στήλες (28/9/2026): ημερομηνία,
           έναρξη–λήξη, διάρκεια, πηγή. Η χειροκίνητη καταχώρηση δεν έχει ώρα
           έναρξης — δείχνουμε μόνο πότε καταχωρήθηκε, δεν επινοούμε ώρες. */
        const hhmm = s => s ? String(s).slice(11, 16) : '';
        const dmy = s => s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '';
        /* Χρέωση ΠΡΩΤΗ και ως σύμβολο (€ χρεώσιμο · – όχι), πηγή ως εικονίδιο: η
           πλήρης λέξη υπάρχει στο tooltip, όχι στη στήλη — το πλαϊνό είναι στενό. */
        const logRow = l => `<tr class="tk-lrow">
          <td class="tk-lb">${!d.owner ? '<span class="tk-bill-s off" title="Χωρίς πελάτη — ο χρόνος δεν χρεώνεται πουθενά">–</span>'
            : l.running ? '<span class="tk-bill-s off" title="Σε εξέλιξη — η χρέωση ορίζεται όταν σταματήσει">·</span>' : `<button type="button" class="tk-bill-s${l.billable ? ' on' : ''} tk-billtog"
            data-tbill="${l.id}" data-on="${l.billable ? 1 : 0}"
            title="${l.billable ? 'Χρεώσιμο — ' + fmtMin(l.charged || l.mins) : 'Χωρίς χρέωση'} · κλικ για αλλαγή">${l.billable ? '€' : '–'}</button>`}</td>
          <td>${dmy(l.start || l.end || l.at)}</td>
          <td class="tk-lt">${l.src === 'timer'
            ? `${hhmm(l.start)}–${l.running ? '<span class="pill pill-ok" style="font-size:9px">τώρα</span>' : hhmm(l.end)}`
            : `<span class="mut" title="Χειροκίνητη καταχώρηση — δεν υπάρχει ώρα έναρξης">— · ${hhmm(l.end)}</span>`}</td>
          <td class="tk-ld"><b>${l.running ? '…' : fmtMin(l.mins)}</b></td>
          <td><span class="tk-src ${l.src}" title="${l.src === 'timer' ? 'Μετρήθηκε από το χρονόμετρο' : 'Καταχωρήθηκε χειροκίνητα'}">${l.src === 'timer' ? '⏱' : '✎'}</span></td>
        </tr>${l.note ? `<tr class="tk-lnote"><td></td><td colspan="4" class="mut">${esc(l.note)}</td></tr>` : ''}`;
        const rows = [...groups.values()].sort((a, b) => b.mins - a.mins).map(g => `<div class="tk-person" data-ui="tkp:${t.id}:${esc(g.name)}" data-ui-cls="open">
          <button type="button" class="tk-person-h" data-ui-toggle="tkp:${t.id}:${esc(g.name)}">
            <svg class="chev" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>
            <b>${esc(g.name)}</b>${g.running ? '<span class="pill pill-ok" style="font-size:9px">▶ τώρα</span>' : ''}
            <span class="mut" style="margin-left:auto">${fmtMin(g.mins)}${g.items.length > 1 ? ' · ' + g.items.length + '×' : ''}</span>
          </button>
          <div class="tk-person-b">
            ${(() => { const man = g.items.filter(l => l.src === 'manual' && !l.running).reduce((s, l) => s + l.mins, 0);
              return `<div class="mut tk-psum">χρονόμετρο <b>${fmtMin(g.mins - man)}</b> · χειροκίνητα <b>${fmtMin(man)}</b></div>`; })()}
            <table class="tk-ltab"><thead><tr><th title="€ χρεώσιμο · – χωρίς χρέωση">€</th><th>Ημ/νία</th><th>Έναρξη–Λήξη</th><th>Διάρκεια</th><th title="⏱ χρονόμετρο · ✎ χειροκίνητα">Πηγή</th></tr></thead>
            <tbody>${g.items.map(logRow).join('')}</tbody></table></div>
        </div>`).join('');
        return `<div class="mut" style="font-size:10.5px;margin-top:8px">Κλικ σε χειριστή για ανάλυση ανά καταχώρηση — εκεί αλλάζεις και τη χρέωση.</div>
        <div style="margin-top:4px" id="tLogs">${rows}</div>`;
      })()}
    </div></div>

    <div class="card tk-side"><div class="card-b">
      <div class="frow tk-frow">
        <div><label class="lbl">Ανάθεση <span class="mut" style="font-weight:400">— ποιος την εκτελεί</span></label>
          <select class="inp" id="fAssignee" data-combo>${admOpts(t.assignee, t.dept)}</select></div>
        <div><label class="lbl">${I.zap} Μπάλα <span class="mut" style="font-weight:400">— ποιος δρα τώρα</span></label>
          <select class="inp" id="fBall" data-combo><option value="">— σε κανέναν —</option>
          ${S.boot.admins.map(a => `<option value="${a.id}" ${a.id === t.ball ? 'selected' : ''}>${esc(a.name)}${a.id === me.id ? ' (εσύ)' : ''}</option>`).join('')}</select>
          <div class="mut" style="font-size:11px;margin-top:3px">Όσο την κρατάς, η εργασία μένει στη «Μέρα μου» σου.</div></div>
        <div><label class="lbl">Προτεραιότητα</label>
          <select class="inp" id="fPrio" data-combo data-ic="prio">
            ${cnpPrioOpts(t.prio)}</select></div>
        <div><label class="lbl">Τύπος</label><select class="inp" id="fType" data-combo data-ic="type"><option value="">— γενικό —</option>
          ${S.boot.types.map(ty => `<option value="${ty.id}" ${ty.id === t.type ? 'selected' : ''}>${esc(ty.name)}</option>`).join('')}</select></div>
        <div><label class="lbl">Department</label>
          <select class="inp" id="fDept" data-combo><option value="">— χωρίς department —</option>
          ${(d.depts || []).map(u => `<option value="${u.id}" ${u.id === t.dept ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></div>
        <div><label class="lbl">Έναρξη <span class="mut" style="font-weight:400">— ημ/νία &amp; ώρα</span></label>
          <div class="dt2"><input type="date" class="inp" id="fStart" value="${t.start || ''}">
            ${timeInput('fStartT', t.startT, 'title="Προαιρετικό — κενό = όλη η μέρα"')}</div></div>
        ${/* Η ΛΗΞΗ ΕΙΝΑΙ ΤΟΥ ΧΕΙΡΙΣΤΗ. Όποιος ανοίγει την εργασία ορίζει έναρξη και
             deadline· το «πότε θα τελειώσει» το δηλώνει αυτός που θα το κάνει.
             Ο server επιβάλλει τον ίδιο κανόνα — εδώ απλώς φαίνεται. */''}
        <div><label class="lbl">Λήξη <span class="mut" style="font-weight:400">— ημ/νία &amp; ώρα${dueLock ? ' · το δηλώνει ο χειριστής' : ''}</span></label>
          <div class="dt2"><input type="date" class="inp" id="fDue" value="${t.due || ''}" ${dueLock ? 'disabled' : ''}>
            ${timeInput('fDueT', t.dueT, (dueLock ? 'disabled ' : '') + 'title="Προαιρετικό — κενό = όλη η μέρα"')}</div>
          ${dueLock ? `<div class="mut" style="font-size:11px;margin-top:3px">Τη συμπληρώνει ο/η <b>${esc(adminName(dueHolder))}</b> — την αλλάζουν επίσης ${esc(schedWho)}.</div>` : ''}</div>
        <div><label class="lbl">${I.flag || ''} Deadline <span class="mut" style="font-weight:400">— το μετακινούν μόνο ανάδοχος &amp; επιβλέπων</span></label>
          <input type="date" class="inp" id="fSched" value="${t.sched || ''}" ${schedLock ? 'disabled' : ''}>
          <div class="mut" style="font-size:11px;margin-top:3px">${schedLock
            ? `Δεν μετατίθεται από εσένα — ζήτα το από ${esc(schedWho)}.`
            : 'Έναρξη/Λήξη = πότε θα δουλευτεί. Deadline = πότε ΠΡΕΠΕΙ να έχει τελειώσει.'}</div></div>
      </div>
      <label class="tk-offer" title="Σήμανε την εργασία ως σχετική με προσφορά — φαίνεται στις κάρτες και παίρνει προτεραιότητα">
        <input type="checkbox" id="fOffer" ${t.isOffer ? 'checked' : ''}> ${I.doc} <b>Αφορά προσφορά</b> <span class="mut">— προτεραιότητα</span></label>
      <div class="tk-offer-box" id="fOfferBox" ${t.isOffer ? '' : 'hidden'}>
        ${d.offer ? `<div class="tk-offer-lnk">${t.offerRef ? `<span class="mut" style="font-size:11.5px">Αρ. <b>${esc(t.offerRef)}</b></span>` : ''}<button type="button" class="pill pill-info" id="fOfferOpen" title="Άνοιγμα της προσφοράς">${I.doc} ${esc(d.offer.title)} · ${esc(d.offer.stageName)}${d.offer.amount ? ' · ' + fmtEur(d.offer.amount) : ''}</button>
            <button type="button" class="th-btn" id="fOfferUnlink" title="Λύσιμο από αυτή την προσφορά">✕</button></div>`
          : `<div class="tk-offer-ref"><label class="lbl" style="margin:0 0 3px">Αρ. προσφοράς</label>
              <input class="inp" id="fOfferRef" value="${esc(t.offerRef || '')}" placeholder="π.χ. CLD-2026-2600005 ή #57" title="Γράψε τον αριθμό/κωδικό της προσφοράς. Αν είναι δική μας, δένεται μόνη της.">
              <div class="mut" style="font-size:10.5px;margin-top:3px">Αποθηκεύεται μόνο του. Αν είναι δική μας προσφορά, δένεται αυτόματα.</div></div>
            <details class="tk-offer-more"><summary class="mut" style="cursor:pointer;font-size:11px">ή διάλεξε από τις προσφορές του πελάτη / νέα / ζήτα από συνάδελφο</summary>
            <select class="inp" id="fOfferSel" title="Δέσε με υπάρχουσα προσφορά του πελάτη" style="margin-top:6px"><option value="">— δέσε με υπάρχουσα προσφορά… —</option></select>
            <div class="tk-offer-acts">
              ${cnpCan('clients.offers.create') ? `<button type="button" class="btn btn-sm btn-p" id="fOfferNew">${I.plus} Νέα προσφορά</button>` : ''}
              <button type="button" class="btn btn-sm btn-o" id="fOfferAsk" title="Ζήτα από συνάδελφο να φτιάξει την προσφορά — θα ειδοποιηθεί και θα μείνει στις εκκρεμότητές του">📣 Ζήτα από συνάδελφο…</button>
            </div>
            ${d.offerReq ? `<div class="mut" style="font-size:11px;margin-top:5px">${d.offerReq.status === 'open' ? '⏳' : '✓'} Ζητήθηκε από <b>${esc(d.offerReq.by)}</b> προς <b>${esc(d.offerReq.to)}</b> · ${tShort(d.offerReq.at)}${d.offerReq.status === 'open' ? ' — εκκρεμεί' : ''}</div>` : ''}</details>`}
      </div>
      ${!d.owner ? `<div class="tk-src" title="Εσωτερική διαδικασία / R&D: δεν κρέμεται σε πελάτη — ο χρόνος μετρά ως κόστος, δεν χρεώνεται">
        <span class="mut">Αφορά:</span>
        <button type="button" class="src-chip${t.internal ? ' on' : ''}" id="fInternalChip">${I.box} Εσωτερικό / R&D</button>
        ${!t.internal ? '<span class="mut" style="font-size:11px">— ή δέσε την σε έργο πελάτη</span>' : ''}
        <input type="hidden" id="fInternal" value="${t.internal ? 1 : 0}">
      </div>` : ''}
      <div class="tk-src" title="Από ποιο κανάλι μας ήρθε το αίτημα">
        <span class="mut">Ήρθε από:</span>
        ${[['phone', '📞 Τηλεφωνική'], ['email', '✉ Email']].map(([k, lb]) =>
          `<button type="button" class="src-chip${t.source === k ? ' on' : ''}" data-src="${k}">${lb}</button>`).join('')}
        ${t.ticket ? `<span class="src-chip on" style="cursor:default" title="Δεμένη σε ticket">${I.ticket} Ticket</span>` : ''}
        <input type="hidden" id="fSource" value="${esc(t.source || '')}">
      </div>
      ${t.ticket
        ? `<label class="tk-tkref linked" title="Η εργασία είναι δεμένη σε ticket του WHMCS — ο αριθμός έρχεται από εκεί και δεν αλλάζει χειροκίνητα">
            ${I.ticket} <b>Ticket</b>
            <a class="tk-tkref-no" href="#/inbox/${t.ticket}" data-navclose>#${esc(tkD ? tkD.tid : t.ticket)}</a>
            ${t.ticketRef ? `<span class="mut">·</span> <b>WordPress</b> <a class="tk-tkref-no" href="https://cloudon.gr/wp-admin/post.php?action=edit&post=${encodeURIComponent(t.ticketRef)}" target="_blank" rel="noopener" title="Το ticket στο WordPress (Awesome Support)">#${esc(t.ticketRef)}</a>` : ''}
            <span class="mut" style="margin-left:auto">από το WHMCS — αυτόματα</span></label>`
        : `<label class="tk-tkref" title="Για εργασίες που ήρθαν από την ΠΑΛΙΑ πλατφόρμα ticket. Τα ticket του WHMCS συμπληρώνονται μόνα τους.">
            ${I.ticket} <b>Ticket</b>
            <input class="inp" id="fTkRef" placeholder="π.χ. 4821" maxlength="40" value="${esc(t.ticketRef || '')}">
            <span class="mut" style="margin-left:auto">παλιά πλατφόρμα</span></label>`}
      <label class="tk-est" title="Πόσο υπολογίζει ο τεχνικός ότι θα του πάρει. Φαίνεται στην κάρτα δίπλα στον πραγματικό χρόνο, και μετράει στον φόρτο της ομάδας.">
        ⏱ <b>Εκτίμηση</b>
        <input class="inp" id="fEst" inputmode="decimal" placeholder="π.χ. 1,5"
          value="${t.est ? String(Math.round(t.est / 60 * 100) / 100).replace('.', ',') : ''}">
        <span class="mut">ώρες</span>
        <span class="mut" id="fEstHint" style="margin-left:auto">${t.est ? '= ' + fmtMin(t.est) : ''}</span></label>
      ${/* Τα πεδία σώζονται μόνα τους· το κουμπί μένει για «τελείωσα, κλείσ᾽ το». */''}
      <div class="tk-auto"><span class="tk-auto-d"></span><span id="dAutoS">αποθηκεύεται μόνο του</span></div>
      ${/* ΧΩΡΙΣ ΚΟΥΜΠΙ ΑΠΟΘΗΚΕΥΣΗΣ. Αφού τα πεδία σώζονται μόνα τους, ένα κουμπί
           «Αποθήκευση» δεν έχει τι να κάνει — και όσο υπάρχει, σε βάζει να
           αναρωτιέσαι αν χρειάζεται να το πατήσεις. Κλείνεις με το ✕. */''}
      <div class="tk-actions">
        ${t.done ? '' : '<button class="btn btn-ok" id="dDone">✔ Ολοκλήρωση</button>'}
        ${t.done ? '' : `<button class="btn btn-o" id="dHand" title="Τελείωσε το δικό σου κομμάτι — δώσε τη σκυτάλη στον επόμενο">${I.zap} Παράδοση</button>`}
        ${d.canAsk ? `<button class="btn btn-o" id="dAskDelay"
          title="Στέλνει στον ${esc(d.holderName || '')} ερώτηση που ΠΡΕΠΕΙ να απαντηθεί — ο κύκλος κλείνει με την απάντησή του">❓ Γιατί καθυστερεί;</button>` : ''}
        <button class="btn btn-o" id="dHelp" title="Ζήτα ζωντανά τη βοήθεια συναδέλφου για αυτό">${I.sos} Βοήθεια</button>
        <button class="btn btn-o" id="dShare" title="Στείλε την εργασία σε συνάδελφο (chat) ή σε email">${I.link} Στείλε</button>
        ${d.canDelete ? `<button class="btn btn-o" id="dDel" style="color:var(--bad);margin-left:auto"
          title="${d.delLeft ? 'Την άνοιξες εσύ — μπορείς να τη διαγράψεις για ' + Math.ceil(d.delLeft / 60) + ' ακόμη λεπτά' : 'Διαγραφή εργασίας (διαχειριστής)'}">${I.trash} Διαγραφή</button>` : ''}
      </div>
      <div class="tk-pills">
        ${d.project.none
          ? `<span class="pill pill-warn" title="Η εργασία ανήκει μόνο σε department, δεν είναι μέρος έργου">Χωρίς έργο</span>`
          : `<a class="pill pill-mut" href="#/board/${d.project.id}" data-navclose title="Board του έργου">${I.board} ${esc(d.project.name)}</a>`}
        ${d.canWrite ? `<button class="pill pill-act" id="dPjMove" title="Άλλαξε το έργο στο οποίο ανήκει η εργασία">${I.folder} ${d.project.none ? 'Βάλ᾽ τη σε έργο' : 'Αλλαγή έργου'}</button>` : ''}
        ${(() => { const u = (d.depts || []).find(x => x.id === t.dept); return u ? `<a class="pill pill-mut" href="#/unit/${u.id}" data-navclose title="Εργασίες του department">${esc(u.name)}</a>` : ''; })()}
      </div>
    </div></div>

    ${/* ── Υποεργασίες ── Ό,τι σπάει σε κομμάτια που ανατίθενται και χρονομετρούνται
          ξεχωριστά. Διαφέρει από τα «ζητούμενα»: εκεί είναι λίστα ελέγχων, εδώ είναι
          κανονικές εργασίες με δικό τους ανάδοχο, ημερομηνία και χρόνο. */''}
    ${/* (16/10/2026) ως 3 επίπεδα: μια υποεργασία δείχνει τον γονιό ΚΑΙ (αν χωράει) τις δικές της υποεργασίες */''}
    ${d.parentTask ? `<div class="card tk-side"><div class="card-b tk-parent">
        ${I.up || I.chev} Υποεργασία της
        <a data-dgo="${d.parentTask.id}">${esc(d.parentTask.title)}</a></div></div>` : ''}
    ${d.parentTask && (d.depth || 0) >= (d.subLevels || 3) - 1 ? ''
      : `<div class="card tk-side"><div class="card-h">${I.list} Υποεργασίες${d.depth ? ` <span class="mut" style="font-size:11px;font-weight:600">— επίπεδο ${d.depth + 2} από ${d.subLevels || 3}</span>` : ''}
        ${(d.subs || []).length ? `<span class="kb-n" style="margin-left:auto">${(d.subs || []).filter(x => x.done).length}/${d.subs.length}</span>` : ''}</div>
      <div class="card-b" id="dSubs">
        ${(d.subs || []).length ? `<div class="sub-list">${d.subs.map(sb => `<div class="sub-row${sb.done ? ' done' : ''}" data-dgo="${sb.id}">
            <span class="sub-dot">${sb.done ? '✔' : '○'}</span>
            <span class="sub-t">${esc(sb.title)}</span>
            ${sb.assignee ? `<span class="sub-a" title="${esc(sb.assigneeName)}">${esc(adminIni(sb.assignee))}</span>` : ''}
            ${sb.due ? `<span class="pill ${sb.late ? 'pill-bad' : 'pill-mut'}">${esc(dShort(sb.due))}</span>` : ''}
            ${sb.mins ? `<span class="mut sub-m">${esc(fmtMin(sb.mins))}</span>` : ''}
            ${d.canWrite && (d.todo || []).length && !(d.todo || []).some(l => l.items.some(i => i.sub && i.sub.id === sb.id))
              ? `<button type="button" class="sub-x" data-sub2todo="${sb.id}" title="Βάλ᾽ τη σε to-do λίστα της εργασίας">☑</button>` : ''}
            ${d.canWrite ? `<button type="button" class="sub-x" data-subunlink="${sb.id}" title="Αποσύνδεση — η εργασία μένει, απλώς δεν είναι πια υποεργασία">✕</button>` : ''}
          </div>`).join('')}</div>`
          : '<div class="mut" style="font-size:12px;padding:4px 0">Καμία υποεργασία — σπάσε τη δουλειά σε κομμάτια που ανατίθενται ξεχωριστά.</div>'}
        ${d.canWrite ? `<div class="sub-add">
          <input class="inp" id="subT" placeholder="Νέα υποεργασία… (Enter)" maxlength="200" style="flex:1;font-size:12px;padding:6px 8px">
          <select class="inp" id="subA" data-combo style="width:132px;font-size:12px;padding:6px 8px">
            <option value="">— ανάδοχος —</option>
            ${(S.boot.admins || []).filter(a => !a.disabled).map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>
          <button class="btn btn-sm btn-o" id="subAdd" title="Νέα υποεργασία">+</button></div>
        <div class="sub-link">
          <input class="inp" id="subLinkQ" placeholder="🔗 Σύνδεση υπάρχουσας: τίτλος ή #ID…" autocomplete="off" style="font-size:12px;padding:6px 8px">
          <div class="sub-link-res" id="subLinkRes" hidden></div></div>
        <div class="sub-drop" data-subparent="${t.id}" id="subDrop">⇣ Σύρε εδώ μια εργασία (από το board, τη λίστα ή σύνδεσμο) για να γίνει υποεργασία</div>` : ''}
      </div></div>`}

    <div class="card tk-side"><div class="card-h">${I.link} Εξαρτήσεις <span class="mut" style="font-weight:600;font-size:11px">— πρέπει να τελειώσουν πρώτα</span></div>
      <div class="card-b" id="dDeps">
      ${(d.deps || []).map(dp => `<div style="display:flex;gap:8px;align-items:center;padding:3px 0;font-size:12.5px">
        <span>${dp.done ? '✅' : '⏳'}</span>
        <a style="flex:1;cursor:pointer;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" data-dgo="${dp.id}">${esc(dp.title)}</a>
        <button class="btn btn-sm btn-o" data-ddel="${dp.depId}">✕</button></div>`).join('')}
      <div style="display:flex;gap:7px;margin-top:6px">
        <select class="inp" id="depSel" data-combo style="flex:1;font-size:12px;padding:6px 8px"><option value="">— διάλεξε task ή γράψε #κωδικό —</option></select>
        <button class="btn btn-sm btn-o" id="depAdd" title="Προσθήκη· χωρίς επιλογή: αναζήτηση σε ΟΛΕΣ τις εργασίες με κωδικό ή τίτλο">+</button></div>
    </div></div>

    ${tkD ? (() => {
      const tk = tkD;
      const md = (window.CNP && window.CNP.mdToHtml) || (x => esc(x).replace(/\n/g, '<br>'));
      const wl = h => h >= 48 ? Math.floor(h / 24) + ' ημέρες' : (h >= 24 ? '1 ημέρα' : h + 'ω');
      return `<details class="card tkbox tk-tkd">
        <summary class="card-h" style="cursor:pointer">${I.ticket} <b>Ticket #${esc(tk.tid)}</b>
          <span style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0">${esc(tk.title)}</span>
          <span class="pill pill-info" style="margin-left:auto;flex:none">${esc(tk.status)}</span></summary>
        <div class="card-b">
          <div class="tkmeta">
            ${tk.client ? `<span>${I.user} ${esc(tk.client)}</span>` : ''}
            ${tk.email ? `<span class="mut">${esc(tk.email)}</span>` : ''}
            ${tk.dept ? `<span class="mut">${esc(tk.dept)}</span>` : ''}
            ${tk.urgency === 'High' ? '<span class="pill pill-bad">επείγον</span>' : ''}
            ${tk.status !== 'Closed' ? (tk.waitOn === 'us'
              ? `<span class="pill pill-warn">περιμένει εμάς · ${wl(tk.waitH)}</span>`
              : `<span class="pill pill-mut">περιμένει πελάτη · ${wl(tk.waitH)}</span>`) : ''}
          </div>
          <div class="tkthread">
            ${(tk.msgs || []).map(m => `<div class="tkmsg ${m.us ? 'us' : ''}">
              <div class="tkmsg-h"><b>${esc(m.by)}</b><span class="mut">${esc(tShort(m.at))}</span></div>
              <div class="tkmsg-b">${md(m.body)}</div>
              <button class="tkmore" type="button" hidden>περισσότερα ▾</button></div>`).join('')}
          </div>
          ${tk.total > (tk.msgs || []).length
            ? `<div class="mut" style="font-size:11.5px;margin-top:6px">…και ${tk.total - tk.msgs.length} παλαιότερα μηνύματα</div>` : ''}
          <div style="display:flex;gap:8px;margin-top:9px;flex-wrap:wrap">
            <button class="btn btn-sm btn-p" data-ibgo="${tk.id}">${I.ticket} Άνοιγμα &amp; απάντηση</button>
            ${tk.clientId ? `<button class="btn btn-sm btn-o" data-c360="${tk.clientId}">${I.user} Πελάτης 360°</button>` : ''}
          </div>
        </div></details>`;
    })() : ''}

    <details class="card"><summary class="card-h" style="cursor:pointer">${I.clock} Ιστορικό (${d.activity.length})</summary>
      <div class="card-b">${d.activity.map(a => `<div style="font-size:12px;padding:4px 0;border-bottom:1px dashed var(--line)">
        <b>${esc(a.detail || a.action)}</b> <span class="mut">— ${esc(a.by)} · ${tShort(a.at)}</span></div>`).join('')}</div></details>
  </div>`;
  document.body.append(ovl, dr);
  /* Τι ΦΟΡΤΩΘΗΚΕ στο ζητούμενο, πριν γυρίσει τυχόν πρόχειρο: με αυτό συγκρίνουμε, όχι με το d.descr —
     ο browser το γράφει λίγο αλλιώς από τον server και θα φαινόταν πάντα «αλλαγμένο» (05/11/2026). */
  { const fd0 = $('#fDescr', dr); dr._descrHtml = fd0 ? fd0.innerHTML : null; dr._descrBase = fd0 ? rteVal('fDescr', dr) : ''; }
  cnpTaskDraftPut(dr, draft);      // ό,τι ήταν μισογραμμένο πριν τον ξανασχεδιασμό, γυρίζει στη θέση του
  cnpDraftStore(dr);               // ο καθρέφτης της συσκευής ακολουθεί (π.χ. άδειασε μετά την καταχώριση)
  { let dt = null; const kick = () => { clearTimeout(dt); dt = setTimeout(() => cnpDraftStore(dr), 400); };
    dr.addEventListener('input', kick); dr.addEventListener('change', kick); }
  { const dc = $('#chkDraftClr', dr); if (dc) { dc.onclick = () => { cnpDraftClear(dr); toast('Το πρόχειρο καθαρίστηκε'); }; } }
  /* Δύο στήλες. Αριστερά (main): ΖΗΤΟΥΜΕΝΟ πάνω και από κάτω οι ΕΝΕΡΓΕΙΕΣ — το
     μόνο που κυλά είναι η λίστα ενεργειών. Δεξιά (side), συμπαγώς και χωρίς
     scroll: χρόνος, πεδία, εξαρτήσεις, ticket (κλειστό), ιστορικό (κλειστό).
     Τίτλος/πελάτης/κατάσταση ζουν ΜΟΝΟ στην κεφαλίδα — όχι δεύτερη φορά. */
  (() => {
    const body = $('.tk-modal-b', dr); if (!body) { return; }
    const main = document.createElement('div'); main.className = 'tk-col-main';
    const side = document.createElement('div'); side.className = 'tk-col-side';
    const toMain = el => el.classList.contains('tk-brief') || el.classList.contains('tk-todo') || el.classList.contains('tk-step');
    [...body.children].forEach(el => (toMain(el) ? main : side).appendChild(el));
    body.append(main, side);
    /* Κινητό (21/9/2026): η κύρια στήλη κατέρρεε σε 2px (flex μέσα σε στήλη) και το ζητούμενο +
       η συζήτηση ήταν ΑΟΡΑΤΑ. Τώρα δύο καρτέλες: «Συζήτηση» (ζητούμενο + ενέργειες) και
       «Στοιχεία» (χρόνος, ανάθεση, ημερομηνίες, ενέργειες). */
    if (matchMedia('(max-width:900px)').matches) {
      const tabs = document.createElement('div');
      tabs.className = 'tk-mtabs';
      tabs.innerHTML = `<button type="button" class="on" data-mt="main">${I.chat} Συζήτηση</button><button type="button" data-mt="side">${I.list} Στοιχεία</button>`;
      body.before(tabs);
      const setTab = k => { body.classList.toggle('tk-mob-side', k === 'side'); tabs.querySelectorAll('[data-mt]').forEach(b => b.classList.toggle('on', b.dataset.mt === k)); body.scrollTop = 0; };
      tabs.querySelectorAll('[data-mt]').forEach(b => b.onclick = () => setTab(b.dataset.mt));
      /* Το «Αποθήκευση» ζει στα Στοιχεία: όταν υπάρχουν αλλαγές, το tab παίρνει κουκκίδα. */
      new MutationObserver(() => { tabs.querySelector('[data-mt="side"]').classList.toggle('dirty', dr.dataset.dirty === '1'); }).observe(dr, {attributes: true, attributeFilter: ['data-dirty']});
      /* Μεγάλο ζητούμενο: διπλώνει στις ~9 γραμμές με «Δείξε όλο», για να φτάνεις γρήγορα στη συζήτηση. */
      setTimeout(() => {
        const ro = main.querySelector('.tk-brief-ro, .tk-brief .rte');
        if (ro && ro.scrollHeight > 300) {
          /* (26/11/2026) θυμάται ανά εργασία αν το άνοιξες — η ανανέωση δεν το ξαναδιπλώνει */
          const fk = 'brief:' + id, folded = !cnpUiGet(fk);
          ro.classList.toggle('tk-brief-fold', folded);
          const more = document.createElement('button'); more.type = 'button'; more.className = 'btn btn-o btn-sm tk-brief-more'; more.textContent = folded ? 'Δείξε όλο το ζητούμενο' : 'Σύμπτυξη';
          ro.after(more);
          more.onclick = () => { const on = ro.classList.toggle('tk-brief-fold'); more.textContent = on ? 'Δείξε όλο το ζητούμενο' : 'Σύμπτυξη'; cnpUiSet(fk, on ? null : 1); };
        }
      }, 50);
    }
    /* Μεγέθυνση (πρόταση Διονύση): με ένα κλικ στην κεφαλίδα των «Ενεργειών» το
       ζητούμενο και η δεξιά στήλη μαζεύονται, και οι ενέργειες παίρνουν ΟΛΗ την
       καρτέλα — για να διαβάζεται μια μεγάλη απάντηση χωρίς κύλιση. Θυμάται. */
    const steps = main.querySelector('.tk-step');
    const hdr = steps && steps.querySelector('.card-h');
    if (hdr) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'tk-step-max';
      const sync = () => {
        const on = body.classList.contains('tk-steps-max');
        btn.innerHTML = on ? '⤡' : '⤢';
        btn.title = on ? 'Επαναφορά — ξαναφέρνει το ζητούμενο και τα πεδία' : 'Μεγέθυνση σε όλη την καρτέλα';
        btn.setAttribute('aria-label', btn.title);
      };
      const set = on => {
        body.classList.toggle('tk-steps-max', on);
        try { localStorage.setItem('cnpStepsMax', on ? '1' : '0'); } catch (e) {}
        sync();
      };
      btn.onclick = e => { e.stopPropagation(); set(!body.classList.contains('tk-steps-max')); };
      hdr.appendChild(btn);
      hdr.onclick = e => { if (!e.target.closest('button,a,input')) { set(!body.classList.contains('tk-steps-max')); } };
      hdr.style.cursor = 'pointer';
      let want = '0';
      try { want = localStorage.getItem('cnpStepsMax') || '0'; } catch (e) {}
      if (want === '1') { body.classList.add('tk-steps-max'); }
      sync();
    }
  })();
  if (opts.silent) {
    ovl.style.transition = dr.style.transition = 'none';
    ovl.classList.add('show'); dr.classList.add('show');
    if (scrollKeep) { scrollKeep.forEach(([cls, top]) => { const e = [...dr.querySelectorAll('*')].find(x => x.className === cls); if (e) { e.scrollTop = top; } }); }
    requestAnimationFrame(() => { ovl.style.transition = dr.style.transition = ''; });
  } else {
    requestAnimationFrame(() => { ovl.classList.add('show'); dr.classList.add('show'); });
  }

  { const ic = $('#fInternalChip', dr); if (ic) { ic.onclick = () => {
      const h = $('#fInternal', dr); const on = !(+h.value); h.value = on ? 1 : 0; ic.classList.toggle('on', on); markDirty(dr);
      if (dr._autosave) { dr._autosave(); } }; } }   /* (05/11/2026) κρυφό πεδίο: δεν βγάζει change, η αποθήκευση καλείται ρητά */
  /* Πρόχειρο (μόλις δημιουργήθηκε από την παλέτα): το ✕ ρωτά «να κρατηθεί;».
     «Όχι» = σβήνεται αθόρυβα, σαν να μην άνοιξε ποτέ. «Ναι» = αποθηκεύεται ό,τι γράφτηκε. */
  dr.dataset.fresh = opts.fresh ? '1' : '';
  const askFresh = async () => {
    const r = await cnpDialog({title: I.alert + ' Να κρατηθεί η εργασία;',
      body: 'Μόλις τη δημιούργησες. Αν την άνοιξες κατά λάθος, πες «Όχι» και θα σβηστεί.',
      ok: 'Ναι, κράτα την', cancel: 'Συνέχεια επεξεργασίας', third: 'Όχι, σβήσ’ την'});
    if (r === false || r === null) { return false; }
    if (r === 'third') {
      const x = await api('task_delete', {id, draft: 1}).catch(e => ({err: e && e.message}));
      if (x && x.err) { toast(x.err, true); return false; }
      dr.dataset.fresh = ''; dr.dataset.dirty = ''; cnpDraftForget(id); closeDrawer(); toast('Η εργασία δεν κρατήθηκε');
      cnpAfterTaskClose(id);
      return true;
    }
    dr.dataset.fresh = ''; dr.dataset.dirty = '';
    if (dr._saveNow) { await dr._saveNow(); }
    closeDrawer();
    cnpAfterTaskClose(id);
    return true;
  };
  /* ΚΛΕΙΣΙΜΟ ΧΩΡΙΣ ΕΡΩΤΗΣΕΙΣ (02/11/2026). Τα πεδία σώζονται μόνα τους· ό,τι έγραψες και
     δεν καταχώρησες (μήνυμα συζήτησης, λεπτά/σημείωση χρόνου) μένει ΠΡΟΧΕΙΡΟ σε αυτή τη
     συσκευή (cnpDraftStore, μέσα στο closeDrawer) και ξαναβγαίνει όταν ξανανοίξεις την εργασία.
     Ρωτάμε ΜΟΝΟ για αρχεία που περιμένουν επισύναψη — αυτά δεν κρατιούνται. */
  dr._askClose = async () => {
    if (dr.dataset.fresh === '1') { return askFresh(); }
    if (dr._closing) { return false; }             // διπλό ✕/Esc όσο σώζει: μία φορά
    dr._closing = true;
    try { return await closeCard(); } finally { dr._closing = false; }
  };
  const closeCard = async () => {
    const fl = $('#chkFiles', dr);
    if (fl && !fl.hidden && fl.children.length) {
      const r = await cnpDialog({title: I.clip + ' Αρχεία χωρίς επισύναψη',
        body: 'Τα αρχεία που πρόσθεσες στη συζήτηση δεν έχουν καταχωρηθεί και δεν κρατιούνται στο κλείσιμο. Το κείμενο μένει πρόχειρο.',
        ok: 'Κλείσιμο χωρίς τα αρχεία', cancel: 'Συνέχεια επεξεργασίας', safeFocus: true});
      if (!r) { return false; }
    }
    /* Διόρθωση ενέργειας στη μέση: δεν είναι πρόχειρο — αν κλείσεις χάνεται, άρα το λέμε (05/11/2026). */
    const ae = $('.act-editing', dr);
    if (ae && ae._changed && ae._changed()) {
      const r = await cnpDialog({title: I.alert + ' Διόρθωση χωρίς αποθήκευση',
        body: 'Η διόρθωση της ενέργειας δεν έχει αποθηκευτεί και θα χαθεί αν κλείσεις.',
        ok: 'Κλείσιμο χωρίς τη διόρθωση', cancel: 'Συνέχεια επεξεργασίας', safeFocus: true});
      if (!r) { return false; }
    }
    /* Πεδίο που περιμένει ακόμη την αυτόματη αποθήκευση: σώζεται τώρα, σιωπηλά.
       ΑΝ Ο SERVER ΤΟ ΑΠΟΡΡΙΨΕΙ ΔΕΝ ΣΕ ΚΡΑΤΑΜΕ ΜΕΣΑ (05/11/2026): πριν το ✕ και το Esc ξανάστελναν
       το ίδιο και η καρτέλα δεν έκλεινε ποτέ. Λέμε τι έγινε και κλείνεις· το πρόχειρο μένει. */
    if (cnpTkFormDirty(dr) && dr._saveNow && !dr.classList.contains('tk-locked')) {
      /* Το ίδιο ακριβώς μόλις απορρίφθηκε: δεν ξαναστέλνεται, πάμε κατευθείαν στην εξήγηση. */
      const saved = dr._saveFailed === dr._formSig() ? false : await dr._saveNow();
      if (!dr.classList.contains('show')) { return false; }        // πήγες σε άλλη εργασία από το «ticket υπάρχει»
      if (saved !== true && cnpTkFormDirty(dr)) {
        const leave = await cnpDialog({title: I.alert + ' Η αλλαγή δεν αποθηκεύτηκε',
          body: (dr._saveErr || 'Η αλλαγή δεν ολοκληρώθηκε.')
            + '\n\nΑν κλείσεις, οι αλλαγές στα πεδία χάνονται. Ό,τι έγραψες στη συζήτηση μένει πρόχειρο.',
          ok: 'Κλείσιμο χωρίς τις αλλαγές', cancel: 'Μένω να το διορθώσω', safeFocus: true});
        if (!leave) { return false; }
        if (dr._autoStop) { dr._autoStop(); }      // ό,τι περίμενε στον χρονοδιακόπτη δεν ξαναστέλνεται μετά την έξοδο
      }
    }
    dr.dataset.dirty = '';
    closeDrawer();
    if (cnpDraftLoad(id)) { toast('📝 Κρατήθηκε πρόχειρο — θα το βρεις όταν ξανανοίξεις την εργασία'); }
    cnpAfterTaskClose(id);
    return true;
  };
  $('#dX', dr).onclick = () => dr._askClose();
  /* Χωρίς «Board: επεξεργασία» και χωρίς να είναι δική του εργασία (ανάδοχος/
     επιβλέπων/δημιουργός), η καρτέλα είναι ΜΟΝΟ για διάβασμα — ό,τι θα απέρριπτε
     ο server δεν προσφέρεται καν (12/9/2026). Κρύβουμε αντί να αφαιρούμε, ώστε
     οι handlers από κάτω να δένουν χωρίς σφάλμα. */
  const canWork = !!(me.full || cnpCan('projects.board.edit') || [t.assignee, t.creator, t.ball].includes(me.id));
  /* Ο ΣΥΝΕΡΓΑΤΗΣ δεν αλλάζει την εργασία, αλλά μετρά τον δικό του χρόνο: κρατά
     Start/Stop και τη χειροκίνητη καταχώρηση (29/9/2026). */
  const canTime = canWork || !!d.canTimer;
  if (!canWork) {
    ['#dDone', '#dAsk', '#dAskDelay', '#dTitleEdit', '#depAdd', '#dBillOk'].concat(canTime ? [] : ['#tStart', '#tStop'])
      .forEach(sel => { const e = $(sel, dr); if (e) { e.style.display = 'none'; } });
    /* Σε καρτέλα μόνο-προβολής η ένδειξη «αποθηκεύεται μόνο του» θα ήταν ψέμα. */
    { const au = $('.tk-auto', dr); if (au) { au.style.display = 'none'; } }
    /* (05/11/2026) Η σύνθεση είναι πια .act-composer: το παλιό .tk-step-foot δεν υπάρχει και η σημείωση έμενε πάνω
       από ανοιχτό πεδίο. Όποιος ΡΩΤΗΘΗΚΕ εδώ (canBall) γράφει την απάντησή του — ο server τον δέχεται. */
    const canPost = !!d.canBall;
    $$((canTime ? '' : '.tk-time-row, ') + (canPost ? '' : '.act-composer, ') + '[data-ddel]', dr).forEach(e => { e.style.display = 'none'; });
    /* Το πεδίο των ενεργειών κρύβεται — αλλά χωρίς εξήγηση μοιάζει με βλάβη. */
    const sl = $('#dCheck', dr);
    if (sl && !canPost) {
      sl.insertAdjacentHTML('afterend', '<div class="mut" style="padding:10px 14px;font-size:12px;'
        + 'border-top:1px solid var(--line)">🔒 Δεν μπορείς να γράψεις εδώ: η εργασία δεν είναι δική σου '
        + '(ανάθεση/επίβλεψη/δημιουργία) και δεν έχεις «Board: επεξεργασία».</div>');
    }
    $$('#dCheck input[data-chk], .tk-frow .inp, #fOffer', dr).forEach(e => { e.disabled = true; });
    const stp = $('#dStPill', dr); if (stp) { stp.disabled = true; stp.style.cursor = 'default'; stp.textContent = stp.textContent.replace(' ▾', ''); }
    const ro = $('#fDescr', dr); if (ro) { ro.contentEditable = 'false'; }
    const bh = $('.tk-brief .card-h', dr);
    if (bh) { bh.insertAdjacentHTML('beforeend', '<span class="pill pill-mut" style="margin-left:auto;flex:none" title="Χρειάζεται δικαίωμα «Board: επεξεργασία» — ή να είναι δική σου εργασία">μόνο προβολή</span>'); }
  }
  /* Αλλάζεις department → αλλάζουν και οι υποψήφιοι για ανάθεση. */
  const fDep = $('#fDept', dr);
  if (fDep) fDep.onchange = () => {
    ['fAssignee'].forEach(id => {
      const el = $('#' + id, dr); if (!el) { return; }
      const keep = el.value;
      el.innerHTML = admOpts(keep, +fDep.value || 0);
      el.value = keep;
    });
  };
  /* Τα «ψίχουλα» (πελάτης / έργο / department) βγάζουν εκτός εργασίας — αν έμενε
     ανοιχτό το drawer, θα σκέπαζε την οθόνη στην οποία μόλις πήγες. */
  $$('[data-navclose]', dr).forEach(a => a.addEventListener('click', () => closeDrawer()));
  /* Η αλλαγή αποθηκεύεται ΑΜΕΣΩΣ στην εργασία — αλλιώς ο χειριστής ξετσεκάρει,
     κάτι ξαναχτίζει την καρτέλα και το «χρεώσιμο» επιστρέφει σαν να μην πάτησε ποτέ. */
  { const tb = $('#tBill', dr);
    if (tb) { tb.onchange = async () => {
      const on = tb.checked;
      const r = await api('save_task', {task: id, bill_default: on ? 1 : 0})
        .catch(e => ({err: (e && e.message) || 'σφάλμα'}));
      if (r && r.err) { tb.checked = !on; toast(r.err, true); return; }
      t.billDefault = on ? 1 : 0;
      toast(on ? 'Ο χρόνος αυτής της εργασίας χρεώνεται' : 'Ο χρόνος αυτής της εργασίας ΔΕΝ χρεώνεται');
    }; } }
  { const fe = $('#fEst', dr), fh = $('#fEstHint', dr);
    if (fe && fh) { fe.oninput = () => { const m = estMins(fe.value); fh.textContent = m ? '= ' + fmtMin(m) : ''; }; } }
  /* ΑΠΟΘΗΚΕΥΕΤΑΙ ΜΟΝΟ ΤΟΥ (23/09/2026). Η ίδια διαδικασία εξυπηρετεί και το κουμπί
     και την αυτόματη αποθήκευση: ίδιος έλεγχος, ίδιοι διάλογοι (ημερομηνίες
     υλοποίησης, σύγκρουση ώρας), ίδια μηνύματα. Δύο δρόμοι αποθήκευσης θα
     απέκλιναν την πρώτη φορά που άλλαζε κανόνας σε έναν από τους δύο. */
  /* ΣΤΕΛΝΟΝΤΑΙ ΜΟΝΟ ΟΣΑ ΑΛΛΑΞΑΝ ΣΕ ΣΧΕΣΗ ΜΕ ΑΥΤΑ ΠΟΥ ΦΟΡΤΩΘΗΚΑΝ (05/11/2026). Πριν κάθε αποθήκευση
     ξανάγραφε ΟΛΑ τα πεδία με ό,τι έδειχνε η καρτέλα: αν στο μεταξύ συνάδελφος είχε αλλάξει μπάλα,
     ανάθεση ή ημερομηνίες, το ✕ τα γύριζε πίσω χωρίς να το καταλάβει κανείς. */
  const fmV = sel => { const e = $(sel, dr); return e ? e.value : undefined; };
  const fmS = sel => { const v = fmV(sel); return v === undefined ? undefined : (v || null); };
  const fmI = sel => { const v = fmV(sel); return v === undefined ? undefined : (+v || 0); };
  const formNow = () => ({
    due: fmS('#fDue'), sched: fmS('#fSched'), start: fmS('#fStart'), startT: fmS('#fStartT'), dueT: fmS('#fDueT'),
    type: fmI('#fType'), dept: fmI('#fDept'), assignee: fmI('#fAssignee'), prio: fmI('#fPrio'), ball: fmI('#fBall'),
    is_offer: $('#fOffer', dr) ? ($('#fOffer', dr).checked ? 1 : 0) : undefined,
    offer_ref: $('#fOfferRef', dr) ? $('#fOfferRef', dr).value.trim() : undefined,
    internal: $('#fInternal', dr) ? (+$('#fInternal', dr).value ? 1 : 0) : undefined,
    source: fmV('#fSource'),
    est: $('#fEst', dr) ? estMins($('#fEst', dr).value) : undefined,
    ticket_ref: fmV('#fTkRef')});
  const formBase = formNow();
  const formDiff = () => {
    const n = formNow(), o = {};
    Object.keys(n).forEach(k => { if (n[k] !== undefined && n[k] !== formBase[k]) { o[k] = n[k]; } });
    /* Και το ζητούμενο, αν το επεξεργάστηκε ο συντάκτης του. */
    if (canEditBrief && $('#fDescr', dr) && rteVal('fDescr', dr) !== dr._descrBase) { o.descr = rteVal('fDescr', dr); }
    return o;
  };
  dr._formChanged = () => Object.keys(formDiff()).length > 0;
  dr._formSig = () => JSON.stringify(formDiff());
  const saveFields = async (o0) => {
    const opts = o0 || {};
    let last = {};
    const send = over => { last = formDiff(); return api('save_task', Object.assign({task: id}, last, over || {})).then(d => ({ok: true, res: d}))
      .catch(e => ({ok: false, error: e && e.message, data: e && e.data})); };

    /* Μισογραμμένη ενέργεια στον συνθέτη: καταχωρείται κι αυτή, δεν πετιέται.
       ΜΟΝΟ όταν πατάς «Αποθήκευση» — η αυτόματη δεν στέλνει μισές προτάσεις. */
    if (opts.composer) { const ed = $('#chkNew', dr); const html = ed ? ed.innerHTML.trim() : '';
      if (html && html !== '<br>') {
        const ra = await api('check_add', {task: id, title: html, html: 1}).catch(er => ({err: er && er.message, er}));
        if (ra && ra.err) { toast('Η ενέργεια δεν καταχωρήθηκε: ' + ra.err, true); return; }
        ed.innerHTML = '';
      } }
    dr._saveErr = '';
    /* Τίποτα δεν διαφέρει: τίποτα δεν στέλνεται. */
    if (!opts.close && !dr._formChanged()) { dr.dataset.dirty = ''; dr.dataset.formDirty = ''; return true; }
    let r = await send();

    /* Ανάθεση σε agent χωρίς χρόνο υλοποίησης: δεν αρκεί να το απαγορεύσουμε —
       ο χειριστής έχει δύο νόμιμες προθέσεις και πρέπει να διαλέξει ρητά.
       Ή το κρατά πρόχειρο στον εαυτό του, ή το αναθέτει με σαφείς ημερομηνίες. */
    let extra = {};
    for (let round = 0; round < 4 && !r.ok && r.data; round++) {
      const step = await cnpSaveNeed(r, extra, me);
      if (step === 'cancel') { return; }           // άκυρο = δεν αποθηκεύεται τίποτα
      if (step === 'no' && r.data.need === 'dupref') {
        /* Ο αριθμός ticket υπάρχει ήδη σε άλλη εργασία: δεν γράφεται. Γυρίζει το πεδίο
           στην προηγούμενη τιμή και προσφέρεται η εργασία που τον έχει. */
        const tk = $('#fTkRef', dr); if (tk) { tk.value = r.data.prev || ''; }
        const goDup = await cnpDialog({title: '⚠ Το ticket υπάρχει ήδη', body: r.error
          + '\n\nΈνα ticket αντιστοιχεί σε μία εργασία. Άνοιξε την υπάρχουσα αντί να φτιάξεις δεύτερη.',
          ok: 'Άνοιξε #' + r.data.dup.id, cancel: 'Κλείσιμο', escNo: true, safeFocus: true});
        dr.dataset.dirty = ''; dr.dataset.formDirty = dr._formChanged() ? '1' : '';
        if (goDup) { openTask(r.data.dup.id); }
        return false;
      }
      if (step === 'no') { break; }
      /* κρατά και την απάντηση (ballStopped) — πριν χανόταν στον 2ο γύρο */
      r = await send(extra);
    }
    if (r.ok && extra.assignee === me.id) { toast('Κρατήθηκε πρόχειρο σε εσένα'); }
    if (!r.ok) { dr._saveErr = r.error || 'Δεν αποθηκεύτηκε'; dr._saveFailed = JSON.stringify(last); toast(dr._saveErr, true); return false; }
    /* Ό,τι σώθηκε γίνεται η νέα αφετηρία — και η καρτέλα ξαναπαίρνει ζωντανή ανανέωση. */
    Object.keys(last).forEach(k => { if (k !== 'descr') { formBase[k] = last[k]; } });
    if (last.descr !== undefined) {
      d.descr = last.descr; dr._descrBase = last.descr;
      const fdS = $('#fDescr', dr);
      if (fdS) { fdS.dataset.dirty = ''; if (rteVal('fDescr', dr) === last.descr) { dr._descrHtml = fdS.innerHTML; } }
    }
    dr.dataset.fresh = ''; dr.dataset.dirty = ''; dr.dataset.formDirty = dr._formChanged() ? '1' : '';
    /* ΤΟ ΣΤΑΜΑΤΗΜΑ ΤΟΥ ΧΡΟΝΟΥ ΔΕΝ ΓΙΝΕΤΑΙ ΣΙΩΠΗΛΑ. Ο server κόβει το χρονόμετρο
       όταν παραδίδεις την μπάλα — αν δεν το πει, ο χειριστής νομίζει ότι μετράει
       ακόμη και δεν ξέρει πόσα γράφτηκαν. */
    const bs = r.res && r.res.ballStopped;
    /* Ημερομηνίες/ανάθεση από διάλογο: τα πεδία πρέπει να τις δείξουν — αλλιώς η επόμενη αλλαγή ξεκινά από παλιά εικόνα. */
    const redraw = bs || Object.keys(extra).length > 0;
    if (bs) {
      toast('Ο χρόνος σου σταμάτησε — ' + fmtMin(bs.mins) + ' · η μπάλα πήγε στον/στην ' + bs.to);
    }
    /* (19/10/2026) Το σταμάτημα πρέπει να ΦΑΙΝΕΤΑΙ αμέσως: η καρτέλα (▶/Stop, κλείδωμα αφού η μπάλα
       έφυγε) και η οθόνη από πίσω (σήμα «τρέχει», «Τώρα» στη Μέρα μου) ξαναζωγραφίζονται αθόρυβα.
       Πριν έμεναν να δείχνουν χρόνο που μετράει μέχρι να κάνεις ανανέωση. Τα πρόχειρα κρατιούνται. */
    if (redraw && !opts.close) {
      setTimeout(async () => {
        if (document.querySelector('.drawer.tk-modal.show[data-task="' + id + '"]')) { await openTask(id, 0, {silent: true}); }
        cnpSilentRefresh();
      }, 0);
    }
    if (!opts.close) { return true; }
    if (!bs) { toast('Αποθηκεύτηκε'); }
    closeDrawer(); cnpAfterTaskClose(id, true);
    return true;
  };
  dr._saveNow = () => saveFields({close: false, composer: false});

  /* ── Αυτόματη αποθήκευση των πεδίων ──────────────────────────────────────
     Δεν χρειάζεται να θυμάσαι να πατήσεις τίποτα: αλλάζεις, σώζεται. Οι λίστες
     και οι ημερομηνίες σώζονται μόλις αλλάξουν· τα πεδία που πληκτρολογείς
     περιμένουν λίγο να τελειώσεις. Αν ο server ζητήσει κάτι (ημερομηνίες
     υλοποίησης, σύγκρουση ώρας), εμφανίζεται ο ίδιος διάλογος με πριν. */
  {
    const st = $('#dAutoS', dr), box = st && st.parentElement;
    const mark = k => {
      if (!st || !box) { return; }
      box.dataset.s = k;
      st.textContent = k === 'saving' ? 'αποθήκευση…'
        : k === 'saved' ? 'αποθηκεύτηκε'
        : k === 'error' ? 'δεν αποθηκεύτηκε — διόρθωσέ το ή κλείσε χωρίς την αλλαγή' : 'αποθηκεύεται μόνο του';
      st.title = k === 'error' ? (dr._saveErr || '') : '';
      if (k === 'saved') { clearTimeout(box._t); box._t = setTimeout(() => mark('idle'), 2200); }
    };
    let tmr = null, busy = false, again = false;
    const run = async () => {
      /* Κλειδωμένη καρτέλα (ολοκληρωμένη ή ξένη): ο server θα το απέρριπτε ούτως
         ή άλλως — δεν στέλνουμε για να μην κοκκινίζει η ένδειξη χωρίς λόγο. */
      if (dr.classList.contains('tk-locked')) { return; }
      if (busy) { again = true; return; }
      busy = true; mark('saving');
      let ok = false;
      try { ok = await saveFields({close: false, composer: false}); } catch (e) { ok = false; }
      busy = false;
      mark(ok ? 'saved' : 'error');
      if (again) { again = false; run(); }
    };
    const bump = ms => { clearTimeout(tmr); tmr = setTimeout(run, ms); };
    dr._autosave = () => bump(0);
    dr._autoStop = () => clearTimeout(tmr);
    ['#fAssignee', '#fBall', '#fPrio', '#fType', '#fDept', '#fStart', '#fStartT', '#fDue', '#fDueT',
      '#fSched', '#fOffer', '#fInternal', '#fSource', '#fOfferRef', '#fEst', '#fTkRef'].forEach(sel => {
      const e = $(sel, dr);
      if (!e || e.disabled) { return; }
      const quick = e.tagName === 'SELECT' || e.type === 'date' || e.type === 'time' || e.type === 'checkbox';
      e.addEventListener('change', () => bump(quick ? 120 : 600));
      if (!quick) { e.addEventListener('input', () => bump(900)); }
    });
    /* Και το ζητούμενο, που δεν έχει πια δικό του κουμπί. */
    const fd = $('#fDescr', dr);
    if (fd && fd.isContentEditable) { fd.addEventListener('input', () => bump(1400)); }
  }
  /* Ανοίγει «καθαρό»: μέχρι να αλλάξει κάτι, το κουμπί είναι γκρίζο. */
  _cnpPaintSave(dr);
  /* Το «ζητούμενο» έχει δικό του πλήκτρο αποθήκευσης (μόνο για δημιουργό/Full),
     ώστε ο συντάκτης να σώζει το κείμενο χωρίς να κλείνει το παράθυρο. */
  /* Αλλαγή κατάστασης από το κουμπί της κεφαλίδας (μία μόνο θέση): ισχύει αμέσως.
     Αν η νέα κατάσταση είναι τελική, ζητάει δυο λόγια για το πώς έκλεισε. */
  const stPill = $('#dStPill', dr); if (stPill) stPill.onclick = () => {
    miniMenu(stPill, S.boot.statuses.map(s => ({dot: s.color || '#8291a9', label: s.title + (s.done ? ' ✔' : ''), on: async () => {
      const to = s.id; if (to === t.status) { return; }
      let note = '';
      if (s.done) { note = await askDone(dr.dataset.title || t.title); if (note === null) { return; } }
      const r = await cnpMoveTask(id, to, note);
      if (!r.ok) { if (!r.cancelled) { toast(r.error || 'Δεν επιτρέπεται', true); } return; }
      toast('Κατάσταση: ' + (statusOf(to).title || '—'));
      openTask(id);
      cnpSilentRefresh();
    }})));
  };

  /* Ολοκλήρωση με δυο λόγια. Στέλνει τη μετακίνηση στην «τελική» στήλη — έτσι
     καθαρίζει και η μπάλα, και η εργασία φεύγει από «Η μέρα μου». */
  const dn = $('#dDone', dr); if (dn) dn.onclick = async () => {
    const fin = doneStatus();
    if (!fin) { toast('Δεν υπάρχει στήλη ολοκλήρωσης', true); return; }
    const note = await askDone((dr.dataset.title || t.title));
    if (note === null) { return; }
    const r = await cnpMoveTask(id, fin.id, note);
    if (!r.ok) { if (!r.cancelled) { toast(r.error || 'Δεν επιτρέπεται', true); } return; }
    toast('Ολοκληρώθηκε'); closeDrawer();
    cnpReRender();   // η οθόνη πίσω ενημερώνεται ΑΘΟΡΥΒΑ — όχι ξαναχτίσιμο (23/10/2026)
  };
  /* GoodDay: υποεργασίες / αρχεία που δεν ήρθαν με την αρχική εισαγωγή. */
  const gdRun = async (btn, action, busyTxt) => {
    btn.disabled = true; const t0 = btn.textContent; btn.textContent = busyTxt;
    const r = await api(action, {task: id}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); btn.disabled = false; btn.textContent = t0; return; }
    const fm = (r.files && r.files.missing) || [];
    toast((r.subs ? r.subs.made + ' υποεργασίες' + (r.subs.skipped.length ? ' (' + r.subs.skipped.length + ' παραλείφθηκαν — υπήρχαν ήδη)' : '') + ' · ' : '')
      + ((r.files && r.files.saved) || 0) + ' αρχεία' + (fm.length ? ' · ' + fm.length + ' δεν ήρθαν: ' + fm.map(x => x.name + ' (' + x.why + ')').join(', ') : ''), fm.length > 0);
    openTask(id);
  };
  { const b = $('#gdSubsGo', dr); if (b) { b.onclick = () => gdRun(b, 'gd_import_subtasks', 'Μεταφορά υποεργασιών & αρχείων…'); } }
  { const b = $('#gdFilesGo', dr); if (b) { b.onclick = () => gdRun(b, 'gd_import_files', 'Κατέβασμα αρχείων…'); } }
  { const b = $('#gdLinkGo', dr); if (b) { b.onclick = () => window.CNP.gdLink && window.CNP.gdLink(id, {canBrief: canEditBrief}); } }
  { const b = $('#gdResyncGo', dr); if (b) { b.onclick = async () => {
    b.disabled = true; const t0 = b.textContent; b.textContent = 'Ανάκτηση από GoodDay…';
    const r = await api('gd_import_resync', {task: id}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); b.disabled = false; b.textContent = t0; return; }
    const p = r.report || {}, fm = (r.files && r.files.missing) || [];
    const F = {title: 'τίτλος', due: 'προθεσμία', start: 'έναρξη', estimate: 'εκτίμηση'};
    toast('Ενημερώθηκε από GoodDay: ' + (p.new || 0) + ' νέα · ' + (p.updated || 0) + ' αλλαγμένα μηνύματα'
      + ((p.changed || []).length ? ' · άλλαξαν: ' + p.changed.map(k => F[k] || k).join(', ') : '')
      + ((p.kept || []).length ? ' · κρατήθηκαν τα δικά μας: ' + p.kept.map(k => F[k] || k).join(', ') : '')
      + (p.subsNew ? ' · ' + p.subsNew + ' νέες υποεργασίες' : '')
      + (p.todo && (p.todo.new || p.todo.updated || p.todo.removed) ? ' · to-do: ' + p.todo.new + ' νέα / ' + p.todo.updated + ' αλλαγμένα' + (p.todo.removed ? ' / ' + p.todo.removed + ' αφαιρέθηκαν' : '') : '')
      + (p.todo && p.todo.kept ? ' · κρατήθηκαν ' + p.todo.kept + ' δικές μας αλλαγές σε to-do' : '')
      + (r.files && r.files.saved ? ' · ' + r.files.saved + ' αρχεία' : '') + (fm.length ? ' · ' + fm.length + ' αρχεία δεν ήρθαν' : '')
      + (r.transfer !== 'ok' ? ' · TRANSFERRED απέτυχε: ' + r.transfer : ''), fm.length > 0 || r.transfer !== 'ok');
    openTask(id);
  }; } }
  const rop = $('#dReopen', dr); if (rop) rop.onclick = async () => {
    /* Ο server ξέρει πού ήταν πριν κλείσει — δεν τη ρίχνουμε στο Backlog. */
    const r = await api('task_reopen', {task: id}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    toast('Ξανάνοιξε' + (r.statusTitle ? ' — επέστρεψε σε «' + r.statusTitle + '»' : ''));
    openTask(id);
  };
  /* Το «περισσότερα» εμφανίζεται μόνο όταν το μήνυμα ξεπερνά το ύψος — αλλιώς
     θα ήταν κουμπί που δεν κάνει τίποτα. */
  $$('.tkmsg', dr).forEach(m => {
    const body = m.querySelector('.tkmsg-b'), btn = m.querySelector('.tkmore');
    if (!body || !btn) { return; }
    if (body.scrollHeight > body.clientHeight + 4) {
      btn.hidden = false;
      btn.onclick = () => {
        const open = m.classList.toggle('open');
        btn.textContent = open ? 'λιγότερα ▴' : 'περισσότερα ▾';
      };
    }
  });

  const bok = $('#dBillOk', dr);
  if (bok) bok.onclick = async () => {
    const r = await api('task_billing_ok', {task: id, ok: !t.billOk}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    toast(r.billOk ? 'Η χρέωση εγκρίθηκε' : 'Η έγκριση ανακλήθηκε');
    openTask(id);
  };
  $('#dWatch', dr).onclick = async () => {
    const r = await api('watch', {task: id});
    toast(r.watching ? 'Θα ειδοποιείσαι σε κάθε αλλαγή αυτής της εργασίας'
                     : 'Δεν θα ειδοποιείσαι πια για αυτή την εργασία'); openTask(id);
  };
  /* ΟΧΙ «ping». Ένα ping το αγνοείς· αυτό είναι ΕΡΩΤΗΣΗ που μένει ανοιχτή μέχρι
     να απαντηθεί, φαίνεται στα «Αιτήματα» του χειριστή και στο «Τι να προσέξεις»
     και των δύο — δικό του ως αναπάντητη, δικό μου ως «δεν μου απάντησε». */
  /* ΟΧΙ «#dAsk»: το id το κρατά ήδη το κουμπί του κυκλώματος υπέρβασης, και ο
     querySelector έπιανε ΕΚΕΙΝΟ — το κλικ άνοιγε άλλον διάλογο. Ίδιο λάθος με
     το «ibClose» των tickets· γι' αυτό κάθε νέο κουμπί παίρνει δικό του id. */
  const ask = $('#dAskDelay', dr);
  if (ask) { ask.onclick = async () => {
    const why = await cnpDialog({title: '❓ Γιατί καθυστερεί;',
      body: `Θα σταλεί στον <b>${esc(d.holderName || '')}</b> ως ερώτηση που πρέπει να απαντήσει.`
        + ' Μέχρι να απαντήσει, μένει ανοιχτή και στους δύο σας.',
      input: 'Τι κρατά αυτή την εργασία; Χρειάζεσαι κάτι για να προχωρήσει;',
      rows: 3, max: 500, ok: 'Στείλε την ερώτηση', cancel: 'Άκυρο'});
    if (why === null || !String(why).trim()) { return; }
    try {
      const r = await api('team_ask', {id: d.holder, task: id, message: String(why).trim()});
      toast('Στάλθηκε στον ' + (r.toName || '') + ' — θα φανεί όταν απαντήσει');
    } catch (e) { toast(e.message, 1); }
  }; }
  /* Ένα αίτημα έρχεται από ΕΝΑ κανάλι — τα chips είναι αμοιβαία αποκλειόμενα,
     και ξανακλικ το καθαρίζει (μπορεί να μπήκε κατά λάθος). */
  $$('[data-src]', dr).forEach(b => b.onclick = () => {
    const cur = $('#fSource', dr).value;
    const nv = cur === b.dataset.src ? '' : b.dataset.src;
    $('#fSource', dr).value = nv;
    $$('[data-src]', dr).forEach(x => x.classList.toggle('on', x.dataset.src === nv));
    markDirty(dr);
    if (dr._autosave) { dr._autosave(); }   // (05/11/2026) κρυφό πεδίο: δεν βγάζει change
  });
  /* 📁 Αλλαγή έργου: διορθώνει τα «Χωρίς έργο» χωρίς να ξαναφτιάξεις την εργασία.
     Η λίστα χωρίζεται σε έργα πελατών και εσωτερικά — και δείχνει ΠΟΥ είναι τώρα. */
  /* To-do λίστες (25/11/2026): η κάρτα ζωγραφίζεται και ζει μόνη της (cnpTodoBind). */
  cnpTodoBind($('#dTodo', dr), d, id);
  { const ab = $('#dAddComp', dr); if (ab) { ab.onclick = () => {
      /* κινητό: τα στοιχεία είναι σε άλλη καρτέλα — πήγαινε εκεί πρώτα */
      const tab = k => { const b = dr.querySelector(`.tk-mtabs [data-mt="${k}"]`); if (b && !b.classList.contains('on')) { b.click(); } };
      const at = (sel, k) => { tab(k); const el = $(sel, dr); if (el) { el.scrollIntoView({block: 'center', behavior: 'smooth'}); setTimeout(() => el.focus(), 250); } else { toast('Δεν είναι διαθέσιμο σε αυτή την εργασία', true); } };
      miniMenu(ab, [
        {icon: '☑ ', label: 'To-do λίστα', on: () => { tab('main'); const c = $('#dTodo', dr); if (c && c._newList) { c._newList(); } }},
        {icon: '↳ ', label: 'Υποεργασία', on: () => at('#subT', 'side')},
        {icon: '⛓ ', label: 'Εξάρτηση', on: () => at('#depSel', 'side')},
      ]);
    }; } }
  /* Υπάρχουσα υποεργασία → σε to-do λίστα, από την κάρτα «Υποεργασίες». */
  $$('[data-sub2todo]', dr).forEach(b => b.onclick = e => {
    e.stopPropagation();
    const sid = +b.dataset.sub2todo, L = d.todo || [];
    const go = async lid => {
      const r = await api('todo_item_link', {task: id, list: lid, sub: sid}).catch(er => ({err: er.message}));
      if (r.err) { toast(r.err, true); return; }
      toast('Μπήκε στη λίστα'); openTask(id, 0, {silent: true});
    };
    if (L.length === 1) { go(L[0].id); return; }
    miniMenu(b, L.map(l => ({icon: '☑ ', label: todoPlain(l.title), on: () => go(l.id)})));
  });
  /* Υποεργασίες: ένα Enter φτιάχνει· η κάρτα ξαναφορτώνεται για να δεις το σύνολο. */
  { const sa = $('#subAdd', dr), st = $('#subT', dr), sl = $('#subA', dr);
    const addSub = async () => {
      const title = (st.value || '').trim();
      if (!title) { st.focus(); return; }
      const r = await api('task_sub_add', {task: id, title, assignee: sl && sl.value ? +sl.value : 0})
        .catch(e => ({err: e.message}));
      if (r && r.err) { toast(r.err, true); return; }
      st.value = ''; toast('Προστέθηκε υποεργασία'); openTask(id);
    };
    if (sa) { sa.onclick = addSub; }
    if (st) { st.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } }; } }
  /* 🔗 Σύνδεση ΥΠΑΡΧΟΥΣΑΣ (16/10/2026): αναζήτηση με τίτλο ή #ID, ή σύρσιμο στην περιοχή. */
  { const q = $('#subLinkQ', dr), res = $('#subLinkRes', dr), drop = $('#subDrop', dr);
    const subIds = new Set((d.subs || []).map(x => x.id));
    let seq = 0, tmr = 0, hits = [];
    const paintRes = () => {
      res.hidden = !hits.length && !q.value.trim();
      res.innerHTML = hits.length ? hits.map((h, i) => `<button type="button" class="sub-link-row${i === 0 ? ' on' : ''}" data-sublink="${h.id}" draggable="true">
          <span class="sub-link-dot" style="background:${esc(h.pcolor || '#8595ac')}"></span>
          <span class="sub-link-t">${esc(h.title)}</span>${h.pname ? `<span class="mut">${esc(h.pname)}</span>` : ''}</button>`).join('')
        : (q.value.trim().length >= 2 ? '<div class="mut" style="padding:7px 9px;font-size:12px">Καμία εργασία</div>' : '');
    };
    const search = async () => {
      const v = q.value.trim(), my = ++seq;
      if (v.length < 2 && !/^#?\d+$/.test(v)) { hits = []; paintRes(); return; }
      const r = await api('search&q=' + encodeURIComponent(v)).catch(() => ({tasks: []}));
      if (my !== seq) { return; }
      hits = (r.tasks || []).filter(h => h.id !== id && !subIds.has(h.id)).slice(0, 8);
      paintRes();
    };
    if (q) {
      q.oninput = () => { clearTimeout(tmr); tmr = setTimeout(search, 220); };
      q.onkeydown = e => {
        const rows = [...res.querySelectorAll('.sub-link-row')];
        let i = rows.findIndex(r => r.classList.contains('on'));
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length) {
          e.preventDefault(); if (rows[i]) { rows[i].classList.remove('on'); }
          i = (i + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length; rows[i].classList.add('on');
        } else if (e.key === 'Enter' && rows.length) { e.preventDefault(); cnpLinkSub(id, +rows[Math.max(0, i)].dataset.sublink); }
        else if (e.key === 'Escape') { e.stopPropagation(); q.value = ''; hits = []; paintRes(); res.hidden = true; }
      };
      res.onmousedown = e => { const b = e.target.closest('[data-sublink]'); if (b) { e.preventDefault(); cnpLinkSub(id, +b.dataset.sublink); } };
      q.onblur = () => setTimeout(() => { res.hidden = true; }, 150);
      q.onfocus = () => { if (hits.length) { res.hidden = false; } };
    }
    if (drop) {
      const on = v => drop.classList.toggle('over', v);
      drop.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'link'; on(true); });
      drop.addEventListener('dragleave', () => on(false));
      drop.addEventListener('drop', e => {
        e.preventDefault(); on(false);
        const raw = (e.dataTransfer.getData('text/x-cnp-task') || e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain') || '').trim();
        const m = raw.match(/#\/task\/(\d+)/) || raw.match(/^#?(\d{1,9})(?:\s|$)/) || raw.match(/[?&]task=(\d+)/);
        if (!m) { toast('Σύρε εργασία (κάρτα, γραμμή λίστας ή σύνδεσμο εργασίας)', true); return; }
        cnpLinkSub(id, +m[1]);
      });
    }
    $$('[data-subunlink]', dr).forEach(b => b.onclick = async e => {
      e.stopPropagation();
      if (!await cnpConfirm('Αποσύνδεση της υποεργασίας; Η εργασία μένει ως έχει, απλώς δεν κρέμεται πια από εδώ.')) { return; }
      const r = await api('task_parent', {task: +b.dataset.subunlink, parent: 0}).catch(er => ({err: er.message}));
      if (r.err) { toast(r.err, true); return; }
      toast('Αποσυνδέθηκε'); openTask(id);
    });
  }

  { const mv = $('#dPjMove', dr); if (mv) { mv.onclick = async () => {
      const r = await cnpMoveToProject([id], {cur: d.project.none ? 0 : +d.project.id, curName: d.project.name,
        client: d.owner ? d.owner.id : 0, clientName: d.owner ? d.owner.name : '', dept: t.dept || 0});
      if (r && r.moved && r.moved.length) { openTask(id); }
    }; } }
  const dhl = $('#dHelp', dr); if (dhl) dhl.onclick = () => window.CNP.quickHelp && window.CNP.quickHelp({task: id, taskTitle: t.title});

  /* ── Στείλε την εργασία ───────────────────────────────────────────────────
     Δύο διαφορετικές ανάγκες με ίδια αφετηρία: «δες το αυτό» σε συνάδελφο
     (chat, άμεσο) και «κράτα το αυτό» προς τα έξω (email). Το μήνυμα κουβαλά
     σύνοψη — έργο, πελάτη, κατάσταση, λήξη — ώστε ο παραλήπτης να καταλαβαίνει
     ΤΙ του στέλνεις χωρίς να ανοίξει τίποτα. */
  const shb = $('#dShare', dr); if (shb) shb.onclick = () => {
    const others = S.boot.admins.filter(a => a.id !== me.id);
    const ovl = document.createElement('div');
    ovl.className = 'ovl show'; ovl.style.zIndex = 320;
    ovl.innerHTML = `<div class="pal-box" style="margin:8vh auto 0;max-width:560px;max-height:84vh;overflow:auto" role="dialog">
      <div style="padding:20px 22px 18px">
        <b style="font-size:15.5px;color:var(--ink)">${I.link} Στείλε την εργασία</b>
        <div class="mut" style="font-size:12px;margin-top:4px">#${id} ${esc(t.title)}</div>

        <label class="lbl" style="margin-top:14px">Σε ποιους συναδέλφους</label>
        <div class="shr-grid">${others.map(a => `<label class="shr-p"><input type="checkbox" class="shTo" value="${a.id}"> ${esc(a.name)}</label>`).join('')}</div>

        <label class="lbl" style="margin-top:12px">…ή σε διεύθυνση email <span class="mut" style="font-weight:400">— προαιρετικό</span></label>
        <input class="inp" id="shMail" type="email" placeholder="π.χ. synergatis@example.com">

        <label class="lbl" style="margin-top:12px">Σημείωμα <span class="mut" style="font-weight:400">— τι θέλεις να προσέξει</span></label>
        <textarea class="inp" id="shNote" rows="2" maxlength="1000" placeholder="π.χ. Δες το πριν μιλήσουμε με τον πελάτη"></textarea>

        <label class="lbl" style="margin-top:12px">Πώς</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${[['chat', I.chat + ' Chat'], ['email', '✉ Email'], ['both', 'Και τα δύο']].map(([k, lb], i) =>
            `<label class="shr-v"><input type="radio" name="shVia" value="${k}" ${i === 0 ? 'checked' : ''}> ${lb}</label>`).join('')}
        </div>
        <div id="shErr" class="mut" style="font-size:11.5px;color:var(--bad);margin-top:8px" hidden></div>
        <div style="display:flex;gap:9px;margin-top:15px;justify-content:flex-end">
          <button class="btn btn-o" id="shNo">Άκυρο</button>
          <button class="btn btn-p" id="shGo">Αποστολή</button>
        </div>
      </div></div>`;
    document.body.appendChild(ovl);
    $('#shNo', ovl).onclick = () => ovl.remove();
    $('#shGo', ovl).onclick = async () => {
      const to = $$('.shTo:checked', ovl).map(x => +x.value);
      const mail = $('#shMail', ovl).value.trim();
      const via = (ovl.querySelector('input[name="shVia"]:checked') || {}).value || 'chat';
      const err = $('#shErr', ovl);
      if (!to.length && !mail) {
        err.hidden = false; err.textContent = 'Διάλεξε συνάδελφο ή γράψε διεύθυνση email.'; return;
      }
      if (via === 'chat' && !to.length) {
        err.hidden = false; err.textContent = 'Το chat πάει μόνο σε συναδέλφους — διάλεξε τουλάχιστον έναν.'; return;
      }
      const btn = $('#shGo', ovl); btn.disabled = true; btn.textContent = '…';
      const r = await api('task_share', {task: id, to, email: mail, via, note: $('#shNote', ovl).value.trim()})
        .catch(e => ({err: e && e.message}));
      if (r && r.err) {
        err.hidden = false; err.textContent = r.err;
        btn.disabled = false; btn.textContent = 'Αποστολή'; return;
      }
      ovl.remove();
      toast('Στάλθηκε' + (r.chat ? ` · ${r.chat} chat` : '') + (r.mail ? ` · ${r.mail} email` : ''));
    };
    setTimeout(() => { const f = ovl.querySelector('.shTo'); if (f) { f.focus(); } }, 40);
  };

  /* ── Παράδοση σκυτάλης ────────────────────────────────────────────────────
     Δεν είναι «αλλαγή αναδόχου». Είναι: κλείνω το δικό μου κομμάτι, γράφω τι
     έγινε, λέω τι χρειάζεται από τον επόμενο — και η εργασία φεύγει από τη
     μέρα μου και μπαίνει στη δική του. Χωρίς το «τι έγινε ως εδώ», ο επόμενος
     ξεκινά από το μηδέν και η παράδοση γίνεται μετακύλιση. */
  /* ── Συνεργάτες: δουλεύουν μαζί, ο καθένας με το δικό του χρονόμετρο ── */
  const cAdd = $('#dCollabAdd', dr); if (cAdd) cAdd.onclick = () => {
    const skip = [me.id, t.ball || t.assignee].concat((d.collabs || []).map(c => c.id));
    const cands = S.boot.admins.filter(a => !skip.includes(a.id) && !a.disabled);
    const ovl = document.createElement('div');
    ovl.className = 'ovl show'; ovl.style.zIndex = 320;
    ovl.innerHTML = `<div class="pal-box" style="margin:12vh auto 0;max-width:460px" role="dialog" aria-label="Πρόσθεσε συνεργάτη">
      <div style="padding:20px 22px 18px">
        <b style="font-size:15.5px;color:var(--ink)">${I.users} Πρόσθεσε συνεργάτη</b>
        <div class="mut" style="font-size:12px;margin-top:5px">Βλέπει την εργασία και μετρά τον δικό του χρόνο σε αυτήν. Η μπάλα δεν αλλάζει.</div>
        <select class="inp" id="coTo" style="margin-top:14px"><option value="">— διάλεξε συνάδελφο —</option>
          ${cands.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>
        <div id="coErr" class="mut" style="font-size:11.5px;color:var(--bad);margin-top:8px" hidden></div>
        <div style="display:flex;gap:9px;margin-top:16px;justify-content:flex-end">
          <button class="btn btn-o" id="coNo">Άκυρο</button>
          <button class="btn btn-p" id="coGo">Προσθήκη</button>
        </div>
      </div></div>`;
    document.body.appendChild(ovl);
    setTimeout(() => $('#coTo', ovl).focus(), 40);
    $('#coNo', ovl).onclick = () => ovl.remove();
    $('#coGo', ovl).onclick = async () => {
      const who = +$('#coTo', ovl).value || 0;
      const err = $('#coErr', ovl);
      if (!who) { err.hidden = false; err.textContent = 'Διάλεξε συνάδελφο.'; return; }
      const r = await api('task_collab', {task: id, admin: who, on: 1}).catch(e => ({err: (e && e.message) || 'Δεν έγινε'}));
      if (r && r.err) { err.hidden = false; err.textContent = r.err; return; }
      ovl.remove(); toast('Προστέθηκε συνεργάτης'); openTask(id);
    };
  };
  $$('[data-collab-del]', dr).forEach(b => b.onclick = async () => {
    const who = +b.dataset.collabDel;
    if (!(await cnpConfirm(who === me.id ? 'Αποχωρείς από συνεργάτης αυτής της εργασίας;' : 'Αφαίρεση του συνεργάτη;',
      {ok: 'Ναι', cancel: 'Όχι'}))) { return; }
    const r = await api('task_collab', {task: id, admin: who, on: 0}).catch(e => ({err: (e && e.message) || 'Δεν έγινε'}));
    if (r && r.err) { toast(r.err, true); return; }
    toast(who === me.id ? 'Αποχώρησες' : 'Αφαιρέθηκε'); openTask(id);
  });

  const hnd = $('#dHand', dr); if (hnd) hnd.onclick = () => {
    const others = S.boot.admins.filter(a => a.id !== me.id);
    const ovl = document.createElement('div');
    ovl.className = 'ovl show'; ovl.style.zIndex = 320;
    ovl.innerHTML = `<div class="pal-box" style="margin:9vh auto 0;max-width:540px" role="dialog">
      <div style="padding:20px 22px 18px">
        <b style="font-size:15.5px;color:var(--ink)">${I.zap} Παράδοση σε συνάδελφο</b>
        <div class="mut" style="font-size:12px;margin-top:5px">Η εργασία φεύγει από «Η μέρα μου» και μπαίνει στη δική του.</div>
        <label class="lbl" style="margin-top:14px">Σε ποιον</label>
        <select class="inp" id="hoTo"><option value="">— διάλεξε συνάδελφο —</option>
          ${others.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>
        <label class="lbl" style="margin-top:11px">Τι έκανες εσύ <span class="mut" style="font-weight:400">— μπαίνει ως ολοκληρωμένο βήμα</span></label>
        <textarea class="inp" id="hoDid" rows="2" maxlength="500" placeholder="π.χ. Εντοπίστηκε η αιτία, διορθώθηκε το query"></textarea>
        <label class="lbl" style="margin-top:11px">Τι χρειάζεται από αυτόν <span style="color:var(--bad)">*</span></label>
        <textarea class="inp" id="hoNext" rows="2" maxlength="500" placeholder="π.χ. Δοκίμασε σε staging και ενημέρωσε τον πελάτη"></textarea>
        <label class="lbl" style="margin-top:11px">Νέα προθεσμία <span class="mut" style="font-weight:400">— προαιρετικό</span></label>
        <input type="date" class="inp" id="hoDue" value="${t.due || ''}">
        <label style="display:flex;gap:7px;align-items:center;margin-top:11px;font-size:12.5px">
          <input type="checkbox" id="hoMove" checked> Να περάσει και η ανάθεση σε αυτόν</label>
        <div id="hoErr" class="mut" style="font-size:11.5px;color:var(--bad);margin-top:8px" hidden></div>
        <div style="display:flex;gap:9px;margin-top:16px;justify-content:flex-end">
          <button class="btn btn-o" id="hoNo">Άκυρο</button>
          <button class="btn btn-p" id="hoGo">${I.zap} Παράδοση</button>
        </div>
      </div></div>`;
    document.body.appendChild(ovl);
    setTimeout(() => $('#hoTo', ovl).focus(), 40);
    $('#hoNo', ovl).onclick = () => ovl.remove();
    $('#hoGo', ovl).onclick = async () => {
      const to = +$('#hoTo', ovl).value || 0;
      const next = $('#hoNext', ovl).value.trim();
      const err = $('#hoErr', ovl);
      if (!to || !next) {
        err.hidden = false;
        err.textContent = !to ? 'Διάλεξε σε ποιον παραδίδεις.' : 'Γράψε τι χρειάζεται από αυτόν.';
        (!to ? $('#hoTo', ovl) : $('#hoNext', ovl)).focus(); return;
      }
      const btn = $('#hoGo', ovl); btn.disabled = true; btn.textContent = '…';
      const sendH = extra => api('task_handoff', Object.assign({task: id, to, next,
        did: $('#hoDid', ovl).value.trim(), due: $('#hoDue', ovl).value || '',
        move: $('#hoMove', ovl).checked}, extra || {})).catch(e => ({err: e.message, data: e.data}));
      let r = await sendH();
      /* Ανάθεση σε agent χωρίς έναρξη/λήξη: ο ίδιος διάλογος με την καρτέλα, μετά ξαναστέλνεται (05/11/2026).
         Χωρίς «πρόχειρο σε μένα»: εδώ δίνεις τη δουλειά σε άλλον. */
      if (r && r.err && r.data && r.data.need === 'dates') {
        const pick = await askImplDates(Object.assign({}, r.data, {noDraft: true}), me);
        if (pick) { r = await sendH(pick); }
        else { r = {err: 'Η παράδοση δεν έγινε — χρειάζονται έναρξη και λήξη, ή ξετσέκαρε την ανάθεση.'}; }
      }
      if (r && r.err) {
        err.hidden = false; err.textContent = r.err;
        btn.disabled = false; btn.innerHTML = I.zap + ' Παράδοση'; return;
      }
      ovl.remove(); closeDrawer();
      toast(r.ballStopped
        ? 'Παραδόθηκε στον/στην ' + (r.name || '') + ' — ο χρόνος σου σταμάτησε (' + fmtMin(r.ballStopped.mins) + ')'
        : 'Παραδόθηκε στον/στην ' + (r.name || ''));
      cnpReRender();
    };
  };
  const ddl = $('#dDel', dr); if (ddl) ddl.onclick = async () => {
    const mins = Math.round((d.total || 0));
    const lost = [mins ? fmtMin(mins) + ' καταγεγραμμένου χρόνου' : '',
      (d.comments || []).length ? (d.comments || []).length + ' σχόλια' : '',
      (d.check || []).length ? (d.check || []).length + ' ενέργειες' : ''].filter(Boolean);
    const ok = await cnpConfirm(
      `Οριστική διαγραφή της εργασίας #${id};` + (lost.length ? '\n\nΧάνονται μαζί: ' + lost.join(' · ') + '.' : '')
      + '\n\nΔεν γυρίζει πίσω, και ειδοποιούνται οι διαχειριστές.',
      {ok: I.trash + ' Διαγραφή', cancel: 'Άκυρο', danger: true});
    if (!ok) { return; }
    const r = await api('task_delete', {id}).catch(e => ({err: (e && e.message) || 'Δεν διαγράφηκε'}));
    if (r && r.err) { toast(r.err, true); return; }
    toast('Η εργασία διαγράφηκε');
    closeDrawer();
    if (r && r.project) { go('board', r.project); } else { cnpReRender(); }
  };
  /* Start/Stop ξανασχεδιάζουν την καρτέλα: ό,τι έγραψες και δεν αποθηκεύτηκε θα χανόταν
     σιωπηλά. Αποθηκεύεται πρώτα· αν η αποθήκευση αποτύχει (π.χ. λάθος ημερομηνίες), το
     χρονόμετρο δεν αγγίζεται και βλέπεις το μήνυμα. */
  const saveFirst = async () => {
    if (dr.dataset.dirty !== '1') { return true; }
    if (dr._saveNow) { await dr._saveNow(); }
    return dr.dataset.dirty !== '1';
  };
  const tcl = $('#tClaim', dr); if (tcl) tcl.onclick = async () => {
    const r = await api('rec_claim', {task: id}).catch(e => ({err: (e && e.message) || 'Δεν έγινε'}));
    if (r && r.err) { toast(r.err, true); } else { toast('Την ανέλαβες'); }
    openTask(id);
  };
  const ts = $('#tStart', dr); if (ts) ts.onclick = async () => { if (!(await saveFirst())) { return; } await api('timer_start', {task: id}); toast('Ο χρόνος μετράει'); openTask(id); };
  const tp = $('#tStop', dr); if (tp) tp.onclick = async () => {
    if (!(await saveFirst())) { return; }
    const bill = d.owner
      ? await cnpConfirm('Να χρεωθεί ο χρόνος στον πελάτη;', {ok: I.coin + ' Χρεώσιμο', cancel: 'Χωρίς χρέωση'})
      : false;
    const r = await api('timer_stop', {billable: bill, note: ''});
    toast(r.skipped ? 'Ο χρόνος είχε ήδη σταματήσει' : 'Καταχωρήθηκε ' + fmtMin(r.mins)); openTask(id);
  };
  if (d.timerHere) {
    const since = new Date(d.timerHere.since.replace(' ', 'T')).getTime();
    const tick = () => { const s = Math.floor((Date.now() - since) / 1000);
      const el = $('#tLive', dr); if (!el) { clearInterval(timerInt); return; }
      el.textContent = `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
    tick(); timerInt = setInterval(tick, 1000);
  }
  /* Ανάλυση χρόνου ανά χειριστή σε κλικ — κλειστή από προεπιλογή, ώστε το πλάι
     να δείχνει ΜΙΑ γραμμή ανά άνθρωπο, όχι όλες τις καταχωρήσεις μαζί. */
  /* (26/11/2026) άνοιγμα/κλείσιμο: data-ui-toggle — μένει όπως το άφησες, και μετά την ανανέωση. */
  /* Η χρέωση διορθώνεται επί τόπου: ένα λάθος κλικ στο χρονόμετρο δεν πρέπει να
     κοστίζει χρεώσιμο χρόνο που δεν τιμολογήθηκε ποτέ. */
  $$('[data-tbill]', dr).forEach(b => b.onclick = async () => {
    const on = b.dataset.on !== '1';
    const r = await api('time_bill', {id: +b.dataset.tbill, billable: on}).catch(e => ({err: (e && e.message) || 'σφάλμα'}));
    if (r && r.err) { toast(r.err, true); return; }
    toast(on ? 'Χρεώσιμο ✓' : 'Χωρίς χρέωση');
    openTask(id);
  });
  /* ── «Αφορά προσφορά»: δέσιμο με υπάρχουσα, νέα, ή αίτημα σε συνάδελφο ── */
  { const cb = $('#fOffer', dr), box = $('#fOfferBox', dr);
    if (cb && box) { cb.addEventListener('change', () => { box.hidden = !cb.checked; }); }
    const ownerId = (d.owner && d.owner.id) || 0, ownerName = (d.owner && d.owner.name) || '';
    const sel = $('#fOfferSel', dr);
    if (sel && !cnpCan('clients.offers')) { sel.innerHTML = '<option value="">— (χωρίς δικαίωμα προσφορών — γράψε μόνο τον αριθμό) —</option>'; sel.disabled = true; }
    if (sel && cnpCan('clients.offers')) {
      api('offers' + (ownerId ? '&client=' + ownerId : '')).then(od => {
        const list = (od.offers || []).filter(o => !ownerId || o.client === ownerId);
        sel.innerHTML = '<option value="">— δέσε με υπάρχουσα προσφορά… —</option>' + list.map(o =>
          `<option value="${o.id}">${esc(o.title)}${o.value ? ' · ' + fmtEur(o.value) : ''}</option>`).join('')
          + (list.length ? '' : '<option value="" disabled>ο πελάτης δεν έχει προσφορές</option>');
      }).catch(() => {});
      sel.onchange = async () => {
        const oid = +sel.value || 0; if (!oid) { return; }
        const r = await api('save_task', {task: id, offer: oid}).catch(e => ({err: e && e.message}));
        if (r && r.err) { toast(r.err, true); return; }
        toast('Δέθηκε με την προσφορά'); openTask(id);
      };
    }
    const nb = $('#fOfferNew', dr); if (nb) { nb.onclick = e => { e.stopPropagation();
      miniMenu(nb, [{icon: I.doc, label: 'Γενική προσφορά', on: () => window.CNP.newOfferFor({client: ownerId, name: ownerName, task: id, kind: 'plain'})},
        {icon: I.doc, label: 'PharmacyOne', on: () => window.CNP.newOfferFor({client: ownerId, name: ownerName, task: id, kind: 'pharmacyone'})},
        {icon: I.phone, label: 'Τηλεφωνικό κέντρο', on: () => window.CNP.newOfferFor({client: ownerId, name: ownerName, task: id, kind: 'pbx'})}]); }; }
    const ab = $('#fOfferAsk', dr); if (ab) { ab.onclick = e => { e.stopPropagation();
      const isSvc = a => /support team|\bbot\b/i.test(a.name || '') || String(a.name || '').trim() === 'Cloud On';
      miniMenu(ab, (S.boot.admins || []).filter(a => a.id !== me.id && !isSvc(a) && a.offerMaker).map(a => ({label: a.name, on: async () => {
        const msg = await cnpDialog({title: '📣 Ζήτα προσφορά από τον ' + a.name, body: 'Θα του φτάσει ως αίτημα (καμπανάκι + «σε ζητούν») και θα μείνει εκκρεμές μέχρι να φτιάξει και να δέσει την προσφορά.',
          input: `Χρειάζεται προσφορά για «${(t.title || '').slice(0, 80)}»${ownerName ? ' — πελάτης ' + ownerName : ''}. Όταν τη φτιάξεις, δέσε την με την εργασία.`, rows: 4, max: 2000, ok: '📣 Στείλε', cancel: 'Άκυρο'});
        if (msg === null) { return; }
        const r = await api('task_offer_request', {task: id, to: a.id, message: msg}).catch(er => ({err: er && er.message}));
        if (r && r.err) { toast(r.err, true); return; }
        toast('📣 Ζητήθηκε προσφορά από τον ' + (r.to || a.name)); openTask(id);
      }}))); }; }
    const ob = $('#fOfferOpen', dr); if (ob) { ob.onclick = () => { if (window.CNP.openOfferById) { window.CNP.openOfferById(d.offer.id); } }; }
    const ub = $('#fOfferUnlink', dr); if (ub) { ub.onclick = async () => {
      if (!(await cnpConfirm('Λύσιμο της εργασίας από την προσφορά «' + (d.offer.title || '') + '»;', {ok: 'Λύσιμο'}))) { return; }
      const r = await api('save_task', {task: id, offer: 0}).catch(e => ({err: e && e.message}));
      if (r && r.err) { toast(r.err, true); return; }
      openTask(id);
    }; }
  }
  /* «Ρώτα τι γίνεται»: προσυμπληρωμένη ερώτηση, αλλάζει πριν φύγει. */
  { const ab = $('#dAsk', dr); if (ab) ab.onclick = async () => {
    const who = adminName((d.overrun || {}).agent);
    const msg = await cnpDialog({title: '💬 Ρώτα τον ' + who, body: 'Θα του φτάσει ως ειδοποίηση με δύο κουμπιά: «Όλα καλά» / «Χρειάζομαι βοήθεια». Η απάντηση γυρίζει σε σένα.',
      input: `Βλέπω ότι «${(t.title || '').slice(0, 80)}» ξεπέρασε την εκτίμηση. Τι γίνεται; Χρειάζεσαι βοήθεια;`, rows: 4, max: 2000, ok: '💬 Στείλε', cancel: 'Άκυρο'});
    if (msg === null) { return; }
    const r = await api('overrun_checkin', {what: 'task', id, message: msg}).catch(e => ({err: e && e.message}));
    if (r && r.err) { toast(r.err, true); return; }
    toast('💬 Ρωτήθηκε ο ' + (r.to || who)); openTask(id);
  }; }
  let tAddBusy = false;   // διπλό κλικ = διπλή χρέωση χρόνου (05/11/2026)
  $('#tAdd', dr).onclick = async () => {
    if (tAddBusy) { return; }
    const m0 = +$('#tMins', dr).value, m = Math.round(m0);   // ακέραια λεπτά, όπως τα κρατά ο server
    if (!m0) return;
    if (m0 < 0) { toast('Αρνητικός χρόνος δεν καταχωρείται', true); return; }
    if (!m) { toast('Ο χρόνος καταχωρείται σε ακέραια λεπτά', true); return; }
    tAddBusy = true;
    try {
    const body = {task: id, mins: m, billable: $('#tBill', dr) ? $('#tBill', dr).checked : false, note: $('#tNote', dr).value};
    let r = await api('time_add', body).catch(e => ({err: e.message, data: e.data}));
    if (r && r.err && r.data && r.data.need === 'confirm') {
      /* Πάνω από 12 ώρες σε μία καταχώρηση: ο server ζητά επιβεβαίωση — συνήθως είναι λάθος πληκτρολόγησης. */
      if (!(await cnpConfirm(r.err + '\n\n' + fmtMin(m) + ' σε μία καταχώρηση.', {title: '⚠ Πολύς χρόνος', ok: 'Ναι, είναι σωστό', cancel: 'Όχι, να το διορθώσω'}))) return;
      r = await api('time_add', Object.assign({force: 1}, body)).catch(e => ({err: e.message}));
    }
    if (r && r.err) { toast(r.err, true); return; }
    /* ΠΡΙΝ τον ξανασχεδιασμό: αλλιώς το πρόχειρο τα ξανάβαζε στη φόρμα και το 2ο κλικ τα ξαναέγραφε. */
    $('#tMins', dr).value = ''; $('#tNote', dr).value = ''; cnpDraftStore(dr);
    toast('Καταχωρήθηκε ' + fmtMin(r.mins || m)); openTask(id);
    } finally { tAddBusy = false; }
  };
  /* Εξαρτήσεις: υποψήφιες οι «αδελφές» εργασίες. Για εργασία έργου είναι οι
     υπόλοιπες του board· για εργασία χωρίς έργο, οι ανοιχτές του department
     της — αλλιώς δεν υπήρχε από πού να διαλέξεις. */
  (async () => {
    const sel = $('#depSel', dr);
    if (!sel) { return; }
    /* Με τον ΚΩΔΙΚΟ μπροστά (04/11/2026): γράφεις «529» ή «#529» και τη βρίσκεις. */
    const add = (tid, title) => { if (tid !== id) { sel.innerHTML += `<option value="${tid}">#${tid} ${esc(title)}</option>`; } };
    if (!d.project.none) {
      const bd = await api('board&project=' + d.project.id).catch(() => null);
      if (bd) { bd.columns.forEach(col => col.tasks.forEach(tt => add(tt.id, tt.title))); }
    } else if (t.dept) {
      /* Από τη ΛΙΣΤΑ (φίλτρο department), όχι από το dept_view: εκείνο είναι οθόνη διαχείρισης
         και έδινε 403 στους χειριστές — η λίστα εξαρτήσεων έμενε άδεια (28/9/2026). */
      const dv = await api('list&open=1&fd=' + t.dept).catch(() => null);
      if (dv) { (dv.tasks || []).forEach(tt => add(tt.id, tt.title)); }
    }
  })();
  $('#depAdd', dr).onclick = async () => {
    let on = +$('#depSel', dr).value;
    /* Τίποτα επιλεγμένο → αναζήτηση σε ΟΛΕΣ τις εργασίες (κωδικός ή τίτλος), όχι μόνο του ίδιου έργου. */
    if (!on) {
      const pk = await cnpPickTask('Εξάρτηση — ποια εργασία πρέπει να τελειώσει πρώτα; (κωδικός ή τίτλος)', id);
      if (!pk) { return; }
      on = +pk.id;
    }
    if (on === id) { toast('Μια εργασία δεν εξαρτάται από τον εαυτό της', true); return; }
    const r = await api('dep_add', {task: id, on}).catch(e => ({ok: 0, err: e.message}));
    if (r.ok) { toast('Προστέθηκε εξάρτηση από την #' + on); openTask(id); }
    else { toast(r.err || 'Δεν γίνεται — θα δημιουργούσε κύκλο εξαρτήσεων ή υπάρχει ήδη', true); }
  };
  $$('[data-ddel]', dr).forEach(b => b.onclick = async () => {
    await api('dep_del', {id: +b.dataset.ddel}); openTask(id);
  });
  $$('[data-dgo]', dr).forEach(a => a.onclick = () => openTask(+a.dataset.dgo));
  /* αρχεία */
  if ($('#dFiles', dr) && window.cnpAttachments) {
    window.cnpAttachments($('#dFiles', dr), {module: 'task', refType: 'task', refId: id,
      canDelete: !t.done,
      onCount: n => attCount($('#dFilesSum', dr), n)});
  }
  /* Διόρθωση επί τόπου: το βήμα γίνεται πεδίο, Enter αποθηκεύει, Esc ακυρώνει. */
  /* ══ ΕΝΕΡΓΕΙΕΣ — ημερολόγιο δουλειάς, όχι checklist ══════════════════════
     Κάθε ενέργεια είναι ένα μπλοκ κειμένου με εικόνες ΜΕΣΑ στη ροή (όχι
     συνημμένα δίπλα), τα αρχεία της από κάτω, και μία διαδρομή αποθήκευσης:
     ένα κουμπί «Καταχώρηση». Το Enter αλλάζει γραμμή — σε μεγάλο κείμενο το
     Enter-ως-αποθήκευση κόβει τη σκέψη στη μέση. */

  /* Επικόλληση εικόνας: ανεβαίνει και μπαίνει ΜΕΣΑ στο κείμενο. */
  /* Συνημμένο ενέργειας → {file} ή {err} (ο καλών δείχνει το σφάλμα). */
  /* Με μπάρα προόδου: όλα τα ανεβάσματα ενεργειών (νέα, διόρθωση, ⋯ Επισύναψη). */
  const actUploadAll = async (list, refId) => {
    const failed = [];
    if (!list.length) { return failed; }
    const bar = cnpUploadBar(list.length);
    try {
      for (let k = 0; k < list.length; k++) {
        const f = list[k];
        bar.set(k, f.name, 0);
        const u = await cnpUploadFile(f, {module: 'task', ref_type: 'check', ref_id: refId || 0, onProgress: p => bar.set(k, f.name, p)});
        if (u.err) { failed.push(f.name + ' (' + u.err + ')'); }
      }
    } finally { bar.done(); }
    if (failed.length) { toast('Δεν ανέβηκε: ' + failed.join(' · ') + ' — δοκίμασε ξανά από ⋯ → Επισύναψη αρχείου', true); }
    else { toast(list.length > 1 ? `Επισυνάφθηκαν ${list.length} αρχεία` : 'Επισυνάφθηκε: ' + list[0].name); }
    return failed;
  };
  const wireEditor = el => {
    el.addEventListener('paste', async e => {
      const f = cnpClipImage(e);
      if (!f) { return; }                         // κείμενο: το χειρίζεται ο καθολικός handler
      e.preventDefault();
      const hint = $('#chkHint', dr); if (hint) { hint.textContent = 'Ανέβασμα εικόνας…'; }
      await cnpPasteImage(el, f);
      if (hint) { hint.textContent = ''; }
      markDirty(el);
    });
    /* @όνομα: λίστα συναδέλφων επί τόπου. Η ειδοποίηση φεύγει από τον server
       μόλις αποθηκευτεί — εδώ απλώς βοηθάμε να γραφτεί σωστά το όνομα. */
    /* (16/10/2026) Πλήκτρα της λίστας: ↑/↓ μετακινούν, Enter/Tab διαλέγουν, Esc κλείνει.
       Καταγράφεται ΠΡΙΝ από το Enter της καταχώρησης (ίδιο στοιχείο, πρώτος listener). */
    el.addEventListener('keydown', e => {
      if (!mentBox || mentBox._el !== el) { return; }
      const rows = [...mentBox.querySelectorAll('.ment-row')];
      let i = rows.findIndex(r => r.classList.contains('on'));
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); e.stopImmediatePropagation();
        if (rows[i]) { rows[i].classList.remove('on'); }
        i = (i + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length;
        rows[i].classList.add('on'); rows[i].scrollIntoView({block: 'nearest'});
      } else if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
        e.preventDefault(); e.stopImmediatePropagation();
        pickMention(rows[Math.max(0, i)]);
      } else if (e.key === 'Escape') {
        e.preventDefault(); e.stopImmediatePropagation(); closeMentions();
      }
    });
    el.addEventListener('keyup', e => {
      if (['ArrowUp', 'ArrowDown', 'Enter', 'Escape', 'Tab', 'Shift'].includes(e.key)) { return; }
      const sel = window.getSelection();
      /* Μόνο μέσα σε κείμενο: αν η εστίαση είναι σε στοιχείο (π.χ. μετά από <br>), το
         focusOffset είναι θέση παιδιού, όχι χαρακτήρα. */
      if (!sel || !sel.focusNode || sel.focusNode.nodeType !== 3 || !el.contains(sel.focusNode)) { closeMentions(); return; }
      const txt = (sel.focusNode.textContent || '').slice(0, sel.focusOffset);
      const m = /(?:^|[\s( ])@([\p{L}\p{N}_.\-]*(?: [\p{L}]*)?)$/u.exec(txt);
      if (!m) { closeMentions(); return; }
      const q = m[1];
      const hits = S.boot.admins.filter(a => a.id !== me.id && !a.disabled && !a.bot
        && (!q || cnpMatchName(a.name, q))).slice(0, 8);
      if (!hits.length) { closeMentions(); return; }
      openMentions(el, hits, q.length);
    });
    el.addEventListener('blur', () => setTimeout(() => { if (mentBox && mentBox._el === el) { closeMentions(); } }, 180));
  };
  let mentBox = null;
  const closeMentions = () => { if (mentBox) { mentBox.remove(); mentBox = null; } };
  /* @κείμενο που δεν έγινε ετικέτα και δεν ταιριάζει σε όνομα (όπως ο server): δεν θα φτάσει σε
     κανέναν, άρα το λέμε — πριν ο αποστολέας περίμενε απάντηση που δεν θα ερχόταν (05/11/2026). */
  const mentionMiss = el => {
    const c = el.cloneNode(true); c.querySelectorAll('.ment').forEach(x => x.remove());
    const miss = [];
    for (const m of (c.textContent || '').matchAll(/(?:^|[\s(])@([\p{L}\p{N}_.\-]+)/gu)) {
      const q = cnpFold(m[1]);
      const ok = q.length >= 3 && S.boot.admins.some(a => { const n = cnpFold(a.name); return n.split(/\s+/).concat(n.replace(/\s+/g, '')).some(w => w.startsWith(q)); });
      if (!ok) { miss.push('@' + m[1]); }
    }
    if (miss.length) { toast('Δεν βρέθηκε συνάδελφος για ' + miss.join(', ') + ' — διάλεξέ τον από τη λίστα του @', true); }
  };
  /* Επιλογή: το «@ερώτημα» φεύγει και μπαίνει ΚΟΥΚΚΙΔΑ αναφοράς (span.ment, μη
     επεξεργάσιμη) + κενό. Ο server βρίσκει το πρόσωπο από το κείμενο «@Ονοματεπώνυμο». */
  const pickMention = b => {
    if (!b || !mentBox) { return; }
    const el = mentBox._el, typedLen = mentBox._len;
    const s2 = window.getSelection();
    if (s2 && s2.rangeCount) {
      const r2 = s2.getRangeAt(0);
      if (r2.endContainer.nodeType === 3) { r2.setStart(r2.endContainer, Math.max(0, r2.endOffset - typedLen - 1)); }
      r2.deleteContents();
      const chip = document.createElement('span');
      chip.className = 'ment';
      chip.setAttribute('contenteditable', 'false');
      chip.dataset.mid = b.dataset.mid;
      chip.textContent = '@' + b.dataset.m;
      const sp = document.createTextNode(' ');
      r2.insertNode(sp); r2.insertNode(chip);
      const r3 = document.createRange(); r3.setStartAfter(sp); r3.collapse(true);
      s2.removeAllRanges(); s2.addRange(r3);
    }
    closeMentions(); markDirty(el); el.focus();
  };
  const openMentions = (el, hits, typedLen) => {
    const keep = mentBox && mentBox._el === el ? +(mentBox.querySelector('.ment-row.on') || {dataset: {}}).dataset.mid : 0;
    closeMentions();
    const sel = window.getSelection();
    const rect = sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : el.getBoundingClientRect();
    mentBox = document.createElement('div');
    mentBox.className = 'ment-box';
    mentBox._el = el; mentBox._len = typedLen;
    const on = Math.max(0, hits.findIndex(a => a.id === keep));
    mentBox.innerHTML = hits.map((a, i) =>
      `<button type="button" class="ment-row${i === on ? ' on' : ''}" data-m="${esc(a.name)}" data-mid="${a.id}">
        <span class="ment-av">${esc(adminIni(a.id) || '?')}</span>${esc(a.name)}</button>`).join('')
      + '<div class="ment-hint">↑↓ επιλογή · Enter ή Tab · Esc</div>';
    document.body.appendChild(mentBox);
    /* μέσα στην οθόνη: αν δεν χωρά από κάτω, πάνω από τον κέρσορα */
    const bh = mentBox.offsetHeight, bw = mentBox.offsetWidth;
    mentBox.style.top = (rect.bottom + 4 + bh > innerHeight ? Math.max(8, rect.top - bh - 4) : rect.bottom + 4) + 'px';
    mentBox.style.left = Math.max(8, Math.min(rect.left, innerWidth - bw - 8)) + 'px';
    mentBox.querySelectorAll('[data-m]').forEach(b => b.onmousedown = ev => { ev.preventDefault(); pickMention(b); });
  };

  /* ── νέα ενέργεια ── */
  { const ed = $('#chkNew', dr);
    if (ed) {
      wireEditor(ed);
      const pending = cnpPendFiles(id);           // αρχεία που διάλεξε πριν καταχωρήσει — επιζούν του ξανασχεδιασμού
      /* Κάθε αρχείο κρατά δικό του blob URL: μικρογραφία εικόνας + προβολή (cnpViewFile)
         ΠΡΙΝ ανέβει. Ελευθερώνεται όταν αφαιρεθεί ή φύγει. */
      const urlOf = f => f._u || (f._u = URL.createObjectURL(f));
      const drop = f => { if (f._u) { URL.revokeObjectURL(f._u); f._u = null; } };
      const kb = b => b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
      const paint = () => {
        const h = $('#chkHint', dr);
        if (h) { h.textContent = pending.length ? `${pending.length} αρχεί${pending.length > 1 ? 'α' : 'ο'} προς επισύναψη` : ''; }
        const box = $('#chkFiles', dr); if (!box) { return; }
        box.hidden = !pending.length;
        box.innerHTML = pending.map((f, i) => {
          const img = cnpFileKind(f.name, f.type) === 'image';
          return `<span class="act-file" title="${esc(f.name)}">
            <button type="button" class="act-file-v" data-pfv="${i}" title="Προβολή">${img ? `<img src="${esc(urlOf(f))}" alt="">` : I.clip}
              <span class="act-file-n">${esc(f.name)}</span><span class="mut">${kb(f.size)}</span></button>
            <button type="button" class="act-file-x" data-pfx="${i}" title="Αφαίρεση — δεν θα επισυναφθεί">✕</button></span>`;
        }).join('');
        box.querySelectorAll('[data-pfv]').forEach(b => b.onclick = () =>
          cnpViewFile(pending.map(f => ({url: urlOf(f), name: f.name, mime: f.type})), +b.dataset.pfv));
        box.querySelectorAll('[data-pfx]').forEach(b => b.onclick = () => {
          const [f] = pending.splice(+b.dataset.pfx, 1); if (f) { drop(f); } paint(); ed.focus();
        });
      };
      const add = list => { [...(list || [])].forEach(f => pending.push(f)); paint(); };
      if (pending.length) { paint(); }
      const fi = $('#chkFile', dr);
      const clip = $('#chkClip', dr);
      if (clip && fi) {
        clip.onclick = () => fi.click();
        fi.onchange = () => { add(fi.files); fi.value = ''; };
      }
      /* Σύρε αρχεία πάνω στη συζήτηση ή στο κουτί σύνθεσης → ΙΔΙΑ λίστα αναμονής με το 📎
         (προβολή/✕ πριν την καταχώρηση). Το data-file-drop κρατά μακριά τον καθολικό
         χειρισμό του editor, που τα έβαζε inline στο κείμενο. */
      { const comp = ed.closest('.act-composer');
        const zones = [comp, $('#dCheck', dr)].filter(Boolean);
        const isFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
        zones.forEach(z => {
          z.setAttribute('data-file-drop', '1');
          z.addEventListener('dragover', e => { if (isFiles(e) && cnpInDropZone(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; comp.classList.add('act-drop'); } });
          z.addEventListener('dragleave', e => { if (!zones.some(x => x.contains(e.relatedTarget))) { comp.classList.remove('act-drop'); } });
          z.addEventListener('drop', e => {
            comp.classList.remove('act-drop');
            const fl = e.dataTransfer && e.dataTransfer.files;
            if (fl && fl.length && cnpInDropZone(e)) { e.preventDefault(); add(fl); ed.focus(); }
          });
        }); }
      let busy = false;   // χωρίς κουμπί, ο φύλακας διπλής αποστολής ζει εδώ
      const submit = async () => {
        let html = ed.innerHTML.trim();
        let hasMsg = !!html && html !== '<br>';
        /* Μόνο αρχεία, χωρίς κείμενο: η ενέργεια γράφεται με τα ονόματά τους — αλλιώς
           το Enter δεν έκανε τίποτα και τα αρχεία έμεναν «προς επισύναψη». */
        if (!hasMsg && pending.length) { html = 'Επισύναψη: ' + pending.map(f => esc(f.name)).join(', '); hasMsg = true; }
        const ballSel = $('#chkBall', dr), stSel = $('#chkSt', dr);
        const ballV = ballSel ? (+ballSel.value || 0) : 0, stV = stSel ? (+stSel.value || 0) : 0;
        if (busy || (!hasMsg && !ballV && !stV)) { return; }
        busy = true; ed.setAttribute('aria-busy', '1');
        let r;
        if (ballV || stV) {
          /* Όλα μαζί, ατομικά: αν η κατάσταση θέλει κάτι και ακυρώσεις, δεν γράφεται τίποτα. */
          const rr = await cnpTaskReply(id, {title: hasMsg ? html : '', html: 1, ball: ballV, status: stV});
          if (!rr.ok) { busy = false; ed.removeAttribute('aria-busy'); if (!rr.cancelled) { toast(rr.error || 'Δεν καταχωρήθηκε', true); } return; }
          r = {id: rr.res.id};
          const msgs = [];
          if (ballV) { msgs.push('μπάλα → ' + (ballV === me.id ? 'εσένα' : adminName(ballV))); }
          if (stV) { msgs.push('κατάσταση → ' + (statusOf(stV) || {}).title); }
          const stp = rr.res.ballStopped || rr.res.timerStopped;
          toast('Καταχωρήθηκε · ' + msgs.join(' · ') + (stp ? ' · ο χρόνος σου σταμάτησε (' + fmtMin(stp.mins) + ')' : ''));
          if (!r.id && pending.length) { toast('Τα αρχεία θέλουν μήνυμα για να επισυναφθούν', true); }
        } else {
          r = await api('check_add', {task: id, title: html, html: 1})
            .catch(er => ({err: (er && er.message) || 'σφάλμα', er}));
          if (r && r.err) { busy = false; ed.removeAttribute('aria-busy'); toast(r.err, true); return; }
        }
        mentionMiss(ed);
        if (!r.id) { ed.innerHTML = ''; openTask(id); cnpReRender(); return; }
        /* Το μήνυμα (και η μπάλα) καταχωρήθηκαν· πρώτα το δείχνουμε, μετά ανεβαίνουν τα αρχεία
           με ορατή πρόοδο — η καρτέλα ξαναφορτώνει όταν δεθούν. */
        const upl = pending.splice(0);   // φεύγουν από την αναμονή ΠΡΙΝ το ξανασχεδίασμα
        ed.innerHTML = '';
        if (upl.length) { openTask(id); await actUploadAll(upl, r.id); }
        upl.forEach(drop);
        /* ΚΑΘΑΡΙΣΕ ΠΡΙΝ ΤΟΝ ΞΑΝΑΣΧΕΔΙΑΣΜΟ. Παλιά το σβήσιμο γινόταν «από μόνο του»
           επειδή η καρτέλα ξαναχτιζόταν· τώρα που τα πρόχειρα επιζούν, το ήδη
           καταχωρημένο κείμενο θα επέστρεφε στον συνθέτη σαν να μην στάλθηκε. */
        ed.innerHTML = '';
        openTask(id);
      };
      /* Enter = καταχώρηση. Shift+Enter = νέα γραμμή. Το Ctrl/⌘+Enter μένει για
         όποιον το συνήθισε. Όσο είναι ανοιχτή η λίστα @mentions, το Enter ανήκει
         σε εκείνη — διαλέγει όνομα, δεν στέλνει μισό μήνυμα. */
      { const gb = $('#chkGo', dr); if (gb) { gb.onclick = submit; } }
      /* (23/10/2026) Enter = νέα γραμμή (ή νέο στοιχείο λίστας), όπως σε κάθε κειμενογράφο.
         Καταχώριση ΜΟΝΟ με το κουμπί ή Ctrl/⌘+Enter. Όσο είναι ανοιχτή η λίστα @mentions,
         το Enter ανήκει σε εκείνη (πιάνεται νωρίτερα, στο wireEditor). */
      ed.addEventListener('keydown', e => {
        if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) { return; }
        if (document.querySelector('.ment-box')) { return; }
        e.preventDefault();
        submit();
      });
    } }

  /* ── επεξεργασία υπάρχουσας ── */
  $$('[data-cedit]', dr).forEach(b => b.onclick = () => {
    const cid = +b.dataset.cedit;
    const it = (d.check || []).find(x => x.id === cid); if (!it) { return; }
    const body = dr.querySelector(`[data-ctext="${cid}"]`); if (!body) { return; }
    if (body.isContentEditable) { return; }
    const before = body.innerHTML;
    /* Ίδιο κουτί με τη σύνθεση: εργαλειοθήκη πάνω, κείμενο, κουμπιά κάτω. Το
       `.act-composer` είναι αυτό που ψάχνει η καθολική delegation των .rte-b για
       να βρει ποιο πεδίο αφορά το κουμπί — χωρίς αυτό η εργαλειοθήκη θα ήταν
       διακοσμητική. */
    const wrap = document.createElement('div');
    wrap.className = 'act-composer act-editing';
    body.parentNode.insertBefore(wrap, body);
    wrap.insertAdjacentHTML('beforeend', actTbHtml());
    wrap.appendChild(body);
    body.contentEditable = 'true';
    body.classList.add('act-edit');
    body.dataset.task = String(id);          // ＋ υποεργασία/εξάρτηση και εδώ
    wireEditor(body);
    body.focus();
    const bar = document.createElement('div');
    bar.className = 'act-foot';
    /* 📎 και στη διόρθωση (22/10/2026), όπως στη σύνθεση: αρχεία σε αναμονή με ✕, ανεβαίνουν
       με την «Αποθήκευση» — όχι κρυμμένο στο ⋯ μενού. */
    const files = [];
    bar.innerHTML = `<button type="button" class="btn btn-sm btn-o" data-eclip title="Επισύναψη αρχείου σε αυτή την ενέργεια">${I.clip}</button>
      <span class="act-files" data-efiles hidden></span>
      <span class="mut" data-ehint style="font-size:11px;flex:1"></span>
      <button type="button" class="btn btn-sm btn-o" data-eno>Άκυρο</button>
      <button type="button" class="btn btn-sm btn-p" data-eok>Αποθήκευση</button>
      <input type="file" multiple hidden data-efile>`;
    wrap.appendChild(bar);
    wrap._changed = () => body.innerHTML.trim() !== before.trim() || files.length > 0;
    const efi = bar.querySelector('[data-efile]'), ebox = bar.querySelector('[data-efiles]'), ehint = bar.querySelector('[data-ehint]');
    const epaint = () => {
      ebox.hidden = !files.length;
      ehint.textContent = files.length ? `${files.length} αρχεί${files.length > 1 ? 'α' : 'ο'} προς επισύναψη` : '';
      ebox.innerHTML = files.map((f, i) => `<span class="act-file" title="${esc(f.name)}"><span class="act-file-v">${I.clip}
          <span class="act-file-n">${esc(f.name)}</span></span>
        <button type="button" class="act-file-x" data-efx="${i}" title="Αφαίρεση — δεν θα επισυναφθεί">✕</button></span>`).join('');
      ebox.querySelectorAll('[data-efx]').forEach(x => x.onclick = () => { files.splice(+x.dataset.efx, 1); epaint(); });
    };
    bar.querySelector('[data-eclip]').onclick = () => efi.click();
    efi.onchange = () => { files.push(...efi.files); efi.value = ''; epaint(); };
    bar.querySelector('[data-eno]').onclick = () => { body.innerHTML = before; openTask(id); };
    let ebusy = false;
    bar.querySelector('[data-eok]').onclick = async () => {
      if (ebusy) { return; }
      const v = body.innerHTML.trim();
      if (!v) { toast('Κενή ενέργεια — γράψε κάτι ή διάγραψέ την', true); return; }
      ebusy = true;
      if (v !== before.trim()) {
        const r = await api('check_edit', {id: cid, title: v, html: 1})
          .catch(er => ({err: (er && er.message) || 'σφάλμα'}));
        if (r && r.err) { ebusy = false; toast(r.err, true); return; }
        mentionMiss(body);
      }
      await actUploadAll(files, cid);
      openTask(id);
    };
  });

  /* ── επισύναψη σε υπάρχουσα ενέργεια ── */
  $$('[data-cattach]', dr).forEach(b => b.onclick = () => {
    const cid = +b.dataset.cattach;
    const fi = document.createElement('input');
    fi.type = 'file'; fi.multiple = true;
    fi.onchange = async () => {
      await actUploadAll([...fi.files], cid);
      openTask(id);
    };
    fi.click();
  });

  $$('[data-cdelstep]', dr).forEach(b => b.onclick = async () => {
    if (!await cnpConfirm('Διαγραφή ενέργειας;', {
      body: 'Φεύγει μαζί με τα συνημμένα της. Δεν γυρίζει πίσω.', danger: true})) { return; }
    const r = await api('check_del', {id: +b.dataset.cdelstep}).catch(er => ({err: (er && er.message) || 'σφάλμα'}));
    if (r && r.err) { toast(r.err, true); return; }
    openTask(id);
  });
  /* ── ⋯ μενού ανά post: ό,τι μπορείς να κάνεις ΠΑΝΩ σε μια ενέργεια ── */
  const plainOf = it => String(it.fmt === 'html' ? it.title.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '') : it.title).replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const clickHidden = (attr, cid) => { const x = dr.querySelector(`[${attr}="${cid}"]`); if (x) { x.click(); } };
  $$('[data-more]', dr).forEach(b => b.onclick = e => {
    e.stopPropagation();
    const cid = +b.dataset.more; const it = (d.check || []).find(x => x.id === cid); if (!it) { return; }
    const plain = plainOf(it);
    const rows = [
      {icon: I.edit, label: 'Επεξεργασία', on: () => clickHidden('data-cedit', cid)},
      {icon: I.link, label: 'Αντιγραφή συνδέσμου', on: async () => {
        try { await navigator.clipboard.writeText(location.origin + '/project/#/task/' + id + '/e/' + cid); toast('Ο σύνδεσμος αντιγράφηκε'); } catch (x) { toast('Δεν αντιγράφηκε', true); } }},
      {icon: I.checkSquare, label: 'Στο πλάνο μου', on: async () => {
        const r = await api('todo_add', {text: (plain.slice(0, 240) || 'Ενέργεια') + ' — #' + id}).catch(er => ({err: er && er.message}));
        toast(r && r.err ? r.err : 'Μπήκε στο πλάνο σου', !!(r && r.err)); }},
      {icon: I.clock, label: 'Καταγραφή χρόνου', on: () => {
        const n = $('#tNote', dr), m = $('#tMins', dr);
        if (n) { n.value = plain.slice(0, 120); }
        if (m) { m.scrollIntoView({block: 'center', behavior: 'smooth'}); m.focus(); }
        toast('Γράψε τα λεπτά — η σημείωση συμπληρώθηκε από την ενέργεια'); }},
      {icon: I.rocket, label: 'Μετατροπή σε εργασία', on: async () => {
        if (!(await cnpConfirm('Να γίνει η ενέργεια ξεχωριστή εργασία;', {body: 'Νέα εργασία στο ίδιο έργο/τμήμα, με το κείμενο της ενέργειας ως ζητούμενο. Η ενέργεια μένει εδώ.', ok: 'Δημιουργία'}))) { return; }
        const r = await api('check_to_task', {id: cid}).catch(er => ({err: er && er.message}));
        if (r && r.err) { toast(r.err, true); return; }
        toast('Δημιουργήθηκε η εργασία #' + r.id); openTask(r.id); }},
      {icon: I.clip, label: 'Επισύναψη αρχείου', on: () => clickHidden('data-cattach', cid)},
      {icon: I.trash, label: 'Διαγραφή', on: () => clickHidden('data-cdelstep', cid)},
      {icon: I.user, label: 'Από ' + (it.by || '—') + (it.at ? ' · ' + tShort(it.at) : '')},
    ];
    miniMenu(b, rows);
  });
  const react = async (cid, code) => {
    const r = await api('check_react', {id: cid, code}).catch(er => ({err: er && er.message}));
    if (r && r.err) { toast(r.err, true); return; }
    openTask(id);
  };
  $$('[data-react]', dr).forEach(b => b.onclick = e => {
    e.stopPropagation();
    const cid = +b.dataset.react;
    miniMenu(b, Object.keys(REACT).map(code => ({label: REACT[code] + '  ' + REACT_LBL[code], on: () => react(cid, code)})));
  });
  $$('.th-react', dr).forEach(b => b.onclick = () => react(+b.dataset.rid, b.dataset.rc));
  /* Σύνδεσμος σε συγκεκριμένη ενέργεια (#/task/N/e/M): ξεδίπλωσε, κύλισε, φώτισε. */
  { const em = entryId ? [null, String(entryId)] : location.hash.match(/\/e\/(\d+)/);
    if (em) {
      const el = $('#thp' + em[1], dr);
      if (el) {
        $$('.th-hid', dr).forEach(x => x.classList.remove('th-hid')); const mb = $('#thMore', dr); if (mb) { mb.remove(); }
        setTimeout(() => { el.scrollIntoView({block: 'center'}); el.classList.add('th-hl'); }, 250);
      }
    } }
  $$('#dCheck input[data-chk]', dr).forEach(cb => cb.onchange = async () => {
    await api('check_toggle', {id: +cb.dataset.chk});
    const rowEl = cb.closest('.th-post, .act'); if (rowEl) { rowEl.classList.toggle('done', cb.checked); }
  });

  /* Τίτλος: αλλάζει επί τόπου από την κεφαλίδα — δεν υπάρχει πια δεύτερο πεδίο δεξιά. */
  { const te = $('#dTitleEdit', dr);
    if (te) te.onclick = () => {
      const h2 = $('#dTitle', dr); if (!h2 || $('#dTitleInp', dr)) { return; }
      const inp = document.createElement('input'); inp.className = 'inp tk-ttl-inp'; inp.id = 'dTitleInp';
      inp.value = dr.dataset.title || t.title; h2.replaceWith(inp); inp.focus(); inp.select();
      let fin = false;
      const done = async save => {
        if (fin) { return; } fin = true;
        dr._titleCancel = null;
        const v = inp.value.trim();
        if (save && v && v !== (dr.dataset.title || t.title)) {
          const r = await api('save_task', {task: id, title: v}).catch(e => ({err: e && e.message}));
          if (r && r.err) { toast(r.err, true); } else { dr.dataset.title = (r && r.title) || v; toast('Ο τίτλος άλλαξε'); }
        }
        const h = document.createElement('h2'); h.id = 'dTitle'; h.textContent = dr.dataset.title || t.title;
        inp.replaceWith(h);
      };
      /* Το Esc το πιάνει πρώτος ο καθολικός χειρισμός (capture): από εκεί ακυρώνεται ΜΟΝΟ ο τίτλος (05/11/2026).
         Το fin κρατά το blur μακριά μετά την ακύρωση. */
      dr._titleCancel = () => done(false);
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); done(true); } else if (e.key === 'Escape') { done(false); } };
      inp.onblur = () => done(true);
    }; }
  /* ── ΚΛΕΙΔΩΜΕΝΗ ΕΡΓΑΣΙΑ ──────────────────────────────────────────────────────
     Ολοκληρωμένη εργασία είναι αρχείο, όχι πρόχειρο: αν άλλαζαν εκ των υστέρων τα
     βήματα, ο χρόνος ή η ανάθεση, θα άλλαζε η ιστορία της και μαζί οι χρεώσεις.
     Ο server το επιβάλλει (cnp_task_lock_guard)· εδώ το δείχνουμε, ώστε να μην
     πληκτρολογήσει κανείς κάτι που θα απορριφθεί. Ανοιχτά μένουν μόνο: το
     ξανάνοιγμα, η αλλαγή κατάστασης, η πλοήγηση και η ΛΗΨΗ συνημμένων. */
  /* Κοινό κλείδωμα: «κοίτα, μην αγγίζεις». Χρησιμοποιείται από δύο διαφορετικές
     καταστάσεις — ολοκληρωμένη εργασία, και δική σου εργασία που δεν δουλεύεις. */
  /* scope: ΠΟΙΟ κομμάτι κλειδώνει (προεπιλογή όλη η καρτέλα — π.χ. ολοκληρωμένη εργασία). */
  const lockCard = (why, freeExtra, scope) => {
    const sc = scope || dr;
    dr.classList.add(scope ? 'tk-viewlock' : 'tk-locked');   // tk-viewlock: μόνο η αριστερή στήλη γκριζάρει
    const free = '#dReopen,#dStPill,.drawer-x,.tkmore,.tk-step-max,.tk-mtabs button,[data-navclose],[data-c3task],[data-ui-toggle],.tk-brief-more'   // (26/11/2026) άνοιγμα/κλείσιμο προβολής δεν αλλάζει τίποτα — μένει ελεύθερο
      + (freeExtra ? ',' + freeExtra : '');
    $$('input,select,textarea,button', sc).forEach(el => {
      if (el.matches(free) || el.closest(free)) { return; }
      el.disabled = true; el.title = why;
    });
    const ttl = $('#dTitleEdit', dr); if (ttl) { ttl.hidden = true; }
    /* Το «ζητούμενο» είναι contenteditable, όχι <input> — δεν το πιάνει το disabled. */
    $$('.rte,.act-edit,[contenteditable]', sc).forEach(el => { el.setAttribute('contenteditable', 'false'); });
    $$('.rte-tb', sc).forEach(el => { el.hidden = true; });
  };

  if (t.done) {
    lockCard('Η εργασία είναι ολοκληρωμένη — πάτα «↩ Ξανάνοιγμα» για να την αλλάξεις', '#dDel,.tdl-ck');   // το τσεκάρισμα to-do μένει ελεύθερο
  }

  /* ── Ο χρόνος πρώτα ────────────────────────────────────────────────────────
     Δική σου εργασία, ανοιχτή, χωρίς χρονόμετρο: ρωτάμε αν ξεκινάς τώρα. Όχι
     για γραφειοκρατία — αν ο χρόνος δεν ξεκινήσει με τη δουλειά, δεν
     καταγράφεται ποτέ σωστά και μετά τον «θυμόμαστε» στο τέλος της μέρας.
     «Όχι» = μόνο προβολή: μπορείς να διαβάσεις, όχι να αλλάξεις. Ένα κουμπί
     «Ξεκίνα τον χρόνο» ξεκλειδώνει — δεν υπάρχει άλλη πόρτα. */
  /* Πρόχειρο που μόλις δημιουργήθηκε: καμία ερώτηση για χρόνο — πρώτα γράφει, μετά αποφασίζει. */
  /* Ρωτά ΜΙΑ φορά την ημέρα ανά εργασία (localStorage): αν είπες «μόνο θα δω», δεν σε
     ξαναρωτά σε κάθε άνοιγμα — υπάρχει το «▶ Ξεκίνα τον χρόνο» μέσα στην καρτέλα. */
  const askedKey = 'cnpTimerAsked:' + id, askedToday = (() => { try { return localStorage.getItem(askedKey) === today(); } catch (e) { return false; } })();
  if (opts.fromPush) { window._cnpPushView = window._cnpPushView || {}; window._cnpPushView[id] = 1; }
  const pushView = !!(window._cnpPushView || {})[id];   // από ειδοποίηση: μόνο προβολή, χωρίς ερώτηση — υπάρχει «▶ Ξεκίνα τον χρόνο»
  if (!opts.fresh && !t.done && cnpIsMine(t, me.id) && !d.timerHere && !window._cnpTimerAsked_[id] && !askedToday && !pushView) {
    window._cnpTimerAsked_[id] = 1;
    try { localStorage.setItem(askedKey, today()); } catch (e) {}
    const go2 = await cnpDialog({
      noClose: true,             // ο ✕ άφηνε την καρτέλα ξεκλείδωτη — τώρα δεν υπάρχει
      escNo: true, safeFocus: true,   // ESC/Enter δεν ξεκινούν ΠΟΤΕ χρονόμετρο κατά λάθος
      title: '▶ Ξεκινάς τώρα αυτή την εργασία;',
      body: `«${t.title}»\n\nΑν ναι, ξεκινά ο χρόνος και μπορείς να δουλέψεις.\nΑν όχι, θα την ανοίξω μόνο για ανάγνωση.\n\nΑν τρέχει χρονόμετρο σε άλλη εργασία, θα σταματήσει.`,
      ok: '▶ Ναι, ξεκινάω', cancel: 'Όχι, μόνο θα δω'});
    if (go2) {
      await api('timer_start', {task: id}).catch(() => null);
      openTask(id);
      return;
    }
    delete window._cnpTimerAsked_[id];   // αύριο ξαναρωτάμε (localStorage ανά ημέρα)
    t._viewOnly = true;
  } else if (!opts.fresh && !t.done && cnpIsMine(t, me.id) && !d.timerHere && (askedToday || pushView)) {
    t._viewOnly = true;   // απάντησε σήμερα «μόνο θα δω» — ίδιο αποτέλεσμα, χωρίς ερώτηση
  }
  if (t._viewOnly) {
    /* Η διαγραφή δεν χρειάζεται χρονόμετρο: όποιος έχει το δικαίωμα, σβήνει και από εδώ. */
    /* Η αλλαγή έργου είναι ΔΙΟΡΘΩΣΗ αρχειοθέτησης, όχι δουλειά πάνω στην εργασία:
       δεν έχει νόημα να ζητάει χρονόμετρο, όπως και η διαγραφή. */
    /* Αρχειοθέτηση χωρίς χρονόμετρο: αλλαγή έργου, σύνδεση/συγχρονισμός GoodDay (16/10/2026). */
    /* (23/10/2026) Κλειδώνει ΜΟΝΟ η αριστερή στήλη — το ζητούμενο και η συζήτηση, δηλαδή η
       ΔΟΥΛΕΙΑ που μετρά ο χρόνος. Η δεξιά (κατάσταση, προτεραιότητα, μπάλα, ημερομηνίες,
       υποεργασίες, εξαρτήσεις…) είναι ΔΙΑΧΕΙΡΙΣΗ της εργασίας και αλλάζει χωρίς χρονόμετρο. */
    const mainCol = dr.querySelector('.tk-col-main');
    /* (26/11/2026) και οι to-do λίστες (.tk-todo): σχεδιασμός/τσεκάρισμα της εργασίας, όπως οι υποεργασίες δεξιά —
       ήταν κλειδωμένες για όποιον άνοιγε δική του εργασία χωρίς χρονόμετρο («γιατί είναι read-only;»). */
    lockCard('Μόνο προβολή — πάτα «Ξεκίνα τον χρόνο» για να γράψεις στη συζήτηση', '#dViewStart,#gdLinkGo,#gdResyncGo,#gdFilesGo,#gdSubsGo,.tk-todo', mainCol || undefined);
    { const ttl = $('#dTitleEdit', dr); if (ttl) { ttl.hidden = true; } }
    const banner = document.createElement('div');
    banner.className = 'tk-viewonly';
    banner.innerHTML = `${I.eye} <b>Μόνο προβολή</b>
      <span class="mut">για να γράψεις στη συζήτηση χρειάζεται χρόνος · τα στοιχεία δεξιά αλλάζουν ελεύθερα</span>
      <span style="flex:1"></span>
      <button class="btn btn-sm btn-p" id="dViewStart">▶ Ξεκίνα τον χρόνο</button>`;
    /* ΜΕΣΑ στην κύρια στήλη, όχι στο .drawer-b: εκεί το flex το έκανε ΤΡΙΤΗ
       στήλη και έπιανε ολόκληρο πλάτος δίπλα στο περιεχόμενο. Εδώ είναι μια
       λεπτή λωρίδα πάνω από το ζητούμενο. */
    const host = dr.querySelector('.tk-col-main') || dr.querySelector('.drawer-b');
    if (host) { host.prepend(banner); }
    const vs = $('#dViewStart', dr);
    if (vs) { vs.onclick = async () => { await api('timer_start', {task: id}).catch(() => null); openTask(id); }; }
  }

  /* Συνημμένα ενεργειών: ίδιος μηχανισμός αρχείων, δικό τους «καλάθι» (ref_type=check). */
  if ($('#dCheckFiles', dr) && window.cnpAttachments) {
    /* Σε κλειδωμένη εργασία το Ctrl+V δεν πρέπει να ανεβάζει screenshot: το πεδίο
       είναι κρυφό, αλλά ο listener του προχείρου θα δούλευε ακόμη. */
    window.cnpAttachments($('#dCheckFiles', dr), {module: 'task', refType: 'check', refId: id,
      paste: !t.done, canDelete: !t.done,
      onCount: n => attCount($('#dCheckSum', dr), n)});
  }

}
/**
 * Η εκτίμηση γράφεται σε ΩΡΕΣ γιατί έτσι τη σκέφτεται ο τεχνικός («μιάμιση»),
 * αλλά αποθηκεύεται σε λεπτά. Δεχόμαστε και κόμμα και τελεία — ένα πεδίο που
 * απορρίπτει το «1,5» σε ελληνικό πληκτρολόγιο είναι πεδίο που δεν συμπληρώνεται.
 */
function estMins(v) {
  const n = parseFloat(String(v == null ? '' : v).trim().replace(',', '.'));
  return isFinite(n) && n > 0 ? Math.round(n * 60) : 0;
}

/**
 * Το «Συνημμένα» πρέπει να φωνάζει όταν ΕΧΕΙ αρχεία. Κλειστό και γκρίζο, κανείς δεν
 * το ανοίγει — και το συνημμένο μένει αόρατο (το ζήσαμε στο task #120). Με αρχεία:
 * αριθμός σε παρένθεση και χρώμα, ώστε να φαίνεται χωρίς κλικ.
 */
function attCount(sum, n) {
  if (!sum) { return; }
  const b = sum.querySelector('[data-attn]');
  if (b) { b.textContent = n ? ' (' + n + ')' : ''; }
  sum.classList.toggle('has-att', !!n);
}

/** Άμεσο κλείσιμο ΧΩΡΙΣ ερώτηση — το καλούν τα views ΜΕΤΑ από επιτυχή αποθήκευση. */
/* ═══ ΠΟΤΕ ΣΤΑΜΑΤΑΕΙ ΜΟΝΟ ΤΟΥ ΤΟ ΧΡΟΝΟΜΕΤΡΟ ══════════════════════════════════
   ΟΧΙ όταν κλείνει η καρτέλα: ο χειριστής ξεκινά τον χρόνο και φεύγει να
   δουλέψει εκεί που πρέπει — σε server, σε πάνελ πελάτη, σε απομακρυσμένη
   σύνδεση. Κλειστή καρτέλα δεν σημαίνει «σταμάτησε η δουλειά».
   ΟΧΙ από αδράνεια: όσο δουλεύει έξω από την εφαρμογή δεν στέλνει παλμό — θα
   κόβαμε ακριβώς τον χρόνο που όντως δούλεψε.
   ΝΑΙ όταν δηλώσει νέα κατάσταση: αυτό είναι το «τελείωσα εδώ», ακόμη κι αν
   ξέχασε το Stop. Το κάνει ο server· εδώ απλώς το λέμε, με δρόμο επιστροφής. */
/** Ερώτηση (όχι κόψιμο) όταν ένα χρονόμετρο τρέχει πολλές ώρες. */
function timerCheckPop(t) {
  window._cnpTimerPop_ = window._cnpTimerPop_ || {};
  if (window._cnpTimerPop_[t.task]) { return; }
  window._cnpTimerPop_[t.task] = 1;
  const hrs = fmtMin(t.mins);
  let w = $('#chatPops');
  if (!w) { w = document.createElement('div'); w.id = 'chatPops'; document.body.appendChild(w); }
  const el = document.createElement('div');
  el.className = 'chat-pop meet-pop soon';
  el.innerHTML = `<div class="cp-h"><span class="mp-ic">⏱</span><b>Τρέχει ${esc(hrs)}</b>
      <span style="flex:1"></span><button class="cp-x" title="Κλείσιμο">✕</button></div>
    <div class="cp-b"><b class="mp-t">${esc(t.title || 'Εργασία #' + t.task)}</b>
      <div class="mp-meta">ξεκίνησε ${esc(t.sinceTxt)} · ακόμα δουλεύεις πάνω της;</div></div>
    <div class="cp-f">
      <button class="btn btn-sm btn-o" data-tk="go">Ναι, συνεχίζω</button>
      <button class="btn btn-sm btn-p" data-tk="stop">Σταμάτησέ το</button>
      <button class="btn btn-sm btn-o" data-tk="open">Άνοιγμα</button></div>`;
  w.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const kill = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 220); };
  el.querySelector('.cp-x').onclick = kill;
  el.querySelectorAll('[data-tk]').forEach(b => b.onclick = async () => {
    const a = b.dataset.tk;
    if (a === 'stop') {
      const r = await api('timer_stop', {billable: false, note: ''}).catch(() => null);
      if (r) { cnpTimerStoppedToast(t.task, r.mins); }
    } else if (a === 'open') { openTask(t.task); }
    kill();
  });
  chatBeep();
}

function cnpTimerStoppedToast(taskId, mins) {
  if (!mins) { return; }
  toastDo('Ο χρόνος σταμάτησε: ' + fmtMin(mins), [
    {label: '↩ Συνέχισε', on: async () => {
      await api('timer_start', {task: taskId}).catch(() => null);
      toast('Ο χρόνος μετράει ξανά');
    }},
    {label: 'Χρέωσέ το', on: async () => {
      const lg = await api('task&id=' + taskId).catch(() => null);
      const logs = (lg && lg.timelogs) || [];
      const last = logs.length ? logs[logs.length - 1] : null;
      if (!last) { toast('Δεν βρέθηκε η καταχώρηση', true); return; }
      const rr = await api('time_bill', {id: last.id, billable: true}).catch(e => ({err: e.message}));
      toast(rr && rr.err ? rr.err : 'Σημάνθηκε χρεώσιμο', !!(rr && rr.err));
    }},
  ]);
}

function closeDrawer() {
  /* Τέλος της «ήσυχης» εισόδου από ειδοποίηση: ό,τι κρατήθηκε (καλωσόρισμα) έρχεται τώρα. */
  if (window._cnpQuiet && !window._cnpReopen) {
    window._cnpQuiet = false;
    if (window._cnpGreetLater) { const g = window._cnpGreetLater; window._cnpGreetLater = null; setTimeout(() => cnpGreet(g), 400); }
  }
  clearInterval(timerInt);
  /* Ό,τι έμεινε μισογραμμένο στην εργασία κρατιέται πρόχειρο (όχι στο ξανασχεδίασμα της ίδιας). */
  if (!window._cnpReopen) { $$('.drawer.tk-modal').forEach(x => { cnpDraftStore(x); cnpPendForget(x.dataset.task); }); }
  /* Χρόνος σύνταξης νέας εργασίας: κλείνει με την κάρτα — εκτός αν η εργασία είναι
     δική σου (τότε δουλεύεις πάνω της και ο χρόνος συνεχίζει). */
  const su = window._cnpSetup;
  if (su && window._cnpReopen !== su.task) {
    window._cnpSetup = null;
    const asgEl = document.querySelector('.drawer #fAssignee');
    const asg = asgEl ? (+asgEl.value || 0) : 0;
    const meId = S.boot && S.boot.me && S.boot.me.id;
    if (asg !== meId) {
      api('timer_stop', {task: su.task, billable: false, note: 'σύνταξη εργασίας'})
        .then(async r => {
          if (!r || r.skipped) { return; }
          let msg = 'Καταγράφηκαν ' + fmtMin(r.mins) + ' σύνταξης εργασίας';
          /* Δούλευες σε άλλη εργασία πριν ανοίξεις τη νέα: ο χρόνος σου συνεχίζει εκεί. */
          if (su.prev) {
            const rs = await api('timer_start', {task: su.prev}).catch(() => null);
            if (rs) { msg += ' · ο χρόνος σου συνεχίζει στην #' + su.prev; }
          }
          toast(msg);
        })
        .catch(() => {});
    }
  }
  /* Το κλείσιμο ΔΕΝ σταματά χρόνο — ο χειριστής συνεχίζει να δουλεύει αλλού. */
  /* ΟΧΙ `.ovl` σκέτο: αυτό έσβηνε ΚΑΘΕ overlay της σελίδας, και μαζί παράθυρα που δεν
     έχουν καμία σχέση με την κάρτα εργασίας — η γρήγορη απάντηση, η μέρα ενός ανθρώπου,
     οι συντομεύσεις. Όποιο παράθυρο ζει μόνο του σημαδεύεται `ovl-keep`. */
  $$('.ovl:not(.ovl-keep),.drawer').forEach(el => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); });
}

/* ═══ Popups: ΔΕΝ κλείνουν με κλικ έξω — μόνο από ✕/Άκυρο/ESC, και ρωτούν αν
   υπάρχουν μη αποθηκευμένες αλλαγές. Κεντρικό, ισχύει για ΟΛΟ το project. ═══ */

// 1) Σήμανση «βρόμικου» popup σε κάθε πληκτρολόγηση/αλλαγή μέσα του
function _cnpMarkDirty(e) {
  const box = e.target.closest && e.target.closest('.drawer, .pal-box');
  if (box && !box.dataset.cnpClean) {
    box.dataset.dirty = '1'; _cnpPaintSave(box);
    /* ΑΠΟ ΠΟΥ ήρθε η αλλαγή (23/10/2026): ο συνθέτης της συζήτησης και ο χρόνος ΕΠΙΖΟΥΝ
       της ανανέωσης (cnpTaskDraftGrab/Put)· τα πεδία της φόρμας όχι. Μόνο τα δεύτερα
       εμποδίζουν τη ζωντανή ενημέρωση της καρτέλας. */
    if (!e.target.closest('.act-composer:not(.act-editing), #tMins, #tNote')) { box.dataset.formDirty = '1'; }
  }
}
document.addEventListener('input', _cnpMarkDirty, true);
document.addEventListener('change', _cnpMarkDirty, true);

/* Το κουμπί αποθήκευσης δείχνει αν υπάρχει κάτι να αποθηκευτεί. Ένα πάντα-μπλε
   «Αποθήκευση» δεν λέει τίποτα· γκρίζο σημαίνει «δεν άλλαξες κάτι». Δεν το
   κάνουμε disabled — ο χειριστής μπορεί να θέλει να σώσει έτσι κι αλλιώς. */
function _cnpPaintSave(box) {
  const b = _cnpSaveBtn(box);
  if (!b) { return; }
  const dirty = box.dataset.dirty === '1';
  b.classList.toggle('btn-p', dirty);
  b.classList.toggle('btn-o', !dirty);
  b.classList.toggle('is-clean', !dirty);
  b.classList.toggle('has-changes', dirty);
  b.title = dirty ? 'Υπάρχουν αλλαγές που δεν έχουν αποθηκευτεί' : 'Δεν έχεις αλλάξει κάτι ακόμη';
  /* Μια λέξη δίπλα στο κουμπί: το «γκρίζο = τίποτα ν' αποθηκευτεί» δεν το διαβάζει κανείς. */
  let hint = b.parentElement ? b.parentElement.querySelector('.unsaved-hint') : null;
  if (dirty && !hint && b.parentElement) { hint = document.createElement('span'); hint.className = 'unsaved-hint'; hint.textContent = '● μη αποθηκευμένες αλλαγές'; b.after(hint); }
  if (!dirty && hint) { hint.remove(); }
}
/** Σημάδεψε χειροκίνητα (για κουμπιά/chips που δεν είναι input). */
function markDirty(el) {
  const box = (el || document.querySelector('.drawer.show, .pal-box'));
  const b2 = box && box.closest ? box.closest('.drawer, .pal-box') : box;
  if (b2) { b2.dataset.dirty = '1'; _cnpPaintSave(b2); }
}
window.CNP_markDirty = markDirty;

/** Το κουμπί αποθήκευσης ενός popup (για την επιλογή «Αποθήκευση» στην ερώτηση). */
function _cnpSaveBtn(box) {
  /* Η αναζήτηση με το ΚΕΙΜΕΝΟ είναι για τα popup. Στην καρτέλα εργασίας δεν
     υπάρχει πια κουμπί αποθήκευσης (τα πεδία σώζονται μόνα τους) και το
     «Καταχώρηση» του χρόνου ΔΕΝ είναι αυτό — θα πατιόταν κατά λάθος. */
  if (!box.querySelector('[data-save]') && box.classList && box.classList.contains('drawer')) { return null; }
  return box.querySelector('[data-save]')
    || Array.prototype.find.call(box.querySelectorAll('.btn-p, button.btn'),
      b => /αποθήκευ|δημιουργ|καταχώρ|save/i.test(b.textContent || '')) || null;
}

/**
 * Κλείσιμο popup με έλεγχο αλλαγών.
 * @param {Element} box  το .drawer ή .pal-box (αν λείπει → το ανοιχτό)
 * @returns {Promise<boolean>} true αν έκλεισε
 */
async function cnpAskClose(box) {
  box = box || document.querySelector('.drawer.show, .drawer') || document.querySelector('.pal-box');
  /* Η καρτέλα εργασίας σώζεται μόνη της· έχει δικό της έλεγχο (και για το Esc). */
  if (box && box._askClose) { return box._askClose(); }
  const isDrawer = box && box.classList.contains('drawer');
  const kill = () => {
    if (isDrawer || !box) { closeDrawer(); return; }
    const ovl = box.closest('.ovl') || box;
    ovl.classList.remove('show');
    setTimeout(() => ovl.remove(), 200);
  };
  if (!box || box.dataset.dirty !== '1') { kill(); return true; }
  const saveBtn = _cnpSaveBtn(box);
  const r = await cnpDialog({
    title: I.alert + ' Μη αποθηκευμένες αλλαγές',
    body: 'Έκανες αλλαγές που δεν έχουν αποθηκευτεί.' + (saveBtn ? ' Πάτα «Αποθήκευση» για να κρατηθούν (πεδία, ζητούμενο, κείμενο ενέργειας) — ή «Απόρριψη» για να χαθούν.' : ''),
    ok: saveBtn ? 'Αποθήκευση' : 'Κλείσιμο χωρίς αποθήκευση',
    cancel: 'Συνέχεια επεξεργασίας',
    third: saveBtn ? 'Απόρριψη αλλαγών' : null,
    safeFocus: !saveBtn,          // όταν το κύριο κουμπί ΠΕΤΑΕΙ τις αλλαγές, το Enter δεν το πατά
  });
  if (r === false || r === null) { return false; }          // Άκυρο → μένει ανοιχτό
  if (r === 'third' || !saveBtn) { kill(); return true; }   // Απόρριψη
  box.dataset.dirty = '';                                    // Αποθήκευση → το view κλείνει μόνο του
  saveBtn.click();
  return true;
}
window.cnpAskClose = cnpAskClose;

// 2) Κάθε popup παίρνει αυτόματα ✕ (αν δεν έχει) — και κανένα δεν κλείνει με κλικ έξω
new MutationObserver(ms => {
  ms.forEach(m => m.addedNodes.forEach(node => {
    if (node.nodeType !== 1) { return; }
    const ovl = node.classList && node.classList.contains('ovl') ? node : null;
    if (!ovl) { return; }
    ovl.addEventListener('click', ev => { if (ev.target === ovl) { ev.stopPropagation(); } }, true);
    const box = ovl.querySelector('.pal-box');
    /* ΑΝ ΕΧΕΙ ΗΔΗ ✕, ΜΗΝ ΒΑΛΕΙΣ ΔΕΥΤΕΡΟ. Ο έλεγχος κοίταζε μόνο `.pal-x` και
       `.drawer-x`, οπότε τα popup που φτιάχνουν το δικό τους μέσα στην κεφαλίδα
       (`.qr-x`: καρτέλα κλήσης, γρήγορο ticket, γρήγορο αίτημα) έπαιρναν ΔΕΥΤΕΡΟ
       ✕ από πάνω τους — δύο Χ, το ένα πάνω στο άλλο. */
    if (!box || box.querySelector('.pal-x, .drawer-x, .qr-x, [data-close]')) { return; }
    /* Ερώτηση χωρίς έξοδο διαφυγής: ΚΑΝΕΝΑ ✕. Ο χειριστής πρέπει να διαλέξει. */
    if (box.dataset.noclose === '1') { return; }
    const x = document.createElement('button');
    x.className = 'pal-x'; x.type = 'button'; x.title = 'Κλείσιμο'; x.innerHTML = '✕';
    /* Σε διάλογο ερώτησης, το ✕ σημαίνει «Άκυρο» — αλλιώς το popup έφευγε χωρίς
       να απαντήσει ποτέ η υπόσχεση και ο κώδικας πίσω του δεν εκτελούνταν. */
    const noBtn = box.querySelector('#cnpDlgNo');
    x.onclick = () => (noBtn ? noBtn.click() : cnpAskClose(box));
    box.style.position = box.style.position || 'relative';
    box.prepend(x);
  }));
}).observe(document.body, {childList: true});

// 3) ESC → ελεγχόμενο κλείσιμο του πιο πρόσφατου popup
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') { return; }
  /* Ανοιχτό πτυσσόμενο πάνω από την καρτέλα (λίστα με αναζήτηση, ημερολόγιο, προβολή
     αρχείου, @αναφορές, αναζήτηση υποεργασίας): το Esc κλείνει ΕΚΕΙΝΟ, όχι την καρτέλα. */
  if (document.querySelector('.cb-pan, .cnp-dpop, .fv-ovl, .ment-box, .sub-link-res:not([hidden])')) { return; }
  const boxes = document.querySelectorAll('.pal-box, .drawer');
  if (!boxes.length) { return; }
  const top = boxes[boxes.length - 1];
  if (top.dataset && top.dataset.noclose === '1') { e.stopPropagation(); return; }
  if (top.closest('.ovl') && top.querySelector('#cnpDlgOk')) { return; }   // τα ίδια τα dialogs
  /* (05/11/2026) ΤΟ ESC ΑΚΥΡΩΝΕΙ Ο,ΤΙ ΕΠΕΞΕΡΓΑΖΕΣΑΙ, ΟΧΙ ΤΗΝ ΚΑΡΤΕΛΑ: τίτλος ή διόρθωση ενέργειας.
     Πριν έκλεινε η καρτέλα — ο τίτλος σωζόταν (blur) και η διόρθωση χανόταν. */
  if (top._titleCancel) { e.stopPropagation(); top._titleCancel(); return; }
  { const ae = document.activeElement;
    const ed = (ae && ae.closest && top.contains(ae) && ae.closest('.act-editing')) || top.querySelector('.act-editing');
    const no = ed && ed.querySelector('[data-eno]');
    if (no) { e.stopPropagation(); no.click(); return; } }
  e.stopPropagation();
  cnpAskClose(top);
}, true);

/* ═════════ Η ΜΕΡΑ ΜΟΥ ═════════ */
/* ═══ ΤΟ ΚΑΛΩΣΟΡΙΣΜΑ ΤΟΥ ΠΡΩΙΝΟΥ ═══
   Μία φορά την ημέρα, στην πρώτη εμφάνιση του πρωινού. Δεν είναι ειδοποίηση και
   δεν πάει πουθενά αλλού: το βλέπει μόνο ο ίδιος. Τρία πράγματα μαζί — καλημέρα,
   μια ευχή, και πού βρίσκεται σε σχέση με το ωράριό του. Η καθυστέρηση λέγεται
   ως γεγονός, όχι ως παρατήρηση: πληροφορία για τον ίδιο, όχι καταγγελία. */
function cnpGreet(g) {
  if (!g || !g.hi) { return; }
  if (window._cnpQuiet) { window._cnpGreetLater = g; return; }   // ήρθες από ειδοποίηση: μετά την εργασία
  if (document.querySelector('.gr-ovl')) { return; }   // ποτέ δύο μαζί
  /* ΔΕΥΤΕΡΗ ΑΣΦΑΛΕΙΑ, ΣΤΟΝ BROWSER. Ο server κρατά ήδη «δόθηκε σήμερα», αλλά αν
     για οποιονδήποτε λόγο ξαναφτάσει (δύο καρτέλες, επαναφορά σημαδιού, δοκιμή),
     δεν θα ξαναπεταχτεί στον ίδιο άνθρωπο την ίδια μέρα. Ένα καλωσόρισμα που
     εμφανίζεται δεύτερη φορά παύει να είναι καλωσόρισμα. */
  const day = new Date().toISOString().slice(0, 10) + '|' + (g.kind || '');
  try {
    if (localStorage.cnpGreetSeen === day) { return; }
    localStorage.cnpGreetSeen = day;
  } catch (e) { /* ιδιωτική περιήγηση: ο server αρκεί */ }
  const tone = {early: 'ok', ontime: 'ok', late: 'warn', plain: 'ok'}[g.kind] || 'ok';
  const ico = {early: '🌅', ontime: '☕', late: '⏰', plain: '🌞'}[g.kind] || '🌞';
  const ovl = document.createElement('div');
  ovl.className = 'ovl show gr-ovl';
  ovl.innerHTML = `<div class="gr-box gr-${tone}" role="dialog" aria-label="Καλημέρα">
    <div class="gr-ico">${ico}</div>
    <b class="gr-hi">${esc(g.hi)}</b>
    ${g.line ? `<div class="gr-line">${esc(g.line)}</div>` : ''}
    ${/* ΠΡΩΤΑ Η ΕΙΚΟΝΑ ΤΗΣ ΗΜΕΡΑΣ, ΜΕΤΑ Η ΕΥΧΗ. Μια ευχή χωρίς εικόνα είναι
         ευγένεια· με την εικόνα γίνεται προετοιμασία — ξέρεις τι σε περιμένει
         πριν πατήσεις «Ξεκινάμε». */''}
    ${(g.sum || []).length ? `<ul class="gr-sum">${g.sum.map(x =>
      `<li><span class="gr-sic">${esc(x.ic || '')}</span>${esc(x.txt || '')}</li>`).join('')}</ul>` : ''}
    <div class="gr-wish">${esc(g.wish || '')}</div>
    <button class="btn btn-p gr-go" id="grGo">Ξεκινάμε</button>
  </div>`;
  document.body.appendChild(ovl);
  const close = () => { ovl.classList.remove('show'); setTimeout(() => ovl.remove(), 180); };
  $('#grGo', ovl).onclick = close;
  ovl.onclick = e => { if (e.target === ovl) { close(); } };
  document.addEventListener('keydown', function k(e) {
    if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); }
  });
  setTimeout(() => { const b = $('#grGo', ovl); if (b) { b.focus(); } }, 60);
}

async function vMyDay() {
  /* ═══════════ «Η μέρα μου» v2 (18/9/2026) ═══════════
     Μία ματιά = μία απάντηση: «τι κάνω τώρα;». Δομή κατά τις καλές πρακτικές των
     Today-οθονών (Todoist/Things/Sunsama/Linear):
       1. Τώρα         — τι τρέχει (χρονόμετρο), η επόμενη σύσκεψη, πρόοδος ημέρας
       2. Θέλουν εσένα — ό,τι ΠΕΡΙΜΕΝΕΙ απάντηση/ενέργεια, ταξινομημένο κατά σοβαρότητα,
                         ένα κουμπί ανά γραμμή (όχι λίστες ανά πηγή)
       3. Το πρόγραμμα — συσκέψεις με ώρα + εργασίες σήμερα + follow-ups + σημειώσεις, με ▶/✔
       4. Ουρά tickets — η σειρά της ημέρας (πτυσσόμενη)
       Δεξιά: αριθμοί, καθοδήγηση, προθεσμίες 7 ημερών, «περιμένω άλλους», «η ομάδα μου» (πτυσσόμενα).
     Κανόνας: ό,τι είναι ΓΙΑ ΑΛΛΟΥΣ (ομάδα, περιμένω) ποτέ πάνω από ό,τι είναι για μένα. */
  const _h = new Date().getHours();
  const [_g, _e] = _h < 5 ? ['Καληνύχτα', '🌙'] : _h < 12 ? ['Καλημέρα', '☀️'] : _h < 18 ? ['Καλησπέρα', '🌤️'] : _h < 22 ? ['Καλησπέρα', '🌆'] : ['Καληνύχτα', '🌙'];
  const me = S.boot.me;
  setTop('Η μέρα μου', _g + ', ' + me.name.split(' ')[0] + ' ' + _e);
  const c = $('#content');
  cnpSkel(c, '<div class="myd-wrap"><div class="skel" style="height:96px;margin-bottom:14px"></div><div class="myd-cols"><div><div class="skel" style="height:220px"></div></div><div><div class="skel" style="height:220px"></div></div></div></div>');
  const stale = cnpNavGuard();
  const [d, mt, ovr] = await Promise.all([
    api('myday'),
    api('my_todos').catch(() => ({todos: []})),
    api('overruns').catch(() => ({items: []})),
  ]);
  if (stale()) { return; }   // έφυγες: όχι στήσιμο πλήκτρων/χρονομέτρων για οθόνη που δεν φαίνεται
  const todos = mt.todos || [], overruns = ovr.items || [], pend = d.pending || {help: [], meetings: [], mine: []};
  const st = d.stats || {}, TODAY = today(), fin = doneStatus();
  const dayName = new Date().toLocaleDateString('el-GR', {weekday: 'long', day: 'numeric', month: 'long'});
  const hm = s => (s || '').slice(11, 16);
  const colL = {bad: 'var(--bad)', warn: 'var(--warn)', tip: 'var(--brand)', ok: 'var(--ok)', info: 'var(--info)'};
  const open = k => { try { return localStorage.getItem('cnpMd:' + k); } catch (e) { return null; } };
  const setOpen = (k, v) => { try { localStorage.setItem('cnpMd:' + k, v ? '1' : '0'); } catch (e) {} };

  /* ── 2. Θέλουν εσένα: μία λίστα από όλες τις πηγές, με βαθμό σοβαρότητας ── */
  const att = [];
  const seenTask = new Set();
  const hkLbl = {voice: ['🔊', 'σε καλεί στη φωνή'], checkin: ['❓', 'ρωτά τι γίνεται'], offer: ['📄', 'ζητά προσφορά'],
    mention: ['💬', 'σε ρωτά — περιμένει απάντηση'], help: ['🆘', 'χρειάζεται βοήθεια']};
  (pend.help || []).forEach(h => {
    const k = hkLbl[h.kind] || hkLbl.help;
    att.push({sev: h.kind === 'help' || h.kind === 'voice' ? 1 : 3, lvl: h.kind === 'help' ? 'bad' : 'warn', ic: k[0], why: k[1],
      title: h.from, sub: (h.message || '').slice(0, 110) + (h.taskTitle ? ' · ' + h.taskTitle : ''), when: h.at,
      act: 'Άνοιξε', on: () => openRequestQuick(h.id, cnpReRender), info: h.taskId || 0,
      done: h.kind !== 'checkin' ? async () => { await api('help_done', {id: h.id}).catch(() => {}); } : null});
    if (h.taskId) { seenTask.add(h.taskId); }
  });
  /* 🔁 Ομαδική επαναλαμβανόμενη που δεν ανέλαβε κανείς: ο πρώτος που πατά την παίρνει. */
  (d.claimable || []).forEach(x => {
    att.push({sev: 2, lvl: 'warn', ic: '🔁', why: 'ποιος την αναλαμβάνει;', title: x.title,
      sub: (x.at ? 'σήμερα ' + x.at + ' · ' : 'σήμερα · ') + 'ανοιχτή για ' + x.n + ' άτομα',
      act: '✋ Την αναλαμβάνω', on: async () => {
        const r = await api('rec_claim', {task: x.id}).catch(e => ({err: (e && e.message) || 'Δεν έγινε'}));
        if (r && r.err) { toast(r.err, true); cnpReRender(); return; }
        toast('Την ανέλαβες'); openTask(x.id);
      }, task: x.id});
    seenTask.add(x.id);
  });
  (pend.meetings || []).forEach(m => {
    att.push({sev: 3, lvl: 'info', ic: '📅', why: 'πρόσκληση', title: m.title, sub: (m.whenTxt || '') + (m.by ? ' · από ' + m.by : ''),
      act: '✔ Θα είμαι', on: async () => { await api('event_rsvp', {id: m.id, status: 'accepted'}).catch(() => {}); toast('✔ Δήλωσες συμμετοχή'); cnpReRender(); },
      alt: '✖', altT: 'Δεν μπορώ', altOn: async () => { await api('event_rsvp', {id: m.id, status: 'declined'}).catch(() => {}); cnpReRender(); }});
  });
  (d.tickets || []).forEach(tk => {
    if (tk.waitOn !== 'us') { return; }
    if (tk.over) { att.push({sev: 0, lvl: 'bad', ic: I.ticket, why: 'SLA πέρασε', title: '#' + tk.tid + ' ' + tk.title, sub: tk.status + (tk.waitDays ? ' · περιμένει ' + tk.waitDays + ' ημ.' : ''), act: 'Απάντησε', on: () => openTicketQuick(tk.id, cnpReRender)}); }
    else if (tk.slaDue && (new Date(tk.slaDue.replace(' ', 'T')) - Date.now()) < 24 * 3600e3) { att.push({sev: 2, lvl: 'warn', ic: I.ticket, why: 'SLA ' + tShort(tk.slaDue), title: '#' + tk.tid + ' ' + tk.title, sub: tk.status, act: 'Απάντησε', on: () => openTicketQuick(tk.id, cnpReRender)}); }
    else if (tk.waitDays >= 2) { att.push({sev: 5, lvl: 'tip', ic: I.ticket, why: 'περιμένει ' + tk.waitDays + ' ημ.', title: '#' + tk.tid + ' ' + tk.title, sub: tk.status, act: 'Απάντησε', on: () => openTicketQuick(tk.id, cnpReRender)}); }
  });
  /* «Θέλουν εσένα» = ό,τι αφορά ΕΜΕΝΑ. Ο server σημαδεύει κάθε προθεσμία με `mine`· χωρίς αυτό
     ο Full έβλεπε εδώ κάθε εκπρόθεσμο έργο/προσφορά της εταιρείας και η λίστα έχανε την αξία της
     (22/9/2026). Ό,τι δεν είναι δικό μου μένει στις «Προθεσμίες μπροστά» δεξιά. */
  (d.deadlines || []).filter(x => x.mine !== false).forEach(x => {
    if (x.kind === 'task' && x.days !== null && x.days < 0 && !seenTask.has(x.id)) {
      seenTask.add(x.id);
      att.push({sev: 2, lvl: 'bad', ic: I.checkSquare, why: 'εκπρόθεσμη ' + Math.abs(x.days) + ' ημ.', title: x.title, sub: x.sub, act: 'Άνοιξε', on: () => openTask(x.id), task: x.id});
    } else if (x.kind === 'offer' && x.days !== null && x.days <= 0) {
      att.push({sev: 4, lvl: 'warn', ic: I.doc, why: x.days < 0 ? 'follow-up άργησε' : 'follow-up σήμερα', title: x.title, sub: x.sub, act: 'Άνοιξε', on: () => go('offers')});
    } else if (x.kind === 'project' && x.days !== null && x.days < 0) {
      att.push({sev: 4, lvl: 'warn', ic: I.folder, why: 'έργο εκπρόθεσμο ' + Math.abs(x.days) + ' ημ.', title: x.title, sub: x.sub, act: 'Board', on: () => go('board', x.id)});
    }
  });
  (d.plan || []).forEach(t => {
    if (t.sched && t.sched < TODAY && !seenTask.has(t.id)) {
      seenTask.add(t.id);
      att.push({sev: 4, lvl: 'warn', ic: I.checkSquare, why: 'προγραμματισμένη από ' + dShort(t.sched), title: t.title, sub: t.pname, act: 'Άνοιξε', on: () => openTask(t.id), task: t.id});
    }
  });
  /* (08/12/2026) Lead που μου ανέθεσε άλλος και δεν έχει ακόμη επόμενη ενέργεια: μένει εδώ μέχρι
     να του βάλω follow-up (τότε περνά στο «Follow-ups πωλήσεων» του προγράμματος). */
  (d.custFollow || []).forEach(x => att.push(x.k === 'comm'
    ? {sev: x.days > 0 ? 2 : 3, lvl: x.days > 0 ? 'bad' : 'warn', ic: I.phone,
      why: x.days > 0 ? 'follow-up πελάτη εκπρόθεσμο ' + x.days + ' ημ.' : 'follow-up πελάτη σήμερα',
      title: x.who, sub: x.what, act: 'Άνοιξε', on: () => go('comms', x.id)}
    : {sev: 4, lvl: 'warn', ic: I.doc, why: 'προσφορά χωρίς απάντηση', title: x.who,
      sub: x.what + ' — ρώτα τον πελάτη ή όρισε follow-up', act: 'Άνοιξε', on: () => go('offers', x.id)}));
  (d.newOffers || []).forEach(x => att.push({sev: 3, lvl: 'warn', ic: I.doc, why: 'νέα προσφορά σε σένα', title: x.title,
    sub: [x.client, x.by ? 'από ' + x.by : '', x.at ? dShort(String(x.at).slice(0, 10)) : ''].filter(Boolean).join(' · '),
    act: 'Άνοιξε', on: () => go('offers', x.id)}));
  (d.crmTasks || []).forEach(x => {
    const od = !!x.due && x.due < today(), td = x.due === today();
    att.push({sev: od ? 2 : 3, lvl: od ? 'bad' : 'warn', ic: I.target || I.funnel,
      why: od ? 'εργασία CRM εκπρόθεσμη' : (td ? 'εργασία CRM σήμερα' : 'εργασία CRM σε σένα'), title: x.title,
      sub: [x.leadName, x.by ? 'από ' + x.by : '', x.due ? 'έως ' + dShort(x.due) : ''].filter(Boolean).join(' · '),
      act: 'Άνοιξε', on: async () => { const dd = await api('crm').catch(() => null); if (dd) { openLead((dd.leads || []).find(l => l.id === x.lead) || null, dd); } }});
  });
  (d.newLeads || []).forEach(x => att.push({sev: 3, lvl: 'warn', ic: I.target || I.funnel, why: 'νέο lead σε σένα',
    title: x.who || 'Lead #' + x.lead, sub: (x.by ? 'από ' + x.by : '') + (x.at ? ' · ' + dShort(String(x.at).slice(0, 10)) : '') + (x.phone ? ' · ' + x.phone : ''),
    act: 'Άνοιξε', on: async () => { const dd = await api('crm').catch(() => null); if (dd) { openLead((dd.leads || []).find(l => l.id === x.lead) || null, dd); } }}));
  todos.filter(t => t.overdue).forEach(t => att.push({sev: 6, lvl: 'tip', ic: I.bell, why: 'υπενθύμιση', title: t.text, sub: t.pname, act: '✓', on: async () => { await api('todo_toggle', {id: t.id}); cnpReRender(); }}));
  att.sort((a, b) => a.sev - b.sev);

  /* ── 3. Το πρόγραμμα σήμερα ── */
  const evs = (d.events || []).slice().sort((a, b) => (a.allDay ? 0 : 1) - (b.allDay ? 0 : 1) || a.start.localeCompare(b.start));
  const nextEv = evs.find(e => !e.over && !e.now && !e.allDay);
  const nowEv = evs.find(e => e.now && !e.allDay);
  const planTasks = [];
  const pushT = (t, tag) => { if (!planTasks.some(x => x.id === t.id) && !seenTask.has(t.id)) { planTasks.push(Object.assign({tag}, t)); } };
  (d.plan || []).forEach(t => pushT(t, t.sched === TODAY ? 'σήμερα' : ''));
  (d.balls || []).forEach(t => pushT(t, 'μπάλα'));
  (d.deadlines || []).filter(x => x.kind === 'task' && x.days === 0).forEach(x => { if (!planTasks.some(t => t.id === x.id) && !seenTask.has(x.id)) { planTasks.push({id: x.id, title: x.title, pname: x.sub, pcolor: '#8595ac', prio: 0, tag: 'λήγει σήμερα', due: TODAY}); } });
  planTasks.sort((a, b) => (b.prio || 0) - (a.prio || 0) || ((a.due || '9') < (b.due || '9') ? -1 : 1));
  /* Ό,τι τρέχει τώρα ανήκει στο σημερινό πρόγραμμα, ακόμη κι αν δεν είχε ημερομηνία. */
  if (d.timer && !planTasks.some(t => t.id === d.timer.task)) { planTasks.unshift({id: d.timer.task, title: d.timer.title, pname: '', pcolor: '#16a26a', prio: 0, tag: ''}); }
  else if (d.timer) { const i = planTasks.findIndex(t => t.id === d.timer.task); if (i > 0) { planTasks.unshift(planTasks.splice(i, 1)[0]); } }
  const timer = d.timer;
  const planN = evs.length + planTasks.length + (d.follows || []).length;
  const doneN = d.doneToday || 0;
  const ring = (n, tot) => { const p = tot ? Math.min(100, Math.round(n / tot * 100)) : 0; return `<div class="myd-ring" style="--p:${p}"><b>${n}</b><small>/${tot}</small></div>`; };

  /* ── γραμμές ── */
  /* Το κλειδί ΔΕΝ είναι η θέση: μετά από κάθε ενέργεια η λίστα ξαναχτίζεται και το «a0»
     θα σήμαινε άλλο πράγμα — το «Επόμενο» θα ξαναπρότεινε ό,τι μόλις πέρασες. */
  const attKey = a => (a.task ? 't' + a.task : 'w' + String(a.title || '').slice(0, 40));
  /* (16/10/2026) Κάθε εργασία στη λίστα δείχνει κατάσταση · προθεσμία · ποιος την έβαλε (επιβλέπων). */
  const TI = d.taskInfo || {};
  const attMeta = a => {
    const ti = TI[a.task || a.info];
    if (!ti) { return ''; }
    const late = ti.due && ti.due < TODAY;
    return `<span class="myd-meta">${ti.status ? stPill(ti.status) : ''}
      <span class="myd-mi${late ? ' late' : ''}" title="Προθεσμία">📅 ${ti.due ? esc(dFull(ti.due)) : '<span class="mut">χωρίς προθεσμία</span>'}</span>
      ${ti.by ? `<span class="myd-mi" title="Εισαγωγή / επιβλέπων">👤 ${esc(adminName(ti.by))}</span>` : ''}</span>`;
  };
  const attRow = (a, i) => `<div class="myd-row att ${a.lvl}" data-atti="${i}" data-attk="${esc(attKey(a))}">
    <span class="myd-ic" style="color:${colL[a.lvl]}">${a.ic}</span>
    <span class="myd-why" style="color:${colL[a.lvl]};background:${colL[a.lvl]}18">${esc(a.why)}</span>
    <span class="myd-t"><b>${esc(a.title)}</b>${a.sub ? `<span class="mut"> · ${esc(a.sub)}</span>` : ''}${attMeta(a)}</span>
    <span class="myd-a">${a.done ? `<button class="btn btn-sm btn-o" data-attdone="${i}" title="Τακτοποιήθηκε — φεύγει από εδώ">✓</button>` : ''}
      ${a.alt ? `<button class="btn btn-sm btn-o" data-attalt="${i}" title="${esc(a.altT || '')}">${a.alt}</button>` : ''}
      <button class="btn btn-sm ${i === 0 ? 'btn-p' : 'btn-o'}" data-attgo="${i}">${esc(a.act)}</button></span></div>`;
  /* 🎥 Σύνδεσμος συμμετοχής (16/10/2026): ενεργός 5΄ πριν την έναρξη και όσο κρατά — ο server
     λέει πότε (joinOpen/joinFrom). Πριν από αυτό φαίνεται «από ΩΩ:ΛΛ», ώστε να ξέρεις ότι υπάρχει. */
  const joinA = (e, cls, label) => `<a class="btn btn-sm ${cls}" href="${esc(e.join)}"${/^https?:/i.test(e.join) ? ' target="_blank" rel="noopener"' : ''}
      onclick="event.stopPropagation()" style="flex:none" title="${esc(e.join)}">${label}</a>`;
  const joinBtn = e => !e.join ? ''
    : e.joinOpen ? joinA(e, 'btn-p', /^tel:/.test(e.join) ? '📞 Κάλεσε' : '🎥 Μπες')
    : (!e.over && e.joinFrom > nowStamp()) ? `<span class="pill pill-mut" style="flex:none" title="Ο σύνδεσμος ανοίγει 5΄ πριν την έναρξη">🎥 από ${hm(e.joinFrom)}</span>` : '';
  const evRow = e => `<div class="myd-row ev${e.over ? ' past' : ''}${e.now ? ' now' : ''}" data-cal="${e.id}">
    <span class="myd-time">${e.allDay ? 'όλη μέρα' : hm(e.start) + '–' + hm(e.end)}</span>
    <span class="myd-t"><b>${esc(e.title)}</b><span class="mut"> · ${e.left ? 'βγήκες ' + hm(e.leftAt) + ' · ' : ''}${e.kind === 'appointment' ? 'ραντεβού' : e.kind === 'meeting' ? 'σύσκεψη' : esc(e.kind)}${e.clientName ? ' · ' + esc(e.clientName) : ''}${e.location && !/^https?:/i.test(e.location) ? ' · ' + esc(e.location) : ''}${e.mode ? ' · ' + esc(e.mode) : ''}</span></span>
    ${joinBtn(e)}
    ${/* «ΒΓΗΚΑ» ΟΣΟ ΤΡΕΧΕΙ, ΟΧΙ ΜΟΝΟ ΣΤΗΝ ΥΠΕΡΒΑΣΗ. Η σύσκεψη μπορεί να συνεχίζεται
         για τους υπόλοιπους κι εσύ να έχεις φύγει· μέχρι τώρα έπρεπε να περιμένεις
         να ξεπεράσει την ώρα της για να το δηλώσεις. Η απάντηση είναι ατομική:
         φεύγει από ΤΟ ΔΙΚΟ σου πρόγραμμα, ελευθερώνεται η κατάστασή σου και
         ξανανοίγει το τηλέφωνό σου — οι άλλοι συνεχίζουν. */''}
    ${e.now && e.kind !== 'leave' ? `<button class="btn btn-sm btn-o" data-evleft="${e.id}" style="flex:none"
      title="Βγήκα — φεύγει από το πρόγραμμά μου και ελευθερώνεται η κατάστασή μου· οι υπόλοιποι συνεχίζουν">Βγήκα</button>` : ''}
    ${e.now ? '<span class="pill pill-ok" style="flex:none">τώρα</span>' : e.rsvp === 'accepted' ? '<span class="pill pill-mut" style="flex:none" title="Δήλωσες συμμετοχή">✔</span>' : e.rsvp === '' && !e.over ? '<span class="pill pill-warn" style="flex:none" title="Δεν απάντησες στην πρόσκληση">αναπάντητη</span>' : ''}</div>`;
  const prioDot = p => cnpPrioColor(p);
  /* Η ένδειξη «⚡ μπάλα» ξεχωρίζει μόνο όταν ΔΕΝ την έχουν όλες — αλλιώς είναι επανάληψη σε κάθε γραμμή. */
  const ballAll = planTasks.length > 1 && planTasks.every(t => t.ball === me.id);
  const taskRow = t => { const here = timer && timer.task === t.id; return `<div class="myd-row task${here ? ' live' : ''}" data-mdtask="${t.id}">
    <button class="myd-play${here ? ' on' : ''}" data-mdplay="${t.id}" title="${here ? 'Τρέχει ο χρόνος εδώ — πάτα για στοπ' : 'Ξεκίνα τον χρόνο σε αυτή'}">${here ? I.stop : I.play}</button>
    <span class="myd-t"><b>${esc(t.title)}</b><span class="mut"> · <span class="dot" style="background:${t.pcolor || '#8595ac'};width:7px;height:7px;display:inline-block;border-radius:50%"></span> ${esc(t.pname || 'Χωρίς έργο')}${t.est ? ' · ⏱ ' + fmtMin(t.est) : ''}</span></span>
    ${t.prio > 0 ? `<span class="dot" style="background:${prioDot(t.prio)};flex:none" title="Προτεραιότητα: ${cnpPrioName(t.prio)}"></span>` : ''}
    ${/* Η ΚΑΤΑΣΤΑΣΗ ΦΑΙΝΕΤΑΙ ΚΑΙ ΕΔΩ. Το πρόγραμμα της ημέρας έδειχνε τι θα κάνεις,
         όχι σε τι σημείο είναι: «Backlog» και «Έλεγχος» έμοιαζαν ίδια γραμμή, ενώ
         η μία θέλει ξεκίνημα και η άλλη μια ματιά. Ίδιο χρώμα και ίδιο όνομα με
         κάθε άλλη οθόνη — stPill, μία πηγή. */''}
    <span class="myd-st">${stPick(t)}</span><span class="myd-stD">${stDot(t.status)}</span>
    ${t.ball === me.id && !ballAll ? '<span class="pill pill-info" style="flex:none">⚡ μπάλα</span>' : ''}
    ${t.tag && t.tag !== 'μπάλα' && t.tag !== 'σήμερα' ? `<span class="pill pill-warn" style="flex:none">${esc(t.tag)}</span>` : ''}
    ${fin ? `<button class="btn btn-sm btn-o myd-done" data-mddone="${t.id}" title="Ολοκλήρωση">✔</button>` : ''}</div>`; };
  const folRow = f => `<div class="myd-row fol" data-lead="${f.lead}">
    <span class="myd-ic" style="color:var(--ok)">${I.phone}</span>
    <span class="myd-t"><b>${esc(f.who)}</b>${f.note ? `<span class="mut"> · ${esc(f.note)}</span>` : ''}</span>
    ${f.phone ? `<a class="pill pill-mut" href="tel:${esc(f.phone)}" onclick="event.stopPropagation()" style="flex:none">${esc(f.phone)}</a>` : ''}</div>`;
  const todoRow = t => `<label class="myd-row todo"><input type="checkbox" data-mdtog="${t.id}">
    <span class="myd-t">${esc(t.text)}<span class="mut"> · ${esc(t.pname)}</span></span>
    ${t.remind ? `<span class="pill ${t.overdue ? 'pill-bad' : 'pill-mut'}" style="flex:none">${I.clock} ${tShort(t.remind)}</span>` : ''}</label>`;
  const sec = (key, title, hint, count, body, opts) => { opts = opts || {};
    const st0 = open(key), isOpen = st0 === null ? !opts.collapsed : st0 === '1';
    return `<div class="card myd-sec ${opts.cls || ''}${isOpen ? '' : ' closed'}" data-sec="${key}">
      <div class="card-h myd-h" data-sect="${key}"><span class="myd-h-ic">${opts.ic || ''}</span>${title}
        ${hint ? `<span class="mut myd-hint">— ${hint}</span>` : ''}
        ${count !== null && count !== undefined ? `<span class="kb-n">${count}</span>` : ''}
        ${opts.link ? `<a class="myd-link" data-go="${opts.link[0]}">${opts.link[1]}</a>` : ''}
        <span class="myd-chev">${I.chev}</span></div>
      <div class="myd-b">${body}</div></div>`; };

  /* ── 1. Τώρα ── */
  const elapsed = since => { const s = Math.max(0, Math.floor((Date.now() - new Date(since.replace(' ', 'T')).getTime()) / 1000)); return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`; };
  const minsTo = e => Math.round((new Date(e.start.replace(' ', 'T')) - Date.now()) / 60000);
  /* «Σε σύσκεψη» — η σύσκεψη που τρέχει ή ξεκινά σε ≤5΄, με τον σύνδεσμο ΕΔΩ, όχι στο email. */
  const meetNow = evs.filter(e => e.joinOpen && e.join);
  const meetBar = meetNow.length ? `<div class="myd-meet">${meetNow.map(e => {
      const m = minsTo(e);
      return `<div class="myd-meet-r"><span class="myd-meet-k">🎥 ${e.now ? 'Σε σύσκεψη' : (m <= 0 ? 'Ξεκινά τώρα' : 'Ξεκινά σε ' + m + '΄')}</span>
        <b class="myd-meet-t" data-cal="${e.id}">${esc(e.title)}</b><span class="mut">${hm(e.start)}–${hm(e.end)}${e.people ? ' · ' + e.people + ' άτομα' : ''}</span>
        ${joinA(e, 'btn-p', /^tel:/.test(e.join) ? '📞 Κάλεσε τώρα' : (e.isMeet ? '🎥 Μπες στη σύσκεψη' : '🎥 Άνοιξε τον σύνδεσμο'))}</div>`; }).join('')}</div>` : '';
  /* Ο σύνδεσμος της επόμενης σύσκεψης «ανοίγει» μόνος του: ξαναζωγραφίζουμε τη στιγμή που μπαίνει στο 5λεπτο. */
  clearTimeout(window._cnpMeetT);
  { const nx = evs.filter(e => e.join && !e.joinOpen && !e.over && e.joinFrom > nowStamp()).map(e => new Date(e.joinFrom.replace(' ', 'T')) - Date.now()).sort((a, b) => a - b)[0];
    if (nx && nx < 6 * 3600e3) { window._cnpMeetT = setTimeout(() => { if (S.view === 'myday') { cnpReRender(); } }, nx + 1500); } }
  /* 📌 Καρφιτσωμένα στην αρχική views — ένα κλικ για «Η ομάδα μου», «Κρίσιμα» κ.λπ. */
  const homePins = (S.boot.viewPins || []).filter(p => p.home);
  const pinBar = homePins.length ? `<div class="myd-pins">${homePins.map(p => `<button type="button" class="fchip myd-pin" data-mypin="${esc(cnpPinArg(p.k))}">📌 ${esc(p.label)}</button>`).join('')}</div>` : '';
  const hero = meetBar + pinBar + `<div class="myd-hero">
    <div class="myd-hero-l"><div class="myd-date">${esc(dayName)}</div>
      ${timer ? `<div class="myd-now live"><span class="myd-now-k">▶ Δουλεύεις τώρα</span><b data-mdtask="${timer.task}" class="myd-now-t">${esc(timer.title)}</b>
          <span class="myd-now-e" id="mdElapsed">${elapsed(timer.since)}</span><button class="btn btn-sm btn-danger" id="mdStop">${I.stop} Stop</button></div>`
        : nowEv ? `<div class="myd-now"><span class="myd-now-k">📅 Τώρα</span><b class="myd-now-t" data-cal="${nowEv.id}">${esc(nowEv.title)}</b><span class="myd-now-e">έως ${hm(nowEv.end)}</span>${nowEv.join && nowEv.joinOpen ? joinA(nowEv, 'btn-p', '🎥 Μπες') : ''}</div>`
        : `<div class="myd-now idle"><span class="myd-now-k">Δεν τρέχει χρόνος</span><span class="mut">διάλεξε από το πρόγραμμα και πάτα ▶ — ο χρόνος που δεν ξεκινά, δεν καταγράφεται</span></div>`}
    </div>
    <div class="myd-acts">
      <button class="btn btn-p myd-next-b" id="mydNext" title="Πήγαινέ με στο επόμενο που πρέπει να πιάσω (n)">▶ Επόμενο</button>
      <button class="myd-kbd" id="mydLay" title="Τι βλέπω σε αυτή την οθόνη και με ποια σειρά">⚙</button>
      <button class="myd-kbd" id="mydKbd" title="Συντομεύσεις πληκτρολογίου (?)">⌨</button>
    </div></div>` + mydKpiStrip(d.kpi, att.length, ring);

  const ATT_MAX = 6;
  const attBody = att.length ? att.slice(0, ATT_MAX).map(attRow).join('') + (att.length > ATT_MAX ? `<div class="myd-more" data-ui="myd:att" data-ui-cls="show">${att.slice(ATT_MAX).map((a, i) => attRow(a, i + ATT_MAX)).join('')}</div><a class="myd-morelink" data-ui="myd:att" data-ui-toggle="myd:att"><span class="ui-when-closed">+ ${att.length - ATT_MAX} ακόμη…</span><span class="ui-when-open">Λιγότερα ▴</span></a>` : '')
    : '<div class="myd-empty">✨ Τίποτα δεν σε περιμένει — καθαρό τραπέζι.</div>';
  const planBody = (evs.length ? `<div class="myd-grp">Συσκέψεις & ραντεβού</div>${evs.map(evRow).join('')}` : '')
    + (planTasks.length ? `<div class="myd-grp">Εργασίες</div>${planTasks.map(taskRow).join('')}` : '')
    + ((d.follows || []).length ? `<div class="myd-grp">Follow-ups πωλήσεων</div>${d.follows.map(folRow).join('')}` : '')
    + (todos.length ? `<div class="myd-grp">Σημειώσεις πλάνου <a class="myd-link" data-go="todos">όλες →</a></div>${todos.slice(0, 5).map(todoRow).join('')}` : '')
    /* ΤΑ ΤΗΛΕΦΩΝΑ ΕΙΝΑΙ ΜΕΡΟΣ ΤΗΣ ΜΕΡΑΣ, ΟΧΙ ΞΕΧΩΡΙΣΤΟ ΣΥΡΤΑΡΙ. Ο χρόνος που
       μίλησες μετράει ήδη στη μέρα σου· αν η καταγραφή του ζει σε άλλο κουτί,
       διαβάζεται σαν δεύτερη δουλειά αντί για την ίδια. Γεμίζει ασύγχρονα. */
    + '<div class="myd-grp" id="mydCallsG" data-async hidden>Τηλέφωνα χωρίς καταγραφή</div><div id="mydCalls" data-async></div>'
    + (!evs.length && !planTasks.length && !(d.follows || []).length && !todos.length ? '<div class="myd-empty">🏖️ Καθαρή μέρα — τίποτα προγραμματισμένο. Πάρε κάτι από την ουρά ή το board.</div>' : '');
  const queue = d.queue || [];
  const queueBody = queue.length ? queue.slice(0, 6).map((q, i) => `<div class="myd-row q" data-qtk="${q.id}">
      <span class="qn">${i + 1}</span>
      <span class="myd-why" style="color:${colL[q.lvl]};background:${colL[q.lvl]}18">${esc(q.why)}</span>
      <span class="myd-t"><b>${esc(q.title)}</b><span class="mut"> · #${esc(q.tid)}${q.client ? ' · ' + esc(q.client) : ''}</span></span>
      ${q.urgency === 'High' ? '<span class="pill pill-bad" style="flex:none">επείγον</span>' : ''}
      ${q.assigned ? (q.mine ? '' : `<span class="pill pill-mut" style="flex:none">${esc(adminIni(q.assigned))}</span>`) : '<span class="pill pill-warn" style="flex:none">αζήτητο</span>'}</div>`).join('')
    + (queue.length > 6 ? `<a class="myd-morelink" data-go="inbox">+ ${queue.length - 6} ακόμη στο Inbox →</a>` : '')
    : '<div class="myd-empty">Κανένα ticket δεν περιμένει 🎉</div>';

  /* δεξιά στήλη */
  const dlAhead = (d.deadlines || []).filter(x => x.days === null ? (x.hours !== null && x.hours >= 0) : x.days >= 0);
  const dlCol = x => (x.hours !== null ? (x.hours <= 4 ? 'var(--bad)' : x.hours <= 12 ? 'var(--warn)' : 'var(--brand)') : (x.days <= 1 ? 'var(--bad)' : x.days <= 3 ? 'var(--warn)' : 'var(--brand)'));
  const dlLbl = x => x.hours !== null ? (x.hours <= 48 ? `σε ${x.hours}ω` : `σε ${Math.round(x.hours / 24)} ημ.`) : (x.days === 0 ? 'σήμερα' : x.days === 1 ? 'αύριο' : `σε ${x.days} ημ.`);
  const dlIco = {project: I.folder, task: I.checkSquare, sla: I.clock, offer: I.doc};
  const dlBody = dlAhead.length ? dlAhead.slice(0, 8).map(x => `<div class="dlrow" ${x.kind === 'sla' ? `data-qtk="${x.id}"` : x.kind === 'task' ? `data-dltask="${x.id}"` : x.kind === 'offer' ? 'data-dloffer="1"' : `data-dlproj="${x.id}"`}>
      <span class="dlic" style="color:${dlCol(x)}">${dlIco[x.kind] || ''}</span>
      <span class="dlt">${esc(x.title)}<span class="mut"> · ${esc(x.sub)}${x.mine === false ? ' · <i title="Δεν είναι δικό σου — το βλέπεις ως εποπτεία">εποπτεία</i>' : ''}</span></span>
      <span class="dld" style="color:${dlCol(x)}">${esc(dlLbl(x))}</span></div>`).join('') : '<div class="myd-empty">Καμία προθεσμία μπροστά σου.</div>';
  const coach = d.coach || [];
  const coachBody = coach.map(x => `<div class="myd-coach" style="border-left-color:${colL[x.lvl]};background:${colL[x.lvl]}10">
      <span>${x.icon}</span><span>${esc(x.text)}${(x.refs || []).length ? `<span class="crefs">${x.refs.map(r => `<a class="cref" ${r.kind === 'ticket' ? `data-qtk="${r.id}"` : `data-dltask="${r.id}"`}>${esc(r.label)}</a>`).join('')}</span>` : ''}</span></div>`).join('');
  const waitN = (d.waiting || []).length + (pend.mine || []).length + (d.tickets || []).filter(t => t.waitOn === 'client').length;
  const waitBody = (pend.mine || []).map(h => `<div class="myd-row wait"><span class="myd-ic">${(hkLbl[h.kind] || hkLbl.help)[0]}</span><span class="myd-t"><b>${esc(h.to)}</b><span class="mut"> · ${esc((h.message || '').slice(0, 80))}${h.seen ? ' · το είδε' : ' · δεν το είδε ακόμη'}</span></span><button class="btn btn-sm btn-o" data-attdone-m="${h.id}" title="Ακύρωση / τακτοποιήθηκε">✓</button></div>`).join('')
    + (d.waiting || []).map(w => `<div class="myd-row wait" data-dltask="${w.id}"><span class="dot" style="background:${w.pcolor};flex:none"></span><span class="myd-t"><b>${esc(w.title)}</b><span class="mut"> · ${esc(w.pname || '—')} · περιμένει <b>${esc(w.ballName || '—')}</b></span></span><span class="pill pill-mut" style="flex:none">${esc(w.statusName || '')}</span></div>`).join('')
    + (d.tickets || []).filter(t => t.waitOn === 'client').map(tk => `<div class="myd-row wait" data-qtk="${tk.id}"><span class="myd-ic">${I.ticket}</span><span class="myd-t"><b>#${esc(tk.tid)} ${esc(tk.title)}</b><span class="mut"> · περιμένει πελάτη${tk.waitDays ? ' ' + tk.waitDays + ' ημ.' : ''}</span></span></div>`).join('')
    || '<div class="myd-empty">Δεν περιμένεις κανέναν.</div>';
  /* 👥 Η μπάρα παρουσίας είναι κοινό κομμάτι (cnpPeopleBar) — ίδια παντού. */
  const team = d.team || [];
  const teamOn = team.filter(x => x.status !== 'offline');
  const workN = team.filter(x => x.workingOn).length;
  const dayBar = cnpDayStrip(evs, {link: ['calendar', 'ημερολόγιο →']});
  const tmbBar = cnpPeopleBar(team, {
    hint: teamOn.length + ' μέσα' + (workN ? ' · ' + workN + ' με χρονόμετρο' : '') + (d.teamScope ? ' · ' + d.teamScope : ''),
    link: ['activity', 'δραστηριότητα →']});

  /* 👁 Επιβλέπω: ό,τι άνοιξα εγώ και το κάνει άλλος. Δεν είναι εκκρεμότητά μου —
     είναι η ευθύνη μου να δω ότι προχώρησε. Η σειρά έρχεται από τον server: πρώτα
     όσα κόλλησαν, μετά τα εκπρόθεσμα· όσα τρέχουν κανονικά δεν θέλουν το μάτι σου. */
  const sup = d.supervising || {items: [], total: 0, stuck: 0, late: 0};
  const supBody = (sup.items || []).map(t => `<div class="myd-row sup-row" data-dltask="${t.id}">
      <span class="dot" style="background:${esc(t.pcolor)};flex:none"></span>
      <span class="myd-t"><b>${esc(t.title)}</b><span class="mut"> · ${esc(t.pname || 'Χωρίς έργο')}</span></span>
      <span class="sup-w" title="Το έχει ο/η ${esc(t.whoName)}">${esc(adminIni(t.who))}</span>
      ${t.stuck ? `<span class="pill pill-bad" style="flex:none" title="Καμία κίνηση εδώ και ${t.idle} ημέρες">⏸ ${t.idle} ημ.</span>`
        : t.late ? '<span class="pill pill-warn" style="flex:none">εκπρόθεσμη</span>'
        : `<span class="pill pill-mut" style="flex:none" title="Τελευταία κίνηση">${t.idle === 0 ? 'σήμερα' : t.idle + ' ημ.'}</span>`}
    </div>`).join('')
    + (sup.total > (sup.items || []).length ? `<a class="myd-morelink" data-go="supervised">+ ${sup.total - sup.items.length} ακόμη — δες τα όλα →</a>` : '')
    || '<div class="myd-empty">Δεν έχεις αναθέσει τίποτα ανοιχτό σε άλλον.</div>';
  const supHint = sup.total ? (sup.stuck ? sup.stuck + ' κόλλησαν' : 'όλα κινούνται') + (sup.late ? ' · ' + sup.late + ' εκπρόθεσμα' : '') : '';

  const ovBody = overruns.length ? overruns.map(o => `<div class="myd-row ov-row" data-ovwhat="${o.what}" data-ovid="${o.id}">
      <span class="pill ${o.worst >= 100 ? 'pill-bad' : 'pill-warn'}" style="flex:none;font-weight:700">+${esc(String(Math.round(o.worst)))}%</span>
      <span class="myd-t qt"><b>${o.what === 'project' ? '📁 ' : ''}${esc(o.title)}</b><span class="mut"> · ${esc(o.agentName)}${o.hoursText ? ' · ⏱ ' + esc(o.hoursText) : ''}${o.daysText ? ' · 📅 ' + esc(o.daysText) : ''}</span></span>
      ${o.checkin ? (o.checkin.status === 'done' ? `<span class="pill ${o.checkin.answer === 'help' ? 'pill-bad' : 'pill-ok'}" style="flex:none" title="${esc(o.checkin.answerNote || '')}">${o.checkin.answer === 'help' ? '🆘 θέλει βοήθεια' : '✅ όλα καλά'}</span>` : '<span class="pill pill-info" style="flex:none">💬 ρωτήθηκε</span>') : `<button class="btn btn-sm btn-o" data-ovask style="flex:none">💬 Ρώτα</button>`}
    </div>`).join('') : '';

  /* Κάθε μπλοκ χτίζεται μία φορά και μπαίνει ΜΕ ΤΗ ΣΕΙΡΑ που το θέλει ο χρήστης.
     Ό,τι έχει σβήσει δεν υπολογίζεται καν στη σελίδα. */
  const BLK = {
    day: () => dayBar,
    team: () => tmbBar,
    att: () => sec('att', 'Θέλουν εσένα', 'από το πιο επείγον', att.length, attBody, {ic: I.alert, cls: 'att' + (att.length ? '' : ' ok')}),
    plan: () => sec('plan', 'Το πρόγραμμά μου σήμερα', '▶ χρόνος · ✔ ολοκλήρωση', planN, planBody, {ic: I.sun, link: ['calendar', 'ημερολόγιο →']}),
    queue: () => sec('queue', 'Ουρά tickets', 'πρώτα SLA, μετά ο παλαιότερος', queue.length, queueBody, {ic: I.compass, collapsed: !queue.some(q => q.lvl === 'bad' || q.lvl === 'warn'), link: ['inbox', 'όλα →']}),
    coach: () => (coach.length ? sec('coach', 'Καθοδήγηση', '', null, coachBody, {ic: I.compass}) : ''),
    dl: () => (dlAhead.length ? sec('dl', 'Προθεσμίες μπροστά', '', dlAhead.length, dlBody, {ic: I.clock, collapsed: !dlAhead.some(x => (x.days !== null && x.days <= 1) || (x.hours !== null && x.hours <= 12))}) : ''),
    sup: () => (sup.total ? sec('sup', 'Επιβλέπω', supHint, sup.total, supBody,
      {ic: I.eye, collapsed: !sup.stuck && !sup.late, link: ['supervised', 'όλα →']}) : ''),
    wait: () => (waitN ? sec('wait', 'Περιμένω άλλους', 'όχι δική σου εκκρεμότητα', waitN, waitBody, {ic: I.clock, collapsed: true}) : ''),
    ov: () => (overruns.length ? sec('ov', 'Υπερβάσεις ομάδας', 'πάνω από την εκτίμηση ' + esc(String(ovr.pct || 10)) + '%', overruns.length, ovBody, {ic: I.alert, collapsed: true}) : ''),
    /* ΑΚΥΡΩΣΕΙΣ. Το περιεχόμενο έρχεται μετά (δες mydCancels): δεν κρατάμε τη
       μέρα πίσω για ένα ερώτημα που αφορά λίγους. */
    done: () => sec('done', 'Τι χειρίστηκα σήμερα', 'μόνο τα δικά σου', null,
      '<div id="mydDone" data-async class="mut" style="font-size:12.5px">φόρτωση…</div>', {ic: I.checkSquare || I.check}),
    cancels: () => sec('cancels', 'Ακυρώσεις υπηρεσιών', 'τι ζητήθηκε και αν έκλεισε', null,
      '<div id="mydCn" data-async class="mut" style="font-size:12.5px">φόρτωση…</div>', {ic: I.alert}),
  };
  const put = col => mydCol(col).map(k => (BLK[k] ? BLK[k]() : '')).join('');

  cnpPut(c, `<div class="myd-wrap">${hero}${put('bar')}
  <div class="myd-cols">
    <div class="myd-main">${put('main')}</div>
    <div class="myd-rail">${put('rail')}</div>
  </div></div>`);

  /* ── δέσιμο ── */
  $$('#content .myd-h').forEach(h => h.onclick = e => { if (e.target.closest('a,button')) { return; } const s = h.closest('.myd-sec'); s.classList.toggle('closed'); setOpen(h.dataset.sect, !s.classList.contains('closed')); });
  $$('#content [data-go]').forEach(a => a.onclick = e => { e.stopPropagation(); go(a.dataset.go); });
  $$('#content [data-attgo]').forEach(b => b.onclick = e => { e.stopPropagation(); att[+b.dataset.attgo].on(); });
  $$('#content [data-attalt]').forEach(b => b.onclick = e => { e.stopPropagation(); att[+b.dataset.attalt].altOn(); });
  $$('#content [data-attdone]').forEach(b => b.onclick = async e => { e.stopPropagation(); await att[+b.dataset.attdone].done(); toast('Τακτοποιήθηκε'); cnpReRender(); });
  $$('#content [data-attdone-m]').forEach(b => b.onclick = async e => { e.stopPropagation(); await api('help_done', {id: +b.dataset.attdoneM}).catch(() => {}); cnpReRender(); });
  $$('#content .myd-row.att').forEach(r => r.onclick = e => { if (e.target.closest('button,a')) { return; } att[+r.dataset.atti].on(); });
  $$('#content [data-mdtask]').forEach(r => r.onclick = e => { if (e.target.closest('button,a,input')) { return; } openTask(+r.dataset.mdtask); });
  $$('#content [data-mypin]').forEach(b => b.onclick = () => go('list', b.dataset.mypin));
  $$('#content [data-cal]').forEach(r => r.onclick = e => { if (e.target.closest('button,a')) { return; } go('calendar'); });
  $$('#content [data-evleft]').forEach(b => b.onclick = async e => {
    e.stopPropagation();
    const r = await api('event_outcome', {id: +b.dataset.evleft, what: 'done'}).catch(er => ({err: er && er.message}));
    if (r && r.err) { toast(r.err, true); return; }
    toast('Βγήκες από τη σύσκεψη — η κατάστασή σου ελευθερώθηκε');
    cnpReRender();
  });
  cnpWireDash($('#content'));
  $$('#content [data-mk]').forEach(b => b.onclick = () => mydKpiOpen(b.dataset.mk, d.kpi || {}));
  cnpGreet(d.greet);          // μία φορά την ημέρα — ο server αποφασίζει πότε
  mydCancels();
  mydDone();
  /* Το κουτί των κλήσεων είναι το ΙΔΙΟ με της οθόνης «Καταγραφές κλήσεων» — μία
     υλοποίηση, δύο θέσεις. Μετά τον χαρακτηρισμό ξαναζωγραφίζεται η μέρα. */
  if ($('#mydCalls') && window.CNP.clPending) {
    window.CNP.clPending('mydCalls', cnpReRender).then(() => {
      /* Η ετικέτα εμφανίζεται μόνο αν όντως υπάρχουν κλήσεις — αλλιώς η μέρα θα
         έγραφε «Τηλέφωνα χωρίς καταγραφή» πάνω από ένα κενό. */
      const g = $('#mydCallsG'), bx = $('#mydCalls');
      if (g && bx) { g.hidden = !bx.querySelector('.cl-p'); if (g.hidden) { bx.innerHTML = ''; } }
    });
  }

  /* ⌨ Ο δρομέας πάνω στις γραμμές που ΚΑΝΟΥΝ κάτι. Η θέση επιβιώνει του redraw:
     κάθε ενέργεια ξαναζωγραφίζει την οθόνη και χωρίς αυτό θα ξεκινούσες από την αρχή. */
  /* ▶ Επόμενο: η οθόνη ξέρει ήδη τη σειρά — «Θέλουν εσένα» από το πιο επείγον, μετά η
     σύσκεψη που τρέχει, μετά το πρόγραμμα, μετά η ουρά. Το κουμπί απλώς την ακολουθεί
     και ΕΚΤΕΛΕΙ την πρώτη γραμμή που δεν έχει τακτοποιηθεί, ώστε να μη διαλέγεις εσύ.
     Κρατά όσα πέρασες σε αυτή τη συνεδρία, για να μη σε γυρνάει στο ίδιο πράγμα. */
  const nextSkip = vMyDay._skip = vMyDay._skip || new Set();
  const nextPick = () => {
    const nowRow = $('#content .myd-row.ev.now');
    if (nowRow && !nextSkip.has('ev' + nowRow.dataset.cal)) { return nowRow; }
    const order = ['#content .myd-row.att', '#content .myd-row.q', '#content .myd-row.task', '#content .myd-row.ev'];
    for (const sel of order) {
      const hit = $$(sel).find(el => el.offsetParent !== null && !nextSkip.has(nextKey(el)));
      if (hit) { return hit; }
    }
    return null;
  };
  const nextKey = el => (el.dataset.attk ? 'a' + el.dataset.attk
    : el.dataset.qtk ? 'q' + el.dataset.qtk
    : el.dataset.mdtask ? 't' + el.dataset.mdtask
    : el.dataset.cal ? 'ev' + el.dataset.cal : 'x' + Math.random());
  const goNext = () => {
    const el = nextPick();
    if (!el) {
      toast('✨ Τίποτα άλλο δεν σε περιμένει — καθαρή μέρα');
      return;
    }
    nextSkip.add(nextKey(el));
    el.classList.add('kb-cur');
    el.scrollIntoView({block: 'center', behavior: 'smooth'});
    const b = el.querySelector('[data-attgo]');
    setTimeout(() => (b || el).click(), 180);
  };
  { const lb = $('#mydLay'); if (lb) { lb.onclick = () => mydLayoutDialog(() => cnpReRender()); } }
  { const nb = $('#mydNext'); if (nb) { nb.onclick = goNext; } }
  { const kb = $('#mydKbd'); if (kb) { kb.onclick = () => cnpKeyHelp([['t', 'ξεκίνα / σταμάτα χρόνο'],
      ['e', 'ολοκλήρωσε ή τακτοποίησε'], ['r', 'απάντησε (ticket / αίτημα)']]); } }
  const kbKeep = vMyDay._kb;
  cnpKeyNav({
    sel: '#content .myd-row.att, #content .myd-row.ev, #content .myd-row.task, #content .myd-row.q',
    start: typeof kbKeep === 'number' ? kbKeep : -1,
    onMove: n => { vMyDay._kb = n; },
    help: [['t', 'ξεκίνα / σταμάτα χρόνο'], ['e', 'ολοκλήρωσε ή τακτοποίησε'],
      ['r', 'απάντησε (ticket / αίτημα)'], ['n', 'το επόμενο που σε περιμένει']],
    keys: {
      Enter: el => { const b = el.querySelector('[data-attgo]'); (b || el).click(); },
      r: el => { const b = el.querySelector('[data-attgo]'); (b || el).click(); },
      t: el => { const b = el.querySelector('[data-mdplay]'); if (b) { b.click(); } else { toast('Χρονόμετρο μόνο σε εργασία', true); } },
      e: el => { const b = el.querySelector('[data-mddone], [data-attdone]'); if (b) { b.click(); } else { toast('Δεν ολοκληρώνεται από εδώ', true); } },
    },
    globalKeys: {n: () => goNext()},
  });
  $$('#content [data-lead]').forEach(r => r.onclick = async () => { const dd = await api('crm').catch(() => null); if (dd) { const ld = (dd.leads || []).find(x => x.id === +r.dataset.lead); openLead(ld || null, dd); } });
  $$('#content [data-mdplay]').forEach(b => b.onclick = async e => {
    e.stopPropagation(); const id = +b.dataset.mdplay;
    if (timer && timer.task === id) { const r = await api('timer_stop', {billable: false, note: ''}).catch(() => null); if (r) { toast('Καταχωρήθηκε ' + fmtMin(r.mins)); } }
    else { await api('timer_start', {task: id}).catch(err => toast(err.message, true)); toast('▶ Ο χρόνος μετράει'); }
    cnpReRender();
  });
  $$('#content [data-mddone]').forEach(b => b.onclick = async e => {
    e.stopPropagation(); const id = +b.dataset.mddone; const t = planTasks.find(x => x.id === id) || {};
    const note = await askDone(t.title || ''); if (note === null) { return; }
    const r = await cnpMoveTask(id, fin.id, note); if (!r.ok) { if (!r.cancelled) { toast(r.error || 'Δεν επιτρέπεται', true); } return; }
    toast('✔ Ολοκληρώθηκε'); cnpReRender();
  });
  { const sb = $('#mdStop'); if (sb) { sb.onclick = async () => { const r = await api('timer_stop', {billable: false, note: ''}).catch(() => null); if (r) { toast('Καταχωρήθηκε ' + fmtMin(r.mins)); } cnpReRender(); }; } }
  if (timer) { const el = $('#mdElapsed'); const iv = setInterval(() => { if (!document.body.contains(el)) { clearInterval(iv); return; } el.textContent = elapsed(timer.since); }, 30000); }
  $$('#content [data-tmid]').forEach(r => r.onclick = () => go('activity'));
  $$('#content [data-mdtog]').forEach(ch => ch.onclick = async () => { await api('todo_toggle', {id: +ch.dataset.mdtog}); cnpReRender(); });
  $$('#content .ov-row').forEach(r => {
    const what = r.dataset.ovwhat, oid = +r.dataset.ovid;
    r.onclick = e => { if (e.target.closest('[data-ovask]')) { return; } if (what === 'task') { openTask(oid); } else { go('board', oid); } };
    const b = r.querySelector('[data-ovask]');
    if (b) b.onclick = async e => {
      e.stopPropagation();
      const o = overruns.find(x => x.what === what && x.id === oid) || {};
      const msg = await cnpDialog({title: '💬 Ρώτα τον ' + (o.agentName || ''), body: 'Θα του φτάσει ως ειδοποίηση με «Όλα καλά» / «Χρειάζομαι βοήθεια». Η απάντηση γυρίζει σε σένα.',
        input: `Βλέπω ότι «${(o.title || '').slice(0, 80)}» ξεπέρασε την εκτίμηση. Τι γίνεται; Χρειάζεσαι βοήθεια;`, rows: 4, max: 2000, ok: '💬 Στείλε', cancel: 'Άκυρο'});
      if (msg === null) { return; }
      const x = await api('overrun_checkin', {what, id: oid, message: msg}).catch(err => ({err: err && err.message}));
      if (x && x.err) { toast(x.err, true); return; }
      toast('💬 Ρωτήθηκε ο ' + (x.to || o.agentName)); cnpReRender();
    };
  });
  $$('#content [data-qtk]').forEach(r => r.onclick = e => { e.stopPropagation(); openTicketQuick(+r.dataset.qtk, cnpReRender); });
  $$('#content [data-dltask]').forEach(r => r.onclick = e => { e.stopPropagation(); openTask(+r.dataset.dltask); });
  $$('#content [data-dlproj]').forEach(r => r.onclick = () => go('board', +r.dataset.dlproj));
  $$('#content [data-dloffer]').forEach(r => r.onclick = () => go('offers'));
}

/* ═════════ CRM ═════════ */
/* Τα δύο προαιρετικά φίλτρα του funnel. Ήταν δύο μόνιμα select δίπλα στον
   στόχο πωλήσεων — δηλαδή δύο άδεια κουτιά που έπιαναν χώρο σε κάθε φόρτωση
   ακόμη κι όταν κανείς δεν φιλτράρει. */
const CRM_F = {
  fa:  {label: 'Χειριστής', opts: () => [['', '— κάθε —']]
          .concat(S.boot.admins.map(a => [String(a.id), a.name]))},
  src: {label: 'Πηγή', opts: d => [['', '— κάθε —']]
          .concat((d.__sources || []).map(x => [x, x]))},
};

async function vCrm(arg) {
  setTop('CRM', 'Ποιες ευκαιρίες τρέχουν, σε ποιο στάδιο, ποιος τις κρατά');
  const c = $('#content');
  const f = vCrm._f = vCrm._f || {fa: '', src: '', q: '', stage: '', closed: cnpUiObj('grp:crm'), shown: []};
  if (!f.shown) { f.shown = []; }
  ['fa', 'src'].forEach(k => { if (f[k] && !f.shown.includes(k)) { f.shown.push(k); } });
  cnpSkel(c, crmTabs('crm') + '<div class="kb">' + '<div class="skel" style="flex:1;min-height:280px"></div>'.repeat(5) + '</div>');
  const d = await api('crm');
  const pct = d.target > 0 ? Math.min(100, Math.round(d.won / d.target * 100)) : 0;
  const flt = l => (!f.fa || String(l.assignee || '') === f.fa)
    && (!f.src || (l.source || '').toLowerCase().includes(f.src.toLowerCase()))
    && (!f.q || ((l.company || '') + ' ' + (l.contact || '') + ' ' + (l.email || '') + ' ' + (l.phone || '')).toLowerCase().includes(f.q.toLowerCase()));
  const leads = d.leads.filter(flt);
  const sources = [...new Set(d.leads.map(l => l.source).filter(Boolean))];
  d.__sources = sources;
  const MOB = matchMedia('(max-width:768px)').matches;
  const leadChips = (l, sg) => `
    ${l.contact && l.company ? `<span>${I.user} ${esc(l.contact)}</span>` : ''}
    ${l.phone ? `<span>${I.phone} ${esc(l.phone)}</span>` : ''}
    ${l.value ? `<span class="pill pill-ok" style="font-weight:700">${fmtEur(l.value)}</span>` : ''}
    ${l.source ? `<span class="pill pill-mut">${esc(l.source)}</span>` : ''}
    ${l.next && !sg.closed ? `<span class="${l.next <= today() ? 'pill pill-bad' : ''}">${I.bell} ${dShort(l.next)}</span>` : ''}
    ${!l.next && !sg.closed ? `<span class="pill pill-warn" title="Χωρίς επόμενη ενέργεια">${I.snow} </span>` : ''}
    ${l.client ? '<span class="pill pill-ok">✓ πελάτης</span>' : ''}
    ${l.mine === false && l.ownerName ? `<span class="lead-own" title="Το χειρίζεται άλλος συνάδελφος">${I.user} ${esc(l.ownerName)}</span>` : ''}
    ${sg.key === 'lost' && l.lostReason ? `<span class="pill pill-bad" title="${esc(l.lostReason)}">${I.chat} </span>` : ''}`;

  /* Κινητό: λίστα ανά στάδιο (το kanban ήθελε ατέλειωτο swipe σε 6 στήλες των 84vw).
     Αλλαγή σταδίου γίνεται από το drawer του lead. Desktop: το kanban ως έχει. */
  const funnelMob = () => (leads.length ? '' : `<div class="card"><div class="empty" style="padding:44px 20px">
      <div class="big">${I.target}</div>
      <b style="color:var(--ink);font-size:15px">${d.leads.length ? 'Κανένα lead με αυτά τα φίλτρα' : 'Κανένα lead ακόμη'}</b>
      <div class="mut" style="font-size:12.5px;margin-top:6px">${d.leads.length
        ? 'Καθάρισε την αναζήτηση ή τα φίλτρα.' : 'Ξεκίνα καταχωρώντας τον πρώτο υποψήφιο πελάτη.'}</div>
      <button class="btn btn-p" id="newLead2" style="margin-top:14px">${I.plus} Νέο lead</button></div></div>`)
    + d.stages.map(sg => {
    const sl = leads.filter(l => l.stage === sg.key);
    const val = sl.reduce((t, l) => t + (l.value || 0), 0);
    if (f.stage !== '' && f.stage !== sg.key) { return ''; }
    if (!sl.length && f.stage === '') { return ''; }   // άδεια στάδια κρύβονται (φαίνονται στα chips με 0)
    return `<div class="card kb-group">
      <div class="card-h kb-ghead" data-cstage="${sg.key}">
        <span class="kb-gbar" style="background:${sg.color}"></span>${esc(sg.title)}
        <span class="kb-n">${sl.length}</span>
        ${val ? `<span class="mut" style="font-size:11px;margin-left:6px">${fmtEur(val)}</span>` : ''}
        <span style="flex:1"></span>
        <span class="kb-gchev ${f.closed[sg.key] ? '' : 'open'}">${I.chev}</span></div>
      <div class="card-b kb-gbody" ${f.closed[sg.key] ? 'style="display:none"' : ''}>
        ${sl.length ? sl.map(l => `<div class="kb-trow lrow ${l.mine === false ? 'lead-ro' : ''} ${l.next && l.next <= today() && !sg.closed && l.mine !== false ? 'overdue' : ''}" data-lead="${l.id}">
            <span class="kb-dot" style="background:${sg.color}"></span>
            <b>${esc(l.company || l.contact || '—')}</b>
            <span class="kb-sum-meta">${leadChips(l, sg)}</span></div>`).join('')
          : '<div class="mut" style="font-size:12.5px;padding:4px 2px">Κανένα lead σε αυτό το στάδιο.</div>'}
      </div></div>`;
  }).join('');

  const funnelDesk = () => `<div class="kb" id="crmKb" style="min-height:calc(100vh - 340px)">
    ${d.stages.map(sg => {
      const sl = leads.filter(l => l.stage === sg.key);
      const val = sl.reduce((t, l) => t + (l.value || 0), 0);
      return `<div class="kb-col lcol" data-stage="${sg.key}">
        <div class="kb-h" style="border-color:${sg.color}">${esc(sg.title)}<span class="kb-n">${sl.length}</span>
          ${val ? `<span class="mut" style="margin-left:auto;font-size:10.5px">${fmtEur(val)}</span>` : ''}</div>
        <div class="kb-cards">${sl.map(l => `
          <div class="tcard ${l.mine === false ? 'lcard-ro lead-ro' : 'lcard'} ${l.next && l.next <= today() && !sg.closed && l.mine !== false ? 'overdue' : ''}" data-lead="${l.id}">
            <div class="tcard-t">${esc(l.company || l.contact || '—')}</div>
            <div class="tcard-m">${leadChips(l, sg)}</div></div>`).join('')}</div>
      </div>`;
    }).join('')}
  </div>`;

  c.innerHTML = crmTabs('crm') + `
  <div class="fbar">
    ${fChip('Αναζήτηση', `<input class="fchip-s" id="cfQ" value="${esc(f.q)}"
      placeholder="εταιρεία, επαφή, email, τηλέφωνο…" style="width:250px">`, !!f.q, '')}
    ${f.shown.map(k => fChip(CRM_F[k].label, fSel(k, CRM_F[k].opts(d), f[k]), !!f[k], k)).join('')}
    ${fAdd(CRM_F, f.shown)}
    <span class="fbar-sp"></span>
    <span class="crm-goal">${I.target} <b>${fmtEur(d.won)}</b>${d.target > 0 ? `<span class="mut"> / ${fmtEur(d.target)} μήνα</span>` : '<span class="mut"> πωλήσεις μήνα</span>'}
      ${d.target > 0 ? `<span class="crm-bar"><span class="${pct >= 100 ? 'ok' : ''}" style="width:${pct}%"></span></span>` : ''}</span>
    <button class="fchip fchip-go" id="newLead">${I.plus} Νέο lead</button>
  </div>
  ${MOB ? `<div class="fchips">
    <button class="kb-chip${f.stage === '' ? ' on' : ''}" data-cfstage="">Όλα <b>${leads.length}</b></button>
    ${d.stages.map(sg => { const n = leads.filter(l => l.stage === sg.key).length;
      return `<button class="kb-chip${f.stage === sg.key ? ' on' : ''}" data-cfstage="${sg.key}" style="--kc:${sg.color}">
        <span class="kb-dot" style="background:${sg.color}"></span>${esc(sg.title)} <b>${n}</b></button>`; }).join('')}
  </div>` : ''}
  ${MOB ? funnelMob() : funnelDesk()}`;
  fWire(f, CRM_F, () => vCrm());
  cnpSearch('cfQ', v => { f.q = v; vCrm(); }, 320);
  $('#newLead').onclick = () => openLead(null, d);
  const nl2 = $('#newLead2'); if (nl2) { nl2.onclick = () => openLead(null, d); }
  $$('[data-cfstage]').forEach(b => b.onclick = () => { f.stage = b.dataset.cfstage; vCrm(); });
  $$('.kb-ghead[data-cstage]').forEach(h => h.onclick = () => {
    const k = h.dataset.cstage; f.closed[k] = !f.closed[k];
    h.nextElementSibling.style.display = f.closed[k] ? 'none' : '';
    h.querySelector('.kb-gchev').classList.toggle('open', !f.closed[k]);
  });
  $$('.lrow[data-lead], .lcard-ro[data-lead]').forEach(r => r.onclick = () => openLead(d.leads.find(x => x.id === +r.dataset.lead), d));
  /* #/crm/<id> (π.χ. από την ειδοποίηση ανάθεσης): άνοιξε κατευθείαν το lead. */
  if (arg && /^\d+$/.test(String(arg))) { const ll = d.leads.find(x => x.id === +arg); if (ll) { openLead(ll, d); } else { toast('Το lead δεν βρέθηκε ή δεν σου είναι ορατό', true); } }
  if (!MOB) { dndLead(d); }
}
let leadDndBound = false;
function dndLead(data) {
  if (!leadDndBound) {
    leadDndBound = true;
    dnd('.lcard', '.lcol', async (card, col) => {
      let reason = '';
      if (col.dataset.stage === 'lost') {
        reason = (await cnpPrompt('Γιατί χάθηκε η πώληση;', {title: I.chat + ' Αιτία απώλειας', placeholder: 'προαιρετικό — βοηθά στη στατιστική', ok: 'Καταχώρηση', cancel: 'Χωρίς αιτία'})) || '';
      }
      const r = await api('move_lead', {lead: +card.dataset.lead, stage: col.dataset.stage, reason}).catch(e => ({ok: false, error: e && e.message}));
      if (r.ok) { col.querySelector('.kb-cards').appendChild(card);
        $$('.lcol').forEach(c => c.querySelector('.kb-n').textContent = c.querySelectorAll('.tcard').length);
      } else toast('Δεν επιτρέπεται', true);
    }, async el => { const d = await api('crm'); openLead(d.leads.find(l => l.id === +el.dataset.lead), d); });
  }
}
/* Lead άλλου συναδέλφου (08/12/2026): μόνο ανάγνωση + «Ειδοποίησε τον/την Χ».
   Ο διευθυντής (manage) μπορεί να το ανοίξει για διαχείριση. */
function openLeadRO(l, d) {
  closeDrawer();
  const sg = (d.stages || []).find(s => s.key === l.stage) || {title: l.stage, color: 'var(--mut)'};
  const ovl = document.createElement('div'); ovl.className = 'ovl';
  const dr = document.createElement('div'); dr.className = 'drawer';
  const row = (k, v) => v ? `<div class="lro-r"><span class="mut">${k}</span><b>${v}</b></div>` : '';
  dr.innerHTML = `
  <div class="drawer-h"><h2>${esc(l.company || l.contact || '—')}</h2>
    <button class="drawer-x" id="dX">✕</button></div>
  <div class="drawer-b">
    <div class="lro-own">${I.user}<div><b>Το χειρίζεται: ${esc(l.ownerName || '—')}</b>
      <div class="mut" style="font-size:12.5px;margin-top:2px">Δεν είναι δικό σου. Αν μιλάς τώρα με τον πελάτη, πες του ότι το θέμα
      είναι ανοιχτό και ότι θα επικοινωνήσει μαζί του ο/η ${esc(l.ownerName || 'συνάδελφος')} — και ειδοποίησέ τον/την από εδώ.</div></div></div>
    <div class="card"><div class="card-b">
      ${row('Στάδιο', `<span class="kb-dot" style="background:${sg.color}"></span> ${esc(sg.title)}`)}
      ${row('Πρόσωπο', esc(l.contact && l.company ? l.contact : ''))}
      ${row('Τηλέφωνο', esc(l.phone || ''))}
      ${row('Email', esc(l.email || ''))}
      ${row('Πηγή', esc(l.source || ''))}
      ${row('Επόμενη ενέργεια', l.next ? dShort(l.next) : '')}
      ${row('Καταχωρήθηκε', l.created ? dShort(l.created) : '')}
    </div></div>
    <div class="card"><div class="card-b">
      <label class="lbl">${I.chat} Τι ζήτησε ο πελάτης (προαιρετικό)</label>
      <textarea class="inp" id="lroNote" rows="3" placeholder="π.χ. ζητά προσφορά για 5 θέσεις, να τον πάρετε μετά τις 3"></textarea>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
        ${l.owner ? `<button class="btn btn-p" id="lroPing">${I.bell} Ειδοποίησε ${esc(l.ownerName || '')}</button>` : ''}
        ${l.manage ? `<button class="btn" id="lroManage">Άνοιγμα για διαχείριση</button>` : ''}
      </div></div></div>
  </div>`;
  document.body.append(ovl, dr);
  requestAnimationFrame(() => { ovl.classList.add('show'); dr.classList.add('show'); });
  $('#dX').onclick = () => closeDrawer();
  const pb = $('#lroPing');
  if (pb) { pb.onclick = async () => {
    pb.disabled = true;
    const r = await api('lead_ping', {lead: l.id, note: $('#lroNote').value}).catch(e => ({ok: false, error: e && e.message}));
    if (r && r.ok) { toast('Ειδοποιήθηκε ' + (r.owner || l.ownerName || '')); closeDrawer(); }
    else { pb.disabled = false; toast((r && r.error) || 'Δεν στάλθηκε', true); }
  }; }
  const mb = $('#lroManage');
  if (mb) { mb.onclick = () => openLead(Object.assign({}, l, {mine: true}), d); }
}
function openLead(l, d) {
  if (l && l.mine === false) { return openLeadRO(l, d); }
  closeDrawer();
  const isNew = !l; l = l || {stage: 'target'};
  const ovl = document.createElement('div'); ovl.className = 'ovl';   // κλικ έξω ΔΕΝ κλείνει
  const dr = document.createElement('div'); dr.className = 'drawer';
  dr.innerHTML = `
  <div class="drawer-h"><h2>${isNew ? 'Νέος στόχος / lead' : esc(l.company || l.contact)}</h2>
    <button class="drawer-x" id="dX">✕</button></div>
  <div class="drawer-b">
    <div class="card"><div class="card-b">
      <div class="frow">
        <div><label class="lbl">Επωνυμία</label><input class="inp" id="lCompany" value="${esc(l.company || '')}"></div>
        <div><label class="lbl">Πρόσωπο</label><input class="inp" id="lContact" value="${esc(l.contact || '')}"></div>
        <div><label class="lbl">Email</label><input class="inp" id="lEmail" value="${esc(l.email || '')}"></div>
        <div><label class="lbl">Τηλέφωνο</label><input class="inp" id="lPhone" value="${esc(l.phone || '')}"></div>
        <div><label class="lbl">Πηγή</label><input class="inp" id="lSource" value="${esc(l.source || '')}" list="srcL">
          <datalist id="srcL"><option>Σύσταση</option><option>Site</option><option>Κλήση</option><option>LinkedIn</option><option>Έκθεση</option></datalist></div>
        <div><label class="lbl">Στάδιο</label><select class="inp" id="lStage">
          ${d.stages.map(s => `<option value="${s.key}" ${s.key === l.stage ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}</select></div>
        <div><label class="lbl">Χειριστής</label><select class="inp" id="lAssignee"><option value="">—</option>
          ${S.boot.admins.map(a => `<option value="${a.id}" ${a.id === +l.assignee ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
        <div><label class="lbl">${I.bell} Επόμενη ενέργεια</label><input type="date" class="inp" id="lNext" value="${l.next || ''}"></div>
        <div><label class="lbl">${I.coin} Αξία deal €</label><input class="inp" id="lValue" value="${l.value ?? ''}" placeholder="π.χ. 1500"></div>
        <div><label class="lbl">${I.chat} Αιτία απώλειας</label><input class="inp" id="lLost" value="${esc(l.lostReason || '')}" placeholder="μόνο για Χαμένα"></div>
      </div>
      <label class="lbl">Τι θα γίνει</label><input class="inp" id="lNextNote" value="${esc(l.nextNote || '')}" placeholder="π.χ. τηλέφωνο για demo">
      <label class="lbl" style="margin-top:11px">Σημειώσεις</label>
      ${rteHtml('lDescr', l.descr || '', 'Σημειώσεις για το lead…', {min: 130})}
      <div style="margin-top:13px"><button class="btn btn-p" id="lSave">Αποθήκευση</button></div>
    </div></div>
    ${!isNew ? `<div class="card" id="lScoreCard"><div class="card-b" id="lScoreBox"><div class="mut" style="font-size:12px">Υπολογισμός βαθμολογίας…</div></div></div>
    <div class="card"><div class="card-h">${I.box} Προϊόντα deal <span class="mut" style="font-weight:400;font-size:11px;margin-left:auto">η αξία ενημερώνεται αυτόματα</span></div>
      <div class="card-b" id="lProdBox"><div class="mut" style="font-size:12px">Φόρτωση…</div></div></div>
    <div class="card"><div class="card-h">${I.puzzle} Επιπλέον στοιχεία</div><div class="card-b" id="lFieldsBox">
      <div class="mut" style="font-size:12px">Φόρτωση…</div></div></div>
    <div class="card"><div class="card-h">${I.users} Πρόσωπα επαφής</div><div class="card-b" id="lPeopleBox">
      <div class="mut" style="font-size:12px">Φόρτωση…</div></div></div>
    <div class="card"><div class="card-h">${I.checkSquare} Εργασίες / Δραστηριότητες</div><div class="card-b" id="lTasksBox">
      <div class="mut" style="font-size:12px">Φόρτωση…</div></div></div>
    <div class="card"><div class="card-h">${I.phone} Γρήγορη καταγραφή επικοινωνίας</div><div class="card-b">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <select class="inp" id="iKind" style="width:140px">
          <option value="call">Τηλεφώνημα</option><option value="email">Email</option>
          <option value="meeting">Συνάντηση</option><option value="note">Σημείωση</option></select>
        <input class="inp" id="iSum" placeholder="τι ειπώθηκε…" style="flex:1;min-width:160px">
        <input type="date" class="inp" id="iFup" style="width:150px" title="follow-up">
        <button class="btn btn-o" id="iSave">Καταγραφή</button>
      </div></div></div>
    <div class="card"><div class="card-h">${I.clock} Ιστορικό (timeline)</div><div class="card-b" id="lTimeBox">
      <div class="mut" style="font-size:12px">Φόρτωση…</div></div></div>` : ''}
  </div>`;
  document.body.append(ovl, dr);
  requestAnimationFrame(() => { ovl.classList.add('show'); dr.classList.add('show'); });
  $('#dX').onclick = () => cnpAskClose(dr);
  if (!isNew) {
    loadLeadExtras(l.id, dr);
  }
  $('#lSave', dr).onclick = async () => {
    /* Άδεια φόρμα = όχι εγγραφή: πριν γεννιόταν lead/επαφή «Χωρίς όνομα» (05/11/2026). */
    if (!$('#lCompany').value.trim() && !$('#lContact').value.trim()) { toast('Γράψε επωνυμία ή πρόσωπο επαφής', true); $('#lCompany').focus(); return; }
    const r = await api('save_lead', {lead: l.id || 0, company: $('#lCompany').value, contact: $('#lContact').value,
      email: $('#lEmail').value, phone: $('#lPhone').value, source: $('#lSource').value,
      stage: $('#lStage').value, assignee: +$('#lAssignee').value || 0,
      value: $('#lValue').value.trim(), lostReason: $('#lLost').value,
      next: $('#lNext').value || null, nextNote: $('#lNextNote').value, descr: rteVal('lDescr')}).catch(e => ({err: e.message}));
    if (r.err) { toast(r.err, true); return; }
    toast('Αποθηκεύτηκε'); closeDrawer(); cnpReRender();   // ίδια οθόνη: η «Νέα επαφή» σε γύριζε στο CRM
  };
  const iS = $('#iSave', dr); if (iS) iS.onclick = async () => {
    if (!$('#iSum').value.trim()) return;
    await api('interaction', {lead: l.id, kind: $('#iKind').value, summary: $('#iSum').value.trim(),
      followup: $('#iFup').value || null});
    toast('Καταγράφηκε'); closeDrawer(); vCrm();
  };
}

/* ── Κ5: custom πεδία + πρόσωπα στο lead drawer ── */
async function loadLeadExtras(leadId, dr) {
  // πεδία CRM
  const lf = await api('lead_fields&lead=' + leadId);
  const fb = $('#lFieldsBox', dr);
  if (fb) {
    fb.innerHTML = lf.fields.length ? lf.fields.map(f => `
      <div style="display:flex;gap:9px;align-items:center;padding:4px 0">
        <label class="lbl" style="margin:0;width:130px">${esc(f.label)}</label>
        ${f.type === 'select'
          ? `<select class="inp" data-lf="${f.id}" style="flex:1"><option value="">—</option>
             ${f.options.map(o => `<option ${lf.values[f.id] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
          : `<input class="inp" type="${f.type === 'date' ? 'date' : 'text'}" data-lf="${f.id}"
             value="${esc(lf.values[f.id] || '')}" style="flex:1">`}
      </div>`).join('')
      : '<div class="mut" style="font-size:12px">Δεν έχουν οριστεί πεδία CRM — πρόσθεσε στις Ρυθμίσεις.</div>';
    $$('[data-lf]', fb).forEach(el => el.onchange = async () => {
      await api('lead_value_save', {lead: leadId, field: +el.dataset.lf, value: el.value});
      toast('Αποθηκεύτηκε');
    });
  }
  // lead score (θερμότητα + ανάλυση παραγόντων)
  const renderScore = async () => {
    const box = $('#lScoreBox', dr); if (!box) return;
    const s = await api('lead_score&lead=' + leadId).catch(() => null);
    if (!s) { box.innerHTML = ''; return; }
    const tmap = {hot: ['Θερμό', '#e0552b', I.fire], warm: ['Χλιαρό', '#e0a020', I.snow], cold: ['Ψυχρό', '#0097e4', I.snow]};
    const [tl, tc, ti] = tmap[s.temp] || tmap.cold;
    box.innerHTML = `<div style="display:flex;align-items:center;gap:14px">
      <div style="position:relative;width:64px;height:64px;flex:none">
        <svg width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="none" stroke="var(--line)" stroke-width="7"/>
          <circle cx="32" cy="32" r="27" fill="none" stroke="${tc}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${2 * Math.PI * 27}" stroke-dashoffset="${2 * Math.PI * 27 * (1 - s.score / 100)}" transform="rotate(-90 32 32)"/></svg>
        <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:17px;color:var(--ink)">${s.score}</div></div>
      <div style="flex:1">
        <div style="display:flex;align-items:center;gap:6px;font-weight:800;color:${tc};font-size:15px">${ti} ${tl} lead</div>
        <div class="mut" style="font-size:11.5px;margin-top:2px">Βαθμολογία 0–100 βάσει σταδίου, επαφών & δραστηριότητας</div>
      </div>
      <button class="btn btn-o btn-sm" id="lScoreToggle">Ανάλυση</button></div>
      <div id="lScoreFactors" style="display:none;margin-top:11px;border-top:1px solid var(--line);padding-top:10px">
        ${s.factors.map(f => `<div style="display:flex;align-items:center;gap:8px;font-size:12px;padding:3px 0;opacity:${f.on ? 1 : 0.4}">
          <span style="width:16px;text-align:center;color:${f.on ? 'var(--ok)' : 'var(--mut)'}">${f.on ? '✓' : '○'}</span>
          <span style="flex:1">${esc(f.label)}</span>
          <b style="color:${f.on ? 'var(--ink)' : 'var(--mut)'}">${f.on ? '+' + f.pts : '0'}</b></div>`).join('')}
      </div>`;
    const tg = $('#lScoreToggle', box); if (tg) tg.onclick = () => {
      const fx = $('#lScoreFactors', box); fx.style.display = fx.style.display === 'none' ? 'block' : 'none';
      tg.textContent = fx.style.display === 'none' ? 'Ανάλυση' : 'Απόκρυψη';
    };
  };
  renderScore();
  // προϊόντα deal (auto-sum → αξία)
  const setDealVal = t => { const v = $('#lValue', dr); if (v) v.value = t; };
  const renderProducts = async () => {
    const pr = await api('lead_products&lead=' + leadId);
    const box = $('#lProdBox', dr); if (!box) return;
    box.innerHTML = (pr.items.length ? pr.items.map(it => `
      <div style="display:flex;gap:8px;align-items:center;padding:5px 0;border-bottom:1px dashed var(--line)">
        <div style="flex:1;min-width:0"><b style="font-size:12.5px">${esc(it.name)}</b></div>
        <span class="mut" style="font-size:11.5px;white-space:nowrap">${it.qty} × ${fmtEur(it.price)}</span>
        <b style="width:82px;text-align:right">${fmtEur(it.total)}</b>
        <button class="btn btn-sm btn-o" data-lpdel="${it.id}" style="color:var(--bad)">✕</button></div>`).join('') : '') + `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:9px">
        <input class="inp" id="lpN" list="lpCat" placeholder="προϊόν / υπηρεσία" style="flex:1;min-width:140px">
        <datalist id="lpCat">${pr.catalog.map(p => `<option data-pid="${p.id}">${esc(p.name)}</option>`).join('')}</datalist>
        <input class="inp" type="number" id="lpQ" value="1" step="0.5" style="width:66px" title="ποσότητα">
        <input class="inp" type="number" id="lpP" placeholder="€/τεμ" step="0.01" style="width:96px">
        <button class="btn btn-p btn-sm" id="lpAdd">+</button></div>
      ${pr.items.length ? `<div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:10px;padding-top:9px;border-top:2px solid var(--line)">
        <span class="mut" style="font-size:12px">Σύνολο deal:</span><b style="color:var(--ok);font-size:16px">${fmtEur(pr.total)}</b></div>` : ''}`;
    $('#lpAdd', box).onclick = async () => {
      const n = $('#lpN', box).value.trim(); if (!n) return;
      const opt = [...$('#lpCat', box).options].find(o => o.value === n);
      const r = await api('lead_product_save', {lead: leadId, name: n, product_id: opt ? +opt.dataset.pid : 0,
        qty: +$('#lpQ', box).value || 1, price: +$('#lpP', box).value || 0});
      setDealVal(r.total); toast('Προστέθηκε'); renderProducts();
    };
    $$('[data-lpdel]', box).forEach(b => b.onclick = async () => {
      const r = await api('lead_product_del', {id: +b.dataset.lpdel});
      await renderProducts();
      const pr2 = await api('lead_products&lead=' + leadId); setDealVal(pr2.total);
    });
  };
  renderProducts();
  // πρόσωπα
  const renderPeople = async () => {
    const pp = await api('people&lead=' + leadId);
    const pb = $('#lPeopleBox', dr);
    if (!pb) return;
    pb.innerHTML = pp.people.map(p => `
      <div style="display:flex;gap:9px;align-items:center;padding:5px 0;border-bottom:1px dashed var(--line)">
        <span class="ava">${esc((p.name || '?').split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase())}</span>
        <div style="flex:1"><b>${esc(p.name)}</b>${p.title ? ` <span class="pill pill-mut">${esc(p.title)}</span>` : ''}
          <div class="mut" style="font-size:11px">${esc([p.phone, p.email].filter(Boolean).join(' · ') || '—')}</div></div>
        <button class="btn btn-sm btn-o" data-pdel="${p.id}">✕</button></div>`).join('') + `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:9px">
        <input class="inp" id="ppN" placeholder="Όνομα" style="flex:1;min-width:110px">
        <input class="inp" id="ppT" placeholder="ρόλος" style="width:110px">
        <input class="inp" id="ppP" placeholder="τηλέφωνο" style="width:120px">
        <input class="inp" id="ppE" placeholder="email" style="width:150px">
        <button class="btn btn-sm btn-o" id="ppAdd">+</button></div>`;
    $('#ppAdd', pb).onclick = async () => {
      if (!$('#ppN', pb).value.trim()) return;
      await api('person_save', {id: 0, lead: leadId, name: $('#ppN', pb).value,
        title: $('#ppT', pb).value, phone: $('#ppP', pb).value, email: $('#ppE', pb).value});
      toast('Προστέθηκε'); renderPeople();
    };
    $$('[data-pdel]', pb).forEach(b => b.onclick = async () => {
      if (!await cnpConfirm('Διαγραφή του προσώπου επαφής;', {danger: true, ok: 'Διαγραφή', cancel: 'Άκυρο'})) { return; }
      await api('person_del', {id: +b.dataset.pdel}); renderPeople();
    });
  };
  renderPeople();
  // εργασίες / δραστηριότητες
  const kindLbl = {call: 'Κλήση', email: 'Email', meeting: 'Συνάντηση', todo: 'To-do'};
  const renderTasks = async () => {
    const tt = await api('lead_tasks&lead=' + leadId);
    const tb = $('#lTasksBox', dr); if (!tb) return;
    tb.innerHTML = (tt.tasks.length ? tt.tasks.map(t => `
      <div style="display:flex;gap:9px;align-items:center;padding:6px 0;border-bottom:1px dashed var(--line);${t.done ? 'opacity:.55' : ''}">
        <input type="checkbox" data-ttog="${t.id}" ${t.done ? 'checked' : ''} style="width:17px;height:17px;cursor:pointer">
        <div style="flex:1;min-width:0"><b style="font-size:13px;${t.done ? 'text-decoration:line-through' : ''}">${esc(t.title)}</b>
          <div class="mut" style="font-size:11px">${kindLbl[t.kind] || 'To-do'}${t.due ? ` · <span style="${!t.done && t.due < today() ? 'color:var(--bad);font-weight:700' : ''}">έως ${dShort(t.due)}</span>` : ''}${t.who ? ' · ' + esc(t.who) : ''}</div></div>
        <button class="btn btn-sm btn-o" data-tdel="${t.id}" style="color:var(--bad)">✕</button></div>`).join('')
      : '<div class="mut" style="font-size:12px">Καμία εργασία ακόμη</div>') + `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:9px">
        <input class="inp" id="ntT" placeholder="π.χ. Κάλεσε για demo" style="flex:1;min-width:150px">
        <select class="inp" id="ntK" style="width:100px"><option value="todo">To-do</option><option value="call">Κλήση</option><option value="email">Email</option><option value="meeting">Συνάντηση</option></select>
        <input type="date" class="inp" id="ntD" style="width:150px" title="προθεσμία">
        <select class="inp" id="ntA" style="width:130px"><option value="">— ανάθεση —</option>${S.boot.admins.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>
        <button class="btn btn-p btn-sm" id="ntAdd">+</button></div>`;
    $$('[data-ttog]', tb).forEach(ch => ch.onchange = async () => { await api('lead_task_toggle', {id: +ch.dataset.ttog}); renderTasks(); });
    $$('[data-tdel]', tb).forEach(b => b.onclick = async () => { await api('lead_task_del', {id: +b.dataset.tdel}); renderTasks(); });
    $('#ntAdd', tb).onclick = async () => {
      const v = $('#ntT', tb).value.trim(); if (!v) return;
      await api('lead_task_save', {lead: leadId, title: v, kind: $('#ntK', tb).value, due: $('#ntD', tb).value || null, assignee: +$('#ntA', tb).value || 0});
      toast('Προστέθηκε'); renderTasks();
    };
  };
  renderTasks();
  // timeline (ενιαίο ιστορικό)
  const kindIcoT = {call: '📞', email: '✉️', meeting: '🤝', note: '📝', todo: '✓'};
  const loadTimeline = async () => {
    const tl = await api('lead_timeline&lead=' + leadId);
    const tb = $('#lTimeBox', dr); if (!tb) return;
    tb.innerHTML = tl.events.length ? tl.events.map(e => `
      <div style="display:flex;gap:9px;padding:5px 0;border-bottom:1px dashed var(--line)">
        <span style="font-size:14px;flex:none">${kindIcoT[e.kind] || (e.type === 'task' ? '✓' : '•')}</span>
        <div style="flex:1;min-width:0"><b style="font-size:12.5px">${esc(e.text)}</b>
          <div class="mut" style="font-size:11px">${e.type === 'task' ? 'εργασία' + (e.done ? ' ✓' : '') : (kindLbl[e.kind] || '')}${e.at ? ' · ' + dShort(e.at) : ''}${e.by ? ' · ' + esc(e.by) : ''}${e.fup ? ' · ⏰ ' + dShort(e.fup) : ''}</div></div></div>`).join('')
      : '<div class="mut" style="font-size:12px">Καμία δραστηριότητα ακόμη</div>';
  };
  loadTimeline();
}
/* ═════════ KPI ═════════ */
async function vKpi() {
  setTop('KPI Dashboard', 'Η εικόνα της ομάδας σήμερα');
  const c = $('#content');
  cnpSkel(c, '<div class="grid g4">' + '<div class="skel" style="height:90px"></div>'.repeat(6) + '</div>');
  let dErr = null;
  const d = await api('kpi').catch(e => { dErr = e; return null; });
  if (!d) { c.innerHTML = cnpDenied(dErr); return; }
  const k = d.cards;
  const net = d.month.won - d.month.laborCost - d.month.expenses;
  c.innerHTML = `
  <div class="grid g4" style="margin-bottom:6px">
    ${suStat(I.ticket, k.open, 'Ανοιχτά tickets', k.open ? 'var(--brand)' : 'var(--ok)')}
    ${suStat(I.alert, k.slaOver, 'Εκτός SLA', k.slaOver ? 'var(--bad)' : 'var(--ok)')}
    ${suStat(I.chat, k.waiting, 'Περιμένουν απάντηση', k.waiting ? 'var(--warn)' : 'var(--ok)')}
    ${suStat(I.clock, k.stale, 'Ανοιχτά >7 ημερών', k.stale ? 'var(--bad)' : 'var(--ok)')}
    ${suStat(I.checkSquare, k.closedToday, 'Έκλεισαν σήμερα', 'var(--ok)')}
    ${suStat(I.user, k.unassigned, 'Χωρίς ανάθεση', k.unassigned ? 'var(--warn)' : 'var(--ok)')}
  </div>
  <div class="grid g2">
    <div class="card"><div class="card-h">${I.trophy} Παραγωγικότητα σήμερα</div>
      <table class="tbl"><thead><tr><th>Agent</th><th>Ομάδα</th><th>Tickets</th><th>Απαντ.</th><th>Tasks ✓</th><th>Χρόνος</th><th>Score</th></tr></thead>
      <tbody>${d.agents.length ? d.agents.map((a, i) => `<tr>
        <td><span class="ava" style="margin-right:7px">${esc(a.ini)}</span><b>${i === 0 && a.score > 0 ? (I.trophy + ' ') : ''}${esc(a.name)}</b></td>
        <td class="mut">${esc(a.team || '—')}</td><td>${a.open}</td><td>${a.replies}</td><td>${a.done}</td>
        <td>${a.mins ? fmtMin(a.mins) : '—'}${a.phone ? `<div class="mut" style="font-size:11px" title="στο τηλέφωνο σήμερα (3CX)">📞 ${fmtMin(a.phone)}</div>` : ''}</td><td><b>${a.score}</b></td></tr>`).join('')
        : '<tr><td colspan="7" class="empty">Καμία δραστηριότητα ακόμη σήμερα</td></tr>'}</tbody></table></div>
    <div>
      <div class="card"><div class="card-h">${I.scale} Φόρτος ομάδας</div>
        <table class="tbl"><thead><tr><th>Agent</th><th>Ανοιχτά</th><th>Εκτίμηση</th><th>Σήμερα</th><th>Εκπρόθ.</th></tr></thead>
        <tbody>${d.workload.length ? d.workload.map(w => `<tr><td><b>${esc(w.name)}</b></td>
          <td>${w.open}</td><td>${w.est ? `<span class="${w.est >= 480 ? 'pill pill-bad' : ''}">${fmtMin(w.est)}</span>` : '—'}</td>
          <td>${w.today}</td><td>${w.over ? `<b style="color:var(--bad)">${w.over}</b>` : '0'}</td></tr>`).join('')
          : '<tr><td colspan="5" class="empty">Χωρίς ανοιχτά tasks με ανάθεση</td></tr>'}</tbody></table></div>
      <div class="card"><div class="card-h">${I.coin} Μήνας — γρήγορη εικόνα</div><div class="card-b">
        <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
          <div class="stat ok" style="margin:0"><b>${fmtEur(d.month.won)}</b><small>Κερδισμένες προσφορές</small></div>
          <div class="stat warn" style="margin:0"><b>${fmtEur(d.month.laborCost)}</b><small>Κόστος εργασίας (${fmtMin(d.month.minutes)})</small></div>
          <div class="stat warn" style="margin:0"><b>${fmtEur(d.month.expenses)}</b><small>Έξοδα projects</small></div>
          <div class="stat ${net >= 0 ? 'ok' : 'bad'}" style="margin:0"><b>${fmtEur(net)}</b><small>Καθαρό</small></div>
        </div></div></div>
    </div>
  </div>`;
}

/* ───────── exports για views2.js ───────── */
/* Η άρνηση έρχεται από την πύλη δικαιωμάτων και λέει ΠΟΙΑ ενότητα λείπει.
   Το «Μόνο για διαχειριστές» ήταν λάθος αφότου σπάσαμε τη Διοίκηση σε τρία. */
/* ───────── Κλειστό μενού: όνομα στο hover ─────────
   Το tooltip ζει στο <body>, όχι ως ::after μέσα στη στήλη: το .snav κυλάει,
   και ό,τι βγαίνει από τα όριά του θα κοβόταν. Δείχνει και την ενότητα, γιατί
   όταν το μενού είναι κλειστό οι επικεφαλίδες δεν φαίνονται πουθενά. */
let _sideTipEl = null;
let _sideTipFor = null;
function sideTipHide() {
  if (_sideTipEl) { _sideTipEl.remove(); _sideTipEl = null; }
  _sideTipFor = null;
}
/** Τοποθέτηση δίπλα στο εικονίδιο, πάντα μέσα στην οθόνη. */
function sideTipPlace(btn, t) {
  const r = btn.getBoundingClientRect();
  const h = t.offsetHeight;
  t.style.left = Math.round(r.right + 10) + 'px';
  t.style.top = Math.round(Math.max(6, Math.min(r.top + r.height / 2 - h / 2, innerHeight - h - 6))) + 'px';
}
function sideTipShow(btn) {
  if (_sideTipFor === btn && _sideTipEl) { sideTipPlace(btn, _sideTipEl); return; }
  sideTipHide();
  const lb = btn.dataset.lb || '';
  const gp = btn.dataset.grp || '';
  if (!lb) { return; }
  const t = document.createElement('div');
  t.className = 'side-tip';
  t.innerHTML = esc(lb) + (gp && gp !== lb ? `<small>${esc(gp)}</small>` : '');
  document.body.appendChild(t);
  sideTipPlace(btn, t);
  _sideTipEl = t;
  _sideTipFor = btn;
}
/** Ένας ακροατής στη στήλη — όχι 34 ακροατές που ξαναδένονται σε κάθε render. */
function sideTips() {
  const side = $('.side');
  if (!side || side._tips) { return; }
  side._tips = 1;
  const on = e => {
    const b = e.target.closest ? e.target.closest('.sitem') : null;
    if (!b || !document.querySelector('.shell.collapsed')) { sideTipHide(); return; }
    sideTipShow(b);
  };
  side.addEventListener('mouseover', on);
  side.addEventListener('mouseleave', sideTipHide);
  side.addEventListener('click', sideTipHide);
  const nav = $('.snav');
  if (nav) {
    nav.addEventListener('scroll', () => {
      if (!_sideTipFor || !_sideTipEl) { return; }
      const r = _sideTipFor.getBoundingClientRect();
      const nr = nav.getBoundingClientRect();
      // βγήκε από το ορατό μέρος της στήλης → δεν έχει νόημα να δείχνει
      if (r.bottom < nr.top + 2 || r.top > nr.bottom - 2) { sideTipHide(); return; }
      sideTipPlace(_sideTipFor, _sideTipEl);
    }, {passive: true});
  }
  addEventListener('resize', sideTipHide);
}
/** Μετά το μάζεμα, φέρε το τρέχον κύκλωμα σε κοινή θέα. */
function scrollActiveIntoView() {
  const el = document.querySelector('.sitem.on');
  if (el && el.scrollIntoView) { el.scrollIntoView({block: 'nearest'}); }
}
/** Έχει ο τρέχων χειριστής τη δυνατότητα; Δέχεται «ενότητα.δυνατότητα» ή σκέτη ενότητα. */
function cnpCan(cap) {
  const me = S.boot && S.boot.me;
  if (!me) { return false; }
  if (me.full) { return true; }
  if ((me.caps || []).includes(cap)) { return true; }
  // Η Διαγραφή δίνεται ΜΟΝΟ ρητά — δεν κληρονομείται από την πρόσβαση στο κύκλωμα.
  if (cap.endsWith(".delete") || cap === "clients.offer_delete") { return false; }
  // Ονομαστικές (π.χ. δημιουργία προσφοράς): μόνο ρητά — ίδιος κανόνας με τον server.
  if ((me.explicitCaps || []).includes(cap)) { return false; }
  return (me.areas || []).includes(cap.includes(".") ? cap.split(".")[0] : cap);
}

/** Μήνυμα οθόνης που δεν φορτώθηκε. Κριτήριο το 403 του server, όχι το κείμενο (05/11/2026): η
    παλιά δοκιμή /πρόσβαση|forbidden|perm/ δεν έπιανε το «δικαίωμα». Σφάλμα δικτύου/διακομιστή ΔΕΝ
    είναι άρνηση: χωρίς λουκέτο και χωρίς «ζήτησέ το από διαχειριστή». Απλό {message} = άρνηση από την οθόνη. */
function cnpDenied(err) {
  const msg = String((err && err.message) || '');
  if (err instanceof Error && err.status !== 403) {
    return `<div class="empty"><div class="big">⚠️</div>${esc(err.status ? msg || 'Κάτι πήγε στραβά' : 'Η οθόνη δεν φορτώθηκε — έλεγξε τη σύνδεση')}
      <div class="mut" style="font-size:12.5px;margin-top:8px">Δοκίμασε ξανά σε λίγο ή επίλεξε άλλη οθόνη από το μενού.</div></div>`;
  }
  /* κωδικοί του server χωρίς κενό («task», «project») δεν είναι μήνυμα για άνθρωπο */
  return `<div class="empty"><div class="big">${I.lock}</div>${/\s/.test(msg) ? esc(msg) : 'Δεν έχεις πρόσβαση σε αυτή την οθόνη'}
    <div class="mut" style="font-size:12.5px;margin-top:8px">Τα δικαιώματα δίνονται από τις ομάδες — ζήτησέ το από διαχειριστή.</div></div>`;
}
/* ═══ Αναζήτηση παντού (Ctrl+K) ═══
   Το κουμπί υπήρχε από την αρχή, η υλοποίηση όχι — έψαχνες πελάτη και δεν άνοιγε
   τίποτα. Ένα πεδίο, τέσσερις ομάδες αποτελεσμάτων, πλοήγηση με βελάκια. */
/* ═════════ ⌘K — πήγαινε, ψάξε ή ΚΑΝΕ (22/9/2026) ═════════
   Ήταν μόνο αναζήτηση. Τώρα είναι και εκτοξευτήρας: κάθε οθόνη που δικαιούσαι και οι
   συνηθισμένες ενέργειες γράφονται αντί να ψάχνονται στο πλαϊνό μενού. Ανοίγει με
   προτάσεις, χωρίς να γράψεις τίποτα — αλλιώς κανείς δεν θα μάθαινε ότι κάνει κι αυτό. */
function cnpPalNorm(x) {
  return String(x || '').toLowerCase()
    .replace(/[άΆ]/g, 'α').replace(/[έΈ]/g, 'ε').replace(/[ήΉ]/g, 'η').replace(/[ίΊϊΐ]/g, 'ι')
    .replace(/[όΌ]/g, 'ο').replace(/[ύΎϋΰ]/g, 'υ').replace(/[ώΏ]/g, 'ω').replace(/ς/g, 'σ');
}

function cnpPalette() {
  if (document.getElementById('palOvl')) { return; }
  const ovl = document.createElement('div');
  ovl.className = 'ovl ovl-keep show'; ovl.id = 'palOvl'; ovl.style.zIndex = 260;
  /* data-cnp-clean: η αναζήτηση δεν είναι «αλλαγή» — αλλιώς το Esc ρωτούσε για μη αποθηκευμένα */
  ovl.innerHTML = `<div class="pal-box" data-cnp-clean="1" style="margin:10vh auto 0;max-width:560px" onclick="event.stopPropagation()">
    <div style="padding:12px 14px;border-bottom:1px solid var(--line);display:flex;gap:9px;align-items:center">
      <span style="font-size:15px">⌘</span>
      <input class="inp" id="palQ" autocomplete="off" style="border:none;box-shadow:none;font-size:15px;padding:4px 0"
        placeholder="Πήγαινε, ψάξε ή κάνε…  (π.χ. «board», «νέο task», «30 #123»)">
      <kbd style="font-size:10px;color:var(--mut)">Esc</kbd>
    </div>
    <div id="palRes" style="max-height:62vh;overflow:auto;padding:6px"></div></div>`;
  document.body.append(ovl);
  const close = () => { ovl.remove(); document.removeEventListener('keydown', onKey, true); };
  ovl.onclick = close;
  const res = ovl.querySelector('#palRes'), q = ovl.querySelector('#palQ');
  let items = [], cur = 0, tmr = null, seq = 0;

  /* ── Ενέργειες: ό,τι ανοίγει το «+ Νέο», συν όσα έχουν νόημα ως εντολή ── */
  const C = window.CNP;
  const acts = () => [
    {icon: I.checkSquare, title: 'Νέο task', kw: 'νεο task εργασια new', go: () => C.quickNew && C.quickNew()},
    {icon: I.sos || I.chat, title: 'Ζήτα βοήθεια / ρώτα συνάδελφο', kw: 'ρωτα βοηθεια αιτημα help', go: () => C.quickHelp && C.quickHelp()},
    {icon: I.users, title: 'Νέα σύσκεψη', kw: 'συσκεψη meeting ραντεβου', go: () => newMeeting()},
    cnpCan('clients.calls') ? {icon: I.phone, title: 'Καταγραφή κλήσης', kw: 'κληση call τηλεφωνο', go: () => C.quickCall && C.quickCall()} : null,
    cnpCan('support.complaints.edit') ? {icon: I.alert, title: 'Παράπονο πελάτη', kw: 'παραπονο complaint', go: () => C.quickCx && C.quickCx()} : null,
    cnpCan('clients.crm.edit') ? {icon: I.target, title: 'Νέο lead', kw: 'lead ευκαιρια crm', go: async () => { const d = await api('crm').catch(() => null); openLead(null, d || {stages: [], leads: []}); }} : null,
    {icon: I.stop, title: 'Σταμάτα τον χρόνο', kw: 'στοπ stop χρονος σταματα', go: async () => {
      const r = await api('timer_stop', {billable: false, note: ''}).catch(e => ({err: e.message}));
      if (r && r.err) { toast(r.err, true); return; }
      toast(r.skipped ? 'Ο χρόνος δεν έτρεχε' : 'Καταχωρήθηκε ' + fmtMin(r.mins)); cnpReRender(); }},
    {icon: I.list, title: 'Συντομεύσεις πληκτρολογίου', kw: 'συντομευσεις πληκτρολογιο keyboard shortcuts',
      go: () => cnpKeyHelp([['t', 'ξεκίνα / σταμάτα χρόνο'], ['e', 'ολοκλήρωσε'], ['r', 'απάντησε']])},
  ].filter(Boolean);

  const paint = () => {
    if (!items.length) {
      res.innerHTML = '<div class="mut" style="padding:16px;text-align:center;font-size:12.5px">Κανένα αποτέλεσμα</div>';
      return;
    }
    let last = '', h = '';
    items.forEach((it, i) => {
      if (it.group !== last) {
        last = it.group;
        h += `<div class="mut" style="padding:9px 10px 4px;font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase">${esc(it.group)}</div>`;
      }
      h += `<a href="javascript:" class="pal-row${i === cur ? ' on' : ''}" data-i="${i}">
        <span class="pal-ic">${it.icon}</span>
        <span class="pal-t">${esc(it.title)}</span>
        ${it.sub ? `<span class="mut pal-s">${esc(it.sub)}</span>` : ''}</a>`;
    });
    res.innerHTML = h;
    res.querySelectorAll('[data-i]').forEach(a => {
      /* ΤΟ ΠΟΝΤΙΚΙ ΔΕΝ ΞΑΝΑΖΩΓΡΑΦΙΖΕΙ. Πριν, το mouseenter καλούσε paint() και
         ξανάγραφε ΟΛΗ τη λίστα — το στοιχείο κάτω από τον κέρσορα καταστρεφόταν
         την ίδια στιγμή, και το κλικ έπεφτε σε αποσυνδεδεμένο κόμβο. Το
         αποτέλεσμα βρισκόταν αλλά δεν άνοιγε ΠΟΤΕ με το ποντίκι — μόνο με
         Enter, που δεν περνά από mouseenter. Εδώ αλλάζουμε μόνο την κλάση. */
      a.onmouseenter = () => {
        cur = +a.dataset.i;
        res.querySelectorAll('.pal-row').forEach(r => r.classList.toggle('on', r === a));
      };
      a.onclick = e => { e.preventDefault(); const it = items[+a.dataset.i]; close(); it.go(); };
    });
    const on = res.querySelector('.pal-row.on'); if (on && on.scrollIntoView) { on.scrollIntoView({block: 'nearest'}); }
  };

  /* Τοπικά (οθόνες + ενέργειες) — απαντούν ΑΜΕΣΩΣ, χωρίς γύρο στον server. */
  const local = v => {
    const n = cnpPalNorm(v), out = [];
    /* Κατάταξη: πρώτα όσα ΑΡΧΙΖΟΥΝ από αυτό που έγραψες, μετά όσα το περιέχουν στον
       τίτλο, τελευταία όσα ταιριάζουν μόνο σε συνώνυμο — αλλιώς το «board» έφερνε
       πρώτο τις «Συντομεύσεις πληκτρολογίου», επειδή το συνώνυμό τους λέει «keyboard». */
    const score = (title, kw) => {
      if (!n) { return 0; }
      const t = cnpPalNorm(title);
      if (t.startsWith(n)) { return 0; }
      if (t.includes(n)) { return 1; }
      if (cnpPalNorm(kw || '').includes(n)) { return 2; }
      return -1;
    };
    acts().forEach(a => { const sc = score(a.title, a.kw);
      if (sc >= 0) { out.push({group: 'Ενέργειες', icon: a.icon, title: a.title, go: a.go, _s: sc}); } });
    (S.nav || []).forEach(x => { const sc = score(x.label, x.group);
      if (sc >= 0) { out.push({group: 'Οθόνες', icon: x.icon, title: x.label, sub: x.group, go: () => go(x.k), _s: sc}); } });
    /* Η ομάδα που έχει το καλύτερο ταίριασμα πάει πρώτη — όχι πάντα οι «Ενέργειες». */
    const best = {};
    out.forEach(x => { best[x.group] = Math.min(best[x.group] === undefined ? 9 : best[x.group], x._s); });
    out.sort((a, b) => (best[a.group] - best[b.group])
      || (a.group < b.group ? -1 : a.group > b.group ? 1 : 0) || a._s - b._s);
    /* «30 #123» → χρέωση χρόνου. Η πιο συχνή εντολή που δεν αξίζει οθόνη.
       ΤΟ # ΕΙΝΑΙ ΥΠΟΧΡΕΩΤΙΚΟ. Ήταν προαιρετικό, οπότε το «105» — ένας άνθρωπος
       που ψάχνει την εργασία #105 — διαβαζόταν ως «10΄ στην εργασία #5» και
       έμπαινε ΠΡΩΤΟ στη λίστα. Ένα κλικ και χρεωνόταν χρόνος σε λάθος εργασία. */
    const m = v.match(/^(\d{1,4})\s*(?:λ|min|΄|')?\s*#\s*(\d{1,7})$/);
    if (m) {
      const mins = +m[1], tid = +m[2];
      out.unshift({group: 'Ενέργειες', icon: I.clock, title: 'Χρέωσε ' + fmtMin(mins) + ' στην εργασία #' + tid,
        sub: 'χρόνος', go: async () => {
          const r = await api('time_add', {task: tid, mins}).catch(e => ({err: e.message}));
          if (r && r.err) { toast(r.err, true); return; }
          toast('✔ Καταχωρήθηκε ' + fmtMin(mins) + ' στην #' + tid);
          cnpReRender(); }});
    }
    return out;
  };

  const run = async () => {
    const v = q.value.trim();
    const my = ++seq;
    items = local(v);
    cur = 0; paint();
    if (v.length < 2) { return; }
    const d = await api('search&q=' + encodeURIComponent(v)).catch(() => null);
    if (!d || my !== seq) { return; }
    (d.clients || []).forEach(c => items.push({group: 'Πελάτες', icon: '🏢', title: c.name,
      sub: [c.afm ? 'ΑΦΜ ' + c.afm : '', c.email, '#' + c.id].filter(Boolean).join(' · '),
      go: () => go('client360', c.id)}));
    (d.tasks || []).forEach(t => items.push({group: 'Εργασίες', icon: '🟦', title: t.title,
      sub: t.pname || '', go: () => openTask(t.id)}));
    (d.tickets || []).forEach(t => items.push({group: 'Tickets', icon: '🎫', title: t.title,
      sub: '#' + t.tid + ' · ' + (t.status || ''), go: () => openTicketQuick(t.id)}));
    (d.leads || []).forEach(l => items.push({group: 'Leads', icon: '🎯', title: l.name,
      sub: l.stage || '', go: () => go('crm')}));
    /* 🔐 Κωδικοί: ανοίγει τη θυρίδα ΠΑΝΩ στην καταχώρηση (ανοιχτή ομάδα, επισήμανση) — ποτέ κωδικός εδώ. */
    (d.vaults || []).forEach(vt => items.push({group: 'Κωδικοί', icon: '🔐', title: vt.descr,
      sub: vt.sub || '', go: () => go('vault', 'v' + vt.id)}));
    paint();
  };

  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (!items.length) { return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); cur = (cur + 1) % items.length; paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); cur = (cur - 1 + items.length) % items.length; paint(); }
    else if (e.key === 'Enter') { e.preventDefault(); const it = items[cur]; close(); it.go(); }
  };
  document.addEventListener('keydown', onKey, true);
  q.oninput = () => { items = local(q.value.trim()); cur = 0; paint(); clearTimeout(tmr); tmr = setTimeout(run, 220); };
  run();
  setTimeout(() => q.focus(), 40);
}
/* Ctrl/⌘+K από παντού — εκτός αν γράφεις ήδη κάπου αλλού. */
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
    e.preventDefault(); cnpPalette();
  }
}, true);

/* ═════════ 📊 Dashboard kit (22/9/2026) ═════════
   Τα τρία κομμάτια που ξαναγράφονταν σε κάθε οθόνη με νούμερα ζουν ΕΔΩ,
   ώστε ο επόμενος πίνακας να μοιάζει με τον προηγούμενο χωρίς να το ξανασχεδιάσει κανείς.
   Κανόνες: χρώμα ΜΟΝΟ όταν σημαίνει κάτι, τίτλος που λέει τι μετράει, και tooltip
   που εξηγεί ΠΩΣ βγήκε ο αριθμός — ένας ανεξήγητος αριθμός δεν λύνει απόφαση. */

/** Σειρά αριθμών. items: [{n, label, color, tip, go}] — το `label` δέχεται <br>. */
function cnpKpis(items, opts) {
  opts = opts || {};
  const it = (items || []).filter(Boolean);
  if (!it.length) { return ''; }
  return `<div class="dkpi${opts.cls ? ' ' + opts.cls : ''}" style="--n:${it.length}">${it.map(k =>
    `<div class="dkpi-i${k.go || k.act ? ' go' : ''}${k.on ? ' on' : ''}"${k.go ? ` data-dkgo="${esc(k.go)}"` : ''}${k.act ? ` data-dkact="${esc(k.act)}"` : ''}${k.tip ? ` title="${esc(k.tip)}"` : ''}>
      <b${k.color ? ` style="color:${k.color}"` : ''}>${k.n}</b><small>${k.label}</small></div>`).join('')}</div>`;
}

/** Στήλες ρυθμού. days: [{d, date, mins, today}] — μία μέρα δεν λέει τίποτα, επτά λένε. */
function cnpSpark(days, opts) {
  opts = opts || {};
  const ds = days || [];
  if (!ds.length) { return ''; }
  const fmt = opts.fmt || fmtMin;
  const mx = Math.max(1, ...ds.map(x => x.mins || 0));
  return `<div class="dspark">${ds.map(x => `<span class="dspark-b${x.today ? ' on' : ''}"
    style="--h:${Math.round((x.mins || 0) / mx * 100)}%"
    title="${esc(x.d || '')}${x.date ? ' ' + esc(x.date.slice(8, 10) + '/' + x.date.slice(5, 7)) : ''} — ${esc(fmt(x.mins || 0))}"><i></i><small>${esc(x.d || '')}</small></span>`).join('')}</div>`;
}

/** Πόση ώρα πέρασε — σύντομα, για σήμα πάνω από κύκλο. */
function cnpLastLbl(at) {
  if (!at) { return '—'; }
  const dt = new Date(String(at).replace(' ', 'T')), n = new Date();
  const dd = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(dt.getFullYear(), dt.getMonth(), dt.getDate())) / 86400000);
  return dd <= 0 ? dt.toLocaleTimeString('el-GR', {hour: '2-digit', minute: '2-digit', hour12: false})
    : dd === 1 ? 'χθες' : dd < 7 ? dd + ' ημ.'
    : String(dt.getDate()).padStart(2, '0') + '/' + String(dt.getMonth() + 1).padStart(2, '0');
}

/**
 * Οριζόντια μπάρα ανθρώπων: ένας κύκλος ο καθένας, πράσινος όταν είναι μέσα.
 * Πάνω από τον κύκλο πόση ώρα είναι μέσα σήμερα (εκτός → πότε ήταν η τελευταία
 * του κίνηση), και ▶ όταν τρέχει χρονόμετρο. Κλικ → η μέρα του (openTeamPulse).
 * people: [{id, name, ini, color, status, label, hint, team, connMins, connSince, seenAt, login, workingOn}]
 */
function cnpPeopleBar(people, opts) {
  opts = opts || {};
  const ps = people || [];
  if (!ps.length) { return ''; }
  /* Κάθε οθόνη μπορεί να βάλει ΔΙΚΟ της σήμα και δικό της κλικ: στα αιτήματα το σήμα
     είναι «πόσο καιρό σε περιμένει», όχι «πόση ώρα είναι μέσα». */
  const attr = opts.attr || 'tmp';
  const inN = ps.filter(x => x.status !== 'offline').length;
  const workN = ps.filter(x => x.workingOn).length;
  return `<div class="tmb${opts.cls ? ' ' + opts.cls : ''}">
    <div class="tmb-h">${I.users}<b>${esc(opts.title || 'Η ομάδα τώρα')}</b>
      <span class="mut">${esc(opts.hint || (inN + ' μέσα' + (workN ? ' · ' + workN + ' με χρονόμετρο' : '')))}</span>
      <span style="flex:1"></span>
      ${/* ΤΙ ΣΗΜΑΙΝΕΙ ΤΟ ΧΡΩΜΑ. Χωρίς υπόμνημα, το κίτρινο διαβαζόταν ως «έφυγε» —
           ενώ σημαίνει απλώς ότι δεν άγγιξε το εργαλείο τα τελευταία λεπτά. */''}
      <span class="tmb-leg" title="Το χρώμα δείχνει αν ο άνθρωπος κινείται ΜΕΣΑ στο εργαλείο — όχι αν δουλεύει">
        <i style="background:var(--ok)"></i>στην εφαρμογή
        <i style="background:var(--warn,#eba63c)"></i>χωρίς κίνηση 5΄+
        <i style="background:#9aa7ba"></i>εκτός</span>
      ${opts.link ? `<a class="myd-link" data-go="${esc(opts.link[0])}">${esc(opts.link[1])}</a>` : ''}
      ${opts.right || ''}</div>
    <div class="tmb-strip">${ps.map(x => {
      const inNow = x.status !== 'offline';
      const badge = opts.badge ? opts.badge(x)
        : inNow ? (x.connMins ? fmtMin(x.connMins) : 'μόλις') : cnpLastLbl(x.seenAt || x.login);
      return `<button class="tmb-p${inNow ? ' in' : ''}${x.workingOn ? ' work' : ''}${x.sel ? ' sel' : ''}" data-${attr}="${x.id}"
        title="${esc(opts.tip ? opts.tip(x) : (x.name + (x.team ? ' · ' + x.team : '') + ' — ' + (x.label || '') + (x.hint ? ' (' + x.hint + ')' : '') + (x.workingOn ? ' — ▶ ' + x.workingOn.title : '')))}">
        <span class="tmb-badge${x.hot ? ' hot' : ''}">${esc(badge)}</span>
        <span class="tmb-av" style="--sc:${esc(x.color || '#9aa7b8')}">${esc(x.ini || '?')}${x.workingOn ? '<i class="tmb-run">▶</i>' : ''}</span>
        <span class="tmb-n">${esc(String(x.name || '').split(' ')[0])}</span></button>`;
    }).join('')}</div></div>`;
}

/**
 * 📅 Η μέρα σε μία γραμμή: πού πάνε οι συσκέψεις, πού είναι το τώρα, πού είναι ο αέρας.
 *
 * Μια λίστα σου λέει τι έχεις· μια γραμμή σου λέει αν χωράει κάτι ακόμη — και αυτό
 * είναι η ερώτηση που κάνεις το πρωί. Οι αναπάντητες προσκλήσεις χτυπάνε στο μάτι,
 * γιατί μια σύσκεψη που δεν απάντησες είναι το πιο πιθανό να σου φύγει.
 *
 * events: [{id, title, start, end, allDay, kind, clientName, location, mode, rsvp, now, over, mine, by, people}]
 */
function cnpDayStrip(events, opts) {
  opts = opts || {};
  const evs = (events || []).slice();
  const allDay = evs.filter(e => e.allDay);
  const timed = evs.filter(e => !e.allDay).sort((a, b) => String(a.start).localeCompare(String(b.start)));
  const T = x => new Date(String(x).replace(' ', 'T')).getTime();
  const now = Date.now();
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const H = ms => (ms - d0.getTime()) / 3600000;

  /* Το παράθυρο μεγαλώνει μόνο όσο χρειάζεται: μια σύσκεψη στις 7 το πρωί
     δεν πρέπει να πέσει έξω από τη γραμμή επειδή διαλέξαμε σταθερό 8:00–18:00. */
  let a = 8, b = 18;
  timed.forEach(e => { a = Math.min(a, Math.floor(H(T(e.start)))); b = Math.max(b, Math.ceil(H(T(e.end)))); });
  a = Math.max(0, Math.min(a, Math.floor(H(now))));
  b = Math.min(24, Math.max(b, Math.ceil(H(now)) + 1));
  if (b - a < 6) { b = Math.min(24, a + 6); }
  const span = b - a;
  const pos = ms => Math.max(0, Math.min(100, (H(ms) - a) / span * 100));

  const hm = ms => { const dt = new Date(ms); return String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0'); };
  const ticks = [];
  for (let h = a; h <= b; h++) { ticks.push(`<span class="dday-tk" style="left:${(h - a) / span * 100}%"><i></i><small>${String(h).padStart(2, '0')}</small></span>`); }

  const unans = timed.filter(e => !e.over && !e.mine && !e.rsvp).length;
  const nowEv = timed.find(e => T(e.start) <= now && T(e.end) >= now);
  const nextEv = timed.find(e => T(e.start) > now);
  const mins = Math.round(timed.reduce((n, e) => n + (T(e.end) - T(e.start)) / 60000, 0));
  let head;
  if (nowEv) { head = 'τώρα σε σύσκεψη ως ' + hm(T(nowEv.end)); }
  else if (nextEv) { const dm = Math.round((T(nextEv.start) - now) / 60000);
    head = 'ελεύθερος ως ' + hm(T(nextEv.start)) + (dm <= 90 ? ' — σε ' + dm + '΄' : ''); }
  else if (timed.length) { head = 'καμία σύσκεψη μπροστά σου σήμερα'; }
  else { head = 'καμία σύσκεψη σήμερα — όλη η μέρα δική σου'; }

  const blk = e => {
    const l = pos(T(e.start)), w = Math.max(2.2, pos(T(e.end)) - l);
    const st = e.over ? 'past' : (T(e.start) <= now && T(e.end) >= now) ? 'live' : 'next';
    const rs = e.mine ? 'mine' : e.rsvp === 'accepted' ? 'yes' : e.rsvp === 'declined' ? 'no' : 'ask';
    const who = e.mine ? 'εσύ διοργανώνεις' : 'σε κάλεσε ο ' + (e.by || '—');
    const ans = e.mine ? '' : e.rsvp === 'accepted' ? ' · δήλωσες ✔' : e.rsvp === 'declined' ? ' · δήλωσες ✖' : ' · ΔΕΝ έχεις απαντήσει';
    return `<button class="dday-e ${st} rs-${rs}" style="left:${l}%;width:${w}%" data-ddev="${e.id}"
      title="${esc(hm(T(e.start)) + '–' + hm(T(e.end)) + ' · ' + e.title + ' · ' + who + ans + (e.clientName ? ' · ' + e.clientName : '') + (e.people ? ' · ' + e.people + ' άτομα' : ''))}">
      ${rs === 'ask' && !e.over ? '<i class="dday-q">?</i>' : ''}<span>${esc(e.title)}</span></button>`;
  };

  return `<div class="dday${opts.cls ? ' ' + opts.cls : ''}">
    <div class="dday-h">${I.cal}<b>${esc(opts.title || 'Το ημερολόγιό μου σήμερα')}</b>
      <span class="mut">${esc(timed.length ? timed.length + (timed.length === 1 ? ' σύσκεψη' : ' συσκέψεις') + (mins ? ' · ' + fmtMin(mins) : '') + ' · ' + head : head)}</span>
      ${unans ? `<span class="pill pill-warn" title="Προσκλήσεις που δεν έχεις απαντήσει">${unans} αναπάντητη${unans > 1 ? 'ς' : ''}</span>` : ''}
      <span style="flex:1"></span>
      ${allDay.map(e => `<span class="pill pill-mut" title="Όλη μέρα">${esc(e.title)}</span>`).join('')}
      ${opts.link ? `<a class="myd-link" data-go="${esc(opts.link[0])}">${esc(opts.link[1])}</a>` : ''}</div>
    <div class="dday-tr">${ticks.join('')}
      <span class="dday-now" style="left:${pos(now)}%" title="τώρα ${esc(hm(now))}"></span>
      ${timed.map(blk).join('')}</div>
    ${timed.length ? `<div class="dday-list">${timed.map(e => `<button class="dday-c${e.over ? ' past' : ''}" data-ddev="${e.id}">
      <b>${esc(hm(T(e.start)))}</b> ${esc(e.title)}${!e.mine && !e.rsvp && !e.over ? ' <i class="dday-q">?</i>' : ''}</button>`).join('')}</div>` : ''}</div>`;
}

/** Δένει ό,τι έχει φτιάξει το kit μέσα σε ένα root (κύκλοι ανθρώπων, κλικαριστά πλακίδια). */
function cnpWireDash(root) {
  const r = root || document.querySelector('#content');
  if (!r) { return; }
  r.querySelectorAll('[data-tmp]').forEach(b => b.onclick = () => openTeamPulse(+b.dataset.tmp));
  r.querySelectorAll('[data-dkgo]').forEach(b => b.onclick = () => go(b.dataset.dkgo));
  r.querySelectorAll('[data-ddev]').forEach(b => b.onclick = () => go('calendar'));
}

/* ═════════ 🧩 Η διάταξη της «Μέρας μου» ανά άνθρωπο (22/9/2026) ═════════
   Ο project manager θέλει τις Κάρτες, ο τεχνικός την Ουρά, ο πωλητής τα follow-ups.
   Ίδια οθόνη, ο καθένας κρύβει ό,τι δεν του λέει και βάζει πρώτο ό,τι κοιτάζει πρώτο.
   Η διάταξη ζει στον server (pref myday_layout), ώστε να ακολουθεί το άτομο και όχι
   τον browser. Νέο μπλοκ που θα προστεθεί αύριο εμφανίζεται μόνο του στο τέλος. */
/**
 * ΑΚΥΡΩΣΕΙΣ ΥΠΗΡΕΣΙΩΝ στην κάρτα της ημέρας.
 *
 * ΚΑΤΟΝΟΜΑΖΕΙ, ΔΕΝ ΑΘΡΟΙΖΕΙ. Ένα «καμία εκκρεμότητα» δεν επιβεβαιώνει τίποτα:
 * για να ξέρεις ότι οι τρεις σημερινές ακυρώσεις έκλεισαν σωστά, πρέπει να δεις
 * τις τρεις — με όνομα πελάτη και ετυμηγορία η καθεμία.
 *
 * Σειρά: πρώτα ό,τι έχει ΠΡΟΒΛΗΜΑ (από οποιαδήποτε μέρα — ένα ξεχασμένο
 * μηχάνημα κοστίζει κάθε μέρα), μετά τι ζητήθηκε και εκκρεμεί, μετά οι
 * σημερινές με ✔/✘. Αν δεν έγινε καμία σήμερα, δείχνει τις τελευταίες — ώστε
 * να μη μένει ποτέ κενό.
 *
 * Η ΕΝΕΡΓΕΙΑ δεν γίνεται από εδώ: οι υπηρεσίες ζουν στο cloudonadminpanel.
 */
/**
 * «Τι χειρίστηκα σήμερα» (07/12/2026): εργασίες που δούλεψα (χρόνος, κινήσεις, ✔ όσες
 * έκλεισα) και tickets που απάντησα. Το περιεχόμενο έρχεται μετά, ώστε να μην
 * καθυστερεί η μέρα. Κλικ → η εργασία / το ticket.
 */
async function mydDone() {
  const box = $('#mydDone');
  if (!box) { return; }
  const d = await api('myday_done', {}).catch(() => null);
  if (!$('#mydDone')) { return; }
  if (!d) { box.innerHTML = '<span class="mut">Δεν φορτώθηκε.</span>'; return; }
  const ts = d.tasks || [], tk = d.tickets || [], tt = d.totals || {};
  if (!ts.length && !tk.length) { box.innerHTML = '<span class="mut">Τίποτα ακόμη σήμερα.</span>'; return; }
  const bits = [];
  if (tt.mins) { bits.push(fmtMin(tt.mins)); }
  if (tt.tasks) { bits.push(tt.tasks + (tt.tasks === 1 ? ' εργασία' : ' εργασίες')); }
  if (tt.closed) { bits.push('✔ ' + tt.closed + ' έκλεισαν'); }
  if (tt.replies) { bits.push(tt.replies + (tt.replies === 1 ? ' απάντηση' : ' απαντήσεις') + ' σε tickets'); }
  box.innerHTML = `<div class="myd-lbl">${bits.join(' · ')}</div>`
    + ts.map(t => `<div class="myd-row mdn-row" data-mdt="${t.id}" title="${esc(t.project ? t.project + ' — ' : '')}${esc(t.title)}">
        <span class="mdn-ic">${t.closed ? '✔' : t.running ? '▶' : '•'}</span>
        <span class="myd-t${t.closed ? ' mdn-done' : ''}">#${t.id} ${esc(t.title)}</span>
        <span class="mut mdn-n">${t.mins ? fmtMin(t.mins) : (t.acts ? t.acts + (t.acts === 1 ? ' κίνηση' : ' κινήσεις') : '')}</span></div>`).join('')
    + (tk.length ? `<div class="myd-lbl" style="margin-top:6px">Tickets</div>` + tk.map(k => `<div class="myd-row mdn-row" data-mdk="${k.id}" title="${esc(k.status)}">
        <span class="mdn-ic">${I.ticket}</span>
        <span class="myd-t">#${esc(k.tid)} ${esc(k.title)}</span>
        <span class="mut mdn-n">${k.replies} ${k.replies === 1 ? 'απάντ.' : 'απαντ.'}</span></div>`).join('') : '');
  box.querySelectorAll('[data-mdt]').forEach(el => el.onclick = () => openTask(+el.dataset.mdt));
  box.querySelectorAll('[data-mdk]').forEach(el => el.onclick = () => openTicketQuick(+el.dataset.mdk));
}

/* ═══ ΖΩΝΗ ΔΕΙΚΤΩΝ ΤΗΣ ΜΕΡΑΣ (07/12/2026) ═══════════════════════════════════════
   Μια ματιά = πού στέκομαι. Κάθε κουτί έχει ΧΡΩΜΑ ΚΑΤΑΣΤΑΣΗΣ (κόκκινο = θέλει δράση,
   πορτοκαλί = πρόσεξε, πράσινο = εντάξει) και με κλικ δείχνει τις ίδιες τις εργασίες.
   Τα νούμερα έρχονται από τον server (myday.kpi) με τον κανόνα της μπάλας. */
function mydKpiStrip(k, attN, ring) {
  if (!k) { return ''; }
  const w = k.waitme || {}, od = k.overdue || {}, ot = k.overtime || {}, so = k.soon || {},
    tm = k.time || {}, dn = k.done || {}, op = k.open || {}, wt = k.waiting || {};
  const tile = (key, ic, n, label, sub, state, extra) => `<button type="button" class="mk-tile mk-${state}" data-mk="${key}">
      <span class="mk-top"><span class="mk-ic">${ic}</span>${extra || `<span class="mk-n">${n}</span>`}</span>
      <span class="mk-l">${label}</span>${sub ? `<span class="mk-s">${sub}</span>` : ''}</button>`;
  const waitN = (w.n || 0) + (w.asks || 0);
  const tPct = tm.target ? Math.min(100, Math.round((tm.mins || 0) * 100 / tm.target)) : 0;
  return `<div class="mk-strip">
    ${tile('waitme', I.zap, waitN, 'με περιμένουν', [w.n ? w.n + ' με τη μπάλα' : '', w.asks ? w.asks + ' αιτήματα' : ''].filter(Boolean).join(' · ') || 'τίποτα δεν περιμένει', waitN ? 'warn' : 'ok')}
    ${tile('overdue', I.alert, od.n || 0, 'εκπρόθεσμες', od.n ? 'πέρασε η λήξη' : 'καμία', od.n ? 'bad' : 'ok')}
    ${tile('overtime', I.clock, ot.n || 0, 'πάνω από τον χρόνο', ot.n ? 'ξεπέρασαν την εκτίμηση' : 'όλες μέσα στην εκτίμηση', ot.n ? 'bad' : 'ok')}
    ${tile('soon', I.calendar || I.clock, so.n || 0, 'λήγουν σήμερα/αύριο', so.today ? so.today + ' σήμερα' : (so.n ? 'αύριο' : 'καμία'), so.today ? 'warn' : 'mut')}
    ${tile('time', I.play, '', 'χρόνος σήμερα', tm.target ? 'από ' + fmtMin(tm.target) + ' · ' + tPct + '%' : '', tPct >= 75 ? 'ok' : 'mut',
      `<span class="mk-n">${fmtMin(tm.mins || 0)}</span><span class="mk-bar"><i style="width:${tPct}%"></i></span>`)}
    ${tile('done', I.checkSquare || I.check, dn.today || 0, 'έκλεισα σήμερα', (dn.week || 0) + ' αυτή την εβδομάδα', dn.today ? 'ok' : 'mut')}
    ${tile('open', I.list || I.checkSquare, op.n || 0, 'ανοιχτές μου', wt.n ? wt.n + ' περιμένουν άλλους' : '', 'mut')}
  </div>`;
}

/** Κλικ σε κουτί: η λίστα πίσω από τον αριθμό — ή η οθόνη που τον εξηγεί. */
function mydKpiOpen(key, k) {
  const go2 = {time: 'time', done: 'time', open: 'list'};
  if (go2[key] && !(k[key] || {}).list) { go(go2[key]); return; }
  const it = k[key] || {};
  const T = {waitme: 'Με περιμένουν — η μπάλα σε σένα', overdue: 'Εκπρόθεσμες', overtime: 'Πάνω από τον χρόνο — ξεπέρασαν την εκτίμηση',
    soon: 'Λήγουν σήμερα και αύριο'};
  const H = {waitme: 'Εργασίες που περιμένουν ενέργεια από σένα. Τα αιτήματα συναδέλφων είναι στα «Αιτήματα».',
    overdue: 'Πέρασε η ημερομηνία λήξης. Κλείσ\' τες ή επαναπρογραμμάτισε ρεαλιστικά.',
    overtime: 'Ο καταγεγραμμένος χρόνος ξεπέρασε την εκτίμηση. Ενημέρωσε την εκτίμηση ή ζήτα βοήθεια.',
    soon: 'Ό,τι πρέπει να τελειώσει μέχρι αύριο.'};
  const list = it.list || [];
  const ovl = document.createElement('div');
  ovl.className = 'ovl show'; ovl.style.zIndex = cnpTopZ() + 10;
  ovl.innerHTML = `<div class="pal-box mk-box" role="dialog" aria-label="${esc(T[key] || '')}">
    <div class="mk-box-h"><b>${esc(T[key] || '')}</b><span class="mk-cnt">${list.length}</span>
      <button type="button" class="mk-x" aria-label="Κλείσιμο">✕</button></div>
    <div class="mut mk-box-hint">${esc(H[key] || '')}</div>
    <div class="mk-list">${list.length ? list.map(t => `<button type="button" class="mk-row" data-mkt="${t.id}">
        <span class="tk-idc">#${t.id}</span><span class="mk-rt">${esc(t.title)}</span>${t.sub ? `<span class="mut mk-rs">${esc(t.sub)}</span>` : ''}</button>`).join('')
      : '<div class="myd-empty">✨ Τίποτα εδώ.</div>'}</div>
    ${key === 'waitme' && it.asks ? `<div class="mk-foot"><a class="myd-link" data-mkgo="requests">${it.asks} αιτήματα συναδέλφων →</a></div>` : ''}
  </div>`;
  const close = () => { ovl.remove(); document.removeEventListener('keydown', onKey, true); };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
  document.addEventListener('keydown', onKey, true);
  ovl.addEventListener('click', e => {
    if (e.target === ovl || e.target.closest('.mk-x')) { close(); return; }
    const r = e.target.closest('[data-mkt]'); if (r) { close(); openTask(+r.dataset.mkt); return; }
    const g = e.target.closest('[data-mkgo]'); if (g) { close(); go(g.dataset.mkgo); }
  });
  document.body.appendChild(ovl);
}

async function mydCancels() {
  const box = $('#mydCn');
  if (!box) { return; }
  const d = await api('cancels').catch(() => null);
  if (!d) { box.innerHTML = '<span class="mut">Δεν φορτώθηκε.</span>'; return; }

  const dot = r => r.vmState === 'live' ? 'var(--bad,#b91c1c)'
    : r.vmState === 'unknown' ? 'var(--warn,#b45309)' : 'var(--ok,#15803d)';
  const mark = r => r.ok ? '✔' : (r.vmState === 'unknown' ? '?' : '✘');

  const d10 = v => (v ? String(v).slice(8, 10) + '/' + String(v).slice(5, 7) : '');

  /* ΤΙ ΖΗΤΗΣΕ Ο ΠΕΛΑΤΗΣ ΚΑΙ ΠΟΤΕ. Έλεγε μόνο «το ζήτησε ο πελάτης» — δεν
     ξεχώριζε μια ακύρωση που έπρεπε να γίνει ΑΜΕΣΩΣ από μία που δικαιούνταν να
     τρέχει ως τη λήξη της περιόδου. Η αιτιολογία του πελάτη στο tooltip. */
  const asked = r => r.asked
    ? `<b class="cn-ask" title="${esc(r.reason || 'χωρίς αιτιολογία')}">${esc(r.typeLbl || 'ακύρωση')}</b>${
        r.askedAt ? ' · ζητήθηκε ' + d10(r.askedAt) : ''}`
    : 'ακύρωση από εμάς';

  const row = (r, showNote) => `<div class="myd-row${r.ok ? '' : ' wait'}">
    <span class="dot" style="background:${dot(r)};flex:none"></span>
    <span class="myd-t"><b>${esc(r.client)}</b><span class="mut"> · ${esc(r.product || 'υπηρεσία')}
      · #${r.service}${r.vm ? ' · VM ' + r.vm : ''}</span>
      ${showNote ? `<div class="cn-sub">${asked(r)} · ${esc(r.note)}</div>` : ''}</span>
    <span class="cn-mk" style="color:${dot(r)};flex:none" title="${esc(r.note)}">${mark(r)}</span></div>`;

  const bad = d.bad || [], open = d.open || [], today = d.today || [], recent = d.recent || [];
  let html = '';
  if (bad.length) {
    html += `<div class="myd-lbl bad">Θέλουν χέρι — ${bad.length}</div>`
          + bad.map(r => row(r, true)).join('');
  }
  if (open.length) {
    html += `<div class="myd-lbl">Ζητήθηκαν, εκκρεμούν — ${open.length}</div>`
          + open.map(r => row(r, true)).join('');
  }
  if (today.length) {
    const okN = today.filter(r => r.ok).length;
    html += `<div class="myd-lbl">Έκλεισαν σήμερα — ${today.length}${
      okN === today.length ? ' · όλες σωστά' : ` · ${today.length - okN} με πρόβλημα`}</div>`
          + today.map(r => row(r, true)).join('');
  } else if (recent.length) {
    html += `<div class="myd-lbl">Καμία σήμερα — οι τελευταίες ${recent.length}</div>`
          + recent.map(r => row(r, true)).join('');
  }
  if (!html) { html = '<span class="mut">Καμία ακύρωση τις τελευταίες ημέρες.</span>'; }
  if (d.stale) {
    /* Νοικοκυριό, όχι πρόβλημα. Η αρχική διατύπωση («παλιές εγγραφές σύνδεσης»)
       δεν έλεγε σε κανέναν τι σημαίνει — και μια γραμμή που θέλει εξήγηση δεν
       έχει λόγο να κάθεται σε κάρτα που διαβάζεται σε πέντε δευτερόλεπτα. */
    html += `<div class="mut" style="font-size:11.5px;margin-top:8px"
      title="Ο πίνακας που λέει «ποιο VM ανήκει σε ποια υπηρεσία» κράτησε τη γραμμή και μετά τη διαγραφή. Δεν επηρεάζει τίποτα: διαβάζεται μόνο όταν ενεργούμε πάνω σε ζωντανή υπηρεσία.">
      ${d.stale} ${d.stale === 1 ? 'ακυρωμένη υπηρεσία δείχνει' : 'ακυρωμένες υπηρεσίες δείχνουν'}
      ακόμη σε σβησμένο VM <b>στα αρχεία μας</b> — δεν επηρεάζει τίποτα.</div>`;
  }
  box.innerHTML = html;
}

const MYD_BLOCKS = [
  {k: 'day', col: 'bar', label: 'Το ημερολόγιό μου σήμερα'},
  {k: 'team', col: 'bar', label: 'Η ομάδα τώρα'},
  {k: 'att', col: 'main', label: 'Θέλουν εσένα'},
  {k: 'plan', col: 'main', label: 'Το πρόγραμμά μου σήμερα'},
  {k: 'queue', col: 'main', label: 'Ουρά tickets'},
  /* (07/12/2026) Τα ΔΙΚΑ μου της ημέρας — ο server δεν δίνει ποτέ ξένα. */
  {k: 'done', col: 'rail', label: 'Τι χειρίστηκα σήμερα'},
  {k: 'coach', col: 'rail', label: 'Καθοδήγηση'},
  {k: 'dl', col: 'rail', label: 'Προθεσμίες μπροστά'},
  {k: 'sup', col: 'rail', label: 'Επιβλέπω — τα ανέθεσα εγώ'},
  {k: 'wait', col: 'rail', label: 'Περιμένω άλλους'},
  {k: 'ov', col: 'rail', label: 'Υπερβάσεις ομάδας'},
  /* Φαίνεται μόνο σε όποιον έχει το δικαίωμα — ξεκινά με τους διαχειριστές και
     δίνεται σε όποιον ορίσουμε, χωρίς αλλαγή κώδικα. */
  {k: 'cancels', col: 'rail', label: 'Ακυρώσεις υπηρεσιών', cap: 'reports.cancels'},
];

/** Η αποθηκευμένη σειρά, συμπληρωμένη με ό,τι δεν ξέρει ακόμη. */
function mydLayout() {
  const saved = String((S.boot.me && S.boot.me.mydLayout) || '').split(',').filter(Boolean);
  const known = MYD_BLOCKS.map(b => b.k);
  const out = [];
  saved.forEach(x => { const k = x.replace(/^-/, ''); if (known.includes(k) && !out.some(o => o.k === k)) { out.push({k, on: x[0] !== '-'}); } });
  known.forEach(k => { if (!out.some(o => o.k === k)) { out.push({k, on: true}); } });
  return out;
}
const mydOn = k => { const f = mydLayout().find(x => x.k === k); return !f || f.on; };
/** Τα κλειδιά μιας στήλης, με τη σειρά του χρήστη και μόνο τα ανοιχτά. */
const mydCol = col => mydLayout().filter(x => x.on)
  .map(x => MYD_BLOCKS.find(b => b.k === x.k))
  .filter(b => b && b.col === col && (!b.cap || cnpCan(b.cap))).map(b => b.k);

/** ⚙ Ο ρυθμιστής: τι βλέπω και με ποια σειρά. */
function mydLayoutDialog(after) {
  let st = mydLayout().filter(x => {
    const b = MYD_BLOCKS.find(y => y.k === x.k);
    return b && (!b.cap || cnpCan(b.cap));
  });
  const ovl = document.createElement('div');
  ovl.className = 'ovl ovl-keep show'; ovl.style.zIndex = cnpTopZ() + 10;
  document.body.appendChild(ovl);
  const close = () => { ovl.remove(); document.removeEventListener('keydown', onK, true); };
  const onK = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  setTimeout(() => document.addEventListener('keydown', onK, true), 0);
  ovl.onclick = e => { if (e.target === ovl) { close(); } };

  const COL = {bar: 'Πλάτος οθόνης', main: 'Κύρια στήλη', rail: 'Δεξιά στήλη'};
  const paint = () => {
    ovl.innerHTML = `<div class="pal-box" style="width:min(460px,94vw);margin:10vh auto 0;padding:20px 22px">
      <b style="font-size:15px;color:var(--ink)">Τι βλέπω στη «Μέρα μου»</b>
      <div class="mut" style="font-size:12px;margin-top:4px">Σβήσε ό,τι δεν σου λέει· ανέβασε ό,τι κοιτάς πρώτο.</div>
      <div class="lay">${st.map((x, i) => { const b = MYD_BLOCKS.find(y => y.k === x.k); if (!b) { return ''; }
        return `<div class="lay-r${x.on ? '' : ' off'}">
          <label class="lay-c"><input type="checkbox" data-layk="${b.k}"${x.on ? ' checked' : ''}><span>${esc(b.label)}</span></label>
          <span class="lay-col">${esc(COL[b.col])}</span>
          <button class="lay-b" data-layup="${i}"${i === 0 ? ' disabled' : ''} title="Πάνω">↑</button>
          <button class="lay-b" data-laydn="${i}"${i === st.length - 1 ? ' disabled' : ''} title="Κάτω">↓</button></div>`; }).join('')}</div>
      <div style="display:flex;gap:9px;margin-top:16px;align-items:center">
        <button class="btn btn-sm btn-o" id="layReset">Επαναφορά</button>
        <span style="flex:1"></span>
        <button class="btn btn-sm btn-o" id="layNo">Άκυρο</button>
        <button class="btn btn-sm btn-p" id="layOk">Αποθήκευση</button></div></div>`;
    ovl.querySelectorAll('[data-layk]').forEach(c => c.onchange = () => {
      const it = st.find(x => x.k === c.dataset.layk); if (it) { it.on = c.checked; } paint(); });
    ovl.querySelectorAll('[data-layup]').forEach(b => b.onclick = () => {
      const i = +b.dataset.layup; [st[i - 1], st[i]] = [st[i], st[i - 1]]; paint(); });
    ovl.querySelectorAll('[data-laydn]').forEach(b => b.onclick = () => {
      const i = +b.dataset.laydn; [st[i + 1], st[i]] = [st[i], st[i + 1]]; paint(); });
    ovl.querySelector('#layNo').onclick = close;
    ovl.querySelector('#layReset').onclick = () => { st = MYD_BLOCKS.map(b => ({k: b.k, on: true})); paint(); };
    ovl.querySelector('#layOk').onclick = async () => {
      const v = st.map(x => (x.on ? '' : '-') + x.k).join(',');
      const r = await api('profile_pref', {key: 'myday_layout', value: v}).catch(e => ({err: e.message}));
      if (r && r.err) { toast(r.err, true); return; }
      S.boot.me.mydLayout = r.value !== undefined ? r.value : v;
      toast('Αποθηκεύτηκε'); close(); if (after) { after(); }
    };
  };
  paint();
}

/* ═════════ ⌨ Πλοήγηση με πληκτρολόγιο σε λίστες (22/9/2026) ═════════
   Χώρος εργασίας χωρίς πληκτρολόγιο είναι πίνακας ανακοινώσεων. Ένας δρομέας πάνω
   στις γραμμές: j/k κινείται, Enter ανοίγει, και κάθε οθόνη δηλώνει τα δικά της
   γράμματα. Σιωπά όταν γράφεις κάπου ή όταν υπάρχει ανοιχτό παράθυρο — αλλιώς το
   «t» μέσα σε μια απάντηση θα ξεκινούσε χρονόμετρο. */
let CNP_KB = null;

function cnpKeyNav(opts) {
  if (CNP_KB) { CNP_KB.destroy(); }
  const sel = opts.sel;
  const keys = opts.keys || {};
  let i = typeof opts.start === 'number' ? opts.start : -1;

  const rows = () => Array.from(document.querySelectorAll(sel)).filter(el => el.offsetParent !== null);
  const paint = () => {
    const rs = rows();
    rs.forEach((el, n) => el.classList.toggle('kb-cur', n === i));
    if (i >= 0 && rs[i]) { rs[i].scrollIntoView({block: 'nearest', behavior: 'smooth'}); }
    if (opts.onMove) { opts.onMove(i, rs[i]); }
  };
  const move = d => { const rs = rows(); if (!rs.length) { return; }
    i = i < 0 ? (d > 0 ? 0 : rs.length - 1) : Math.max(0, Math.min(rs.length - 1, i + d)); paint(); };
  const cur = () => rows()[i] || null;

  /* Ένα παράθυρο, ένας διάλογος ή ένα πεδίο κειμένου έχουν ΠΑΝΤΑ προτεραιότητα. */
  const blocked = () => {
    const vis = el => el && el.offsetParent !== null;
    if (Array.from(document.querySelectorAll('.ovl, .drawer, #miniMenu')).some(vis)) { return true; }
    const a = document.activeElement;
    return !!(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable));
  };
  const onKey = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || blocked()) { return; }
    const k = e.key;
    if (k === 'j' || k === 'ArrowDown') { e.preventDefault(); move(1); return; }
    if (k === 'k' || k === 'ArrowUp') { e.preventDefault(); move(-1); return; }
    if (k === 'Escape' && i >= 0) { e.preventDefault(); i = -1; paint(); return; }
    /* Το «?» έρχεται αλλιώς ανά διάταξη πληκτρολογίου — δεχόμαστε και το Shift+/ . */
    if (k === '?' || (e.shiftKey && (k === '/' || e.code === 'Slash'))) { e.preventDefault(); cnpKeyHelp(opts.help || []); return; }
    /* Πλήκτρα που ΔΕΝ χρειάζονται γραμμή (π.χ. «n» = πήγαινε στο επόμενο) πρέπει να
       δουλεύουν και πριν κουνηθεί ο δρομέας — αλλιώς ο χρήστης πρέπει πρώτα να πατήσει j. */
    const gk = (opts.globalKeys || {})[k];
    if (gk) { e.preventDefault(); gk(); return; }
    const el = cur();
    if (!el) { return; }
    if (k === 'Enter') { e.preventDefault(); (keys.Enter || (x => x.click()))(el); return; }
    const fn = keys[k] || keys[k.toLowerCase()];
    if (fn) { e.preventDefault(); fn(el); }
  };
  document.addEventListener('keydown', onKey, true);
  paint();
  CNP_KB = {destroy() { document.removeEventListener('keydown', onKey, true);
    document.querySelectorAll('.kb-cur').forEach(el => el.classList.remove('kb-cur'));
    if (CNP_KB === this) { CNP_KB = null; } },
    get index() { return i; }};
  return CNP_KB;
}

/** Το «?» — ο μόνος τρόπος να μάθει κανείς ότι υπάρχουν συντομεύσεις. */
function cnpKeyHelp(list) {
  if (document.getElementById('kbHelp')) { return; }
  const ovl = document.createElement('div');
  ovl.className = 'ovl ovl-keep show'; ovl.id = 'kbHelp'; ovl.style.zIndex = cnpTopZ() + 10;
  const base = [['j / ↓', 'επόμενη γραμμή'], ['k / ↑', 'προηγούμενη'], ['Enter', 'άνοιξε']];
  ovl.innerHTML = `<div class="pal-box" style="width:min(420px,92vw);margin:16vh auto 0;padding:20px 22px">
    <b style="font-size:15px;color:var(--ink)">Συντομεύσεις πληκτρολογίου</b>
    <div class="kbh">${base.concat(list).map(([k, v]) =>
      `<div class="kbh-r"><kbd>${esc(k)}</kbd><span>${esc(v)}</span></div>`).join('')}
      <div class="kbh-r"><kbd>Esc</kbd><span>καθάρισε τον δρομέα</span></div>
      <div class="kbh-r"><kbd>Ctrl K</kbd><span>αναζήτηση & ενέργειες</span></div></div>
    <div style="text-align:right;margin-top:14px"><button class="btn btn-sm btn-p" id="kbhX">Εντάξει</button></div></div>`;
  document.body.appendChild(ovl);
  const close = () => { ovl.remove(); document.removeEventListener('keydown', onK, true); };
  /* Κλείνει ΜΟΝΟ με Esc, κουμπί ή κλικ έξω. Με «?» θα έκλεινε από το ίδιο πάτημα που
     το άνοιξε, σε διατάξεις όπου το πλήκτρο στέλνει δεύτερο συμβάν. */
  const onK = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  setTimeout(() => document.addEventListener('keydown', onK, true), 0);
  ovl.onclick = e => { if (e.target === ovl) { close(); } };
  ovl.querySelector('#kbhX').onclick = close;
}

/* ═════════ ✉ Γρήγορη απάντηση χωρίς να φύγεις από τη «Μέρα μου» (22/9/2026) ═════════
   Η «Μέρα μου» γίνεται ο χώρος εργασίας: ό,τι πιάνεις ανοίγει ΠΑΝΩ της, δεν σε πετάει
   αλλού. Εδώ ζει το 80% της καθημερινής δουλειάς σε ticket ή αίτημα — διάβασε το νήμα,
   απάντησε, κλείσ' το. Ό,τι θέλει περισσότερα (κατηγορία, remote, προτάσεις, συνημμένα)
   ζει στην πλήρη οθόνη, με το «Άνοιξε ολόκληρο» ένα κλικ μακριά: δεν αντιγράφουμε το
   Inbox εδώ, θα ήταν δύο υλοποιήσεις της ίδιας οθόνης που θα ξεσυγχρονίζονταν. */
function qrShell(title) {
  const ovl = document.createElement('div');
  ovl.className = 'ovl ovl-keep show';
  ovl.style.zIndex = cnpTopZ() + 10;
  ovl.innerHTML = `<div class="pal-box qr-box"><div style="padding:22px"><div class="skel" style="height:180px"></div></div></div>`;
  document.body.appendChild(ovl);
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const close = () => { ovl.remove(); document.removeEventListener('keydown', onKey); };
  document.addEventListener('keydown', onKey);
  ovl.onclick = e => { if (e.target === ovl) { close(); } };
  return {ovl, box: ovl.querySelector('.qr-box'), close};
}

/** 🎫 Ticket: το νήμα και το πεδίο απάντησης, πάνω στην οθόνη που ήσουν. */
async function openTicketQuick(id, after) {
  const {box, close} = qrShell();
  const d = await api('ticket&id=' + id).catch(e => ({err: e.message}));
  if (!d || d.err) { box.innerHTML = `<div style="padding:24px" class="mut">${esc((d && d.err) || 'Δεν έχεις πρόσβαση σε αυτό το ticket.')}</div>`; return; }
  const t = d.ticket;
  const md = window.CNP.mdToHtml || (x => esc(x || ''));
  const msgs = (d.conv || []).slice(-6);
  const canReply = S.boot.me.canReply;
  const open = t.status !== 'Closed';
  box.innerHTML = `
  <div class="qr-h">
    <span class="qr-ic">${I.ticket}</span>
    <div class="qr-hn"><b>#${esc(t.tid)} — ${esc(t.title)}</b>
      <span class="mut">${esc(t.client || '')}${t.status ? ' · ' + esc(t.status) : ''}${t.slaDue ? ' · SLA ' + esc(tShort(t.slaDue)) : ''}</span></div>
    <button class="btn btn-sm btn-o" id="qrFull" title="Όλα τα εργαλεία: κατηγορία, remote, συνημμένα, προτάσεις">Άνοιξε ολόκληρο →</button>
    <button class="btn btn-sm btn-o qr-x" title="Κλείσιμο">✕</button></div>
  <div class="qr-body" id="qrBody">
    ${(d.conv || []).length > msgs.length ? `<div class="qr-more">δείχνονται τα τελευταία ${msgs.length} από ${d.conv.length} μηνύματα</div>` : ''}
    ${msgs.map(m => `<div class="qr-m${m.admin ? ' me' : ''}">
      <div class="qr-m-h">${esc(m.by || '—')}${m.admin ? ' <span class="pill pill-info" style="font-size:9px">team</span>' : ''}
        <span class="mut">${esc(tShort(m.at))}</span></div>
      <div class="qr-m-b md">${md(m.body)}</div></div>`).join('') || '<div class="mut" style="padding:10px">Καμία συνομιλία ακόμη.</div>'}
  </div>
  ${canReply ? `<div class="qr-a">
    <textarea class="inp" id="qrTxt" rows="3" placeholder="Γράψε την απάντηση στον πελάτη…  (Ctrl+Enter στέλνει)"></textarea>
    <div class="qr-btns">
      <label class="mut qr-lbl" title="Η απάντηση φεύγει ως «Support Team» — εσωτερικά καταγράφεται ποιος έγραψε"><input type="checkbox" id="qrAlias"> ως Support Team</label>
      <span style="flex:1"></span>
      ${open ? '<button class="btn btn-sm btn-o" id="qrSendClose">Απάντηση & κλείσιμο</button>' : ''}
      <button class="btn btn-sm btn-p" id="qrSend">${I.send} Απάντηση</button></div></div>`
    : '<div class="qr-a mut" style="font-size:12.5px">Δεν έχεις δικαίωμα απάντησης σε πελάτη — χρησιμοποίησε εσωτερική σημείωση από την πλήρη οθόνη.</div>'}`;

  const bd = box.querySelector('#qrBody'); if (bd) { bd.scrollTop = bd.scrollHeight; }
  box.querySelector('.qr-x').onclick = close;
  box.querySelector('#qrFull').onclick = () => { close(); go('inbox', id); };
  const tx = box.querySelector('#qrTxt');
  const send = async closeIt => {
    const body = (tx.value || '').trim();
    if (!body) { tx.focus(); return; }
    const pl = {ticket: id, body, alias: box.querySelector('#qrAlias') && box.querySelector('#qrAlias').checked ? 1 : 0};
    if (closeIt) { pl.status = 'Closed'; }
    const r = await api('ticket_reply', pl).catch(e => ({err: e.message}));
    if (r && r.err) { toast(r.err, true); return; }
    toast(closeIt ? '✔ Απαντήθηκε και έκλεισε' : '✔ Στάλθηκε');
    close();
    if (after) { after(); }
  };
  if (tx) {
    tx.focus();
    tx.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(false); } };
  }
  { const b = box.querySelector('#qrSend'); if (b) { b.onclick = () => send(false); } }
  { const b = box.querySelector('#qrSendClose'); if (b) { b.onclick = () => send(true); } }
}

/** ❓ Αίτημα («σε ζητούν»): το ζητούμενο, το νήμα, η απάντηση — επί τόπου. */
async function openRequestQuick(id, after) {
  const {box, close} = qrShell();
  const d = await api('request_get&id=' + id).catch(e => ({err: e.message}));
  if (!d || d.err) { box.innerHTML = `<div style="padding:24px" class="mut">${esc((d && d.err) || 'Δεν βρέθηκε το αίτημα.')}</div>`; return; }
  const q = d.req;
  const canReply = q.forMe || q.mine;
  let tk = d.task;   // πού βρίσκεται ΤΩΡΑ η εργασία (μπάλα/κατάσταση) — ανανεώνεται αθόρυβα
  const tkStrip = x => x ? `<span class="mut">Εργασία #${x.id}:</span>
      <span class="ball${x.ball === S.boot.me.id ? ' me' : ''}" title="Ποιος την έχει τώρα">⚡ ${esc(x.ball ? (x.ball === S.boot.me.id ? 'εσύ' : x.ballName) : 'κανείς')}</span>
      ${stPill(x.status)}
      ${x.myTimer ? '<span class="tk-run" title="Τρέχει το χρονόμετρό σου εδώ — σταματά με την απάντηση">▶ ο χρόνος σου</span>' : ''}
      <span class="qr-chg" id="qrChg" hidden></span>` : '';
  box.innerHTML = `
  <div class="qr-h">
    <span class="qr-ic">${esc(q.icon)}</span>
    <div class="qr-hn"><b>${esc(q.kindLbl)} — ${esc(q.forMe ? q.from : 'προς ' + q.to)}</b>
      <span class="mut">${esc(tShort(q.at))}${q.taskTitle ? ' · #' + q.taskId + ' ' + esc(q.taskTitle) : ''}${q.projectName ? ' · ' + esc(q.projectName) : ''}</span></div>
    ${q.status === 'done' ? '<span class="pill pill-ok">τακτοποιήθηκε</span>' : '<span class="pill pill-warn">ανοιχτό</span>'}
    <button class="btn btn-sm btn-o qr-x" title="Κλείσιμο">✕</button></div>
  <div class="qr-body" id="qrBody">
    <div class="qr-q">${esc(q.message)}</div>
    ${(d.msgs || []).map(m => `<div class="qr-m${m.mine ? ' me' : ''}">
      <div class="qr-m-h">${esc(m.byName)}<span class="mut">${esc(tShort(m.at))}</span></div>
      <div class="qr-m-b">${esc(m.body)}</div></div>`).join('')}
  </div>
  ${tk ? `<div class="qr-task" id="qrTask0">${tkStrip(tk)}</div>` : ''}
  ${canReply ? `<div class="qr-a">
    <textarea class="inp" id="qrTxt" rows="3" placeholder="Γράψε την απάντησή σου…  (Ctrl+Enter στέλνει)"></textarea>
    ${tk && (tk.canBall || tk.canWrite) && !tk.done && q.forMe ? `<div class="qr-sel" id="qrSel">${cnpReplySelects(tk.ball, tk.status, 'qr', !!tk.canWrite)}</div>` : ''}
    <div class="qr-btns">
      ${q.forMe && q.status === 'open' ? '<label class="mut qr-lbl"><input type="checkbox" id="qrKeep"> κράτα το ανοιχτό</label>' : ''}
      <span style="flex:1"></span>
      ${q.taskId ? `<button class="btn btn-sm btn-o" id="qrTask">Άνοιξε την εργασία</button>` : ''}
      ${q.status === 'open' ? '<button class="btn btn-sm btn-o" id="qrDone">✓ Τακτοποιήθηκε</button>' : ''}
      <button class="btn btn-sm btn-p" id="qrSend">${I.send} Απάντηση</button></div></div>` : ''}`;

  const bd = box.querySelector('#qrBody'); if (bd) { bd.scrollTop = bd.scrollHeight; }
  box.querySelector('.qr-x').onclick = close;
  const tx = box.querySelector('#qrTxt');
  /* Αθόρυβη ανανέωση της κατάστασης της εργασίας όσο γράφεις: το κείμενο δεν αγγίζεται·
     αν άλλαξε από άλλον, φαίνεται διακριτικά και οι επιλογές προσαρμόζονται. */
  let qrPoll = null;
  if (tk) {
    qrPoll = setInterval(async () => {
      if (!document.body.contains(box)) { clearInterval(qrPoll); return; }
      if (document.hidden) { return; }
      const nd = await api('request_get&id=' + id).catch(() => null);
      if (!nd || !nd.task || nd.task.ver === tk.ver) { return; }
      const old = tk; tk = nd.task;
      const stripEl = box.querySelector('#qrTask0'); if (stripEl) { stripEl.innerHTML = tkStrip(tk); }
      const chg = box.querySelector('#qrChg');
      if (chg) {
        const what = [];
        if (old.ball !== tk.ball) { what.push('μπάλα → ' + (tk.ballName || 'κανείς')); }
        if (old.status !== tk.status) { what.push('κατάσταση → ' + tk.statusTitle); }
        chg.hidden = !what.length; chg.textContent = what.length ? '⟳ Άλλαξε μόλις: ' + what.join(' · ') : '';
      }
      const selBox = box.querySelector('#qrSel');
      if (selBox) {
        const bv = (box.querySelector('#qrBall') || {}).value || '', sv = (box.querySelector('#qrSt') || {}).value || '';
        selBox.innerHTML = cnpReplySelects(tk.ball, tk.status, 'qr', !!tk.canWrite);
        const nb = box.querySelector('#qrBall'), ns = box.querySelector('#qrSt');
        if (nb && [...nb.options].some(o => o.value === bv)) { nb.value = bv; }
        if (ns && [...ns.options].some(o => o.value === sv)) { ns.value = sv; }
      }
    }, 12000);
  }
  const send = async () => {
    const body = (tx.value || '').trim();
    if (!body) { tx.focus(); return; }
    const keep = box.querySelector('#qrKeep');
    const ballV = +((box.querySelector('#qrBall') || {}).value || 0), stV = +((box.querySelector('#qrSt') || {}).value || 0);
    /* Απάντηση σε αναφορά για εργασία = τελείωσα ό,τι μου ζητήθηκε: σταματά ο δικός μου χρόνος εκεί. */
    const rr = await cnpTaskReply(q.id, {id: q.id, body, keepOpen: keep && keep.checked ? 1 : 0,
      ball: ballV, status: stV, stop: tk && q.forMe ? 1 : 0}, 'help_reply');
    if (!rr.ok) { if (!rr.cancelled) { toast(rr.error || 'Δεν στάλθηκε', true); } return; }
    const tr = rr.res && rr.res.task;
    const bits = [];
    if (ballV) { bits.push('μπάλα → ' + (ballV === S.boot.me.id ? 'εσένα' : adminName(ballV))); }
    if (stV) { bits.push('κατάσταση → ' + (statusOf(stV) || {}).title); }
    const stp = tr && (tr.ballStopped || tr.timerStopped);
    if (stp) { bits.push('ο χρόνος σου σταμάτησε (' + fmtMin(stp.mins) + ')'); }
    toast('✔ Στάλθηκε' + (bits.length ? ' · ' + bits.join(' · ') : ''));
    clearInterval(qrPoll); close(); if (after) { after(); }
  };
  if (tx) { tx.focus(); tx.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } }; }
  { const b = box.querySelector('#qrSend'); if (b) { b.onclick = send; } }
  { const b = box.querySelector('#qrTask'); if (b) { b.onclick = () => { close(); openTask(q.taskId); }; } }
  { const b = box.querySelector('#qrDone'); if (b) { b.onclick = async () => {
      await api('help_done', {id: q.id}).catch(() => {});
      toast('Τακτοποιήθηκε'); close(); if (after) { after(); } }; } }
}

/* ═════════ 👤 Η μέρα ενός ανθρώπου — pop-up απόφασης (22/9/2026) ═════════
   Ανοίγει από τον κύκλο της μπάρας παρουσίας. Μία οθόνη, χωρίς πλοήγηση:
   τι κάνει τώρα, πώς πάει η μέρα του, τι κρατάει ανοιχτό και τι μπορείς να κάνεις
   γι' αυτό επί τόπου. Ο καταγεγραμμένος χρόνος μπαίνει ΔΙΠΛΑ στον συνδεδεμένο:
   μόνος του δεν ξεχωρίζει «δεν δούλεψε» από «δούλεψε χωρίς να πατήσει χρονόμετρο». */
async function openTeamPulse(id) {
  const ovl = document.createElement('div');
  ovl.className = 'ovl ovl-keep show';
  ovl.style.zIndex = cnpTopZ() + 10;
  ovl.innerHTML = '<div class="pal-box tp-box"><div class="tp-load"><div class="skel" style="height:180px"></div></div></div>';
  document.body.appendChild(ovl);
  const close = () => { ovl.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey);
  ovl.onclick = e => { if (e.target === ovl) { close(); } };

  const d = await api('team_pulse&id=' + id).catch(e => ({err: e.message}));
  const box = ovl.querySelector('.tp-box');
  if (!d || d.err) { box.innerHTML = `<div style="padding:24px"><div class="mut">${esc((d && d.err) || 'Δεν φόρτωσε.')}</div></div>`; return; }

  const w = d.who, t = d.today, l = d.load, wk = d.week;
  const hmm = at => at ? new Date(String(at).replace(' ', 'T')).toLocaleTimeString('el-GR', {hour: '2-digit', minute: '2-digit', hour12: false}) : '—';
  /* Καταγραφή = πόσο από τον χρόνο που ήταν μέσα έχει χρονόμετρο από πίσω —
     μετράει ΤΗΝ ΚΑΤΑΓΡΑΦΗ, όχι την αξία της δουλειάς. Κάτω από 30' παρουσία δεν λέει τίποτα. */
  /* ΚΑΛΥΨΗ = καταγραφή + ΤΗΛΕΦΩΝΟ, πάνω στον χρόνο μέσα στο εργαλείο.
     Ο χρόνος ομιλίας είναι δουλειά που κανένα χρονόμετρο δεν πιάνει — κανείς
     δεν σταματά να πατήσει «έναρξη» επειδή χτύπησε το τηλέφωνο. Χωρίς αυτόν,
     όποιος σηκώνει τα τηλέφωνα φαινόταν να μην καταγράφει τίποτα. */
  const acc = (t.logged || 0) + (t.phone || 0);
  const cap = t.conn >= 30 ? Math.min(100, Math.round(acc / t.conn * 100)) : null;
  const capC = cap === null ? 'var(--mut)' : cap >= 70 ? 'var(--ok)' : cap >= 40 ? 'var(--warn)' : 'var(--bad)';
  const kpi = (n, lbl, col, tip) => ({n, label: lbl, color: col, tip});
  const taskLine = x => `<div class="tp-row" data-tptask="${x.id}">
    <span class="dot" style="background:${esc(x.pcolor)}"></span>
    <span class="tp-t"><b>${esc(x.title)}</b><span class="mut"> · ${esc(x.pname || 'Χωρίς έργο')}</span></span>
    ${x.due ? `<span class="pill ${x.late ? 'pill-bad' : 'pill-mut'}">${esc(dShort(x.due))}</span>` : '<span class="pill pill-warn">χωρίς ημ/νία</span>'}</div>`;

  box.innerHTML = `
  <div class="tp-h">
    <span class="act-ava tp-av" style="--sc:${esc(w.color)}">${esc(w.ini)}</span>
    <div class="tp-hn"><b>${esc(w.name)}${w.lead ? ' <i class="tm-lead" title="Επικεφαλής ομάδας">★</i>' : ''}</b>
      <span class="mut">${esc([w.team, w.role].filter(Boolean).join(' · ') || '—')}</span>
      <span class="tp-st" style="color:${esc(w.color)}">● ${esc(w.label)}${w.hint ? ' · ' + esc(w.hint) : ''}${t.since ? ' · μέσα από ' + hmm(t.since) : ''}</span></div>
    <button class="btn btn-sm btn-o tp-x" title="Κλείσιμο">✕</button></div>

  <div class="tp-now ${d.now ? 'live' : 'idle'}">
    ${d.now ? `<span class="tp-now-k">▶ Τώρα</span><b data-tptask="${d.now.id}">${esc(d.now.title)}</b><span class="tp-now-e">${esc(fmtMin(d.now.mins))}</span>`
      : `<span class="tp-now-k">Δεν τρέχει χρονόμετρο</span><span class="mut">${
        t.logged ? 'έχει καταγράψει ' + esc(fmtMin(t.logged)) + ' σήμερα' : 'καμία καταγραφή χρόνου σήμερα'
        }${t.phone ? ' · ' + esc(fmtMin(t.phone)) + ' στο τηλέφωνο' : ''}</span>`}</div>

  <div class="tp-kwrap">${cnpKpis([
    kpi(esc(fmtMin(t.logged)), 'καταγεγραμμένος<br>χρόνος', null, 'Όσο χρόνο έχει χρεώσει σε εργασίες σήμερα'),
    kpi(esc(fmtMin(t.phone || 0)), 'στο<br>τηλέφωνο', (t.phone ? 'var(--brand)' : null),
      'Χρόνος ΟΜΙΛΙΑΣ από το τηλεφωνικό κέντρο — χωρίς κουδούνισμα και αναμονή. Μετριέται μόνος του.'),
    kpi(esc(fmtMin(t.conn)), 'μέσα στο<br>εργαλείο', null, 'Από την πρώτη ως την τελευταία κίνηση σήμερα'),
    kpi(cap === null ? '—' : cap + '%', 'καλυμμένος<br>χρόνος', capC,
      'Καταγεγραμμένος χρόνος ΚΑΙ ομιλία στο τηλέφωνο, πάνω στον χρόνο που ήταν μέσα. Μετράει τι είναι εξηγημένο, όχι την αξία της δουλειάς.'),
    kpi(t.done, 'ολοκληρώθηκαν<br>σήμερα', t.done ? 'var(--ok)' : null, 'Εργασίες που έκλεισε σήμερα')])}</div>

  <div class="tp-sec"><div class="tp-lbl">Η εβδομάδα — ${esc(fmtMin(wk.logged))} καταγραφή${
      wk.phone ? ' · <span class="tp-ph">' + esc(fmtMin(wk.phone)) + ' στο τηλέφωνο</span>' : ''
    } · ${wk.done} ${wk.done === 1 ? 'ολοκλήρωση' : 'ολοκληρώσεις'}</div>
    ${cnpSpark(wk.days.map(x => ({...x, mins: (x.mins || 0) + (x.phone || 0)})))}
    ${wk.phone ? '<div class="mut" style="font-size:11px;margin-top:4px">Οι στήλες δείχνουν καταγραφή <b>και</b> ομιλία μαζί.</div>' : ''}</div>

  <div class="tp-sec"><div class="tp-lbl">Τι κρατάει ανοιχτό</div>
    <div class="tp-chips">
      <span class="pill pill-mut">${l.open} ανοιχτές</span>
      ${l.overdue ? `<span class="pill pill-bad">${l.overdue} εκπρόθεσμες</span>` : ''}
      ${l.dueToday ? `<span class="pill pill-warn">${l.dueToday} λήγουν σήμερα</span>` : ''}
      ${l.ball ? `<span class="pill pill-info">${l.ball} με τη μπάλα</span>` : ''}
      ${l.noEstimate ? `<span class="pill pill-mut" title="Χωρίς εκτίμηση δεν μπορείς να προβλέψεις τη μέρα του">${l.noEstimate} χωρίς εκτίμηση</span>` : ''}
    </div>
    ${(l.tasks || []).length ? `<div class="tp-list">${l.tasks.map(taskLine).join('')}</div>` : '<div class="mut" style="padding:8px 2px;font-size:12.5px">Καμία ανοιχτή εργασία.</div>'}</div>

  ${(t.events || []).length ? `<div class="tp-sec"><div class="tp-lbl">Το πρόγραμμα του σήμερα${t.meetMins ? ' — ' + esc(fmtMin(t.meetMins)) + ' σε συσκέψεις' : ''}</div>
    <div class="tp-list">${t.events.map(e => `<div class="tp-row${e.now ? ' now' : ''}">
      <span class="tp-time">${e.allDay ? 'όλη μέρα' : hmm(e.start) + '–' + hmm(e.end)}</span>
      <span class="tp-t"><b>${esc(e.title)}</b></span>
      ${e.now ? '<span class="pill pill-ok">τώρα</span>' : ''}</div>`).join('')}</div></div>` : ''}

  ${(l.tickets || []).length ? `<div class="tp-sec"><div class="tp-lbl">Tickets που τον περιμένουν</div>
    <div class="tp-list">${l.tickets.map(k => `<div class="tp-row" data-tptk="${k.id}">
      <span class="tp-t"><b>#${esc(k.tid)} ${esc(k.title)}</b><span class="mut"> · ${esc(k.status)}</span></span>
      ${k.days !== null ? `<span class="pill ${k.days >= 2 ? 'pill-warn' : 'pill-mut'}">${k.days} ημ.</span>` : ''}</div>`).join('')}</div></div>` : ''}

  ${(t.doneList || []).length ? `<div class="tp-sec"><div class="tp-lbl">Έκλεισε σήμερα</div>
    <div class="tp-list">${t.doneList.map(x => `<div class="tp-row done" data-tptask="${x.id}"><span class="tp-t">✔ ${esc(x.title)}</span></div>`).join('')}</div></div>` : ''}

  <div class="tp-a">
    ${d.canAsk ? '<button class="btn btn-sm btn-p" id="tpAsk">Ρώτα τι γίνεται</button>' : ''}
    <button class="btn btn-sm btn-o" id="tpChat">Μήνυμα</button>
    <span style="flex:1"></span>
    <button class="btn btn-sm btn-o" id="tpAct">Δραστηριότητα →</button></div>`;

  box.querySelector('.tp-x').onclick = close;
  box.querySelectorAll('[data-tptask]').forEach(r => r.onclick = () => { close(); openTask(+r.dataset.tptask); });
  box.querySelectorAll('[data-tptk]').forEach(r => r.onclick = () => { close(); openTicketQuick(+r.dataset.tptk); });
  { const b = box.querySelector('#tpChat'); if (b) { b.onclick = () => { close(); go('chat'); }; } }
  { const b = box.querySelector('#tpAct'); if (b) { b.onclick = () => { close(); go('activity'); }; } }
  { const b = box.querySelector('#tpAsk'); if (b) { b.onclick = async () => {
      const msg = await cnpDialog({title: 'Ρώτα τον ' + String(w.name).split(' ')[0],
        body: 'Θα το δει στα «σε ζητούν» και η απάντησή του έρχεται πίσω στα αιτήματα.',
        input: 'Πώς πάει η μέρα σου; Χρειάζεσαι κάτι;', rows: 3, max: 400, ok: 'Στείλε', cancel: 'Άκυρο'});
      if (msg === null || msg === false || !String(msg).trim()) { return; }
      const r = await api('team_ask', {id: w.id, message: String(msg).trim()}).catch(e => ({err: e.message}));
      if (r && r.err) { toast(r.err, true); return; }
      toast('Η ερώτηση στάλθηκε'); close();
    }; } }
}

window.CNP = {S, api, esc, cnpUiGet, cnpUiSet, cnpUiObj, cnpHttpUrl, cnpTopZ, cnpNavGuard, cnpFeedBadge, cnpReRender, stPick, cnpPushState, cnpPushEnable, cnpMatch, cnpFold, cnpCombo, cnpViewFile, cnpRenderPins, cnpMoveTask, cnpMoveToProject, cnpSaveTaskAsk, cnpTypeIcon, cnpPrioIcon, CNP_TYPE_ICONS, CNP_PRIO, cnpPrio, cnpPrioName, cnpPrioColor, cnpPrioOpts, timeInput, cnpTimeNorm, cnpBalanced, billingQueue, palette: cnpPalette, cnpDenied, cnpCan, sideTipHide, askDone, dFull, cnpSetDate, suStat, rteHtml, rteVal, fmtMin, fmtEur, dShort, tShort, today, toast, setTop, go, crmTabs, openLead, cnpConfirm, cnpPrompt, cnpDialog, cnpChoice, startRemote,
  adminName, adminIni, statusOf, stPill, stDot, doneStatus, typeOf, dnd, I, openTask, closeDrawer, updateBell, miniMenu,
  statusPicker, setStatusUI, CNP_ST, cnpStDef, meetPop, timerCheckPop, openTeamPulse, cnpRefreshProjects,
  cnpKpis, cnpSpark, cnpPeopleBar, cnpDayStrip, cnpWireDash, cnpLastLbl,
  openTicketQuick, openRequestQuick, cnpKeyNav, cnpKeyHelp, mydLayoutDialog,
  cnpMsgHtml, cnpWireMsgLinks, cnpSearch, cnpSkel,
  fChip, fSel, fBool, fOne, fAdd, fWire, cnpIsMine, cnpHolder, chatBeep, cnpPut, cnpMorph, cnpSilentRefresh, $, $$};

/* ───────── init ───────── */
(async function init() {
  try {
    S.boot = await api('boot');
    // γλώσσα από το προφίλ του χρήστη (ισχύει σε κάθε συσκευή)
    if (window.CNP_I18N && S.boot.me && S.boot.me.lang && S.boot.me.lang !== window.CNP_I18N.get()) {
      window.CNP_I18N.set(S.boot.me.lang);   // αποθηκεύει + reload μία φορά
      return;
    }
  } catch (e) {
    $('#app').innerHTML = '<div class="boot"><div class="boot-logo">P</div><div class="boot-txt">Σύνδεση…</div></div>';
    return;
  }
  /* Ήρθες από ΕΙΔΟΠΟΙΗΣΗ (?n=1, νέα καρτέλα του service worker): μόνο η εργασία — κανένα
     αναδυόμενο της αρχικής, καμία ερώτηση χρονομέτρου (23/10/2026). */
  const fromPush = new URLSearchParams(location.search).get('n') === '1';
  if (fromPush) { window._cnpQuiet = true; try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { } }
  renderShell();
  /* Η παράμετρος ΔΕΝ είναι πάντα αριθμός: η «Κίνηση πελάτη» λέει αν μιλάμε για
     πελάτη WHMCS ή για καρτέλα καταλόγου (c212 / b447). Με μόνο ψηφία, ο
     σύνδεσμος έχανε το όρισμα και άνοιγε άδεια οθόνη. */
  /* Οι οθόνες ζουν σε ΞΕΧΩΡΙΣΤΑ modules: αν το boot προλάβει το τελευταίο, ο σύνδεσμος θα έπεφτε
     σε «δεν υπάρχει» ενώ η οθόνη απλώς δεν έχει φορτώσει ακόμη (05/11/2026). */
  if (document.readyState === 'loading') { await new Promise(res => document.addEventListener('DOMContentLoaded', res, {once: true})); }
  const m = location.hash.match(/^#\/(\w+)(?:\/([\w-]+))?/);
  if (m && m[1] === 'task' && m[2]) {          // deep-link από email/παλιά URLs
    const em0 = location.hash.match(/\/e\/(\d+)/);   // …/e/45 = συγκεκριμένη ενέργεια
    go('myday');
    openTask(+m[2], em0 ? +em0[1] : 0, fromPush ? {fromPush: true} : undefined);
  } else {
    go(m ? m[1] : 'myday', m ? m[2] : undefined);
  }
  window.addEventListener('hashchange', () => {
    const h = location.hash.match(/^#\/(\w+)(?:\/([\w-]+))?/);
    if (!h) { return; }
    /* «task» δεν είναι οθόνη — είναι καρτέλα. Χωρίς αυτό, ένα #/task/119 από
       ειδοποίηση ή μήνυμα δεν άνοιγε τίποτα μέχρι να κάνεις refresh. */
    if (h[1] === 'task' && h[2]) { const em1 = location.hash.match(/\/e\/(\d+)/); openTask(+h[2], em1 ? +em1[1] : 0); return; }
    /* Και ίδια οθόνη με άλλο id είναι νέα πλοήγηση (πελάτης → έργο → τμήμα). */
    if (h[1] !== S.view || (h[2] || '') !== (S.viewArg || '')) {
      /* Πλοήγηση σε άλλη οθόνη (π.χ. tab bar στο κινητό) ενώ είναι ανοιχτή καρτέλα χωρίς αλλαγές:
         η καρτέλα κλείνει — αλλιώς έμενε πάνω από τη νέα οθόνη. Με αλλαγές μένει, να μη χαθούν. */
      const od = document.querySelector('.drawer.show');
      /* η καρτέλα εργασίας κρατά τα πρόχειρά της στο κλείσιμο — κλείνει κι αυτή */
      if (od && od.dataset.fresh !== '1' && (od.dataset.dirty !== '1' || (od.classList.contains('tk-modal') && od.dataset.formDirty !== '1'))) { closeDrawer(); }
      go(h[1], h[2]);
    }
  });
  document.getElementById('remoteChip').onclick = stopRemote;
  remoteRefresh();
  // Web Push: αν έχει ήδη δοθεί άδεια, ξανα-συγχρόνισε τη συνδρομή αυτής της συσκευής
  cnpPushInit();
  setTimeout(cnpPushPrompt, 5000);   // μία ήπια ερώτηση για ειδοποιήσεις Windows (όχι στο πρώτο δευτερόλεπτο)
  // tap σε push → πλοήγηση μέσα στην ήδη ανοιχτή εφαρμογή
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', e => {
      if (e.data && e.data.type === 'cnp-nav' && e.data.url) {
        const h = String(e.data.url).split('#')[1];
        if (h) { location.hash = h.startsWith('/') ? h : '/' + h; }
        try { window.focus(); } catch (x) {}
      }
    });
  }
  /* 🔄 Αυτόματος έλεγχος έκδοσης: όταν γίνει deploy νεότερο app, ο browser το
     καταλαβαίνει μόνος του και φορτώνει το φρέσκο — τέλος στα «βλέπω ακόμη το
     παλιό» λόγω cache. Δεν διακόπτουμε τον χρήστη ενώ γράφει ή με ανοιχτό πάνελ. */
  let cnpNewBuild = false;
  const cnpUpdBanner = window.cnpUpdBanner = () => {
    if (document.getElementById('cnpUpd')) { return; }
    const b = document.createElement('div');
    b.id = 'cnpUpd';
    b.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:99999;'
      + 'background:#131e33;color:#fff;padding:10px 15px;border-radius:12px;font-size:13px;font-weight:600;'
      + 'box-shadow:0 12px 34px rgba(0,0,0,.4);display:flex;gap:11px;align-items:center';
    const btn = document.createElement('button');
    btn.textContent = 'Ανανέωση τώρα';
    btn.style.cssText = 'background:#0090dd;color:#fff;border:0;border-radius:8px;padding:6px 12px;'
      + 'font-weight:700;cursor:pointer;font-size:12.5px';
    btn.onclick = () => location.reload();
    b.append(document.createTextNode('🔄 Νέα έκδοση διαθέσιμη '), btn);
    document.body.appendChild(b);
  };
  /* (23/10/2026) ΠΟΤΕ αυτόματη ανανέωση σελίδας: μόνο η κάρτα «Νέα έκδοση», και ανανεώνει ο
     ΧΡΗΣΤΗΣ όταν θέλει. Τα δεδομένα ενημερώνονται ήδη αθόρυβα — η σελίδα δεν χρειάζεται reload. */
  const cnpMaybeReload = () => { cnpUpdBanner(); };
  window.addEventListener('focus', () => { if (cnpNewBuild) { cnpMaybeReload(); } });
  // realtime: version polling ανά 12" → σιωπηλό refresh όταν αλλάξει κάτι από συναδέλφους
  let lastV = null;
  /* (16/10/2026) Ο σφυγμός είναι πια ΠΡΟΣΑΡΜΟΣΤΙΚΟΣ: 12″ με την καρτέλα ορατή, 60″ κρυφή (μόνο
     παρουσία — καμία ανανέωση οθόνης), αμέσως όταν ξαναγυρίσεις, και σε σφάλμα αραιώνει
     (24″, 48″… ως 2΄) κρατώντας στην οθόνη τα τελευταία καλά δεδομένα. */
  const cnpTick = async () => {
    try {
      const d = await api('version' + (window._cnpChatSeen ? '&chatSince=' + window._cnpChatSeen : ''));
      window._cnpTickErr = 0;
      cnpDrawerLive();
      updateBell(d.unread + (d.pending || 0));
      /* το chip «σε ζητούν» ακολουθεί ζωντανά, χωρίς να ξαναφορτώνει όλα τα stats */
      { const nc = document.querySelector('#topPulse [data-pgo="needs"]');
        if (nc) { const n = d.pending || 0; nc.querySelector('.n').textContent = n; nc.classList.toggle('hot', n > 0); nc.classList.toggle('zero', !n); } }
      /* Μήνυμα chat ενώ δουλεύεις αλλού: το καμπανάκι δεν αρκεί. Βγάζουμε
         κάρτα με τον αποστολέα και το κείμενο, με ήχο και αναβοσβήνει ο τίτλος
         της καρτέλας — ώστε να το δεις ακόμη κι αν κοιτάς άλλο παράθυρο.
         Όταν ΕΙΣΑΙ στο chat δεν χρειάζεται: το βλέπεις ήδη. */
      window._cnpChatUnreadCh = Array.isArray(d.chatNew) && d.chatNew.length ? d.chatNew[d.chatNew.length - 1].channel : '';
      if (Array.isArray(d.chatNew) && d.chatNew.length) {
        /* ΜΟΝΟ ΤΑ ΟΝΤΩΣ ΚΑΙΝΟΥΡΓΙΑ. Ο server στέλνει ό,τι δεν έχεις διαβάσει,
           άρα το ίδιο αδιάβαστο μήνυμα ξαναέρχεται σε κάθε σφυγμό. Χωρίς αυτό,
           αν έμενες στο chat σε άλλο κανάλι, θα χτυπούσε κάθε λίγα δευτερόλεπτα
           για το ίδιο πράγμα — και θα έκλεινες τον ήχο. */
        const seen = window._cnpChatSeen || 0;
        const fresh = d.chatNew.filter(m => m.id > seen);
        d.chatNew.forEach(m => { if (m.id > (window._cnpChatSeen || 0)) { window._cnpChatSeen = m.id; } });
        if (fresh.length) {
          if (S.view !== 'chat') {
            fresh.forEach(chatPop);            // κάρτα + ήχος + τίτλος που αναβοσβήνει
          } else {
            /* ΚΑΙ ΜΕΣΑ ΣΤΟ CHAT. Το ότι η οθόνη είναι ανοιχτή δεν σημαίνει ότι
               την κοιτάς — μπορεί να είσαι σε άλλο κανάλι ή σε άλλο παράθυρο.
               Κάθε κοινό chat χτυπά. Μόνο ήχος: το μήνυμα φαίνεται ήδη στη
               συζήτηση, η κάρτα θα ήταν διπλή. */
            chatBeep();
          }
        }
      }
      // Νεότερη έκδοση deployed → ανανέωση (ήπια, όταν δεν ενοχλεί).
      if (d.build && window.CNP_BUILD && d.build !== window.CNP_BUILD) { cnpNewBuild = true; }
      if (cnpNewBuild) { cnpMaybeReload(); }
      // 🆘 δυνατές εκκλήσεις βοήθειας — «κάνουν μπαμ» ό,τι κι αν κάνει ο χρήστης
      if (Array.isArray(d.alerts) && window.CNP.showHelpAlert) { d.alerts.forEach(a => window.CNP.showHelpAlert(a)); }
      // 📅 προσκλήσεις σε σύσκεψη & υπενθύμιση πριν την έναρξη
      if (Array.isArray(d.meetAlerts)) { d.meetAlerts.forEach(meetPop); }
      /* 🌞 Το καλωσόρισμα του πρωινού. Έρχεται από τον σφυγμό, ώστε όποιος μπήκε
         πριν το ωράριό του να πάρει τη μέρα του ΣΤΗΝ ΩΡΑ ΤΟΥ, χωρίς να χρειαστεί
         να ανοίξει ή να ανανεώσει κάτι. */
      if (d.greet) { cnpGreet(d.greet); }
      // ⏱ «τρέχει πολλή ώρα — ακόμα δουλεύεις;»
      if (d.myTimer) { timerCheckPop(d.myTimer); }
      /* 💬 μετρητής στην πάνω μπάρα: το chat είναι θαμμένο στο πλάι μέσα σε
         ενότητα που μπορεί να είναι κλειστή — εκεί δεν το βλέπεις ποτέ. */
      { const cb = $('#chatN');
        if (cb) {
          cb.style.display = d.chatUnread > 0 ? '' : 'none';
          cb.textContent = d.chatUnread > 99 ? '99+' : d.chatUnread;
          const btn = $('#chatBtn');
          if (btn) { btn.classList.toggle('has-new', d.chatUnread > 0); }
        } }
      // 💬 badge στο Chat nav item
      const chatItem = document.querySelector('.sitem[data-nav="chat"]');
      if (chatItem) {
        let b = chatItem.querySelector('.chat-n');
        if (d.chatUnread > 0) {
          if (!b) { b = document.createElement('span'); b.className = 'chat-n'; chatItem.appendChild(b); }
          b.textContent = d.chatUnread > 99 ? '99+' : d.chatUnread;
        } else if (b) { b.remove(); }
      }
      /* 📥 Εισερχόμενα: μετρητής στο μενού· αν άλλαξε ενώ βλέπεις τη ροή, φέρε τη νέα γραμμή. */
      if (typeof d.inboxUnread === 'number') {
        const prevN = window._cnpFeedN;
        cnpFeedBadge(d.inboxUnread);
        if (prevN !== undefined && prevN !== d.inboxUnread && S.view === 'feed' && !document.hidden) { cnpSilentRefresh(); }
      }
      if (lastV === null) { lastV = d.v; return; }
      if (d.v === lastV) return;
      /* Κρυφή καρτέλα: δεν ξαναζωγραφίζουμε — μόλις ξαναφανεί, ανανεώνεται αμέσως (βλ. visibilitychange). */
      if (document.hidden) { window._cnpStale = true; return; }
      if (await cnpSilentRefresh()) { lastV = d.v; loadTopStats(); }
    } catch (e) { window._cnpTickErr = (window._cnpTickErr || 0) + 1; }
  };
  let tickTm = 0, tickBusy = false;
  const tickPlan = ms => { clearTimeout(tickTm); tickTm = setTimeout(tickRun, ms); };
  /* Μήνυμα από άλλη καρτέλα: ΤΩΡΑ ό,τι θα έκανε ο επόμενος σφυγμός — καρτέλα εργασίας, οθόνη,
     μετρητές — αθόρυβα. Κρυφή καρτέλα: σημάδι, και ανανεώνεται μόλις ξαναφανεί. */
  window.cnpSyncNow = async () => {
    if (document.hidden) { window._cnpStale = true; tickPlan(60000); return; }
    try { await cnpDrawerLive(true); } catch (e) { }
    if (await cnpSilentRefresh()) { loadTopStats(); }
    tickPlan(400);   // σφυγμός αμέσως: σήμα Εισερχομένων, chat, καμπανάκι
  };
  const tickRun = async () => {
    if (tickBusy) { return tickPlan(2000); }
    tickBusy = true;
    try { await cnpTick(); } finally { tickBusy = false; }
    const n = window._cnpTickErr || 0;
    tickPlan(n ? Math.min(120000, 12000 * Math.pow(2, n)) : (document.hidden ? 60000 : 12000));
  };
  tickPlan(12000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { return; }
    if (window._cnpStale) { cnpSilentRefresh().then(ok => { if (ok) { window._cnpStale = false; loadTopStats(); } }); }
    tickPlan(400);                    // ξαναγύρισες → έλεγχος αμέσως
  });
  window.addEventListener('focus', () => tickPlan(400));
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') { return; }
    if (document.querySelector('.pal-box, .help-ovl, #miniMenu')) { return; }   // διάλογοι/μενού έχουν δικό τους Esc
    const fd = document.querySelector('.drawer.show');
    if (fd && fd._askClose) { fd._askClose(); return; }
    if (fd && fd.dataset.dirty === '1') { cnpAskClose(fd); return; }
    closeDrawer();
  });
})();

{
// ---------- Théorie ----------
const NAMES = ['do', 'ré', 'mi', 'fa', 'sol', 'la', 'si'];
const VF = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
const SEMI = [0, 2, 4, 5, 7, 9, 11];
const SHARPS = [3, 0, 4, 1, 5, 2, 6]; // fa do sol ré la mi si
const FLATS = [6, 2, 5, 1, 4, 0, 3];  // si mi la ré sol do fa
const KEYS = [
  [0, 'Do / la m'], [1, 'Sol / mi m'], [2, 'Ré / si m'], [3, 'La / fa♯ m'], [4, 'Mi / do♯ m'], [5, 'Si / sol♯ m'], [6, 'Fa♯ / ré♯ m'], [7, 'Do♯ / la♯ m'],
  [-1, 'Fa / ré m'], [-2, 'Si♭ / sol m'], [-3, 'Mi♭ / do m'], [-4, 'La♭ / fa m'], [-5, 'Ré♭ / si♭ m'], [-6, 'Sol♭ / mi♭ m'], [-7, 'Do♭ / la♭ m']
];
const VFKEY = { '-7': 'Cb', '-6': 'Gb', '-5': 'Db', '-4': 'Ab', '-3': 'Eb', '-2': 'Bb', '-1': 'F', 0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F#', 7: 'C#' };
const BASE = { treble: 30, bass: 18 }; // diatonique de la ligne du bas (mi4 / sol2)
const DURS = [['w', 'ronde'], ['h', 'blanche'], ['q', 'noire'], ['8', 'croche'], ['16', 'double croche']];
const DURNAME = Object.fromEntries(DURS);

const keyAlter = (sig, letter) =>
  sig > 0 && SHARPS.slice(0, sig).includes(letter) ? 1 :
  sig < 0 && FLATS.slice(0, -sig).includes(letter) ? -1 : 0;
const altWord = a => a === 1 ? ' dièse' : a === -1 ? ' bémol' : '';
const sigText = sig => sig === 0 ? 'aucune altération à la clé' :
  (sig > 0 ? `${sig} dièse${sig > 1 ? 's' : ''} : ` + SHARPS.slice(0, sig).map(l => NAMES[l]).join(', ')
           : `${-sig} bémol${sig < -1 ? 's' : ''} : ` + FLATS.slice(0, -sig).map(l => NAMES[l]).join(', '));
const noteName = n => NAMES[n.d % 7] + altWord(n.alt);
const octFr = d => Math.floor(d / 7) - 1; // convention française : do central = do3

// ---------- Reconnaissance des mots ----------
const strip = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const W = {};
const add = (v, ...ws) => ws.forEach(w => W[strip(w)] = v);
add({ l: 0 }, 'do', 'dos', 'dot', 'doh', 'deau', 'dau', 'doux', 'daux');
add({ l: 1 }, 'ré', 're', 'rai', 'raie', 'rais', 'rez', 'ray', 'rey', 'les', 'r', 'lait', 'laid', 'rêve', 'reh', 'rhé', 'fait', 'faits', 'fais', 'fée', 'fées', 'fé', 'fay', 'ret', 'raid');
add({ l: 2 }, 'mi', 'mie', 'mis', 'mit', 'mii', 'my', 'mee', 'mais', 'mes', 'met', 'mets', 'mai', 'mil', 'nid', 'ni', 'me', 'm', 'mie.', 'miel');
add({ l: 3 }, 'fa', 'fat', 'fas', 'far', 'fah', 'phare', 'va', 'fard', 'fact', 'ça', 'sa', 'fae', 'fame', 'femme', 'fa.', 'f', 'effe', 'faa', 'faaa', 'fan', 'faon', 'faune', 'fanfare', 'phase', 'face');
add({ l: 4 }, 'sol', 'sole', 'sols', 'soles', 'saule', 'saules', 'solde', 'sold', 'soul', 'seule', 'sale', 'salle', 'sauls', 'saul', 'solo', 'sole.');
add({ l: 5 }, 'la', 'là', 'las', 'lah', 'lat', 'lac', 'lasse');
add({ l: 6 }, 'si', 'scie', 'six', '6', 'ci', 'sis', 'sie', 'sit', 'see', 'cie', 'sy', 'scies');
add({ a: 1 }, 'dièse', 'dièses', 'dièze', 'dièzes', 'diez', 'dies', '#', '♯', 'dieses', 'diese', 'yes', 'dièse.', 'jeez', 'dyèse');
add({ a: -1 }, 'bémol', 'bémols', 'bémole', 'bémoles', 'bémolle', 'bémolles', 'bemoll', 'bmol', '♭', 'b', 'bémo', 'bemo', 'pémol', 'bénol', 'bénole', 'benol', 'bémoll');
add({ a: 0 }, 'bécarre', 'bécarres', 'bécar', 'bécard', 'bécart', 'bécare', 'pécard', 'bécquart', 'becquart', 'naturel', '♮');
add({ u: 'w' }, 'ronde', 'rondes', 'rond', 'ronds');
add({ u: 'h' }, 'blanche', 'blanches', 'blanc', 'blancs');
add({ u: 'q' }, 'noire', 'noires', 'noir', 'noirs');
add({ u: '8' }, 'croche', 'croches', 'crochet', 'crochets', 'cloche', 'cloches');
add({ dbl: 1 }, 'double', 'doubles', 'doublecroche', 'doublecroches');

function normWord(w) {
  return strip(w.toLowerCase())
    .replace(/d'eau/g, 'do').replace(/[’'`\-–_.,;:!?«»"()…]/g, ' ')
    .replace(/([a-z])([#♯♭♮])/g, '$1 $2').trim().split(/\s+/).filter(Boolean);
}

// Mots collés renvoyés par la reconnaissance (« récit » = ré si, « rémi » = ré mi…) : on les redécoupe en notes.
const PIECES = {
  do: ['do', 'dos', 'dot', 'deau'], re: ['re', 'rai', 'raie', 'rez', 'ret'], mi: ['mi', 'mie', 'mis', 'mit', 'mil'],
  fa: ['fa', 'fas', 'fat', 'far'], sol: ['sol', 'sole', 'saul', 'saule'], la: ['la', 'las', 'lat', 'lac'],
  si: ['si', 'ci', 'cit', 'cie', 'scie', 'six', 'sis', 'sy'],
  diese: ['diese', 'dieze'], bemol: ['bemol'], becarre: ['becarre', 'becar'],
  noire: ['noire', 'noir'], blanche: ['blanche'], ronde: ['ronde'], croche: ['croche'], double: ['double']
};
const PIECE_LIST = Object.entries(PIECES).flatMap(([k, vs]) => vs.map(v => [v, k]));
function splitGlued(tk) {
  if (tk.length < 3 || !/^[a-z]+$/.test(tk)) return null;
  const best = new Array(tk.length + 1).fill(null); best[0] = [];
  for (let i = 0; i < tk.length; i++) {
    if (!best[i]) continue;
    for (const [v, k] of PIECE_LIST) {
      if (tk.startsWith(v, i)) {
        const cand = best[i].concat(k), j = i + v.length;
        if (!best[j] || cand.length < best[j].length) best[j] = cand;
      }
    }
  }
  const r = best[tk.length];
  return r && r.length >= 2 ? r : null;
}
// Décodeur phonétique : un mot français (tel que la reconnaissance l'a écrit) → suite de notes.
// Il ne regarde jamais la note attendue : il dit seulement « quelles notes ce son contient ».
function phon(word) {
  let s = word.toLowerCase().replace(/['’`\-]/g, '');
  const R = (a, b) => { s = s.replace(a, b); };
  R(/h/g, '');
  R(/eaux?$/g, 'o'); R(/eau/g, 'o'); R(/aux?$/g, 'o');
  R(/([aeiouéèêy])ill/g, '$1j'); R(/ill/g, 'il');
  R(/ch/g, 'S'); R(/ph/g, 'f'); R(/th/g, 't'); R(/gn/g, 'n'); R(/qu/g, 'k');
  R(/c(?=[eiyéèêë])/g, 's'); R(/ç/g, 's'); R(/c/g, 'k');
  R(/gu(?=[eiéèê])/g, 'g'); R(/g(?=[eiyéèê])/g, 'Z');
  R(/x$/g, ''); R(/x/g, 'ks');
  R(/ay/g, 'E'); R(/oi/g, 'wa'); R(/o[uùû]/g, 'U'); R(/a[iî]|ei/g, 'E'); R(/au/g, 'o');
  if (s.length > 2) { R(/(er|ez|et|ed)$/g, 'E'); R(/es$/g, s.length <= 3 ? 'E' : ''); }
  const V = 'aeiouyéèêëàâîïôûUE';
  R(new RegExp(`(?:ain|ein|in|im|un|um|yn)(?![${V}nm])`, 'g'), 'I');
  R(new RegExp(`(?:on|om)(?![${V}nm])`, 'g'), 'N');
  R(new RegExp(`(?:an|am|en|em)(?![${V}nm])`, 'g'), 'A');
  R(/[éèêë]/g, 'E'); R(/[àâ]/g, 'a'); R(/[îïy]/g, 'i'); R(/[ôo]/g, 'o'); R(/[ûüu]/g, 'u');
  R(/(?<=[aeiouAINUE])s(?=[aeiouAINUE])/g, 'z');
  R(/([bcdfgklmnprstvz])\1/g, '$1');
  R(/(?<=[aeiouAINUE])[stdpz]+$/g, ''); R(/r[dt]$/g, 'r'); R(/(?<=[lrnm])s$/g, '');
  if (s.length > 2) R(/(?<=[aeiouAINUE])e$/g, '');
  R(/e/g, 'ə');
  return s;
}

const TPL = [
  ['do', 'do'], ['re', 'rE'], ['mi', 'mi'], ['fa', 'fa'], ['sol', 'sol'], ['la', 'la'], ['si', 'si'],
  ['dièse', 'diEz'], ['dièse', 'djEz'], ['dièse', 'diE'], ['bémol', 'bEmol'], ['bécarre', 'bEkar'],
  ['noire', 'nwar'], ['blanche', 'blAS'], ['ronde', 'rNd'], ['croche', 'kroS'], ['double', 'dUbl']
];
const SIM = {};
[['o', 'N', .4], ['o', 'U', .5], ['E', 'i', .6], ['E', 'ə', .3], ['E', 'e', .2], ['i', 'ə', .5], ['a', 'A', .4], ['E', 'I', .5], ['o', 'ə', .6], ['o', 'u', .6],
 ['d', 't', .4], ['s', 'z', .3], ['f', 'v', .5], ['b', 'p', .4], ['m', 'n', .5], ['k', 'g', .4], ['S', 's', .6], ['l', 'r', .9], ['i', 'j', .3]]
  .forEach(([a, b, c]) => { SIM[a + b] = c; SIM[b + a] = c; });
const sub = (a, b) => a === b ? 0 : (SIM[a + b] ?? 9);
const VOW = 'aeiouyAINUEə';
const skipCost = c => c === 'ə' ? .2 : c === 'j' || c === 'w' ? .5 : VOW.includes(c) ? 1 : .8;

function phonNotes(word) {
  const P = phon(word), n = P.length;
  if (!n || n > 60) return null;
  const best = Array(n + 1).fill(null); best[0] = { c: 0, notes: [] };
  for (let i = 0; i < n; i++) {
    const b = best[i]; if (!b) continue;
    const put = (j, c, notes) => { if (!best[j] || c < best[j].c - 1e-9 || (Math.abs(c - best[j].c) < 1e-9 && notes.length < best[j].notes.length)) best[j] = { c, notes }; };
    put(i + 1, b.c + ((i === n - 1 || (i === n - 2 && P[n - 1] === 'ə')) && !VOW.includes(P[i]) ? .4 : skipCost(P[i])), b.notes);
    for (const [name, t] of TPL) {
      // même longueur, substitutions seulement
      if (i + t.length <= n) {
        let c = 0; for (let k = 0; k < t.length && c < 9; k++) c += sub(t[k], P[i + k]);
        if (c <= .9) put(i + t.length, b.c + c, b.notes.concat(name));
      }
      if (t.length === 2 && i === n - 1 && P[i] === t[0] && !VOW.includes(t[0])) put(n, b.c + .5, b.notes.concat(name));
      // consonne finale partagée avec la note suivante (« solla » / « sola » = sol la)
      if (t.length >= 3 && i + t.length - 1 < n && P[i + t.length - 1] === t[t.length - 1]) {
        let c = .2; for (let k = 0; k < t.length - 1 && c < 9; k++) c += sub(t[k], P[i + k]);
        if (c <= .9) put(i + t.length - 1, b.c + c, b.notes.concat(name));
      }
      // une lettre du modèle manquante (« so » pour sol), seulement pour les modèles longs
      if (t.length >= 4) for (let del = 1; del < t.length; del++) {
        const tt = t.slice(0, del) + t.slice(del + 1);
        if (i + tt.length > n) continue;
        let c = .8; for (let k = 0; k < tt.length && c < 9; k++) c += sub(tt[k], P[i + k]);
        if (c <= .9) put(i + tt.length, b.c + c, b.notes.concat(name));
      }
    }
  }
  const r = best[n];
  if (!r || !r.notes.length) return null;
  if (r.c > (r.notes.length === 1 ? .6 : .6 * r.notes.length + .1)) return null;
  return r.notes;
}

// Renvoie les notes trouvées, chacune avec l'index du dernier mot qui la compose (we)
function parse(text, from) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const toks = [];
  // 1) mots → jetons ; on garde l'orthographe d'origine (avec accents) pour le décodage phonétique
  const raw = [];
  words.forEach((w, wi) => {
    if (wi < (from || 0)) return;
    const ts = normWord(w);
    ts.forEach(t => raw.push({ t, wi, orig: ts.length === 1 ? w.toLowerCase().replace(/[.,;:!?«»"()…]/g, '') : t }));
  });
  // 2) les jetons inconnus consécutifs sont décodés au son : « récit » = ré si, « Doremi fasol » = do ré mi fa sol
  const decode = arr => { const r = phonNotes(arr.map(x => x.orig).join('')); return r && r.map(strip); };
  for (let i = 0; i < raw.length;) {
    if (W[raw[i].t]) { toks.push([raw[i].t, raw[i].wi]); i++; continue; }
    let j = i; while (j < raw.length && !W[raw[j].t]) j++;
    const run = raw.slice(i, j), whole = decode(run);
    if (whole) whole.forEach(x => toks.push([x, run[0].wi]));
    else run.forEach(x => { const r = decode([x]) || splitGlued(x.t); if (r) r.forEach(y => toks.push([y, x.wi])); });
    i = j;
  }
  // recoller « bé mol », « b mol », « bé carre », « double croche »
  for (let i = 0; i < toks.length - 1; i++) {
    const a = toks[i][0], b = toks[i + 1][0];
    if ((a === 'be' || a === 'b') && (b === 'mol' || b === 'mole' || b === 'molle')) { toks[i] = ['bemol', toks[i + 1][1]]; toks.splice(i + 1, 1); }
    else if (a === 'be' && /^car+e?s?$/.test(b)) { toks[i] = ['becarre', toks[i + 1][1]]; toks.splice(i + 1, 1); }
  }
  const items = [];
  let cur = null;
  for (let i = 0; i < toks.length; i++) {
    const [tk, wi] = toks[i], w = W[tk];
    if (!w) continue;
    if ('l' in w) { cur = { l: w.l, a: null, u: null, dblPending: false, ws: wi, we: wi, sub: items.filter(x => x.ws === wi).length }; items.push(cur); }
    else if (!cur) continue;
    else if ('a' in w) { if (cur.a === null) { cur.a = w.a; cur.we = wi; } }
    else if ('dbl' in w) {
      if (tk.startsWith('doublecroche')) cur.u = '16'; else cur.dblPending = true;
      cur.we = wi;
    } else if ('u' in w) {
      if (w.u === '8' && cur.dblPending) cur.u = '16'; else if (cur.u === null) cur.u = w.u;
      cur.dblPending = false; cur.we = wi;
    }
  }
  items.nWords = words.length;
  return items;
}

// ---------- État ----------
const LS = 'lecture-dictee-v1';
let store = { settings: null, hist: [], miss: {} };
try { const s = JSON.parse(localStorage.getItem(LS)); if (s) store = Object.assign(store, s); } catch (e) {}
const save = () => { try { localStorage.setItem(LS, JSON.stringify(store)); } catch (e) {} };

const DEFAULTS = { chordLevel: '1', chordShape: 'block', input: 'voice', octave: false, v2: true, sig: 0, mixKeys: false, mode: 'line', clef: 'treble', ledger: '1', len: '48', accid: false, rhythm: false, reveal: true, sound: true, keys: [0, 1, 2, -1] };
const S = Object.assign({}, DEFAULTS, store.settings || {});
if (S.mode === 'notes') S.mode = 'line'; // « Note par note » retiré le 27/12 : que des lignes
if (!['48', '60'].includes(String(S.len))) S.len = '48'; // séries de 48 ou 60 notes, jamais sans fin (27/12)
if (!['48', '60'].includes(String(S.tourLen))) S.tourLen = '48';
if (!S.v2) { S.v2 = true; S.sig = 0; S.mixKeys = false; if (S.clef === 'both') S.clef = 'treble'; } // clé et armure fixes par défaut

const $ = id => document.getElementById(id);
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];

let run; // série en cours
let pending = { a: null, u: null, q: 'M' }; // boutons

// Série spéciale (aléatoire ou parcours) : on ne touche jamais à S, ses réglages restent intacts
let tour = null; // { kind: 'random' | 'tour', steps: [...], i, res: [] }
function newRun(over) {
  if (!over) { tour = null; }
  const cfg = Object.assign(JSON.parse(JSON.stringify(S)), over || {});
  run = {
    cfg, total: cfg.mode === 'chords' && cfg.chordShape !== 'arp' ? Math.round(+cfg.len / 3) : +cfg.len, done: 0, first: 0, errors: 0,
    t0: 0, t1: 0, line: null, idx: 0, triesHere: 0, block: 0, sig: 0, clef: 'treble', last: null, over: false, lastDeg: null
  };
  $('result').classList.remove('show');
  nextLineOrNote(true);
  hud(); renderPad(); renderTour();
}

// ---------- Génération ----------
function range(ledger) { const k = +ledger; return [-1 - 2 * k, 9 + 2 * k]; }

function chooseClef() { return run.cfg.clef === 'both' ? pick(['treble', 'bass']) : run.cfg.clef; }
function chooseSig() { if (!run.cfg.mixKeys) return run.cfg.sig; const ks = run.cfg.keys.length ? run.cfg.keys : [0]; return pick(ks); }

function makeNote(clef, sig, p, macc, dur) {
  const d = BASE[clef] + p, l = d % 7;
  const cur = (macc && d in macc) ? macc[d] : keyAlter(sig, l);
  let alt = cur, sign = null;
  if (run.cfg.accid && Math.random() < 0.22) {
    alt = pick([-1, 0, 1].filter(x => x !== cur));
    sign = alt === 1 ? '#' : alt === -1 ? 'b' : 'n';
    if (macc) macc[d] = alt;
  }
  return { d, p, alt, sign, clef, sig, dur: dur || 'w', state: 'todo' };
}

function rhythmMeasure() {
  // cellules d'un temps ou plus, pour que les croches se groupent proprement
  for (;;) {
    const out = []; let beats = 0;
    while (beats < 4) {
      const left = 4 - beats, opts = [];
      if (left === 4 && Math.random() < 0.5) opts.push(['w']);
      if (left >= 2 && beats % 2 === 0) opts.push(['h'], ['h'], ['h']);
      opts.push(['q'], ['q'], ['q'], ['q'], ['8', '8'], ['8', '8'], ['8', '8'], ['16', '16', '16', '16'], ['8', '16', '16']);
      const c = pick(opts);
      out.push(...c);
      beats += c[0] === 'w' ? 4 : c[0] === 'h' ? 2 : 1;
    }
    if (out.length <= 5) return out;
  }
}

// Mélodie : surtout des pas conjoints et des tierces, un saut de temps en temps (suivi d'un retour en sens inverse),
// parfois un petit motif repris un ton plus haut ou plus bas, et une fin sur la tonique. Imprévisible d'une ligne à l'autre.
function melody(count, lo, hi, base, tonicL) {
  const W = [[1, 30], [-1, 30], [2, 12], [-2, 12], [0, 4], [3, 3], [-3, 3]];
  const wpick = () => { let r = Math.random() * W.reduce((a, x) => a + x[1], 0); for (const [v, w] of W) if ((r -= w) < 0) return v; return 1; };
  const clamp = x => Math.min(hi, Math.max(lo, x));
  const ps = [lo + rnd(hi - lo + 1)];
  let mustReturn = 0, dir = pick([-1, 1]);
  const motif = Math.random() < .4 && count >= 8;
  for (let i = 1; i < count; i++) {
    const prev = ps[i - 1];
    let step;
    if (motif && i >= 4 && i < 7) step = ps[i - 4 + 1] - ps[i - 4]; // reprise du début, décalée
    else if (mustReturn) { step = -mustReturn * (1 + rnd(2)); mustReturn = 0; }
    else if (Math.random() < .1) { step = dir * (4 + rnd(2)); mustReturn = Math.sign(step); } // un saut, rarement
    else { step = wpick(); if (Math.random() < .6) step = Math.abs(step) * dir; }
    let nx = prev + step;
    if (nx > hi || nx < lo) { nx = prev - step; dir = -dir; }
    if (Math.random() < .2) dir = -dir;
    ps.push(clamp(nx));
  }
  // dernière note : la tonique la plus proche de l'avant-dernière
  if (count >= 4 && tonicL >= 0) {
    const prev = ps[count - 2];
    let best = null;
    for (let x = lo; x <= hi; x++) if ((base + x) % 7 === tonicL && (best === null || Math.abs(x - prev) < Math.abs(best - prev))) best = x;
    if (best !== null && Math.abs(best - prev) <= 5) ps[count - 1] = best;
  }
  return ps;
}

function makeLine() {
  const clef = chooseClef(), sig = chooseSig(), [lo, hi] = range(run.cfg.ledger);
  const rh = run.cfg.rhythm;
  const nm = ($('staff').clientWidth || 800) < 520 ? 1 : 2; // une mesure par ligne sur téléphone
  const measures = Array.from({ length: nm }, () => rh ? rhythmMeasure() : ['q', 'q', 'q', 'q']);
  const count = measures.reduce((a, m) => a + m.length, 0);
  const ps = melody(count, lo, hi, BASE[clef], 'CDEFGAB'.indexOf(VFKEY[sig][0]));
  const notes = []; let k = 0;
  measures.forEach((m, mi) => {
    const macc = {};
    m.forEach(dur => { const n = makeNote(clef, sig, ps[k++], macc, dur); n.m = mi; notes.push(n); });
  });
  return { clef, sig, notes };
}

function makeSingle() {
  if (run.block % 5 === 0 || run.cfg.clef === 'both') {
    if (run.block % 5 === 0) run.sig = chooseSig();
    run.clef = chooseClef();
  }
  run.block++;
  const [lo, hi] = range(run.cfg.ledger);
  let n;
  // note suivante proche de la précédente le plus souvent (lecture par intervalles), un saut de temps en temps
  const near = run.last && run.last.clef === run.clef && Math.random() < .75;
  do {
    const p = near ? Math.min(hi, Math.max(lo, run.last.p + pick([-1, 1, -2, 2, -3, 3, -1, 1, -2, 2, -4, 4]))) : lo + rnd(hi - lo + 1);
    n = makeNote(run.clef, run.sig, p, null, 'w');
  }
  while (run.last && n.d === run.last.d && n.clef === run.last.clef && hi > lo);
  run.last = n;
  return { clef: run.clef, sig: run.sig, notes: [n] };
}

const isLine = () => run.cfg.mode === 'line' || run.cfg.mode === 'free';
const isChords = () => run && run.cfg.mode === 'chords';
const hasRhythm = () => isLine() && run.cfg.rhythm;
const isFree = () => run && run.cfg.mode === 'free';
function nextLineOrNote(first) {
  run.line = isChords() ? makeChordLine() : isLine() ? makeLine() : makeSingle();
  run.idx = 0; run.triesHere = 0;
  $('skip').hidden = isFree();
  if (isFree()) {
    run.free = { fin: '', part: '', btn: [], t0: performance.now(), shown: false };
    $('freeRes').innerHTML = ''; $('fdone').hidden = false; $('fnext').hidden = true;
    $('heard').textContent = '';
  } else run.line.notes[0].state = run.line.notes[0].chord ? 'curc' : 'cur';
  chordHeld.clear(); chordBad = false;
  draw();
  $('hint').textContent = '';
  if (!first) setTag();
}

const current = () => run.line && run.line.notes[run.idx];


// ---------- Lecture libre : on lit toute la ligne, correction à la fin ----------
const itemName = it => (it.midi != null ? '' : '') + NAMES[it.l] + (it.a === 1 ? '♯' : it.a === -1 ? '♭' : '') + (it.u ? ' ' + DURNAME[it.u] : '');
function freeItems() { const f = run.free; return f.btn.length ? f.btn : parse((f.fin + ' ' + f.part).trim()); }
function showFreeHeard() {
  const its = freeItems();
  $('heard').textContent = its.length ? `Compris (${its.length}/${run.line.notes.length}) : ${its.map(itemName).join(', ')}` : '';
}
function freeText(text, final) {
  const f = run.free; if (!f || f.shown || run.over) return;
  startClock();
  if (text.trim()) lastRaw = text;
  if (final) { f.fin += ' ' + text; f.part = ''; } else f.part = text;
  showFreeHeard();
  if (final && freeItems().length >= run.line.notes.length) finishLine();
}
// Aligne ce qui a été dit sur les notes de la ligne (une note sautée = « pas entendu », une répétition est ignorée)
function align(notes, said) {
  const n = notes.length, m = said.length, INF = 1e9;
  const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(INF)), bt = dp.map(r => r.map(() => null));
  dp[0][0] = 0;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const c = dp[i][j]; if (c >= INF) continue;
    if (i < n && j < m) { const k = c + (judge(said[j], notes[i]).ok ? 0 : 1); if (k < dp[i + 1][j + 1]) { dp[i + 1][j + 1] = k; bt[i + 1][j + 1] = 'm'; } }
    if (i < n && c + 1 < dp[i + 1][j]) { dp[i + 1][j] = c + 1; bt[i + 1][j] = 'x'; }
    if (j < m && c + .6 < dp[i][j + 1]) { dp[i][j + 1] = c + .6; bt[i][j + 1] = 'e'; }
  }
  const res = Array(n).fill(null);
  for (let i = n, j = m; i > 0 || j > 0;) {
    const b = bt[i][j];
    if (b === 'm') { res[i - 1] = said[j - 1]; i--; j--; } else if (b === 'x') { res[i - 1] = null; i--; } else j--;
  }
  return res;
}
function finishLine() {
  const f = run.free; if (!f || f.shown) return;
  f.shown = true; f.secs = (performance.now() - f.t0) / 1000;
  const got = align(run.line.notes, freeItems());
  run.line.notes.forEach((n, i) => {
    const it = got[i];
    n.said = it; n.state = !it ? 'miss' : judge(it, n).ok ? 'ok' : 'bad';
  });
  renderFree();
  $('fdone').hidden = true; $('fnext').hidden = false;
  $('fnext').focus({ preventScroll: true });
}
function renderFree() {
  const notes = run.line.notes;
  notes.forEach(n => { n.label = n.state === 'ok' ? noteName(n).replace(' dièse', '♯').replace(' bémol', '♭') : n.state === 'bad' ? '✗ ' + itemName(n.said) : '?'; });
  draw();
  const ok = notes.filter(n => n.state === 'ok').length;
  say(`${ok}/${notes.length} justes en ${run.free.secs.toFixed(1)} s`, ok === notes.length ? 'ok' : 'bad');
  $('freeRes').innerHTML = '<p class="small" style="margin:6px 0">Touche une note si le micro s\'est trompé et que tu avais juste :</p>' +
    notes.map((n, i) => `<button type="button" data-i="${i}" class="fchip ${n.state}">${i + 1}. ${noteName(n)}${n.state === 'ok' ? ' ✓' : n.state === 'bad' ? ' ✗ (' + itemName(n.said) + ')' : ' : pas entendu'}</button>`).join('');
}
function nextFree() {
  const f = run.free; if (!f) return;
  if (!f.shown) finishLine();
  const notes = run.line.notes;
  notes.forEach(n => {
    run.done++;
    if (n.state === 'ok') run.first++; else {
      run.errors++;
      const label = `${noteName(n)} · ${n.clef === 'treble' ? 'clé de sol' : 'clé de fa'} (${NAMES[n.d % 7]}${octFr(n.d)})`;
      store.miss[label] = (store.miss[label] || 0) + 1;
    }
    logJ(`ligne : ${fullName(n)} → ${n.state === 'ok' ? 'JUSTE' : n.state === 'bad' ? 'FAUX (' + itemName(n.said) + ')' : 'pas entendu'}`);
  });
  save(); hud();
  if (run.total && run.done >= run.total) { $('fnext').hidden = true; finish(); return; }
  nextLineOrNote();
  say('Lis la ligne à ton rythme, puis « Terminé ».', '');
}


// ---------- Accords et arpèges (dans la tonalité de l'armure choisie) ----------
const QUAL = { M: 'majeur', m: 'mineur', dim: 'diminué', '7': '7', M7: 'majeur 7', m7: 'mineur 7', m7b5: 'demi-diminué' };
const TRIADS = ['M', 'm', 'm', 'M', 'M', 'm', 'dim'], SEVENTHS = ['M7', 'm7', 'm7', 'M7', '7', 'm7', 'm7b5'];
const INV = ['position fondamentale', '1er renversement', '2e renversement', '3e renversement'];
const DEG = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
// Une ligne d'accords : 4 accords plaqués (2 par mesure) ou 2 arpèges, qui s'enchaînent comme dans un morceau
function makeChordLine() {
  const first = makeChord();
  const shape = first.notes[0].arp ? 'arp' : 'block', k = shape === 'arp' ? 2 : 4;
  const notes = [];
  for (let i = 0; i < k; i++) {
    const c = i ? makeChord(first.clef, first.sig, shape) : first;
    c.notes.forEach(n => { n.m = shape === 'arp' ? i : Math.floor(i / 2); if (!n.arp) n.dur = 'h'; notes.push(n); });
  }
  return { clef: first.clef, sig: first.sig, notes };
}
function makeChord(fClef, fSig, fShape) {
  const c = run.cfg, clef = fClef || chooseClef(), sig = fSig === undefined ? chooseSig() : fSig;
  const tonic = 'CDEFGAB'.indexOf(VFKEY[sig][0]);
  const lvl = +c.chordLevel || 1;
  let deg, q;
  // enchaînements usuels (fonctions tonales) : I → IV, V, vi, ii ; ii → V ; V → I, vi ; etc.
  const NEXT = { 0: [3, 4, 5, 1, 3, 4], 1: [4, 4, 6], 2: [5, 3], 3: [4, 0, 1, 4], 4: [0, 0, 5], 5: [1, 3, 3], 6: [0, 0] };
  let tries = 0;
  for (;;) {
    deg = run.lastDeg === null || run.lastDeg === undefined ? 0 : tries++ < 20 ? pick(NEXT[run.lastDeg]) : rnd(7);
    const sev = lvl >= 3 && Math.random() < .5;
    q = sev ? SEVENTHS[deg] : TRIADS[deg];
    if (q !== 'dim' || lvl >= 3) break; // l'accord diminué arrive avec les septièmes
  }
  run.lastDeg = deg;
  const size = q.length > 1 && q !== 'dim' || q === '7' ? 4 : 3;
  const rootL = (tonic + deg) % 7;
  // fondamentale placée pour que l'accord tienne dans la portée
  const base = BASE[clef];
  let rootD = base - 2 + ((rootL - (base - 2) % 7) + 7) % 7;
  let tones = Array.from({ length: size }, (_, i) => rootD + 2 * i);
  const inv = lvl >= 2 ? rnd(size) : 0;
  for (let i = 0; i < inv; i++) tones.push(tones.shift() + 7);
  if (tones[tones.length - 1] - base > 11) tones = tones.map(d => d - 7);
  const ts = tones.map(d => ({ d, p: d - base, alt: keyAlter(sig, d % 7), sign: null, clef, sig }));
  const rootAlt = keyAlter(sig, rootL);
  const name = `${NAMES[rootL]}${altWord(rootAlt)} ${QUAL[q]}`.replace(' 7', ' 7');
  const chord = { rootL, rootAlt, q, inv, deg, name, full: `${name} (${DEG[deg]}, ${INV[inv]})`, size };
  const shape = fShape || (c.chordShape === 'mix' ? pick(['block', 'arp']) : c.chordShape || 'block');
  if (shape === 'arp') {
    const seq = ts.concat(inv === 0 ? [{ ...ts[0], d: ts[0].d + 7, p: ts[0].p + 7 }] : []);
    return { clef, sig, chord, notes: seq.map(t => ({ ...t, dur: 'q', state: 'todo', m: 0, arp: true, chordRef: chord })) };
  }
  return { clef, sig, chord, notes: [{ chord, tones: ts, clef, sig, d: ts[0].d, alt: ts[0].alt, dur: 'w', state: 'todo', m: 0 }] };
}
const chordMidis = n => n.tones.map(noteMidi).sort((a, b) => a - b);
const chordHeld = new Set(); let chordBad = false, chordT = null;
function chordDone(n) {
  if (run.triesHere === 0) run.first++;
  run.done++; n.state = 'ok'; flash('ok');
  say(`Oui : ${n.chord.full}`, 'ok');
  if (run.cfg.sound && ac && run.cfg.input === 'voice') n.tones.forEach((t, i) => setTimeout(() => play(t), i * 120));
  logJ(`accord ${n.chord.full} : JUSTE`);
  hud();
  if (run.total && run.done >= run.total) { finish(); return; }
  const l = run.line;
  if (run.idx + 1 < l.notes.length) { setTimeout(() => { if (run.over) return; run.idx++; run.triesHere = 0; chordHeld.clear(); chordBad = false; l.notes[run.idx].state = 'curc'; $('hint').textContent = ''; draw(); }, 350); draw(); return; }
  setTimeout(() => { if (!run.over) nextLineOrNote(); }, 700);
}
function chordWrong(n, msg) {
  run.triesHere++; run.errors++; flash('bad'); say(msg, 'bad');
  logJ(`accord ${n.chord.full} : FAUX (${msg})`);
  if (run.cfg.reveal && run.triesHere >= 2) $('hint').textContent = `C'est ${n.chord.full}.`;
  hud();
}
// piano relié : on regarde les touches tenues ensemble (petite tolérance, elles n'arrivent jamais en même temps)
function chordMidi(m, on) {
  const n = current(); if (!n || !n.chord || n.state === 'ok') return;
  if (on) chordHeld.add(m); else chordHeld.delete(m);
  if (!chordHeld.size) { chordBad = false; return; }
  clearTimeout(chordT);
  chordT = setTimeout(() => {
    const want = chordMidis(n), held = [...chordHeld].sort((a, b) => a - b);
    if (held.length === want.length && held.every((x, i) => x === want[i])) { chordDone(n); return; }
    if (held.length >= want.length && !chordBad) {
      chordBad = true;
      const pcs = a => [...new Set(a.map(x => x % 12))].sort().join();
      chordWrong(n, pcs(held) === pcs(want) ? 'Bonnes notes, mais pas dans cette position : regarde l\'ordre des notes, de bas en haut.' : 'Ce n\'est pas cet accord. Relâche et réessaie.');
    }
  }, 180);
}
// nommer l'accord, à la voix ou aux boutons
function chordNameParse(text) {
  const t = strip(text.toLowerCase());
  const q = /demi/.test(t) ? 'm7b5' : /dim/.test(t) ? 'dim' : null;
  const seven = /\b(7|sept|septieme)\b/.test(t);
  const minor = /\bmin(eur|eure)?\b|\bm\b/.test(t), major = /\bmaj(eur|eure)?\b/.test(t);
  const rest = t.replace(/\b(demi|diminuee?|dim|7|sept|septieme|mineure?|majeure?|min|maj|m)\b/g, ' ');
  const it = parse(rest)[0]; if (!it) return null;
  return { l: it.l, a: it.a, q: q || (seven ? (minor ? 'm7' : major ? 'M7' : '7') : minor ? 'm' : 'M'), explicit: minor || major || seven || !!q };
}
function answerChord(c) {
  const n = current(); if (!n || !n.chord || n.state === 'ok') return;
  startClock();
  const ch = n.chord;
  const ok = c.l === ch.rootL && (c.a ?? 0) === ch.rootAlt && c.q === ch.q;
  const said = `${NAMES[c.l]}${altWord(c.a ?? 0)} ${QUAL[c.q]}`;
  if (ok) { chordDone(n); return; }
  chordWrong(n, c.l === ch.rootL && (c.a ?? 0) === ch.rootAlt ? `Bonne fondamentale, mais pas ${QUAL[c.q]}. Écoute la tierce.` : `Non, pas ${said}. Cherche la fondamentale : empile les notes en tierces.`);
}

// ---------- Dessin ----------
function setTag() {
  const l = run.line;
  const k = KEYS.find(x => x[0] === l.sig);
  $('tag').textContent = (l.clef === 'treble' ? 'Clé de sol' : 'Clé de fa') + (run.cfg.mixKeys ? '' : ' · ' + k[1]);
}

const l0 = () => run.line.notes;
function draw() {
  setTag();
  const VFl = window.Vex && Vex.Flow;
  const box = $('staff');
  box.innerHTML = '';
  if (!VFl) { box.textContent = 'Chargement de la partition…'; return; }
  const l = run.line, line = isLine() || isChords(), labels = isFree() && run.free && run.free.shown;
  const one = line && !l.notes.some(n => n.m === 1);

  const W = line ? (one ? 400 : 620) : 230, H = labels || isChords() ? 215 : 180;
  const r = new VFl.Renderer(box, VFl.Renderer.Backends.SVG);
  r.resize(W, H);
  const ctx = r.getContext();
  const st = new VFl.Stave(6, 28, W - 14);
  st.addClef(l.clef).addKeySignature(VFKEY[l.sig]);
  if (line && run.cfg.rhythm) st.addTimeSignature('4/4');
  st.setContext(ctx).draw();
  const col = { curc: '#2f5bd3', todo: '#171a2b', cur: '#e8452c', ok: '#13936f', bad: '#e8452c', miss: '#8a90a6' };
  const tick = [];
  l.notes.forEach((n, i) => {
    if (i > 0 && n.m !== l.notes[i - 1].m) tick.push(new VFl.BarNote());
    const ks = n.tones ? n.tones : [n];
    const sn = new VFl.StaveNote({ keys: ks.map(t => VF[t.d % 7] + '/' + Math.floor(t.d / 7)), duration: n.dur, clef: l.clef, auto_stem: true });
    ks.forEach((t, k) => { if (t.sign) sn.addModifier(new VFl.Accidental(t.sign), k); });
    if (n.arpEnd && n.state === 'ok') sn.addModifier(new VFl.Annotation(n.chordRef.name).setFont('Inter, sans-serif', 12).setVerticalJustification(VFl.Annotation.VerticalJustify.BOTTOM), 0);
    if (n.chord && n.state === 'ok') sn.addModifier(new VFl.Annotation(n.chord.name).setFont('Inter, sans-serif', 12).setVerticalJustification(VFl.Annotation.VerticalJustify.BOTTOM), 0);
    if (labels && n.label) {
      const an = new VFl.Annotation(n.label).setFont('Inter, sans-serif', 12).setVerticalJustification(VFl.Annotation.VerticalJustify.BOTTOM);
      an.setStyle && an.setStyle({ fillStyle: col[n.state] || col.todo });
      sn.addModifier(an, 0);
    }
    const c = col[n.state] || col.todo;
    sn.setStyle({ fillStyle: c, strokeStyle: c });
    sn.setLedgerLineStyle && sn.setLedgerLineStyle({ strokeStyle: '#171a2b' });
    tick.push(sn);
  });
  if (line) {
    const notesOnly = tick.filter(t => !(t instanceof VFl.BarNote));
    const beams = run.cfg.rhythm ? VFl.Beam.generateBeams(notesOnly, { groups: [new VFl.Fraction(1, 4)] }) : [];
    VFl.Formatter.FormatAndDraw(ctx, st, tick);
    beams.forEach(b => b.setContext(ctx).draw());
  } else {
    const v = new VFl.Voice({ num_beats: 4, beat_value: 4 }).setMode(VFl.Voice.Mode.SOFT).addTickables(tick);
    new VFl.Formatter().joinVoices([v]).format([v], W - st.getNoteStartX() - 40);
    // centrer la note dans l'espace libre
    const sx = st.getNoteStartX(), free = W - 14 - sx;
    tick[0].setXShift(free / 2 - 30);
    v.draw(ctx, st);
  }
  const svg = box.querySelector('svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.removeAttribute('width'); svg.removeAttribute('height'); svg.style.width = '100%'; svg.style.height = 'auto';
  svg.style.maxHeight = line ? '' : '190px';
  svg.style.margin = '0 auto';
  box.setAttribute('aria-label', line ? 'Ligne de partition' : 'Note sur la portée');
}

// ---------- Son ----------
let ac = null;
function unlockAudio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) {} }
function play(n) {
  if (!run.cfg.sound || !ac || run.cfg.input !== 'voice') return;
  try {
    const midi = 12 * (Math.floor(n.d / 7) + 1) + SEMI[n.d % 7] + n.alt;
    const f = 440 * 2 ** ((midi - 69) / 12), t = ac.currentTime;
    const g = ac.createGain(); g.connect(ac.destination);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    [1, 2, 3].forEach((h, i) => { const o = ac.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = f * h; const gg = ac.createGain(); gg.gain.value = [1, .3, .12][i]; o.connect(gg).connect(g); o.start(t); o.stop(t + 1.15); });
  } catch (e) {}
}

// ---------- Réponses ----------
function expected(n) { return { l: n.d % 7, a: n.alt, u: hasRhythm() && run.cfg.input === 'voice' && !n.arp ? n.dur : null }; }
function judge(item, n) {
  if (item.midi != null) { const ok = item.midi === noteMidi(n); return { letterOk: ok || (item.midi - noteMidi(n)) % 12 === 0, accOk: true, durOk: true, ok, missingDur: false, octaveOnly: !ok && (item.midi - noteMidi(n)) % 12 === 0 }; }
  const e = expected(n);
  const letterOk = item.l === e.l;
  const accOk = e.a === 0 ? (item.a === null || item.a === 0) : item.a === e.a;
  const durOk = e.u === null || item.u === e.u;
  return { letterOk, accOk, durOk, ok: letterOk && accOk && durOk, missingDur: e.u !== null && item.u === null };
}
const fullName = n => n.chord ? n.chord.name : noteName(n) + (hasRhythm() && !n.arp ? ' ' + DURNAME[n.dur] : '');

function startClock() { if (!run.t0) run.t0 = performance.now(); }

const journal = [];
let lastRaw = '';
function logJ(e) {
  const t = new Date(), hh = `${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')}`;
  journal.push(`${hh}  entendu « ${lastRaw.trim()} »  →  ${e}`);
  if (journal.length > 80) journal.shift();
  const el = $('jlist'); if (el) el.textContent = journal.slice().reverse().join('\n');
}
function answer(item) {
  if (!run || run.over) return 'ignored';
  if (isFree()) { if (!run.free.shown) { startClock(); run.free.btn.push(item); showFreeHeard(); if (run.free.btn.length >= run.line.notes.length) finishLine(); } return 'ok'; }
  const n = current(); if (!n) return 'ignored';
  if (n.chord) { if (item.midi == null) answerChord({ l: item.l, a: item.a, q: item.q || 'M' }); return 'ok'; }
  startClock();
  const j = judge(item, n);
  logJ(`compris ${NAMES[item.l]}${item.a === 1 ? '♯' : item.a === -1 ? '♭' : item.a === 0 ? '♮' : ''}${item.u ? ' ' + DURNAME[item.u] : ''}, attendu ${fullName(n)} : ${j.ok ? 'JUSTE' : j.letterOk && j.accOk && j.missingDur ? 'figure manquante' : 'FAUX'}`);
  if (j.ok) {
    if (run.triesHere === 0) run.first++;
    run.done++;
    n.state = 'ok'; play(n);
    flash('ok'); say(`Oui : ${fullName(n)}`, 'ok');
    advance();
    return 'ok';
  }
  if (j.letterOk && j.accOk && j.missingDur) { say('Bonne note. Et la figure ?', ''); return 'partial'; }
  if (j.octaveOnly) {
    run.triesHere++; run.errors++; flash('bad');
    say(`Bonne note, mais pas à la bonne octave : il fallait ${noteName(n)}${octFr(n.d)}.`, 'bad');
    if (run.cfg.reveal && run.triesHere >= 2) $('hint').textContent = `Elle est ${item.midi > noteMidi(n) ? 'plus grave' : 'plus aiguë'} que celle que tu as jouée.`;
    hud(); return 'bad';
  }
  run.triesHere++; run.errors++;
  const label = `${noteName(n)} · ${n.clef === 'treble' ? 'clé de sol' : 'clé de fa'} (${NAMES[n.d % 7]}${octFr(n.d)})`;
  store.miss[label] = (store.miss[label] || 0) + (run.triesHere === 1 ? 1 : 0); save();
  flash('bad');
  const said = NAMES[item.l] + (item.a === 1 ? ' dièse' : item.a === -1 ? ' bémol' : item.a === 0 ? ' bécarre' : '') + (item.u ? ' ' + DURNAME[item.u] : '');
  let why = '';
  if (j.letterOk && !j.accOk) why = n.sign ? ' Regarde le signe devant la note.' : ` Regarde l'armure.`;
  else if (j.letterOk && j.accOk && !j.durOk) why = ' La note est juste, pas la figure.';
  say(`Non, pas ${said}.${why}`, 'bad');
  const hints = [];
  if (j.letterOk && !j.accOk && !n.sign) hints.push('Armure : ' + sigText(n.sig) + '.');
  if (run.cfg.reveal && run.triesHere >= 2) hints.push(`Réponse : ${fullName(n)}. Dis-la pour continuer.`);
  $('hint').textContent = hints.join(' ');
  hud();
  return 'bad';
}

function advance() {
  const l = run.line;
  if (run.total && run.done >= run.total) { finish(); return; }
  const cur = l.notes[run.idx], nx = l.notes[run.idx + 1];
  if (cur && cur.arp && (!nx || nx.chordRef !== cur.chordRef)) { say(`Oui : ${cur.chordRef.full}`, 'ok'); logJ(`arpège ${cur.chordRef.full} : JUSTE`); cur.arpEnd = true; }
  if (nx) {
    run.idx++; run.triesHere = 0; nx.state = 'cur'; $('hint').textContent = ''; draw();
  } else if (cur && cur.arp) setTimeout(() => { if (!run.over) nextLineOrNote(); }, 700);
  else nextLineOrNote();
  hud();
}

function skip() {
  if (!run || run.over) return;
  startClock();
  const n = current(); if (!n) return;
  run.errors++; run.done++; n.state = 'bad';
  if (run.triesHere === 0) { const label = `${noteName(n)} · ${n.clef === 'treble' ? 'clé de sol' : 'clé de fa'} (${NAMES[n.d % 7]}${octFr(n.d)})`; store.miss[label] = (store.miss[label] || 0) + 1; save(); }
  say(`C'était ${fullName(n)}.`, 'bad');
  run.triesHere = 1; // ne compte pas comme juste du 1er coup
  advance();
}

let flashT;
function flash(k) { const s = $('sheet'); s.classList.remove('ok', 'bad'); void s.offsetWidth; s.classList.add(k); clearTimeout(flashT); flashT = setTimeout(() => s.classList.remove(k), 400); }
function say(t, k) { const m = $('msg'); m.textContent = t; m.className = k || ''; }

const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function elapsed() { return run.t0 ? ((run.t1 || performance.now()) - run.t0) / 1000 : 0; }
function hud() {
  $('sCount').textContent = run.total ? `${run.done}/${run.total}` : `${run.done}`;
  $('sFirst').textContent = run.done ? Math.round(100 * run.first / run.done) + ' %' : '–';
  $('sErr').textContent = run.errors;
  $('sTime').textContent = fmt(elapsed());
}
setInterval(() => run && !run.over && hud(), 500);

function finish() {
  run.over = true; run.t1 = performance.now(); hud();
  const secs = elapsed(), per = secs / run.done, pct = Math.round(100 * run.first / run.done);
  const c = run.cfg;
  const cfgTxt = [c.mode === 'free' ? 'lecture libre' : c.mode === 'line' ? 'partition' : c.mode === 'chords' ? (c.chordShape === 'arp' ? 'arpèges' : c.chordShape === 'mix' ? 'accords et arpèges' : 'accords') : 'notes', c.clef === 'both' ? 'sol+fa' : c.clef === 'treble' ? 'sol' : 'fa', c.accid ? 'altér.' : '', c.rhythm && c.mode !== 'notes' ? 'rythme' : ''].filter(Boolean).join(' · ');
  const prev = store.hist.filter(h => h.cfg === cfgTxt);
  const best = prev.length ? Math.min(...prev.map(h => h.per)) : null;
  const d = new Date();
  store.hist.push({ date: `${d.getDate()}/${d.getMonth() + 1}`, cfg: cfgTxt, n: run.done, pct, per: +per.toFixed(2),
    hm: `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`, err: run.errors, secs: Math.round(secs),
    key: c.mixKeys ? 'armures mélangées' : (KEYS.find(k => k[0] === +c.sig) || [0, ''])[1],
    inp: c.input === 'midi' ? 'piano USB' : c.input === 'piano' ? 'piano (micro)' : 'voix',
    src: tour ? (tour.kind === 'random' ? 'série aléatoire' : `parcours niveau ${tour.lvl}, ${tour.i + 1}/${tour.steps.length}`) : '',
    lvl: c.mode === 'chords' ? `niveau ${c.chordLevel} · ${c.chordShape === 'arp' ? 'arpèges' : 'plaqués'}` : `lignes sup. ${c.ledger}` });
  store.hist = store.hist.slice(-30); save();
  $('resBig').innerHTML = [[fmt(secs), 'temps total'], [per.toFixed(1) + ' s', 'par note'], [pct + ' %', 'justes du 1er coup'], [run.errors, 'erreurs']]
    .map(([a, b]) => `<span><b>${a}</b>${b}</span>`).join('');
  $('resMsg').textContent = best === null ? 'Première série avec ces réglages : c\'est ta référence.' :
    per < best ? `Nouveau record pour ces réglages (avant : ${best.toFixed(1)} s par note).` : `Ton record avec ces réglages : ${best.toFixed(1)} s par note.`;
  $('result').classList.add('show');
  tourFinish(per, pct, cfgTxt);
  say('Série terminée. Bravo pour la régularité !', 'ok');
  renderSide();
  $('result').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function renderSide() {
  const h = store.hist.slice(-10).reverse();
  if (h.length) {
    const mx = Math.max(...h.map(x => x.per), 1);
    $('hist').innerHTML = h.map(x => `<div title="${x.cfg}"><span>${x.date} · ${x.pct} %</span><span class="bar" style="width:${Math.max(4, 100 * x.per / mx)}%"></span><span>${x.per.toFixed(1)} s</span></div>`).join('') +
      '<span class="small">Plus la barre est courte, plus tu lis vite.</span>';
  }
  const m = Object.entries(store.miss).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  $('miss').innerHTML = m.length ? m.map(([k, v]) => `<li>${k} : ${v} fois</li>`).join('') : '<li class="small">Pas encore de données.</li>';
}

// ---------- Dictée ----------
let dict = null, phraseUsed = 0, skipInWord = 0, timer = null, listening = false;
// Position déjà traitée dans la phrase : mot n° phraseUsed, dont les skipInWord premières notes (un mot peut en contenir plusieurs, « récit » = ré si)
const resetPhrase = () => { phraseUsed = 0; skipInWord = 0; };
const consume = it => { phraseUsed = it.ws; skipInWord = it.sub + 1; };
const consumed = it => it.ws < phraseUsed || (it.ws === phraseUsed && it.sub < skipInWord);

let lastFinal = '', lastFinalT = 0;
const unheard = [];
function noteUnheard(t) {
  t = t.trim(); if (!t || unheard.includes(t)) return;
  unheard.unshift(t); unheard.length = Math.min(unheard.length, 8);
  $('unheard').hidden = false;
  $('unheardList').textContent = unheard.map(x => `« ${x} »`).join(', ');
}
// phraseUsed = nombre de mots déjà traités dans la phrase en cours
function handleText(text, final, slow) {
  clearTimeout(timer);
  if (isFree()) { freeText(text, final); return; }
  if (isChords() && current() && current().chord) {
    if (text.trim()) { lastRaw = text; $('heard').textContent = `Entendu : « ${text.trim()} »`; }
    const c = chordNameParse(text); if (!c) return;
    if (final || c.explicit) { timer = setTimeout(() => answerChord(c), final ? 0 : 500); } else timer = setTimeout(() => answerChord(c), 900);
    return;
  }
  if (final) {
    const now = Date.now();
    if (text.trim() === lastFinal && now - lastFinalT < 1500 && phraseUsed === 0 && skipInWord === 0) return; // doublon de Safari
    lastFinal = text.trim(); lastFinalT = now;
  }
  if (text.trim()) lastRaw = text;
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (phraseUsed >= words.length && words.length) { phraseUsed = words.length; skipInWord = 0; } // le texte a été raccourci en route
  const fresh = words.slice(phraseUsed).join(' ');
  if (fresh) $('heard').textContent = `Entendu : « ${fresh} »`;
  const all = parse(text, phraseUsed), items = all.filter(it => !consumed(it));
  if (!items.length) {
    if (final && fresh && !all.length) { noteUnheard(fresh); logJ('aucune note trouvée'); }
    if (final) resetPhrase();
    return;
  }
  for (let i = 0; i < items.length; i++) {
    const it = items[i], last = i === items.length - 1, complete = final || !last;
    const n = current(); if (!n || run.over) return;
    const e = expected(n), j = judge(it, n);
    const ready = j.ok && (it.a !== null || e.a === 0) && (e.u === null || it.u !== null); // note naturelle : validée tout de suite, sans attendre
    if (j.ok && (complete || ready)) { consume(it); answer(it); continue; }
    if (complete) {
      // tolérance : une note fausse suivie d'une note juste dans la même phrase = simple correction, pas d'erreur comptée
      const later = items.slice(i + 1).some(x => judge(x, n).ok);
      consume(it);
      if (!later) answer(it);
      continue;
    }
    // dernier mot encore en cours : on attend un tout petit peu la suite (« sol » … « bémol »)
    const wait = (j.ok ? 150 : 600) * (slow ? 3 : 1);
    timer = setTimeout(() => { if (!consumed(it)) { consume(it); answer(it); } }, wait);
    return;
  }
  if (final) resetPhrase();
}

function setMicUI(on) {
  listening = on;
  $('mic').classList.toggle('on', on);
  $('micTxt').textContent = on ? (S.input === 'midi' ? 'Piano relié' : 'J\'écoute… (arrêter)') : (S.input === 'piano' ? 'Écouter le piano' : S.input === 'midi' ? 'Relier le piano' : 'Parler');
}

function micClick() {
  unlockAudio();
  if (S.input === 'piano') { pianoClick(); return; }
  if (S.input === 'midi') { midiClick(); return; }
  if (!dict) { say('La voix n\'est pas disponible ici. Utilise les boutons en dessous.', 'bad'); return; }
  if (dict.active()) { dict.stop().catch(() => {}); return; }
  resetPhrase();
  startClock();
  const p = useLang ? dict.start({ language: 'fr' }) : dict.start();
  if (dict.isBrowser) startMeter();
  // (la version navigateur ignore la langue : elle est réglée sur fr-FR)
  p.then(() => say('Je t\'écoute : dis la note.', ''))
   .catch(e => {
     const c = e && e.code;
     if (c === 'unavailable' && useLang) { useLang = false; say('Réessaie : appuie encore sur « Parler ».', 'bad'); }
     else if (c === 'not_granted') say('Micro refusé. Tu peux l\'autoriser dans le menu Permissions de la page, ou utiliser les boutons.', 'bad');
     else if (c === 'rate_limited') say('Le micro est occupé, réessaie dans un instant.', 'bad');
     else if (c !== 'stopped' && c !== 'dismissed') say('Le micro n\'a pas démarré. Réessaie ou utilise les boutons.', 'bad');
   });
}
let useLang = true;
// ---------- Mode piano relié (MIDI) : les touches enfoncées arrivent directement, sans micro ----------
let midiAcc = null;
function midiNoteOn(m) {
  if (!run || run.over) return;
  if (isChords() && current() && current().chord) { chordMidi(m, true); $('heard').textContent = 'Touches : ' + [...chordHeld].sort((a, b) => a - b).map(x => { const [l, a] = pcName(x % 12, run.line.sig); return NAMES[l] + altWord(a); }).join(', '); return; }
  const n = current() || (run.line && run.line.notes[0]); if (!n) return;
  const [l, a] = pcName(((m % 12) + 12) % 12, n.sig);
  $('heard').textContent = `Touche jouée : ${NAMES[l]}${altWord(a)} ${Math.floor(m / 12) - 2}`;
  lastRaw = `touche MIDI ${m}`;
  answer({ l, a, u: null, midi: m });
}
function midiList() {
  const names = midiAcc ? Array.from(midiAcc.inputs.values()).map(i => i.name) : [];
  $('lvlWrap').hidden = false; $('lvl').style.width = names.length ? '100%' : '0%';
  $('lvlName').textContent = names.length ? 'Piano détecté : ' + names.join(', ') : 'Aucun piano détecté. Branche le câble USB du piano à l\'ordinateur (prise « USB COMPUTER » du Roland), allume le piano, puis appuie de nouveau sur le bouton.';
  return names.length;
}
function midiClick() {
  if (!navigator.requestMIDIAccess) { say('Ce navigateur ne sait pas lire un piano relié. Ouvre la page dans Chrome ou Edge sur l\'ordinateur.', 'bad'); return; }
  navigator.requestMIDIAccess().then(acc => {
    midiAcc = acc;
    const hook = () => acc.inputs.forEach(inp => {
      inp.onmidimessage = e => {
        const [st, note, vel] = e.data;
        if ((st & 0xf0) === 0x90 && vel > 0) midiNoteOn(note);
        else if ((st & 0xf0) === 0x80 || ((st & 0xf0) === 0x90 && vel === 0)) { if (isChords()) chordMidi(note, false); }
      };
    });
    hook();
    acc.onstatechange = () => { hook(); midiList(); };
    const k = midiList();
    setMicUI(true); $('micTxt').textContent = k ? 'Piano relié' : 'Chercher le piano';
    startClock();
    say(k ? 'Joue la note sur ton piano.' : 'Je ne vois pas encore ton piano.', k ? '' : 'bad');
  }).catch(() => say('Accès au piano refusé. Clique sur le cadenas à gauche de l\'adresse et autorise « Appareils MIDI ».', 'bad'));
}

// Indicateur de niveau : montre si le micro par défaut capte vraiment quelque chose
let meter = null;
async function startMeter() {
  if (meter) return;
  try {
    unlockAudio();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const an = ac.createAnalyser(); an.fftSize = 1024;
    ac.createMediaStreamSource(stream).connect(an);
    const buf = new Float32Array(an.fftSize);
    const label = (stream.getAudioTracks()[0] || {}).label || 'micro par défaut';
    $('lvlWrap').hidden = false; $('lvlName').textContent = 'Micro utilisé : ' + label;
    let peak = 0;
    meter = { stream, t: setInterval(() => {
      an.getFloatTimeDomainData(buf);
      let r = 0; for (const v of buf) r += v * v; r = Math.sqrt(r / buf.length);
      peak = Math.max(peak * 0.9, r);
      $('lvl').style.width = Math.min(100, peak * 400) + '%';
    }, 60) };
  } catch (e) { $('lvlWrap').hidden = false; $('lvlName').textContent = 'Impossible d\'ouvrir le micro : ' + (e.name || e); }
}
function stopMeter() { if (!meter) return; clearInterval(meter.t); meter.stream.getTracks().forEach(t => t.stop()); meter = null; $('lvl').style.width = '0%'; }

// ---------- Mode piano : on joue la note, le micro reconnaît la hauteur ----------
const noteMidi = n => 12 * (Math.floor(n.d / 7) + 1) + SEMI[n.d % 7] + n.alt;
let pz = null; // { stream, an, buf, loop }
function pitchOf(buf, sr) {
  let n = buf.length, rms = 0;
  for (let i = 0; i < n; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / n);
  if (rms < pianoThresh) return [-1, rms];
  let r1 = 0, r2 = n - 1; const th = 0.2 * Math.max(...buf.map(Math.abs));
  for (let i = 0; i < n / 2; i++) if (Math.abs(buf[i]) < th) { r1 = i; break; }
  for (let i = 1; i < n / 2; i++) if (Math.abs(buf[n - i]) < th) { r2 = n - i; break; }
  const b = buf.slice(r1, r2); n = b.length;
  const maxLag = Math.min(n - 1, Math.floor(sr / 50)), c = new Float32Array(maxLag + 2);
  for (let lag = 0; lag <= maxLag + 1; lag++) { let sum = 0; for (let j = 0; j < n - lag; j++) sum += b[j] * b[j + lag]; c[lag] = sum; }
  let d = 0; while (d < maxLag && c[d] > c[d + 1]) d++;
  let mv = -1, mp = -1;
  for (let i = d; i <= maxLag; i++) if (c[i] > mv) { mv = c[i]; mp = i; }
  if (mp <= 0 || mv < 0.3 * c[0]) return [-1, rms];
  const x1 = c[mp - 1], x2 = c[mp], x3 = c[mp + 1], a = (x1 + x3 - 2 * x2) / 2, bb = (x3 - x1) / 2;
  const T = a ? mp - bb / (2 * a) : mp;
  return [sr / T, rms];
}
let pianoThresh = 0.012;
function pcName(pc, sig) {
  const sharp = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [5, 1], [6, 0]];
  const flat = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [4, -1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];
  return (sig < 0 ? flat : sharp)[pc];
}
async function pianoClick() {
  if (pz) { stopPiano(); return; }
  try {
    unlockAudio();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const src = ac.createMediaStreamSource(stream), an = ac.createAnalyser();
    an.fftSize = 2048; src.connect(an);
    pz = { stream, an, buf: new Float32Array(an.fftSize), hist: [], armed: true, quiet: 0 };
    pz.loop = setInterval(pianoTick, 45);
    setMicUI(true); $('micTxt').textContent = 'J\'écoute le piano… (arrêter)';
    startClock();
    say('Joue la note sur ton piano.', '');
  } catch (e) {
    say('Micro refusé ou indisponible. Sur iPhone, ouvre la page dans Safari et autorise le micro.', 'bad');
  }
}
function stopPiano() {
  if (!pz) return;
  clearInterval(pz.loop); pz.stream.getTracks().forEach(t => t.stop()); pz = null; setMicUI(false);
}
function pianoTick() {
  if (!pz || !run || run.over) return;
  pz.an.getFloatTimeDomainData(pz.buf);
  const [f, rms] = pitchOf(Array.from(pz.buf), ac.sampleRate);
  if (f < 0) { pz.quiet++; if (pz.quiet >= 3) { pz.armed = true; pz.hist = []; } return; }
  pz.quiet = 0;
  const midi = Math.round(69 + 12 * Math.log2(f / 440));
  pz.hist.push(midi); if (pz.hist.length > 4) pz.hist.shift();
  const stable = pz.hist.length >= 3 && pz.hist.slice(-3).every(m => m === midi);
  if (!stable) return;
  const n = current(); if (!n) return;
  const want = noteMidi(n);
  const [l, a] = pcName(((midi % 12) + 12) % 12, n.sig);
  $('heard').textContent = `Entendu : ${NAMES[l]}${altWord(a)} ${Math.floor(midi / 12) - 2}`;
  const ok = run.cfg.octave ? midi === want : (midi - want) % 12 === 0;
  if (!pz.armed && midi === pz.lastJudged) return; // même note qui résonne encore : on attend
  pz.armed = false; pz.lastJudged = midi;
  if (ok) { pz.lastWrong = false; const e = expected(n); answer({ l: e.l, a: e.a === 0 ? null : e.a, u: e.u }); pz.hist = []; }
  else {
    pz.lastWrong = midi;
    if ((midi - want) % 12 === 0) { say('Bonne note, mais pas à la bonne octave.', 'bad'); flash('bad'); return; }
    answer({ l, a, u: null });
  }
}

function browserDictation(SR) {
  const h = { p: [], f: [], s: [] };
  let rec = null, want = false, state = 'idle';
  const setState = (st, reason) => { state = st; h.s.forEach(fn => fn({ state: st, reason })); };
  function make() {
    const r = new SR();
    r.lang = 'fr-FR'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 5;
    r.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) { const alts = Array.from(e.results[i]).map(a => a.transcript); h.p.forEach(fn => fn({ text: '' })); h.f.forEach(fn => fn({ text: t, alts })); }
        else interim += t;
      }
      if (interim) h.p.forEach(fn => fn({ text: interim }));
    };
    r.onerror = e => {
      const msg = {
        'not-allowed': 'Micro bloqué pour cette page. Clique sur le cadenas (ou les « … » de l\'appli), puis Autorisations du site, et autorise le micro.',
        'service-not-allowed': 'Le navigateur refuse la reconnaissance vocale. Essaie dans Chrome ou Edge, et autorise le micro.',
        'audio-capture': 'Aucun micro trouvé. Vérifie que le micro est branché et choisi comme micro par défaut (paramètres du site, ou paramètres de Windows).',
        'network': 'La reconnaissance vocale a besoin d\'Internet et n\'a pas pu joindre le service. Vérifie la connexion, ou essaie dans Chrome.',
        'language-not-supported': 'Le français n\'est pas disponible pour la reconnaissance dans ce navigateur.'
      }[e.error];
      if (msg) { want = false; say(msg, 'bad'); setState('idle', 'error'); }
    };
    r.onaudiostart = () => say('Micro ouvert : dis la note.', '');
    r.onend = () => { if (!want) { setState('idle', 'stopped'); return; } try { r.start(); } catch (e) { try { rec = make(); rec.start(); } catch (e2) { want = false; setState('idle', 'upstream_error'); } } };
    return r;
  }
  return {
    isBrowser: true,
    start() {
      want = true;
      try { rec = make(); rec.start(); setState('listening'); return Promise.resolve(); }
      catch (e) { want = false; setState('idle', 'upstream_error'); return Promise.reject({ code: 'upstream_error' }); }
    },
    stop() { want = false; try { rec && rec.stop(); } catch (e) {} return Promise.resolve(); },
    active() { return state !== 'idle'; },
    onPartial(fn) { h.p.push(fn); }, onFinal(fn) { h.f.push(fn); }, onState(fn) { h.s.push(fn); }
  };
}


(async () => {
  // Hors de claude.ai (page autonome), on utilise la reconnaissance vocale du navigateur (Safari iPhone compris)
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR && window.top === window && !(window.claude && window.claude.use)) dict = browserDictation(SR);
  else try {
    dict = window.claude && window.claude.use ? await window.claude.use('dictation') : null;
  } catch (e) { dict = null; }
  if (!dict) { $('mic').hidden = S.input === 'voice'; say('Dis la note dans le champ (micro du clavier), ou touche les boutons.', ''); $('micNote').textContent = 'Le bouton « Parler » n\'existe pas dans ce navigateur ou cette application (iPhone, Safari, appli Claude). Utilise le champ sous la portée avec le micro du clavier, ou les boutons. Sur ordinateur, Chrome ou Edge donnent le bouton « Parler ».'; return; }
  dict.onPartial(({ text }) => { if (text) handleText(text, false); });
  dict.onFinal(({ text, alts }) => {
    // Si la meilleure hypothèse ne contient aucune note, on prend la suivante qui en contient.
    // Le choix ne dépend jamais de la note attendue : une note fausse reste fausse.
    if (alts && !parse(text, phraseUsed).filter(it => !consumed(it)).length) { const alt = alts.slice(1).find(a => parse(a).length); if (alt) text = alt; }
    handleText(text, true);
  });
  dict.onState(({ state, reason }) => {
    setMicUI(state !== 'idle');
    if (state === 'idle') stopMeter();
    if (state === 'idle' && reason === 'hidden') say('Micro coupé (page cachée). Appuie sur « Parler » pour reprendre.', '');
    if (state === 'idle' && reason === 'unavailable') { useLang = false; }
    if (state === 'idle' && reason === 'not_granted') say('Micro refusé. Autorise-le dans les réglages du navigateur, ou utilise les boutons.', 'bad');
  });
})();

// ---------- Boutons ----------
function renderPad() {
  const C = (run && run.cfg) || S;
  const rh = C.mode !== 'notes' && C.mode !== 'chords' && C.rhythm;
  $('alts').innerHTML = [['1', '♯ dièse'], ['-1', '♭ bémol'], ['0', '♮ bécarre']].map(([v, t]) => `<button type="button" data-a="${v}" class="${String(pending.a) === v ? 'arm' : ''}">${t}</button>`).join('');
  $('durs').hidden = !rh;
  $('durs').innerHTML = DURS.map(([v, t]) => `<button type="button" data-u="${v}" class="${pending.u === v ? 'arm' : ''}">${t}</button>`).join('');
  $('noteBtns').innerHTML = NAMES.map((t, i) => `<button type="button" data-l="${i}">${t}</button>`).join('');
  const ch = C.mode === 'chords';
  $('quals').hidden = !ch;
  if (ch) $('quals').innerHTML = (+C.chordLevel >= 3 ? ['M', 'm', 'dim', '7', 'M7', 'm7', 'm7b5'] : ['M', 'm']).map(q => `<button type="button" data-q="${q}" class="${pending.q === q ? 'arm' : ''}">${QUAL[q]}</button>`).join('');
  $('padTitle').textContent = C.mode === 'chords' ? 'Sans micro : choisis le type d\'accord, puis touche sa fondamentale' : rh ? 'Sans micro : altération si besoin, figure, puis la note' : 'Sans micro : touche l\'altération si besoin, puis la note';
}
$('pad').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  unlockAudio();
  if (b.dataset.a !== undefined) { const v = +b.dataset.a; pending.a = pending.a === v ? null : v; renderPad(); return; }
  if (b.dataset.u !== undefined) { pending.u = pending.u === b.dataset.u ? null : b.dataset.u; renderPad(); return; }
  if (b.dataset.q !== undefined) { pending.q = b.dataset.q; renderPad(); return; }
  if (b.dataset.l !== undefined) {
    const r = answer({ l: +b.dataset.l, a: pending.a, u: pending.u, q: pending.q });
    if (r !== 'partial') { pending = { a: null, u: null, q: pending.q }; }
    renderPad();
  }
});

function renderKeys() {
  $('keys').innerHTML = KEYS.map(([s, t]) => `<button type="button" data-k="${s}" aria-pressed="${S.keys.includes(s)}">${t}${s ? ' (' + Math.abs(s) + (s > 0 ? '♯' : '♭') + ')' : ''}</button>`).join('');
}
$('keys').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const s = +b.dataset.k;
  S.keys = S.keys.includes(s) ? S.keys.filter(x => x !== s) : [...S.keys, s];
  if (!S.keys.length) S.keys = [0];
  persist(); renderKeys();
});
document.querySelector('.presets').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const p = b.dataset.p;
  S.keys = p === 'mine' ? [0, 1, 2, -1] : p === 'd3' ? [-3, -2, -1, 0, 1, 2, 3] : KEYS.map(k => k[0]);
  persist(); renderKeys(); newRun();
});

function persist() { store.settings = S; save(); }
['chordLevel', 'chordShape', 'input', 'mode', 'clef', 'ledger', 'len'].forEach(id => { $(id).value = S[id]; $(id).addEventListener('change', () => { S[id] = $(id).value; if (id === 'input') { stopPiano(); if (dict && dict.active()) dict.stop().catch(() => {}); $('mic').hidden = false; $('micTxt').textContent = S.input === 'piano' ? 'Écouter le piano' : S.input === 'midi' ? 'Relier le piano' : 'Parler'; } persist(); renderPad(); $('chordOpts').hidden = S.mode !== 'chords'; newRun(); }); });
$('chordOpts').hidden = S.mode !== 'chords';
$('sig').innerHTML = KEYS.map(([s, t]) => `<option value="${s}">${t}${s ? ' (' + Math.abs(s) + (s > 0 ? '♯' : '♭') + ')' : ''}</option>`).join('');
$('sig').value = S.sig;
$('sig').addEventListener('change', () => { S.sig = +$('sig').value; persist(); newRun(); });
$('mixKeys').checked = S.mixKeys; $('mixBox').hidden = !S.mixKeys; $('sig').disabled = S.mixKeys;
$('mixKeys').addEventListener('change', () => { S.mixKeys = $('mixKeys').checked; $('mixBox').hidden = !S.mixKeys; $('sig').disabled = S.mixKeys; persist(); newRun(); });
['octave', 'accid', 'rhythm', 'reveal', 'sound'].forEach(id => { $(id).checked = S[id]; $(id).addEventListener('change', () => { S[id] = $(id).checked; persist(); renderPad(); if (id === 'accid' || id === 'rhythm') newRun(); else run.cfg[id] = S[id]; }); });

$('mic').addEventListener('click', micClick);
$('fdone').addEventListener('click', () => { if (isFree()) finishLine(); });
$('fnext').addEventListener('click', () => { if (isFree()) nextFree(); });
$('freeRes').addEventListener('click', e => {
  const b = e.target.closest('button[data-i]'); if (!b || !isFree()) return;
  const n = run.line.notes[+b.dataset.i];
  n.state = n.state === 'ok' ? (n.said ? 'bad' : 'miss') : 'ok';
  renderFree();
});
// Champ texte : marche avec la dictée du clavier de l'iPhone (ou en tapant)
let clrT;
$('say').addEventListener('focus', unlockAudio);
$('say').addEventListener('input', () => {
  const v = $('say').value, n = v.trim().split(/\s+/).filter(Boolean).length;
  if (n < phraseUsed) { phraseUsed = n; skipInWord = 0; }
  handleText(v, false, true);
  clearTimeout(clrT);
  clrT = setTimeout(() => { if ($('say').value.trim().split(/\s+/).filter(Boolean).length <= phraseUsed) { $('say').value = ''; resetPhrase(); } }, 2500);
});
$('say').addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); clearTimeout(clrT); handleText($('say').value, true); $('say').value = ''; resetPhrase(); }
});
$('sayClr').addEventListener('click', () => { $('say').value = ''; resetPhrase(); clearTimeout(timer); $('say').focus(); });
$('skip').addEventListener('click', skip);
$('restart').addEventListener('click', () => { newRun(); say('Nouvelle série. Dis la note.', ''); });
$('again').addEventListener('click', () => { if (tour && tour.kind === 'random') startRandom(); else if (tour && tour.i + 1 >= tour.steps.length && tour.res.length === tour.steps.length && $('again').textContent === 'Refaire le parcours') startTour(); else if (tour) startStep(); else newRun(); say('C\'est reparti. Dis la note.', ''); window.scrollTo({ top: 0, behavior: 'smooth' }); });
$('jcopy').addEventListener('click', () => { const txt = journal.join('\n') || '(vide)'; navigator.clipboard.writeText(txt).then(() => { $('jcopy').textContent = 'Copié !'; setTimeout(() => $('jcopy').textContent = 'Copier le journal', 1500); }).catch(() => { $('jlist').focus(); }); });
$('jclear').addEventListener('click', () => { journal.length = 0; $('jlist').textContent = ''; });
function resultsText() {
  const d = new Date();
  const L = [`Lecture à la dictée : mes résultats (copiés le ${d.getDate()}/${d.getMonth() + 1} à ${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')})`, '', 'Dernières séries (de la plus ancienne à la plus récente) :'];
  const h = store.hist.slice(-15);
  if (!h.length) L.push('(aucune série terminée)');
  h.forEach(x => L.push('- ' + [x.date + (x.hm ? ' ' + x.hm : ''), x.src, x.cfg, x.key, x.lvl, x.inp, `${x.n} ${/^accords/.test(x.cfg || '') ? 'accords' : 'notes'}`,
    `${String(x.per.toFixed(1)).replace('.', ',')} s par ${/^accords/.test(x.cfg || '') ? 'accord' : 'note'}`, `${x.pct} % justes du 1er coup`,
    x.err != null ? `${x.err} erreur${x.err > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')));
  const m = Object.entries(store.miss).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 12);
  L.push('', 'Mes pièges (les plus ratés) :');
  if (!m.length) L.push('(aucun)');
  m.forEach(([k, v]) => L.push(`- ${k} : ${v} fois`));
  return L.join('\n');
}
$('rcopy').addEventListener('click', () => {
  const txt = resultsText(), b = $('rcopy');
  const done = () => { b.textContent = 'Copié ! Colle-le-moi dans la conversation'; setTimeout(() => b.textContent = 'Copier mes résultats', 2500); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done).catch(() => { $('rtext').hidden = false; $('rtext').value = txt; $('rtext').select(); });
  else { $('rtext').hidden = false; $('rtext').value = txt; $('rtext').select(); }
});
// ---------- Série aléatoire et parcours ----------
const STEP_NAMES = { sol: 'notes, clé de sol', fa: 'notes, clé de fa', accSol: 'accords, clé de sol', accFa: 'accords, clé de fa', arpSol: 'arpèges, clé de sol', arpFa: 'arpèges, clé de fa' };
const ORDERS = {
  his: ['sol', 'sol', 'fa', 'fa', 'accSol', 'accFa', 'arpSol', 'arpFa'],
  alt: ['sol', 'fa', 'sol', 'fa', 'accSol', 'accFa', 'arpSol', 'arpFa'],
  clef: ['sol', 'sol', 'accSol', 'arpSol', 'fa', 'fa', 'accFa', 'arpFa'],
  shuffle: null
};
// Niveaux du parcours : une armure par niveau, accords de plus en plus riches
const LEVELS = [[0, 'Do majeur'], [1, 'Sol majeur'], [-1, 'Fa majeur'], [2, 'Ré majeur'], [-2, 'Si♭ majeur'], [3, 'La majeur'], [-3, 'Mi♭ majeur'], [4, 'Mi majeur / do♯ mineur']];
const tourLvl = () => Math.min(8, Math.max(1, +store.tourLvl || 1));
function levelCfg(n) { return { sig: LEVELS[n - 1][0], mixKeys: false, accid: false, chordLevel: n <= 3 ? '1' : n <= 6 ? '2' : '3', ledger: n <= 4 ? '1' : '2' }; }
function levelTxt(n) { const [sg, name] = LEVELS[n - 1]; return `Niveau ${n} · ${name} · ${sg === 0 ? 'aucune altération' : sigText(sg)}`; }
function stepCfg(k) {
  const len = +(S.tourLen || 48), notesMode = S.mode === 'chords' ? 'line' : S.mode;
  const clef = /Fa|^fa/.test(k) ? 'bass' : 'treble';
  const lv = tour && tour.kind === 'tour' ? levelCfg(tour.lvl) : {};
  if (k === 'sol' || k === 'fa') return Object.assign(lv, { mode: notesMode, clef, len: String(len) });
  return Object.assign(lv, { mode: 'chords', clef, chordShape: k.startsWith('arp') ? 'arp' : 'block', len: String(len) }); // 48 notes = 16 accords
}
function startStep() { const k = tour.steps[tour.i]; newRun(stepCfg(k)); say(`${tour.kind === 'random' ? 'Série aléatoire' : `Série ${tour.i + 1} sur ${tour.steps.length}`} : ${STEP_NAMES[k]}.`, ''); window.scrollTo({ top: 0, behavior: 'smooth' }); }
function startRandom() { tour = { kind: 'random', steps: [pick(Object.keys(STEP_NAMES))], i: 0, res: [] }; startStep(); }
function startTour() {
  let steps = ORDERS[S.tourOrder || 'his'];
  if (!steps) { steps = ORDERS.his.slice(); for (let i = steps.length - 1; i > 0; i--) { const j = rnd(i + 1); [steps[i], steps[j]] = [steps[j], steps[i]]; } }
  tour = { kind: 'tour', steps, i: 0, res: [], lvl: tourLvl() }; startStep();
}
function renderTour() {
  const b = $('tourInfo'); if (!b) return;
  if (!tour) { b.hidden = true; return; }
  const k = tour.steps[tour.i];
  b.hidden = false;
  $('tourTxt').textContent = tour.kind === 'random' ? `Série aléatoire : ${STEP_NAMES[k]}` : `${levelTxt(tour.lvl)}. Série ${tour.i + 1} sur ${tour.steps.length} : ${STEP_NAMES[k]}` + (tour.steps[tour.i + 1] ? ` (ensuite : ${STEP_NAMES[tour.steps[tour.i + 1]]})` : ' (dernière)');
}
function tourFinish(per, pct, cfgTxt) {
  $('tourNext').hidden = true; $('again').textContent = 'Recommencer';
  if (!tour) return;
  tour.res.push({ k: tour.steps[tour.i], per, pct, err: run.errors });
  if (tour.kind === 'random') { $('again').textContent = 'Autre série aléatoire'; return; }
  if (tour.i + 1 < tour.steps.length) {
    $('tourNext').hidden = false; $('tourNext').textContent = `Série suivante (${tour.i + 2}/${tour.steps.length}) : ${STEP_NAMES[tour.steps[tour.i + 1]]}`;
    $('again').textContent = 'Refaire cette série';
  } else {
    const r = tour.res, avg = Math.round(r.reduce((a, x) => a + x.pct, 0) / r.length);
    const worst = r.slice().sort((a, b) => a.pct - b.pct || b.per - a.per)[0];
    store.tourOk = avg >= 95 ? (store.tourOk || 0) + 1 : 0; save();
    const up = store.tourOk >= 2 && tour.lvl < 8;
    $('tourNext').hidden = !up;
    if (up) $('tourNext').textContent = `Passer au niveau ${tour.lvl + 1} : ${LEVELS[tour.lvl][1]}`;
    const adv = up ? `Deux parcours de suite à 95 % ou plus : tu peux passer au niveau ${tour.lvl + 1}.` : avg >= 95 ? 'Encore un parcours à 95 % ou plus et je te propose le niveau suivant.' : 'Pour monter de niveau : deux parcours de suite à 95 % ou plus.';
    $('resMsg').innerHTML = `<b>Parcours terminé (niveau ${tour.lvl}) !</b> ${avg} % justes du 1er coup en moyenne. ${worst.pct < 95 ? `À retravailler : ${STEP_NAMES[worst.k]} (${worst.pct} %). ` : ''}${adv}<br>` +
      r.map((x, i) => `${i + 1}. ${STEP_NAMES[x.k]} : ${x.per.toFixed(1)} s, ${x.pct} %`).join('<br>');
    $('again').textContent = 'Refaire le parcours';
  }
}
$('btnRandom').addEventListener('click', () => { unlockAudio(); startRandom(); });
$('btnTour').addEventListener('click', () => { unlockAudio(); startTour(); });
$('tourStop').addEventListener('click', () => newRun());
$('tourNext').addEventListener('click', () => {
  if (tour.i + 1 >= tour.steps.length) { setLvl(tour.lvl + 1); startTour(); return; }
  tour.i++; startStep();
});
function setLvl(n) { n = Math.min(8, Math.max(1, n)); if (n !== tourLvl()) store.tourOk = 0; store.tourLvl = n; save(); $('tourLvl').value = String(n); $('lvlInfo').textContent = levelTxt(n); }
$('tourLvl').innerHTML = LEVELS.map(([sg, name], i) => `<option value="${i + 1}">${i + 1}. ${name}</option>`).join('');
$('tourLvl').addEventListener('change', () => setLvl(+$('tourLvl').value));
setLvl(tourLvl());
['tourOrder', 'tourLen'].forEach(id => { $(id).value = S[id] || (id === 'tourOrder' ? 'his' : '48'); $(id).addEventListener('change', () => { S[id] = $(id).value; persist(); }); });
$('rcopy2').addEventListener('click', () => { $('rcopy').click(); $('rcopy2').textContent = 'Copié !'; setTimeout(() => $('rcopy2').textContent = 'Copier mes résultats', 2500); });
$('clearMiss').addEventListener('click', () => { store.miss = {}; save(); renderSide(); });
document.addEventListener('keydown', e => {
  if (e.target.closest('select,input')) return;
  if (e.code === 'Space' && !e.repeat && !e.target.closest('button')) { e.preventDefault(); micClick(); }
  if (e.key === 'Enter' && isFree() && !e.target.closest('button')) { e.preventDefault(); run.free.shown ? nextFree() : finishLine(); }
});
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => run && draw(), 200); });

renderPad(); renderKeys(); renderSide(); setMicUI(false);
newRun();
if (!window.Vex) addEventListener('load', () => run && draw());

// pour les tests
window.__lecture = { chordMidi, chordNameParse, midiNoteOn, nextFree, finishLine, parse, keyAlter, judge: (it, n) => judge(it, n), get run() { return run; }, answer, handleText, noteName };
}

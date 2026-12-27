'use strict';
// « Je joue, ça écrit » : piano MIDI (USB) → partition sur deux portées, MusicXML et MIDI.
// Unité de temps interne : la double croche (4 par noire).
const VF = Vex.Flow;
const $ = id => document.getElementById(id);

// ---------- Théorie ----------
const KEYS = [
  [0, 'Do majeur / la mineur'], [1, 'Sol majeur / mi mineur (1♯)'], [2, 'Ré majeur / si mineur (2♯)'], [3, 'La majeur / fa♯ mineur (3♯)'], [4, 'Mi majeur / do♯ mineur (4♯)'], [5, 'Si majeur (5♯)'], [6, 'Fa♯ majeur (6♯)'],
  [-1, 'Fa majeur / ré mineur (1♭)'], [-2, 'Si♭ majeur / sol mineur (2♭)'], [-3, 'Mi♭ majeur / do mineur (3♭)'], [-4, 'La♭ majeur / fa mineur (4♭)'], [-5, 'Ré♭ majeur (5♭)'], [-6, 'Sol♭ majeur (6♭)']
];
const VFKEY = { '-6': 'Gb', '-5': 'Db', '-4': 'Ab', '-3': 'Eb', '-2': 'Bb', '-1': 'F', 0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F#' };
const LETTERS = 'CDEFGAB', NAT = [0, 2, 4, 5, 7, 9, 11];
const SHARPS = [3, 0, 4, 1, 5, 2, 6], FLATS = [6, 2, 5, 1, 4, 0, 3];
const FR = ['do', 'ré', 'mi', 'fa', 'sol', 'la', 'si'];
const keyAlt = (sig, L) => sig > 0 && SHARPS.slice(0, sig).includes(L) ? 1 : sig < 0 && FLATS.slice(0, -sig).includes(L) ? -1 : 0;
// Orthographe d'une note MIDI dans l'armure : note de la gamme si possible, sinon dièse (armures à dièses) ou bémol (à bémols)
function spell(midi, sig) {
  const pc = ((midi % 12) + 12) % 12;
  for (let L = 0; L < 7; L++) { const a = keyAlt(sig, L); if ((NAT[L] + a + 12) % 12 === pc) return mk(L, a); }
  const pref = sig >= 0 ? [0, 1, -1] : [0, -1, 1];
  for (const a of pref) for (let L = 0; L < 7; L++) if ((NAT[L] + a + 12) % 12 === pc) return mk(L, a);
  function mk(L, a) { return { L, a, oct: Math.floor((midi - a - NAT[L]) / 12) - 1 }; }
}

// ---------- Réglages ----------
const LS = 'partition-v1';
let st = { tempo: 72, meter: '4/4', key: 0, quant: '6', split: 60, title: 'Mon morceau', click: true, countin: true, takes: [] };
try { Object.assign(st, JSON.parse(localStorage.getItem(LS)) || {}); } catch (e) {}
// Unité de temps : 1/12 de noire (double croche = 3, croche de triolet = 4). Les prises d'avant comptaient en doubles croches.
function migrate(p) {
  if (!p || p.unit === 12) return p;
  const x3 = v => +(v * 3).toFixed(3);
  (p.takes || []).forEach(t => t.forEach(n => { if (n.m !== undefined) { n.on = x3(n.on); n.off = x3(n.off); } else n.t = x3(n.t); }));
  if (p.breaks) p.breaks = p.breaks.map(b => b * 3);
  ['fingers', 'arrows', 'notes'].forEach(k => { if (p[k]) p[k] = Object.fromEntries(Object.entries(p[k]).map(([key, v]) => { const a = key.split(':'); a[1] = +a[1] * 3; return [a.join(':'), v]; })); });
  if (p.handOv) p.handOv = Object.fromEntries(Object.entries(p.handOv).map(([key, v]) => { const a = key.split(':'); a[0] = +a[0] * 3; return [a.join(':'), v]; }));
  p.quant = { 2: '6', 1: '3' }[p.quant] || p.quant || '6';
  p.unit = 12; return p;
}
migrate(st); Object.values(st.pieces || {}).forEach(migrate);
// Morceaux enregistrés sur l'appareil : chaque morceau garde ses notes, ses réglages et ses corrections
const PIECE = ['unit', 'title', 'tempo', 'meter', 'key', 'quant', 'split', 'takes', 'fingers', 'arrows', 'notes', 'handOv', 'breaks', 'octMark', 'homeLay', 'homePer'];
const snap = () => Object.fromEntries(PIECE.filter(k => st[k] !== undefined).map(k => [k, st[k]]));
st.pieces = st.pieces || {};
if (!st.cur) st.cur = 'p' + Date.now();
const save = () => {
  if (st.takes && st.takes.length) st.pieces[st.cur] = Object.assign(snap(), { date: new Date().toLocaleDateString('fr-FR') });
  try { localStorage.setItem(LS, JSON.stringify(st)); } catch (e) { say('Mémoire du navigateur pleine : supprime un vieux morceau.', 'bad'); }
  if (typeof renderLib === 'function') renderLib();
};
$('key').innerHTML = KEYS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
$('split').innerHTML = Array.from({ length: 25 }, (_, i) => 48 + i).map(m => { const s = spell(m, 0); return `<option value="${m}">${FR[s.L]}${s.a ? '♯' : ''}${s.oct}${m === 60 ? ' (do du milieu)' : ''}</option>`; }).join('');
['tempo', 'meter', 'key', 'quant', 'split', 'title'].forEach(id => {
  $(id).value = st[id];
  $(id).addEventListener('change', () => { st[id] = id === 'key' || id === 'split' || id === 'tempo' ? +$(id).value : $(id).value; save(); render(); });
});
['click', 'countin'].forEach(id => { $(id).checked = st[id]; $(id).addEventListener('change', () => { st[id] = $(id).checked; save(); }); });
const meter = () => { const [n, d] = st.meter.split('/').map(Number); return { n, d, len: n * 48 / d, beat: d === 8 ? 18 : 12 }; };
const u16 = () => 60 / st.tempo / 12; // durée d'une unité (1/12 de noire) en secondes

// ---------- Audio ----------
let ac = null;
function audio() { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; }
function click(t, strong) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.value = strong ? 1600 : 1000;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(strong ? 0.5 : 0.3, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.08);
}
function tone(midi, t, dur) {
  const f = 440 * Math.pow(2, (midi - 69) / 12), g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.06, t + 0.3);
  g.gain.setValueAtTime(0.06, t + Math.max(0.02, dur - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
  [[1, 'triangle'], [2, 'sine']].forEach(([m, type], i) => { const o = ac.createOscillator(), gg = ac.createGain(); o.type = type; o.frequency.value = f * m; gg.gain.value = i ? 0.25 : 1; o.connect(gg).connect(g); o.start(t); o.stop(t + dur + 0.3); });
  g.connect(ac.destination);
}

// ---------- MIDI ----------
let midiAcc = null, rec = null, playing = null;
const held = new Map();
async function connect() {
  if (!navigator.requestMIDIAccess) { say('Ce navigateur ne lit pas le MIDI. Utilise Chrome ou Edge sur ordinateur.', 'bad'); return; }
  try { midiAcc = await navigator.requestMIDIAccess(); } catch (e) { say('Accès MIDI refusé. Autorise-le dans Chrome (icône à gauche de l\'adresse).', 'bad'); return; }
  const bind = () => {
    let n = 0;
    midiAcc.inputs.forEach(i => { i.onmidimessage = onMidi; n++; });
    const outs = [...midiAcc.outputs.values()];
    $('out').innerHTML = '<option value="synth">Son de l\'ordinateur</option>' + outs.map(o => `<option value="${o.id}">Sur le piano (${o.name})</option>`).join('');
    if (outs.length) $('out').value = outs[0].id;
    $('connect').textContent = n ? 'Piano relié ✓' : 'Aucun piano trouvé : réessayer';
    $('rec').disabled = !n; $('more').disabled = !n || !st.takes.length;
    if (n) say('Piano relié. Choisis tempo, mesure et armure, puis « Enregistrer ».', '');
    else say('Aucun piano détecté. Vérifie le câble USB et que le piano est allumé.', 'bad');
  };
  midiAcc.onstatechange = bind; bind();
}
function onMidi(e) {
  const [s, d1, d2] = e.data, cmd = s & 0xf0;
  const ts = e.timeStamp || performance.now();
  if (cmd === 0x90 && d2 > 0) noteOn(d1, d2, ts);
  else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) noteOff(d1, ts);
  else if (cmd === 0xb0 && d1 === 64 && rec) { // pédale de sustain
    const down = d2 >= 64, p = rec.pos(ts);
    if (down !== rec.pedDown && p > -2) { rec.notes.push({ ped: down ? 1 : 0, t: +p.toFixed(3) }); rec.pedDown = down; if (down) render(); }
  }
}
function noteOn(m, v, ts) {
  if (!rec) return;
  const p = rec.pos(ts); if (p < -2) return; // joué pendant le décompte : ignoré
  held.set(m, { m, v, on: p });
}
function noteOff(m, ts) {
  if (!rec || !held.has(m)) return;
  const n = held.get(m); held.delete(m);
  n.off = rec.pos(ts); rec.notes.push(n); render();
}

// ---------- Enregistrement ----------
function takeEnd() { // première mesure libre après la dernière prise
  const M = meter().len; let end = 0;
  st.takes.concat(rec ? [rec.notes] : []).forEach(t => t.forEach(n => { if (n.m !== undefined) end = Math.max(end, quant(n.off)); }));
  return Math.ceil(end / M) * M;
}
function startRec(append) {
  stopPlay(); audio();
  const M = meter(), u = u16(), off = append ? takeEnd() : 0;
  if (!append) st.takes = [];
  const lead = st.countin ? M.len * u : 0;
  const t0 = ac.currentTime + 0.15 + lead; // premier temps de la mesure 1
  const perf0 = performance.now() + (t0 - ac.currentTime) * 1000;
  rec = { notes: [], off, t0, pos: ts => off + (ts - perf0) / 1000 / u, next: t0 - lead, k: st.countin ? -M.len / M.beat : 0 };
  held.clear();
  const beats = M.len / M.beat;
  $('beat').innerHTML = Array.from({ length: beats }, () => '<i></i>').join('');
  rec.timer = setInterval(() => {
    while (rec && rec.next < ac.currentTime + 0.12) {
      const k = rec.k, b = ((k % beats) + beats) % beats;
      if (st.click || k < 0) click(rec.next, b === 0);
      const at = (rec.next - ac.currentTime) * 1000;
      setTimeout(() => {
        if (!rec) return;
        [...$('beat').children].forEach((el, i) => el.classList.toggle('on', i === b));
        say(k < 0 ? `Prépare-toi… ${-k}` : `● J'enregistre, mesure ${Math.floor((rec.off / M.len) + k / beats) + 1}`, 'rec');
      }, Math.max(0, at));
      rec.next += M.beat * u; rec.k++;
    }
  }, 25);
  ['rec', 'more', 'play', 'xml', 'mid', 'undo', 'clear'].forEach(id => $(id).disabled = true);
  $('stop').disabled = false;
}
function stopRec() {
  if (!rec) return;
  clearInterval(rec.timer);
  const end = rec.pos(performance.now());
  held.forEach(n => { n.off = end; rec.notes.push(n); }); held.clear();
  if (rec.notes.some(n => n.m !== undefined)) st.takes.push(rec.notes.filter(n => n.ped !== undefined || n.off > -1).map(n => n.ped !== undefined ? n : ({ m: n.m, v: n.v, on: +n.on.toFixed(3), off: +n.off.toFixed(3) })));
  rec = null; save();
  $('beat').innerHTML = '';
  say(st.takes.length ? 'Voilà ta partition. Tu peux la réécouter, enregistrer à la suite ou la télécharger.' : 'Aucune note enregistrée.', '');
  buttons(); render();
}
function buttons() {
  const has = st.takes.some(t => t.length), con = !!midiAcc && $('connect').textContent.startsWith('Piano');
  $('rec').disabled = !con; $('more').disabled = !con || !has; $('stop').disabled = !rec && !playing;
  ['play', 'xml', 'mid', 'undo', 'clear'].forEach(id => $(id).disabled = !has);
}
function say(t, cls) { const s = $('status'); s.firstChild.nodeValue = t; s.className = 'status ' + (cls || ''); }

// ---------- Quantification ----------
// Grille par temps : croche (6), double croche (3), triolet (4) ; en « mixte », chaque temps choisit la grille qui colle le mieux
let TRI = new Set();
function analyse() {
  TRI = new Set();
  if (meter().d === 8 || (st.quant !== 't' && st.quant !== 'm')) return;
  const by = {}, score = {};
  st.takes.concat(rec ? [rec.notes] : []).forEach(t => t.forEach(n => { if (n.m !== undefined && n.on > -2) { const b = Math.floor((n.on + 1) / 12); (by[b] = by[b] || []).push(n.on - b * 12); } }));
  Object.entries(by).forEach(([b, xs]) => {
    if (st.quant === 't') { TRI.add(+b); return; }
    const err = g => xs.reduce((a, x) => a + Math.abs(x - Math.round(x / g) * g), 0);
    const nearT = xs.some(x => Math.abs(x - 4) < 1.3 || Math.abs(x - 8) < 1.3);
    score[b] = err(3) - err(4);
    if (nearT && score[b] > 0) TRI.add(+b);
  });
  // si le morceau est surtout en triolets, un temps hésitant le reste aussi
  const nb = Object.keys(score).length;
  if (TRI.size > nb / 2) Object.keys(score).forEach(b => { if (score[b] > -1.5 && by[b].some(x => Math.abs(x - 4) < 0.9 || Math.abs(x - 8) < 0.6)) TRI.add(+b); });
  // un temps hésitant entouré de temps en triolets est en triolets aussi (la main garde son élan)
  Object.keys(score).forEach(b => { b = +b; if (!TRI.has(b) && TRI.has(b - 1) && TRI.has(b + 1) && score[b] > -1.5) TRI.add(b); });
  if (st.quant === 't') for (let b = 0; b < 4000; b++) TRI.add(b);
}
const gridAt = x => TRI.has(Math.floor((x + 1) / 12)) ? 4 : st.quant === 't' || st.quant === 'm' ? 3 : +st.quant;
const quant = x => { const g = gridAt(x); return Math.max(0, Math.round(x / g) * g); };
function events() { // notes quantifiées : { m, s, e } en unités (1/12 de noire)
  analyse();
  const out = [];
  st.takes.concat(rec ? [rec.notes] : []).forEach(t => t.forEach(n => {
    if (n.m === undefined) return;
    const s = quant(n.on); let e = quant(n.off);
    if (e <= s) e = s + gridAt(n.on);
    out.push({ m: n.m, s, e, v: n.v });
  }));
  return out.sort((a, b) => a.s - b.s || a.m - b.m);
}
const isRight = n => { const o = (st.handOv || {})[`${n.s}:${n.m}`]; return o ? o === 'R' : n.m >= st.split; };
function pedals() { // reprises de pédale (on relève et on remet) : positions quantifiées des appuis
  const out = [];
  st.takes.concat(rec ? [rec.notes] : []).forEach(t => t.forEach(n => { if (n.ped === 1) out.push(quant(n.t)); }));
  return [...new Set(out)].sort((a, b) => a - b);
}
// Une main = une suite de groupes (accords) et de silences, sans chevauchement
function handLine(evs) {
  const g = st.quant === '6' ? 6 : 4, groups = [];
  evs.forEach(n => { const last = groups[groups.length - 1]; if (last && last.s === n.s) { last.ms.push(n.m); last.e = Math.max(last.e, n.e); } else groups.push({ s: n.s, e: n.e, ms: [n.m] }); });
  groups.forEach((gr, i) => {
    const nx = groups[i + 1];
    if (nx) {
      if (gr.e > nx.s) gr.e = nx.s; // la note suivante coupe la précédente
      else if (nx.s - gr.e <= g && nx.s - gr.e < (gr.e - gr.s)) gr.e = nx.s; // petit trou (legato imparfait) : on lie
    }
    gr.ms = [...new Set(gr.ms)].sort((a, b) => a - b);
  });
  return groups;
}
const VALS = [[48, 'w', 0], [36, 'h', 1], [24, 'h', 0], [18, 'q', 1], [12, 'q', 0], [9, '8', 1], [6, '8', 0], [3, '16', 0]];
const ALIGN = { 48: 12, 36: 12, 24: 12, 18: 12, 12: 12, 9: 6, 6: 6, 3: 3 };
const isTri = b => TRI.has(b);
function decomp(pos, len, mlen) { // découpe une durée en figures lisibles, alignées sur les temps (triolets dans les temps en triolets)
  const out = [];
  while (len > 0) {
    const rel = pos % mlen, b = Math.floor(pos / 12);
    if (isTri(b) && (pos % 12 || len < 12)) {
      const piece = Math.min(len, (b + 1) * 12 - pos);
      if (piece % 4 === 0) { for (let k = piece; k > 0;) { const l = k >= 8 && (pos % 12) !== 8 ? 8 : 4; out.push({ pos, len: l, dur: l === 8 ? 'q' : '8', dot: 0, tup: b }); pos += l; len -= l; k -= l; } continue; }
    }
    const endOK = d => { const e = pos + d; return e % 12 === 0 || !isTri(Math.floor((e - 1) / 12)); };
    let v = VALS.find(([d]) => d <= len && rel % ALIGN[d] === 0 && !(d === 48 && mlen !== 48) && endOK(d)) || VALS.find(([d]) => d <= len) || VALS[VALS.length - 1];
    if (meter().d === 8 && v[0] === 12 && rel % 18 !== 0 && len >= 6) v = VALS[6]; // en 6/8, pas de noire à cheval sur le temps
    if (v[0] > len) v = [len, '16', 0];
    out.push({ pos, len: v[0], dur: v[1], dot: v[2] }); pos += v[0]; len -= v[0];
  }
  return out;
}
// Mesures : pour chaque main, liste d'éléments { pos, len, dur, dot, ms|null, tieNext, tiePrev }
function build() {
  const M = meter().len, evs = events();
  const R = evs.filter(isRight), Lh = evs.filter(n => !isRight(n));
  const end = Math.max(M, ...evs.map(n => n.e));
  const nMeas = Math.ceil(end / M);
  const hands = [R, Lh].map(ev => {
    const meas = Array.from({ length: nMeas }, () => []);
    let t = 0;
    const put = (s, e, ms) => { // coupe aux barres de mesure
      while (s < e) {
        const mi = Math.floor(s / M), mEnd = (mi + 1) * M, cut = Math.min(e, mEnd);
        const parts = decomp(s, cut - s, M).map(p => ({ ...p, ms }));
        meas[mi].push(...parts); s = cut;
      }
    };
    handLine(ev).forEach(gr => { if (gr.s > t) put(t, gr.s, null); put(gr.s, gr.e, gr.ms); t = gr.e; });
    if (t < nMeas * M) put(t, nMeas * M, null);
    // liaisons entre morceaux d'une même note
    const flat = meas.flat();
    flat.forEach((x, i) => { const y = flat[i + 1]; if (x.ms && y && y.ms && y.pos === x.pos + x.len && y.ms === x.ms) { x.tieNext = true; y.tiePrev = true; } });
    // mesures vides : une pause entière
    meas.forEach((m, i) => { if (m.every(x => !x.ms)) meas[i] = [{ pos: i * M, len: M, dur: 'w', dot: 0, ms: null, whole: true }]; });
    return meas;
  });
  return { M, nMeas, hands };
}

// ---------- Dessin ----------
let lastBuild = null;
function render() {
  const home = st.view === 'home';
  $('score').hidden = home; $('home').hidden = !home; $('homeOpts').hidden = !home; $('homeHelp').hidden = !home;
  if (home) { renderHome(); buttons(); return; }
  const el = $('score'); el.innerHTML = '';
  const B = build(); lastBuild = B;
  const sig = st.key, W = Math.max(320, el.clientWidth || 900);
  const per = Math.max(1, Math.floor((W - 40) / (W < 600 ? 230 : 270)));
  const lines = Math.ceil(B.nMeas / per), SYS = 280;
  el.insertAdjacentHTML('beforeend', `<h2 class="stitle">${esc(st.title || '')}</h2><p class="ssub">${esc(KEYS.find(k => k[0] === st.key)[1])} · ${st.meter} · noire = ${st.tempo}</p>`);
  const notesOf = []; // [main][mesure] -> StaveNote[] (pour les liaisons)
  [0, 1].forEach(h => notesOf[h] = []);
  let ctx;
  for (let line = 0; line < lines; line++) {
    const sysDiv = document.createElement('div'); sysDiv.className = 'sys'; el.appendChild(sysDiv); // une ligne = un dessin : pas de coupure à l'impression
    const r = new VF.Renderer(sysDiv, VF.Renderer.Backends.SVG); r.resize(W, SYS); ctx = r.getContext();
    const svg = sysDiv.querySelector('svg'); svg.setAttribute('viewBox', `0 0 ${W} ${SYS}`); svg.style.width = '100%'; svg.style.height = 'auto';
    const first = line * per, cnt = Math.min(per, B.nMeas - first), y = 45;
    const head = 95 + Math.abs(sig) * 10 + (line === 0 ? 30 : 0);
    const w = (W - 40 - head) / per; // même largeur de mesure sur chaque ligne
    let x = 28;
    for (let k = 0; k < cnt; k++) {
      const mi = first + k, ww = w + (k === 0 ? head : 0);
      const top = new VF.Stave(x, y, ww), bot = new VF.Stave(x, y + 105, ww);
      if (k === 0) { top.addClef('treble').addKeySignature(VFKEY[sig]); bot.addClef('bass').addKeySignature(VFKEY[sig]); if (line === 0) { top.addTimeSignature(st.meter); bot.addTimeSignature(st.meter); } }
      if (mi === B.nMeas - 1) { top.setEndBarType(VF.Barline.type.END); bot.setEndBarType(VF.Barline.type.END); }
      top.setContext(ctx).draw(); bot.setContext(ctx).draw();
      if (k === 0) {
        new VF.StaveConnector(top, bot).setType(VF.StaveConnector.type.BRACE).setContext(ctx).draw();
        new VF.StaveConnector(top, bot).setType(VF.StaveConnector.type.SINGLE_LEFT).setContext(ctx).draw();
      }
      new VF.StaveConnector(top, bot).setType(mi === B.nMeas - 1 ? VF.StaveConnector.type.BOLD_DOUBLE_RIGHT : VF.StaveConnector.type.SINGLE_RIGHT).setContext(ctx).draw();
      const voices = [], beams = [], tupl = [];
      [[top, 'treble', 0], [bot, 'bass', 1]].forEach(([stave, clef, h]) => {
        const cur = {}; // altérations en cours dans la mesure
        const notes = B.hands[h][mi].map(x => {
          let n;
          if (!x.ms) {
            n = new VF.StaveNote({ clef, keys: [clef === 'treble' ? 'b/4' : 'd/3'], duration: (x.whole ? 'w' : x.dur) + (x.dot ? 'd' : '') + 'r', align_center: !!x.whole });
          } else {
            const sp = x.ms.map(m => spell(m, sig));
            n = new VF.StaveNote({ clef, keys: sp.map(s => `${LETTERS[s.L].toLowerCase()}/${s.oct}`), duration: x.dur + (x.dot ? 'd' : ''), auto_stem: true });
            sp.forEach((s, i) => {
              const id = s.L + 7 * s.oct, now = id in cur ? cur[id] : keyAlt(sig, s.L);
              if (now !== s.a && !x.tiePrev) n.addModifier(new VF.Accidental(s.a === 1 ? '#' : s.a === -1 ? 'b' : 'n'), i);
              cur[id] = s.a;
            });
          }
          if (x.dot) VF.Dot.buildAndAttach([n], { all: true });
          n.__x = x; n.__ctx = ctx; return n;
        });
        notesOf[h][mi] = notes;
        // triolets : un crochet « 3 » par temps en triolets
        const tups = [];
        notes.forEach(n => { const x = n.__x; if (x.tup === undefined) return; const last = tups[tups.length - 1]; if (last && last.b === x.tup) last.ns.push(n); else tups.push({ b: x.tup, ns: [n] }); });
        tups.forEach(t => { t.obj = new VF.Tuplet(t.ns, { num_notes: 3, notes_occupied: 2, ratioed: false, bracketed: true }); });
        tupl.push(...tups);
        const v = new VF.Voice({ num_beats: meter().n, beat_value: meter().d }).setMode(VF.Voice.Mode.SOFT).addTickables(notes);
        voices.push([v, stave]);
        beams.push(...VF.Beam.generateBeams(notes.filter(n => !n.isRest()), { groups: meter().d === 8 ? [new VF.Fraction(3, 8)] : [new VF.Fraction(1, 4)] }));
      });
      const fmt = new VF.Formatter();
      voices.forEach(([v]) => fmt.joinVoices([v]));
      fmt.format(voices.map(v => v[0]), Math.max(40, top.getNoteEndX() - top.getNoteStartX() - 14));
      voices.forEach(([v, stave]) => v.draw(ctx, stave));
      beams.forEach(b => b.setContext(ctx).draw());
      tupl.forEach(t => t.obj.setContext(ctx).draw());
      x += ww;
    }
  }
  // liaisons de prolongation
  [0, 1].forEach(h => {
    const flat = notesOf[h].flat();
    flat.forEach((n, i) => {
      if (!n.__x.tieNext) return;
      const m = flat[i + 1]; if (!m) return;
      const idx = n.__x.ms.map((_, j) => j);
      const sameLine = Math.floor(B.hands[h].findIndex(ms => ms.includes(n.__x)) / per) === Math.floor(B.hands[h].findIndex(ms => ms.includes(m.__x)) / per);
      if (sameLine) new VF.StaveTie({ first_note: n, last_note: m, first_indices: idx, last_indices: idx }).setContext(n.__ctx).draw();
      else {
        new VF.StaveTie({ first_note: n, last_note: null, first_indices: idx, last_indices: idx }).setContext(n.__ctx).draw();
        new VF.StaveTie({ first_note: null, last_note: m, first_indices: idx, last_indices: idx }).setContext(m.__ctx).draw();
      }
    });
  });
  buttons();
}
window.addEventListener('resize', () => { clearTimeout(render.t); render.t = setTimeout(render, 200); });

// ---------- Feuille maison (sans portée) ----------
// Main droite en bleu en haut (doigté au-dessus), main gauche en rouge en bas (doigté en dessous),
// notes jouées ensemble collées et soulignées, ↑ rouge = reprise de pédale, une bande par mesure.
// Octave : ← = prendre la note plus grave que celle qui tombe sous la main, → = plus aiguë.
function noteTxt(m) {
  const s = spell(m, st.key);
  return FR[s.L] + (s.a === 1 ? '#' : s.a === -1 ? 'b' : '') + (st.octMark === 'num' ? `<sub>${s.oct}</sub>` : '');
}
function noteHTML(m, up) { const t = noteTxt(m); return up ? t.replace(/^[^#b<]+/, x => x.toUpperCase()) : t;
}
const dia = m => { const s = spell(m, st.key); return s.L + 7 * s.oct; };
// Positions de main : suites de groupes qui tiennent dans une sixte (la main ne bouge pas)
function windows(groups) {
  const out = []; let cur = null;
  groups.forEach((g, i) => {
    const ds = g.ms.map(dia), lo = Math.min(...ds), hi = Math.max(...ds);
    if (cur && Math.max(cur.hi, hi) - Math.min(cur.lo, lo) <= 5) { cur.lo = Math.min(cur.lo, lo); cur.hi = Math.max(cur.hi, hi); cur.idx.push(i); }
    else { cur = { lo, hi, idx: [i] }; out.push(cur); }
  });
  return out;
}
function fingering(groups, right) { // doigtés proposés : une position de main par fenêtre, doigts répartis sur l'écart
  const f = [];
  windows(groups).forEach(w => {
    const span = w.hi - w.lo;
    // degrés utilisés dans la position → doigts distincts, dans l'ordre, répartis sur l'écart
    const used = [...new Set(w.idx.flatMap(i => groups[i].ms.map(dia)))].sort((x, y) => x - y), fmap = {};
    let prevF = 0;
    used.forEach((d, j) => { const o = d - w.lo, tgt = span <= 4 ? o + 1 : 1 + Math.round(o * 4 / span); const fj = Math.min(5, Math.max(prevF + 1, Math.min(tgt, 5 - (used.length - 1 - j)))); fmap[d] = fj; prevF = fj; });
    w.idx.forEach(i => {
      const g = groups[i], ds = g.ms.map(dia), lo = Math.min(...ds), hi = Math.max(...ds);
      if (hi - lo > 5) { const k = ds.length; f[i] = ds.map((d, j) => right ? [1, 2, 3, 5][j === k - 1 ? 3 : Math.min(2, j)] : [5, 3, 2, 1][j === k - 1 ? 3 : Math.min(2, j)]); return; }
      f[i] = ds.map(d => right ? fmap[d] : 6 - fmap[d]);
    });
  });
  return f;
}
function arrows(groups) { // flèche seulement quand la main change de position et que la note n'est pas la plus proche de ce nom
  const a = groups.map(g => g.ms.map(() => ''));
  let prev = null;
  windows(groups).forEach(w => {
    const g = groups[w.idx[0]];
    if (prev) a[w.idx[0]] = g.ms.map(m => {
      const ref = prev.reduce((x, y) => Math.abs(y - m) < Math.abs(x - m) ? y : x);
      const near = m - 12 * Math.round((m - ref) / 12);
      if (m === near || Math.abs(m - ref) < (+st.arrowMin || 8)) return '';
      return m < near ? '←' : '→';
    });
    const last = groups[w.idx[w.idx.length - 1]]; prev = last.ms.concat([...last.up].map(x => x + 12));
  });
  return a;
}
// Octave jouée d'une main (pouce et 5) : les deux notes deviennent une seule, écrite en MAJUSCULES
function mergeOct(groups) {
  return groups.map(g => {
    const up = new Set(), keep = [];
    g.ms.forEach(m => { if (g.ms.includes(m + 12) && !up.has(m)) { up.add(m); } });
    g.ms.forEach(m => { if (up.has(m - 12)) return; keep.push(m); });
    return { ...g, ms: keep, up };
  });
}
function renderHome() {
  const B = build(), M = B.M, evs = events(), peds = pedals();
  const R = mergeOct(handLine(evs.filter(isRight))), L = mergeOct(handLine(evs.filter(n => !isRight(n))));
  const fR = fingering(R, true), fL = fingering(L, false), aR = arrows(R), aL = arrows(L);
  st.fingers = st.fingers || {}; st.arrows = st.arrows || {};
  // retours à la ligne : automatiques tous les W, ou là où il a coupé à la main (st.breaks)
  const W = M * (+st.homePer || 2), endAll = B.nMeas * M;
  const mb = (st.breaks || []).slice().sort((a, b) => a - b), starts = [0];
  for (let a = 0; ;) { const man = mb.find(x => x > a && x < a + W); const nx = man !== undefined ? man : a + W; if (nx >= endAll) break; starts.push(nx); a = nx; }
  let bandStart = 0;
  const cell = (g, f, ar, h, flow) => `<span class="grp${g.ms.length - (g.up.size && g.ms.length > g.up.size ? g.ms.length - g.up.size : 0) > 1 ? ' tog' : ''}" data-s="${g.s}"${flow ? '' : ` style="left:${(g.s - bandStart) / W * 92 + 2}%"`}>` +
    g.ms.map((m, i) => [m, i]).sort((a, b) => g.up.size ? (g.up.has(b[0]) - g.up.has(a[0])) : 0).map(([m, i]) => {
      if (g.up.size && !g.up.has(m)) return `<span class="nc plus"><span class="nm">+${noteTxt(m)}</span></span>`; // note ajoutée à l'octave

      const key = `${h}:${g.s}:${m}`, fv = key in st.fingers ? st.fingers[key] : g.up.has(m) ? 0 : f[i];
      const av = st.octMark === 'arrows' ? (key in st.arrows ? st.arrows[key] : ar[i]) : '';
      const fing = `<b class="fg" data-k="${key}" data-f="${fv}" title="Clique pour changer le doigté">${av ? `<i class="ar" data-k="${key}" data-a="${av}">${av}</i>` : ''}${fv || (g.up.has(m) ? '' : '·')}</b>`;
      const note = (st.notes || {})[key] ? `<em class="ann">${esc(st.notes[key])}</em>` : '';
      return `<span class="nc">${h === 'R' ? note : ''}${fing}<span class="nm" data-k="${key}" data-a="${av}" title="Clique pour ajouter ou enlever une flèche d'octave">${noteHTML(m, g.up.has(m))}</span>${h === 'L' ? note : ''}</span>`;
    }).join('') + '</span>';
  let html = `<h2 class="htitle">${esc(st.title || '')}</h2>`;
  if (st.homeLay !== 'time') { // comme écrit à la main : les groupes se suivent, la main gauche sous la droite
    const cols = [...new Set(R.map(g => g.s).concat(L.map(g => g.s), peds.filter(p => p > 0)))].sort((a, b) => a - b);
    const brk = new Set(st.breaks || []), beat = meter().beat;
    html += '<div class="flow">' + cols.map(c => {
      const ri = R.findIndex(g => g.s === c), li = L.findIndex(g => g.s === c);
      return (brk.has(c) ? '<span class="nl"></span>' : '') + `<span class="col${c % beat === 0 ? ' bt' : ''}" data-s="${c}">` +
        `<span class="rh">${ri >= 0 ? cell(R[ri], fR[ri], aR[ri], 'R', 1) : ''}</span>` +
        `<span class="pd">${peds.includes(c) && c > 0 ? '<span class="up">↑</span>' : ''}</span>` +
        `<span class="lh">${li >= 0 ? cell(L[li], fL[li], aL[li], 'L', 1) : ''}</span></span>`;
    }).join('') + '</div>';
    $('home').innerHTML = html; return;
  }
  for (let b = 0; b < starts.length; b++) {
    const a = starts[b], z = starts[b + 1] !== undefined ? starts[b + 1] : endAll, inB = g => g.s >= a && g.s < z; bandStart = a;
    html += `<div class="band"><div class="rh">${R.map((g, i) => inB(g) ? cell(g, fR[i], aR[i], 'R') : '').join('')}</div>` +
      `<div class="pd">${peds.filter(p => p >= a && p < z && p > 0).map(p => `<span class="up" style="left:${(p - a) / W * 92 + 2}%">↑</span>`).join('')}</div>` +
      `<div class="lh">${L.map((g, i) => inB(g) ? cell(g, fL[i], aL[i], 'L') : '').join('')}</div></div>`;
  }
  $('home').innerHTML = html;
}
$('home').addEventListener('click', e => {
  const tool = $('tool').value;
  if (tool === 'cut') { const g = e.target.closest('.col') || e.target.closest('.grp'); if (!g) return; const s0 = +g.dataset.s; st.breaks = st.breaks || [];
    const i = st.breaks.indexOf(s0); if (i >= 0) st.breaks.splice(i, 1); else if (s0 > 0) st.breaks.push(s0); save(); renderHome(); return; }
  const el = e.target.closest('[data-k]'); if (!el) return;
  const key = el.dataset.k, [h, s0, m] = key.split(':');
  if (tool === 'finger') { const cur = key in st.fingers ? +st.fingers[key] : +(el.closest('.nc').querySelector('.fg').dataset.f) || 0; st.fingers[key] = (cur + 1) % 6; }
  else if (tool === 'arrow') { const cur = el.closest('.nc').querySelector('.nm').dataset.a || ''; st.arrows[key] = { '': '←', '←': '→', '→': '' }[cur]; if (st.octMark !== 'arrows') { st.octMark = 'arrows'; $('octMark').value = 'arrows'; } }
  else if (tool === 'note') { st.notes = st.notes || {}; const t = prompt('Texte à écrire sur cette note (vide pour l\'enlever) :', st.notes[key] || ''); if (t === null) return; if (t.trim()) st.notes[key] = t.trim(); else delete st.notes[key]; }
  else if (tool === 'hand') { st.handOv = st.handOv || {}; st.handOv[`${s0}:${m}`] = h === 'R' ? 'L' : 'R'; }
  save(); renderHome();
});

// ---------- Réécoute ----------
function stopPlay() { if (playing) { playing.stop(); playing = null; } buttons(); $('play').textContent = '▶ Réécouter'; }
function play() {
  if (playing) { stopPlay(); return; }
  audio();
  const evs = events(), u = u16(), t0 = ac.currentTime + 0.2, outId = $('out').value;
  const out = outId !== 'synth' && midiAcc ? midiAcc.outputs.get(outId) : null;
  const timers = [];
  if (out) {
    const p0 = performance.now() + 200;
    evs.forEach(n => { out.send([0x90, n.m, Math.min(110, n.v || 80)], p0 + n.s * u * 1000); out.send([0x80, n.m, 0], p0 + n.e * u * 1000 - 5); });
  } else evs.forEach(n => tone(n.m, t0 + n.s * u, (n.e - n.s) * u));
  const end = Math.max(0, ...evs.map(n => n.e)) * u;
  timers.push(setTimeout(stopPlay, end * 1000 + 600));
  playing = { stop: () => { timers.forEach(clearTimeout); if (out) { out.clear && out.clear(); for (let m = 21; m <= 108; m++) out.send([0x80, m, 0]); } else if (ac) { ac.close(); ac = null; } } };
  $('play').textContent = '■ Arrêter la réécoute'; $('stop').disabled = false;
}

// ---------- Export MusicXML ----------
const XTYPE = { w: 'whole', h: 'half', q: 'quarter', 8: 'eighth', 16: '16th' };
const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
function toXML() {
  const B = build(), sig = st.key, M = meter();
  let x = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1"><work><work-title>${esc(st.title || 'Sans titre')}</work-title></work>
<part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">`;
  for (let mi = 0; mi < B.nMeas; mi++) {
    x += `<measure number="${mi + 1}">`;
    if (mi === 0) x += `<attributes><divisions>12</divisions><key><fifths>${sig}</fifths></key><time><beats>${M.n}</beats><beat-type>${M.d}</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>
<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${st.tempo}</per-minute></metronome></direction-type><sound tempo="${st.tempo}"/></direction>`;
    [0, 1].forEach(h => {
      if (h === 1) x += `<backup><duration>${B.M}</duration></backup>`;
      const L = B.hands[h][mi];
      L.forEach((e, k) => {
        const tm = e.tup !== undefined ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : '';
        const tStart = e.tup !== undefined && (k === 0 || L[k - 1].tup !== e.tup), tStop = e.tup !== undefined && (k === L.length - 1 || L[k + 1].tup !== e.tup);
        const tupN = (tStart ? '<tuplet type="start" bracket="yes"/>' : '') + (tStop ? '<tuplet type="stop"/>' : '');
        const common = `<duration>${e.len}</duration>${e.ms && e.tiePrev ? '<tie type="stop"/>' : ''}${e.ms && e.tieNext ? '<tie type="start"/>' : ''}<voice>${h ? 5 : 1}</voice>${e.whole ? '' : `<type>${XTYPE[e.dur]}</type>${e.dot ? '<dot/>' : ''}`}${tm}`;
        const tiedOnly = e.ms && (e.tiePrev || e.tieNext) ? `${e.tiePrev ? '<tied type="stop"/>' : ''}${e.tieNext ? '<tied type="start"/>' : ''}` : '';
        const tied = tiedOnly || tupN ? `<notations>${tiedOnly}${tupN}</notations>` : '';
        if (!e.ms) x += `<note><rest${e.whole ? ' measure="yes"' : ''}/>${common}<staff>${h + 1}</staff>${tupN ? `<notations>${tupN}</notations>` : ''}</note>`;
        else e.ms.forEach((m, i) => { const s = spell(m, sig); x += `<note>${i ? '<chord/>' : ''}<pitch><step>${LETTERS[s.L]}</step>${s.a ? `<alter>${s.a}</alter>` : ''}<octave>${s.oct}</octave></pitch>${common}<staff>${h + 1}</staff>${i ? (tiedOnly ? `<notations>${tiedOnly}</notations>` : '') : tied}</note>`; });
      });
    });
    if (mi === B.nMeas - 1) x += '<barline location="right"><bar-style>light-heavy</bar-style></barline>';
    x += '</measure>';
  }
  return x + '</part></score-partwise>';
}

// ---------- Export MIDI ----------
function toMIDI() {
  const evs = events(), T = 40; // 480 ticks par noire = 40 par unité (1/12 de noire)
  const vlq = n => { const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b; };
  const M = meter(), us = Math.round(60000000 / st.tempo);
  const ev = [
    [0, [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255]],
    [0, [0xff, 0x58, 4, M.n, Math.log2(M.d), 24, 8]],
    [0, [0xff, 0x59, 2, st.key & 255, 0]]
  ];
  evs.forEach(n => { ev.push([n.s * T, [0x90, n.m, Math.min(127, n.v || 80)]]); ev.push([n.e * T - 1, [0x80, n.m, 0]]); });
  pedals().forEach(p => { if (p > 0) ev.push([p * T - 2, [0xb0, 64, 0]]); ev.push([p * T + 1, [0xb0, 64, 127]]); });
  ev.sort((a, b) => a[0] - b[0] || (a[1][0] === 0x80 ? -1 : 0) - (b[1][0] === 0x80 ? -1 : 0));
  const trk = []; let last = 0;
  ev.forEach(([t, d]) => { trk.push(...vlq(t - last), ...d); last = t; });
  trk.push(0, 0xff, 0x2f, 0);
  const len = trk.length;
  return new Uint8Array([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 1, 0xe0, 0x4d, 0x54, 0x72, 0x6b, (len >>> 24) & 255, (len >> 16) & 255, (len >> 8) & 255, len & 255, ...trk]);
}
function download(data, name, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
const fname = ext => (st.title || 'partition').replace(/[\\/:*?"<>|]+/g, '').trim() + ext;

// ---------- Boutons ----------
$('connect').addEventListener('click', () => { audio(); connect(); });
$('rec').addEventListener('click', () => { if (st.takes.length && !confirm('Effacer la partition actuelle et recommencer ?')) return; startRec(false); });
$('more').addEventListener('click', () => startRec(true));
$('stop').addEventListener('click', () => { if (rec) stopRec(); else stopPlay(); });
$('play').addEventListener('click', play);
$('xml').addEventListener('click', () => download(toXML(), fname('.musicxml'), 'application/vnd.recordare.musicxml+xml'));
$('mid').addEventListener('click', () => download(toMIDI(), fname('.mid'), 'audio/midi'));
['view', 'octMark', 'homePer', 'homeLay'].forEach(id => { $(id).value = st[id] || $(id).value; st[id] = $(id).value; $(id).addEventListener('change', () => { st[id] = $(id).value; save(); render(); }); });
$('tool').addEventListener('change', () => $('home').classList.toggle('cutting', $('tool').value === 'cut'));
$('resetF').addEventListener('click', () => { if (!confirm('Enlever tous tes changements (doigtés, flèches, textes, mains, lignes) ?')) return; st.fingers = {}; st.arrows = {}; st.breaks = []; st.notes = {}; st.handOv = {}; save(); render(); });
$('undo').addEventListener('click', () => { st.takes.pop(); save(); render(); });
$('clear').addEventListener('click', () => { if (confirm('Effacer toute la partition ?')) { st.takes = []; save(); render(); } });
// ---------- Mes morceaux, envoi et PDF ----------
function renderLib() {
  const ids = Object.keys(st.pieces).sort((a, b) => b.localeCompare(a));
  $('lib').innerHTML = (st.pieces[st.cur] ? '' : `<option value="${st.cur}">${esc(st.title || 'Nouveau morceau')} (pas encore joué)</option>`) +
    ids.map(id => `<option value="${id}">${esc(st.pieces[id].title || 'Sans titre')} · ${st.pieces[id].date || ''}</option>`).join('');
  $('lib').value = st.cur; $('del').disabled = !st.pieces[st.cur];
}
function loadPiece(p, id) {
  stopPlay(); PIECE.forEach(k => { delete st[k]; });
  Object.assign(st, { title: 'Mon morceau', tempo: 72, meter: '4/4', key: 0, quant: '6', split: 60, takes: [], unit: 12 }, migrate(JSON.parse(JSON.stringify(p))));
  st.cur = id;
  ['tempo', 'meter', 'key', 'quant', 'split', 'title', 'octMark', 'homeLay', 'homePer'].forEach(k => { if (st[k] !== undefined) $(k).value = st[k]; });
  save(); render();
}
$('lib').addEventListener('change', () => loadPiece(st.pieces[$('lib').value], $('lib').value));
$('newp').addEventListener('click', () => { const t = prompt('Titre du nouveau morceau :', ''); if (t === null) return; loadPiece({ unit: 12, title: t.trim() || 'Mon morceau', tempo: st.tempo, meter: st.meter, key: st.key, quant: st.quant, split: st.split }, 'p' + Date.now()); say('Nouveau morceau : relie le piano et enregistre.', ''); });
$('del').addEventListener('click', () => { if (!confirm(`Supprimer « ${st.title} » de cet appareil ?`)) return; delete st.pieces[st.cur]; const ids = Object.keys(st.pieces); if (ids.length) loadPiece(st.pieces[ids[0]], ids[0]); else loadPiece({}, 'p' + Date.now()); });
const pieceText = () => JSON.stringify({ app: 'je-joue-ca-ecrit', v: 1, piece: snap() });
$('send').addEventListener('click', () => {
  const t = pieceText();
  const ok = () => { $('send').textContent = 'Copié ! Colle-le-moi dans la conversation'; setTimeout(() => $('send').textContent = 'Copier pour Claude', 3000); };
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(ok).catch(() => { $('sendTxt').hidden = false; $('sendTxt').value = t; $('sendTxt').select(); });
});
$('file').addEventListener('click', () => download(pieceText(), fname('.json'), 'application/json'));
$('open').addEventListener('click', () => $('openIn').click());
$('openIn').addEventListener('change', async () => {
  const f = $('openIn').files[0]; if (!f) return;
  try { const d = JSON.parse(await f.text()); const p = d.piece || d; if (!Array.isArray(p.takes)) throw 0; loadPiece(p, 'p' + Date.now()); say(`« ${st.title} » ouvert.`, ''); }
  catch (e) { say('Ce fichier n\'est pas un morceau de cette page.', 'bad'); }
  $('openIn').value = '';
});
$('pdf').addEventListener('click', () => { const t = document.title; document.title = st.title || 'Partition'; window.print(); setTimeout(() => document.title = t, 1000); });
// à l'impression : partition redessinée à la largeur d'une page A4
let printing = false;
window.addEventListener('beforeprint', () => { printing = true; $('score').style.width = '720px'; render(); });
window.addEventListener('afterprint', () => { printing = false; $('score').style.width = ''; render(); });
renderLib();

window.__part = { st, loadPiece, pieceText, pedals, renderHome, spell, build, render, toXML, toMIDI, events, setTakes: t => { st.takes = t; render(); } };
render();

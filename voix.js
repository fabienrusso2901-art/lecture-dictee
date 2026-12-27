'use strict';
// Page d'essai : apprendre 9 mots sur la voix de l'utilisateur, puis mesurer honnêtement la reconnaissance.
const V = window.VoixCore, $ = id => document.getElementById(id);
const WORDS = ['do', 'ré', 'mi', 'fa', 'sol', 'la', 'si', 'dièse', 'bémol'], NOTES = WORDS.slice(0, 7);
const PER = 20, LS = 'voix-v1', END_SIL_MS = 90;
const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];

// ---------- Prises (gardées sur l'appareil, sous forme de caractéristiques, pas d'audio) ----------
let samples = [];
try { const d = JSON.parse(localStorage.getItem(LS)); if (d && d.samples) samples = d.samples.map(s => ({ w: s.w, f: s.f.map(r => Float32Array.from(r)) })); } catch (e) {}
const save = () => { try { localStorage.setItem(LS, JSON.stringify({ samples: samples.map(s => ({ w: s.w, f: s.f.map(r => Array.from(r, v => Math.round(v * 100) / 100)) })) })); } catch (e) { $('learnMsg').textContent = 'Mémoire du navigateur pleine.'; } };
let model = null, report = { cv: null, t1: null, t2: null, mic: '' };

// ---------- Micro ----------
let ac = null, seg = null, mode = 'idle', lastAudioT = 0, bufMs = 40;
async function startMic() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false } });
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const src = ac.createMediaStreamSource(stream), proc = ac.createScriptProcessor(2048, 1, 1), rs = new V.Resampler(ac.sampleRate);
    bufMs = 2048 / ac.sampleRate * 1000;
    seg = new V.Segmenter(onWord, { endSil: Math.round(END_SIL_MS / 10) });
    proc.onaudioprocess = e => {
      const x = e.inputBuffer.getChannelData(0);
      let s = 0; for (let i = 0; i < x.length; i += 4) s += x[i] * x[i];
      $('lvl').style.width = Math.min(100, Math.sqrt(s / (x.length / 4)) * 400) + '%';
      lastAudioT = performance.now();
      seg.push(rs.push(x), lastAudioT);
    };
    src.connect(proc); proc.connect(ac.destination);
    const tr = stream.getAudioTracks()[0];
    report.mic = tr ? tr.label : '';
    $('micName').textContent = 'Micro : ' + (report.mic || 'par défaut');
    $('mic').textContent = 'Micro activé ✓'; $('mic').disabled = true;
    refresh();
  } catch (e) { $('micMsg').textContent = 'Micro refusé ou introuvable : autorise-le dans le navigateur (icône à gauche de l\'adresse).'; }
}

// ---------- Réception d'un mot (ou d'un groupe de mots) ----------
function onWord(frames, tNow) {
  const f = V.features(frames);
  if (mode === 'learn') return learnWord(f, frames.length);
  if (!model) return;
  const t0 = performance.now();
  const toks = model.recognize(f);
  const delay = Math.round(END_SIL_MS + bufMs / 2 + (performance.now() - t0) + (performance.now() - tNow));
  if (mode === 't1') t1Word(toks, delay);
  else if (mode === 't2') t2Word(toks, delay);
}
const tokTxt = t => t.map(x => x.w).join(' ');

// ---------- 2. Apprentissage guidé ----------
let queue = [], cur = null, lastAdded = [];
const counts = () => Object.fromEntries(WORDS.map(w => [w, samples.filter(s => s.w === w).length]));
function renderWords() { const c = counts(); $('words').innerHTML = WORDS.map(w => `<span class="${c[w] >= PER ? 'done' : ''}">${w} ${Math.min(c[w], PER)}/${PER}</span>`).join(''); }
function nextPrompt() {
  const c = counts();
  queue = queue.filter(w => c[w] < PER);
  if (!queue.length) { WORDS.forEach(w => { for (let i = c[w]; i < PER; i++) queue.push(w); }); for (let i = queue.length - 1; i > 0; i--) { const j = rnd(i + 1); [queue[i], queue[j]] = [queue[j], queue[i]]; } }
  if (!queue.length) { mode = 'idle'; cur = null; $('prompt').textContent = 'Fini !'; $('learnMsg').textContent = 'Toutes les prises sont faites. Passe à l\'étape 3.'; refresh(); return; }
  cur = queue.shift(); $('prompt').textContent = cur;
}
function learnWord(f, n) {
  if (!cur) return;
  if (n > 110) { $('learnMsg').textContent = 'Trop long : dis un seul mot à la fois.'; return; }
  samples.push({ w: cur, f }); lastAdded.push(samples.length - 1); save(); model = null;
  $('learnMsg').textContent = `« ${cur} » enregistré.`;
  renderWords(); $('prompt').textContent = '…'; cur = null;
  setTimeout(() => { if (mode === 'learn') nextPrompt(); }, 450);
  refresh();
}

// ---------- 3. Apprentissage et contrôle croisé ----------
function crossVal() {
  const by = {}; WORDS.forEach(w => by[w] = { ok: 0, q: 0, bad: 0, conf: {} });
  const idx = samples.map((s, i) => i).sort(() => Math.random() - .5), K = 5;
  for (let k = 0; k < K; k++) {
    const test = idx.filter((_, i) => i % K === k), tr = idx.filter((_, i) => i % K !== k).map(i => samples[i]);
    const m = new V.Model(tr);
    test.forEach(i => { const s = samples[i], r = m.recognize(s.f), g = tokTxt(r), st = by[s.w];
      if (g === s.w) st.ok++; else if (r.some(x => x.w === '?')) st.q++; else { st.bad++; st.conf[g] = (st.conf[g] || 0) + 1; } });
  }
  return by;
}
function train() {
  $('cv').innerHTML = '<p class="small">Calcul en cours…</p>';
  setTimeout(() => {
    const by = crossVal();
    model = new V.Model(samples);
    const tot = Object.values(by).reduce((a, s) => [a[0] + s.ok, a[1] + s.q, a[2] + s.bad], [0, 0, 0]), n = tot[0] + tot[1] + tot[2];
    report.cv = { by, tot, n };
    $('cv').innerHTML = `<p><b>${Math.round(100 * tot[0] / n)} % justes</b>, ${Math.round(100 * tot[1] / n)} % « pas compris », <span class="${tot[2] ? 'bad' : 'ok'}">${Math.round(100 * tot[2] / n)} % faux</span> sur ${n} prises.</p>` +
      '<table><tr><th>Mot</th><th>Justes</th><th>Pas compris</th><th>Faux (pris pour)</th></tr>' +
      WORDS.map(w => { const s = by[w], t = s.ok + s.q + s.bad || 1; return `<tr><td>${w}</td><td>${Math.round(100 * s.ok / t)} %</td><td>${s.q}</td><td>${s.bad}${s.bad ? ' (' + Object.entries(s.conf).map(([g, c]) => `${g} ×${c}`).join(', ') + ')' : ''}</td></tr>`; }).join('') + '</table>' +
      '<p class="small">Un mot souvent « faux » ou « pas compris » : refais-lui quelques prises (« Tout effacer » n\'est pas nécessaire, l\'enregistrement guidé complète).</p>';
    refresh(); summary();
  }, 30);
}

// ---------- 4. Essai notes isolées ----------
let t1 = null;
const noteToks = () => { const n = [pick(NOTES)]; const r = Math.random(); if (r < .15) n.push('dièse'); else if (r < .25) n.push('bémol'); return n; };
function t1Next() {
  if (t1.i >= 20) return t1End();
  t1.exp = noteToks(); t1.got = []; t1.i++;
  $('t1Note').textContent = t1.exp.join(' ');
  $('t1Msg').textContent = `${t1.i}/20`;
}
function t1Word(toks, delay) {
  t1.got.push(...toks); t1.lastDelay = delay;
  clearTimeout(t1.tm);
  const judge = () => {
    const g = tokTxt(t1.got), e = t1.exp.join(' ');
    const res = g === e ? 'ok' : t1.got.some(x => x.w === '?') ? 'q' : 'bad';
    t1.res.push({ e, g, res, delay: t1.lastDelay });
    $('t1Heard').innerHTML = res === 'ok' ? `<b>${g}</b> ✓ <span class="small">(${t1.lastDelay} ms)</span>` : res === 'q' ? `<s>pas compris</s> <span class="small">(entendu : ${g})</span>` : `<s>${g}</s> au lieu de ${e}`;
    setTimeout(t1Next, 500);
  };
  if (t1.got.length >= t1.exp.length) judge(); else t1.tm = setTimeout(judge, 1200);
}
function t1End() {
  mode = 'idle';
  const r = t1.res, ok = r.filter(x => x.res === 'ok').length, q = r.filter(x => x.res === 'q').length, d = r.filter(x => x.res === 'ok').map(x => x.delay).sort((a, b) => a - b);
  report.t1 = { ok, q, bad: r.length - ok - q, n: r.length, delay: d.length ? d[d.length >> 1] : null, errors: r.filter(x => x.res !== 'ok').map(x => `${x.e} → ${x.g || '?'}`) };
  $('t1Note').textContent = 'Terminé';
  $('t1Msg').textContent = `${ok}/20 justes, ${q} pas compris, ${r.length - ok - q} faux. Délai habituel : ${report.t1.delay ?? '–'} ms.`;
  refresh(); summary();
}

// ---------- 5. Essai notes enchaînées ----------
let t2 = null;
function t2Next() {
  if (t2.i >= 6) return t2End();
  t2.exp = []; for (let k = 0; k < 8; k++) t2.exp.push(...noteToks());
  t2.got = []; t2.i++; t2.delays = [];
  $('t2Line').textContent = t2.exp.join(' ').replace(/ (dièse|bémol)/g, '\u00a0$1');
  $('t2Heard').textContent = ''; $('t2Msg').textContent = `Ligne ${t2.i}/6`;
}
function align(a, b) { // distance d'édition entre la ligne attendue et ce qui a été compris
  const dp = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i + j));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}
function t2Word(toks, delay) {
  t2.got.push(...toks); t2.delays.push(delay);
  $('t2Heard').innerHTML = t2.got.map(x => x.w === '?' ? '<s>?</s>' : `<b>${x.w}</b>`).join(' ');
  clearTimeout(t2.tm);
  t2.tm = setTimeout(() => {
    const g = t2.got.map(x => x.w), e = align(t2.exp, g), q = g.filter(x => x === '?').length;
    t2.res.push({ n: t2.exp.length, err: e, q, exp: t2.exp.join(' '), got: g.join(' ') });
    $('t2Msg').textContent = `Ligne ${t2.i} : ${t2.exp.length - e}/${t2.exp.length} mots justes${q ? `, ${q} pas compris` : ''}.`;
    setTimeout(t2Next, 1500);
  }, 1000);
}
function t2End() {
  mode = 'idle';
  const n = t2.res.reduce((a, x) => a + x.n, 0), e = t2.res.reduce((a, x) => a + x.err, 0), q = t2.res.reduce((a, x) => a + x.q, 0);
  report.t2 = { n, ok: n - e, q, lines: t2.res };
  $('t2Line').textContent = 'Terminé';
  $('t2Msg').textContent = `${n - e}/${n} mots justes (${Math.round(100 * (n - e) / n)} %), ${q} « pas compris ».`;
  refresh(); summary();
}

// ---------- Bilan ----------
function summaryText() {
  const L = ['Essai « Mon écoute des notes » — ' + new Date().toLocaleString('fr-FR'), 'Micro : ' + (report.mic || '?'), `Prises : ${samples.length} (${WORDS.map(w => `${w} ${counts()[w]}`).join(', ')})`];
  if (report.cv) { const t = report.cv.tot; L.push(`Contrôle croisé : ${t[0]} justes, ${t[1]} pas compris, ${t[2]} faux / ${report.cv.n}`); WORDS.forEach(w => { const s = report.cv.by[w]; if (s.q || s.bad) L.push(`  ${w} : ${s.q} pas compris, ${s.bad} faux ${JSON.stringify(s.conf)}`); }); }
  if (report.t1) L.push(`Notes isolées : ${report.t1.ok}/${report.t1.n} justes, ${report.t1.q} pas compris, ${report.t1.bad} faux, délai médian ${report.t1.delay} ms`, ...report.t1.errors.map(x => '  ' + x));
  if (report.t2) { L.push(`Enchaînées : ${report.t2.ok}/${report.t2.n} mots justes, ${report.t2.q} pas compris`); report.t2.lines.forEach(l => L.push(`  attendu : ${l.exp}`, `  compris : ${l.got}`)); }
  return L.join('\n');
}
function summary() { $('sum').textContent = ''; $('sum').innerText = summaryText(); }

// ---------- Boutons ----------
function refresh() {
  const c = counts(), enough = WORDS.every(w => c[w] >= 8), on = !!ac;
  renderWords();
  $('learn').disabled = !on || mode === 'learn';
  $('pause').disabled = mode === 'idle'; $('undo').disabled = !lastAdded.length;
  $('train').disabled = !enough || mode !== 'idle';
  $('t1').disabled = !on || !model || mode !== 'idle'; $('t2').disabled = !on || !model || mode !== 'idle';
  if (!enough) $('learnMsg').textContent = $('learnMsg').textContent || 'Il faut au moins 8 prises de chaque mot (20 conseillées).';
}
$('mic').addEventListener('click', startMic);
$('learn').addEventListener('click', () => { mode = 'learn'; seg && seg.reset(); nextPrompt(); refresh(); });
$('pause').addEventListener('click', () => { mode = 'idle'; cur = null; $('prompt').textContent = '—'; refresh(); });
$('undo').addEventListener('click', () => { const i = lastAdded.pop(); if (i !== undefined) { const s = samples.splice(i, 1)[0]; save(); model = null; $('learnMsg').textContent = `Dernière prise (« ${s.w} ») annulée.`; } refresh(); });
$('wipe').addEventListener('click', () => { if (!confirm('Effacer toutes tes prises de cet appareil ?')) return; samples = []; lastAdded = []; model = null; save(); refresh(); });
$('train').addEventListener('click', train);
$('t1').addEventListener('click', () => { mode = 't1'; t1 = { i: 0, res: [] }; refresh(); t1Next(); });
$('t2').addEventListener('click', () => { mode = 't2'; t2 = { i: 0, res: [] }; refresh(); t2Next(); });
$('copy').addEventListener('click', () => { const t = summaryText(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { $('copy').textContent = 'Copié ! Colle-le-moi dans la conversation'; }).catch(() => { $('copyTxt').hidden = false; $('copyTxt').value = t; $('copyTxt').select(); }); });
refresh();
window.__voix = { get samples() { return samples; }, onWord, train, get model() { return model; }, set mode(m) { mode = m; }, get mode() { return mode; }, report, summaryText, startT1: () => { mode = 't1'; t1 = { i: 0, res: [] }; t1Next(); }, startT2: () => { mode = 't2'; t2 = { i: 0, res: [] }; t2Next(); }, get t1() { return t1; }, get t2() { return t2; } };

'use strict';
// Reconnaissance de quelques mots appris sur la voix de l'utilisateur, entièrement dans le navigateur.
// Chaîne : 16 kHz → découpage par l'énergie (début/fin de mot) → MFCC → comparaison DTW avec ses enregistrements.
(function (root) {
  const SR = 16000, FRAME = 400, HOP = 160, NFFT = 512, NMEL = 26, NCEP = 13;

  // ---------- MFCC ----------
  const hamming = Float32Array.from({ length: FRAME }, (_, i) => 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (FRAME - 1)));
  const mel = f => 1127 * Math.log(1 + f / 700), imel = m => 700 * (Math.exp(m / 1127) - 1);
  const fbank = (() => {
    const lo = mel(80), hi = mel(7600), pts = [];
    for (let i = 0; i < NMEL + 2; i++) pts.push(Math.floor((NFFT + 1) * imel(lo + (hi - lo) * i / (NMEL + 1)) / SR));
    return Array.from({ length: NMEL }, (_, m) => {
      const w = new Float32Array(NFFT / 2 + 1);
      for (let k = pts[m]; k < pts[m + 1]; k++) w[k] = (k - pts[m]) / Math.max(1, pts[m + 1] - pts[m]);
      for (let k = pts[m + 1]; k < pts[m + 2]; k++) w[k] = (pts[m + 2] - k) / Math.max(1, pts[m + 2] - pts[m + 1]);
      return w;
    });
  })();
  const dct = Array.from({ length: NCEP }, (_, i) => Float32Array.from({ length: NMEL }, (_, j) => Math.cos(Math.PI * i * (j + 0.5) / NMEL)));
  function fft(re, im) { // radix 2, sur place
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let j = 0; j < len / 2; j++) {
          const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr;
          re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi;
          const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
  }
  const re = new Float32Array(NFFT), im = new Float32Array(NFFT);
  function frameFeat(x, off) { // une trame → { e: énergie (dB), c: MFCC 1..12 }
    let e = 0;
    re.fill(0); im.fill(0);
    let prev = off > 0 ? x[off - 1] : 0;
    for (let i = 0; i < FRAME; i++) { const v = x[off + i] - 0.97 * prev; prev = x[off + i]; re[i] = v * hamming[i]; e += x[off + i] * x[off + i]; }
    fft(re, im);
    const pw = new Float32Array(NFFT / 2 + 1);
    for (let k = 0; k <= NFFT / 2; k++) pw[k] = re[k] * re[k] + im[k] * im[k];
    const lm = new Float32Array(NMEL);
    for (let m = 0; m < NMEL; m++) { let s = 0; const w = fbank[m]; for (let k = 0; k < w.length; k++) s += w[k] * pw[k]; lm[m] = Math.log(s + 1e-9); }
    const c = new Float32Array(NCEP - 1);
    for (let i = 1; i < NCEP; i++) { let s = 0; for (let j = 0; j < NMEL; j++) s += dct[i][j] * lm[j]; c[i - 1] = s; }
    return { e: 10 * Math.log10(e / FRAME + 1e-10), c };
  }
  // séquence de caractéristiques d'un mot : MFCC centrés + énergie relative + deltas
  function features(frames) {
    const n = frames.length, d = NCEP - 1;
    const mean = new Float32Array(d); frames.forEach(f => f.c.forEach((v, i) => mean[i] += v / n));
    const emax = Math.max(...frames.map(f => f.e));
    const base = frames.map(f => { const v = new Float32Array(d + 1); for (let i = 0; i < d; i++) v[i] = f.c[i] - mean[i]; v[d] = (f.e - emax) / 10; return v; });
    return base.map((v, t) => {
      const a = base[Math.max(0, t - 2)], b = base[Math.min(n - 1, t + 2)], o = new Float32Array(2 * (d + 1));
      for (let i = 0; i <= d; i++) { o[i] = v[i]; o[d + 1 + i] = (b[i] - a[i]) * 0.5; }
      return o;
    });
  }

  // ---------- Découpage en mots (énergie) ----------
  // On lui donne l'audio au fil de l'eau (16 kHz) ; il rappelle onWord(trames, tFin) à chaque mot terminé.
  function Segmenter(onWord, opt) {
    opt = Object.assign({ endSil: 9, minLen: 8, maxLen: 120, pre: 6, above: 12 }, opt || {});
    let buf = new Float32Array(0), floor = -60, active = false, frames = [], hist = [], sil = 0, loud = 0, seen = 0, calib = [];
    this.floor = () => floor;
    this.push = function (x, tNow) {
      const nb = new Float32Array(buf.length + x.length); nb.set(buf); nb.set(x, buf.length); buf = nb;
      let off = 0;
      while (off + FRAME <= buf.length) {
        const f = frameFeat(buf, off); off += HOP;
        // niveau de fond : suit lentement le silence
        if (seen++ < 25) { calib.push(f.e); calib.sort((a, b) => a - b); floor = calib[Math.floor(calib.length * 0.3)]; hist.push(f); if (hist.length > opt.pre) hist.shift(); continue; }
        if (!active) floor = f.e < floor ? 0.9 * floor + 0.1 * f.e : 0.995 * floor + 0.005 * f.e;
        const on = f.e > floor + opt.above;
        if (!active) {
          hist.push(f); if (hist.length > opt.pre) hist.shift();
          loud = on ? loud + 1 : 0;
          if (loud >= 3) { active = true; frames = hist.slice(); sil = 0; }
        } else {
          frames.push(f);
          sil = on ? 0 : sil + 1;
          if (sil >= opt.endSil || frames.length >= opt.maxLen) {
            const word = frames.slice(0, frames.length - Math.max(0, sil - 3));
            active = false; hist = []; loud = 0;
            if (word.length >= opt.minLen) onWord(word, tNow);
          }
        }
      }
      buf = buf.slice(off);
    };
    this.reset = () => { buf = new Float32Array(0); active = false; frames = []; hist = []; sil = 0; loud = 0; };
  }

  // ---------- Comparaison (DTW) ----------
  function dist(a, b) { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); }
  function dtw(A, B) {
    const n = A.length, m = B.length, band = Math.max(4, Math.ceil(Math.max(n, m) * 0.45));
    if (n > 2.6 * m || m > 2.6 * n) return Infinity;
    let prev = new Float32Array(m + 1).fill(Infinity), cur = new Float32Array(m + 1);
    prev[0] = 0;
    for (let i = 1; i <= n; i++) {
      cur.fill(Infinity);
      const c = Math.round(i * m / n), lo = Math.max(1, c - band), hi = Math.min(m, c + band);
      for (let j = lo; j <= hi; j++) cur[j] = dist(A[i - 1], B[j - 1]) + Math.min(prev[j], cur[j - 1], prev[j - 1]);
      [prev, cur] = [cur, prev];
    }
    return prev[m] / (n + m);
  }

  // ---------- Modèle : ses enregistrements, mot par mot ----------
  function Model(samples, o) { // samples : [{ w: 'ré', f: features }]
    this.samples = samples; this.slack = (o && o.slack) || 2.2;
    this.words = [...new Set(samples.map(s => s.w))];
    // seuil de rejet : distances habituelles entre deux prises d'un même mot
    const intra = [];
    this.words.forEach(w => { const S = samples.filter(s => s.w === w); for (let i = 0; i < S.length; i++) { let b = Infinity; for (let j = 0; j < S.length; j++) if (i !== j) b = Math.min(b, dtw(S[i].f, S[j].f)); if (isFinite(b)) intra.push(b); } });
    intra.sort((a, b) => a - b);
    this.thr = intra.length ? intra[Math.floor(intra.length * 0.97)] * this.slack : Infinity;
    // une prise « type » par mot (la plus centrale), pour les mots collés
    this.medoid = {};
    this.words.forEach(w => { const S = samples.filter(s => s.w === w); let best = null, bs = Infinity; S.forEach(a => { const t = S.reduce((x, b) => x + (a === b ? 0 : dtw(a.f, b.f)), 0); if (t < bs) { bs = t; best = a; } }); this.medoid[w] = best && best.f; });
    this.len = {}; this.words.forEach(w => { const L = samples.filter(s => s.w === w).map(s => s.f.length).sort((a, b) => a - b); this.len[w] = L[L.length >> 1]; });
  }
  // Reconnaît un mot (ou deux mots collés) ; null = pas compris
  Model.prototype.classify = function (f, opts) {
    opts = opts || {};
    const per = {};
    this.samples.forEach(s => { const d = dtw(f, s.f); (per[s.w] = per[s.w] || []).push(d); });
    const score = Object.entries(per).map(([w, ds]) => { ds.sort((a, b) => a - b); const k = Math.min(3, ds.length); return [w, ds.slice(0, k).reduce((a, b) => a + b, 0) / k, ds[0]]; }).sort((a, b) => a[1] - b[1]);
    const [w1, s1, b1] = score[0], s2 = score[1] ? score[1][1] : Infinity;
    let res = { words: [w1], cost: s1, margin: s2 / s1, ok: b1 <= this.thr && s2 / s1 >= (opts.margin || 1.06) };
    // deux mots collés (« récit » = ré si, « fa dièse ») : si le mot est long, on essaie les paires
    const typ = this.len[w1] || f.length;
    if (opts.pairs !== false && f.length > 1.35 * typ) {
      let best = null;
      this.words.forEach(a => this.words.forEach(b => {
        if (!this.medoid[a] || !this.medoid[b]) return;
        const d = dtw(f, this.medoid[a].concat(this.medoid[b]));
        if (!best || d < best.d) best = { d, w: [a, b] };
      }));
      const single = dtw(f, this.medoid[w1]);
      if (best && best.d < single * 0.93) res = { words: best.w, cost: best.d, margin: single / best.d, ok: best.d <= this.thr * 1.15 };
    }
    return res;
  };

  // Plusieurs mots enchaînés sans pause : on cherche la suite de mots qui colle le mieux (« one-pass DTW »)
  Model.prototype.templates = function (per) {
    if (this._tpl && this._tplPer === per) return this._tpl;
    const T = [];
    this.words.forEach(w => {
      const S = this.samples.filter(s => s.w === w);
      // les prises les plus centrales de chaque mot
      const sc = S.map(a => [a, S.reduce((x, b) => x + (a === b ? 0 : dtw(a.f, b.f)), 0)]).sort((x, y) => x[1] - y[1]);
      sc.slice(0, per).forEach(([a]) => T.push({ w, f: a.f }));
    });
    this._tpl = T; this._tplPer = per; return T;
  };
  Model.prototype.decode = function (F, opts) {
    opts = opts || {};
    const T = this.templates(opts.per || 3), pen = opts.pen !== undefined ? opts.pen : 4;
    const K = T.length, n = F.length;
    let D = T.map(t => new Float32Array(t.f.length).fill(Infinity)), B = T.map(t => new Int32Array(t.f.length).fill(-1));
    const recs = [{ t: -1, k: -1, cost: 0, from: -1 }]; // fins de mots ; recs[0] = début
    let prevCost = 0, prevIdx = 0;
    for (let t = 0; t < n; t++) {
      const ND = T.map(tp => new Float32Array(tp.f.length).fill(Infinity)), NB = T.map(tp => new Int32Array(tp.f.length).fill(-1));
      for (let k = 0; k < K; k++) {
        const f = T[k].f, d = D[k], b = B[k], nd = ND[k], nb = NB[k];
        for (let j = 0; j < f.length; j++) {
          let m = d[j], mb = b[j];
          if (j > 0 && d[j - 1] < m) { m = d[j - 1]; mb = b[j - 1]; }
          if (j > 1 && d[j - 2] < m) { m = d[j - 2]; mb = b[j - 2]; }
          if (j > 2 && d[j - 3] < m) { m = d[j - 3]; mb = b[j - 3]; } // mot dit très vite
          if (j === 0 && prevCost + pen < m) { m = prevCost + pen; mb = prevIdx; } // un nouveau mot commence ici
          if (!isFinite(m)) continue;
          nd[j] = m + dist(F[t], f[j]); nb[j] = mb;
        }
      }
      let be = { cost: Infinity, k: -1, from: -1 };
      for (let k = 0; k < K; k++) { const L = T[k].f.length; if (ND[k][L - 1] < be.cost) be = { cost: ND[k][L - 1], k, from: NB[k][L - 1] }; }
      recs.push({ t, k: be.k, cost: be.cost, from: be.from });
      prevCost = be.cost; prevIdx = recs.length - 1;
      D = ND; B = NB;
    }
    const out = [];
    let r = recs[recs.length - 1], guard = 0;
    while (r && r.k >= 0 && guard++ < 60) {
      const p = recs[r.from]; if (!p) break;
      out.unshift({ w: T[r.k].w, t0: p.t + 1, t1: r.t, avg: (r.cost - p.cost - pen) / Math.max(1, r.t - p.t) });
      r = p;
    }
    return out;
  };

  // Décision finale pour un morceau de parole : un mot (comparaison fine) ou plusieurs mots enchaînés.
  // Un mot douteux devient « ? » : jamais une note au hasard.
  Model.prototype.recognize = function (F, opts) {
    opts = opts || {};
    const dec = this.decode(F, opts);
    if (dec.length <= 1) { const r = this.classify(F, { pairs: false, margin: opts.margin || 1.03 }); return [{ w: r.ok ? r.words[0] : '?', sure: r.ok, cand: r.words[0] }]; }
    if (this.avgThr === undefined) { // seuil « mot reconnu » appris sur ses propres prises
      const tp = new Set(this.templates(opts.per || 3).map(t => t.f)), a = [];
      this.samples.forEach(s => { if (tp.has(s.f)) return; this.decode(s.f, opts).forEach(d => a.push(d.avg)); });
      a.sort((x, y) => x - y); this.avgThr = a.length ? a[Math.floor(a.length * 0.95)] * (opts.slack || 2.6) : Infinity;
    }
    return dec.map(x => ({ w: x.avg <= this.avgThr ? x.w : '?', sure: x.avg <= this.avgThr, cand: x.w }));
  };

  // ---------- Rééchantillonnage vers 16 kHz ----------
  function Resampler(srIn) {
    const r = srIn / SR; let pos = 0, last = new Float32Array(0);
    this.push = function (x) {
      const src = new Float32Array(last.length + x.length); src.set(last); src.set(x, last.length);
      const out = [];
      // petit filtre passe-bas (moyenne glissante) puis interpolation linéaire
      const k = Math.max(1, Math.round(r)), lp = new Float32Array(src.length);
      let acc = 0; for (let i = 0; i < src.length; i++) { acc += src[i]; if (i >= k) acc -= src[i - k]; lp[i] = acc / Math.min(k, i + 1); }
      while (pos + 1 < lp.length) { const i = Math.floor(pos), t = pos - i; out.push(lp[i] * (1 - t) + lp[i + 1] * t); pos += r; }
      const keep = Math.floor(pos) - k; const cut = Math.max(0, keep);
      last = src.slice(cut); pos -= cut;
      return Float32Array.from(out);
    };
  }

  const api = { SR, Segmenter, features, frameFeat, dtw, Model, Resampler, HOP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VoixCore = api;
})(typeof window !== 'undefined' ? window : globalThis);

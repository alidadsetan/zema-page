/* Interactive figures for the appendix (efficient implementation).
   Ported from the fast-path explainer in the Zema_opt repo (zema_fast_path_infographic.html),
   trimmed to the two changes the page explains: rank-local pooling (A) and the overlapped
   reduction (B). Colours: blue = the mean / gradient (AdamW reduces it too), magenta = the
   dispersion (ZEMA's extra statistic), teal = the network, red = time to avoid. */
(() => {
const NS = 'http://www.w3.org/2000/svg';
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function el(tag, attrs, parent, text){ const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; if (parent) parent.appendChild(e); return e; }
function rng(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gaussFactory(seed){ const r = rng(seed); let spare = null; return () => { if (spare !== null){ const s = spare; spare = null; return s; } let u = 0, v = 0; while (u === 0) u = r(); v = r(); const mag = Math.sqrt(-2*Math.log(u)); spare = mag*Math.sin(2*Math.PI*v); return mag*Math.cos(2*Math.PI*v); }; }
function segGroup(selector, attr, onPick){
  const btns = $$(selector);
  btns.forEach(b => b.addEventListener('click', () => { btns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); onPick(b.getAttribute(attr), b); }));
}

/* ---------------- A.1 where the spread is measured ---------------- */
(function poolDemo(){
  const svg = $('#pool-svg'); if (!svg) return;
  const W = 4, n = 8, gauss = gaussFactory(7);
  const g = [];
  for (let w=0; w<W; w++){ const a = []; for (let i=0;i<n;i++) a.push(Math.max(-2.3, Math.min(3.3, 0.6 + gauss()))); a.sort((x,y) => x-y); g.push(a); }
  const m = g.flat().reduce((a,b) => a+b, 0)/(W*n);
  const gw = g.map(a => a.reduce((x,y) => x+y, 0)/n);
  const lo = Math.min(...g.flat()), hi = Math.max(...g.flat());
  const Y = v => 16 + (hi - v)/(hi - lo)*190, cx = w => 92 + w*140, off = i => -40 + 80*i/(n-1);
  // the global mean, always shown
  el('line', {x1:cx(0)-72, x2:cx(W-1)+72, y1:Y(m), y2:Y(m), class:'s-muted', 'stroke-width':1.2, 'stroke-dasharray':'4 3'}, svg);
  for (let w=0; w<W; w++) el('text', {x:cx(w), y:240, 'text-anchor':'middle', class:'axl f-ink', 'font-size':13}, svg, 'GPU ' + w);
  el('line', {x1:cx(0)-72, x2:cx(W-1)+72, y1:220, y2:220, class:'s-rule'}, svg);
  const res = [], means = [], gaps = [];
  for (let w=0; w<W; w++){
    gaps.push(el('rect', {x:cx(w)+52, y:Y(m), width:7, height:0, class:'f-gap', opacity:0}, svg));
    for (let i=0;i<n;i++) res.push([w, el('line', {x1:cx(w)+off(i), x2:cx(w)+off(i), y1:Y(m), y2:Y(g[w][i]), class:'s-disp', 'stroke-width':2.5}, svg)]);
  }
  for (let w=0; w<W; w++) means.push(el('line', {x1:cx(w)-70, x2:cx(w)+70, y1:Y(m), y2:Y(m), class:'s-mean', 'stroke-width':4, 'stroke-linecap':'butt'}, svg));
  for (let w=0; w<W; w++) for (let i=0;i<n;i++) el('circle', {cx:cx(w)+off(i), cy:Y(g[w][i]), r:5, class:'f-dot s-surface', 'stroke-width':1.5}, svg);
  const lblG = el('text', {x:cx(W-1)+76, y:Y(m)+4, class:'lbl halo f-mean', 'font-size':13, 'font-weight':600}, svg, 'global mean');
  const lblL = el('text', {x:cx(0)-70, y:Y(gw[0])-9, class:'lbl halo f-mean', 'font-size':13, 'font-weight':600, opacity:0}, svg, 'this GPU’s mean');
  const jMax = gw.reduce((b, v, j) => Math.abs(v-m) > Math.abs(gw[b]-m) ? j : b, 0);
  const lblD = el('text', {x:cx(jMax)+63, y:(Y(m)+Y(gw[jMax]))/2+4, class:'lbl halo f-muted', 'font-size':12, opacity:0}, svg, 'dropped');
  let cur = 0, raf = null;
  function draw(t){
    for (let w=0; w<W; w++){
      const ref = m + t*(gw[w]-m), hw = 70 - 16*t;
      means[w].setAttribute('x1', cx(w)-hw); means[w].setAttribute('x2', cx(w)+hw);
      means[w].setAttribute('y1', Y(ref)); means[w].setAttribute('y2', Y(ref));
      gaps[w].setAttribute('y', Math.min(Y(m), Y(ref))); gaps[w].setAttribute('height', Math.abs(Y(ref)-Y(m)));
      gaps[w].setAttribute('opacity', t);
    }
    for (const [w, ln] of res) ln.setAttribute('y1', Y(m + t*(gw[w]-m)));
    lblG.setAttribute('opacity', 1-t); lblL.setAttribute('opacity', t); lblD.setAttribute('opacity', t);
  }
  const info = {
    exact: ['the global mean', '3, each waits', '255', '4.43%'],
    local: ['each GPU’s mean', '2, independent', '252', '4.45%'],
  };
  function show(mode){
    const to = mode === 'local' ? 1 : 0, from = cur;
    ['pool-ref','pool-rounds','pool-nu','pool-err'].forEach((id, k) => { $('#'+id).textContent = info[mode][k]; });
    $$('[data-flow]').forEach(f => f.classList.toggle('on', f.dataset.flow === mode));
    if (raf) cancelAnimationFrame(raf);
    if (reduced){ cur = to; draw(cur); return; }
    let t0 = null; const D = 700;
    const tick = (now) => {
      if (t0 === null) t0 = now;
      const p = Math.min(1, (now - t0)/D), e = p < 0.5 ? 2*p*p : 1 - Math.pow(-2*p+2, 2)/2;
      cur = from + (to - from)*e; draw(cur);
      raf = p < 1 ? requestAnimationFrame(tick) : null;
    };
    raf = requestAnimationFrame(tick);
  }
  segGroup('[data-pool]', 'data-pool', show);
  draw(0); show('exact');
})();

/* ---------------- A.2 simulation: is the estimate still right? ---------------- */
(function simDemo(){
  if (!$('#histsvg')) return;
  let simMode = 'iid', simSeed = 11;
  function runSim(){
    const B=256, W=4, per=B/W, T=1200;
    const off = simMode === 'shard' ? [-1, -1/3, 1/3, 1] : [0,0,0,0];
    const popVar = 1 + off.reduce((a,o)=>a+o*o,0)/W;
    const gauss = gaussFactory(simSeed);
    const ex = new Float64Array(T), rl = new Float64Array(T);
    for (let t=0;t<T;t++){
      let S=0, S2=0, within=0;
      for (let w=0; w<W; w++){
        let s=0, s2=0;
        for (let i=0;i<per;i++){ const g = gauss() + off[w]; s += g; s2 += g*g; }
        within += s2 - s*s/per; S += s; S2 += s2;
      }
      ex[t] = Math.sqrt(((S2 - S*S/B)/(B-1))/popVar);
      rl[t] = Math.sqrt((within/(B-W))/popVar);
    }
    drawHist(ex, rl);
  }
  function stats(a){ let m=0; for (const v of a) m+=v; m/=a.length; let s=0; for (const v of a) s+=(v-m)*(v-m); return [m, Math.sqrt(s/(a.length-1))]; }
  function drawHist(ex, rl){
    const svg = $('#histsvg'); svg.innerHTML = '';
    const lo=0.70, hi=1.16, nb=46, bw=(hi-lo)/nb;
    const bin = a => { const h = new Array(nb).fill(0); for (const v of a){ const i = Math.floor((v-lo)/bw); if (i>=0 && i<nb) h[i]++; } return h; };
    const he = bin(ex), hr = bin(rl);
    const ymax = Math.max(...he, ...hr);
    const X = v => 40 + (v-lo)/(hi-lo)*590, Y = c => 185 - c/ymax*160;
    const bars = [];
    hr.forEach((c,i) => { if (c) bars.push(el('rect',{x:X(lo+i*bw)+0.5,y:185,width:590/nb-1,height:0,class:'f-disp-t','data-y':Y(c)},svg)); });
    let d = `M${X(lo)},185`;
    he.forEach((c,i) => { d += ` L${X(lo+i*bw)},${Y(c)} L${X(lo+(i+1)*bw)},${Y(c)}`; });
    d += ` L${X(hi)},185`;
    el('path',{d, fill:'none', class:'s-ink','stroke-width':1.5},svg);
    el('line',{x1:40,x2:630,y1:185,y2:185,class:'s-muted'},svg);
    [0.75,0.8,0.85,0.9,0.95,1.0,1.05,1.1,1.15].forEach(t => { el('line',{x1:X(t),x2:X(t),y1:185,y2:190,class:'s-muted'},svg); el('text',{x:X(t),y:206,'text-anchor':'middle',class:(Math.round(t*100) % 10 ? 'tkl minor' : 'tkl') + ' f-muted','font-size':12},svg,t.toFixed(2)); });
    el('line',{x1:X(1),x2:X(1),y1:16,y2:185,class:'s-ink','stroke-dasharray':'3 3'},svg);
    el('text',{x:X(1)+5,y:22,class:'axl f-ink','font-size':12},svg,'true σ');
    el('text',{x:335,y:229,'text-anchor':'middle',class:'axl f-muted','font-size':12},svg,'estimated σ ÷ true σ');
    // grow the bars from the axis
    const grow = (p) => bars.forEach(b => { const y = +b.dataset.y; b.setAttribute('y', 185 - (185-y)*p); b.setAttribute('height', (185-y)*p); });
    if (reduced) grow(1);
    else { let t0 = null; const tick = (now) => { if (t0 === null) t0 = now; const p = Math.min(1, (now-t0)/500); grow(1 - Math.pow(1-p, 3)); if (p < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
    const [me, se] = stats(ex), [mr, sr] = stats(rl);
    const txt = $('#sim-text');
    if (simMode === 'iid'){
      txt.innerHTML = `Both estimates are centred on the truth (exact ${me.toFixed(3)}, rank-local ${mr.toFixed(3)}) with nearly the same spread, ${(se*100).toFixed(2)}% and ${(sr*100).toFixed(2)}%, against 4.43% and 4.45% in theory.`;
    } else {
      txt.innerHTML = `Each GPU now holds examples with a different typical value, as per-GPU shards or length-sorted batches would. Rank-local pooling discards that real between-GPU spread and reads <b class="c-warn">${((1-mr/me)*100).toFixed(0)}% low</b>, so every z would be about ${((me/mr-1)*100).toFixed(0)}% too large.`;
    }
  }
  segGroup('[data-sim]', 'data-sim', (m) => { simMode = m; runSim(); });
  $('#sim-run').addEventListener('click', () => { simSeed++; runSim(); });
  runSim();
})();

/* ---------------- B. one optimizer step on two GPUs ---------------- */
(function overlapDemo(){
  if (!$('#o-svg')) return;
  const P = 'o', MB = 3, OMODES = ['after','bucket','exact'];
  const NL = 6, TF = 1, TB = 2, TU = 1.5, LAT = 0.4, RATE = 4, EPS = 1e-9;
  const isDone = (o,t) => o.e <= t + EPS, isRun = (o,t) => o.s <= t + EPS && t + EPS < o.e;
  const ov = {mode:'bucket', g:2, k:1.2, t:0, S:null, all:null, raf:null, X:null, sig0:'', sig1:''};
  const q$ = (s) => document.querySelector(s);
  function osched(mode, g, k){
    const comp = [], F = {}, B = {}; let t = 0;
    for (let i=1;i<=NL;i++){ F[i] = {}; B[i] = {}; }
    for (let m=1;m<=MB;m++){
      for (let i=1;i<=NL;i++){ const o = {k:'F', i, m, s:t, e:t+TF}; comp.push(o); F[i][m] = o; t += TF; }
      for (let i=NL;i>=1;i--){ const o = {k:'B', i, m, s:t, e:t+TB}; comp.push(o); B[i][m] = o; t += TB; }
    }
    const compEnd = t, buckets = [];
    for (let i=NL;i>=1;i-=g){ const ls = []; for (let j=i; j>i-g && j>=1; j--) ls.push(j); buckets.push({ls, ready:B[ls[ls.length-1]][MB].e, lab: ls.length === 1 ? 'L'+ls[0] : 'L'+ls[0]+'–L'+ls[ls.length-1]}); }
    const net = []; let n = mode === 'after' ? compEnd : 0;
    if (mode === 'exact'){
      for (const b of buckets){ const s = Math.max(b.ready, n), d = LAT + b.ls.length*k/2; net.push({k:'mean', b, s, e:s+d}); n = s+d; }
      n = Math.max(n, compEnd);
      for (const b of buckets){ net.push({k:'max', b, s:n, e:n+LAT}); n += LAT; }
      for (const b of buckets){ const d = LAT + b.ls.length*k/2; net.push({k:'disp', b, s:n, e:n+d}); n += d; }
    } else {
      for (const b of buckets){ const s = Math.max(b.ready, n), d = LAT + b.ls.length*k; net.push({k:'both', b, s, e:s+d}); n = s+d; }
    }
    const uS = Math.max(compEnd, n), U = {k:'U', s:uS, e:uS+TU};
    return {mode, comp, F, B, U, net, buckets, compEnd, commEnd:n, end:U.e, finalT:U.e, idle:Math.max(0, n-compEnd)};
  }
  function statOps(S, i, which){ return S.net.filter(o => o.b.ls.includes(i) && (o.k === 'both' || (which === 'm' ? o.k === 'mean' : (o.k === 'max' || o.k === 'disp')))); }
  function lstate(S, i, t){
    let contrib = 0, held = false, runF = null, runB = null;
    for (let m=1;m<=MB;m++){
      const f = S.F[i][m], b = S.B[i][m];
      if (isDone(b,t)) contrib++;
      if (isDone(f,t) && !isDone(b,t)) held = true;
      if (isRun(f,t)) runF = f;
      if (isRun(b,t)) runB = b;
    }
    const cleared = isDone(S.U, t);
    const st = (which) => {
      const ops = statOps(S, i, which);
      if (cleared) return {fill:0, s:'clear'};
      if (contrib < MB) return {fill:contrib, s:'acc'};
      const run = ops.find(o => isRun(o,t));
      if (run) return {fill:MB, s: run.k === 'max' ? 'max' : 'send'};
      if (ops.every(o => isDone(o,t))) return {fill:MB, s:'done'};
      return {fill:MB, s:'final'};
    };
    return {i, contrib, held, runF, runB, m:st('m'), d:st('d'), bucket:S.buckets.find(b => b.ls.includes(i))};
  }
  function lstatus(S, L, t){
    if (L.runF) return 'forward';
    if (L.runB) return L.runB.m < MB ? 'kernel adds to S<sub>1</sub>, S<sub>2</sub>' : 'kernel: last addition';
    const a = L.m.s, d = L.d.s, md = S.mode;
    if (a === 'clear') return 'cleared for next step';
    if (a === 'acc') return L.contrib ? `${L.contrib} of ${MB} added` : '';
    if (a === 'done' && d === 'done') return 'Σ on both GPUs';
    if (a === 'send' && d === 'send') return 'sending S<sub>1</sub> + S<sub>2</sub>';
    if (a === 'send') return 'round 1: sending S<sub>1</sub>';
    if (d === 'max') return 'round 2: MAX';
    if (d === 'send') return 'round 3: sending S<sub>2</sub>';
    if (a === 'done') return 'S<sub>1</sub> Σ · S<sub>2</sub> must wait';
    if (md === 'after' && t + EPS < S.compEnd) return 'final · held to end';
    if (t + EPS < L.bucket.ready) return 'final · bucket not full';
    return 'final · in queue';
  }
  function sbx(st, c){
    const cls = st.s === 'final' || st.s === 'max' ? 'final' : (st.s === 'send' ? 'send' : (st.s === 'done' ? 'done' : ''));
    let segs = ''; for (let j=1;j<=MB;j++) segs += `<i class="${j <= st.fill ? 'f' : ''}"></i>`;
    return `<div class="sbx ${c} ${cls}">${segs}</div>`;
  }
  function gpuHTML(S, t, idx){
    const run = S.comp.find(o => isRun(o,t)) || (isRun(S.U,t) ? S.U : null);
    let now = '', cls = '';
    if (run){
      if (run.k === 'F') now = `<b>forward</b> · L${run.i} · micro-batch ${run.m}`;
      else if (run.k === 'B'){ now = `<b>backward</b> · L${run.i} · micro-batch ${run.m}`; cls = 'bwd'; }
      else { now = '<b>update</b>: S<sub>1</sub>, S<sub>2</sub> → σ, z, u → û, θ'; cls = 'upd'; }
    } else if (t + EPS >= S.end) now = 'step finished';
    else if (t + EPS >= S.compEnd){ now = '<b>idle</b>, waiting for the network'; cls = 'idle'; }
    let rows = `<div class="lr hd"><span></span><span>act.</span><span>S<sub>1</sub></span><span>S<sub>2</sub></span>${idx === 0 ? '<span>status</span>' : ''}</div>`;
    for (let i=NL;i>=1;i--){
      const L = lstate(S, i, t);
      rows += `<div class="lr ${L.runB ? 'runb' : (L.runF ? 'runf' : '')}"><span class="nm">L${i}</span><div class="act ${L.held ? 'held' : ''}"></div>${sbx(L.m,'m')}${sbx(L.d,'d')}${idx === 0 ? `<span class="lst">${lstatus(S, L, t)}</span>` : ''}</div>`;
    }
    return `<div class="gpu-h"><b>GPU ${idx}</b><span>${idx === 0 ? 'first' : 'second'} half of the batch</span></div><div class="gnow ${cls}">${now}</div>${rows}<div class="ustate ${isRun(S.U,t) ? 'hot' : ''}"><span>ZEMA state û</span><i></i><span>1 per weight</span></div>`;
  }
  const chipsFor = k => ({both:'<span class="chip m">S<sub>1</sub></span><span class="chip d">S<sub>2</sub></span>', mean:'<span class="chip m">S<sub>1</sub> · round 1</span>', disp:'<span class="chip d">S<sub>2</sub> · round 3</span>', max:'<span class="chip n">MAX · round 2</span>'})[k];
  function netHTML(S, t){
    const run = S.net.find(o => isRun(o,t));
    let body;
    if (run){
      const p = (t - run.s)/(run.e - run.s);
      body = `<div class="xf"><span class="small muted">all-reduce in flight</span><b>${run.b.lab}</b><div class="chips">${chipsFor(run.k)}</div><div class="pbar"><i style="width:${(p*100).toFixed(0)}%"></i></div></div>`;
    } else if (S.net.every(o => isDone(o,t))) body = `<div class="xf"><b>idle</b><span class="small muted">every layer's statistics are summed over both GPUs</span></div>`;
    else if (t + EPS < S.buckets[0].ready) body = `<div class="xf"><b>idle</b><span class="small muted">nothing to send: no layer is final until the last micro-batch’s backward pass reaches it</span></div>`;
    else body = `<div class="xf"><b>idle</b><span class="small muted">${S.mode === 'after' ? 'final buckets are held until the backward pass ends' : 'waiting for the next bucket to fill'}</span></div>`;
    const q = [...new Set(S.net.filter(o => o.s > t + EPS && t + EPS >= o.b.ready && o.k !== 'max').map(o => o.b.lab + (o.k === 'disp' ? ' S<sub>2</sub>' : (o.k === 'mean' ? ' S<sub>1</sub>' : ''))))];
    return `<div class="nh">Network</div><div class="wlab"><span>GPU 0</span><span>GPU 1</span></div><div class="wire ${run ? 'on' : ''}"></div><div class="wire rev ${run ? 'on' : ''}"></div>${body}${q.length ? `<span class="small muted">final, waiting to send:</span><div class="chips">${q.map(x => `<span class="chip">${x}</span>`).join('')}</div>` : ''}`;
  }
  function narrate(S, t){
    const lastC = S.comp.filter(o => isDone(o,t)).pop();
    const lastN = S.net.filter(o => isDone(o,t)).sort((a,b) => a.e - b.e).pop();
    const uDone = isDone(S.U, t);
    const held = []; for (let i=1;i<=NL;i++) if (lstate(S,i,t).held) held.push(i);
    const mem = held.length ? `Memory: activations of ${held.length === 1 ? 'L'+held[0] : 'L'+held[0]+'–L'+held[held.length-1]} are stored.` : 'Memory: no activations are stored.';
    if (!lastC) return 'Press Step to run the first computation: micro-batch 1, forward through L1.';
    const latestC = uDone ? S.U.e : lastC.e;
    const idleNow = t + EPS >= S.compEnd && t + EPS < S.U.s;
    let msg;
    if (lastN && lastN.e > latestC + EPS){
      const nm = {both:'the all-reduce of S<sub>1</sub> and S<sub>2</sub>', mean:'round 1 (S<sub>1</sub>, for the global mean)', max:'round 2 (MAX, a common scale)', disp:'round 3 (S<sub>2</sub>, the dispersion)'}[lastN.k];
      const res = {both:'both GPUs now hold the same S<sub>1</sub> and S<sub>2</sub>, summed over all examples', mean:'both GPUs now hold the global mean', max:'both GPUs have agreed a common scale', disp:'both GPUs now hold the same S<sub>2</sub>'}[lastN.k];
      msg = `Network: ${nm} for ${lastN.b.lab} has finished, so ${res} for those layers.`;
      if (idleNow) msg += ' <b class="c-warn">The GPU has no work left and is idle until the network finishes.</b>';
    } else if (uDone){
      msg = 'Update: each GPU turns its summed S<sub>1</sub> and S<sub>2</sub> into σ, z and u, updates its single state û and the weights, and clears S<sub>1</sub> and S<sub>2</sub> for the next step.';
    } else if (lastC.k === 'F') msg = `Micro-batch ${lastC.m}, forward through L${lastC.i}. Its activations are kept in memory because the backward pass will need them.`;
    else if (lastC.m < MB) msg = `Micro-batch ${lastC.m}, backward through L${lastC.i}. The fused kernel adds this micro-batch's sums into L${lastC.i}'s S<sub>1</sub> and S<sub>2</sub> (${lastC.m} of ${MB}), and L${lastC.i}'s activations are freed. The sums are not final yet, so there is nothing to send.`;
    else {
      const i = lastC.i, b = S.buckets.find(x => x.ls.includes(i));
      msg = `Last micro-batch, backward through L${i}. L${i}'s S<sub>1</sub> and S<sub>2</sub> receive their last addition and are now final, and its activations are freed.`;
      if (S.mode === 'after') msg += ' In this schedule they are held until the whole backward pass has finished.';
      else if (b.ready > lastC.e + EPS) msg += ` Bucket ${b.lab} still waits for L${b.ls[b.ls.length-1]}.`;
      else {
        const o = S.net.find(x => x.b === b && (x.k === 'both' || x.k === 'mean'));
        const starts = Math.abs(o.s - lastC.e) < 1e-6;
        if (S.mode === 'bucket') msg += ` Bucket ${b.lab} is full. Its all-reduce of S<sub>1</sub> and S<sub>2</sub> ${starts ? (i === 1 ? 'starts now, but no layers are left to compute, so this last transfer cannot be hidden' : 'starts now, while the GPU moves on to the next layer down') : 'joins the queue behind the transfer in progress'}.`;
        else msg += ` Bucket ${b.lab} is full. Its S<sub>1</sub> (round 1) ${starts ? 'starts now' : 'joins the queue'}. Its S<sub>2</sub> cannot follow yet: rounds 2 and 3 need round 1's global mean, so they wait for the backward pass to end.`;
      }
      if (idleNow) msg += ' <b class="c-warn">The GPU now has no work left and waits for the network.</b>';
    }
    return msg + '<br><span class="muted">' + mem + '</span>';
  }
  function drawOGantt(){
    const S = ov.S, all = ov.all, svg = q$(`#${P}-svg`);
    const tMax = Math.max(...OMODES.map(m => all[m].finalT));
    svg.innerHTML = '';
    const X0 = 124, X1 = 950, X = t => X0 + t/tMax*(X1 - X0); ov.X = X;
    const yC = 40, hC = 30, yN = 98, hN = 30, yA = 160, hA = 46;
    el('text',{x:0,y:yC+20,class:'f-ink','font-size':13,'font-weight':600},svg,'GPU compute');
    el('text',{x:0,y:yN+20,class:'f-ink','font-size':13,'font-weight':600},svg,'Network');
    el('text',{x:0,y:yA+22,class:'f-ink','font-size':13,'font-weight':600},svg,'Activations');
    el('text',{x:0,y:yA+38,class:'f-muted','font-size':11},svg,'in memory');
    const defs = el('defs',{},svg), cp = el('clipPath',{id:`${P}clip`},defs);
    ov.clip = el('rect',{x:X0, y:0, width:0, height:236},cp);
    for (let m=1;m<=MB;m++){
      const a = X(S.F[1][m].s), b = X(S.B[1][m].e);
      el('line',{x1:a+1,x2:b-1,y1:yC-8,y2:yC-8,class:'s-muted'},svg);
      el('text',{x:(a+b)/2,y:yC-13,'text-anchor':'middle',class: m === MB ? 'f-ink' : 'f-muted','font-size':12,'font-weight': m === MB ? 600 : 400},svg, m === MB ? `micro-batch ${MB} (last): statistics become final` : 'micro-batch ' + m);
    }
    if (S.idle > EPS){
      el('rect',{x:X(S.compEnd),y:yN-3,width:X(S.commEnd)-X(S.compEnd),height:hN+6,class:'f-warn-t'},svg);
      el('rect',{x:X(S.compEnd),y:yC-3,width:X(S.U.s)-X(S.compEnd),height:hC+6,class:'f-warn-t'},svg);
      if (X(S.U.s)-X(S.compEnd) > 46) el('text',{x:(X(S.compEnd)+X(S.U.s))/2,y:yC+19,'text-anchor':'middle',class:'f-warn','font-size':11,'font-weight':600},svg,'GPU idle');
    }
    function lanes(parent){
      el('rect',{x:X0,y:yC,width:X1-X0,height:hC,class:'f-sunk',rx:3,opacity:0.6},parent);
      el('rect',{x:X0,y:yN,width:X1-X0,height:hN,class:'f-sunk',rx:3,opacity:0.6},parent);
      for (const o of S.comp){
        el('rect',{x:X(o.s)+0.5,y:yC,width:Math.max(1,X(o.e)-X(o.s)-1),height:hC,class: o.k === 'F' ? 'f-fwd' : 'f-bwd'},parent);
        if (o.k === 'B' && o.m === MB) el('text',{x:(X(o.s)+X(o.e))/2,y:yC+19,'text-anchor':'middle',class:'f-surface','font-size':10,'font-weight':600},parent,'L'+o.i);
      }
      el('rect',{x:X(S.U.s)+0.5,y:yC,width:X(S.U.e)-X(S.U.s)-1,height:hC,class:'f-upd'},parent);
      el('text',{x:(X(S.U.s)+X(S.U.e))/2,y:yC+19,'text-anchor':'middle',class:'f-ink','font-size':10},parent,'upd');
      for (const o of S.net){
        const x0 = X(o.s)+0.5, w = Math.max(1.5, X(o.e)-X(o.s)-1);
        if (o.k === 'both'){
          const lw = LAT/(o.e-o.s)*w;
          el('rect',{x:x0,y:yN,width:lw,height:hN,class:'f-muted',opacity:0.4},parent);
          el('rect',{x:x0+lw,y:yN,width:(w-lw)/2,height:hN,class:'f-mean'},parent);
          el('rect',{x:x0+lw+(w-lw)/2,y:yN,width:(w-lw)/2,height:hN,class:'f-disp'},parent);
        } else el('rect',{x:x0,y:yN,width:w,height:hN,class: o.k === 'mean' ? 'f-mean' : (o.k === 'disp' ? 'f-disp' : 'f-net')},parent);
        if (w > 40 && o.k !== 'max') el('text',{x:x0+w/2,y:yN+19,'text-anchor':'middle',class:'f-surface','font-size':10,'font-weight':600},parent,o.b.lab);
      }
      const ev = [];
      for (const o of S.comp){ ev.push([o.e, o.k === 'F' ? 1 : -1]); }
      ev.sort((a,b) => a[0]-b[0]);
      const Y = c => yA + hA - c/NL*hA;
      let c = 0, d = `M${X(0)},${Y(0)}`;
      for (const [tt, dc] of ev){ d += ` L${X(tt)},${Y(c)}`; c += dc; d += ` L${X(tt)},${Y(c)}`; }
      d += ` L${X(tMax)},${Y(c)} L${X(tMax)},${Y(0)} Z`;
      el('path',{d, class:'f-act'},parent);
      el('line',{x1:X0,x2:X1,y1:yA+hA,y2:yA+hA,class:'s-muted'},parent);
    }
    lanes(el('g',{opacity:0.2},svg));
    lanes(el('g',{'clip-path':`url(#${P}clip)`},svg));
    el('line',{x1:X(S.compEnd),x2:X(S.compEnd),y1:yC-2,y2:yA+hA,class:'s-muted','stroke-dasharray':'3 3'},svg);
    el('text',{x:X(S.compEnd)-4,y:yA-6,'text-anchor':'end',class:'f-muted','font-size':11},svg,'backward ends');
    ov.ph = el('line',{x1:X0,x2:X0,y1:yC-4,y2:yA+hA+4,class:'s-ink','stroke-width':2},svg);
    ov.phT = el('text',{x:X0,y:yA+hA+18,'text-anchor':'middle',class:'f-ink','font-size':11,'font-weight':600},svg,'now');
    const names = {after:'No overlap', bucket:'Bucketed overlap (rank-local)', exact:'Exact pooling (round 1 overlaps)'};
    q$(`#${P}-mini`).innerHTML = OMODES.map(m => {
      const r = all[m];
      return `<div class="mrow${m === ov.mode ? ' on' : ''}"><span>${names[m]}</span><div class="tr"><i style="width:${r.end/tMax*100}%"></i><i class="x" style="left:${r.compEnd/tMax*100}%;width:${r.idle/tMax*100}%"></i></div><span class="v">step ${r.end.toFixed(1)} · idle ${r.idle.toFixed(1)}</span></div>`;
    }).join('');
  }
  function orender(){
    const S = ov.S, t = ov.t;
    const s0 = gpuHTML(S, t, 0); if (s0 !== ov.sig0){ q$(`#${P}-gpu0`).innerHTML = s0; ov.sig0 = s0; }
    const s1 = gpuHTML(S, t, 1); if (s1 !== ov.sig1){ q$(`#${P}-gpu1`).innerHTML = s1; ov.sig1 = s1; }
    q$(`#${P}-net`).innerHTML = netHTML(S, t);
    q$(`#${P}-narr`).innerHTML = narrate(S, t);
    let held = 0; for (let i=1;i<=NL;i++) if (lstate(S,i,t).held) held++;
    let busy = 0; for (const o of S.net) busy += Math.max(0, Math.min(t, o.e) - o.s);
    const idle = Math.max(0, Math.min(t, S.U.s) - S.compEnd);
    q$(`#${P}m-t`).textContent = t.toFixed(1);
    q$(`#${P}m-a`).textContent = held + ' / ' + NL;
    q$(`#${P}m-n`).textContent = busy.toFixed(1);
    q$(`#${P}m-i`).textContent = idle.toFixed(1);
    q$(`#${P}m-iw`).classList.toggle('bad', idle > EPS);
    const x = ov.X(t);
    ov.clip.setAttribute('width', Math.max(0, x - 124));
    ov.ph.setAttribute('x1', x); ov.ph.setAttribute('x2', x); ov.phT.setAttribute('x', x);
    q$(`#${P}-step`).disabled = t + EPS >= S.finalT;
    q$(`#${P}-play`).textContent = ov.raf ? 'Pause' : (t + EPS >= S.finalT ? 'Replay' : 'Play');
  }
  function oschedAll(){ ov.all = {}; for (const m of OMODES) ov.all[m] = osched(m, ov.g, ov.k); }
  function orebuild(){
    oschedAll(); ov.S = ov.all[ov.mode]; ov.t = Math.min(ov.t, ov.S.finalT);
    ov.sig0 = ov.sig1 = '';
    drawOGantt(); orender();
  }
  function ostop(){ if (ov.raf){ cancelAnimationFrame(ov.raf); ov.raf = null; } }
  function onext(){
    const S = ov.S, t = ov.t;
    const c = S.comp.find(o => o.e > t + EPS);
    if (c) return c.e;
    const cand = S.net.filter(o => o.e > t + EPS).map(o => o.e);
    if (S.U.e > t + EPS) cand.push(S.U.e);
    return cand.length ? Math.min(...cand) : S.finalT;
  }
  q$(`#${P}-step`).addEventListener('click', () => { ostop(); ov.t = onext(); orender(); });
  q$(`#${P}-reset`).addEventListener('click', () => { ostop(); ov.t = 0; orender(); });
  q$(`#${P}-last`).addEventListener('click', () => { ostop(); ov.t = ov.S.F[1][MB].s; orender(); });
  q$(`#${P}-play`).addEventListener('click', () => {
    if (ov.raf){ ostop(); orender(); return; }
    if (ov.t + EPS >= ov.S.finalT) ov.t = 0;
    if (reduced){ ov.t = ov.S.finalT; orender(); return; }
    let last = performance.now();
    const tick = (now) => {
      ov.t = Math.min(ov.S.finalT, ov.t + Math.max(0, now - last)/1000*RATE); last = now;
      if (ov.t >= ov.S.finalT){ ov.raf = null; orender(); return; }
      ov.raf = requestAnimationFrame(tick); orender();
    };
    ov.raf = requestAnimationFrame(tick); orender();
  });
  segGroup(`[data-${P}m]`, `data-${P}m`, (m) => { ov.mode = m; ov.S = ov.all[m]; ov.t = Math.min(ov.t, ov.S.finalT); ov.sig0 = ov.sig1 = ''; drawOGantt(); orender(); });
  const ob = q$(`#${P}-b`), ok = q$(`#${P}-k`);
  function osliders(){ ov.g = +ob.value; ov.k = +ok.value/10; q$(`#${P}-bv`).textContent = ov.g; q$(`#${P}-kv`).textContent = (ov.k/TB).toFixed(2).replace(/0$/,'') + '× its backward'; }
  [ob, ok].forEach(x => x.addEventListener('input', () => { osliders(); orebuild(); }));
  osliders();
  oschedAll();
  ov.S = ov.all.bucket;
  ov.t = ov.S.B[4][MB].e;
  drawOGantt(); orender();
})();
})();

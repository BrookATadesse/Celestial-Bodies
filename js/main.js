/*
 * Gravity Well — app logic: WebGL setup, render passes, camera, UI, labels.
 * No libraries; runs in any browser with WebGL2.
 */
(function () {
  'use strict';

  const OBJECTS = window.GW_OBJECTS;
  const $ = s => document.querySelector(s);
  const canvas = $('#sim');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });

  if (!gl) {
    $('#fallback').hidden = false;
    return;
  }

  // ---------- shader programs ----------
  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  function program(fragSrc, uniforms) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, window.GW_VERTEX));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fragSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const U = {};
    uniforms.forEach(n => (U[n] = gl.getUniformLocation(p, n)));
    return { p, U };
  }

  const scene = program(window.GW_FRAGMENT, ['uRes', 'uCenter', 'uTime', 'uCamPos', 'uCamR', 'uCamU', 'uCamF', 'uFov',
    'uMode', 'uHi', 'uLens', 'uSurfR', 'uDiskR', 'uDiskGain', 'uDiskTemp', 'uDoppler', 'uSpin', 'uTilt', 'uBeams',
    'uPWN', 'uField', 'uStepK', 'uFar', 'uSurfCol', 'uCapCol', 'uRimCol', 'uFieldCol', 'uBeamCol', 'uNebCol', 'uNebCol2']);
  const down = program(window.GW_DOWN, ['uSrc', 'uSrcTexel', 'uDstRes', 'uPrefilter', 'uThreshold']);
  const up = program(window.GW_UP, ['uSrc', 'uSrcTexel', 'uDstRes', 'uRadius']);
  const comp = program(window.GW_COMPOSITE, ['uScene', 'uBloom', 'uRes', 'uCenter', 'uBloomStr', 'uExposure', 'uTime']);
  gl.bindVertexArray(gl.createVertexArray());

  // ---------- render targets (HDR if the GPU supports it) ----------
  const hdr = !!gl.getExtension('EXT_color_buffer_float');
  const FMT = hdr ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
  function target(w, h) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, FMT[0], w, h, 0, FMT[1], FMT[2], null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  }
  function freeTarget(t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }

  const BLOOM_LEVELS = 6;
  let sceneRT = null, mips = [];
  function buildTargets(w, h) {
    if (sceneRT) { freeTarget(sceneRT); mips.forEach(freeTarget); }
    sceneRT = target(w, h);
    mips = [];
    let mw = w, mh = h;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      mw = Math.max(1, Math.ceil(mw / 2)); mh = Math.max(1, Math.ceil(mh / 2));
      mips.push(target(mw, mh));
    }
  }

  // ---------- vector helpers ----------
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  };

  // ---------- state ----------
  const state = {
    obj: OBJECTS[0],
    part: null,
    simTime: 0,
    speed: 1,
    autoOrbit: true,
    labels: true,
    doppler: true,
    sound: false,
    quality: 'auto',
    scale: 0.6,
    cam: { az: 0.6, el: 0.1, dist: 30 },
    camT: { az: 0.6, el: 0.1, dist: 30 },
  };

  // ---------- camera ----------
  function cameraBasis() {
    const { az, el, dist } = state.cam;
    const pos = [dist * Math.cos(el) * Math.cos(az), dist * Math.sin(el), dist * Math.cos(el) * Math.sin(az)];
    const f = V.norm(V.mul(pos, -1));
    const r = V.norm(V.cross(f, [0, 1, 0]));
    const u = V.cross(r, f);
    return { pos, f, r, u };
  }

  const spinAngle = () => state.simTime * Math.PI * 2 * (state.obj.u.spinRate || 0);
  function magAxis() {
    const s = spinAngle(), t = state.obj.u.tilt || 0;
    return V.norm([Math.sin(t) * Math.cos(s), Math.cos(t), Math.sin(t) * Math.sin(s)]);
  }

  // anchor helpers for labels (see objects.js)
  function anchorCtx(cb) {
    const h = V.norm([-cb.pos[0], 0, -cb.pos[2]]);
    const hr = V.norm([cb.r[0], 0, cb.r[2]]);
    const toward = V.mul(h, -1);
    const m = magAxis();
    return {
      add: (a, b) => V.add(a, b),
      up: k => V.mul(cb.u, k),
      right: k => V.mul(cb.r, k),
      near: rr => V.mul(toward, rr),
      side: rr => V.mul(hr, rr),
      approach: rr => V.mul([toward[2], 0, -toward[0]], rr),
      mag: k => V.mul(m, k),
      magEq: k => V.mul(V.norm(V.cross(m, [1, 0, 0])), k),
    };
  }

  function project(p, cb, cx, cy, H, fov) {
    const v = V.sub(p, cb.pos);
    const z = V.dot(v, cb.f);
    if (z <= 0.1) return null;
    const sx = V.dot(v, cb.r) / z / fov, sy = V.dot(v, cb.u) / z / fov;
    return [cx + sx * H, cy - sy * H];
  }

  // centre of the screen area NOT covered by the info panel (CSS px)
  const view = { cx: 0, cy: 0 };
  function viewCenter(snap) {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    const pr = $('#panel').getBoundingClientRect();
    let cx = W / 2, cy = H / 2;
    if (W > 860) cx = Math.min(pr.left, W) / 2;
    else cy = Math.min(pr.top, H) / 2 + 40;
    if (snap) { view.cx = cx; view.cy = cy; }
    view.cx += (cx - view.cx) * 0.2; view.cy += (cy - view.cy) * 0.2;
  }

  // ---------- UI ----------
  const tabs = $('#tabs');
  OBJECTS.forEach((o, i) => {
    const b = document.createElement('button');
    b.className = 'tab';
    b.dataset.key = o.key;
    b.innerHTML = `<span class="tab-num">${i + 1}</span>${o.name}`;
    b.addEventListener('click', () => switchObject(o));
    tabs.appendChild(b);
  });

  const labelLayer = $('#labels');
  let labelEls = [];
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const wikiLink = (label, url) =>
    `<a class="wiki" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><span class="w">W</span>${esc(label)}<span class="arrow">↗</span></a>`;

  function renderPanel() {
    const o = state.obj;
    $('#obj-name').textContent = o.name;
    document.documentElement.style.setProperty('--accent', o.look.accent || '#ffb35c');
    $('#obj-wiki').innerHTML = wikiLink('Wikipedia', o.wiki);
    $('#obj-tagline').textContent = o.tagline;
    $('#obj-intro').textContent = o.intro;
    $('#obj-stats').innerHTML = o.stats.map(([k, v]) => `<div class="stat"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
    const list = $('#parts');
    list.innerHTML = '';
    o.parts.forEach(p => {
      const b = document.createElement('button');
      b.className = 'part' + (state.part === p ? ' active' : '');
      b.innerHTML = `<span class="dot"></span>${esc(p.name)}`;
      b.addEventListener('click', () => selectPart(state.part === p ? null : p));
      list.appendChild(b);
    });
    const d = $('#part-detail');
    if (state.part) {
      d.hidden = false;
      $('#part-name').textContent = state.part.name;
      $('#part-text').textContent = state.part.text;
      $('#part-links').innerHTML = state.part.links.map(([l, u]) => wikiLink(l, u)).join('');
    } else d.hidden = true;
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.key === o.key));
    $('#pulse').hidden = !o.pulse;

    // labels
    labelLayer.innerHTML = '';
    labelEls = o.parts.map(p => {
      const el = document.createElement('div');
      el.className = 'label';
      el.innerHTML = `<svg class="leader"><line/></svg><span class="pin"></span><button class="tag">${esc(p.name)}</button>`;
      el.querySelector('.tag').addEventListener('click', () => selectPart(state.part === p ? null : p));
      labelLayer.appendChild(el);
      return { el, p, line: el.querySelector('line'), svg: el.querySelector('svg'), tag: el.querySelector('.tag') };
    });
  }

  function selectPart(p) {
    state.part = p;
    renderPanel();
    if (p && window.innerWidth <= 860) document.body.classList.remove('panel-closed');
    if (p) $('#part-detail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function switchObject(o, instant) {
    if (o === state.obj && !instant) return;
    const apply = () => {
      state.obj = o;
      state.part = null;
      const c = o.cam;
      state.camT.dist = state.cam.dist = c.dist;
      state.camT.el = state.cam.el = c.el;
      pulse.reset();
      renderPanel();
      $('#panel .panel-inner').scrollTop = 0;
      try { history.replaceState(null, '', '#' + o.key); } catch (e) {}
    };
    if (instant) { apply(); return; }
    const ov = $('#fade');
    ov.classList.add('on');
    setTimeout(() => { apply(); ov.classList.remove('on'); }, 350);
  }

  // controls
  $('#btn-orbit').addEventListener('click', e => { state.autoOrbit = !state.autoOrbit; e.currentTarget.classList.toggle('on', state.autoOrbit); });
  $('#btn-labels').addEventListener('click', e => { state.labels = !state.labels; e.currentTarget.classList.toggle('on', state.labels); labelLayer.hidden = !state.labels; });
  $('#btn-doppler').addEventListener('click', e => { state.doppler = !state.doppler; e.currentTarget.classList.toggle('on', state.doppler); });
  $('#btn-reset').addEventListener('click', () => { const c = state.obj.cam; Object.assign(state.camT, { dist: c.dist, el: c.el }); });
  $('#speed').addEventListener('input', e => { state.speed = parseFloat(e.target.value); $('#speed-val').textContent = state.speed.toFixed(1) + '×'; });
  $('#quality').addEventListener('change', e => { state.quality = e.target.value; });
  $('#btn-panel').addEventListener('click', () => document.body.classList.toggle('panel-closed'));

  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= OBJECTS.length) switchObject(OBJECTS[n - 1]);
    if (e.key === 'Escape') selectPart(null);
  });

  // ---------- pulsar signal meter ----------
  const pulse = (() => {
    const cv = $('#pulse-graph'), ctx = cv.getContext('2d');
    const N = 220;
    let buf = new Float32Array(N), head = 0, lastAbove = false, peaks = [], audio = null;
    const status = $('#pulse-status');

    function click() {
      if (!state.sound || !audio) return;
      const t = audio.currentTime;
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(1400, t); o.frequency.exponentialRampToValueAtTime(300, t + 0.04);
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.07);
    }
    $('#btn-sound').addEventListener('click', e => {
      state.sound = !state.sound;
      e.currentTarget.classList.toggle('on', state.sound);
      e.currentTarget.textContent = state.sound ? 'Sound on' : 'Sound off';
      try {
        if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
        if (audio.state === 'suspended') audio.resume();
      } catch (err) { /* audio unavailable */ }
    });

    return {
      reset() { buf.fill(0); peaks = []; lastAbove = false; },
      update(cb) {
        if (!state.obj.pulse) return;
        // how well a beam lines up with the direction to the camera (same profile as the shader)
        const m = magAxis(), d = V.norm(cb.pos);
        const ang = Math.acos(Math.min(1, Math.abs(V.dot(m, d))));
        const I = Math.exp(-((ang / 0.11) ** 2)) + 0.35 * Math.exp(-(((ang - 0.13) / 0.04) ** 2));   // a bit wider than drawn so no pulse slips between frames
        const v = Math.min(1, I) * (0.85 + Math.random() * 0.15);
        buf[head] = v; head = (head + 1) % N;
        const above = v > 0.3;
        if (above && !lastAbove) {
          peaks.push(state.simTime);
          if (peaks.length > 6) peaks.shift();
          click();
          cv.parentElement.classList.remove('flash'); void cv.offsetWidth; cv.parentElement.classList.add('flash');
        }
        lastAbove = above;

        // draw
        const W = cv.width, H = cv.height;
        ctx.clearRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(190,180,255,0.12)'; ctx.lineWidth = 1;
        for (let y = 0; y <= 2; y++) { ctx.beginPath(); ctx.moveTo(0, 4 + y * (H - 8) / 2); ctx.lineTo(W, 4 + y * (H - 8) / 2); ctx.stroke(); }
        ctx.beginPath();
        for (let i = 0; i < N; i++) {
          const val = buf[(head + i) % N];
          const x = i / (N - 1) * W, y = H - 4 - val * (H - 10);
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.strokeStyle = '#4dd9ff'; ctx.lineWidth = 1.6; ctx.shadowColor = '#4dd9ff'; ctx.shadowBlur = 6; ctx.stroke(); ctx.shadowBlur = 0;

        const recent = peaks.length && state.simTime - peaks[peaks.length - 1] < 4 / Math.max(state.speed, 0.05);
        if (peaks.length >= 2 && recent) {
          const per = (peaks[peaks.length - 1] - peaks[0]) / (peaks.length - 1);
          status.textContent = `Pulse every ${per.toFixed(2)} s (slowed down — real pulsars: 0.0014–10+ s)`;
        } else if (recent) status.textContent = 'Pulse received!';
        else status.textContent = 'No pulses: the beams miss your viewpoint. Drag up or down to cross a beam.';
      },
    };
  })();

  // ---------- orbit controls (mouse + touch) ----------
  let drag = null, pinch = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!drag || pinch) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag = { x: e.clientX, y: e.clientY };
    state.camT.az += dx * 0.005;
    state.camT.el = Math.max(-1.45, Math.min(1.45, state.camT.el + dy * 0.004));
  });
  canvas.addEventListener('pointerup', () => (drag = null));
  canvas.addEventListener('pointercancel', () => (drag = null));
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const c = state.obj.cam;
    state.camT.dist = Math.max(c.min, Math.min(c.max, state.camT.dist * Math.exp(e.deltaY * 0.001)));
  }, { passive: false });
  canvas.addEventListener('touchstart', e => {
    if (e.touches.length === 2) pinch = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  }, { passive: true });
  canvas.addEventListener('touchmove', e => {
    if (e.touches.length === 2 && pinch) {
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      const c = state.obj.cam;
      state.camT.dist = Math.max(c.min, Math.min(c.max, state.camT.dist * pinch / d));
      pinch = d;
    }
  }, { passive: true });
  canvas.addEventListener('touchend', () => (pinch = null));

  // ---------- resize & adaptive resolution ----------
  const QUALITY_CAP = { low: 0.4, medium: 0.65, high: 1.0, auto: 1.0 };
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr * state.scale));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr * state.scale));
    if (canvas.width !== w || canvas.height !== h || !sceneRT) { canvas.width = w; canvas.height = h; buildTargets(w, h); }
  }
  let frameAvg = 16, sinceAdjust = 0;
  function adapt(ms) {
    frameAvg = frameAvg * 0.9 + ms * 0.1;
    sinceAdjust += ms;
    const cap = QUALITY_CAP[state.quality];
    if (state.quality !== 'auto') { state.scale = cap; return; }
    if (sinceAdjust < 600) return;
    sinceAdjust = 0;
    if (frameAvg > 30 && state.scale > 0.3) state.scale = Math.max(0.3, Math.round((state.scale - 0.08) * 100) / 100);
    else if (frameAvg < 18 && state.scale < cap) state.scale = Math.min(cap, Math.round((state.scale + 0.05) * 100) / 100);
  }

  // ---------- render passes ----------
  function bindTex(unit, tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); }

  function drawScene(cb) {
    const o = state.obj, u = o.u, U = scene.U, fov = o.cam.fov;
    const ratio = canvas.width / canvas.clientWidth;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneRT.fb);
    gl.viewport(0, 0, sceneRT.w, sceneRT.h);
    gl.useProgram(scene.p);
    gl.uniform2f(U.uRes, sceneRT.w, sceneRT.h);
    gl.uniform2f(U.uCenter, view.cx * ratio, (canvas.clientHeight - view.cy) * ratio);
    gl.uniform1f(U.uTime, state.simTime);
    gl.uniform3fv(U.uCamPos, cb.pos);
    gl.uniform3fv(U.uCamR, cb.r);
    gl.uniform3fv(U.uCamU, cb.u);
    gl.uniform3fv(U.uCamF, cb.f);
    gl.uniform1f(U.uFov, fov);
    gl.uniform1i(U.uMode, u.mode);
    gl.uniform1i(U.uHi, state.part ? state.part.id : 0);
    gl.uniform1f(U.uLens, u.lens);
    gl.uniform1f(U.uSurfR, u.surfR);
    gl.uniform2f(U.uDiskR, u.disk[0], u.disk[1]);
    gl.uniform1f(U.uDiskGain, u.diskGain);
    gl.uniform1f(U.uDiskTemp, u.diskTemp);
    gl.uniform1f(U.uDoppler, state.doppler ? 1 : 0);
    gl.uniform1f(U.uSpin, spinAngle());
    gl.uniform1f(U.uTilt, u.tilt || 0);
    gl.uniform1f(U.uBeams, u.beams || 0);
    gl.uniform1f(U.uPWN, u.pwn || 0);
    gl.uniform1f(U.uField, u.field || 0);
    gl.uniform1f(U.uStepK, u.stepK);
    gl.uniform1f(U.uFar, Math.max(u.far, state.cam.dist * 1.15));
    const pal = o.palette || {};
    for (const k of ['surf', 'cap', 'rim', 'field', 'beam', 'neb', 'neb2'])
      gl.uniform3fv(U['u' + k[0].toUpperCase() + k.slice(1) + 'Col'], pal[k] || [1, 1, 1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function drawBloom() {
    const look = state.obj.look;
    gl.useProgram(down.p);
    gl.uniform1i(down.U.uSrc, 0);
    gl.uniform1f(down.U.uThreshold, look.threshold);
    let src = sceneRT;
    mips.forEach((dst, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.viewport(0, 0, dst.w, dst.h);
      bindTex(0, src.tex);
      gl.uniform2f(down.U.uSrcTexel, 1 / src.w, 1 / src.h);
      gl.uniform2f(down.U.uDstRes, dst.w, dst.h);
      gl.uniform1i(down.U.uPrefilter, i === 0 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      src = dst;
    });
    gl.useProgram(up.p);
    gl.uniform1i(up.U.uSrc, 0);
    gl.uniform1f(up.U.uRadius, 1.0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = mips.length - 1; i > 0; i--) {
      const s = mips[i], d = mips[i - 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb);
      gl.viewport(0, 0, d.w, d.h);
      bindTex(0, s.tex);
      gl.uniform2f(up.U.uSrcTexel, 1 / s.w, 1 / s.h);
      gl.uniform2f(up.U.uDstRes, d.w, d.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
  }

  function drawComposite() {
    const look = state.obj.look, ratio = canvas.width / canvas.clientWidth;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(comp.p);
    bindTex(0, sceneRT.tex);
    bindTex(1, mips[0].tex);
    gl.uniform1i(comp.U.uScene, 0);
    gl.uniform1i(comp.U.uBloom, 1);
    gl.uniform2f(comp.U.uRes, canvas.width, canvas.height);
    gl.uniform2f(comp.U.uCenter, view.cx * ratio, (canvas.clientHeight - view.cy) * ratio);
    gl.uniform1f(comp.U.uBloomStr, look.bloom);
    gl.uniform1f(comp.U.uExposure, look.exposure);
    gl.uniform1f(comp.U.uTime, state.simTime);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function drawLabels(cb) {
    if (!state.labels) return;
    const H = canvas.clientHeight, W = canvas.clientWidth, ctx = anchorCtx(cb), fov = state.obj.cam.fov;
    for (const L of labelEls) {
      const pt = project(L.p.anchor(ctx), cb, view.cx, view.cy, H, fov);
      if (!pt || pt[0] < -50 || pt[0] > W + 50 || pt[1] < -50 || pt[1] > H + 50) { L.el.style.display = 'none'; continue; }
      L.el.style.display = '';
      const [dx, dy] = L.p.off;
      L.el.style.transform = `translate(${pt[0]}px, ${pt[1]}px)`;
      L.tag.style.transform = `translate(${dx}px, ${dy}px) translate(${dx < 0 ? '-100%' : '0'}, -50%)`;
      L.svg.setAttribute('width', Math.abs(dx) + 2);
      L.svg.setAttribute('height', Math.abs(dy) + 2);
      L.svg.style.left = (dx < 0 ? dx : 0) + 'px';
      L.svg.style.top = (dy < 0 ? dy : 0) + 'px';
      L.line.setAttribute('x1', dx < 0 ? -dx : 0); L.line.setAttribute('y1', dy < 0 ? -dy : 0);
      L.line.setAttribute('x2', dx < 0 ? 0 : dx);  L.line.setAttribute('y2', dy < 0 ? 0 : dy);
      L.el.classList.toggle('active', state.part === L.p);
      L.el.classList.toggle('dim', !!state.part && state.part !== L.p);
    }
  }

  // ---------- main loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    adapt(now - last);
    last = now;
    state.simTime += dt * state.speed;

    if (state.autoOrbit && !drag) state.camT.az += dt * 0.06 * Math.max(state.speed, 0.2);
    const k = 1 - Math.exp(-dt * 6);
    for (const key of ['az', 'el', 'dist']) state.cam[key] += (state.camT[key] - state.cam[key]) * k;

    resize();
    viewCenter();
    const cb = cameraBasis();
    drawScene(cb);
    drawBloom();
    drawComposite();
    drawLabels(cb);
    pulse.update(cb);
    requestAnimationFrame(frame);
  }

  // ---------- start ----------
  const fromHash = OBJECTS.find(o => '#' + o.key === location.hash);
  switchObject(fromHash || OBJECTS[0], true);
  window.addEventListener('hashchange', () => {
    const o = OBJECTS.find(x => '#' + x.key === location.hash);
    if (o) switchObject(o);
  });
  viewCenter(true);
  requestAnimationFrame(frame);
})();

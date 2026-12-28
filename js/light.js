// Paints the day. The picture waits as a dim underpainting; prayer and work flood it with colour.
(function () {
  const still = document.getElementById('still'), canvas = document.getElementById('canvas');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const FRAG = `precision highp float;
    varying vec2 p; uniform sampler2D tex; uniform vec2 scale, offset, pane; uniform vec3 light[5]; uniform float amb, time, dim; uniform vec3 duo[3]; uniform float lift;
    void main() {
      vec2 uv = offset + p * scale; vec3 c = pow(texture2D(tex, uv).rgb, vec3(2.2)); float E = amb;
      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        vec2 sway = .006 * vec2(sin(time * 1.7 + fi * 2.), cos(time * 1.3 + fi));
        vec2 d = (p - light[i].xy + sway) * pane / min(pane.x, pane.y);
        float flick = 1. + .045 * sin(time * 3.1 + fi * 4.) + .03 * sin(time * 7.3 + fi * 9.);
        E += light[i].z * flick * exp(-dot(d, d) / .13);
      }
      float l = dot(c, vec3(.2126, .7152, .0722)), tone = pow(l, .4545);
      // Waiting: a two-colour print in the painting's own palette. Finished: the real colour, turned up.
      float t = pow(l * lift, .4545);
      vec3 under = mix(mix(duo[0], duo[1], smoothstep(.02, .42, t)), duo[2], smoothstep(.4, 1., t)) * dim;
      vec3 full = mix(vec3(l), c, 1.22) * lift; full = full / (1. + max(0., lift - 1.) * full);
      // The wet edge of the colour follows the painting's own light and dark.
      float wet = smoothstep(.16, .62, E * (.72 + tone * .6));
      c = mix(under, full, wet);
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) / 255.;
      gl_FragColor = vec4(pow(clamp(c, 0., 1.), vec3(.4545)) + grain, 1.);
    }`;
  const cur = { l: [0, 0, 0, 0, 0], amb: 0, dim: .3 }, aim = { l: [0, 0, 0, 0, 0], amb: 0, dim: .3 };
  const hand = { x: .5, y: .5, tx: .5, ty: .5 };
  let gl, U, rank = null, size = [1, 1], tau = 1.5, last = 0, loading = 0, duo = [0, 0, 0, .5, 0, 0, 1, .7, .4];

  const flat = () => document.documentElement.classList.add('flat');
  function setup() {
    gl = canvas.getContext('webgl', { antialias: false, alpha: false }); if (!gl) return flat();
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a; varying vec2 p; void main() { p = vec2(a.x, 1. - a.y); gl_Position = vec4(a * 2. - 1., 0., 1.); }'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl = null; return flat(); }
    gl.useProgram(pr); U = {};
    for (const n of ['scale', 'offset', 'pane', 'light', 'amb', 'time', 'dim', 'duo', 'lift']) U[n] = gl.getUniformLocation(pr, n);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }

  const wait = (img, src) => new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = src; });
  async function show(r) {
    if (rank === r) return; const mine = ++loading;
    const url = 'art/' + r.id + '.jpg'; still.alt = r.painter + ', ' + r.work;
    still.style.objectPosition = r.focus.map(f => f * 100 + '%').join(' ');
    try {
      if (!gl) throw 0;
      // Fetched as bytes so the browser lets WebGL read it wherever the app is hosted.
      const im = new Image(); const blob = URL.createObjectURL(await (await fetch(url)).blob()); await wait(im, blob);
      if (mine !== loading) return;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); size = [im.naturalWidth, im.naturalHeight]; URL.revokeObjectURL(blob);
    } catch (e) { flat(); gl = null; await wait(still, url).catch(() => {}); if (mine !== loading) return; }
    rank = r; duo = [r.colors.bg, r.colors.top, r.colors.glow].flatMap(g => [1, 3, 5].map(i => Math.pow(parseInt(g.substr(i, 2), 16) / 255, 2.2)));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 30) return; const dt = Math.min(.1, (now - last) / 1000); last = now;
    const k = calm.matches ? 1 : 1 - Math.exp(-dt / tau);
    cur.l.forEach((v, i) => cur.l[i] = v + (aim.l[i] - v) * k); cur.amb += (aim.amb - cur.amb) * k; cur.dim += (aim.dim - cur.dim) * k;
    hand.x += (hand.tx - hand.x) * dt * 1.4; hand.y += (hand.ty - hand.y) * dt * 1.4;
    if (!rank) return;
    if (!gl) { still.style.filter = (v => 'grayscale(' + (1 - v).toFixed(2) + ') brightness(' + (.35 + v * .65).toFixed(2) + ')')(Math.min(1, aim.l.slice(0, 4).reduce((a, b) => a + b, 0) * .2 + aim.amb)); return; }
    const dpr = Math.min(devicePixelRatio || 1, 1.75), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr); if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    const pane = w / h, art = size[0] / size[1], sc = pane > art ? [1, art / pane] : [pane / art, 1], off = [(1 - sc[0]) * rank.focus[0], (1 - sc[1]) * rank.focus[1]];
    const L = []; rank.lights.forEach(([x, y], i) => L.push(Math.min(.95, Math.max(.05, (x - off[0]) / sc[0])), Math.min(.95, Math.max(.05, (y - off[1]) / sc[1])), cur.l[i]));
    L.push(hand.x, hand.y, cur.l[4]);
    gl.uniform2fv(U.scale, sc); gl.uniform2fv(U.offset, off); gl.uniform2f(U.pane, w, h); gl.uniform3fv(U.light, L);
    gl.uniform1f(U.amb, cur.amb); gl.uniform1f(U.dim, cur.dim); gl.uniform3fv(U.duo, duo); gl.uniform1f(U.lift, rank.lift || 1.1); gl.uniform1f(U.time, calm.matches ? 0 : now / 1000); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  document.getElementById('painting').addEventListener('pointermove', e => {
    const b = canvas.getBoundingClientRect(); if (!b.width) return; hand.tx = (e.clientX - b.left) / b.width; hand.ty = (e.clientY - b.top) / b.height;
  });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; const r = rank; rank = null; if (r) show(r); });
  setup(); requestAnimationFrame(frame);

  window.RiseLight = {
    show, get rank() { return rank; },
    // lights: [prayer, work, work, work] from 0 to 1. all: how far the whole picture has filled. dim: the underpainting.
    set(lights, all, dim, slow) { for (let i = 0; i < 4; i++) aim.l[i] = lights[i] || 0; aim.l[4] = lights[0] ? .16 : .1; aim.amb = all; aim.dim = dim; tau = slow || .9; }
  };
})();

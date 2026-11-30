/* ==========================================================================
   Calculus 2 — interactive tools and the quick-quiz checker.
   Tools:  <section class="widget" data-cal2="param|polar|surf|projectile|grad|riemann|field">
   Quiz:   <div data-quiz> … built by the chapter pages.
   ========================================================================== */
(function () {
  'use strict';
  var PI = Math.PI, sin = Math.sin, cos = Math.cos, exp = Math.exp, sqrt = Math.sqrt;

  /* ---- helpers ---- */
  function bi(th, en) { return '<span lang="th">' + th + '</span><span lang="en">' + en + '</span>'; }
  function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  function fmt(x, d) {
    if (!isFinite(x)) return '–';
    var s = x.toFixed(d === undefined ? 3 : d);
    return (/^-0\.?0*$/.test(s) ? s.slice(1) : s).replace('-', '−');
  }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function integrate(f, a, b, n) {
    n = n || 400; var h = (b - a) / n, s = f(a) + f(b);
    for (var i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
    return s * h / 3;
  }
  function buttons(names, onpick) {
    var box = document.createElement('div'); box.className = 'w-controls';
    names.forEach(function (n, i) {
      var b = el('<button type="button" class="btn">' + n + '</button>');
      b.setAttribute('aria-pressed', String(i === 0));
      b.onclick = function () {
        Array.prototype.forEach.call(box.children, function (c) { c.setAttribute('aria-pressed', String(c === b)); });
        onpick(i);
      };
      box.appendChild(b);
    });
    return box;
  }
  function slider(label, min, max, step, val, onch, unit) {
    var l = el('<label>' + label + ' <input type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"> <b></b></label>');
    var inp = l.querySelector('input'), b = l.querySelector('b');
    function show() { b.textContent = fmt(+inp.value, step < 1 ? 2 : 0) + (unit || ''); }
    inp.addEventListener('input', function () { show(); onch(+inp.value); });
    show();
    l.set = function (v) { inp.value = v; show(); };
    l.range = function (a, z, v) { inp.min = a; inp.max = z; l.set(v); };
    return l;
  }
  function row() {
    var r = document.createElement('div'); r.className = 'w-controls';
    for (var i = 0; i < arguments.length; i++) r.appendChild(arguments[i]);
    return r;
  }
  function readout() { var r = document.createElement('div'); r.className = 'w-readout'; return r; }
  function ro(list) { return list.map(function (p) { return '<span>' + p[0] + ' = <b>' + p[1] + '</b></span>'; }).join(''); }

  /* canvas with device-pixel scaling and redraw on resize / theme change */
  function canvas(draw, h) {
    var c = document.createElement('canvas'); c.style.height = (h || 340) + 'px'; c.style.touchAction = 'none';
    var ctx = c.getContext('2d');
    function go() {
      var w = c.clientWidth, hh = c.clientHeight; if (!w) return;
      var k = window.devicePixelRatio || 1;
      c.width = Math.round(w * k); c.height = Math.round(hh * k);
      ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, w, hh);
      ctx.lineJoin = 'round'; ctx.font = '13px "IBM Plex Sans Thai", sans-serif';
      draw(ctx, w, hh);
    }
    c.redraw = go;
    window.addEventListener('resize', go);
    document.addEventListener('themechange', function () { setTimeout(go, 0); });
    return c;
  }
  function view(w, h, x0, x1, y0, y1) {
    var k = Math.min(w / (x1 - x0), h / (y1 - y0)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return { k: k, X: function (x) { return w / 2 + (x - cx) * k; }, Y: function (y) { return h / 2 - (y - cy) * k; },
      ix: function (p) { return (p - w / 2) / k + cx; }, iy: function (p) { return (h / 2 - p) / k + cy; } };
  }
  function axes(ctx, v, w, h) {
    ctx.strokeStyle = css('--line-strong'); ctx.lineWidth = 1; ctx.beginPath();
    ctx.moveTo(0, v.Y(0)); ctx.lineTo(w, v.Y(0)); ctx.moveTo(v.X(0), 0); ctx.lineTo(v.X(0), h); ctx.stroke();
    ctx.fillStyle = css('--muted'); ctx.fillText('x', w - 14, v.Y(0) - 6); ctx.fillText('y', v.X(0) + 7, 14);
  }
  function poly(ctx, pts, col, wd, fill) {
    ctx.beginPath(); pts.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (col) { ctx.strokeStyle = col; ctx.lineWidth = wd || 2.5; ctx.stroke(); }
  }
  function dot(ctx, x, y, col, r) { ctx.beginPath(); ctx.arc(x, y, r || 5, 0, 2 * PI); ctx.fillStyle = col; ctx.fill(); }
  function arrow(ctx, x0, y0, x1, y1, col, wd) {
    var a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), s = Math.min(9, L * 0.45);
    ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = wd || 2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - s * 0.6 * cos(a), y1 - s * 0.6 * sin(a)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - s * cos(a - 0.4), y1 - s * sin(a - 0.4)); ctx.lineTo(x1 - s * cos(a + 0.4), y1 - s * sin(a + 0.4));
    ctx.closePath(); ctx.fill();
  }
  function sample(f, a, b, n, v) {
    var p = []; for (var i = 0; i <= n; i++) { var q = f(a + (b - a) * i / n); p.push([v.X(q[0]), v.Y(q[1])]); } return p;
  }
  function drag(c, fn) {
    var on = false;
    function ev(e) { var r = c.getBoundingClientRect(); fn(e.clientX - r.left, e.clientY - r.top, r.width, r.height); }
    c.addEventListener('pointerdown', function (e) { on = true; c.setPointerCapture(e.pointerId); ev(e); });
    c.addEventListener('pointermove', function (e) { if (on) ev(e); });
    c.addEventListener('pointerup', function () { on = false; });
    c.addEventListener('pointercancel', function () { on = false; });
  }

  var W = {};

  /* ---- parametric curves ---- */
  W.param = function (body) {
    var C = [
      ['Cycloid', function (t) { return [t - sin(t), 1 - cos(t)]; }, 4 * PI, [-1, 13.5, -1.5, 3.5]],
      ['Astroid', function (t) { return [Math.pow(cos(t), 3), Math.pow(sin(t), 3)]; }, 2 * PI, [-1.3, 1.3, -1.3, 1.3]],
      ['Ellipse', function (t) { return [3 * cos(t), 2 * sin(t)]; }, 2 * PI, [-3.6, 3.6, -2.6, 2.6]],
      ['Lissajous', function (t) { return [2 * sin(2 * t), 2 * sin(3 * t)]; }, 2 * PI, [-2.6, 2.6, -2.4, 2.4]],
      ['x = t², y = t + 1', function (t) { var u = t - 3; return [u * u, u + 1]; }, 6, [-1, 10, -3, 5]]
    ], k = 0, t = 1.6, out = readout();
    function d(f, t) { var h = 1e-4, a = f(t - h), b = f(t + h); return [(b[0] - a[0]) / (2 * h), (b[1] - a[1]) / (2 * h)]; }
    var cv = canvas(function (ctx, w, h) {
      var c = C[k], v = view(w, h, c[3][0], c[3][1], c[3][2], c[3][3]), f = c[1], p = f(t), q = d(f, t), m = Math.hypot(q[0], q[1]);
      axes(ctx, v, w, h);
      poly(ctx, sample(f, 0, c[2], 500, v), css('--line-strong'), 2);
      poly(ctx, sample(f, 0, t, 400, v), css('--la'), 3);
      if (m > 1e-3) {
        var L = 90 / v.k;
        ctx.setLineDash([5, 4]);
        poly(ctx, [[v.X(p[0] - L * q[0] / m), v.Y(p[1] - L * q[1] / m)], [v.X(p[0] + L * q[0] / m), v.Y(p[1] + L * q[1] / m)]], css('--ode'), 1.5);
        ctx.setLineDash([]);
        arrow(ctx, v.X(p[0]), v.Y(p[1]), v.X(p[0]) + 55 * q[0] / m, v.Y(p[1]) - 55 * q[1] / m, css('--fa'), 2.5);
      }
      dot(ctx, v.X(p[0]), v.Y(p[1]), css('--fa'), 6);
      var len = integrate(function (s) { var e = d(f, s); return Math.hypot(e[0], e[1]); }, 0, t, 400);
      out.innerHTML = ro([['(x, y)', '(' + fmt(p[0], 2) + ', ' + fmt(p[1], 2) + ')'], ['dx/dt', fmt(q[0], 2)], ['dy/dt', fmt(q[1], 2)],
        ['dy/dx', Math.abs(q[0]) < 1e-3 ? (Math.abs(q[1]) < 1e-3 ? '–' : '±∞') : fmt(q[1] / q[0], 3)], [bi('ความยาวจาก 0 ถึง t', 'length from 0 to t'), fmt(len, 3)]]);
    });
    var s = slider('t', 0, 4 * PI, 0.01, t, function (x) { t = x; cv.redraw(); });
    body.appendChild(buttons(C.map(function (c) { return c[0]; }), function (i) { k = i; t = Math.min(t, C[k][2]); s.range(0, C[k][2], t); cv.redraw(); }));
    body.appendChild(row(s)); body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ---- polar plotter ---- */
  W.polar = function (body) {
    var C = [
      ['r = 1 − cos θ', function (t) { return 1 - cos(t); }, 2 * PI],
      ['r = 2(1 + cos θ)', function (t) { return 2 * (1 + cos(t)); }, 2 * PI],
      ['r = cos 2θ', function (t) { return cos(2 * t); }, 2 * PI],
      ['r = sin 3θ', function (t) { return sin(3 * t); }, PI],
      ['r = 1 + 2 cos θ', function (t) { return 1 + 2 * cos(t); }, 2 * PI],
      ['r = 4 sin θ', function (t) { return 4 * sin(t); }, PI],
      ['r = θ/2', function (t) { return t / 2; }, 4 * PI]
    ], k = 0, t = 2 * PI, out = readout();
    var cv = canvas(function (ctx, w, h) {
      var f = C[k][1], T = C[k][2], i, q = function (a) { return [f(a) * cos(a), f(a) * sin(a)]; };
      var x0 = 0, x1 = 0, y0 = 0, y1 = 0;
      for (i = 0; i <= 200; i++) { var p = q(T * i / 200); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      var mg = 0.15 * Math.max(x1 - x0, y1 - y0), v = view(w, h, x0 - mg, x1 + mg, y0 - mg, y1 + mg);
      axes(ctx, v, w, h);
      var pts = sample(q, 0, t, 500, v); pts.push([v.X(0), v.Y(0)]);
      ctx.globalAlpha = 0.75; poly(ctx, [[v.X(0), v.Y(0)]].concat(pts), null, 0, css('--fa-soft')); ctx.globalAlpha = 1;
      poly(ctx, sample(q, 0, T, 600, v), css('--line-strong'), 2);
      poly(ctx, sample(q, 0, t, 500, v), css('--la'), 3);
      var e = q(t), R = Math.hypot(w, h);
      ctx.setLineDash([4, 5]); poly(ctx, [[v.X(0), v.Y(0)], [v.X(0) + R * cos(t), v.Y(0) - R * sin(t)]], css('--muted'), 1); ctx.setLineDash([]);
      poly(ctx, [[v.X(0), v.Y(0)], [v.X(e[0]), v.Y(e[1])]], css('--ode'), 2); dot(ctx, v.X(e[0]), v.Y(e[1]), css('--fa'), 6);
      var A = integrate(function (a) { return f(a) * f(a) / 2; }, 0, t, 600);
      var L = integrate(function (a) { var g = (f(a + 1e-4) - f(a - 1e-4)) / 2e-4; return Math.hypot(f(a), g); }, 0, t, 600);
      out.innerHTML = ro([['θ', fmt(t / PI, 3) + 'π'], ['r', fmt(f(t), 3)], ['½∫r² dθ', fmt(A, 4)], [bi('ความยาว', 'length'), fmt(L, 4)]]) +
        (f(t) < -1e-6 ? '<span>' + bi('r ติดลบ → จุดอยู่ตรงข้ามรังสี', 'r is negative → the point is on the opposite ray') + '</span>' : '');
    }, 380);
    var s = slider('θ', 0, 2 * PI, 0.01, t, function (x) { t = x; cv.redraw(); });
    body.appendChild(buttons(C.map(function (c) { return c[0]; }), function (i) { k = i; t = C[k][2]; s.range(0, t, t); cv.redraw(); }));
    body.appendChild(row(s)); body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ---- 3-D surfaces ---- */
  var G = function (f, r) { return { f: function (u, v) { var x = -r + 2 * r * u, y = -r + 2 * r * v; return [x, y, f(x, y)]; }, n: 30, m: 30 }; };
  var ROT = function (rad, z, u0, u1) { return { f: function (u, v) { var s = u0 + (u1 - u0) * u, a = 2 * PI * v; return [rad(s) * cos(a), rad(s) * sin(a), z(s)]; }, n: 22, m: 40 }; };
  var SETS = {
    quad: [
      [bi('ทรงรี', 'Ellipsoid'), [ROT(function (s) { return 1.3 * sin(s); }, function (s) { return 1.8 * cos(s); }, 0, PI)], 'x²/a² + y²/b² + z²/c² = 1'],
      [bi('พาราโบลอยด์', 'Elliptical paraboloid'), [ROT(function (s) { return s; }, function (s) { return s * s - 1.5; }, 0, 1.75)], 'z/c = x²/a² + y²/b²'],
      [bi('กรวย', 'Cone'), [ROT(function (s) { return s; }, function (s) { return s; }, -1.6, 1.6)], 'z²/c² = x²/a² + y²/b²'],
      [bi('ไฮเพอร์โบลอยด์ 1 ชั้น', 'One sheet'), [ROT(function (s) { return 0.8 * Math.cosh(s); }, function (s) { return 1.1 * Math.sinh(s); }, -1.2, 1.2)], 'x²/a² + y²/b² − z²/c² = 1'],
      [bi('ไฮเพอร์โบลอยด์ 2 ชั้น', 'Two sheets'), [ROT(function (s) { return Math.sinh(s); }, function (s) { return 0.7 * Math.cosh(s); }, 0, 1.3), ROT(function (s) { return Math.sinh(s); }, function (s) { return -0.7 * Math.cosh(s); }, 0, 1.3)], 'z²/c² − x²/a² − y²/b² = 1'],
      [bi('อานม้า', 'Saddle'), [G(function (x, y) { return 0.7 * (y * y - x * x); }, 1.5)], 'z/c = y²/b² − x²/a²'],
      [bi('ทรงกระบอก y = x²', 'Cylinder y = x²'), [{ f: function (u, v) { var x = -1.4 + 2.8 * u; return [x, x * x - 1, -1.4 + 2.8 * v]; }, n: 26, m: 12 }], 'y = x²']
    ],
    graph: [
      ['4 − x² − y²', [G(function (x, y) { return 1.5 - (x * x + y * y) * 0.65; }, 1.5)], 'z = 4 − x² − y²'],
      ['sin x + 2 sin y', [G(function (x, y) { return 0.4 * (sin(2.6 * x) + 2 * sin(2.6 * y)); }, 1.7)], 'z = sin x + 2 sin y'],
      ['(4x² + y²)e^(−x²−y²)', [G(function (x, y) { var a = 1.5 * x, b = 1.5 * y; return 1.3 * (4 * a * a + b * b) * exp(-a * a - b * b) - 1; }, 1.7)], 'z = (4x² + y²)e^(−x²−y²)'],
      ['2xy/(x² + y²)', [{ f: function (u, v) { var r = 0.02 + 1.7 * u, a = 2 * PI * v; return [r * cos(a), r * sin(a), sin(2 * a)]; }, n: 14, m: 60 }], 'z = 2xy/(x² + y²) — ' + bi('ไม่มีลิมิตที่จุดกำเนิด', 'no limit at the origin')]
    ],
    extreme: [
      [bi('ต่ำสุด', 'Minimum'), [G(function (x, y) { return 0.65 * (x * x + y * y) - 1.3; }, 1.5)], 'z = x² + y²  (D > 0, fxx > 0)'],
      [bi('สูงสุด', 'Maximum'), [G(function (x, y) { return 1.3 - 0.65 * (x * x + y * y); }, 1.5)], 'z = −x² − y²  (D > 0, fxx < 0)'],
      [bi('อานม้า', 'Saddle'), [G(function (x, y) { return 0.65 * (y * y - x * x); }, 1.5)], 'z = y² − x²  (D < 0)'],
      ['10xy e^(−x²−y²)', [G(function (x, y) { var a = 1.4 * x, b = 1.4 * y; return 6 * a * b * exp(-a * a - b * b); }, 1.8)], 'z = 10xy e^(−x²−y²): 2 max, 2 min, 1 saddle'],
      [bi('อานลิง', 'Monkey saddle'), [G(function (x, y) { return 0.35 * (x * x * x - 3 * x * y * y); }, 1.4)], 'z = x³ − 3xy²  (D = 0)']
    ]
  };
  function project(p, az, elv) {
    var ca = cos(az), sa = sin(az), ce = cos(elv), se = sin(elv);
    var X = -p[0] * sa + p[1] * ca, D = p[0] * ca + p[1] * sa;
    return [X, p[2] * ce - D * se, D * ce + p[2] * se];
  }
  function shade(t, dark) { /* t 0..1: low blue → high orange */
    t = Math.max(0, Math.min(1, t));
    var a = dark ? [60, 84, 170] : [96, 124, 214], b = dark ? [70, 170, 136] : [120, 196, 168], c = dark ? [220, 140, 80] : [232, 160, 98];
    var u = t < 0.5 ? a : b, v = t < 0.5 ? b : c, s = t < 0.5 ? t * 2 : t * 2 - 1;
    return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(u[i] + (v[i] - u[i]) * s); }).join(',') + ')';
  }
  function isDark() { return window.LAODE && window.LAODE.currentTheme() === 'dark'; }
  function draw3(ctx, w, h, quads, az, elv, scale, lab) {
    var P = function (p) { var q = project(p, az, elv); return [w / 2 + q[0] * scale, h / 2 - q[1] * scale, q[2]]; };
    quads.forEach(function (q) { q.s = q.p.map(P); q.d = q.s.reduce(function (a, b) { return a + b[2]; }, 0) / q.s.length; });
    quads.sort(function (a, b) { return a.d - b.d; });
    var L = lab || 2.1, names = ['x', 'y', 'z'];
    [[L, 0, 0], [0, L, 0], [0, 0, L]].forEach(function (a, i) {
      var o = P([0, 0, 0]), e = P(a); arrow(ctx, o[0], o[1], e[0], e[1], css('--muted'), 1.3);
      ctx.fillStyle = css('--muted'); ctx.fillText(names[i], e[0] + 5, e[1] - 4);
    });
    var line = isDark() ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.55)';
    quads.forEach(function (q) { ctx.globalAlpha = q.a || 0.9; poly(ctx, q.s.concat([q.s[0]]), q.line || line, 0.7, q.c); });
    ctx.globalAlpha = 1;
  }
  function rotator(cv, st) {
    var last = null;
    cv.style.cursor = 'grab';
    cv.addEventListener('pointerdown', function (e) { last = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) {
      if (!last) return;
      st.az -= (e.clientX - last[0]) * 0.01; st.el = Math.max(-1.45, Math.min(1.45, st.el + (e.clientY - last[1]) * 0.01));
      last = [e.clientX, e.clientY]; cv.redraw();
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { last = null; }); });
  }
  W.surf = function (body, root) {
    var S = SETS[root.getAttribute('data-set') || 'quad'], k = 0, st = { az: 0.7, el: 0.45 }, out = readout();
    var cv = canvas(function (ctx, w, h) {
      var quads = [], dark = isDark(), lo = 1e9, hi = -1e9, all = [];
      S[k][1].forEach(function (s) {
        var g = []; for (var i = 0; i <= s.n; i++) { g.push([]); for (var j = 0; j <= s.m; j++) { var p = s.f(i / s.n, j / s.m); g[i].push(p); lo = Math.min(lo, p[2]); hi = Math.max(hi, p[2]); } }
        all.push([s, g]);
      });
      all.forEach(function (x) {
        var s = x[0], g = x[1];
        for (var i = 0; i < s.n; i++) for (var j = 0; j < s.m; j++) {
          var p = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]], z = (p[0][2] + p[1][2] + p[2][2] + p[3][2]) / 4;
          quads.push({ p: p, c: shade((z - lo) / (hi - lo || 1), dark) });
        }
      });
      draw3(ctx, w, h, quads, st.az, st.el, Math.min(w, h) / 5.4, 2.4);
      out.innerHTML = '<span><b>' + S[k][2] + '</b></span>';
    }, 360);
    rotator(cv, st);
    body.appendChild(buttons(S.map(function (s) { return s[0]; }), function (i) { k = i; cv.redraw(); }));
    body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ---- projectile ---- */
  W.projectile = function (body) {
    var v0 = 40, al = 45, y0 = 0, g = 9.8, out = readout();
    var cv = canvas(function (ctx, w, h) {
      var a = al * PI / 180, vx = v0 * cos(a), vy = v0 * sin(a), T = (vy + sqrt(vy * vy + 2 * g * y0)) / g, R = vx * T, H = y0 + vy * vy / (2 * g);
      var k = Math.min((w - 60) / Math.max(R, 20), (h - 60) / Math.max(H, 10)), X = function (x) { return 34 + x * k; }, Y = function (y) { return h - 28 - y * k; };
      poly(ctx, [[0, Y(0)], [w, Y(0)]], css('--line-strong'), 1.5); poly(ctx, [[X(0), h], [X(0), 0]], css('--line-strong'), 1);
      var p = []; for (var i = 0; i <= 120; i++) { var t = T * i / 120; p.push([X(vx * t), Y(y0 + vy * t - g * t * t / 2)]); }
      poly(ctx, p, css('--la'), 3);
      arrow(ctx, X(0), Y(y0), X(0) + 60 * cos(a), Y(y0) - 60 * sin(a), css('--fa'), 2.5);
      dot(ctx, X(vx * vy / g), Y(H), css('--ode')); dot(ctx, X(R), Y(0), css('--fa'));
      out.innerHTML = ro([[bi('สูงสุด', 'max height'), fmt(H, 1) + ' m'], [bi('เวลาบิน', 'flight time'), fmt(T, 2) + ' s'], [bi('ระยะ', 'range'), fmt(R, 1) + ' m'], [bi('เวลาที่สูงสุด', 'time to peak'), fmt(vy / g, 2) + ' s']]);
    }, 300);
    body.appendChild(row(slider('v₀', 5, 100, 1, v0, function (x) { v0 = x; cv.redraw(); }, ' m/s'), slider('α', 0, 90, 1, al, function (x) { al = x; cv.redraw(); }, '°'), slider('y₀', 0, 50, 1, y0, function (x) { y0 = x; cv.redraw(); }, ' m')));
    body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ---- gradient on a contour map ---- */
  W.grad = function (body) {
    var F = [
      ['x²/2 + y²/2', function (x, y) { return (x * x + y * y) / 2; }],
      ['x²/4 + y²', function (x, y) { return x * x / 4 + y * y; }],
      ['x² − y²', function (x, y) { return x * x - y * y; }],
      ['sin x cos y', function (x, y) { return sin(x) * cos(y); }],
      ['xy', function (x, y) { return x * y; }]
    ], k = 0, P = [1, 1], ang = 30, out = readout(), V;
    var cv = canvas(function (ctx, w, h) {
      var f = F[k][1], v = V = view(w, h, -3.4, 3.4, -2.6, 2.6), n = 110, m = 84, i, j, lo = 1e9, hi = -1e9, g = [];
      for (i = 0; i <= n; i++) { g.push([]); for (j = 0; j <= m; j++) { var z = f(v.ix(w * i / n), v.iy(h * j / m)); g[i].push(z); lo = Math.min(lo, z); hi = Math.max(hi, z); } }
      var dark = isDark(); ctx.globalAlpha = 0.28;
      for (i = 0; i < n; i++) for (j = 0; j < m; j++) { ctx.fillStyle = shade((g[i][j] - lo) / (hi - lo), dark); var px = Math.floor(w * i / n), py = Math.floor(h * j / m); ctx.fillRect(px, py, Math.floor(w * (i + 1) / n) - px, Math.floor(h * (j + 1) / m) - py); }
      ctx.globalAlpha = 1;
      function contour(c, col, wd) { /* marching squares */
        ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath();
        for (var i = 0; i < n; i++) for (var j = 0; j < m; j++) {
          var q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], pts = [];
          for (var e = 0; e < 4; e++) {
            var a = q[e], b = q[(e + 1) % 4], za = g[a[0]][a[1]] - c, zb = g[b[0]][b[1]] - c;
            if ((za < 0) !== (zb < 0)) { var s = za / (za - zb); pts.push([(a[0] + s * (b[0] - a[0])) * w / n, (a[1] + s * (b[1] - a[1])) * h / m]); }
          }
          for (e = 0; e + 1 < pts.length; e += 2) { ctx.moveTo(pts[e][0], pts[e][1]); ctx.lineTo(pts[e + 1][0], pts[e + 1][1]); }
        }
        ctx.stroke();
      }
      for (i = 1; i < 14; i++) contour(lo + (hi - lo) * i / 14, css('--line-strong'), 1);
      axes(ctx, v, w, h); contour(f(P[0], P[1]), css('--ode'), 2.5);
      var e = 1e-4, gx = (f(P[0] + e, P[1]) - f(P[0] - e, P[1])) / (2 * e), gy = (f(P[0], P[1] + e) - f(P[0], P[1] - e)) / (2 * e);
      var a = ang * PI / 180, D = gx * cos(a) + gy * sin(a), X = v.X(P[0]), Y = v.Y(P[1]);
      arrow(ctx, X, Y, X + gx * 45, Y - gy * 45, css('--fa'), 3); arrow(ctx, X, Y, X + 60 * cos(a), Y - 60 * sin(a), css('--la'), 3);
      dot(ctx, X, Y, css('--ink'), 6);
      ctx.fillStyle = css('--fa'); ctx.fillText('∇f', X + gx * 45 + 8, Y - gy * 45); ctx.fillStyle = css('--la'); ctx.fillText('u', X + 60 * cos(a) + 8, Y - 60 * sin(a));
      out.innerHTML = ro([['P', '(' + fmt(P[0], 2) + ', ' + fmt(P[1], 2) + ')'], ['∇f', '⟨' + fmt(gx, 2) + ', ' + fmt(gy, 2) + '⟩'], ['|∇f|', fmt(Math.hypot(gx, gy), 3)], ['D<sub>u</sub>f = ∇f·u', fmt(D, 3)]]);
    }, 380);
    drag(cv, function (x, y) { P = [V.ix(x), V.iy(y)]; cv.redraw(); });
    body.appendChild(buttons(F.map(function (c) { return c[0]; }), function (i) { k = i; cv.redraw(); }));
    body.appendChild(row(slider(bi('ทิศของ u', 'direction of u'), 0, 360, 1, ang, function (x) { ang = x; cv.redraw(); }, '°')));
    body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ---- Riemann boxes ---- */
  W.riemann = function (body) {
    var F = [
      ['4 − x − y', function (x, y) { return 4 - x - y; }, [0, 2, 0, 1], 5],
      ['16 − x² − y²', function (x, y) { return 16 - x * x - y * y; }, [0, 2, 0, 2], 160 / 3],
      ['10 + x² + 3y²', function (x, y) { return 10 + x * x + 3 * y * y; }, [0, 1, 0, 2], 86 / 3],
      ['x² + y²', function (x, y) { return x * x + y * y; }, [-1, 1, -1, 1], 8 / 3]
    ], k = 0, n = 4, st = { az: 0.65, el: 0.5 }, out = readout();
    var cv = canvas(function (ctx, w, h) {
      var f = F[k][1], R = F[k][2], dx = (R[1] - R[0]) / n, dy = (R[3] - R[2]) / n, hi = 0, S = 0, quads = [], i, j, z = [], dark = isDark();
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) { var t = f(R[0] + (i + 0.5) * dx, R[2] + (j + 0.5) * dy); z.push(t); hi = Math.max(hi, t); S += t * dx * dy; }
      var sc = 2.6 / Math.max(R[1] - R[0], R[3] - R[2]), cx = (R[0] + R[1]) / 2, cy = (R[2] + R[3]) / 2, sz = 2.1 / hi;
      var Q = function (x, y, zz) { return [(x - cx) * sc, (y - cy) * sc, zz * sz - 1]; };
      var base = dark ? 'rgba(0,0,0,.5)' : 'rgba(60,50,40,.35)';
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
        var x = R[0] + i * dx, y = R[2] + j * dy, a = x + dx, b = y + dy, t2 = z[i * n + j], c = shade(t2 / hi, dark);
        [[[x, y, t2], [a, y, t2], [a, b, t2], [x, b, t2]], [[x, y, 0], [a, y, 0], [a, y, t2], [x, y, t2]], [[a, y, 0], [a, b, 0], [a, b, t2], [a, y, t2]], [[a, b, 0], [x, b, 0], [x, b, t2], [a, b, t2]], [[x, b, 0], [x, y, 0], [x, y, t2], [x, b, t2]]]
          .forEach(function (q) { quads.push({ p: q.map(function (p) { return Q(p[0], p[1], p[2]); }), c: c, a: 0.95, line: base }); });
      }
      draw3(ctx, w, h, quads, st.az, st.el, Math.min(w, h) / 4.6, 2);
      out.innerHTML = ro([[bi('จำนวนแท่ง', 'boxes'), n * n], [bi('ผลรวมรีมันน์', 'Riemann sum'), fmt(S, 4)], [bi('ค่าจริง', 'exact'), fmt(F[k][3], 4)], [bi('ผิดพลาด', 'error'), fmt(S - F[k][3], 4)]]);
    }, 360);
    rotator(cv, st);
    body.appendChild(buttons(F.map(function (c) { return c[0]; }), function (i) { k = i; cv.redraw(); }));
    body.appendChild(row(slider('n', 1, 20, 1, n, function (x) { n = x; cv.redraw(); })));
    body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ---- vector field: circulation, flux, Green ---- */
  W.field = function (body, root) {
    var green = root.hasAttribute('data-green');
    var F = [
      ['x i + y j', function (x, y) { return [x, y]; }, function () { return 0; }, function () { return 2; }],
      ['−y i + x j', function (x, y) { return [-y, x]; }, function () { return 2; }, function () { return 0; }],
      ['(x − y) i + x j', function (x, y) { return [x - y, x]; }, function () { return 2; }, function () { return 1; }],
      ['y i', function (x, y) { return [y, 0]; }, function () { return -1; }, function () { return 0; }],
      ['xy i + x² j', function (x, y) { return [x * y, x * x]; }, function (x) { return x; }, function (x, y) { return y; }],
      ['(−y i + x j)/(x² + y²)', function (x, y) { var r = x * x + y * y + 1e-9; return [-y / r, x / r]; }, function () { return 0; }, function () { return 0; }]
    ], k = 2, C = [0, 0], r = 1, out = readout(), V;
    var cv = canvas(function (ctx, w, h) {
      var f = F[k][1], v = V = view(w, h, -3.2, 3.2, -2.4, 2.4), mx = 0, A = [], step = 0.42, i, j;
      axes(ctx, v, w, h);
      for (i = -9; i <= 9; i++) for (j = -6; j <= 6; j++) { var x = i * step, y = j * step; if (k === 5 && !i && !j) continue; var q = f(x, y), L = Math.hypot(q[0], q[1]); A.push([x, y, q, L]); mx = Math.max(mx, L); }
      A.forEach(function (a) { if (a[3] < 1e-6) return; var s = (0.12 + 0.28 * Math.min(1, a[3] / mx)) * v.k / a[3]; arrow(ctx, v.X(a[0]), v.Y(a[1]), v.X(a[0]) + a[2][0] * s, v.Y(a[1]) - a[2][1] * s, css('--muted'), 1.2); });
      ctx.beginPath(); ctx.arc(v.X(C[0]), v.Y(C[1]), r * v.k, 0, 2 * PI); ctx.globalAlpha = 0.35; ctx.fillStyle = css('--fa-soft'); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = css('--la'); ctx.lineWidth = 3; ctx.stroke();
      arrow(ctx, v.X(C[0] + r) + 1, v.Y(C[1]) + 6, v.X(C[0] + r), v.Y(C[1]) - 8, css('--la'), 3); dot(ctx, v.X(C[0]), v.Y(C[1]), css('--fa'), 5);
      var circ = integrate(function (t) { var q = f(C[0] + r * cos(t), C[1] + r * sin(t)); return r * (-q[0] * sin(t) + q[1] * cos(t)); }, 0, 2 * PI, 720);
      var flux = integrate(function (t) { var q = f(C[0] + r * cos(t), C[1] + r * sin(t)); return r * (q[0] * cos(t) + q[1] * sin(t)); }, 0, 2 * PI, 720);
      function dbl(g) { return integrate(function (s) { return integrate(function (t) { return g(C[0] + s * cos(t), C[1] + s * sin(t)) * s; }, 0, 2 * PI, 48); }, 0, r, 40); }
      var list = [['∮F·T ds', fmt(circ, 3)], ['∮F·n ds', fmt(flux, 3)]];
      if (green) { list.splice(1, 0, ['∬curl dA', fmt(dbl(F[k][2]), 3)]); list.push(['∬div dA', fmt(dbl(F[k][3]), 3)]); }
      out.innerHTML = ro(list) + (green && k === 5 && Math.hypot(C[0], C[1]) < r ? '<span>' + bi('วงกลมล้อมจุดกำเนิดที่สนามไม่นิยาม จึงใช้ทฤษฎีบทของกรีนไม่ได้', 'The circle surrounds the origin, where F is undefined, so Green’s theorem does not apply') + '</span>' : '');
    }, 380);
    drag(cv, function (x, y) { C = [Math.round(V.ix(x) * 20) / 20, Math.round(V.iy(y) * 20) / 20]; cv.redraw(); });
    var bt = buttons(F.map(function (c) { return c[0]; }), function (i) { k = i; cv.redraw(); });
    Array.prototype.forEach.call(bt.children, function (b, i) { b.setAttribute('aria-pressed', String(i === k)); });
    body.appendChild(bt);
    body.appendChild(row(slider(bi('รัศมี', 'radius'), 0.2, 2, 0.05, r, function (x) { r = x; cv.redraw(); }), el('<span class="small muted">' + bi('ลากวงกลมเพื่อย้าย (เดินทวนเข็ม)', 'Drag to move the circle (counterclockwise)') + '</span>')));
    body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ---- quiz ---- */
  function initQuiz(box) {
    var qs = box.querySelectorAll('.quiz-q'), done = 0, right = 0, score = box.querySelector('.quiz-score');
    Array.prototype.forEach.call(qs, function (q) {
      var ops = q.querySelectorAll('.quiz-op'), fb = q.querySelector('.quiz-fb'), why = q.querySelector('.quiz-why'), over = false;
      Array.prototype.forEach.call(ops, function (b) {
        b.addEventListener('click', function () {
          if (over) return; over = true; done++;
          var ok = b.getAttribute('data-ok') === '1'; if (ok) right++;
          Array.prototype.forEach.call(ops, function (o) { o.disabled = true; if (o.getAttribute('data-ok') === '1') o.classList.add('right'); });
          if (!ok) b.classList.add('wrong');
          fb.className = 'quiz-fb ' + (ok ? 'ok' : 'no');
          fb.innerHTML = ok ? bi('✓ ถูกต้อง', '✓ Correct') : bi('✗ ยังไม่ถูก — คำตอบที่ถูกแสดงเป็นสีเขียว', '✗ Not quite — the correct answer is in green');
          why.hidden = false;
          score.innerHTML = bi('คะแนน ', 'Score ') + right + ' / ' + qs.length + (done < qs.length ? '' : ' ');
          if (done === qs.length) {
            var again = el('<button type="button" class="btn">' + bi('ทำใหม่', 'Try again') + '</button>');
            again.onclick = function () { box.dispatchEvent(new Event('quizreset')); };
            score.appendChild(again);
          }
        });
      });
      box.addEventListener('quizreset', function () {
        over = false; done = right = 0; score.innerHTML = ''; fb.innerHTML = ''; why.hidden = true;
        Array.prototype.forEach.call(ops, function (o) { o.disabled = false; o.classList.remove('right', 'wrong'); });
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    Array.prototype.forEach.call(document.querySelectorAll('[data-cal2]'), function (root) {
      var fn = W[root.getAttribute('data-cal2')]; if (fn) fn(root.querySelector('.w-body'), root);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-quiz]'), initQuiz);
  });
})();

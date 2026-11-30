/* ==========================================================================
   Linear Algebra & ODE — interactive widgets (canvas based, no libraries)
   Each widget is a <section class="widget" data-widget="..."> in the page:
     transform2d  2×2 matrix acting on the plane (optional eigenvectors)
     fourier      partial sums of the square-wave Fourier series
     pulse        rectangular pulse and its Fourier transform
     lsq          least-squares fit with residual / total squares
   ========================================================================== */
(function () {
  'use strict';

  function css(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }
  function palette() {
    return {
      bg: css('--bg'), ink: css('--ink'), ink2: css('--ink-2'), muted: css('--muted'),
      line: css('--line'), lineStrong: css('--line-strong'),
      la: css('--la'), fa: css('--fa'), ode: css('--ode'), key: css('--key'),
      laSoft: css('--la-soft'), faSoft: css('--fa-soft'), odeSoft: css('--ode-soft')
    };
  }
  function bi(th, en) {
    return '<span lang="th">' + th + '</span><span lang="en">' + en + '</span>';
  }
  function fmt(x, d) {
    if (!isFinite(x)) return '—';
    var s = x.toFixed(d === undefined ? 3 : d);
    s = s.replace(/\.?0+$/, '');
    return s === '-0' ? '0' : s;
  }

  /* Canvas that follows its CSS size and device pixel ratio, redraws on theme change. */
  function makeCanvas(canvas, draw) {
    var ctx = canvas.getContext('2d');
    var state = { w: 0, h: 0 };
    function resize() {
      var r = canvas.getBoundingClientRect();
      var dpr = window.devicePixelRatio || 1;
      state.w = Math.max(1, r.width);
      state.h = Math.max(1, r.height);
      canvas.width = Math.round(state.w * dpr);
      canvas.height = Math.round(state.h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      redraw();
    }
    function redraw() {
      ctx.clearRect(0, 0, state.w, state.h);
      draw(ctx, state.w, state.h, palette());
    }
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);
    document.addEventListener('themechange', redraw);
    resize();
    return redraw;
  }

  /* Map world coords to a pixel rectangle. */
  function viewport(x0, x1, y0, y1, px, py, pw, ph) {
    return {
      X: function (x) { return px + (x - x0) / (x1 - x0) * pw; },
      Y: function (y) { return py + (y1 - y) / (y1 - y0) * ph; },
      x0: x0, x1: x1, y0: y0, y1: y1, px: px, py: py, pw: pw, ph: ph
    };
  }

  function drawAxes(ctx, v, p, opts) {
    opts = opts || {};
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.line;
    var step = opts.step || 1;
    if (opts.grid !== false) {
      for (var gx = Math.ceil(v.x0 / step) * step; gx <= v.x1; gx += step) {
        ctx.beginPath(); ctx.moveTo(v.X(gx), v.py); ctx.lineTo(v.X(gx), v.py + v.ph); ctx.stroke();
      }
      var ystep = opts.ystep || step;
      for (var gy = Math.ceil(v.y0 / ystep) * ystep; gy <= v.y1; gy += ystep) {
        ctx.beginPath(); ctx.moveTo(v.px, v.Y(gy)); ctx.lineTo(v.px + v.pw, v.Y(gy)); ctx.stroke();
      }
    }
    ctx.strokeStyle = p.muted;
    ctx.lineWidth = 1.3;
    if (v.y0 <= 0 && v.y1 >= 0) { ctx.beginPath(); ctx.moveTo(v.px, v.Y(0)); ctx.lineTo(v.px + v.pw, v.Y(0)); ctx.stroke(); }
    if (v.x0 <= 0 && v.x1 >= 0) { ctx.beginPath(); ctx.moveTo(v.X(0), v.py); ctx.lineTo(v.X(0), v.py + v.ph); ctx.stroke(); }
    ctx.restore();
  }

  function arrow(ctx, x1, y1, x2, y2, color, width) {
    var ang = Math.atan2(y2 - y1, x2 - x1);
    var len = Math.hypot(x2 - x1, y2 - y1);
    var head = Math.min(12, len * 0.35);
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width || 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(ang) * head * 0.6, y2 - Math.sin(ang) * head * 0.6); ctx.stroke();
    if (len > 2) {
      ctx.beginPath(); ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(ang - 0.4), y2 - head * Math.sin(ang - 0.4));
      ctx.lineTo(x2 - head * Math.cos(ang + 0.4), y2 - head * Math.sin(ang + 0.4));
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function label(ctx, text, x, y, color, align) {
    ctx.save();
    ctx.font = '600 14px ' + css('--font');
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function plotFn(ctx, v, f, color, width, from, to) {
    var a = from === undefined ? v.x0 : from, b = to === undefined ? v.x1 : to;
    var n = Math.max(200, Math.round(v.pw * 1.5));
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = width || 2; ctx.lineJoin = 'round';
    ctx.beginPath();
    var started = false;
    for (var i = 0; i <= n; i++) {
      var x = a + (b - a) * i / n, y = f(x);
      if (!isFinite(y)) { started = false; continue; }
      var X = v.X(x), Y = v.Y(y);
      if (!started) { ctx.moveTo(X, Y); started = true; } else ctx.lineTo(X, Y);
    }
    ctx.stroke();
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* transform2d                                                          */
  /* ------------------------------------------------------------------ */
  function initTransform(root) {
    var inputs = {};
    root.querySelectorAll('input[data-m]').forEach(function (el) { inputs[el.getAttribute('data-m')] = el; });
    var canvas = root.querySelector('canvas');
    var out = root.querySelector('[data-out]');
    var showEigen = root.getAttribute('data-eigen') === 'true';

    function M() {
      function g(k) { var v = parseFloat(inputs[k].value); return isFinite(v) ? v : 0; }
      return { a: g('a'), b: g('b'), c: g('c'), d: g('d') };
    }

    function eigen(m) {
      var tr = m.a + m.d, det = m.a * m.d - m.b * m.c, disc = tr * tr - 4 * det;
      if (disc < -1e-12) return { real: false, tr: tr, det: det };
      var s = Math.sqrt(Math.max(0, disc));
      var ls = [(tr + s) / 2, (tr - s) / 2];
      var vecs = ls.map(function (l) {
        var v;
        if (Math.abs(m.b) > 1e-9) v = [m.b, l - m.a];
        else if (Math.abs(m.c) > 1e-9) v = [l - m.d, m.c];
        else v = null;
        return v;
      });
      if (!vecs[0] && !vecs[1]) {             // diagonal matrix: axes are eigenvectors
        vecs = Math.abs(ls[0] - m.a) < 1e-9 ? [[1, 0], [0, 1]] : [[0, 1], [1, 0]];
      }
      return { real: true, ls: ls, vecs: vecs, tr: tr, det: det };
    }

    var redraw = makeCanvas(canvas, function (ctx, w, h, p) {
      var m = M();
      var R = 4.2, aspect = w / h;
      var v = viewport(-R * aspect, R * aspect, -R, R, 0, 0, w, h);
      drawAxes(ctx, v, p);
      function T(x, y) { return [m.a * x + m.b * y, m.c * x + m.d * y]; }

      // transformed grid
      ctx.save();
      ctx.strokeStyle = p.la; ctx.globalAlpha = 0.28; ctx.lineWidth = 1;
      for (var k = -8; k <= 8; k++) {
        var p1 = T(k, -8), p2 = T(k, 8), q1 = T(-8, k), q2 = T(8, k);
        ctx.beginPath(); ctx.moveTo(v.X(p1[0]), v.Y(p1[1])); ctx.lineTo(v.X(p2[0]), v.Y(p2[1])); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(v.X(q1[0]), v.Y(q1[1])); ctx.lineTo(v.X(q2[0]), v.Y(q2[1])); ctx.stroke();
      }
      ctx.restore();

      // unit square and its image
      var sq = [[0, 0], [1, 0], [1, 1], [0, 1]];
      ctx.save();
      ctx.strokeStyle = p.muted; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2;
      ctx.beginPath();
      sq.forEach(function (pt, i) { var X = v.X(pt[0]), Y = v.Y(pt[1]); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
      ctx.closePath(); ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.fillStyle = p.key; ctx.globalAlpha = 0.18;
      ctx.beginPath();
      sq.forEach(function (pt, i) { var q = T(pt[0], pt[1]); var X = v.X(q[0]), Y = v.Y(q[1]); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
      ctx.closePath(); ctx.fill();
      ctx.restore();

      // eigen lines
      if (showEigen) {
        var e = eigen(m);
        if (e.real) {
          e.vecs.forEach(function (vec, i) {
            if (!vec) return;
            var n = Math.hypot(vec[0], vec[1]); if (n < 1e-12) return;
            var ux = vec[0] / n, uy = vec[1] / n;
            ctx.save();
            ctx.strokeStyle = p.ode; ctx.lineWidth = 1.6; ctx.setLineDash([7, 5]);
            ctx.beginPath(); ctx.moveTo(v.X(-20 * ux), v.Y(-20 * uy)); ctx.lineTo(v.X(20 * ux), v.Y(20 * uy)); ctx.stroke();
            ctx.restore();
            var l = e.ls[i];
            arrow(ctx, v.X(0), v.Y(0), v.X(l * ux), v.Y(l * uy), p.ode, 3.5);
            label(ctx, 'λ' + (i + 1) + ' = ' + fmt(l, 2), v.X(2.9 * ux) + 8, v.Y(2.9 * uy) - 10, p.ode);
          });
        }
      }

      // images of basis vectors
      var e1 = T(1, 0), e2 = T(0, 1);
      arrow(ctx, v.X(0), v.Y(0), v.X(e1[0]), v.Y(e1[1]), p.la, 3);
      arrow(ctx, v.X(0), v.Y(0), v.X(e2[0]), v.Y(e2[1]), p.fa, 3);
      label(ctx, 'T(e₁)', v.X(e1[0]) + 6, v.Y(e1[1]) + 12, p.la);
      label(ctx, 'T(e₂)', v.X(e2[0]) + 6, v.Y(e2[1]) - 12, p.fa);
    });

    function update() {
      var m = M(), det = m.a * m.d - m.b * m.c;
      var html = '<span>det A = <b>' + fmt(det) + '</b></span>' +
        '<span>' + bi('พื้นที่ของสี่เหลี่ยมหนึ่งหน่วยถูกคูณด้วย', 'unit-square area is scaled by') + ' <b>|det A| = ' + fmt(Math.abs(det)) + '</b></span>';
      if (Math.abs(det) < 1e-9) html += '<span><b>' + bi('det = 0 → ไม่มีอินเวอร์ส (ระนาบถูกบีบเหลือเส้นหรือจุด)', 'det = 0 → not invertible (the plane collapses)') + '</b></span>';
      if (showEigen) {
        var e = eigen(m);
        if (e.real) {
          html += '<span>λ₁ = <b>' + fmt(e.ls[0]) + '</b>, λ₂ = <b>' + fmt(e.ls[1]) + '</b></span>';
        } else {
          html += '<span>' + bi('ค่าเฉพาะเป็นจำนวนเชิงซ้อน (ไม่มีทิศที่คงเดิม — เช่นการหมุน)', 'complex eigenvalues (no direction is preserved, e.g. a rotation)') + '</span>';
        }
      }
      out.innerHTML = html;
      redraw();
    }

    Object.keys(inputs).forEach(function (k) { inputs[k].addEventListener('input', update); });
    root.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var vals = btn.getAttribute('data-preset').split(',');
        ['a', 'b', 'c', 'd'].forEach(function (k, i) { inputs[k].value = vals[i]; });
        update();
      });
    });
    update();
  }

  /* ------------------------------------------------------------------ */
  /* fourier: square wave, 1 on (0, π), 0 on (π, 2π)                      */
  /* ------------------------------------------------------------------ */
  function initFourier(root) {
    var slider = root.querySelector('input[type="range"]');
    var out = root.querySelector('[data-out]');
    var canvas = root.querySelector('canvas');
    var TWO_PI = 2 * Math.PI;

    function square(t) {
      var r = ((t % TWO_PI) + TWO_PI) % TWO_PI;
      return r < Math.PI ? 1 : 0;
    }
    function partial(t, N) {
      var s = 0.5;
      for (var k = 1; k <= N; k++) {
        var n = 2 * k - 1;
        s += 2 / (n * Math.PI) * Math.sin(n * t);
      }
      return s;
    }

    var redraw = makeCanvas(canvas, function (ctx, w, h, p) {
      var N = parseInt(slider.value, 10);
      var pad = 28;
      var v = viewport(-2 * Math.PI, 2 * Math.PI, -0.35, 1.35, pad, 10, w - pad - 10, h - 34);
      drawAxes(ctx, v, p, { step: Math.PI / 2, ystep: 0.5 });
      // tick labels
      ctx.save();
      ctx.font = '12px ' + css('--font'); ctx.fillStyle = p.muted; ctx.textAlign = 'center';
      ['−2π', '−π', '0', 'π', '2π'].forEach(function (s, i) { ctx.fillText(s, v.X((i - 2) * Math.PI), v.Y(0) + 16); });
      ctx.textAlign = 'right';
      ctx.fillText('1', v.X(0) - 6, v.Y(1) + 4);
      ctx.restore();
      // exact square wave
      ctx.save();
      ctx.strokeStyle = p.fa; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      ctx.beginPath();
      for (var j = -2; j < 2; j++) {
        var a = j * Math.PI, b = a + Math.PI, y = square(a + 0.01);
        ctx.moveTo(v.X(a), v.Y(y)); ctx.lineTo(v.X(b), v.Y(y));
      }
      ctx.stroke();
      ctx.restore();
      plotFn(ctx, v, function (t) { return partial(t, N); }, p.la, 2.4);
    });

    function update() {
      var N = parseInt(slider.value, 10);
      var terms = [];
      for (var k = 1; k <= Math.min(N, 3); k++) {
        var n = 2 * k - 1;
        terms.push(n === 1 ? 'sin t' : 'sin ' + n + 't/' + n);
      }
      var lastN = 2 * N - 1;
      var series = '½ + (2/π)(' + terms.join(' + ') + (N > 3 ? ' + … + sin ' + lastN + 't/' + lastN : '') + ')';
      out.innerHTML = '<span>' + bi('จำนวนพจน์ไซน์', 'sine terms') + ': <b>' + N + '</b> (n = 1, 3, …, ' + lastN + ')</span><span><b>' + series + '</b></span>';
      redraw();
    }
    slider.addEventListener('input', update);
    update();
  }

  /* ------------------------------------------------------------------ */
  /* pulse: f(t) = 1 for |t| < a  →  F(ω) = √(2/π) sin(aω)/ω               */
  /* ------------------------------------------------------------------ */
  function initPulse(root) {
    var slider = root.querySelector('input[type="range"]');
    var out = root.querySelector('[data-out]');
    var canvas = root.querySelector('canvas');
    var K = Math.sqrt(2 / Math.PI);

    function F(w, a) { return Math.abs(w) < 1e-9 ? K * a : K * Math.sin(a * w) / w; }

    var redraw = makeCanvas(canvas, function (ctx, w, h, p) {
      var a = parseFloat(slider.value);
      var narrow = w < 560;
      var gap = 18;
      var pw = narrow ? w - 20 : (w - 20 - gap) / 2;
      var ph = narrow ? (h - 20 - gap) / 2 : h - 34;
      var v1 = viewport(-5, 5, -0.3, 1.3, 10, 10, pw, ph);
      var top = Math.max(1, K * a * 1.25);           // keep the peak a√(2/π) in view
      var v2 = narrow
        ? viewport(-12, 12, -0.35 * top, top, 10, 10 + ph + gap, pw, ph)
        : viewport(-12, 12, -0.35 * top, top, 10 + pw + gap, 10, pw, ph);

      drawAxes(ctx, v1, p, { step: 1, ystep: 0.5 });
      drawAxes(ctx, v2, p, { step: 2, ystep: 1 });

      // f(t)
      ctx.save();
      ctx.strokeStyle = p.fa; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(v1.X(-5), v1.Y(0)); ctx.lineTo(v1.X(-a), v1.Y(0));
      ctx.moveTo(v1.X(-a), v1.Y(1)); ctx.lineTo(v1.X(a), v1.Y(1));
      ctx.moveTo(v1.X(a), v1.Y(0)); ctx.lineTo(v1.X(5), v1.Y(0));
      ctx.stroke();
      ctx.restore();
      label(ctx, 'f(t)', v1.X(-4.7), v1.Y(1.15), p.fa);
      label(ctx, '−a', v1.X(-a), v1.Y(0) + 14, p.muted, 'center');
      label(ctx, 'a', v1.X(a), v1.Y(0) + 14, p.muted, 'center');

      // F(ω)
      plotFn(ctx, v2, function (x) { return F(x, a); }, p.la, 2.4);
      label(ctx, 'F(ω)', v2.X(-11.5), v2.Y(top * 0.9), p.la);
      var z = Math.PI / a;
      if (z < 12) {
        ctx.save(); ctx.fillStyle = p.ode;
        [-z, z].forEach(function (x) { ctx.beginPath(); ctx.arc(v2.X(x), v2.Y(0), 4, 0, 2 * Math.PI); ctx.fill(); });
        ctx.restore();
        label(ctx, 'π/a', v2.X(z), v2.Y(0) + 15, p.ode, 'center');
      }
    });

    function update() {
      var a = parseFloat(slider.value);
      out.innerHTML =
        '<span>a = <b>' + fmt(a, 2) + '</b></span>' +
        '<span>F(0) = a√(2/π) = <b>' + fmt(a * K) + '</b></span>' +
        '<span>' + bi('จุดตัดแรก', 'first zero') + ' ω = π/a = <b>' + fmt(Math.PI / a) + '</b></span>';
      redraw();
    }
    slider.addEventListener('input', update);
    update();
  }

  /* ------------------------------------------------------------------ */
  /* lsq: fixed data + fitted y = d·x + c·x²                              */
  /* ------------------------------------------------------------------ */
  function initLsq(root) {
    var pts = JSON.parse(root.getAttribute('data-points'));
    var coef = JSON.parse(root.getAttribute('data-coef'));      // [d, c] for y = d x + c x²
    var canvas = root.querySelector('canvas');
    var out = root.querySelector('[data-out]');
    var mode = 'res';

    function yhat(x) { return coef[0] * x + coef[1] * x * x; }
    var ybar = pts.reduce(function (s, q) { return s + q[1]; }, 0) / pts.length;

    var redraw = makeCanvas(canvas, function (ctx, w, h, p) {
      var yr = 9, aspect = w / h;
      var v = viewport(-3.5, -3.5 + yr * aspect, -3.5, 5.5, 0, 0, w, h);
      drawAxes(ctx, v, p);
      var unit = v.X(1) - v.X(0);

      // squares
      pts.forEach(function (q) {
        var target = mode === 'res' ? yhat(q[0]) : ybar;
        var side = q[1] - target;
        var s = Math.abs(side) * unit;
        ctx.save();
        ctx.fillStyle = mode === 'res' ? p.ode : p.fa;
        ctx.strokeStyle = ctx.fillStyle;
        ctx.globalAlpha = 0.16;
        var top = Math.min(v.Y(q[1]), v.Y(target));
        ctx.fillRect(v.X(q[0]), top, s, s);
        ctx.globalAlpha = 0.9; ctx.lineWidth = 1.2;
        ctx.strokeRect(v.X(q[0]), top, s, s);
        ctx.restore();
      });

      if (mode === 'tot') {
        ctx.save();
        ctx.strokeStyle = p.fa; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(v.X(v.x0), v.Y(ybar)); ctx.lineTo(v.X(v.x1), v.Y(ybar)); ctx.stroke();
        ctx.restore();
        label(ctx, 'ȳ = ' + fmt(ybar, 2), v.X(v.x1) - 8, v.Y(ybar) - 12, p.fa, 'right');
      }
      plotFn(ctx, v, yhat, p.la, 2.6);

      ctx.save(); ctx.fillStyle = p.ink;
      pts.forEach(function (q) { ctx.beginPath(); ctx.arc(v.X(q[0]), v.Y(q[1]), 5, 0, 2 * Math.PI); ctx.fill(); });
      ctx.restore();
    });

    function update() {
      var ssr = 0, sst = 0;
      pts.forEach(function (q) { ssr += Math.pow(q[1] - yhat(q[0]), 2); sst += Math.pow(q[1] - ybar, 2); });
      out.innerHTML =
        '<span>SS<sub>res</sub> = <b>' + fmt(ssr) + '</b></span>' +
        '<span>SS<sub>tot</sub> = <b>' + fmt(sst) + '</b></span>' +
        '<span>R² = 1 − SS<sub>res</sub>/SS<sub>tot</sub> = <b>' + fmt(1 - ssr / sst, 4) + '</b></span>';
      root.querySelectorAll('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)); });
      redraw();
    }
    root.querySelectorAll('[data-mode]').forEach(function (b) {
      b.addEventListener('click', function () { mode = b.getAttribute('data-mode'); update(); });
    });
    update();
  }

  /* ------------------------------------------------------------------ */
  /* family: y = ¼e^{3x} + C e^{-x}, the GS of y' + y = e^{3x}            */
  /* ------------------------------------------------------------------ */
  function initFamily(root) {
    var slider = root.querySelector('input[type="range"]');
    var out = root.querySelector('[data-out]');
    var canvas = root.querySelector('canvas');

    function y(x, C) { return 0.25 * Math.exp(3 * x) + C * Math.exp(-x); }

    var redraw = makeCanvas(canvas, function (ctx, w, h, p) {
      var y0 = parseFloat(slider.value), C = y0 - 0.25;
      var v = viewport(-2.5, 1.2, -3, 5, 0, 0, w, h);   // x is stretched so the exponentials stay readable
      drawAxes(ctx, v, p, { step: 0.5, ystep: 1 });
      ctx.save(); ctx.globalAlpha = 0.45;
      for (var k = -3; k <= 3; k += 0.5) {
        plotFn(ctx, v, function (x) { return y(x, k); }, p.muted, 1.1);
      }
      ctx.restore();
      plotFn(ctx, v, function (x) { return y(x, C); }, p.ode, 3);
      ctx.save(); ctx.fillStyle = p.ode;
      ctx.beginPath(); ctx.arc(v.X(0), v.Y(y0), 6, 0, 2 * Math.PI); ctx.fill();
      ctx.restore();
      label(ctx, '(0, ' + fmt(y0, 2) + ')', v.X(0) + 10, v.Y(y0) - 12, p.ode);
    });

    function update() {
      var y0 = parseFloat(slider.value), C = y0 - 0.25;
      var sign = C < 0 ? ' − ' : ' + ';
      out.innerHTML =
        '<span>C = y₀ − ¼ = <b>' + fmt(C, 2) + '</b></span>' +
        '<span>PS: <b>y = ¼e^{3x}' + sign + fmt(Math.abs(C), 2) + 'e^{−x}</b></span>';
      out.innerHTML = out.innerHTML.replace(/\^\{([^}]*)\}/g, '<sup>$1</sup>');
      redraw();
    }
    slider.addEventListener('input', update);
    update();
  }

  /* ------------------------------------------------------------------ */
  /* second-order: y'' + b y' + c y = 0 with y(0) = 1, y'(0) = 0         */
  /* ------------------------------------------------------------------ */
  function initSecondOrder(root) {
    var sb = root.querySelector('input[data-k="b"]');
    var sc = root.querySelector('input[data-k="c"]');
    var out = root.querySelector('[data-out]');
    var canvas = root.querySelector('canvas');

    function solve(b, c) {
      var disc = b * b - 4 * c;
      if (Math.abs(disc) < 1e-9) {                    // repeated root r: y = (1 - r x) e^{rx}
        var r = -b / 2;
        return { kind: 2, r: r, f: function (x) { return (1 - r * x) * Math.exp(r * x); } };
      }
      if (disc > 0) {                                 // distinct real roots
        var s = Math.sqrt(disc), r1 = (-b + s) / 2, r2 = (-b - s) / 2;
        var C1 = -r2 / (r1 - r2), C2 = r1 / (r1 - r2);
        return { kind: 1, r1: r1, r2: r2, f: function (x) { return C1 * Math.exp(r1 * x) + C2 * Math.exp(r2 * x); } };
      }
      var al = -b / 2, be = Math.sqrt(-disc) / 2;     // complex α ± βi
      return { kind: 3, al: al, be: be, f: function (x) { return Math.exp(al * x) * (Math.cos(be * x) - al / be * Math.sin(be * x)); } };
    }

    var redraw = makeCanvas(canvas, function (ctx, w, h, p) {
      var sol = solve(parseFloat(sb.value), parseFloat(sc.value));
      var v = viewport(-0.3, 10, -2.2, 2.2, 0, 0, w, h);
      drawAxes(ctx, v, p, { step: 1, ystep: 1 });
      plotFn(ctx, v, function (x) {
        if (x < 0) return NaN;
        var yv = sol.f(x);
        return Math.max(-50, Math.min(50, yv));        // keep huge values drawable
      }, p.ode, 2.6);
      ctx.save(); ctx.fillStyle = p.ode;
      ctx.beginPath(); ctx.arc(v.X(0), v.Y(1), 5, 0, 2 * Math.PI); ctx.fill();
      ctx.restore();
    });

    function update() {
      var b = parseFloat(sb.value), c = parseFloat(sc.value);
      var sol = solve(b, c);
      var disc = b * b - 4 * c;
      var eq = 'r² ' + (b < 0 ? '− ' : '+ ') + fmt(Math.abs(b), 2) + 'r ' + (c < 0 ? '− ' : '+ ') + fmt(Math.abs(c), 2) + ' = 0';
      var roots, kind;
      if (sol.kind === 1) {
        roots = 'r = ' + fmt(sol.r1, 3) + ', ' + fmt(sol.r2, 3);
        kind = bi('กรณี 1: รากจริงต่างกัน', 'Case 1: distinct real roots');
      } else if (sol.kind === 2) {
        roots = 'r = ' + fmt(sol.r, 3) + ' (×2)';
        kind = bi('กรณี 2: รากซ้ำ', 'Case 2: repeated root');
      } else {
        roots = 'r = ' + fmt(sol.al, 3) + ' ± ' + fmt(sol.be, 3) + 'i';
        kind = bi('กรณี 3: รากเชิงซ้อน', 'Case 3: complex roots');
      }
      out.innerHTML =
        '<span><b>' + eq + '</b></span>' +
        '<span>b² − 4c = <b>' + fmt(disc, 2) + '</b></span>' +
        '<span><b>' + kind + '</b></span>' +
        '<span><b>' + roots + '</b></span>';
      redraw();
    }
    [sb, sc].forEach(function (el) { el.addEventListener('input', update); });
    root.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = btn.getAttribute('data-preset').split(',');
        sb.value = v[0]; sc.value = v[1];
        update();
      });
    });
    update();
  }

  /* ------------------------------------------------------------------ */
  /* Air-conditioning equipment: schematic SVG drawings + descriptions.   */
  /* Used by the psychro analyser (recommended equipment) and by a        */
  /* gallery: <section class="widget" data-widget="equip">                */
  /* ------------------------------------------------------------------ */
  var HOT = '#d1452f', COLD = '#2f6fd6', WATER = '#3aa0d8';
  function eArrow(x1, y1, x2, y2, c) {
    var a = Math.atan2(y2 - y1, x2 - x1), h = 7;
    return '<path d="M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2 + '" stroke="' + c + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path d="M' + x2 + ' ' + y2 + ' L' + (x2 - h * Math.cos(a - 0.5)).toFixed(1) + ' ' + (y2 - h * Math.sin(a - 0.5)).toFixed(1) + ' L' + (x2 - h * Math.cos(a + 0.5)).toFixed(1) + ' ' + (y2 - h * Math.sin(a + 0.5)).toFixed(1) + ' Z" fill="' + c + '"/>';
  }
  function duct(x1, x2) { return '<rect x="' + x1 + '" y="35" width="' + (x2 - x1) + '" height="60" rx="4" class="eq-duct"/>'; }
  function drops(xs, y) { return xs.map(function (x, i) { return '<path d="M' + x + ' ' + (y + (i % 2) * 5) + ' q3 5 0 7 q-3 -2 0 -7 Z" fill="' + WATER + '"/>'; }).join(''); }
  function coolCoil(x) {
    var fins = ''; for (var f = x - 2; f <= x + 28; f += 5) fins += '<line x1="' + f + '" y1="40" x2="' + f + '" y2="90" class="eq-fin"/>';
    return fins + '<path d="M' + x + ' 42 H' + (x + 26) + ' V54 H' + x + ' V66 H' + (x + 26) + ' V78 H' + x + ' V88" stroke="' + COLD + '" stroke-width="3" fill="none"/>';
  }
  function heatCoil(x) { return '<path d="M' + x + ' 42 L' + (x + 20) + ' 50 L' + x + ' 58 L' + (x + 20) + ' 66 L' + x + ' 74 L' + (x + 20) + ' 82 L' + x + ' 90" stroke="' + HOT + '" stroke-width="3" fill="none" stroke-linejoin="round"/>'; }
  function pan(x1, x2) { return '<path d="M' + x1 + ' 104 H' + x2 + ' V112 H' + x1 + ' Z" fill="' + WATER + '" opacity=".35" stroke="' + WATER + '"/>'; }
  function fan(cx, cy, r) {
    var b = '';
    for (var k = 0; k < 3; k++) { var a = k * 2.094; b += '<path d="M' + cx + ' ' + cy + ' Q' + (cx + r * Math.cos(a + 0.6)).toFixed(1) + ' ' + (cy + r * Math.sin(a + 0.6)).toFixed(1) + ' ' + (cx + r * 0.85 * Math.cos(a)).toFixed(1) + ' ' + (cy + r * 0.85 * Math.sin(a)).toFixed(1) + ' Z" class="eq-blade"/>'; }
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" class="eq-ring"/>' + b + '<circle cx="' + cx + '" cy="' + cy + '" r="3" class="eq-hub"/>';
  }

  var EQUIP = {
    heater: { th: 'ขดลวดความร้อน (Heating coil)', en: 'Heating coil',
      use_th: 'ไฟฟ้า น้ำร้อน หรือไอน้ำ ไหลในขดลวด อากาศรับความร้อนสัมผัส W ไม่เปลี่ยน', use_en: 'Electricity, hot water or steam heats the coil; the air gains sensible heat at constant W',
      svg: duct(30, 190) + heatCoil(100) + eArrow(4, 65, 26, 65, COLD) + eArrow(194, 65, 216, 65, HOT) },
    coolcoil: { th: 'ขดลวดเย็น / อีวาพอเรเตอร์ (Cooling coil)', en: 'Cooling coil / evaporator (DX or chilled water)',
      use_th: 'สารทำความเย็นหรือน้ำเย็นไหลในท่อมีครีบ ถ้าผิวเย็นกว่าจุดน้ำค้าง น้ำจะควบแน่นลงถาดรอง', use_en: 'Refrigerant or chilled water in finned tubes; below the dew point water condenses into the drain pan',
      svg: duct(30, 190) + coolCoil(97) + drops([102, 112, 122], 95) + pan(88, 136) + '<path d="M130 112 V124" stroke="' + WATER + '" stroke-width="3"/>' + eArrow(4, 65, 26, 65, HOT) + eArrow(194, 65, 216, 65, COLD) },
    reheat: { th: 'ขดลวดเย็น + ขดลวดอุ่นซ้ำ (Reheat)', en: 'Cooling coil + reheat coil',
      use_th: 'ทำเย็นจนน้ำควบแน่นออก แล้วอุ่นอากาศกลับ ได้อากาศแห้งที่อุณหภูมิพอดี', use_en: 'Cool until water condenses out, then reheat: dry air at the right temperature',
      svg: duct(20, 200) + coolCoil(62) + drops([68, 80], 95) + pan(54, 100) + heatCoil(140) + eArrow(2, 65, 17, 65, HOT) + eArrow(203, 65, 218, 65, HOT) },
    heatpump: { th: 'ฮีตปั๊ม (Heat pump)', en: 'Heat pump',
      use_th: 'ใช้วัฏจักรทำความเย็นย้อนทาง ดึงความร้อนจากภายนอกมาให้อากาศ ได้ความร้อนมากกว่าไฟฟ้าที่ใช้ 3–4 เท่า', use_en: 'A refrigeration cycle run in reverse; delivers 3–4 times more heat than the electricity it uses',
      svg: '<rect x="14" y="44" width="80" height="66" rx="5" class="eq-box"/>' + fan(54, 77, 24) +
        '<rect x="128" y="22" width="80" height="30" rx="6" class="eq-box"/><path d="M136 44 H200" class="eq-fin"/>' +
        '<path d="M94 60 H112 V34 H128" stroke="' + HOT + '" stroke-width="3" fill="none"/><path d="M94 70 H118 V44 H128" stroke="' + COLD + '" stroke-width="3" fill="none"/>' +
        eArrow(150, 58, 150, 84, HOT) + eArrow(176, 58, 176, 84, HOT) },
    solar: { th: 'ฮีตเตอร์อากาศพลังงานแสงอาทิตย์', en: 'Solar air heater',
      use_th: 'อากาศไหลใต้แผ่นดูดซับรังสีอาทิตย์ ใช้ในงานอบแห้งผลผลิตการเกษตร', use_en: 'Air flows under a sun-heated absorber plate; used for drying crops',
      svg: '<circle cx="36" cy="28" r="12" fill="#f2b705"/>' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (k) { var a = k * 0.785; return '<line x1="' + (36 + 16 * Math.cos(a)).toFixed(1) + '" y1="' + (28 + 16 * Math.sin(a)).toFixed(1) + '" x2="' + (36 + 22 * Math.cos(a)).toFixed(1) + '" y2="' + (28 + 22 * Math.sin(a)).toFixed(1) + '" stroke="#f2b705" stroke-width="2.5"/>'; }).join('') +
        '<path d="M50 110 L190 60 L196 74 L56 124 Z" class="eq-panel"/><path d="M54 116 L192 67" stroke="' + HOT + '" stroke-width="2" opacity=".6"/>' +
        eArrow(20, 122, 50, 117, COLD) + eArrow(198, 66, 216, 60, HOT) },
    hrv: { th: 'เครื่องแลกเปลี่ยนความร้อนอากาศ–อากาศ', en: 'Air-to-air heat exchanger',
      use_th: 'อากาศสองสายไหลตัดกันผ่านแผ่นบาง ถ่ายเทความร้อนโดยไม่ผสมกัน (heat recovery)', use_en: 'Two air streams cross through thin plates and exchange heat without mixing (heat recovery)',
      svg: '<rect x="80" y="25" width="60" height="70" class="eq-box"/>' + [0, 1, 2, 3, 4, 5].map(function (k) { return '<line x1="' + (82 + k * 11) + '" y1="27" x2="' + (82 + k * 11) + '" y2="93" class="eq-fin"/>'; }).join('') +
        [0, 1, 2, 3, 4, 5].map(function (k) { return '<line x1="82" y1="' + (30 + k * 12) + '" x2="138" y2="' + (30 + k * 12) + '" class="eq-fin" opacity=".5"/>'; }).join('') +
        eArrow(20, 60, 76, 60, HOT) + eArrow(144, 60, 200, 60, COLD) + eArrow(110, 2, 110, 21, COLD) + eArrow(110, 99, 110, 124, HOT) },
    evappad: { th: 'แผ่นทำความเย็นแบบระเหย (Evaporative pad)', en: 'Evaporative cooling pad',
      use_th: 'น้ำไหลซึมแผ่นรังผึ้ง พัดลมดูดอากาศผ่าน น้ำระเหยดึงความร้อนออก เช่น โรงเรือนระบบอีแวป', use_en: 'Water wets a honeycomb pad and a fan draws air through it; evaporation removes heat (e.g. evaporative-cooled greenhouses)',
      svg: '<rect x="70" y="26" width="28" height="84" class="eq-pad"/>' + [0, 1, 2, 3, 4, 5, 6].map(function (k) { return '<line x1="70" y1="' + (30 + k * 12) + '" x2="98" y2="' + (42 + k * 12) + '" stroke="' + WATER + '" stroke-width="1.4"/>'; }).join('') +
        '<line x1="62" y1="20" x2="106" y2="20" stroke="' + WATER + '" stroke-width="4" stroke-linecap="round"/>' + drops([74, 84, 94], 22) +
        '<rect x="160" y="38" width="44" height="60" rx="4" class="eq-box"/>' + fan(182, 68, 18) +
        eArrow(18, 68, 64, 68, HOT) + eArrow(104, 68, 154, 68, COLD) },
    mistfan: { th: 'พัดลมไอน้ำ / พ่นหมอก (Mist fan)', en: 'Mist fan',
      use_th: 'พ่นละอองน้ำเล็กมากเข้ากระแสลม ละอองระเหยทันที อากาศเย็นลงตามเส้นกระเปาะเปียก', use_en: 'Very fine droplets are sprayed into the airstream and evaporate at once, cooling the air along the wet-bulb line',
      svg: fan(70, 58, 34) + '<path d="M70 92 V118 M50 120 H90" stroke="var(--ink-2)" stroke-width="3"/>' +
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (k) { return '<circle cx="' + (118 + (k % 4) * 18 + (k > 3 ? 8 : 0)) + '" cy="' + (36 + Math.floor(k / 4) * 22 + (k % 2) * 6) + '" r="' + (2.2 - Math.floor(k / 4) * 0.4) + '" fill="' + WATER + '" opacity=".75"/>'; }).join('') +
        eArrow(112, 100, 210, 100, COLD) },
    airwasher: { th: 'เครื่องล้างอากาศ (Air washer)', en: 'Air washer',
      use_th: 'ห้องพ่นน้ำหลายหัวฉีด น้ำหมุนเวียนจากอ่างด้วยปั๊ม ปรับอุณหภูมิน้ำ (เย็น/อุ่น) เพื่อทำเย็นหรือเพิ่มความชื้น', use_en: 'A spray chamber with many nozzles fed by a recirculating pump; the water temperature (chilled or heated) sets cooling or humidifying',
      svg: '<rect x="24" y="24" width="172" height="80" rx="4" class="eq-duct"/>' +
        '<line x1="92" y1="30" x2="92" y2="94" stroke="var(--ink-2)" stroke-width="3"/>' +
        [36, 52, 68, 84].map(function (y) { return '<circle cx="92" cy="' + y + '" r="3" fill="var(--ink-2)"/>' + drops([100, 108], y - 4) + drops([80], y - 2); }).join('') +
        '<path d="M150 30 L158 40 L150 50 L158 60 L150 70 L158 80 L150 92" stroke="var(--ink-2)" stroke-width="2" fill="none"/>' +
        '<rect x="24" y="104" width="172" height="12" fill="' + WATER + '" opacity=".35"/>' +
        '<circle cx="60" cy="122" r="6" class="eq-box"/><path d="M66 122 H92 V96" stroke="var(--ink-2)" stroke-width="2" fill="none"/>' +
        eArrow(2, 64, 20, 64, HOT) + eArrow(200, 64, 218, 64, COLD) },
    steam: { th: 'เครื่องเพิ่มความชื้นแบบไอน้ำ (Steam humidifier)', en: 'Steam humidifier',
      use_th: 'ต้มน้ำเป็นไอแล้วฉีดผ่านท่อพ่นเข้าท่อลม เพิ่ม W โดยอุณหภูมิอากาศแทบไม่เปลี่ยน', use_en: 'Water is boiled and the steam is injected through a lance into the duct, raising W with almost no temperature change',
      svg: duct(30, 190) + '<line x1="110" y1="42" x2="110" y2="92" stroke="var(--ink-2)" stroke-width="4"/>' +
        [48, 60, 72, 84].map(function (y) { return '<circle cx="' + (122 + (y % 24) / 3) + '" cy="' + (y - 3) + '" r="5" class="eq-steam"/><circle cx="' + (134 + (y % 24) / 2) + '" cy="' + (y - 7) + '" r="4" class="eq-steam"/>'; }).join('') +
        '<rect x="86" y="104" width="48" height="22" rx="3" class="eq-box"/><path d="M90 116 q5 -4 10 0 t10 0 t10 0 t10 0" stroke="' + WATER + '" stroke-width="2" fill="none"/>' +
        '<path d="M110 104 V95" stroke="var(--ink-2)" stroke-width="3"/>' + eArrow(4, 65, 26, 65, COLD) + eArrow(194, 65, 216, 65, COLD) },
    desiccant: { th: 'วงล้อสารดูดความชื้น (Desiccant wheel)', en: 'Desiccant wheel',
      use_th: 'วงล้อเคลือบซิลิกาเจลหมุนช้า ๆ ครึ่งบนดูดความชื้นจากอากาศ ครึ่งล่างถูกอากาศร้อนไล่ความชื้นออก (regeneration)', use_en: 'A slowly turning silica-gel wheel: the top half adsorbs moisture from the air, the bottom half is dried by hot regeneration air',
      svg: '<circle cx="110" cy="64" r="46" class="eq-wheel"/><line x1="64" y1="64" x2="156" y2="64" stroke="var(--ink-2)" stroke-width="2"/>' +
        '<path d="M64 64 A46 46 0 0 1 156 64 Z" fill="' + COLD + '" opacity=".12"/><path d="M64 64 A46 46 0 0 0 156 64 Z" fill="' + HOT + '" opacity=".12"/>' +
        '<path d="M150 30 a40 40 0 0 1 8 18" stroke="var(--ink-2)" stroke-width="2" fill="none"/>' +
        eArrow(6, 44, 60, 44, WATER) + eArrow(160, 44, 214, 44, HOT) + heatCoil(186).replace(/42|50|58|66|74|82|90/g, function (m) { return String(+m + 36); }).replace(/stroke-width="3"/, 'stroke-width="2"') + eArrow(180, 86, 160, 86, HOT) + eArrow(60, 86, 8, 86, WATER) },
    dehumidifier: { th: 'เครื่องลดความชื้น (Dehumidifier)', en: 'Dehumidifier',
      use_th: 'เครื่องทำความเย็นขนาดเล็ก: อากาศผ่านขดลวดเย็น (น้ำควบแน่นลงถัง) แล้วผ่านคอนเดนเซอร์อุ่นกลับ', use_en: 'A small refrigeration unit: air passes a cold coil (water drips into a tank), then the warm condenser reheats it',
      svg: '<rect x="64" y="14" width="92" height="104" rx="8" class="eq-box"/>' + [0, 1, 2, 3, 4].map(function (k) { return '<line x1="76" y1="' + (24 + k * 6) + '" x2="144" y2="' + (24 + k * 6) + '" class="eq-fin"/>'; }).join('') +
        '<path d="M80 60 H140 M80 68 H140" stroke="' + COLD + '" stroke-width="3"/>' + drops([92, 108, 124], 74) +
        '<rect x="74" y="92" width="72" height="20" rx="3" fill="' + WATER + '" opacity=".35" stroke="' + WATER + '"/>' +
        eArrow(10, 64, 58, 64, HOT) + eArrow(162, 64, 212, 64, HOT) }
  };
  // map a recommendation sentence (English) to equipment drawings
  var EQ_RULES = [[/heat pump/i, 'heatpump'], [/solar/i, 'solar'], [/reheat/i, 'reheat'], [/dehumidifier/i, 'dehumidifier'], [/desiccant/i, 'desiccant'],
    [/heat exchanger|heat recovery/i, 'hrv'], [/pad|evaporative cooler/i, 'evappad'], [/mist/i, 'mistfan'], [/air washer/i, 'airwasher'],
    [/steam humidifier|steam-injection/i, 'steam'], [/evaporator|chilled-water coil|DX coil/i, 'coolcoil'], [/heating coil|hot-water or steam coil|then heat/i, 'heater']];
  function equipKeys(list) {
    var keys = [];
    list.forEach(function (x) { EQ_RULES.forEach(function (r) { if (r[0].test(x[1]) && keys.indexOf(r[1]) < 0) keys.push(r[1]); }); });
    return keys;
  }
  function equipCard(k) {
    var e = EQUIP[k];
    return '<figure class="eq-card"><svg viewBox="0 0 220 130" role="img" aria-label="' + e.en + '">' + e.svg + '</svg>' +
      '<figcaption><b>' + bi(e.th, e.en) + '</b><span>' + bi(e.use_th, e.use_en) + '</span></figcaption></figure>';
  }
  function initEquip(root) {
    var box = root.querySelector('[data-gallery]');
    box.innerHTML = '<div class="eq-grid">' + Object.keys(EQUIP).map(equipCard).join('') + '</div>' +
      '<div class="legend" style="margin-top:12px"><span><i style="background:' + HOT + '"></i>' + bi('อากาศร้อน / ความร้อน', 'Warm air / heat') + '</span><span><i style="background:' + COLD + '"></i>' + bi('อากาศเย็น / สารทำความเย็น', 'Cool air / refrigerant') + '</span><span><i style="background:' + WATER + '"></i>' + bi('น้ำ / อากาศชื้น', 'Water / moist air') + '</span></div>';
  }

  /* ------------------------------------------------------------------ */
  /* psychro: psychrometric chart computed from moist-air equations      */
  /* (sea level, P = 101.325 kPa). Click the chart or use the sliders to */
  /* pick a state; reading lines are drawn for every property. Process  */
  /* buttons (data-proc) draw the chapter's examples on the chart.      */
  /* ------------------------------------------------------------------ */
  function initPsychro(root) {
    var P = 101.325;
    var T0 = -5, T1 = 50, WMAX = 0.030;
    var L = 46, R = 660, TOP = 18, BOT = 418;
    var NS = 'http://www.w3.org/2000/svg';
    var COL = { tdb: '#d1452f', twb: 'var(--ink)', tdp: '#1f9d55', v: '#b03fb0', rh: '#e07b16', w: '#2f6fd6', h: '#c39a00' };

    function pws(T) { return 0.61094 * Math.exp(17.625 * T / (T + 243.04)); }
    function ws(T) { var p = pws(T); return 0.622 * p / (P - p); }
    function wFrom(T, rh) { var pv = rh * pws(T); return 0.622 * pv / (P - pv); }
    function rhFrom(T, W) { return (W * P / (0.622 + W)) / pws(T); }
    function hOf(T, W) { return 1.006 * T + W * (2501 + 1.86 * T); }
    function vOf(T, W) { return 0.287042 * (T + 273.15) * (1 + 1.6078 * W) / P; }
    function tdpOf(W) { var g = Math.log((W * P / (0.622 + W)) / 0.61094); return 243.04 * g / (17.625 - g); }
    function wWb(T, t) { return ((2501 - 2.326 * t) * ws(t) - 1.006 * (T - t)) / (2501 + 1.86 * T - 4.186 * t); }
    function twbOf(T, W) {
      var lo = -30, hi = T;
      for (var i = 0; i < 60; i++) { var m = (lo + hi) / 2; if (wWb(T, m) < W) lo = m; else hi = m; }
      return (lo + hi) / 2;
    }
    function tOnWb(t, W) { return ((2501 - 2.326 * t) * ws(t) + 1.006 * t - W * (2501 - 4.186 * t)) / (1.86 * W + 1.006); }
    function tOnH(h, W) { return (h - 2501 * W) / (1.006 + 1.86 * W); }
    function tOnV(v, W) { return v * P / (0.287042 * (1 + 1.6078 * W)) - 273.15; }
    function state(T, W) {
      return { T: T, W: W, rh: rhFrom(T, W), h: hOf(T, W), v: vOf(T, W), tdp: tdpOf(W), twb: twbOf(T, W) };
    }

    function X(T) { return L + (T - T0) / (T1 - T0) * (R - L); }
    function Y(W) { return BOT - W / WMAX * (BOT - TOP); }
    function el(tag, attrs, parent) {
      var e = document.createElementNS(NS, tag);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      (parent || svg).appendChild(e);
      return e;
    }
    function txt(x, y, s, attrs, parent) {
      var t = el('text', Object.assign({ x: x, y: y }, attrs || {}), parent);
      t.textContent = s;
      return t;
    }
    function path(pts) {
      return pts.filter(function (p) { return isFinite(p[0]) && isFinite(p[1]); })
        .map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join(' ');
    }
    // points of a curve W(T), clipped to the chart and to the saturation curve
    function curve(fW, a, b) {
      var pts = [];
      for (var T = a; T <= b + 1e-9; T += 0.25) {
        var W = fW(T);
        if (W >= 0 && W <= WMAX && W <= ws(T) + 1e-9) pts.push([T, W]);
      }
      return pts;
    }
    // straight line in (T,W) from W=W0..W1 given T(W)
    function lineByW(fT, W0, W1) {
      var pts = [];
      for (var i = 0; i <= 40; i++) {
        var W = W0 + (W1 - W0) * i / 40, T = fT(W);
        if (T >= T0 && T <= T1 && W >= 0 && W <= WMAX && W <= ws(T) + 1e-9) pts.push([T, W]);
      }
      return pts;
    }

    var holder = root.querySelector('[data-chart]');
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 720 470');
    svg.setAttribute('class', 'psy');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Psychrometric chart');
    holder.appendChild(svg);

    /* ---- static background ---- */
    var bg = el('g', {});
    var satTop = (function () { var lo = 0, hi = T1; for (var i = 0; i < 50; i++) { var m = (lo + hi) / 2; if (ws(m) < WMAX) lo = m; else hi = m; } return lo; })();
    var region = curve(function (T) { return ws(T); }, T0, satTop).concat([[satTop, WMAX], [T1, WMAX], [T1, 0], [T0, 0]]);
    el('path', { d: path(region) + ' Z', class: 'psy-area' }, bg);
    for (var t = 0; t <= T1; t += 5) {
      el('path', { d: path([[t, 0], [t, Math.min(ws(t), WMAX)]]), class: 'psy-grid' }, bg);
      txt(X(t), BOT + 16, String(t), { class: 'psy-ax', 'text-anchor': 'middle' }, bg);
    }
    for (var w = 0.002; w <= WMAX + 1e-9; w += 0.002) {
      var tStart = Math.max(T0, tdpOf(w));
      el('path', { d: path([[tStart, w], [T1, w]]), class: 'psy-grid' }, bg);
      txt(R + 6, Y(w) + 4, w.toFixed(3), { class: 'psy-ax' }, bg);
    }
    for (var rh = 0.1; rh < 0.95; rh += 0.1) {
      (function (r) {
        el('path', { d: path(curve(function (T) { return wFrom(T, r); }, T0, T1)), class: 'psy-rh' }, bg);
        // low %RH: label near the right edge; high %RH: label where the curve crosses W = 0.018
        var lt = 46;
        if (wFrom(lt, r) > 0.018) { lt = 46; while (wFrom(lt, r) > 0.018) lt -= 0.1; }
        txt(X(lt) + 3, Y(wFrom(lt, r)) + 3, Math.round(r * 100) + '%', { class: 'psy-lab psy-halo' }, bg);
      })(rh);
    }
    for (var tw = 0; tw <= 30; tw += 5) {
      (function (t) {
        el('path', { d: path(lineByW(function (W) { return tOnWb(t, W); }, ws(t), 0)), class: 'psy-wb' }, bg);
        txt(X(t) - 3, Y(ws(t)) - 4, t + '°', { class: 'psy-lab', 'text-anchor': 'end' }, bg);
      })(tw);
    }
    for (var vv = 0.78; vv <= 0.921; vv += 0.02) {
      (function (v) {
        var pts = lineByW(function (W) { return tOnV(v, W); }, 0, WMAX);
        if (pts.length < 2) return;
        el('path', { d: path(pts), class: 'psy-v' }, bg);
        txt(X(pts[0][0]) + 2, BOT - 4, v.toFixed(2), { class: 'psy-lab' }, bg);
      })(vv);
    }
    el('path', { d: path(curve(function (T) { return ws(T); }, T0, satTop)), class: 'psy-sat' }, bg);
    el('path', { d: 'M' + L + ' ' + BOT + ' H' + R + ' V' + TOP, class: 'psy-frame' }, bg);
    txt((L + R) / 2, BOT + 34, 'Dry-bulb temperature T_db (°C)', { class: 'psy-ax', 'text-anchor': 'middle' }, bg);
    txt(R + 50, (TOP + BOT) / 2, 'W (kg/kg da)', { class: 'psy-ax', 'text-anchor': 'middle', transform: 'rotate(90 ' + (R + 50) + ' ' + ((TOP + BOT) / 2) + ')' }, bg);
    txt(X(4), Y(ws(4)) - 30, 'Wet bulb / saturation °C', { class: 'psy-lab', transform: 'rotate(-24 ' + X(4) + ' ' + (Y(ws(4)) - 30) + ')' }, bg);

    var overlay = el('g', {});
    var hit = el('rect', { x: L, y: TOP, width: R - L, height: BOT - TOP, fill: 'transparent', style: 'cursor:crosshair' });

    /* ---- state ---- */
    var sT = root.querySelector('input[data-k="T"]');
    var sRH = root.querySelector('input[data-k="rh"]');
    var out = root.querySelector('[data-out]');
    var cap = root.querySelector('[data-caption]');
    var pts = [], mix = null;

    function guides(s, g) {
      var satWb = ws(s.twb), satH = ws(tOnH(s.h, ws(s.twb)));
      el('path', { d: path([[s.T, 0], [s.T, s.W]]), stroke: COL.tdb, class: 'psy-guide' }, g);
      el('path', { d: path([[s.T, s.W], [T1, s.W]]), stroke: COL.w, class: 'psy-guide' }, g);
      el('path', { d: path([[s.tdp, s.W], [s.T, s.W]]), stroke: COL.tdp, class: 'psy-guide psy-thick' }, g);
      el('path', { d: path(lineByW(function (W) { return tOnWb(s.twb, W); }, s.W, satWb)), stroke: COL.twb, class: 'psy-guide psy-dash' }, g);
      var hPts = []; for (var i = 0; i <= 30; i++) { var W = s.W + (WMAX - s.W) * i / 30, T = tOnH(s.h, W); if (W <= ws(T)) hPts.push([T, W]); }
      if (hPts.length > 1) el('path', { d: path(hPts), stroke: COL.h, class: 'psy-guide' }, g);
      var vPts = lineByW(function (W) { return tOnV(s.v, W); }, 0, Math.min(WMAX, s.W * 1.6 + 0.004));
      if (vPts.length > 1) el('path', { d: path(vPts), stroke: COL.v, class: 'psy-guide' }, g);
      el('path', { d: path(curve(function (T) { return wFrom(T, s.rh); }, T0, T1)), stroke: COL.rh, class: 'psy-guide psy-faint' }, g);
      el('circle', { cx: X(s.tdp), cy: Y(s.W), r: 3.5, fill: COL.tdp }, g);
      el('circle', { cx: X(s.twb), cy: Y(satWb), r: 3.5, fill: 'var(--ink)' }, g);
    }
    function dot(s, label) {
      el('circle', { cx: X(s.T), cy: Y(s.W), r: 6, class: 'psy-pt' }, overlay);
      if (label) txt(X(s.T) + 9, Y(s.W) - 8, label, { class: 'psy-ptlab' }, overlay);
    }
    function arrow(a, b) {
      var x1 = X(a.T), y1 = Y(a.W), x2 = X(b.T), y2 = Y(b.W);
      var ang = Math.atan2(y2 - y1, x2 - x1), hl = 11;
      el('path', { d: 'M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2, class: 'psy-proc' }, overlay);
      el('path', { d: 'M' + x2 + ' ' + y2 + ' L' + (x2 - hl * Math.cos(ang - 0.4)) + ' ' + (y2 - hl * Math.sin(ang - 0.4)) + ' L' + (x2 - hl * Math.cos(ang + 0.4)) + ' ' + (y2 - hl * Math.sin(ang + 0.4)) + ' Z', class: 'psy-proc-head' }, overlay);
    }

    var freeMode = root.hasAttribute('data-free');
    function signed(x, d) { var s = x.toFixed(d); return (x > 0 && +s !== 0 ? '+' : '') + s; }
    function row(name, unit, key, d) {
      var cells = pts.map(function (s) { return '<td class="num">' + s[key].toFixed(d) + '</td>'; }).join('');
      if (mix) cells += '<td class="num">' + mix[key].toFixed(d) + '</td>';
      if (freeMode && pts.length === 2) {
        var dv = pts[1][key] - pts[0][key];
        cells += '<td class="num psy-delta' + (Math.abs(dv) < Math.pow(10, -d) / 2 ? '' : dv > 0 ? ' up' : ' down') + '">' + signed(dv, d) + '</td>';
      }
      return '<tr><th>' + name + '</th>' + cells + '<td class="muted">' + unit + '</td></tr>';
    }
    function sw(c) { return '<i style="background:' + c + '"></i>'; }

    function render() {
      while (overlay.firstChild) overlay.removeChild(overlay.firstChild);
      var g = el('g', {}, overlay);
      if (pts.length === 1) guides(pts[0], g);
      else if (mix) { el('path', { d: path([[pts[0].T, pts[0].W], [pts[1].T, pts[1].W]]), class: 'psy-proc' }, overlay); }
      else arrow(pts[0], pts[1]);
      var names = mix ? ['A', 'B'] : (pts.length > 1 ? ['1', '2'] : ['']);
      pts.forEach(function (s, i) { dot(s, names[i]); });
      if (mix) dot(mix, 'C');

      var head = pts.length === 1 ? '<th></th><th class="num">' + bi('ค่า', 'Value') + '</th>'
        : '<th></th>' + names.map(function (n) { return '<th class="num">' + bi('สภาวะ ', 'State ') + n + '</th>'; }).join('') + (mix ? '<th class="num">C</th>' : '') +
          (freeMode ? '<th class="num">' + bi('เปลี่ยนแปลง Δ', 'Change Δ') + '</th>' : '');
      out.innerHTML = '<div class="table-wrap" style="margin:0"><table><thead><tr>' + head + '<th></th></tr></thead><tbody>' +
        row(sw(COL.tdb) + bi('อุณหภูมิกระเปาะแห้ง T<sub>db</sub>', 'Dry bulb T<sub>db</sub>'), '°C', 'T', 1) +
        row(sw(COL.rh) + bi('ความชื้นสัมพัทธ์ φ', 'Relative humidity φ'), '× 100 %', 'rh', 2) +
        row(sw(COL.twb) + bi('อุณหภูมิกระเปาะเปียก T<sub>wb</sub>', 'Wet bulb T<sub>wb</sub>'), '°C', 'twb', 1) +
        row(sw(COL.tdp) + bi('อุณหภูมิจุดน้ำค้าง T<sub>dp</sub>', 'Dew point T<sub>dp</sub>'), '°C', 'tdp', 1) +
        row(sw(COL.w) + bi('อัตราส่วนความชื้น W', 'Humidity ratio W'), 'kg/kg<sub>da</sub>', 'W', 4) +
        row(sw(COL.h) + bi('เอนทาลปี h', 'Enthalpy h'), 'kJ/kg<sub>da</sub>', 'h', 1) +
        row(sw(COL.v) + bi('ปริมาตรจำเพาะ v', 'Specific volume v'), 'm³/kg<sub>da</sub>', 'v', 3) +
        '</tbody></table></div>' +
        (pts.length > 1 && !mix && !freeMode ? '<p class="small" style="margin:8px 0 0">Δh = <b>' + (pts[1].h - pts[0].h).toFixed(1) + '</b> kJ/kg<sub>da</sub> · ΔW = <b>' + (pts[1].W - pts[0].W).toFixed(4) + '</b> kg/kg<sub>da</sub></p>' : '');
      if (freeMode && pts.length === 2) analyse(pts[0], pts[1]);
    }

    /* ---- free mode: classify the process, size it, suggest equipment ---- */
    var anaBox = root.querySelector('[data-analysis]');
    function adpOf(a, b) {
      // extend line a→b beyond b until it meets the saturation curve (apparatus dew point)
      var f = function (t) { var T = a.T + t * (b.T - a.T), W = a.W + t * (b.W - a.W); return { T: T, W: W, over: W >= ws(T) }; };
      var lo = 1, hi = 0;
      for (var s = 1; s <= 12; s += 0.01) { var q = f(s); if (q.W <= 0 || q.T < -20) break; if (q.over) { hi = s; break; } lo = s; }
      if (!hi) return null;
      for (var i = 0; i < 60; i++) { var m = (lo + hi) / 2; if (f(m).over) hi = m; else lo = m; }
      var p = f(hi);
      return p.T >= T0 - 5 ? p : null;
    }
    function li(list) { return '<ul>' + list.map(function (x) { return '<li>' + bi(x[0], x[1]) + '</li>'; }).join('') + '</ul>'; }
    function f1(x) { return x.toFixed(1); }
    function classify(a, b) {
      var dT = b.T - a.T, dW = b.W - a.W, dh = b.h - a.h;
      var tT = 0.3, tW = 0.0002, th = 3;
      var up = dW > tW, down = dW < -tW, warm = dT > tT, cool = dT < -tT;
      var adp = (down && !warm) ? adpOf(a, b) : null;
      if (!up && !down && !warm && !cool) return { th: 'ไม่มีการเปลี่ยนแปลง', en: 'No change', dir: ['จุดทั้งสองเกือบเป็นจุดเดียวกัน', 'The two points are almost the same'], eq: [] };
      if (!up && !down && warm) return { th: 'การทำร้อนแบบความร้อนสัมผัส (Sensible heating)', en: 'Sensible heating',
        dir: ['เส้นแนวนอนไปทางขวา: อุณหภูมิเพิ่ม W และจุดน้ำค้างคงที่ φ ลดลง', 'Horizontal line to the right: temperature rises; W and dew point stay the same; φ falls'],
        eq: [['ขดลวดความร้อนไฟฟ้า (electric heating coil)', 'Electric heating coil'], ['ขดลวดน้ำร้อนหรือไอน้ำ (hot-water / steam coil)', 'Hot-water or steam coil'], ['ฮีตปั๊ม (heat pump) — ประหยัดพลังงานกว่าฮีตเตอร์ไฟฟ้า', 'Heat pump — more efficient than electric heating'], ['ฮีตเตอร์อากาศพลังงานแสงอาทิตย์ สำหรับงานอบแห้ง', 'Solar air heater, e.g. for drying']] };
      if (!up && !down && cool) return { th: 'การทำเย็นแบบความร้อนสัมผัส (Sensible cooling)', en: 'Sensible cooling',
        dir: ['เส้นแนวนอนไปทางซ้าย: อุณหภูมิลด W คงที่ φ เพิ่มขึ้น ไม่มีน้ำควบแน่น', 'Horizontal line to the left: temperature falls; W constant; φ rises; no condensation'],
        eq: [['ขดลวดน้ำเย็นหรืออีวาพอเรเตอร์ที่ผิวขดลวดอุ่นกว่าจุดน้ำค้าง ' + f1(a.tdp) + ' °C (เพื่อไม่ให้น้ำควบแน่น)', 'Chilled-water coil or evaporator with a surface warmer than the dew point ' + f1(a.tdp) + ' °C (so no water condenses)'], ['เครื่องแลกเปลี่ยนความร้อนอากาศ–อากาศ (heat recovery) เมื่อมีอากาศเย็นกว่าให้ใช้', 'Air-to-air heat exchanger (heat recovery) when cooler exhaust air is available']] };
      if (down && !warm) return { th: cool ? 'การทำเย็นและลดความชื้น (Cooling & dehumidifying)' : 'การลดความชื้นที่อุณหภูมิเกือบคงที่', en: cool ? 'Cooling & dehumidifying' : 'Dehumidifying at nearly constant temperature',
        dir: [cool ? 'ลงไปทางซ้าย: อุณหภูมิและ W ลดลง น้ำควบแน่นออกจากอากาศ' : 'ลงในแนวตั้ง: W ลดลงโดยอุณหภูมิเกือบเท่าเดิม', cool ? 'Down and to the left: temperature and W fall; water condenses out' : 'Straight down: W falls while the temperature stays about the same'],
        eq: (cool ? [['อีวาพอเรเตอร์ของเครื่องปรับอากาศ (DX coil) หรือขดลวดน้ำเย็นจาก chiller', 'Air-conditioner evaporator (DX coil) or chilled-water coil from a chiller'],
                     [adp ? 'ผิวขดลวดต้องเย็นถึงจุดน้ำค้างอุปกรณ์ (ADP) ≈ ' + f1(adp.T) + ' °C — ต่อเส้น 1→2 ไปจนชนเส้นอิ่มตัว' : 'ผิวขดลวดต้องเย็นกว่าจุดน้ำค้างของอากาศขาออก ≈ ' + f1(b.tdp) + ' °C (เส้น 1→2 ไม่ตัดเส้นอิ่มตัว จึงอาจต้องใช้ขดลวด 2 ชุดหรืออุ่นซ้ำ)', adp ? 'The coil surface must reach the apparatus dew point (ADP) ≈ ' + f1(adp.T) + ' °C — extend line 1→2 to the saturation curve' : 'The coil surface must be colder than the leaving air’s dew point ≈ ' + f1(b.tdp) + ' °C (line 1→2 does not meet the saturation curve, so two coils or reheat may be needed)'],
                     ['ต้องมีถาดรองและท่อระบายน้ำทิ้ง (condensate drain)', 'Needs a condensate drain pan and pipe']]
                  : [['เครื่องลดความชื้น (dehumidifier) แบบทำเย็นแล้วอุ่นกลับ', 'Refrigerant dehumidifier (cool, then reheat with condenser heat)'], ['ขดลวดเย็น + ขดลวดอุ่นซ้ำ (cooling coil + reheat)', 'Cooling coil followed by a reheat coil'], ['วงล้อสารดูดความชื้น (desiccant wheel) ร่วมกับขดลวดเย็น', 'Desiccant wheel combined with a cooling coil']]), adp: adp };
      if (down && warm) return Math.abs(dh) <= th
        ? { th: 'การลดความชื้นด้วยสารดูดความชื้น (Chemical dehumidification)', en: 'Chemical (desiccant) dehumidification',
            dir: ['ขึ้นไปทางขวาล่างตามเส้นเอนทาลปีเกือบคงที่: ความชื้นถูกดูดออก ความร้อนแฝงกลายเป็นความร้อนสัมผัส อากาศจึงร้อนขึ้น', 'Down and to the right at nearly constant enthalpy: moisture is adsorbed and its latent heat becomes sensible heat, so the air warms'],
            eq: [['วงล้อสารดูดความชื้น (desiccant wheel) เช่น ซิลิกาเจล', 'Desiccant wheel, e.g. silica gel'], ['ถังสารดูดความชื้นแบบอยู่กับที่ (packed bed) สำหรับงานอบแห้ง', 'Fixed (packed-bed) desiccant, for drying']] }
        : { th: 'การทำร้อนและลดความชื้น (Heating & drying)', en: 'Heating & drying',
            dir: ['ลงไปทางขวา: อุณหภูมิเพิ่ม W ลด อากาศร้อนและแห้งขึ้นมาก', 'Down and to the right: temperature rises and W falls; the air gets much hotter and drier'],
            eq: [['ลดความชื้นก่อน (ขดลวดเย็นหรือสารดูดความชื้น) แล้วตามด้วยฮีตเตอร์', 'Dehumidify first (cooling coil or desiccant), then heat'], ['ฮีตปั๊มอบแห้ง (heat-pump dryer) — ใช้ทั้งด้านเย็นและด้านร้อน', 'Heat-pump dryer — uses both its cold and hot sides']] };
      if (up && cool) {
        if (Math.abs(dh) <= th) return { th: 'การทำเย็นแบบระเหย (Evaporative cooling)', en: 'Evaporative cooling',
          dir: ['ขึ้นไปทางซ้ายตามเส้นกระเปาะเปียก (เอนทาลปีเกือบคงที่): น้ำระเหยดึงความร้อนจากอากาศ อุณหภูมิลด W เพิ่ม — เย็นได้ต่ำสุดถึง T<sub>wb</sub> = ' + f1(a.twb) + ' °C', 'Up and to the left along the wet-bulb line (nearly constant enthalpy): evaporating water takes heat from the air; temperature falls, W rises — it cannot go below T<sub>wb</sub> = ' + f1(a.twb) + ' °C'],
          eq: [['แผ่นทำความเย็นแบบระเหย (evaporative pad / evaporative cooler) เช่น โรงเรือนระบบอีแวป', 'Evaporative pad / evaporative cooler, e.g. an evaporative-cooled greenhouse'], ['พัดลมไอน้ำ / พ่นหมอก (mist fan)', 'Mist fan'], ['เครื่องล้างอากาศ (air washer) ใช้น้ำหมุนเวียน', 'Air washer with recirculated water'], ['เหมาะกับอากาศร้อนแห้ง — ถ้าอากาศชื้นอยู่แล้วจะเย็นได้น้อย', 'Best in hot, dry climates — little cooling if the air is already humid']] };
        if (dh < 0) return { th: 'การทำเย็นและเพิ่มความชื้น', en: 'Cooling & humidifying',
          dir: ['ขึ้นไปทางซ้ายแต่เอนทาลปีลดลง: ต้องดึงความร้อนออกด้วยน้ำเย็น', 'Up and to the left with enthalpy falling: heat must be removed with chilled water'],
          eq: [['เครื่องล้างอากาศพ่นน้ำเย็น (air washer with chilled-water spray)', 'Air washer with chilled-water spray']] };
        return { th: 'การเพิ่มความชื้นด้วยน้ำอุ่น/ไอน้ำ (อุณหภูมิลดเล็กน้อย)', en: 'Humidifying with warm water or steam (slight cooling)',
          dir: ['ขึ้นไปทางซ้ายแต่เอนทาลปีเพิ่มขึ้น: ต้องเติมพลังงานด้วยน้ำอุ่นหรือไอน้ำ', 'Up and to the left with enthalpy rising: energy is added with warm water or steam'],
          eq: [['เครื่องล้างอากาศพ่นน้ำอุ่น (heated air washer)', 'Heated air washer'], ['เครื่องเพิ่มความชื้นแบบไอน้ำ (steam humidifier)', 'Steam humidifier']] };
      }
      if (up && !warm && !cool) return { th: 'การเพิ่มความชื้นที่อุณหภูมิคงที่', en: 'Humidifying at constant temperature',
        dir: ['ขึ้นในแนวตั้ง: W และ φ เพิ่มโดยอุณหภูมิเท่าเดิม', 'Straight up: W and φ rise at the same temperature'],
        eq: [['เครื่องเพิ่มความชื้นแบบฉีดไอน้ำ (steam injection humidifier) — ไอน้ำอิ่มตัวทำให้อุณหภูมิแทบไม่เปลี่ยน', 'Steam-injection humidifier — saturated steam barely changes the temperature']] };
      return { th: 'การทำร้อนและเพิ่มความชื้น (Heating & humidifying)', en: 'Heating & humidifying',
        dir: ['ขึ้นไปทางขวา: อุณหภูมิและ W เพิ่มขึ้น', 'Up and to the right: temperature and W both rise'],
        eq: [['ฮีตเตอร์ (ขดลวดความร้อน) ตามด้วยเครื่องเพิ่มความชื้นแบบไอน้ำ', 'Heating coil followed by a steam humidifier'], ['เครื่องล้างอากาศพ่นน้ำร้อน (heated air washer)', 'Air washer with heated water spray'], ['ใช้ในห้องอบ/ห้องบ่ม และระบบปรับอากาศฤดูหนาว', 'Used in curing/proving rooms and winter air conditioning']] };
    }
    function analyse(a, b) {
      if (!anaBox) return;
      var c = classify(a, b);
      var V = isFinite(params.V) ? Math.max(0, params.V) : 0;
      var mda = V / a.v / 60;                       // kg dry air per second
      var Q = mda * (b.h - a.h), Wt = mda * (b.W - a.W) * 3600;
      var hx = hOf(b.T, a.W), qs = hx - a.h, ql = b.h - hx;
      var shr = (qs * ql > 0 && Math.abs(qs + ql) > 0.01) ? qs / (qs + ql) : null;
      var heatTxt = Q >= 0 ? bi('ต้องเติมความร้อน', 'Heat to add') : bi('ต้องดึงความร้อนออก (ภาระทำความเย็น)', 'Heat to remove (cooling load)');
      var waterTxt = Wt >= 0 ? bi('น้ำที่ต้องเติมให้อากาศ', 'Water to add') : bi('น้ำที่ควบแน่น/ถูกดึงออก', 'Water condensed / removed');
      var html = '<div class="psy-ana">' +
        '<p class="psy-kind">' + bi('ชนิดกระบวนการ: ', 'Process: ') + '<b>' + bi(c.th, c.en) + '</b></p>' +
        '<p class="small">' + bi(c.dir[0], c.dir[1]) + '</p>' +
        '<div class="cols" style="margin:10px 0">' +
          '<div class="panel"><h4>' + bi('ต่อ 1 kg อากาศแห้ง', 'Per kg of dry air') + '</h4>' +
            '<p class="small" style="margin:4px 0">Δh = <b>' + signed(b.h - a.h, 1) + '</b> kJ/kg<sub>da</sub></p>' +
            '<p class="small" style="margin:4px 0">' + bi('ความร้อนสัมผัส', 'Sensible') + ' = <b>' + signed(qs, 1) + '</b> · ' + bi('ความร้อนแฝง', 'Latent') + ' = <b>' + signed(ql, 1) + '</b> kJ/kg<sub>da</sub></p>' +
            (shr !== null ? '<p class="small" style="margin:4px 0">SHR = <b>' + shr.toFixed(2) + '</b></p>' : '') +
            '<p class="small" style="margin:4px 0">ΔW = <b>' + signed((b.W - a.W) * 1000, 2) + '</b> g/kg<sub>da</sub></p></div>' +
          '<div class="panel"><h4>' + bi('ที่อัตราการไหล ', 'At an airflow of ') + Math.round(V).toLocaleString('en-US') + ' m³/min</h4>' +
            '<p class="small" style="margin:4px 0">' + bi('มวลอากาศแห้ง', 'Dry-air mass flow') + ' ṁ = V/v₁ = <b>' + mda.toFixed(2) + '</b> kg/s</p>' +
            '<p class="small" style="margin:4px 0">' + heatTxt + ' = <b>' + Math.abs(Q).toFixed(1) + '</b> kW (' + Math.round(Math.abs(Q) * 3412.142).toLocaleString('en-US') + ' BTU/hr, ' + (Math.abs(Q) / 3.517).toFixed(2) + ' TR)</p>' +
            '<p class="small" style="margin:4px 0">' + waterTxt + ' = <b>' + Math.abs(Wt).toFixed(1) + '</b> kg/h</p></div>' +
        '</div>' +
        (c.eq.length ? '<div class="box tip" style="margin:10px 0 0"><span class="label">' + bi('อุปกรณ์ที่เหมาะสม', 'Suitable equipment') + '</span>' + li(c.eq) + (equipKeys(c.eq).length ? '<div class="eq-grid eq-small">' + equipKeys(c.eq).map(equipCard).join('') + '</div>' : '') + '</div>' : '') +
        '</div>';
      anaBox.innerHTML = html;
      if (c.adp) {
        el('path', { d: path([[b.T, b.W], [c.adp.T, c.adp.W]]), class: 'psy-adp' }, overlay);
        el('circle', { cx: X(c.adp.T), cy: Y(c.adp.W), r: 5, class: 'psy-adp-pt' }, overlay);
        txt(X(c.adp.T) - 8, Y(c.adp.W) - 8, 'ADP', { class: 'psy-ptlab', 'text-anchor': 'end' }, overlay);
      }
    }

    /* ---- modes: 'read' = one point; otherwise a process with editable start/end ---- */
    var mode = 'read';
    var single = root.querySelector('[data-single]');
    var pctl = root.querySelector('[data-pctl]');

    function setPoint(T, W, fromSlider) {
      W = Math.max(0.0002, Math.min(W, ws(T), WMAX));
      pts = [state(T, W)]; mix = null;
      if (!fromSlider) { sT.value = T.toFixed(1); sRH.value = Math.round(pts[0].rh * 100); }
      root.querySelector('[data-tval]').textContent = (+sT.value).toFixed(1) + ' °C';
      root.querySelector('[data-rhval]').textContent = sRH.value + ' %';
      render();
    }
    function fromSliders() { var T = +sT.value; setPoint(T, wFrom(T, +sRH.value / 100), true); }

    function svgPoint(evt) {
      var pt = svg.createSVGPoint(); pt.x = evt.clientX; pt.y = evt.clientY;
      var p = pt.matrixTransform(svg.getScreenCTM().inverse());
      return { T: Math.max(T0, Math.min(T1, T0 + (p.x - L) / (R - L) * (T1 - T0))), W: Math.max(0.0002, (BOT - p.y) / (BOT - TOP) * WMAX), x: p.x, y: p.y };
    }

    /* ---- process definitions: editable fields, compute(), drag rules ---- */
    function byRh(T, rh) { return state(T, Math.min(wFrom(T, rh), WMAX)); }
    function alongWb(s, T2) { return state(T2, wWb(T2, s.twb)); }
    function wbToRh(s, rh) {
      var lo = s.twb, hi = Math.max(s.T, 60);
      for (var i = 0; i < 60; i++) { var m = (lo + hi) / 2; if (rhFrom(m, wWb(m, s.twb)) > rh) lo = m; else hi = m; }
      return alongWb(s, (lo + hi) / 2);
    }
    function clampRh(T, W) { return Math.max(1, Math.min(100, rhFrom(T, Math.min(W, ws(T))) * 100)); }
    var F_T1 = ['T1', 'T<sub>db</sub>', 'T<sub>db</sub>', '°C', -5, 50, 0.5];
    var F_R1 = ['R1', 'φ', 'φ', '%', 1, 100, 1];
    var F_T2 = ['T2', 'T<sub>db</sub>', 'T<sub>db</sub>', '°C', -5, 50, 0.5];
    var F_R2 = ['R2', 'φ', 'φ', '%', 1, 100, 1];
    var G_START = ['จุดเริ่มต้น (1)', 'Start point (1)'];

    var PROCS = {
      free: {
        th: 'กำหนดจุดเริ่มต้น (1) และจุดสุดท้าย (2) ได้อิสระ', en: 'Set the start (1) and end (2) points freely',
        groups: [[G_START[0], G_START[1], [F_T1, F_R1]], ['จุดสุดท้าย (2)', 'End point (2)', [F_T2, F_R2]], ['อากาศ', 'Air', [['V', 'อัตราการไหล', 'Airflow', 'm³/min', 0, 100000, 10]]]],
        def: { T1: 35, R1: 50, T2: 15, R2: 90, V: 100 },
        compute: function (q) { return [byRh(q.T1, q.R1 / 100), byRh(q.T2, q.R2 / 100)]; },
        drag: function (q, i, T, W) { if (i === 0) { q.T1 = T; q.R1 = clampRh(T, W); } else { q.T2 = T; q.R2 = clampRh(T, W); } },
        check: function () { return null; }
      },
      heat: {
        th: 'การทำร้อน: W คงที่ → เส้นแนวนอน (ตัวอย่าง 8.5)', en: 'Heating: constant W → horizontal line (Example 8.5)',
        groups: [[G_START[0], G_START[1], [F_T1, F_R1]], ['จุดสิ้นสุด (2) — W คงที่', 'End point (2) — constant W', [F_T2]]],
        def: { T1: 5, R1: 80, T2: 45 },
        compute: function (q) { var a = byRh(q.T1, q.R1 / 100); return [a, state(Math.max(q.T2, a.tdp), a.W)]; },
        drag: function (q, i, T, W) { if (i === 0) { q.T1 = T; q.R1 = clampRh(T, W); } else q.T2 = T; },
        check: function (p) { return p[1].T < p[0].T ? ['จุดสิ้นสุดเย็นกว่าจุดเริ่ม: เป็นการทำเย็นแบบความร้อนสัมผัส (W คงที่)', 'The end is colder than the start: this is sensible cooling (constant W)'] : null; }
      },
      evap: {
        th: 'ทำเย็นแบบระเหย (พัดลมไอน้ำ): ตามเส้นกระเปาะเปียกคงที่ (ตัวอย่าง 8.2)', en: 'Evaporative cooling (fan): along a constant wet-bulb line (Example 8.2)',
        groups: [[G_START[0], G_START[1], [F_T1, F_R1]], ['จุดสิ้นสุด (2) — T<sub>wb</sub> คงที่', 'End point (2) — constant T<sub>wb</sub>', [F_T2]]],
        def: { T1: 35, R1: 33, T2: 22 },
        compute: function (q) { var a = byRh(q.T1, q.R1 / 100); return [a, alongWb(a, Math.max(q.T2, a.twb))]; },
        drag: function (q, i, T, W) { if (i === 0) { q.T1 = T; q.R1 = clampRh(T, W); } else q.T2 = T; },
        check: function (p) { return p[1].T <= p[1].twb + 0.05 ? ['ถึงเส้นอิ่มตัวแล้ว: การระเหยทำให้เย็นกว่า T<sub>wb</sub> ไม่ได้', 'Saturation reached: evaporation cannot cool below T<sub>wb</sub>'] : null; }
      },
      humid: {
        th: 'ทำร้อนและเพิ่มความชื้น: ขึ้นไปทางขวา (ตัวอย่าง 8.3)', en: 'Heating & humidifying: up and to the right (Example 8.3)',
        groups: [[G_START[0], G_START[1], [F_T1, F_R1]], ['จุดสิ้นสุด (2)', 'End point (2)', [F_T2, F_R2]]],
        def: { T1: 25, R1: 60, T2: 40, R2: 40 },
        compute: function (q) { return [byRh(q.T1, q.R1 / 100), byRh(q.T2, q.R2 / 100)]; },
        drag: function (q, i, T, W) { if (i === 0) { q.T1 = T; q.R1 = clampRh(T, W); } else { q.T2 = T; q.R2 = clampRh(T, W); } },
        check: function (p) { return (p[1].T < p[0].T || p[1].W < p[0].W) ? ['จุดสิ้นสุดไม่ได้อยู่ขวาบนของจุดเริ่ม จึงไม่ใช่การทำร้อนและเพิ่มความชื้น', 'The end is not up and to the right of the start, so this is not heating & humidifying'] : null; }
      },
      dehum: {
        th: 'ทำเย็นและลดความชื้น: ลงไปทางซ้าย น้ำควบแน่นออก (ตัวอย่าง 8.6)', en: 'Cooling & dehumidifying: down and to the left; water condenses out (Example 8.6)',
        groups: [[G_START[0], G_START[1], [F_T1, F_R1]], ['จุดสิ้นสุด (2)', 'End point (2)', [F_T2, F_R2]]],
        def: { T1: 35, R1: 45, T2: 11.5, R2: 90 },
        compute: function (q) { return [byRh(q.T1, q.R1 / 100), byRh(q.T2, q.R2 / 100)]; },
        drag: function (q, i, T, W) { if (i === 0) { q.T1 = T; q.R1 = clampRh(T, W); } else { q.T2 = T; q.R2 = clampRh(T, W); } },
        check: function (p) { return (p[1].T > p[0].T || p[1].W > p[0].W) ? ['จุดสิ้นสุดไม่ได้อยู่ซ้ายล่างของจุดเริ่ม จึงไม่ใช่การทำเย็นและลดความชื้น', 'The end is not down and to the left of the start, so this is not cooling & dehumidifying'] : null; }
      },
      cooler: {
        th: 'Evaporative cooler: ตามเส้นกระเปาะเปียกจนถึง %RH ที่กำหนด (ตัวอย่าง 8.7)', en: 'Evaporative cooler: along the wet-bulb line up to the set %RH (Example 8.7)',
        groups: [[G_START[0], G_START[1], [F_T1, F_R1]], ['จุดสิ้นสุด (2) — T<sub>wb</sub> คงที่', 'End point (2) — constant T<sub>wb</sub>', [F_R2]]],
        def: { T1: 35, R1: 20, R2: 90 },
        compute: function (q) { var a = byRh(q.T1, q.R1 / 100); return [a, wbToRh(a, Math.max(q.R2, a.rh * 100) / 100)]; },
        drag: function (q, i, T, W) {
          if (i === 0) { q.T1 = T; q.R1 = clampRh(T, W); }
          else { var a = byRh(q.T1, q.R1 / 100), b = alongWb(a, Math.max(a.twb, Math.min(T, a.T))); q.R2 = Math.min(100, b.rh * 100); }
        },
        check: function (p) { return p[1].rh < p[0].rh + 0.005 ? ['φ ปลายต้องสูงกว่า φ ต้น', 'The end φ must be higher than the start φ'] : null; }
      },
      mix: {
        th: 'การผสมอากาศ: C อยู่บนเส้นตรง AB ใกล้ด้านที่ปริมาณมากกว่า', en: 'Mixing: C lies on line AB, nearer the larger flow',
        groups: [['อากาศ A', 'Air A', [['TA', 'T<sub>db</sub>', 'T<sub>db</sub>', '°C', -5, 50, 0.5], ['RA', 'φ', 'φ', '%', 1, 100, 1], ['VA', 'อัตราการไหล', 'Flow', 'm³/min', 0, 100000, 100]]],
                 ['อากาศ B', 'Air B', [['TB', 'T<sub>db</sub>', 'T<sub>db</sub>', '°C', -5, 50, 0.5], ['RB', 'φ', 'φ', '%', 1, 100, 1], ['VB', 'อัตราการไหล', 'Flow', 'm³/min', 0, 100000, 100]]]],
        def: { TA: 40, RA: 60, VA: 3000, TB: 25, RB: 40, VB: 7000 },
        compute: function (q) {
          var a = byRh(q.TA, q.RA / 100), b = byRh(q.TB, q.RB / 100);
          var ma = Math.max(0, q.VA) / a.v, mb = Math.max(0, q.VB) / b.v, tot = (ma + mb) || 1;
          var W = (ma * a.W + mb * b.W) / tot, h = (ma * a.h + mb * b.h) / tot;
          mix = state(tOnH(h, W), W);
          return [a, b];
        },
        drag: function (q, i, T, W) { if (i === 0) { q.TA = T; q.RA = clampRh(T, W); } else { q.TB = T; q.RB = clampRh(T, W); } },
        check: function () { return null; }
      }
    };
    var params = {};

    function buildPanel(k) {
      var P = PROCS[k], html = '';
      P.groups.forEach(function (g) {
        html += '<fieldset class="psy-group"><legend>' + bi(g[0], g[1]) + '</legend>';
        g[2].forEach(function (f) {
          html += '<label>' + f[1] + ' <input type="number" data-f="' + f[0] + '" min="' + f[4] + '" max="' + f[5] + '" step="' + f[6] + '"> <span class="muted">' + f[3] + '</span></label>';
        });
        html += '</fieldset>';
      });
      html += '<button type="button" class="btn" data-reset>' + bi('ใช้ค่าตัวอย่าง', 'Example values') + '</button>';
      pctl.innerHTML = html;
      pctl.querySelectorAll('input[data-f]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          var v = parseFloat(inp.value);
          if (isFinite(v)) { params[inp.getAttribute('data-f')] = v; runProc(false); }
        });
        inp.addEventListener('change', function () { syncPanel(true); });
      });
      pctl.querySelector('[data-reset]').addEventListener('click', function () { params = Object.assign({}, P.def); runProc(true); });
    }
    function syncPanel(all) {
      pctl.querySelectorAll('input[data-f]').forEach(function (inp) {
        if (!all && document.activeElement === inp) return;
        var k = inp.getAttribute('data-f'), v = params[k];
        inp.value = (k.charAt(0) === 'V') ? Math.round(v) : (Math.round(v * 10) / 10);
      });
    }
    function runProc(sync) {
      var P = PROCS[mode];
      mix = null;
      pts = P.compute(params);
      if (sync) syncPanel(false);
      var warn = P.check(pts);
      if (cap) cap.innerHTML = bi(P.th, P.en) + (warn ? '<span class="psy-warn">⚠ ' + bi(warn[0], warn[1]) + '</span>' : '') +
        '<span class="psy-hint">' + bi('ลากจุดบนแผนภูมิ หรือพิมพ์ค่าในช่องด้านบน', 'Drag the points on the chart or type values above') + '</span>';
      render();
    }

    function setMode(k) {
      mode = k;
      root.querySelectorAll('[data-proc]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-proc') === k)); });
      if (k === 'read') {
        if (single) single.hidden = false; pctl.hidden = true; pctl.innerHTML = '';
        if (cap) cap.innerHTML = bi('คลิกหรือลากบนแผนภูมิ หรือเลื่อนแถบ เพื่อเลือกสภาวะอากาศ', 'Click or drag on the chart, or move the sliders, to pick an air state');
        fromSliders();
      } else {
        if (single) single.hidden = true; pctl.hidden = false;
        params = Object.assign({}, PROCS[k].def);
        buildPanel(k);
        runProc(true);
      }
    }

    /* ---- dragging: read mode moves the point; process mode moves the nearest point ---- */
    var dragging = false, dragIdx = 0;
    function dragTo(e) {
      var p = svgPoint(e);
      if (mode === 'read') { setPoint(p.T, p.W); return; }
      PROCS[mode].drag(params, dragIdx, Math.round(p.T * 10) / 10, p.W);
      runProc(true);
    }
    hit.addEventListener('pointerdown', function (e) {
      dragging = true; try { hit.setPointerCapture(e.pointerId); } catch (err) { /* capture not available */ }
      if (mode !== 'read') {
        var p = svgPoint(e), best = 0, bd = Infinity;
        pts.forEach(function (s, i) { var d = Math.hypot(X(s.T) - p.x, Y(s.W) - p.y); if (d < bd) { bd = d; best = i; } });
        dragIdx = best;
      }
      dragTo(e);
    });
    hit.addEventListener('pointermove', function (e) { if (dragging) dragTo(e); });
    hit.addEventListener('pointerup', function () { dragging = false; });
    if (sT) { sT.addEventListener('input', fromSliders); sRH.addEventListener('input', fromSliders); }
    root.querySelectorAll('[data-proc]').forEach(function (btn) {
      btn.addEventListener('click', function () { setMode(btn.getAttribute('data-proc')); });
    });

    if (freeMode) { setMode('free'); return; }
    sT.value = 38.7; sRH.value = 45;
    setMode('read');
  }

  var INIT = { transform2d: initTransform, fourier: initFourier, pulse: initPulse, lsq: initLsq, family: initFamily, 'second-order': initSecondOrder, psychro: initPsychro, equip: initEquip };

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.widget[data-widget]').forEach(function (el) {
      var fn = INIT[el.getAttribute('data-widget')];
      if (fn) fn(el);
    });
  });
})();

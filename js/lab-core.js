/* ==========================================================================
   Shared helpers for the interactive tools, and the multiple-choice quiz.
   Load before cal2-widgets.js / la-widgets.js.
   ========================================================================== */
(function () {
  'use strict';
  var PI = Math.PI, cos = Math.cos, sin = Math.sin;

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

  window.LAB = { bi: bi, css: css, fmt: fmt, el: el, integrate: integrate, buttons: buttons, slider: slider, row: row, readout: readout, ro: ro, canvas: canvas, view: view, axes: axes, poly: poly, dot: dot, arrow: arrow, sample: sample, drag: drag };

  document.addEventListener('DOMContentLoaded', function () {
    Array.prototype.forEach.call(document.querySelectorAll('[data-quiz]'), initQuiz);
  });
})();

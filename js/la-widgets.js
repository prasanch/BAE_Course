/* ==========================================================================
   Linear Algebra & ODE — interactive lab tools and random practice problems.
   Needs lab-core.js (and KaTeX).  <section class="widget" data-la="…">
   Tools: rref lines2 matmul det2 vec compose kernel chareq svd harmonics
          slope classify decay laplace cards practice
   ========================================================================== */
(function () {
  'use strict';
  var L = window.LAB, bi = L.bi, css = L.css, fmt = L.fmt, el = L.el, buttons = L.buttons, slider = L.slider, row = L.row,
    readout = L.readout, ro = L.ro, canvas = L.canvas, view = L.view, axes = L.axes, poly = L.poly, dot = L.dot, arrow = L.arrow, drag = L.drag;
  var PI = Math.PI, sin = Math.sin, cos = Math.cos, exp = Math.exp, sqrt = Math.sqrt, abs = Math.abs;

  function tex(s, display) {
    return window.katex ? window.katex.renderToString(s, { throwOnError: false, displayMode: !!display }) : s;
  }
  function T(s) { return tex(s); }
  function D(s) { return '<div class="math">' + tex(s, true) + '</div>'; }
  function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function rnz(a, b) { var x; do { x = rint(a, b); } while (!x); return x; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function num(x) { var s = fmt(x, 2); return s.replace(/\.?0+$/, '') || '0'; }
  function sgn(x, first) { /* "+ 3", "− 3" for building expressions */
    if (first) return x < 0 ? '-' + abs(x) : String(x);
    return x < 0 ? ' - ' + abs(x) : ' + ' + x;
  }
  function term(c, v, first) { /* c·v with tidy signs/ones */
    if (!c) return first ? '' : '';
    var a = abs(c), s = (a === 1 && v ? '' : String(a)) + v;
    return first ? (c < 0 ? '-' : '') + s : (c < 0 ? ' - ' : ' + ') + s;
  }
  function poly1(cs, vs) { /* list of coefficients and variables */
    var out = '', f = true;
    cs.forEach(function (c, i) { if (c) { out += term(c, vs[i], f); f = false; } });
    return out || '0';
  }
  function tx(th, en) { var l = document.documentElement.getAttribute('data-lang'); return l === 'en' ? en : l === 'both' ? th + ' / ' + en : th; }
  function isDark() { return window.LAODE && window.LAODE.currentTheme() === 'dark'; }

  /* ---- exact fractions ---- */
  function gcd(a, b) { a = abs(a); b = abs(b); while (b) { var t = a % b; a = b; b = t; } return a || 1; }
  function Fr(n, d) { d = d || 1; if (d < 0) { n = -n; d = -d; } var g = gcd(n, d); this.n = n / g; this.d = d / g; }
  Fr.prototype = {
    add: function (o) { return new Fr(this.n * o.d + o.n * this.d, this.d * o.d); },
    sub: function (o) { return new Fr(this.n * o.d - o.n * this.d, this.d * o.d); },
    mul: function (o) { return new Fr(this.n * o.n, this.d * o.d); },
    div: function (o) { return new Fr(this.n * o.d, this.d * o.n); },
    neg: function () { return new Fr(-this.n, this.d); },
    zero: function () { return this.n === 0; },
    one: function () { return this.n === this.d; },
    val: function () { return this.n / this.d; },
    tex: function () { return this.d === 1 ? String(this.n) : (this.n < 0 ? '-' : '') + '\\tfrac{' + abs(this.n) + '}{' + this.d + '}'; },
    str: function () { return this.d === 1 ? String(this.n) : this.n + '/' + this.d; }
  };
  function parseFr(s) {
    s = String(s).trim().replace(/−/g, '-').replace(/\s/g, '');
    if (!s) return null;
    var m = s.match(/^(-?\d+)\/(-?\d+)$/);
    if (m) return +m[2] ? new Fr(+m[1], +m[2]) : null;
    if (/^-?\d+$/.test(s)) return new Fr(+s, 1);
    if (/^-?\d*\.\d+$/.test(s)) { var p = s.split('.')[1].length, k = Math.pow(10, p); return new Fr(Math.round(+s * k), k); }
    return null;
  }
  function parseNum(s) {
    s = String(s).trim().replace(/−/g, '-').replace(/\s/g, '').replace(/^\+/, '');
    var m = s.match(/^(-?\d*\.?\d+)\/(-?\d*\.?\d+)$/);
    if (m) return +m[2] ? +m[1] / +m[2] : NaN;
    return s === '' ? NaN : +s;
  }
  function matTex(M, aug) {
    var c = M[0].length, spec = aug ? 'c'.repeat(c - aug) + '|' + 'c'.repeat(aug) : 'c'.repeat(c);
    return '\\left[\\begin{array}{' + spec + '}' + M.map(function (r) { return r.map(function (x) { return x.tex ? x.tex() : num(x); }).join(' & '); }).join(' \\\\ ') + '\\end{array}\\right]';
  }

  var W = {};

  /* ======================================================================
     rref — row-reduction lab with your own row operations or hints
     ====================================================================== */
  W.rref = function (body, root) {
    var PRE = [
      [bi('ตอบเดียว', 'Unique'), [[1, 1, 1, 6], [0, 2, 5, -4], [2, 5, -1, 27]]],
      [bi('ไม่จำกัด', 'Infinite'), [[1, 2, -1, 3], [2, 4, 1, 3], [3, 6, 0, 6]]],
      [bi('ไม่มีคำตอบ', 'None'), [[1, -1, 2, 1], [2, 1, 1, 5], [3, 0, 3, 2]]],
      ['2 × 2', [[5, 1, 3], [2, -1, 4]]],
      [bi('หาเส้นโค้ง', 'Curve fit'), [[1, 1, 1, 6], [4, 2, 1, 11], [9, 3, 1, 18]]]
    ];
    var M, start, hist = [], undo = [];
    var grid = document.createElement('div'); grid.className = 'la-grid';
    var show = document.createElement('div'); show.className = 'la-mat';
    var status = document.createElement('div'); status.className = 'la-status';
    var log = document.createElement('ol'); log.className = 'la-log';
    var ops = document.createElement('div'); ops.className = 'w-controls la-ops';
    function load(A) {
      M = A.map(function (r) { return r.map(function (x) { return x instanceof Fr ? x : new Fr(x, 1); }); });
      start = M.map(function (r) { return r.slice(); }); hist = []; undo = []; buildGrid(); buildOps(); render();
    }
    function buildGrid() {
      var n = M.length, c = M[0].length;
      grid.style.gridTemplateColumns = 'repeat(' + (c - 1) + ', 54px) 10px 54px';
      grid.innerHTML = '';
      M.forEach(function (r, i) {
        r.forEach(function (x, j) {
          if (j === c - 1) grid.appendChild(el('<span class="la-bar"></span>'));
          var inp = el('<input type="text" inputmode="decimal" value="' + start[i][j].str() + '" aria-label="a' + (i + 1) + (j + 1) + '">');
          inp.addEventListener('change', function () {
            var v = parseFr(inp.value); if (!v) { inp.value = start[i][j].str(); return; }
            start[i][j] = v; M = start.map(function (q) { return q.slice(); }); hist = []; undo = []; render();
          });
          grid.appendChild(inp);
        });
      });
    }
    function rowOpts() { return M.map(function (_, i) { return '<option value="' + i + '">R' + (i + 1) + '</option>'; }).join(''); }
    function buildOps() {
      ops.innerHTML = '<select data-k="t" aria-label="operation">' +
        '<option value="add">R<sub>i</sub> → R<sub>i</sub> + k R<sub>j</sub></option><option value="scale">R<sub>i</sub> → k R<sub>i</sub></option><option value="swap">R<sub>i</sub> ↔ R<sub>j</sub></option></select>' +
        ' i <select data-k="i">' + rowOpts() + '</select> j <select data-k="j">' + rowOpts().replace('value="1"', 'value="1" selected') + '</select>' +
        ' k <input data-k="k" type="text" value="-2" style="width:64px">' +
        ' <button type="button" class="btn" data-k="go">' + bi('ทำ', 'Apply') + '</button>';
      ops.querySelector('[data-k="go"]').onclick = function () {
        var t = ops.querySelector('[data-k="t"]').value, i = +ops.querySelector('[data-k="i"]').value, j = +ops.querySelector('[data-k="j"]').value, k = parseFr(ops.querySelector('[data-k="k"]').value);
        if (t !== 'swap' && !k) { flash(bi('ใส่ค่า k เป็นตัวเลข เช่น -2 หรือ 1/3', 'Enter k as a number, e.g. -2 or 1/3')); return; }
        if (t === 'scale' && k.zero()) { flash(bi('คูณแถวด้วย 0 ไม่ได้ (ข้อมูลหาย)', 'You may not multiply a row by 0')); return; }
        if (t !== 'scale' && i === j) { flash(bi('เลือก i กับ j ให้ต่างกัน', 'Choose two different rows')); return; }
        apply(t, i, j, k, '');
      };
    }
    function flash(h) { status.innerHTML = '<span class="la-warn">' + h + '</span>'; }
    function apply(t, i, j, k, why) {
      undo.push(M.map(function (r) { return r.slice(); }));
      var lab;
      if (t === 'swap') { var x = M[i]; M[i] = M[j]; M[j] = x; lab = 'R_' + (i + 1) + '\\leftrightarrow R_' + (j + 1); }
      else if (t === 'scale') { M[i] = M[i].map(function (a) { return a.mul(k); }); lab = 'R_' + (i + 1) + '\\to ' + k.tex() + 'R_' + (i + 1); }
      else { M[i] = M[i].map(function (a, c) { return a.add(k.mul(M[j][c])); }); lab = 'R_' + (i + 1) + '\\to R_' + (i + 1) + (k.n < 0 ? ' - ' + k.neg().tex() : ' + ' + k.tex()) + 'R_' + (j + 1); }
      hist.push([lab, why]); render();
    }
    function nextStep() { /* Gauss–Jordan, one operation at a time */
      var n = M.length, c = M[0].length - 1, pr = 0;
      for (var col = 0; col < c && pr < n; col++) {
        var r = -1; for (var q = pr; q < n; q++) if (!M[q][col].zero()) { r = q; break; }
        if (r < 0) continue;
        if (r !== pr) return ['swap', pr, r, null, bi('สลับแถวให้ตัวนำไม่เป็น 0', 'swap to get a non-zero pivot')];
        if (!M[pr][col].one()) return ['scale', pr, 0, new Fr(1, 1).div(M[pr][col]), bi('ทำตัวนำให้เป็น 1', 'make the pivot 1')];
        for (q = 0; q < n; q++) if (q !== pr && !M[q][col].zero()) return ['add', q, pr, M[q][col].neg(), bi('กำจัดตัวเลขในหลักของตัวนำ', 'clear the pivot column')];
        pr++;
      }
      return null;
    }
    function render() {
      show.innerHTML = D(matTex(M, 1));
      log.innerHTML = hist.map(function (h) { return '<li>' + T(h[0]) + (h[1] ? ' <span class="muted small">' + h[1] + '</span>' : '') + '</li>'; }).join('');
      var s = nextStep();
      if (s) { status.innerHTML = bi('ยังไม่เป็น RREF — ขั้นต่อไปที่แนะนำ: ', 'Not yet RREF — suggested next step: ') + T(s[0] === 'swap' ? 'R_' + (s[1] + 1) + '\\leftrightarrow R_' + (s[2] + 1) : s[0] === 'scale' ? 'R_' + (s[1] + 1) + '\\to ' + s[3].tex() + 'R_' + (s[1] + 1) : 'R_' + (s[1] + 1) + '\\to R_' + (s[1] + 1) + (s[3].n < 0 ? ' - ' + s[3].neg().tex() : ' + ' + s[3].tex()) + 'R_' + (s[2] + 1)); return; }
      var n = M.length, c = M[0].length - 1, piv = [], bad = false;
      M.forEach(function (r) {
        var j = -1; for (var q = 0; q < c; q++) if (!r[q].zero()) { j = q; break; }
        if (j < 0 && !r[c].zero()) bad = true; if (j >= 0) piv.push(j);
      });
      var v = 'xyzw';
      if (bad) status.innerHTML = '<b>RREF ✓</b> ' + bi('มีแถว 0 = (ไม่ใช่ศูนย์) → <b>ไม่มีคำตอบ</b>', 'a row reads 0 = (non-zero) → <b>no solution</b>');
      else if (piv.length === c) status.innerHTML = '<b>RREF ✓</b> ' + bi('คำตอบเดียว: ', 'unique solution: ') + T(M.slice(0, c).map(function (r, i) { return v[i] + ' = ' + r[c].tex(); }).join(',\\; '));
      else {
        var free = []; for (var q = 0; q < c; q++) if (piv.indexOf(q) < 0) free.push(v[q]);
        status.innerHTML = '<b>RREF ✓</b> ' + bi('ตัวแปรอิสระ ', 'free variable(s) ') + T(free.join(', ')) + bi(' → <b>คำตอบมากมายไม่จำกัด</b>', ' → <b>infinitely many solutions</b>');
      }
    }
    var btns = row(
      el('<button type="button" class="btn">' + bi('ขั้นต่อไป', 'Next step') + '</button>'),
      el('<button type="button" class="btn">' + bi('ทำจนจบ', 'Finish') + '</button>'),
      el('<button type="button" class="btn">' + bi('ย้อนกลับ', 'Undo') + '</button>'),
      el('<button type="button" class="btn">' + bi('เริ่มใหม่', 'Reset') + '</button>'));
    btns.children[0].onclick = function () { var s = nextStep(); if (s) apply(s[0], s[1], s[2], s[3], s[4]); };
    btns.children[1].onclick = function () { var s, g = 0; while ((s = nextStep()) && g++ < 60) apply(s[0], s[1], s[2], s[3], s[4]); };
    btns.children[2].onclick = function () { if (undo.length) { M = undo.pop(); hist.pop(); render(); } };
    btns.children[3].onclick = function () { M = start.map(function (r) { return r.slice(); }); hist = []; undo = []; render(); };
    body.appendChild(buttons(PRE.map(function (p) { return p[0]; }), function (i) { load(PRE[i][1]); }));
    body.appendChild(el('<p class="small muted" style="margin:0 0 6px">' + bi('แก้ตัวเลขในตารางได้ (รับเศษส่วน เช่น 1/3)', 'Edit the entries (fractions such as 1/3 are fine)') + '</p>'));
    body.appendChild(grid); body.appendChild(ops); body.appendChild(btns); body.appendChild(show); body.appendChild(status); body.appendChild(log);
    load(PRE[0][1]);
  };

  /* ======================================================================
     lines2 — two equations, two lines
     ====================================================================== */
  W.lines2 = function (body) {
    var P = { a1: 5, b1: 1, c1: 3, a2: 2, b2: -1, c2: 4 }, out = readout(), sl = {};
    var cv = canvas(function (ctx, w, h) {
      var v = view(w, h, -6, 6, -6, 6);
      for (var g = -6; g <= 6; g++) { poly(ctx, [[v.X(g), 0], [v.X(g), h]], css('--line'), 1); poly(ctx, [[0, v.Y(g)], [w, v.Y(g)]], css('--line'), 1); }
      axes(ctx, v, w, h);
      function ln(a, b, c, col) {
        if (abs(b) > 1e-9) poly(ctx, [[0, v.Y((c - a * v.ix(0)) / b)], [w, v.Y((c - a * v.ix(w)) / b)]], col, 3);
        else if (abs(a) > 1e-9) poly(ctx, [[v.X(c / a), 0], [v.X(c / a), h]], col, 3);
      }
      ln(P.a1, P.b1, P.c1, css('--la')); ln(P.a2, P.b2, P.c2, css('--fa'));
      var d = P.a1 * P.b2 - P.a2 * P.b1, msg;
      if (abs(d) > 1e-9) {
        var x = (P.c1 * P.b2 - P.c2 * P.b1) / d, y = (P.a1 * P.c2 - P.a2 * P.c1) / d;
        dot(ctx, v.X(x), v.Y(y), css('--ink'), 6);
        msg = bi('ตัดกันจุดเดียว → คำตอบเดียว ', 'one intersection → unique solution ') + '(' + fmt(x, 3) + ', ' + fmt(y, 3) + ')';
      } else {
        var same = abs(P.a1 * P.c2 - P.a2 * P.c1) < 1e-9 && abs(P.b1 * P.c2 - P.b2 * P.c1) < 1e-9;
        msg = same ? bi('เส้นทับกัน → คำตอบมากมายไม่จำกัด', 'same line → infinitely many solutions') : bi('เส้นขนาน → ไม่มีคำตอบ', 'parallel lines → no solution');
      }
      out.innerHTML = '<span>' + T(P.a1 + 'x' + sgn(P.b1) + 'y = ' + P.c1) + ' , ' + T(P.a2 + 'x' + sgn(P.b2) + 'y = ' + P.c2) + '</span><span>det = <b>' + fmt(d, 2) + '</b></span><span><b>' + msg + '</b></span>';
    }, 340);
    ['a1', 'b1', 'c1', 'a2', 'b2', 'c2'].forEach(function (k) { sl[k] = slider(k.replace(/(\d)/, '<sub>$1</sub>'), -6, 6, 0.5, P[k], function (x) { P[k] = x; cv.redraw(); }); });
    body.appendChild(row(sl.a1, sl.b1, sl.c1)); body.appendChild(row(sl.a2, sl.b2, sl.c2));
    body.appendChild(buttons([bi('คำตอบเดียว', 'Unique'), bi('ขนาน', 'Parallel'), bi('ทับกัน', 'Same line')], function (i) {
      var s = [[5, 1, 3, 2, -1, 4], [1, 2, 4, 2, 4, 2], [1, 2, 4, 2, 4, 8]][i];
      ['a1', 'b1', 'c1', 'a2', 'b2', 'c2'].forEach(function (k, j) { P[k] = s[j]; sl[k].set(s[j]); }); cv.redraw();
    }));
    body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ======================================================================
     matmul — click a result entry to see "row · column"
     ====================================================================== */
  W.matmul = function (body) {
    var SZ = [[2, 2, 2], [2, 3, 2], [3, 2, 3], [2, 3, 1]], A, B, sz, sel = [0, 0];
    var wrap = document.createElement('div'); wrap.className = 'la-mm';
    var info = document.createElement('div'); info.className = 'la-status';
    function rnd() { A = []; B = []; for (var i = 0; i < sz[0]; i++) { A.push([]); for (var j = 0; j < sz[1]; j++) A[i].push(rint(-3, 4)); } for (i = 0; i < sz[1]; i++) { B.push([]); for (j = 0; j < sz[2]; j++) B[i].push(rint(-3, 4)); } }
    function prod() { return A.map(function (r) { return B[0].map(function (_, j) { return r.reduce(function (s, a, k) { return s + a * B[k][j]; }, 0); }); }); }
    function box(M, name, hl) {
      var d = el('<div class="la-mbox"><div class="la-mname">' + name + ' <span class="muted">(' + M.length + '×' + M[0].length + ')</span></div><div class="la-cells" style="grid-template-columns:repeat(' + M[0].length + ',48px)"></div></div>');
      M.forEach(function (r, i) { r.forEach(function (x, j) {
        var c = el('<input type="text" inputmode="numeric" value="' + x + '">');
        if (hl(i, j)) c.classList.add('hl');
        if (name === 'AB') { c.readOnly = true; c.classList.add('res'); c.onclick = function () { sel = [i, j]; render(); }; }
        else c.onchange = function () { var v = parseInt(c.value, 10); M[i][j] = isNaN(v) ? 0 : v; render(); };
        d.lastChild.appendChild(c);
      }); });
      return d;
    }
    function render() {
      var C = prod(); wrap.innerHTML = '';
      wrap.appendChild(box(A, 'A', function (i) { return i === sel[0]; })); wrap.appendChild(el('<span class="la-op">×</span>'));
      wrap.appendChild(box(B, 'B', function (i, j) { return j === sel[1]; })); wrap.appendChild(el('<span class="la-op">=</span>'));
      wrap.appendChild(box(C, 'AB', function (i, j) { return i === sel[0] && j === sel[1]; }));
      var i = sel[0], j = sel[1], parts = A[i].map(function (a, k) { return '(' + a + ')(' + B[k][j] + ')'; });
      info.innerHTML = bi('ตำแหน่ง ', 'Entry ') + T('(AB)_{' + (i + 1) + (j + 1) + '}') + bi(' = แถวที่ ' + (i + 1) + ' ของ A · หลักที่ ' + (j + 1) + ' ของ B', ' = row ' + (i + 1) + ' of A · column ' + (j + 1) + ' of B') + D(parts.join(' + ') + ' = ' + C[i][j]) +
        '<span class="small muted">' + bi('คลิกช่องในผลลัพธ์เพื่อดูช่องอื่น · ', 'Click another entry of AB · ') + (sz[0] === sz[2] ? bi('ลองกด “BA” เพื่อเทียบ', 'try “BA” to compare') : bi('BA หาไม่ได้หรือได้ขนาดอื่น', 'BA is undefined or a different size')) + '</span>';
    }
    var tools = row(el('<button type="button" class="btn">' + bi('สุ่มใหม่', 'Random') + '</button>'), el('<button type="button" class="btn">BA ?</button>'));
    tools.children[0].onclick = function () { rnd(); sel = [0, 0]; render(); };
    tools.children[1].onclick = function () {
      if (A[0].length !== B.length || B[0].length !== A.length) { info.innerHTML = bi('BA นิยามไม่ได้: จำนวนหลักของ B ≠ จำนวนแถวของ A', 'BA is undefined: columns of B ≠ rows of A'); return; }
      var BA = B.map(function (r) { return A[0].map(function (_, j) { return r.reduce(function (s, b, k) { return s + b * A[k][j]; }, 0); }); });
      info.innerHTML = D('BA = ' + matTex(BA) + (JSON.stringify(BA) === JSON.stringify(prod()) ? ' = AB' : ' \\ne AB'));
    };
    body.appendChild(buttons(SZ.map(function (s) { return '(' + s[0] + '×' + s[1] + ')(' + s[1] + '×' + s[2] + ')'; }), function (k) { sz = SZ[k]; rnd(); sel = [0, 0]; render(); }));
    body.appendChild(tools); body.appendChild(wrap); body.appendChild(info);
    sz = SZ[0]; A = [[2, -1], [0, 3]]; B = [[1, 4], [-2, 1]]; render();
  };

  /* ======================================================================
     det2 — drag the columns; det = signed area; the inverse
     ====================================================================== */
  W.det2 = function (body) {
    var a = [2, 0.5], b = [1, 1.5], out = readout(), V, which = null;
    var cv = canvas(function (ctx, w, h) {
      var v = V = view(w, h, -4, 4, -3.2, 3.2);
      for (var g = -5; g <= 5; g++) { poly(ctx, [[v.X(g), 0], [v.X(g), h]], css('--line'), 1); poly(ctx, [[0, v.Y(g)], [w, v.Y(g)]], css('--line'), 1); }
      axes(ctx, v, w, h);
      var d = a[0] * b[1] - b[0] * a[1];
      ctx.globalAlpha = 0.45;
      poly(ctx, [[v.X(0), v.Y(0)], [v.X(a[0]), v.Y(a[1])], [v.X(a[0] + b[0]), v.Y(a[1] + b[1])], [v.X(b[0]), v.Y(b[1])]], null, 0, d >= 0 ? css('--la-soft') : css('--warn-soft'));
      ctx.globalAlpha = 1;
      poly(ctx, [[v.X(0), v.Y(0)], [v.X(1), v.Y(0)], [v.X(1), v.Y(1)], [v.X(0), v.Y(1)], [v.X(0), v.Y(0)]], css('--muted'), 1);
      arrow(ctx, v.X(0), v.Y(0), v.X(a[0]), v.Y(a[1]), css('--la'), 3); arrow(ctx, v.X(0), v.Y(0), v.X(b[0]), v.Y(b[1]), css('--fa'), 3);
      dot(ctx, v.X(a[0]), v.Y(a[1]), css('--la'), 7); dot(ctx, v.X(b[0]), v.Y(b[1]), css('--fa'), 7);
      var A = '\\begin{bmatrix}' + num(a[0]) + ' & ' + num(b[0]) + '\\\\ ' + num(a[1]) + ' & ' + num(b[1]) + '\\end{bmatrix}';
      out.innerHTML = '<span>' + T('A = ' + A) + '</span><span>det A = <b>' + fmt(d, 2) + '</b> ' + (d < 0 ? bi('(พลิกด้าน)', '(orientation flipped)') : '') + '</span>' +
        (abs(d) < 1e-9 ? '<span><b>' + bi('det = 0 → ไม่มีอินเวอร์ส (คอลัมน์ขนานกัน)', 'det = 0 → no inverse (columns are parallel)') + '</b></span>'
          : '<span>' + T('A^{-1} = \\tfrac{1}{' + num(d) + '}\\begin{bmatrix}' + num(b[1]) + ' & ' + num(-b[0]) + '\\\\ ' + num(-a[1]) + ' & ' + num(a[0]) + '\\end{bmatrix}') + '</span>');
    }, 340);
    cv.addEventListener('pointerdown', function (e) {
      var r = cv.getBoundingClientRect(), x = V.ix(e.clientX - r.left), y = V.iy(e.clientY - r.top);
      which = Math.hypot(x - a[0], y - a[1]) < Math.hypot(x - b[0], y - b[1]) ? a : b;
    });
    drag(cv, function (x, y) { if (!which) return; which[0] = Math.round(V.ix(x) * 2) / 2; which[1] = Math.round(V.iy(y) * 2) / 2; cv.redraw(); });
    body.appendChild(el('<p class="small muted" style="margin:0 0 8px">' + bi('ลากปลายลูกศรสีน้ำเงิน (หลักที่ 1) และสีส้ม (หลักที่ 2) — สี่เหลี่ยมเส้นบางคือสี่เหลี่ยมหนึ่งหน่วย', 'Drag the blue (column 1) and orange (column 2) tips; the thin square is the unit square.') + '</p>'));
    body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ======================================================================
     vec — vector operations on draggable vectors
     ====================================================================== */
  W.vec = function (body) {
    var u = [3, 1], v = [1, 2.5], mode = 0, c = -2, out = readout(), V, which = null;
    var MODES = [bi('บวก', 'u + v'), bi('ลบ', 'u − v'), bi('ผลคูณจุดและมุม', 'Dot & angle'), bi('ภาพฉาย', 'Projection'), bi('ผลคูณไขว้ (พื้นที่)', 'Cross (area)'), bi('ระยะจุดถึงเส้น', 'Point to line')];
    var cl = slider('c', -8, 8, 0.5, c, function (x) { c = x; cv.redraw(); });
    var cv = canvas(function (ctx, w, h) {
      var vw = V = view(w, h, -5, 5, -3.6, 3.6), X = vw.X, Y = vw.Y, O = [X(0), Y(0)];
      for (var g = -6; g <= 6; g++) { poly(ctx, [[X(g), 0], [X(g), h]], css('--line'), 1); poly(ctx, [[0, Y(g)], [w, Y(g)]], css('--line'), 1); }
      axes(ctx, vw, w, h);
      var dt = u[0] * v[0] + u[1] * v[1], nu = Math.hypot(u[0], u[1]), nv = Math.hypot(v[0], v[1]), cr = u[0] * v[1] - u[1] * v[0], list = [];
      function lab(p, t, col) { ctx.fillStyle = col; ctx.font = '600 15px sans-serif'; ctx.fillText(t, X(p[0]) + 8, Y(p[1]) - 6); }
      if (mode === 5) {
        var a = v[0], b = v[1];
        if (abs(b) > 1e-9) poly(ctx, [[0, Y((-c - a * vw.ix(0)) / b)], [w, Y((-c - a * vw.ix(w)) / b)]], css('--ode'), 3);
        else if (abs(a) > 1e-9) poly(ctx, [[X(-c / a), 0], [X(-c / a), h]], css('--ode'), 3);
        var t = (a * u[0] + b * u[1] + c) / (a * a + b * b), F = [u[0] - a * t, u[1] - b * t];
        ctx.setLineDash([5, 4]); poly(ctx, [[X(u[0]), Y(u[1])], [X(F[0]), Y(F[1])]], css('--fa'), 2); ctx.setLineDash([]);
        arrow(ctx, X(F[0]), Y(F[1]), X(F[0] + a * 0.5), Y(F[1] + b * 0.5), css('--fa'), 2);
        dot(ctx, X(u[0]), Y(u[1]), css('--la'), 7); dot(ctx, X(v[0]), Y(v[1]), css('--fa'), 6); lab(u, 'P', css('--la')); lab(v, 'n = (a, b)', css('--fa'));
        out.innerHTML = '<span>' + T('ax + by + c = 0:\\ ' + num(a) + 'x' + sgn(+num(b)) + 'y' + sgn(+num(c)) + ' = 0') + '</span><span>' + T('D = \\dfrac{|ax_0 + by_0 + c|}{\\sqrt{a^2 + b^2}}') + ' = <b>' + fmt(abs(a * u[0] + b * u[1] + c) / Math.hypot(a, b), 3) + '</b></span>';
        return;
      }
      if (mode === 0 || mode === 1) {
        var s = mode === 0 ? [u[0] + v[0], u[1] + v[1]] : [u[0] - v[0], u[1] - v[1]];
        ctx.setLineDash([5, 4]);
        if (mode === 0) { poly(ctx, [[X(u[0]), Y(u[1])], [X(s[0]), Y(s[1])]], css('--fa'), 1.5); poly(ctx, [[X(v[0]), Y(v[1])], [X(s[0]), Y(s[1])]], css('--la'), 1.5); }
        else poly(ctx, [[X(v[0]), Y(v[1])], [X(u[0]), Y(u[1])]], css('--key'), 1.5);
        ctx.setLineDash([]);
        arrow(ctx, O[0], O[1], X(s[0]), Y(s[1]), css('--key'), 3); lab(s, mode ? 'u − v' : 'u + v', css('--key'));
        list = [[mode ? 'u − v' : 'u + v', '(' + num(s[0]) + ', ' + num(s[1]) + ')'], ['‖·‖', fmt(Math.hypot(s[0], s[1]), 3)]];
      }
      if (mode === 2) {
        var th = Math.acos(Math.max(-1, Math.min(1, dt / (nu * nv)))), a0 = Math.atan2(u[1], u[0]), a1 = Math.atan2(v[1], v[0]);
        ctx.beginPath(); ctx.strokeStyle = css('--ode'); ctx.lineWidth = 2;
        var d0 = a1 - a0; while (d0 > PI) d0 -= 2 * PI; while (d0 < -PI) d0 += 2 * PI;
        ctx.arc(O[0], O[1], 30, -a0, -(a0 + d0), d0 > 0); ctx.stroke();
        list = [['u·v', fmt(dt, 2)], ['‖u‖', fmt(nu, 3)], ['‖v‖', fmt(nv, 3)], ['θ', fmt(th * 180 / PI, 1) + '°'], ['', abs(dt) < 1e-9 ? bi('ตั้งฉากกัน', 'orthogonal') : dt > 0 ? bi('มุมแหลม', 'acute') : bi('มุมป้าน', 'obtuse')]];
      }
      if (mode === 3) {
        var k = dt / (nv * nv), p = [k * v[0], k * v[1]];
        ctx.setLineDash([5, 4]); poly(ctx, [[X(u[0]), Y(u[1])], [X(p[0]), Y(p[1])]], css('--muted'), 1.5); ctx.setLineDash([]);
        arrow(ctx, O[0], O[1], X(p[0]), Y(p[1]), css('--ode'), 5); lab(p, 'proj', css('--ode'));
        list = [['proj<sub>v</sub>u', '(' + fmt(p[0], 2) + ', ' + fmt(p[1], 2) + ')'], ['u·v / ‖v‖²', fmt(k, 3)], ['u − proj', '(' + fmt(u[0] - p[0], 2) + ', ' + fmt(u[1] - p[1], 2) + ')']];
      }
      if (mode === 4) {
        ctx.globalAlpha = 0.45; poly(ctx, [O, [X(u[0]), Y(u[1])], [X(u[0] + v[0]), Y(u[1] + v[1])], [X(v[0]), Y(v[1])]], null, 0, cr >= 0 ? css('--ode-soft') : css('--warn-soft')); ctx.globalAlpha = 1;
        list = [['u × v', '(0, 0, ' + num(cr) + ')'], [bi('พื้นที่สี่เหลี่ยมด้านขนาน', 'parallelogram area'), fmt(abs(cr), 2)], [bi('สามเหลี่ยม', 'triangle'), fmt(abs(cr) / 2, 2)], ['', cr >= 0 ? bi('u × v ชี้ออกจากจอ (กฎมือขวา)', 'u × v points out of the screen') : bi('u × v ชี้เข้าจอ', 'u × v points into the screen')]];
      }
      arrow(ctx, O[0], O[1], X(u[0]), Y(u[1]), css('--la'), 3); arrow(ctx, O[0], O[1], X(v[0]), Y(v[1]), css('--fa'), 3);
      dot(ctx, X(u[0]), Y(u[1]), css('--la'), 6); dot(ctx, X(v[0]), Y(v[1]), css('--fa'), 6); lab(u, 'u', css('--la')); lab(v, 'v', css('--fa'));
      out.innerHTML = '<span>u = (' + num(u[0]) + ', ' + num(u[1]) + ')</span><span>v = (' + num(v[0]) + ', ' + num(v[1]) + ')</span>' + ro(list.filter(function (p) { return p[0]; })) + list.filter(function (p) { return !p[0]; }).map(function (p) { return '<span><b>' + p[1] + '</b></span>'; }).join('');
    }, 360);
    cv.addEventListener('pointerdown', function (e) {
      var r = cv.getBoundingClientRect(), x = V.ix(e.clientX - r.left), y = V.iy(e.clientY - r.top);
      which = Math.hypot(x - u[0], y - u[1]) < Math.hypot(x - v[0], y - v[1]) ? u : v;
    });
    drag(cv, function (x, y) { if (!which) return; which[0] = Math.round(V.ix(x) * 2) / 2; which[1] = Math.round(V.iy(y) * 2) / 2; if (which === v && !which[0] && !which[1]) which[0] = 0.5; cv.redraw(); });
    body.appendChild(buttons(MODES, function (i) { mode = i; cl.style.display = i === 5 ? '' : 'none'; cv.redraw(); }));
    body.appendChild(row(cl, el('<span class="small muted">' + bi('ลากปลายลูกศร u และ v', 'Drag the tips of u and v') + '</span>'))); cl.style.display = 'none';
    body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ======================================================================
     compose — T2∘T1 vs T1∘T2
     ====================================================================== */
  var TR = [
    ['หมุน 90°', 'Rotate 90°', [[0, -1], [1, 0]]], ['หมุน 45°', 'Rotate 45°', [[0.7071, -0.7071], [0.7071, 0.7071]]],
    ['เฉือน', 'Shear', [[1, 1], [0, 1]]], ['ยืดแกน x ×2', 'Stretch x ×2', [[2, 0], [0, 1]]],
    ['สะท้อนแกน x', 'Reflect in the x-axis', [[1, 0], [0, -1]]], ['สะท้อนในเส้น y = x', 'Reflect in y = x', [[0, 1], [1, 0]]],
    ['ฉายลงแกน x', 'Project onto the x-axis', [[1, 0], [0, 0]]]
  ];
  function mm(A, B) { return [[A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]], [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]]]; }
  function m2tex(M) { return '\\begin{bmatrix}' + num(M[0][0]) + ' & ' + num(M[0][1]) + '\\\\ ' + num(M[1][0]) + ' & ' + num(M[1][1]) + '\\end{bmatrix}'; }
  var FSHAPE = [[0, 0], [0, 2], [1.2, 2], [1.2, 1.6], [0.4, 1.6], [0.4, 1.15], [1, 1.15], [1, 0.75], [0.4, 0.75], [0.4, 0], [0, 0]];
  W.compose = function (body) {
    var i1 = 0, i2 = 2, out = readout();
    function sel(v, f) {
      var s = el('<select>' + TR.map(function (t, i) { return '<option value="' + i + '"' + (i === v ? ' selected' : '') + '>' + t[0] + ' · ' + t[1] + '</option>'; }).join('') + '</select>');
      s.onchange = function () { f(+s.value); cv.redraw(); }; return s;
    }
    var cv = canvas(function (ctx, w, h) {
      var A = TR[i1][2], B = TR[i2][2], P = [[1, 0], [0, 1]], Q1 = mm(B, A), Q2 = mm(A, B), pw = w / 3;
      [[P, tx('รูปเดิม', 'original'), '--muted'], [Q1, 'T₂∘T₁ = [T₂][T₁]', '--la'], [Q2, 'T₁∘T₂ = [T₁][T₂]', '--fa']].forEach(function (z, k) {
        ctx.save(); ctx.translate(k * pw, 0);
        var v = view(pw, h, -3, 3, -3, 3);
        for (var g = -3; g <= 3; g++) { poly(ctx, [[v.X(g), 0], [v.X(g), h]], css('--line'), 1); poly(ctx, [[0, v.Y(g)], [pw, v.Y(g)]], css('--line'), 1); }
        axes(ctx, v, pw, h);
        if (k) poly(ctx, FSHAPE.map(function (p) { return [v.X(p[0]), v.Y(p[1])]; }), css('--line-strong'), 1.5);
        var M = z[0]; ctx.globalAlpha = 0.85;
        poly(ctx, FSHAPE.map(function (p) { return [v.X(M[0][0] * p[0] + M[0][1] * p[1]), v.Y(M[1][0] * p[0] + M[1][1] * p[1])]; }), css(z[2]), 3, css(z[2] === '--muted' ? '--line' : z[2] + '-soft'));
        ctx.globalAlpha = 1; ctx.fillStyle = css('--ink'); ctx.font = '600 13px sans-serif'; ctx.fillText(z[1], 8, 18);
        ctx.restore();
      });
      var same = JSON.stringify(Q1) === JSON.stringify(Q2);
      out.innerHTML = '<span>' + T('[T_2][T_1] = ' + m2tex(B) + m2tex(A) + ' = ' + m2tex(Q1)) + '</span><span>' + T('[T_1][T_2] = ' + m2tex(Q2)) + '</span><span><b>' + (same ? bi('ได้ผลเท่ากัน (กรณีพิเศษ)', 'equal here (a special case)') : bi('ลำดับต่างกัน ผลต่างกัน', 'different order, different result')) + '</b></span>';
    }, 300);
    var l1 = el('<label>T₁ </label>'), l2 = el('<label>' + bi('แล้วตามด้วย', 'then') + ' T₂ </label>');
    l1.appendChild(sel(i1, function (x) { i1 = x; })); l2.appendChild(sel(i2, function (x) { i2 = x; }));
    body.appendChild(row(l1, l2));
    body.appendChild(cv); body.appendChild(out); cv.redraw();
    document.addEventListener('langchange', function () { cv.redraw(); });
  };

  /* ======================================================================
     kernel — drag x, watch Ax; kernel and range
     ====================================================================== */
  W.kernel = function (body) {
    var PRE = [[bi('rank 2', 'rank 2'), [[2, 1], [1, 3]]], [bi('rank 1', 'rank 1'), [[1, 2], [2, 4]]], [bi('rank 1 (แบบ 2)', 'rank 1 (b)'), [[1, -1], [-2, 2]]], [bi('rank 0', 'rank 0'), [[0, 0], [0, 0]]]];
    var A = PRE[1][1], x = [1.5, 1], out = readout(), V;
    var cv = canvas(function (ctx, w, h) {
      var pw = w / 2, d = A[0][0] * A[1][1] - A[0][1] * A[1][0], rk = (A[0][0] || A[0][1] || A[1][0] || A[1][1]) ? (abs(d) > 1e-9 ? 2 : 1) : 0;
      var ker = rk === 1 ? (abs(A[0][0]) + abs(A[0][1]) > 0 ? [-A[0][1], A[0][0]] : [-A[1][1], A[1][0]]) : null;
      var rng = rk === 1 ? (abs(A[0][0]) + abs(A[1][0]) > 0 ? [A[0][0], A[1][0]] : [A[0][1], A[1][1]]) : null;
      [0, 1].forEach(function (k) {
        ctx.save(); ctx.translate(k * pw, 0);
        var v = view(pw, h, -4, 4, -4, 4); if (!k) V = v;
        for (var g = -4; g <= 4; g++) { poly(ctx, [[v.X(g), 0], [v.X(g), h]], css('--line'), 1); poly(ctx, [[0, v.Y(g)], [pw, v.Y(g)]], css('--line'), 1); }
        axes(ctx, v, pw, h);
        function line(dir, col) { var n = Math.hypot(dir[0], dir[1]); poly(ctx, [[v.X(-9 * dir[0] / n), v.Y(-9 * dir[1] / n)], [v.X(9 * dir[0] / n), v.Y(9 * dir[1] / n)]], css(col), 4); }
        if (!k) { if (rk === 0) { ctx.globalAlpha = 0.25; ctx.fillStyle = css('--warn'); ctx.fillRect(0, 0, pw, h); ctx.globalAlpha = 1; } else if (ker) line(ker, '--warn'); dot(ctx, v.X(0), v.Y(0), css('--warn'), 5); }
        else { if (rk === 2) { ctx.globalAlpha = 0.15; ctx.fillStyle = css('--ode'); ctx.fillRect(0, 0, pw, h); ctx.globalAlpha = 1; } else if (rng) line(rng, '--ode'); dot(ctx, v.X(0), v.Y(0), css('--ode'), 5); }
        var p = k ? [A[0][0] * x[0] + A[0][1] * x[1], A[1][0] * x[0] + A[1][1] * x[1]] : x;
        arrow(ctx, v.X(0), v.Y(0), v.X(p[0]), v.Y(p[1]), css(k ? '--fa' : '--la'), 3); dot(ctx, v.X(p[0]), v.Y(p[1]), css(k ? '--fa' : '--la'), 6);
        ctx.fillStyle = css('--ink'); ctx.font = '600 13px sans-serif'; ctx.fillText(k ? 'w = Ax  (' + tx('เรนจ์สีเขียว', 'range in green') + ')' : 'x  (' + tx('เคอร์เนลสีแดง', 'kernel in red') + ')', 8, 18);
        if (!k) poly(ctx, [[pw - 1, 0], [pw - 1, h]], css('--line-strong'), 1);
        ctx.restore();
      });
      var Ax = [A[0][0] * x[0] + A[0][1] * x[1], A[1][0] * x[0] + A[1][1] * x[1]];
      out.innerHTML = '<span>' + T('A = ' + m2tex(A)) + '</span><span>x = (' + fmt(x[0], 2) + ', ' + fmt(x[1], 2) + ') → Ax = (<b>' + fmt(Ax[0], 2) + ', ' + fmt(Ax[1], 2) + '</b>)</span><span>rank = <b>' + rk + '</b>, nullity = <b>' + (2 - rk) + '</b></span>' +
        '<span>' + (rk === 2 ? bi('ker = {0}, เรนจ์ = ทั้งระนาบ', 'ker = {0}, range = whole plane') : rk === 1 ? 'ker = span' + T('\\{(' + num(ker[0]) + ', ' + num(ker[1]) + ')\\}') + ', range = span' + T('\\{(' + num(rng[0]) + ', ' + num(rng[1]) + ')\\}') : bi('ทุกเวกเตอร์ไปที่ 0', 'everything maps to 0')) + '</span>' +
        (Math.hypot(Ax[0], Ax[1]) < 0.06 ? '<span><b style="color:var(--warn)">' + bi('x อยู่ในเคอร์เนล → Ax = 0', 'x is in the kernel → Ax = 0') + '</b></span>' : '');
    }, 330);
    drag(cv, function (px, py, w) { if (px > w / 2) return; x = [Math.round(V.ix(px) * 4) / 4, Math.round(V.iy(py) * 4) / 4]; cv.redraw(); });
    body.appendChild(buttons(PRE.map(function (p) { return p[0]; }), function (i) { A = PRE[i][1]; cv.redraw(); }));
    body.lastChild.children[1].click();
    body.appendChild(el('<p class="small muted" style="margin:0 0 8px">' + bi('ลากจุด x ในกรอบซ้าย ลองวางบนเส้นสีแดงดูว่า Ax ไปอยู่ที่ใด', 'Drag x in the left panel; put it on the red line and see where Ax goes.') + '</p>'));
    body.appendChild(cv); body.appendChild(out); cv.redraw();
    document.addEventListener('langchange', function () { cv.redraw(); });
  };

  /* ======================================================================
     chareq — eigenvalues of a 2×2 step by step
     ====================================================================== */
  W.chareq = function (body) {
    var PRE = [[3, 0, 8, -1], [4, 1, 2, 3], [2, 1, 1, 2], [0, -1, 1, 0], [2, 1, 0, 2]], m = PRE[0].slice(), x = [0.8, 0.6], V;
    var ins = document.createElement('div'); ins.className = 'w-controls';
    var steps = document.createElement('div'); steps.className = 'la-status';
    var out = readout();
    function eig() {
      var a = m[0], b = m[1], c = m[2], d = m[3], tr = a + d, de = a * d - b * c, disc = tr * tr - 4 * de;
      return { tr: tr, de: de, disc: disc, l: disc >= 0 ? [(tr + sqrt(disc)) / 2, (tr - sqrt(disc)) / 2] : null };
    }
    function evec(l) {
      var a = m[0], b = m[1], c = m[2], d = m[3], e = abs(b) > 1e-9 ? [b, l - a] : abs(c) > 1e-9 ? [l - d, c] : abs(a - l) < 1e-9 ? [1, 0] : [0, 1];
      if (e.every(function (z) { return abs(z - Math.round(z)) < 1e-9; })) { var g = gcd(Math.round(e[0]), Math.round(e[1])); e = [e[0] / g, e[1] / g]; if (e[0] < 0 || (!e[0] && e[1] < 0)) e = [-e[0], -e[1]]; }
      return e;
    }
    var cv = canvas(function (ctx, w, h) {
      var E = eig(), pw = w / 2;
      /* left: p(λ) */
      var v = view(pw, h, -5, 7, -8, 8); for (var g = -5; g <= 7; g++) poly(ctx, [[v.X(g), 0], [v.X(g), h]], css('--line'), 1);
      poly(ctx, [[0, v.Y(0)], [pw, v.Y(0)]], css('--line-strong'), 1.5);
      var pts = []; for (var i = 0; i <= 200; i++) { var l = -5 + 12 * i / 200; pts.push([v.X(l), v.Y(l * l - E.tr * l + E.de)]); }
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, pw, h); ctx.clip(); poly(ctx, pts, css('--key'), 3); ctx.restore();
      if (E.l) E.l.forEach(function (l) { dot(ctx, v.X(l), v.Y(0), css('--fa'), 6); });
      ctx.fillStyle = css('--ink'); ctx.font = '600 13px sans-serif'; ctx.fillText('p(λ) = det(λI − A)', 8, 18);
      poly(ctx, [[pw - 1, 0], [pw - 1, h]], css('--line-strong'), 1);
      /* right: eigen-directions and Ax */
      ctx.save(); ctx.translate(pw, 0);
      var q = V = view(pw, h, -4, 4, -4, 4);
      for (g = -4; g <= 4; g++) { poly(ctx, [[q.X(g), 0], [q.X(g), h]], css('--line'), 1); poly(ctx, [[0, q.Y(g)], [pw, q.Y(g)]], css('--line'), 1); }
      axes(ctx, q, pw, h);
      if (E.l) E.l.forEach(function (l, k) { var e = evec(l), n = Math.hypot(e[0], e[1]); poly(ctx, [[q.X(-9 * e[0] / n), q.Y(-9 * e[1] / n)], [q.X(9 * e[0] / n), q.Y(9 * e[1] / n)]], css(k ? '--ode' : '--fa'), 2); });
      var Ax = [m[0] * x[0] + m[1] * x[1], m[2] * x[0] + m[3] * x[1]], par = abs(Ax[0] * x[1] - Ax[1] * x[0]) < 0.04 * Math.hypot(Ax[0], Ax[1]) * Math.hypot(x[0], x[1]) + 1e-9;
      arrow(ctx, q.X(0), q.Y(0), q.X(Ax[0]), q.Y(Ax[1]), css(par ? '--ode' : '--key'), 3); arrow(ctx, q.X(0), q.Y(0), q.X(x[0]), q.Y(x[1]), css('--la'), 3);
      dot(ctx, q.X(x[0]), q.Y(x[1]), css('--la'), 6);
      ctx.fillStyle = css('--ink'); ctx.fillText(par ? 'Ax ∥ x  ✓' : 'x → Ax', 8, 18); ctx.restore();
      out.innerHTML = '<span>x = (' + fmt(x[0], 2) + ', ' + fmt(x[1], 2) + ')</span><span>Ax = (' + fmt(Ax[0], 2) + ', ' + fmt(Ax[1], 2) + ')</span>' + (par ? '<span><b>' + bi('x เป็นเวกเตอร์เฉพาะ: Ax = λx, λ ≈ ', 'x is an eigenvector: Ax = λx, λ ≈ ') + fmt((Ax[0] * x[0] + Ax[1] * x[1]) / (x[0] * x[0] + x[1] * x[1]), 2) + '</b></span>' : '<span class="muted">' + bi('ลากลูกศรสีน้ำเงินจนตรงกับเส้นสี', 'drag the blue arrow onto a coloured line') + '</span>');
    }, 320);
    function derive() {
      var E = eig(), a = m[0], b = m[1], c = m[2], d = m[3], s = '';
      s += D('\\det(\\lambda I - A) = (\\lambda ' + sgn(-a) + ')(\\lambda ' + sgn(-d) + ')' + sgn(-b * c) + ' = \\lambda^2 ' + sgn(-E.tr) + '\\lambda ' + sgn(E.de) + ' = 0');
      if (E.l) {
        var r = E.l, nice = function (z) { return abs(z - Math.round(z)) < 1e-9 ? String(Math.round(z)) : fmt(z, 3); };
        s += D('\\lambda = \\frac{' + E.tr + ' \\pm \\sqrt{' + E.disc + '}}{2} \\Rightarrow \\lambda_1 = ' + nice(r[0]) + ',\\ \\lambda_2 = ' + nice(r[1]));
        s += r[0] === r[1] ? '' : D(r.map(function (l, k) { var e = evec(l); return '\\lambda_' + (k + 1) + ':\\ \\mathbf x = t(' + nice(e[0]) + ',\\ ' + nice(e[1]) + ')'; }).join('\\qquad'));
        if (r[0] === r[1]) s += '<p class="small">' + bi('รากซ้ำ: อาจมีทิศเฉพาะเพียงทิศเดียว', 'Repeated root: there may be only one eigen-direction') + '</p>';
      } else s += D('\\Delta = ' + E.disc + ' < 0 \\Rightarrow \\lambda = \\tfrac{' + E.tr + '}{2} \\pm ' + fmt(sqrt(-E.disc) / 2, 3) + 'i') + '<p class="small">' + bi('ค่าเฉพาะเป็นจำนวนเชิงซ้อน: ไม่มีทิศใดในระนาบที่ A แค่ยืด (A หมุนทุกเวกเตอร์)', 'Complex eigenvalues: no real direction is only stretched — A rotates every vector.') + '</p>';
      s += '<p class="small muted">' + bi('ตรวจ: λ₁ + λ₂ = trace = ', 'Check: λ₁ + λ₂ = trace = ') + E.tr + ', λ₁λ₂ = det = ' + E.de + '</p>';
      steps.innerHTML = s;
    }
    function build() {
      ins.innerHTML = 'A = ';
      var g = el('<div class="matrix-input"></div>');
      m.forEach(function (val, i) { var inp = el('<input type="number" step="1" value="' + val + '">'); inp.oninput = function () { m[i] = +inp.value || 0; derive(); cv.redraw(); }; g.appendChild(inp); });
      ins.appendChild(g);
    }
    body.appendChild(buttons(PRE.map(function (p) { return '[' + p.join(', ') + ']'; }), function (i) { m = PRE[i].slice(); build(); derive(); cv.redraw(); }));
    body.appendChild(ins); body.appendChild(steps); body.appendChild(cv); body.appendChild(out);
    drag(cv, function (px, py, w) { if (px < w / 2) return; var X = V.ix(px - w / 2), Y = V.iy(py), n = Math.hypot(X, Y) || 1; x = [X / n * 1.5, Y / n * 1.5]; cv.redraw(); });
    build(); derive(); cv.redraw();
  };

  /* ======================================================================
     svd — a 2×2 matrix as rotate → stretch → rotate
     ====================================================================== */
  function svd2(C) {
    var a = C[0][0], b = C[0][1], c = C[1][0], d = C[1][1];
    var p = a * a + c * c, q = a * b + c * d, r = b * b + d * d, tr = p + r, de = p * r - q * q, disc = sqrt(Math.max(0, tr * tr / 4 - de));
    var l1 = tr / 2 + disc, l2 = Math.max(0, tr / 2 - disc), v1 = abs(q) > 1e-12 ? [q, l1 - p] : (p >= r ? [1, 0] : [0, 1]), n = Math.hypot(v1[0], v1[1]);
    v1 = [v1[0] / n, v1[1] / n]; var v2 = [-v1[1], v1[0]], s1 = sqrt(l1), s2 = sqrt(l2);
    var u1 = s1 > 1e-12 ? [(a * v1[0] + b * v1[1]) / s1, (c * v1[0] + d * v1[1]) / s1] : [1, 0];
    var u2 = s2 > 1e-12 ? [(a * v2[0] + b * v2[1]) / s2, (c * v2[0] + d * v2[1]) / s2] : [-u1[1], u1[0]];
    return { s: [s1, s2], v: [v1, v2], u: [u1, u2] };
  }
  W.svd = function (body) {
    var PRE = [[[5, 5], [-1, 7]], [[3, 0], [0, 1]], [[1, 1], [0, 1]], [[2, 1], [1, 2]], [[1, 2], [2, 4]], [[0, 1], [1, 0]]], C = PRE[0], t = 3, out = readout();
    var cv = canvas(function (ctx, w, h) {
      var S = svd2(C), sc = Math.max(1.2, S.s[0] * 1.15), v = view(w, h, -sc * 1.3, sc * 1.3, -sc, sc);
      for (var g = -12; g <= 12; g++) { poly(ctx, [[v.X(g), 0], [v.X(g), h]], css('--line'), 1); poly(ctx, [[0, v.Y(g)], [w, v.Y(g)]], css('--line'), 1); }
      axes(ctx, v, w, h);
      /* signs: make V a rotation; put any reflection into σ2 so U is a rotation */
      var v1 = S.v[0], v2 = S.v[1], u1 = S.u[0], u2 = S.u[1], s2 = S.s[1];
      var dU = u1[0] * u2[1] - u1[1] * u2[0]; if (dU < 0) { u2 = [-u2[0], -u2[1]]; s2 = -s2; }
      var aV = Math.atan2(v1[1], v1[0]), aU = Math.atan2(u1[1], u1[0]);
      function M(p) { /* image of p at stage t */
        var k1 = Math.min(1, t), k2 = Math.max(0, Math.min(1, t - 1)), k3 = Math.max(0, Math.min(1, t - 2));
        var r = -aV * k1, x = cos(r) * p[0] - sin(r) * p[1], y = sin(r) * p[0] + cos(r) * p[1];
        x *= 1 + (S.s[0] - 1) * k2; y *= 1 + (s2 - 1) * k2;
        r = aU * k3; return [cos(r) * x - sin(r) * y, sin(r) * x + cos(r) * y];
      }
      var circ = []; for (var i = 0; i <= 120; i++) { var q = M([cos(2 * PI * i / 120), sin(2 * PI * i / 120)]); circ.push([v.X(q[0]), v.Y(q[1])]); }
      ctx.globalAlpha = 0.6; poly(ctx, circ, css('--la'), 2.5, css('--la-soft')); ctx.globalAlpha = 1;
      [[v1, '--fa', 'v₁'], [v2, '--ode', 'v₂'], [[1, 0], '--muted', 'e₁']].forEach(function (z) { var q = M(z[0]); arrow(ctx, v.X(0), v.Y(0), v.X(q[0]), v.Y(q[1]), css(z[1]), 3); ctx.fillStyle = css(z[1]); ctx.fillText(z[2], v.X(q[0]) + 6, v.Y(q[1]) - 6); });
      var st = t < 1 ? bi('ขั้น 1: หมุนด้วย Vᵀ', 'stage 1: rotate by Vᵀ') : t < 2 ? bi('ขั้น 2: ยืดด้วย Σ', 'stage 2: stretch by Σ') : bi('ขั้น 3: หมุนด้วย U', 'stage 3: rotate by U');
      out.innerHTML = '<span><b>' + st + '</b></span><span>σ₁ = <b>' + fmt(S.s[0], 3) + '</b></span><span>σ₂ = <b>' + fmt(S.s[1], 3) + '</b></span><span>' + T('C = ' + m2tex(C)) + '</span>' +
        '<span>' + bi('วงกลมหนึ่งหน่วย → วงรีแกน σ₁, σ₂', 'unit circle → ellipse with semi-axes σ₁, σ₂') + (s2 < 0 ? bi(' (det C < 0: มีการพลิกด้าน)', ' (det C < 0: includes a flip)') : '') + '</span>';
    }, 360);
    var sl = slider(bi('ขั้น', 'stage'), 0, 3, 0.01, t, function (x) { t = x; cv.redraw(); });
    body.appendChild(buttons(PRE.map(function (p) { return '[' + p[0].join(' ') + '; ' + p[1].join(' ') + ']'; }), function (i) { C = PRE[i]; cv.redraw(); }));
    var play = el('<button type="button" class="btn">▶ ' + bi('เล่น', 'Play') + '</button>');
    play.onclick = function () { t = 0; var id = setInterval(function () { t = Math.min(3, t + 0.03); sl.set(t); cv.redraw(); if (t >= 3) clearInterval(id); }, 30); };
    body.appendChild(row(sl, play)); body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ======================================================================
     harmonics — build a periodic wave from sines and cosines
     ====================================================================== */
  W.harmonics = function (body) {
    var TG = [
      [bi('คลื่นสี่เหลี่ยม (ตัวอย่าง 7.1)', 'Square (Ex. 7.1)'), function (t) { t = ((t % (2 * PI)) + 2 * PI) % (2 * PI); return t < PI ? 1 : 0; }, 0.5, function (n) { return [0, n % 2 ? 2 / (n * PI) : 0]; }],
      [bi('ฟันเลื่อย f = t', 'Sawtooth f = t'), function (t) { t = ((t + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; return t; }, 0, function (n) { return [0, 2 * (n % 2 ? 1 : -1) / n]; }],
      [bi('สามเหลี่ยม f = |t|', 'Triangle f = |t|'), function (t) { t = ((t + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; return abs(t); }, PI / 2, function (n) { return [n % 2 ? -4 / (PI * n * n) : 0, 0]; }]
    ], k = 0, N = 5, c0 = 0, a = [0, 0, 0, 0, 0, 0], b = [0, 0, 0, 0, 0, 0], out = readout(), sls = [];
    function f(t) { var s = c0; for (var n = 1; n <= N; n++) s += a[n] * cos(n * t) + b[n] * sin(n * t); return s; }
    var cv = canvas(function (ctx, w, h) {
      var v = view(w, h, -2 * PI - 0.3, 2 * PI + 0.3, -3.8, 3.8); v = { X: function (x) { return w / 2 + x * w / (4 * PI + 0.6); }, Y: function (y) { return h / 2 - y * h / 8; } };
      poly(ctx, [[0, v.Y(0)], [w, v.Y(0)]], css('--line-strong'), 1);
      for (var m = -2; m <= 2; m++) { poly(ctx, [[v.X(m * PI), 0], [v.X(m * PI), h]], css('--line'), 1); ctx.fillStyle = css('--muted'); ctx.fillText(m === 1 ? 'π' : m === -1 ? '−π' : m ? (m < 0 ? '−' + -m : m) + 'π' : '0', v.X(m * PI) + 3, v.Y(0) + 14); }
      var g = TG[k][1], P = [], Q = [], err = 0;
      for (var i = 0; i <= 600; i++) { var t = -2 * PI + 4 * PI * i / 600; P.push([v.X(t), v.Y(g(t))]); Q.push([v.X(t), v.Y(f(t))]); if (i < 300) err += Math.pow(g(t) - f(t), 2); }
      poly(ctx, P, css('--line-strong'), 3); poly(ctx, Q, css('--la'), 2.5);
      var rms = sqrt(err / 300);
      out.innerHTML = '<span>' + bi('ค่าคลาดเคลื่อน RMS', 'RMS error') + ' = <b>' + fmt(rms, 3) + '</b></span><span><b>' + (rms < 0.2 ? bi('เยี่ยม! ใกล้เป้าหมายมาก', 'Great — very close!') : rms < 0.4 ? bi('ใกล้แล้ว', 'Getting close') : bi('ปรับสัมประสิทธิ์ให้เส้นสีน้ำเงินทับเส้นสีเทา', 'Adjust the coefficients so the blue curve covers the grey one')) + '</b></span>';
    }, 300);
    var grid = document.createElement('div'); grid.className = 'la-hgrid';
    function mk(lbl, get, set) { var s = slider(lbl, -2, 2, 0.01, get(), function (x) { set(x); cv.redraw(); }); sls.push([s, get]); grid.appendChild(s); }
    mk('a₀/2', function () { return c0; }, function (x) { c0 = x; });
    for (var n = 1; n <= N; n++) (function (n) { mk('a' + n, function () { return a[n]; }, function (x) { a[n] = x; }); mk('b' + n, function () { return b[n]; }, function (x) { b[n] = x; }); })(n);
    function sync() { sls.forEach(function (s) { s[0].set(s[1]()); }); cv.redraw(); }
    var tools = row(el('<button type="button" class="btn">' + bi('เฉลยสัมประสิทธิ์', 'Show coefficients') + '</button>'), el('<button type="button" class="btn">' + bi('ล้าง', 'Clear') + '</button>'));
    tools.children[0].onclick = function () { c0 = TG[k][2]; for (var n = 1; n <= N; n++) { var q = TG[k][3](n); a[n] = q[0]; b[n] = q[1]; } sync(); };
    tools.children[1].onclick = function () { c0 = 0; for (var n = 1; n <= N; n++) { a[n] = 0; b[n] = 0; } sync(); };
    body.appendChild(buttons(TG.map(function (x) { return x[0]; }), function (i) { k = i; tools.children[1].onclick(); }));
    body.appendChild(cv); body.appendChild(out); body.appendChild(grid); body.appendChild(tools); cv.redraw();
  };

  /* ======================================================================
     slope — direction field with a draggable initial point
     ====================================================================== */
  var SETS = {
    sep: [
      ["y' = x/y", function (x, y) { return x / y; }, 'y^2 - x^2 = C', function (x, y) { return y * y - x * x; }],
      ["y' = −x/y", function (x, y) { return -x / y; }, 'x^2 + y^2 = C', function (x, y) { return x * x + y * y; }],
      ["y' = 0.5y", function (x, y) { return 0.5 * y; }, 'y = Ce^{0.5x}', function (x, y) { return y * exp(-0.5 * x); }],
      ["y' = xy", function (x, y) { return x * y; }, 'y = Ce^{x^2/2}', function (x, y) { return y * exp(-x * x / 2); }],
      ["y' = e^(x−y)", function (x, y) { return exp(x - y); }, 'e^{y} = e^{x} + C', function (x, y) { return exp(y) - exp(x); }],
      ["y' = y(1 − y)", function (x, y) { return y * (1 - y); }, '\\ln\\left|\\tfrac{y}{1-y}\\right| = x + C', function (x, y) { return Math.log(abs(y / (1 - y))) - x; }]
    ],
    exact: [
      ["y' = (x + y)/x", function (x, y) { return (x + y) / x; }, 'y = x\\ln|x| + Cx', function (x, y) { return y / x - Math.log(abs(x)); }],
      ['2x dy = (x + y) dx', function (x, y) { return (x + y) / (2 * x); }, 'y = x - K\\sqrt{x}', function (x, y) { return x > 0 ? (x - y) / sqrt(x) : NaN; }],
      ['(4x − y)dx + (6y − x)dy = 0', function (x, y) { return -(4 * x - y) / (6 * y - x); }, '2x^2 - xy + 3y^2 = C', function (x, y) { return 2 * x * x - x * y + 3 * y * y; }],
      ['(2xy + 3)dx + (x² − 1)dy = 0', function (x, y) { return -(2 * x * y + 3) / (x * x - 1); }, 'x^2y + 3x - y = C', function (x, y) { return x * x * y + 3 * x - y; }],
      ['(x² + y²)dx + 2xy dy = 0', function (x, y) { return -(x * x + y * y) / (2 * x * y); }, '\\tfrac{x^3}{3} + xy^2 = C', function (x, y) { return x * x * x / 3 + x * y * y; }]
    ],
    lin: [
      ["y' + 3y = 6", function (x, y) { return 6 - 3 * y; }, 'y = 2 + Ce^{-3x}', function (x, y) { return (y - 2) * exp(3 * x); }],
      ["y' + y = x", function (x, y) { return x - y; }, 'y = x - 1 + Ce^{-x}', function (x, y) { return (y - x + 1) * exp(x); }],
      ["xy' − y = x²", function (x, y) { return y / x + x; }, 'y = x^2 + Cx', function (x, y) { return (y - x * x) / x; }],
      ["y' + 2xy = x", function (x, y) { return x - 2 * x * y; }, 'y = \\tfrac12 + Ce^{-x^2}', function (x, y) { return (y - 0.5) * exp(x * x); }]
    ]
  };
  W.slope = function (body, root) {
    var S = SETS[root.getAttribute('data-set') || 'sep'], k = 0, P = [1, 2], euler = false, hstep = 0.5, out = readout(), V;
    function rk(f, x, y, h) { var k1 = f(x, y), k2 = f(x + h / 2, y + h * k1 / 2), k3 = f(x + h / 2, y + h * k2 / 2), k4 = f(x + h, y + h * k3); return y + h * (k1 + 2 * k2 + 2 * k3 + k4) / 6; }
    var cv = canvas(function (ctx, w, h) {
      var v = V = view(w, h, -4, 4, -3.2, 3.2), f = S[k][1];
      axes(ctx, v, w, h);
      for (var i = -12; i <= 12; i++) for (var j = -10; j <= 10; j++) {
        var x = i / 3, y = j / 3, m = f(x, y); if (!isFinite(m)) continue;
        var L = 0.13, dx = L / sqrt(1 + m * m), dy = m * dx;
        poly(ctx, [[v.X(x - dx), v.Y(y - dy)], [v.X(x + dx), v.Y(y + dy)]], css('--muted'), 1.2);
      }
      [1, -1].forEach(function (dir) {
        var x = P[0], y = P[1], pts = [[v.X(x), v.Y(y)]], hh = 0.01 * dir;
        for (var n = 0; n < 900; n++) {
          var ny = rk(f, x, y, hh); if (!isFinite(ny) || abs(ny) > 8 || abs(ny - y) > 0.5) break;
          x += hh; y = ny; if (abs(x) > 4.2) break; pts.push([v.X(x), v.Y(y)]);
        }
        poly(ctx, pts, css('--la'), 3);
      });
      if (euler) {
        var x = P[0], y = P[1], e = [[v.X(x), v.Y(y)]];
        for (var n2 = 0; n2 < 40 && x < 4; n2++) { var m2 = f(x, y); if (!isFinite(m2)) break; y += hstep * m2; x += hstep; if (abs(y) > 8) break; e.push([v.X(x), v.Y(y)]); }
        poly(ctx, e, css('--fa'), 2); e.forEach(function (p) { dot(ctx, p[0], p[1], css('--fa'), 3.5); });
      }
      dot(ctx, v.X(P[0]), v.Y(P[1]), css('--ink'), 6);
      var C = S[k][3](P[0], P[1]);
      out.innerHTML = '<span>' + T(S[k][2]) + '</span><span>' + bi('จุดเริ่มต้น ', 'initial point ') + T('y(' + num(P[0]) + ') = ' + num(P[1])) + '</span><span>' + (isFinite(C) ? T((S[k][2].indexOf('K') >= 0 ? 'K' : 'C') + ' = ' + fmt(C, 3)) : bi('จุดนี้อยู่นอกโดเมน', 'outside the domain')) + '</span>' + (euler ? '<span style="color:var(--fa)">' + bi('ส้ม: วิธีออยเลอร์ h = ', 'orange: Euler, h = ') + hstep + '</span>' : '');
    }, 360);
    drag(cv, function (x, y) { P = [Math.round(V.ix(x) * 4) / 4, Math.round(V.iy(y) * 4) / 4]; cv.redraw(); });
    var eu = el('<label><input type="checkbox"> ' + bi('แสดงวิธีออยเลอร์', 'Show Euler’s method') + '</label>');
    eu.querySelector('input').onchange = function (e) { euler = e.target.checked; cv.redraw(); };
    body.appendChild(buttons(S.map(function (s) { return s[0]; }), function (i) { k = i; cv.redraw(); }));
    body.appendChild(row(eu, slider('h', 0.1, 1, 0.05, hstep, function (x) { hstep = x; cv.redraw(); }), el('<span class="small muted">' + bi('ลากจุดดำเพื่อเปลี่ยนเงื่อนไขเริ่มต้น', 'Drag the black dot to change the initial condition') + '</span>')));
    body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ======================================================================
     classify — which methods apply to M dx + N dy = 0 ?
     ====================================================================== */
  var CL = [
    ['x\\,dx - y\\,dy = 0', 'SHE', 'g(x)dx = h(y)dy; deg 1; M_y = 0 = N_x'],
    ['(2x + 4y - 1)\\,dx + (4x + 6y + 1)\\,dy = 0', 'E', 'M_y = 4 = N_x'],
    ['(x + y)\\,dx - x\\,dy = 0', 'HL', "y' - \\tfrac{1}{x}y = 1;\\ M_y = 1 \\ne N_x = -1"],
    ['2xy\\,dx + x^2\\,dy = 0', 'SHEL', "\\tfrac{2}{x}dx = -\\tfrac{1}{y}dy;\\ y' + \\tfrac{2}{x}y = 0;\\ M_y = 2x = N_x"],
    ['(x^2 + y^2)\\,dx + 2xy\\,dy = 0', 'HE', 'deg 2;\\ M_y = 2y = N_x'],
    ['(6 - 3y)\\,dx - dy = 0', 'SL', "y' + 3y = 6;\\ M_y = -3 \\ne N_x = 0"],
    ['(x - y)\\,dx - dy = 0', 'L', "y' + y = x"],
    ['e^{x}\\,dx - e^{y}\\,dy = 0', 'SE', 'M_y = 0 = N_x'],
    ['(x - 2y)\\,dx - x\\,dy = 0', 'HL', "y' + \\tfrac{2}{x}y = 1;\\ M_y = -2 \\ne N_x = -1"],
    ['x(y + 1)\\,dx - dy = 0', 'SL', "\\tfrac{dy}{y+1} = x\\,dx;\\ y' - xy = x"],
    ['y\\,dx + x\\,dy = 0', 'SHEL', "M_y = 1 = N_x;\\ y' + \\tfrac{1}{x}y = 0"],
    ['(y^2 + 1)\\,dx + 2xy\\,dy = 0', 'E', 'M_y = 2y = N_x'],
    ['xy\\,dx + (x^2 + 1)\\,dy = 0', 'SL', "\\tfrac{x\\,dx}{x^2+1} = -\\tfrac{dy}{y};\\ M_y = x \\ne N_x = 2x"],
    ['(x^2 - xy)\\,dx + y^2\\,dy = 0', 'H', 'deg 2;\\ M_y = -x \\ne N_x = 0']
  ];
  W.classify = function (body) {
    var order = CL.map(function (_, i) { return i; }).sort(function () { return Math.random() - 0.5; }), at = 0, score = 0, done = 0;
    var NAMES = { S: bi('แยกตัวแปรได้', 'Separable'), H: bi('เอกพันธ์', 'Homogeneous'), E: bi('แม่นตรง', 'Exact'), L: bi('เชิงเส้นใน y', 'Linear in y') };
    var q = document.createElement('div'), opts = document.createElement('div'), fb = document.createElement('div'); opts.className = 'w-controls'; fb.className = 'la-status';
    var chosen = {};
    function show() {
      var c = CL[order[at % order.length]]; chosen = {};
      q.innerHTML = '<p style="margin:0 0 4px">' + bi('สมการนี้แก้ได้ด้วยวิธีใดบ้าง (เลือกได้หลายข้อ)', 'Which methods apply? (choose all that fit)') + '</p>' + D(c[0]);
      opts.innerHTML = ''; fb.innerHTML = '';
      'SHEL'.split('').forEach(function (k) {
        var b = el('<button type="button" class="btn" aria-pressed="false">' + NAMES[k] + '</button>');
        b.onclick = function () { chosen[k] = !chosen[k]; b.setAttribute('aria-pressed', String(!!chosen[k])); };
        opts.appendChild(b);
      });
      var chk = el('<button type="button" class="btn la-primary">' + bi('ตรวจ', 'Check') + '</button>');
      chk.onclick = function () {
        if (chk.disabled) return; chk.disabled = true;
        var ok = 'SHEL'.split('').every(function (k) { return !!chosen[k] === (c[1].indexOf(k) >= 0); }); done++; if (ok) score++;
        Array.prototype.forEach.call(opts.querySelectorAll('.btn:not(.la-primary)'), function (b, i) { var k = 'SHEL'[i]; b.classList.add(c[1].indexOf(k) >= 0 ? 'la-right' : 'la-off'); });
        fb.innerHTML = '<b style="color:var(--' + (ok ? 'tip' : 'warn') + ')">' + (ok ? bi('✓ ถูกต้อง', '✓ Correct') : bi('✗ ยังไม่ครบ/เกิน', '✗ Not quite')) + '</b> — ' + bi('คำตอบ: ', 'answer: ') + c[1].split('').map(function (k) { return NAMES[k]; }).join(', ') + D(c[2]) + '<p class="small">' + bi('คะแนน ', 'Score ') + score + ' / ' + done + '</p>';
      };
      var nx = el('<button type="button" class="btn">' + bi('ข้อต่อไป →', 'Next →') + '</button>'); nx.onclick = function () { at++; show(); };
      opts.appendChild(chk); opts.appendChild(nx);
    }
    body.appendChild(q); body.appendChild(opts); body.appendChild(fb); show();
  };

  /* ======================================================================
     decay — exponential growth and decay
     ====================================================================== */
  W.decay = function (body) {
    var k = 0.549, P0 = 500, t1 = 4, out = readout();
    var cv = canvas(function (ctx, w, h) {
      var tm = 8, top = Math.max(P0 * 1.2, P0 * exp(k * tm) * 1.05);
      var X = function (t) { return 44 + t * (w - 60) / tm; }, Y = function (p) { return h - 28 - p * (h - 46) / top; };
      poly(ctx, [[44, Y(0)], [w, Y(0)]], css('--line-strong'), 1.5); poly(ctx, [[44, 0], [44, h]], css('--line-strong'), 1);
      for (var t = 0; t <= tm; t++) { ctx.fillStyle = css('--muted'); ctx.fillText(String(t), X(t) - 3, h - 10); }
      var pts = []; for (var i = 0; i <= 200; i++) { var s = tm * i / 200; pts.push([X(s), Y(P0 * exp(k * s))]); }
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); poly(ctx, pts, css('--la'), 3); ctx.restore();
      var Th = Math.log(2) / abs(k);
      if (abs(k) > 1e-6) for (var n = 1; n * Th <= tm; n++) { ctx.setLineDash([4, 4]); poly(ctx, [[X(n * Th), Y(0)], [X(n * Th), Y(P0 * exp(k * n * Th))]], css('--muted'), 1); ctx.setLineDash([]); dot(ctx, X(n * Th), Y(P0 * exp(k * n * Th)), css('--fa'), 4); }
      var P1 = P0 * exp(k * t1); dot(ctx, X(t1), Y(P1), css('--ode'), 6);
      out.innerHTML = '<span>' + T('P(t) = ' + num(P0) + 'e^{' + fmt(k, 3) + 't}') + '</span><span>P(' + num(t1) + ') = <b>' + fmt(P1, 1) + '</b></span><span>' + (k > 0 ? bi('เวลาเพิ่มเป็นสองเท่า', 'doubling time') : k < 0 ? bi('ครึ่งชีวิต', 'half-life') : '') + (k ? ' = ln 2 / |k| = <b>' + fmt(Th, 3) + '</b>' : '') + '</span>';
    }, 300);
    body.appendChild(row(slider('k', -1, 1, 0.001, k, function (x) { k = x; cv.redraw(); }), slider('P₀', 50, 1000, 10, P0, function (x) { P0 = x; cv.redraw(); }), slider('t', 0, 8, 0.1, t1, function (x) { t1 = x; cv.redraw(); })));
    body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ======================================================================
     laplace — the integral that defines F(s)
     ====================================================================== */
  W.laplace = function (body) {
    var F = [
      ['1', function () { return 1; }, function (s) { return 1 / s; }, '\\tfrac{1}{s}', 0, function () { return '1'; }],
      ['e^(at)', function (t, a) { return exp(a * t); }, function (s, a) { return 1 / (s - a); }, '\\tfrac{1}{s-a}', 1, function (a) { return 'e^{' + num(a) + 't}'; }],
      ['sin(at)', function (t, a) { return sin(a * t); }, function (s, a) { return a / (s * s + a * a); }, '\\tfrac{a}{s^2+a^2}', 0, function (a) { return '\\sin ' + num(a) + 't'; }],
      ['cos(at)', function (t, a) { return cos(a * t); }, function (s, a) { return s / (s * s + a * a); }, '\\tfrac{s}{s^2+a^2}', 0, function (a) { return '\\cos ' + num(a) + 't'; }],
      ['t', function (t) { return t; }, function (s) { return 1 / (s * s); }, '\\tfrac{1}{s^2}', 0, function () { return 't'; }],
      ['t²', function (t) { return t * t; }, function (s) { return 2 / (s * s * s); }, '\\tfrac{2}{s^3}', 0, function () { return 't^2'; }]
    ], k = 2, a = 2, s = 1, out = readout();
    var cv = canvas(function (ctx, w, h) {
      var f = F[k][1], tm = 8, X = function (t) { return 30 + t * (w - 40) / tm; }, Y = function (y) { return h / 2 - y * (h / 2 - 16) / 2.2; };
      poly(ctx, [[30, Y(0)], [w, Y(0)]], css('--line-strong'), 1.5); poly(ctx, [[30, 0], [30, h]], css('--line-strong'), 1);
      for (var t0 = 0; t0 <= tm; t0++) { ctx.fillStyle = css('--muted'); ctx.fillText(String(t0), X(t0) - 3, Y(0) + 14); }
      var g = [], area = [[X(0), Y(0)]];
      for (var i = 0; i <= 400; i++) { var t = tm * i / 400, y = f(t, a), z = exp(-s * t) * y; g.push([X(t), Y(Math.max(-3, Math.min(3, y)))]); area.push([X(t), Y(Math.max(-3, Math.min(3, z)))]); }
      area.push([X(tm), Y(0)]);
      ctx.save(); ctx.beginPath(); ctx.rect(30, 0, w, h); ctx.clip();
      ctx.globalAlpha = 0.5; poly(ctx, area, null, 0, css('--fa-soft')); ctx.globalAlpha = 1; poly(ctx, area.slice(1, -1), css('--fa'), 2.5); poly(ctx, g, css('--line-strong'), 2); ctx.restore();
      var I = 0, n = 4000, T0 = 60, conv = s > (F[k][4] ? a : 0) + 1e-9;
      for (i = 0; i <= n; i++) { var tt = T0 * i / n, wgt = (i === 0 || i === n) ? 0.5 : 1; I += wgt * exp(-s * tt) * f(tt, a); } I *= T0 / n;
      out.innerHTML = '<span>' + T('\\mathcal L\\{' + F[k][5](a) + '\\} = ' + F[k][3] + (F[k][3].indexOf('a') >= 0 ? ',\\ a = ' + num(a) : '')) + '</span>' +
        (conv ? '<span>' + bi('พื้นที่ใต้เส้นส้ม', 'area under the orange curve') + ' ≈ <b>' + fmt(I, 4) + '</b></span><span>' + bi('จากสูตร', 'formula') + ' F(' + num(s) + ') = <b>' + fmt(F[k][2](s, a), 4) + '</b></span>'
          : '<span><b style="color:var(--warn)">' + bi('ต้องมี s > a: ปริพันธ์ลู่ออก', 'needs s > a: the integral diverges') + '</b></span>');
    }, 300);
    body.appendChild(buttons(F.map(function (x) { return x[0]; }), function (i) { k = i; cv.redraw(); }));
    body.lastChild.children[0].setAttribute('aria-pressed', 'false'); body.lastChild.children[2].setAttribute('aria-pressed', 'true');
    body.appendChild(row(slider('a', -1, 3, 0.1, a, function (x) { a = x; cv.redraw(); }), slider('s', 0.1, 4, 0.05, s, function (x) { s = x; cv.redraw(); })));
    body.appendChild(el('<p class="small muted" style="margin:0 0 6px">' + bi('เส้นเทา f(t) · เส้นส้ม e^(−st) f(t) — F(s) คือพื้นที่ใต้เส้นส้มจาก 0 ถึง ∞', 'grey: f(t) · orange: e^(−st) f(t) — F(s) is the area under the orange curve from 0 to ∞') + '</p>'));
    body.appendChild(cv); body.appendChild(out); cv.redraw();
  };

  /* ======================================================================
     cards — Laplace table flash cards
     ====================================================================== */
  W.cards = function (body) {
    var C = [['1', '\\frac1s'], ['t', '\\frac1{s^2}'], ['t^n', '\\frac{n!}{s^{n+1}}'], ['e^{at}', '\\frac1{s-a}'], ['\\sin at', '\\frac{a}{s^2+a^2}'], ['\\cos at', '\\frac{s}{s^2+a^2}'],
      ['e^{at}\\sin bt', '\\frac{b}{(s-a)^2+b^2}'], ['e^{at}\\cos bt', '\\frac{s-a}{(s-a)^2+b^2}'], ["y'", 'sY - y(0)'], ["y''", "s^2Y - sy(0) - y'(0)"], ['e^{at}f(t)', 'F(s-a)'], ['t\\,e^{at}', '\\frac{1}{(s-a)^2}']];
    var rev = false, grid = document.createElement('div'); grid.className = 'la-cards';
    function draw() {
      grid.innerHTML = '';
      C.slice().sort(function () { return Math.random() - 0.5; }).forEach(function (c) {
        var b = el('<button type="button" class="la-card"><span class="la-front"></span><span class="la-back"></span></button>');
        b.children[0].innerHTML = tex((rev ? '\\mathcal L^{-1}\\Big\\{' + c[1] + '\\Big\\}' : '\\mathcal L\\{' + c[0] + '\\}') + ' = \\;?');
        b.children[1].innerHTML = tex(rev ? c[0] : c[1]);
        b.onclick = function () { b.classList.toggle('flip'); };
        grid.appendChild(b);
      });
    }
    var tools = row(el('<button type="button" class="btn">' + bi('สลับ / สุ่มใหม่', 'Shuffle') + '</button>'), el('<button type="button" class="btn">' + bi('กลับด้าน (หา f จาก F)', 'Reverse (find f from F)') + '</button>'));
    tools.children[0].onclick = draw; tools.children[1].onclick = function () { rev = !rev; tools.children[1].setAttribute('aria-pressed', String(rev)); draw(); };
    body.appendChild(el('<p class="small muted" style="margin:0 0 8px">' + bi('นึกคำตอบก่อน แล้วคลิกการ์ดเพื่อพลิกดู', 'Recall the answer, then click a card to flip it') + '</p>'));
    body.appendChild(tools); body.appendChild(grid); draw();
  };

  /* ======================================================================
     practice — random problems with checked answers
     each generator returns { q, f: [[label, answer], …], s, note }
     ====================================================================== */
  function lin(v, r) { return r ? v + (r < 0 ? ' + ' + (-r) : ' - ' + r) : v; }
  function fac(v, r) { return r ? '(' + lin(v, r) + ')' : v; }
  function ex(s) { return s.replace(/e\^\{0([xt])\}/g, '').replace(/e\^\{1([xt])\}/g, 'e^{$1}').replace(/e\^\{-1([xt])\}/g, 'e^{-$1}').replace(/C_(\d)( |$)/g, 'C_$1$2'); }
  function det3(M) { return M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]); }
  var GEN = {
    1: function () {
      var x = rint(-5, 5), y = rint(-5, 5), a, b, c, d;
      do { a = rnz(-4, 5); b = rint(-4, 4); c = rint(-4, 4); d = rnz(-4, 5); } while (a * d - b * c === 0);
      var p = a * x + b * y, q = c * x + d * y, dt = a * d - b * c;
      return { q: bi('จงแก้ระบบสมการ', 'Solve the system') + D('\\begin{aligned}' + poly1([a, b], ['x', 'y']) + ' &= ' + p + '\\\\ ' + poly1([c, d], ['x', 'y']) + ' &= ' + q + '\\end{aligned}'),
        f: [['x', x], ['y', y]],
        s: D('\\det A = (' + a + ')(' + d + ') - (' + b + ')(' + c + ') = ' + dt) + D('x = \\frac{(' + p + ')(' + d + ') - (' + b + ')(' + q + ')}{' + dt + '} = ' + x + ',\\qquad y = \\frac{(' + a + ')(' + q + ') - (' + p + ')(' + c + ')}{' + dt + '} = ' + y) + '<p class="small">' + bi('(กฎของคราเมอร์ — หรือใช้ RREF ได้ผลเดียวกัน)', '(Cramer’s rule — RREF gives the same answer)') + '</p>' };
    },
    2: function () {
      if (Math.random() < 0.5) {
        var M = [[rint(-3, 3), rint(-3, 3), rint(-3, 3)], [rint(-3, 3), rint(-3, 3), rint(-3, 3)], [rint(-3, 3), rint(-3, 3), rint(-3, 3)]], dv = det3(M);
        var c = [M[1][1] * M[2][2] - M[1][2] * M[2][1], M[1][0] * M[2][2] - M[1][2] * M[2][0], M[1][0] * M[2][1] - M[1][1] * M[2][0]];
        return { q: bi('จงหา det ของ', 'Find the determinant of') + D('A = ' + matTex(M)), f: [['det A', dv]],
          s: D('\\det A = ' + M[0][0] + '(' + c[0] + ') - (' + M[0][1] + ')(' + c[1] + ') + (' + M[0][2] + ')(' + c[2] + ') = ' + dv) + '<p class="small">' + bi('กระจายโคแฟกเตอร์ตามแถวที่ 1', 'cofactor expansion along row 1') + '</p>' };
      }
      var A = [[rint(-3, 4), rint(-3, 4), rint(-3, 4)], [rint(-3, 4), rint(-3, 4), rint(-3, 4)]], B = [[rint(-3, 4), rint(-3, 4)], [rint(-3, 4), rint(-3, 4)], [rint(-3, 4), rint(-3, 4)]], i = rint(0, 1), j = rint(0, 1);
      var v = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j];
      return { q: bi('ให้ ', 'Let ') + T('A = ' + matTex(A) + ',\\ B = ' + matTex(B)) + bi(' จงหาสมาชิก ', '. Find the entry ') + T('(AB)_{' + (i + 1) + (j + 1) + '}'), f: [['(AB)<sub>' + (i + 1) + (j + 1) + '</sub>', v]],
        s: D('(' + A[i][0] + ')(' + B[0][j] + ') + (' + A[i][1] + ')(' + B[1][j] + ') + (' + A[i][2] + ')(' + B[2][j] + ') = ' + v) + '<p class="small">' + bi('แถว ' + (i + 1) + ' ของ A · หลัก ' + (j + 1) + ' ของ B', 'row ' + (i + 1) + ' of A · column ' + (j + 1) + ' of B') + '</p>' };
    },
    3: function () {
      var u = [rint(-3, 4), rint(-3, 4), rint(-3, 4)], v = [rint(-3, 4), rint(-3, 4), rint(-3, 4)];
      var d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2], c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      return { q: bi('ให้ ', 'Let ') + T('\\vec u = (' + u.join(', ') + '),\\ \\vec v = (' + v.join(', ') + ')') + bi(' จงหา ', '. Find ') + T('\\vec u\\cdot\\vec v') + bi(' และ ', ' and ') + T('\\vec u\\times\\vec v'),
        f: [['u·v', d], ['(u×v)<sub>x</sub>', c[0]], ['(u×v)<sub>y</sub>', c[1]], ['(u×v)<sub>z</sub>', c[2]]],
        s: D('\\vec u\\cdot\\vec v = (' + u[0] + ')(' + v[0] + ') + (' + u[1] + ')(' + v[1] + ') + (' + u[2] + ')(' + v[2] + ') = ' + d) +
          D('\\vec u\\times\\vec v = \\begin{vmatrix}\\hat i & \\hat j & \\hat k\\\\ ' + u.join(' & ') + '\\\\ ' + v.join(' & ') + '\\end{vmatrix} = (' + c.join(', ') + ')') + '<p class="small">' + bi('ตรวจ: ', 'Check: ') + T('(\\vec u\\times\\vec v)\\cdot\\vec u = 0') + '</p>' };
    },
    4: function () {
      if (Math.random() < 0.5) {
        var A = [[rint(-3, 4), rint(-3, 4), rint(-3, 4)], [rint(-3, 4), rint(-3, 4), rint(-3, 4)]], x = [rint(-3, 3), rint(-3, 3), rint(-3, 3)];
        var w = A.map(function (r) { return r[0] * x[0] + r[1] * x[1] + r[2] * x[2]; });
        return { q: bi('การแปลง ', 'The transformation ') + T('T(\\mathbf x) = A\\mathbf x') + bi(' มี ', ' has ') + T('A = ' + matTex(A)) + bi(' จงหา ', '. Find ') + T('T(' + x.join(', ') + ')'),
          f: [['w<sub>1</sub>', w[0]], ['w<sub>2</sub>', w[1]]], s: D('\\mathbf w = A\\mathbf x = \\begin{bmatrix}' + A.map(function (r, i) { return r.map(function (a, j) { return '(' + a + ')(' + x[j] + ')'; }).join(' + ') + ''; }).join('\\\\ ') + '\\end{bmatrix} = \\begin{bmatrix}' + w.join('\\\\ ') + '\\end{bmatrix}') };
      }
      var r = rint(1, 3), M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (var k = 0; k < r; k++) { var a = [rnz(-2, 2), rint(-2, 2), rint(-2, 2)], b = [rnz(-2, 2), rint(-2, 2), rint(-2, 2)]; a[k] = rnz(1, 2); b[k] = 1; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) M[i][j] += a[i] * b[j]; }
      var rk = abs(det3(M)) > 0 ? 3 : (function () { for (var i = 0; i < 3; i++) for (var j = i + 1; j < 3; j++) for (var p = 0; p < 3; p++) for (var q = p + 1; q < 3; q++) if (M[i][p] * M[j][q] - M[i][q] * M[j][p]) return 2; return M.some(function (r) { return r.some(function (x) { return x; }); }) ? 1 : 0; })();
      return { q: bi('จงหา rank และ nullity ของ', 'Find the rank and nullity of') + D('A = ' + matTex(M)), f: [['rank', rk], ['nullity', 3 - rk]],
        s: '<p>' + bi('ทำ RREF แล้วนับจำนวนแถวที่ไม่เป็นศูนย์ (หรือใช้ det: det ≠ 0 ⇒ rank 3)', 'Row-reduce and count the non-zero rows (or use det: det ≠ 0 ⇒ rank 3).') + '</p>' + D('\\det A = ' + det3(M) + ',\\quad \\text{rank} = ' + rk + ',\\quad \\text{nullity} = 3 - ' + rk + ' = ' + (3 - rk)) };
    },
    5: function () {
      var l1 = rint(-3, 5), l2; do { l2 = rint(-3, 5); } while (l2 === l1);
      var p = rint(-2, 2), q = rint(-1, 1), P = [[1 + p * q, p], [q, 1]];
      var A = mm(mm(P, [[l1, 0], [0, l2]]), [[1, -p], [-q, 1 + p * q]]);
      var hi = Math.max(l1, l2), lo = Math.min(l1, l2), tr = A[0][0] + A[1][1], de = A[0][0] * A[1][1] - A[0][1] * A[1][0];
      return { q: bi('จงหาค่าเฉพาะของ', 'Find the eigenvalues of') + D('A = ' + matTex(A)) + '<p class="small muted">' + bi('ใส่ค่าที่มากกว่าเป็น λ₁', 'Enter the larger one as λ₁') + '</p>', f: [['λ₁', hi], ['λ₂', lo]],
        s: D('\\det(\\lambda I - A) = \\lambda^2 ' + sgn(-tr) + '\\lambda ' + sgn(de) + ' = (\\lambda ' + sgn(-hi) + ')(\\lambda ' + sgn(-lo) + ') = 0') + '<p class="small">' + bi('ตรวจ: λ₁ + λ₂ = trace = ', 'Check: λ₁ + λ₂ = trace = ') + tr + ', λ₁λ₂ = det = ' + de + '</p>' };
    },
    6: function () {
      var xs = [0, 1, 2, 3], m0 = rint(-3, 3), b0 = rint(-2, 4), ys = xs.map(function (x) { return m0 * x + b0 + rint(-2, 2); });
      var Sx = 6, Sxx = 14, Sy = ys.reduce(function (s, y) { return s + y; }, 0), Sxy = ys.reduce(function (s, y, i) { return s + i * y; }, 0);
      var det = 4 * Sxx - Sx * Sx, m = (4 * Sxy - Sx * Sy) / det, b = (Sxx * Sy - Sx * Sxy) / det;
      return { q: bi('จงหาเส้นตรง ', 'Find the least-squares line ') + T('y = mx + b') + bi(' ที่ดีที่สุด (กำลังสองน้อยที่สุด) ผ่านจุด ', ' through ') + T(xs.map(function (x, i) { return '(' + x + ', ' + ys[i] + ')'; }).join(',\\ ')),
        f: [['m', m], ['b', b]], note: bi('ตอบทศนิยม 2 ตำแหน่งหรือเศษส่วน', 'decimals (2 places) or fractions'),
        s: D('A = \\begin{bmatrix}0&1\\\\1&1\\\\2&1\\\\3&1\\end{bmatrix},\\quad A^TA = \\begin{bmatrix}14&6\\\\6&4\\end{bmatrix},\\quad A^T\\mathbf y = \\begin{bmatrix}' + Sxy + '\\\\' + Sy + '\\end{bmatrix}') + D('\\begin{bmatrix}14&6\\\\6&4\\end{bmatrix}\\begin{bmatrix}m\\\\b\\end{bmatrix} = \\begin{bmatrix}' + Sxy + '\\\\' + Sy + '\\end{bmatrix} \\Rightarrow m = ' + new Fr(4 * Sxy - Sx * Sy, det).tex() + ',\\ b = ' + new Fr(Sxx * Sy - Sx * Sxy, det).tex()) };
    },
    7: function () {
      if (Math.random() < 0.5) {
        var k = rnz(-4, 4), n = rint(1, 5);
        return { q: bi('ให้ ', 'Let ') + T('f(t) = ' + k + '\\ (0 < t < \\pi),\\ f(t) = 0\\ (\\pi < t < 2\\pi)') + bi(' คาบ 2π จงหา ', ', period 2π. Find ') + T('a_0') + bi(' และ ', ' and ') + T('b_' + n),
          f: [['a<sub>0</sub>', k], ['b<sub>' + n + '</sub>', n % 2 ? 2 * k / (n * PI) : 0]], note: bi('ตอบทศนิยม 2 ตำแหน่ง', '2 decimal places'),
          s: D('a_0 = \\frac1\\pi\\int_0^\\pi ' + k + '\\,dt = ' + k + ',\\qquad b_' + n + ' = \\frac{' + k + '}{\\pi}\\int_0^\\pi\\sin ' + n + 't\\,dt = \\frac{' + k + '(1 - (-1)^{' + n + '})}{' + n + '\\pi} = ' + (n % 2 ? '\\frac{' + 2 * k + '}{' + n + '\\pi} \\approx ' + fmt(2 * k / (n * PI), 3) : '0')) };
      }
      var n2 = rint(1, 6), bn = 2 * (n2 % 2 ? 1 : -1) / n2;
      return { q: bi('ฟันเลื่อย ', 'The sawtooth ') + T('f(t) = t,\\ -\\pi < t < \\pi') + bi(' (คาบ 2π) เป็นฟังก์ชันคี่ จงหา ', ' (period 2π) is odd. Find ') + T('b_' + n2), f: [['b<sub>' + n2 + '</sub>', bn]], note: bi('ตอบทศนิยม 2 ตำแหน่งหรือเศษส่วน', 'decimals or a fraction'),
        s: D('b_n = \\frac{2}{\\pi}\\int_0^\\pi t\\sin nt\\,dt = \\frac{2(-1)^{n+1}}{n} \\Rightarrow b_' + n2 + ' = ' + new Fr(n2 % 2 ? 2 : -2, n2).tex()) + '<p class="small">' + bi('(แยกส่วนแบบตาราง: t·(−cos nt/n) + sin nt/n²)', '(integrate by parts: t·(−cos nt/n) + sin nt/n²)') + '</p>' };
    },
    8: function () {
      if (Math.random() < 0.5) {
        var a = pick([-2, -1, 1, 2, 0.5]), y0 = rnz(-3, 4), x1 = pick([0.5, 1, 1.5]), y1 = y0 * exp(a * x1 * x1 / 2);
        return { q: bi('จงแก้ ', 'Solve ') + T("\\dfrac{dy}{dx} = " + num(a) + "xy,\\ y(0) = " + y0) + bi(' แล้วหา ', ' and find ') + T('y(' + num(x1) + ')'), f: [['y(' + num(x1) + ')', y1]], note: bi('ทศนิยม 2 ตำแหน่ง', '2 decimal places'),
          s: D('\\int\\frac{dy}{y} = \\int ' + num(a) + 'x\\,dx \\Rightarrow \\ln|y| = ' + num(a / 2) + 'x^2 + C \\Rightarrow y = ' + y0 + 'e^{' + num(a / 2) + 'x^2}') + D('y(' + num(x1) + ') = ' + y0 + 'e^{' + num(a * x1 * x1 / 2) + '} \\approx ' + fmt(y1, 3)) };
      }
      var y0b = rint(1, 4), x2 = rint(1, 4);
      return { q: bi('จงแก้ ', 'Solve ') + T('\\dfrac{dy}{dx} = \\dfrac{x}{y},\\ y(0) = ' + y0b) + bi(' แล้วหา ', ' and find ') + T('y(' + x2 + ')'), f: [['y(' + x2 + ')', sqrt(x2 * x2 + y0b * y0b)]], note: bi('ทศนิยม 2 ตำแหน่ง', '2 decimal places'),
        s: D('\\int y\\,dy = \\int x\\,dx \\Rightarrow y^2 = x^2 + C,\\ C = ' + y0b * y0b + ' \\Rightarrow y = \\sqrt{x^2 + ' + y0b * y0b + '}') + D('y(' + x2 + ') = \\sqrt{' + (x2 * x2 + y0b * y0b) + '} \\approx ' + fmt(sqrt(x2 * x2 + y0b * y0b), 3)) };
    },
    9: function () {
      var a = rnz(-3, 4), b = rnz(-3, 4), c = rnz(-3, 4), px = rnz(-2, 2), py = rnz(-2, 2);
      var Fv = a * px * px / 2 + b * px * py + c * py * py / 2;
      return { q: bi('สมการ ', 'The equation ') + T('(' + poly1([a, 1], ['x', 'ky']) + ')\\,dx + (' + poly1([b, c], ['x', 'y']) + ')\\,dy = 0') + bi(' เป็นสมการแม่นตรงเมื่อ k เท่าใด และผลเฉลยที่ผ่านจุด ', ' is exact for which k? Then find C for the solution through ') + T('(' + px + ', ' + py + ')'),
        f: [['k', b], ['C', Fv]], note: bi('ใช้ f(x, y) = C', 'use f(x, y) = C'),
        s: D('M_y = k,\\ N_x = ' + b + ' \\Rightarrow k = ' + b) + D('f = \\int M\\,dx = ' + new Fr(a, 2).tex() + 'x^2 + ' + b + 'xy,\\quad \\int N\\,dy = ' + b + 'xy + ' + new Fr(c, 2).tex() + 'y^2') + D(new Fr(a, 2).tex() + 'x^2 + ' + b + 'xy + ' + new Fr(c, 2).tex() + 'y^2 = C,\\quad C = f(' + px + ', ' + py + ') = ' + new Fr(a * px * px + 2 * b * px * py + c * py * py, 2).tex()) };
    },
    10: function () {
      var p = rnz(1, 4), q = rint(-6, 8), y0 = rint(-4, 5), ss = q / p, y1 = ss + (y0 - ss) * exp(-p);
      return { q: bi('จงแก้ ', 'Solve ') + T("y' + " + p + 'y = ' + q + ',\\ y(0) = ' + y0) + bi(' แล้วหา ', '. Find ') + T('y(1)') + bi(' และ ', ' and ') + T('\\lim_{x\\to\\infty} y'),
        f: [['y(1)', y1], ['lim y', ss]], note: bi('ทศนิยม 2 ตำแหน่งหรือเศษส่วน', 'decimals or fractions'),
        s: D('\\mu = e^{' + p + 'x},\\quad e^{' + p + 'x}y = \\int ' + q + 'e^{' + p + 'x}dx = ' + new Fr(q, p).tex() + 'e^{' + p + 'x} + C') + D('y = ' + new Fr(q, p).tex() + ' + Ce^{-' + p + 'x},\\quad C = ' + new Fr(y0 * p - q, p).tex() + ',\\quad y(1) \\approx ' + fmt(y1, 3) + ',\\quad y \\to ' + new Fr(q, p).tex()) };
    },
    11: function () {
      var r1 = rint(-5, 4), r2; do { r2 = rint(-5, 4); } while (r2 === r1);
      var B = -(r1 + r2), C = r1 * r2, hi = Math.max(r1, r2), lo = Math.min(r1, r2);
      return { q: bi('จงหารากของสมการลักษณะเฉพาะของ ', 'Find the characteristic roots of ') + T("y'' " + (B ? term(B, "y'", false) : '') + (C ? term(C, 'y', false) : '') + ' = 0') + bi(' แล้วเขียนผลเฉลยทั่วไป', ' and write the general solution'),
        f: [['r₁ (' + bi('มาก', 'larger') + ')', hi], ['r₂', lo]],
        s: D('r^2 ' + (B ? sgn(B) + 'r ' : '') + (C ? sgn(C) : '') + ' = ' + fac('r', hi) + fac('r', lo) + ' = 0') + D(ex('y = C_1e^{' + hi + 'x} + C_2e^{' + lo + 'x}')) };
    },
    12: function () {
      var p = rint(-3, 3), q; do { q = rint(-3, 3); } while (q === p);
      var A = rnz(-4, 4), B = rnz(-4, 4), al = A + B, be = -(A * q + B * p);
      var den = fac('s', p) + fac('s', q);
      return { q: bi('แยกเศษส่วนย่อย ', 'Write ') + T('Y(s) = \\dfrac{' + poly1([al, be], ['s', '']) + '}{' + den + '} = \\dfrac{A}{' + lin('s', p) + '} + \\dfrac{B}{' + lin('s', q) + '}') + bi(' แล้วหา ', ' and find ') + T('y(t) = \\mathcal L^{-1}\\{Y\\}'),
        f: [['A', A], ['B', B]],
        s: D('A = \\frac{' + al + '(' + p + ') ' + sgn(be) + '}{' + p + ' ' + sgn(-q) + '} = ' + A + ',\\qquad B = \\frac{' + al + '(' + q + ') ' + sgn(be) + '}{' + q + ' ' + sgn(-p) + '} = ' + B) + D(ex('y(t) = ' + A + 'e^{' + p + 't} ' + sgn(B) + 'e^{' + q + 't}')) + '<p class="small">' + bi('(วิธีปิดทับ: แทน s = ราก ของตัวส่วนแต่ละตัว)', '(cover-up: substitute each root of the denominator)') + '</p>' };
    }
  };
  W.practice = function (body, root) {
    var g = GEN[root.getAttribute('data-gen')], cur, good = 0, tried = 0;
    var q = document.createElement('div'), form = document.createElement('div'), fb = document.createElement('div'), sol = document.createElement('div');
    form.className = 'w-controls la-form'; fb.className = 'la-status'; sol.className = 'la-sol';
    var score = el('<span class="small muted"></span>');
    function close(x, a) { return abs(x - a) <= Math.max(0.011, abs(a) * 0.002); }
    function fresh() {
      cur = g(); q.innerHTML = cur.q + (cur.note ? '<p class="small muted" style="margin:4px 0 0">' + cur.note + '</p>' : '');
      form.innerHTML = ''; fb.innerHTML = ''; sol.innerHTML = ''; sol.hidden = true;
      cur.f.forEach(function (f) { form.appendChild(el('<label>' + f[0] + ' = <input type="text" inputmode="decimal" style="width:84px" autocomplete="off"></label>')); });
      var chk = el('<button type="button" class="btn la-primary">' + bi('ตรวจคำตอบ', 'Check') + '</button>'), see = el('<button type="button" class="btn">' + bi('ดูเฉลย', 'Solution') + '</button>'), nx = el('<button type="button" class="btn">' + bi('โจทย์ใหม่', 'New problem') + '</button>');
      var counted = false;
      chk.onclick = function () {
        var ins = form.querySelectorAll('input'), all = true, any = false;
        cur.f.forEach(function (f, i) {
          var v = parseNum(ins[i].value), ok = isFinite(v) && close(v, f[1]); if (ins[i].value.trim()) any = true;
          ins[i].classList.toggle('la-ok', ok); ins[i].classList.toggle('la-bad', !ok); if (!ok) all = false;
        });
        if (!any) { fb.innerHTML = bi('ใส่คำตอบก่อน', 'Enter an answer first'); return; }
        if (!counted) { tried++; if (all) good++; counted = true; }
        fb.innerHTML = '<b style="color:var(--' + (all ? 'tip' : 'warn') + ')">' + (all ? bi('✓ ถูกต้องทุกช่อง', '✓ All correct') : bi('✗ ยังมีช่องที่ไม่ถูก (กรอบแดง) ลองใหม่หรือดูเฉลย', '✗ Some boxes (red) are wrong — try again or open the solution')) + '</b>';
        score.innerHTML = bi('ถูก ', 'Correct ') + good + ' / ' + tried;
      };
      see.onclick = function () { sol.hidden = !sol.hidden; if (!sol.innerHTML) sol.innerHTML = cur.s + '<p class="small"><b>' + bi('คำตอบ: ', 'Answer: ') + '</b>' + cur.f.map(function (f) { return f[0] + ' = ' + (abs(f[1] - Math.round(f[1])) < 1e-9 ? Math.round(f[1]) : fmt(f[1], 3)); }).join(', ') + '</p>'; };
      nx.onclick = fresh;
      form.appendChild(chk); form.appendChild(see); form.appendChild(nx); form.appendChild(score);
      form.querySelectorAll('input').forEach(function (inp) { inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') chk.onclick(); }); });
    }
    body.appendChild(q); body.appendChild(form); body.appendChild(fb); body.appendChild(sol); fresh();
  };
  window.LA_GEN = GEN; /* exposed for self-tests */

  document.addEventListener('DOMContentLoaded', function () {
    Array.prototype.forEach.call(document.querySelectorAll('[data-la]'), function (root) {
      var fn = W[root.getAttribute('data-la')]; if (fn) fn(root.querySelector('.w-body'), root);
    });
  });
})();

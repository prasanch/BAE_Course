(function () {
  'use strict';

  function bi(th, en) {
    return '<span lang="th">' + th + '</span><span lang="en">' + en + '</span>';
  }

  function num(value, digits) {
    if (!isFinite(value)) return '--';
    var text = value.toFixed(digits === undefined ? 2 : digits);
    return text.replace('-0', '0');
  }

  function slider(root, key, labelTh, labelEn, min, max, step, value, unit) {
    var wrap = root.ownerDocument.createElement('label');
    wrap.innerHTML = bi(labelTh, labelEn) + ' ';
    var input = root.ownerDocument.createElement('input');
    input.type = 'range';
    input.min = min;
    input.max = max;
    input.step = step;
    input.value = value;
    input.setAttribute('data-k', key);
    var out = root.ownerDocument.createElement('b');
    out.setAttribute('data-v', key);
    wrap.appendChild(input);
    wrap.appendChild(document.createTextNode(' '));
    wrap.appendChild(out);
    if (unit) wrap.appendChild(document.createTextNode(' ' + unit));
    return { wrap: wrap, input: input, out: out };
  }

  function bind(root, update) {
    root.querySelectorAll('input[type="range"]').forEach(function (input) {
      input.addEventListener('input', update);
    });
    update();
  }

  function initQuality(root) {
    var controls = root.querySelector('[data-controls]');
    var s = slider(root, 'x', 'คุณภาพไอ x', 'Quality x', 0, 100, 1, 50, '%');
    controls.appendChild(s.wrap);
    var out = root.querySelector('[data-out]');
    bind(root, function () {
      var x = +s.input.value / 100;
      s.out.textContent = (x * 100).toFixed(0) + '%';
      var vf = 0.001043, vg = 1.694;
      var v = vf + x * (vg - vf);
      var u = 417.36 + x * 2088.7;
      var h = 419.17 + x * 2257;
      out.innerHTML = ro([
        ['v', num(v, 4) + ' m³/kg'],
        ['u', num(u, 1) + ' kJ/kg'],
        ['h', num(h, 1) + ' kJ/kg'],
        bi('สภาวะ', 'State'), x < 0.001 ? bi('ของเหลวอิ่มตัว', 'Saturated liquid') :
          x > 0.999 ? bi('ไออิ่มตัว', 'Saturated vapor') : bi('ของผสมอิ่มตัว', 'Saturated mixture')
      ]);
    });
  }

  function ro(items) {
    var html = '';
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      html += typeof item === 'string' ? '<span>' + item + '</span>' : '<span>' + item[0] + ' = <b>' + item[1] + '</b></span>';
    }
    return html;
  }

  function initFirstLaw(root) {
    var controls = root.querySelector('[data-controls]');
    var mass = slider(root, 'm', 'มวล', 'Mass', 0.1, 5, 0.1, 1, 'kg');
    var q = slider(root, 'q', 'ความร้อนเข้า Q', 'Heat input Q', -500, 500, 10, 250, 'kJ');
    var w = slider(root, 'w', 'งานออก W', 'Work output W', -500, 500, 10, 100, 'kJ');
    var ti = slider(root, 'ti', 'อุณหภูมิเริ่มต้น', 'Initial temperature', 250, 700, 5, 300, 'K');
    controls.appendChild(mass.wrap); controls.appendChild(q.wrap); controls.appendChild(w.wrap); controls.appendChild(ti.wrap);
    var out = root.querySelector('[data-out]');
    bind(root, function () {
      mass.out.textContent = mass.input.value;
      q.out.textContent = q.input.value;
      w.out.textContent = w.input.value;
      ti.out.textContent = ti.input.value;
      var cv = 0.718;
      var du = +q.input.value - +w.input.value;
      var tf = +ti.input.value + du / (+mass.input.value * cv);
      out.innerHTML = ro([
        ['ΔU', num(du, 1) + ' kJ'],
        ['T₂', num(tf, 1) + ' K'],
        ['Q − W', num(du, 1) + ' kJ'],
        du >= 0 ? bi('พลังงานในระบบเพิ่ม', 'Internal energy increases') : bi('พลังงานในระบบลด', 'Internal energy decreases')
      ]);
    });
  }

  function initOpen(root) {
    var controls = root.querySelector('[data-controls]');
    var mode = root.ownerDocument.createElement('button');
    mode.type = 'button';
    mode.className = 'btn';
    mode.setAttribute('aria-pressed', 'true');
    mode.innerHTML = bi('หัวฉีด / กังหัน', 'Nozzle / turbine');
    var mass = slider(root, 'm', 'อัตราการไหลมวล', 'Mass flow rate', 0.1, 20, 0.1, 2, 'kg/s');
    var h1 = slider(root, 'h1', 'เอนทาลปีขาเข้า h₁', 'Inlet enthalpy h₁', 200, 3500, 10, 3000, 'kJ/kg');
    var h2 = slider(root, 'h2', 'เอนทาลปีขาออก h₂', 'Exit enthalpy h₂', 100, 3300, 10, 2400, 'kJ/kg');
    controls.appendChild(mode); controls.appendChild(mass.wrap); controls.appendChild(h1.wrap); controls.appendChild(h2.wrap);
    var turbine = false;
    mode.addEventListener('click', function () {
      turbine = !turbine;
      mode.setAttribute('aria-pressed', String(turbine));
      mode.innerHTML = turbine ? bi('กังหัน', 'Turbine') : bi('หัวฉีด / กังหัน', 'Nozzle / turbine');
      update();
    });
    var out = root.querySelector('[data-out]');
    function update() {
      mass.out.textContent = mass.input.value;
      h1.out.textContent = h1.input.value;
      h2.out.textContent = h2.input.value;
      var dh = +h1.input.value - +h2.input.value;
      var ke = dh * 1000;
      var power = +mass.input.value * dh;
      out.innerHTML = ro([
        ['Δh', num(dh, 1) + ' kJ/kg'],
        turbine ? ['Wdot', num(power, 1) + ' kW'] : ['Δke', num(ke, 0) + ' J/kg'],
        dh >= 0 ? bi('สารคายเอนทาลปี', 'Fluid loses enthalpy') : bi('สารได้รับเอนทาลปี', 'Fluid gains enthalpy')
      ]);
    }
    bind(root, update);
  }

  function initEntropy(root) {
    var controls = root.querySelector('[data-controls]');
    var m1 = slider(root, 'm1', 'มวลร้อน', 'Hot mass', 0.1, 5, 0.1, 1, 'kg');
    var m2 = slider(root, 'm2', 'มวลเย็น', 'Cold mass', 0.1, 5, 0.1, 1, 'kg');
    var t1 = slider(root, 't1', 'อุณหภูมิร้อน', 'Hot temperature', 310, 500, 2, 400, 'K');
    var t2 = slider(root, 't2', 'อุณหภูมิเย็น', 'Cold temperature', 280, 350, 2, 300, 'K');
    controls.appendChild(m1.wrap); controls.appendChild(m2.wrap); controls.appendChild(t1.wrap); controls.appendChild(t2.wrap);
    var out = root.querySelector('[data-out]');
    bind(root, function () {
      [m1, m2, t1, t2].forEach(function (s) { s.out.textContent = s.input.value; });
      var cp = 4.18, M1 = +m1.input.value, M2 = +m2.input.value, T1 = +t1.input.value, T2 = +t2.input.value;
      var tf = (M1 * T1 + M2 * T2) / (M1 + M2);
      var sgen = cp * (M1 * Math.log(tf / T1) + M2 * Math.log(tf / T2));
      out.innerHTML = ro([
        ['Tᶠ', num(tf, 1) + ' K'],
        ['Sgen', num(sgen, 3) + ' kJ/K'],
        sgen >= -1e-8 ? bi('เป็นไปได้ (Sgen ≥ 0)', 'Possible (Sgen ≥ 0)') : bi('ไม่เป็นไปได้', 'Impossible')
      ]);
    });
  }

  function initCarnot(root) {
    var controls = root.querySelector('[data-controls]');
    var th = slider(root, 'th', 'อุณหภูมิร้อน', 'Hot temperature', 400, 1200, 10, 800, 'K');
    var tl = slider(root, 'tl', 'อุณหภูมเย็น', 'Cold temperature', 250, 700, 10, 300, 'K');
    controls.appendChild(th.wrap); controls.appendChild(tl.wrap);
    var out = root.querySelector('[data-out]');
    bind(root, function () {
      th.out.textContent = th.input.value;
      tl.out.textContent = tl.input.value;
      var eff = th.input.value > tl.input.value ? 1 - (+tl.input.value / +th.input.value) : 0;
      var qh = 100;
      var w = qh * eff;
      var ql = qh - w;
      out.innerHTML = ro([
        ['ηCarnot', num(eff * 100, 1) + '%'],
        ['Wnet', num(w, 1) + ' kJ'],
        ['QL', num(ql, 1) + ' kJ'],
        eff <= 1 ? bi('สำหรับ QH = 100 kJ', 'For QH = 100 kJ') : ''
      ]);
    });
  }

  function initRefrigeration(root) {
    var controls = root.querySelector('[data-controls]');
    var te = slider(root, 'te', 'อุณหภูมิระเหย', 'Evaporator temperature', 250, 300, 1, 268, 'K');
    var tc = slider(root, 'tc', 'อุณหภูมิคอนเดนเซอร์', 'Condenser temperature', 300, 330, 1, 310, 'K');
    controls.appendChild(te.wrap); controls.appendChild(tc.wrap);
    var out = root.querySelector('[data-out]');
    bind(root, function () {
      te.out.textContent = te.input.value;
      tc.out.textContent = tc.input.value;
      var Tle = +te.input.value, Thc = +tc.input.value;
      var cop = Thc > Tle ? Tle / (Thc - Tle) : 0;
      var ql = 10;
      var work = cop > 0 ? ql / cop : 0;
      out.innerHTML = ro([
        ['COPCarnot', num(cop, 2)],
        ['Ẇin for 10 kW cooling', num(work, 2) + ' kW'],
        cop > 0 ? bi('แบบอุดมคติ: เป็นขอบเขตบน', 'Ideal limit: upper bound') : bi('ตรวจช่วงอุณหภูมิ', 'Check temperatures')
      ]);
    });
  }

  function initCooling(root) {
    var controls = root.querySelector('[data-controls]');
    var area = slider(root, 'area', 'พื้นที่ผนัง', 'Wall area', 1, 200, 1, 40, 'm²');
    var u = slider(root, 'u', 'ค่าสัมประสิทธิ์ U', 'U-value', 0.1, 2, 0.05, 0.5, 'W/m²·K');
    var dt = slider(root, 'dt', 'อุณหภูมินอก − ใน', 'Outdoor − indoor', 0, 40, 1, 15, 'K');
    controls.appendChild(area.wrap); controls.appendChild(u.wrap); controls.appendChild(dt.wrap);
    var out = root.querySelector('[data-out]');
    bind(root, function () {
      area.out.textContent = area.input.value;
      u.out.textContent = u.input.value;
      dt.out.textContent = dt.input.value;
      var wall = +area.input.value * +u.input.value * +dt.input.value;
      var air = wall * 0.25;
      var product = wall * 0.15;
      var total = wall + air + product;
      out.innerHTML = ro([
        ['Wall', num(wall, 0) + ' W'],
        ['Air-change', num(air, 0) + ' W'],
        ['Product + misc.', num(product, 0) + ' W'],
        ['Total estimate', num(total, 0) + ' W = ' + num(total / 1000, 2) + ' kW']
      ]);
    });
  }

  var INIT = {
    'thermo-quality': initQuality,
    'thermo-first-law': initFirstLaw,
    'thermo-open': initOpen,
    'thermo-entropy': initEntropy,
    'thermo-carnot': initCarnot,
    'thermo-refrigeration': initRefrigeration,
    'thermo-cooling': initCooling
  };

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.widget[data-widget]').forEach(function (root) {
      var fn = INIT[root.getAttribute('data-widget')];
      if (fn) fn(root);
    });
  });
})();

/* ==========================================================================
   Course notes — site script (shared by every course)
   - language switch (ไทย / EN / TH+EN), remembered per browser
   - light / dark theme toggle
   - chapter sidebar + previous/next pager, built from COURSES below.
     A page says which course it belongs to with <html data-course="…">.
   - chapter cards on a course home page (<div id="chapter-cards">)
   - KaTeX math rendering
   Load this in <head> WITHOUT defer so the saved language applies before paint.

   Adding a chapter: add an entry to the course's `chapters` list below
   (set draft: true while the page is still a template), and create the
   page in <course>/chapters/ — copy any chapter of that course as a start.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var LANG_KEY = 'laode.lang';
  var THEME_KEY = 'laode.theme';

  function load(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* storage unavailable */ }
  }

  /* ---- apply saved preferences immediately ---- */
  var savedLang = load(LANG_KEY);
  root.setAttribute('data-lang', savedLang === 'en' || savedLang === 'both' ? savedLang : 'th');
  root.lang = root.getAttribute('data-lang') === 'en' ? 'en' : 'th';
  var savedTheme = load(THEME_KEY);
  if (savedTheme === 'dark' || savedTheme === 'light') root.setAttribute('data-theme', savedTheme);

  /* ---- single source of truth: courses, their parts and chapters ---- */
  var COURSES = {
    la: {
      th: 'พีชคณิตเชิงเส้นและสมการเชิงอนุพันธ์', en: 'Linear Algebra & ODE', dir: 'linear-algebra',
      parts: {
        la: { th: 'พีชคณิตเชิงเส้น', en: 'Linear Algebra', color: 'var(--la)' },
        fa: { th: 'การวิเคราะห์ฟูเรียร์', en: 'Fourier Analysis', color: 'var(--fa)' },
        ode: { th: 'สมการเชิงอนุพันธ์', en: 'Differential Equations', color: 'var(--ode)' }
      },
      chapters: [
        { file: 'ch01-linear-systems.html', part: 'la', week: 1, th: 'ระบบสมการเชิงเส้นและ RREF', en: 'Linear Systems & RREF' },
        { file: 'ch02-matrices.html', part: 'la', week: 2, th: 'เมทริกซ์และดีเทอร์มิแนนต์', en: 'Matrices & Determinants' },
        { file: 'ch03-vectors.html', part: 'la', week: 4, th: 'เวกเตอร์', en: 'Vectors' },
        { file: 'ch04-linear-transformations.html', part: 'la', week: 5, th: 'การแปลงเชิงเส้น', en: 'Linear Transformations' },
        { file: 'ch05-eigen.html', part: 'la', week: 6, th: 'ค่าเฉพาะและเวกเตอร์เฉพาะ', en: 'Eigenvalues & Eigenvectors' },
        { file: 'ch06-svd-least-squares.html', part: 'la', week: 7, th: 'SVD และกำลังสองน้อยที่สุด', en: 'SVD & Least Squares' },
        { file: 'ch07-fourier.html', part: 'fa', week: 8, th: 'อนุกรมและการแปลงฟูเรียร์', en: 'Fourier Series & Transform' },
        { file: 'ch08-ode-separable.html', part: 'ode', week: 9, th: 'ODE 1: บทนำและสมการแยกตัวแปรได้', en: 'ODE 1: Intro & Separable Equations' },
        { file: 'ch09-ode-homogeneous-exact.html', part: 'ode', week: 10, th: 'ODE 2: สมการเอกพันธ์และสมการแม่นตรง', en: 'ODE 2: Homogeneous & Exact Equations' },
        { file: 'ch10-ode-linear.html', part: 'ode', week: 11, th: 'ODE 3: สมการเชิงเส้นอันดับหนึ่ง', en: 'ODE 3: First-Order Linear Equations' },
        { file: 'ch11-ode-higher-order.html', part: 'ode', week: 12, th: 'ODE 4: สมการอันดับสูงและการประยุกต์', en: 'ODE 4: Higher-Order Equations & Applications' },
        { file: 'ch12-laplace.html', part: 'ode', week: 13, th: 'การแปลงลาปลาซ', en: 'The Laplace Transform' }
      ]
    },

    thermo: {
      th: 'อุณหพลศาสตร์', en: 'Thermodynamics', dir: 'thermodynamics',
      parts: {
        basics: { th: 'หลักการพื้นฐาน', en: 'Fundamentals', color: 'var(--fa)' },
        cycles: { th: 'วัฏจักรทางอุณหพลศาสตร์', en: 'Thermodynamic Cycles', color: 'var(--la)' },
        hvac: { th: 'การปรับอากาศ', en: 'Air Conditioning', color: 'var(--ode)' }
      },
      chapters: [
        { file: 'ch01-properties.html', part: 'basics', week: 1, pdf: 'Thermodynamics_WK1_ThermodynamicsProperties_Student.pdf', th: 'คุณสมบัติทางอุณหพลศาสตร์', en: 'Thermodynamic Properties' },
        { file: 'ch02-first-law.html', part: 'basics', week: 2, pdf: 'Thermodynamics_WK2_1stLawOfThermodynamics_AfterClass­Student.pdf', th: 'กฎข้อที่หนึ่งของอุณหพลศาสตร์', en: 'The First Law of Thermodynamics' },
        { file: 'ch03-open-systems.html', part: 'basics', week: 3, pdf: 'Thermodynamics_WK3_OpenSystem_Colour.pdf', th: 'ระบบเปิด', en: 'Open Systems' },
        { file: 'ch04-second-law.html', part: 'basics', week: 4, pdf: 'Thermodynamics_WK4_2ndLaw of Thermodynamics_Colour.pdf', th: 'กฎข้อที่สองของอุณหพลศาสตร์', en: 'The Second Law of Thermodynamics' },
        { file: 'ch05-carnot-rankine.html', part: 'cycles', week: '5–6', pdf: 'Thermodynamics_WK5,6,7_Carnot Rankine Refrigeration Cycle.pdf', th: 'วัฏจักรคาร์โนต์และวัฏจักรแรงคิน', en: 'Carnot & Rankine Cycles' },
        { file: 'ch06-refrigeration.html', part: 'cycles', week: '7–8', pdf: 'Thermodynamics_WK8_RefrigerationCycle_Ideal and Actual Refrigeration Cycle-Color.pdf', th: 'วัฏจักรทำความเย็นอุดมคติและวัฏจักรจริง', en: 'Ideal & Actual Refrigeration Cycles' },
        { file: 'ch07-cooling-load.html', part: 'hvac', week: 9, pdf: 'Thermodynamics_Wk9_CoolingLoad_Color.pdf', th: 'ภาระการทำความเย็น', en: 'Cooling Load' },
        { file: 'ch08-psychrometrics.html', part: 'hvac', week: 10, pdf: 'Thermodynamics_WK10_Psychrometric Chart_BeforeClass_Color.pdf', th: 'แผนภูมิไซโครเมตริก', en: 'The Psychrometric Chart' }
      ]
    },

    cal2: {
      th: 'แคลคูลัส 2', en: 'Calculus 2', dir: 'calculus2',
      parts: {
        polar: { th: 'สมการอิงตัวแปรเสริมและพิกัดเชิงขั้ว', en: 'Parametric & Polar', color: 'var(--fa)' },
        space: { th: 'เวกเตอร์และเรขาคณิตในปริภูมิ', en: 'Vectors & Space', color: 'var(--la)' },
        multi: { th: 'ฟังก์ชันหลายตัวแปร', en: 'Several Variables', color: 'var(--key)' },
        integ: { th: 'ปริพันธ์หลายชั้นและปริพันธ์ตามเส้น', en: 'Multiple & Line Integrals', color: 'var(--ode)' }
      },
      chapters: [
        { file: 'ch01-parametric-polar.html', part: 'polar', week: 1, sections: '10.1–10.3', pdf: 'Rawdata/cal2_lecture01_10.1,10.2,10.3.pdf', th: 'สมการอิงตัวแปรเสริมและพิกัดเชิงขั้ว', en: 'Parametric Curves & Polar Coordinates' },
        { file: 'ch02-polar-graphs-3d.html', part: 'polar', week: 2, sections: '10.4–11.1', pdf: 'Rawdata/cal2_lecture02_10.4,10.5,11.1.pdf', th: 'กราฟเชิงขั้ว พื้นที่และความยาว และระบบพิกัดสามมิติ', en: 'Polar Graphs, Areas & Lengths; 3D Coordinates' },
        { file: 'ch03-vectors.html', part: 'space', week: 3, sections: '11.2–11.4', pdf: 'Rawdata/cal2_lecture03_11.2,11.3,11.4.pdf', th: 'เวกเตอร์ ผลคูณจุด และผลคูณไขว้', en: 'Vectors, Dot & Cross Products' },
        { file: 'ch04-lines-planes-surfaces.html', part: 'space', week: 4, sections: '11.5–11.6', pdf: 'Rawdata/cal2_lecture04_11.5,11.6.pdf', th: 'เส้นตรง ระนาบ ทรงกระบอก และพื้นผิวกำลังสอง', en: 'Lines, Planes, Cylinders & Quadric Surfaces' },
        { file: 'ch05-space-curves.html', part: 'space', week: 5, sections: '12.1–12.2', pdf: 'Rawdata/cal2_lecture05_12.1,12.2.pdf', th: 'เส้นโค้งในปริภูมิและปริพันธ์ของฟังก์ชันเวกเตอร์', en: 'Space Curves & Integrals of Vector Functions' },
        { file: 'ch06-arc-length-curvature.html', part: 'space', week: 6, sections: '12.3–12.6', pdf: 'Rawdata/cal2_lecture06_12.3,12.4.pdf', th: 'ความยาวส่วนโค้งและความโค้ง', en: 'Arc Length & Curvature' },
        { file: 'ch07-partial-derivatives.html', part: 'multi', week: 7, sections: '13.1–13.3', pdf: 'Rawdata/cal2_lecture07_13.1,13.2,13.3.pdf', th: 'ฟังก์ชันหลายตัวแปร ลิมิต และอนุพันธ์ย่อย', en: 'Functions of Several Variables & Partial Derivatives' },
        { file: 'ch08-chain-rule-gradient.html', part: 'multi', week: 8, sections: '13.4–13.5', pdf: 'Rawdata/cal2_lecture08_13.4,13.5.pdf', th: 'กฎลูกโซ่ อนุพันธ์ระบุทิศทาง และเกรเดียนต์', en: 'Chain Rule, Directional Derivatives & Gradient' },
        { file: 'ch09-tangent-planes-extrema.html', part: 'multi', week: 10, sections: '13.6–13.7', pdf: 'Rawdata/cal2_lecture10_13.6,13.7.pdf', th: 'ระนาบสัมผัส ผลต่างเชิงอนุพันธ์ และค่าสุดขีด', en: 'Tangent Planes, Differentials & Extreme Values' },
        { file: 'ch10-double-integrals.html', part: 'integ', week: 11, sections: '14.1–14.3', pdf: 'Rawdata/cal2_lecture11_14.1,14.2,14.3.pdf', th: 'ปริพันธ์สองชั้น', en: 'Double Integrals' },
        { file: 'ch11-polar-triple-integrals.html', part: 'integ', week: 12, sections: '14.4–14.5', pdf: 'Rawdata/cal2_lecture12_14.4,14.5.pdf', th: 'ปริพันธ์สองชั้นในพิกัดเชิงขั้วและปริพันธ์สามชั้น', en: 'Double Integrals in Polar Form & Triple Integrals' },
        { file: 'ch12-cylindrical-spherical.html', part: 'integ', week: 13, sections: '14.7–14.8', pdf: 'Rawdata/cal2_lecture13_14.7,14.8.pdf', th: 'ปริพันธ์สามชั้นในพิกัดทรงกระบอกและทรงกลม และการแทนค่า', en: 'Cylindrical & Spherical Coordinates; Substitutions' },
        { file: 'ch13-line-integrals.html', part: 'integ', week: 15, sections: '15.1–15.2', pdf: 'Rawdata/cal2_lecture15_15.1,15.2.pdf', th: 'ปริพันธ์ตามเส้นและสนามเวกเตอร์', en: 'Line Integrals & Vector Fields' },
        { file: 'ch14-greens-theorem.html', part: 'integ', week: 16, sections: '15.3–15.4', pdf: 'Rawdata/cal2_lecture16_15.3,15.4_LectureNote.pdf', th: 'สนามอนุรักษ์และทฤษฎีบทของกรีน', en: 'Conservative Fields & Green’s Theorem' }
      ]
    }
  };

  var COURSE_KEY = root.getAttribute('data-course') || 'la';
  var COURSE = COURSES[COURSE_KEY] || COURSES.la;
  var PARTS = COURSE.parts;
  var CHAPTERS = COURSE.chapters;

  function bi(th, en) {
    return '<span lang="th">' + th + '</span><span lang="en">' + en + '</span>';
  }

  /* ---- language ---- */
  function setLang(lang) {
    root.setAttribute('data-lang', lang);
    root.lang = lang === 'en' ? 'en' : 'th';
    save(LANG_KEY, lang);
    syncLangButtons();
    document.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
  }
  function syncLangButtons() {
    var current = root.getAttribute('data-lang');
    var buttons = document.querySelectorAll('[data-set-lang]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', String(buttons[i].getAttribute('data-set-lang') === current));
    }
  }

  /* ---- theme ---- */
  var darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function currentTheme() {
    var t = root.getAttribute('data-theme');
    if (t) return t;
    return darkQuery && darkQuery.matches ? 'dark' : 'light';
  }
  function toggleTheme() {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    save(THEME_KEY, next);
    document.dispatchEvent(new CustomEvent('themechange'));
  }
  if (darkQuery && darkQuery.addEventListener) {
    darkQuery.addEventListener('change', function () {
      if (!root.getAttribute('data-theme')) document.dispatchEvent(new CustomEvent('themechange'));
    });
  }

  /* ---- sidebar & pager (chapter pages only) ---- */
  function currentIndex() {
    var here = location.pathname.split('/').pop();
    for (var i = 0; i < CHAPTERS.length; i++) if (CHAPTERS[i].file === here) return i;
    var n = parseInt(root.getAttribute('data-chapter'), 10);
    return isNaN(n) ? -1 : n - 1;
  }

  var DRAFT_BADGE = '<span class="draft-badge">' + bi('เร็ว ๆ นี้', 'Soon') + '</span>';

  function buildSidebar(sidebar, idx) {
    var html = '<a class="side-home" href="../../index.html">' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg>' +
      bi('ทุกวิชา', 'All courses') + '</a>' +
      '<a class="side-home" href="../index.html">' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>' +
      bi('หน้าหลักรายวิชา', 'Course home') + '</a>';
    var lastPart = null;
    for (var i = 0; i < CHAPTERS.length; i++) {
      var c = CHAPTERS[i];
      if (c.part !== lastPart) {
        if (lastPart !== null) html += '</ul>';
        var p = PARTS[c.part];
        html += '<div class="side-part"><span class="dot" style="background:' + p.color + '"></span>' + bi(p.th, p.en) + '</div><ul class="side-list">';
        lastPart = c.part;
      }
      html += '<li><a class="side-link" href="' + c.file + '"' + (i === idx ? ' aria-current="page"' : '') + '>' +
        '<span class="num">' + String(i + 1).padStart(2, '0') + '</span><span>' + bi(c.th, c.en) + (c.draft ? ' ' + DRAFT_BADGE : '') + '</span></a></li>';
    }
    html += '</ul>';
    html += '<button type="button" class="side-home cookie-settings" data-open-consent hidden style="margin-top:18px;border:0;background:none;font-family:inherit;cursor:pointer">' +
      bi('ตั้งค่าคุกกี้', 'Cookie settings') + '</button>';
    sidebar.innerHTML = html;
  }

  function buildPager(pager, idx) {
    var html = '';
    if (idx > 0) {
      var p = CHAPTERS[idx - 1];
      html += '<a class="prev" href="' + p.file + '"><span class="dir">← ' + bi('บทก่อนหน้า', 'Previous') + '</span><span class="t">' + bi(p.th, p.en) + '</span></a>';
    }
    if (idx >= 0 && idx < CHAPTERS.length - 1) {
      var n = CHAPTERS[idx + 1];
      html += '<a class="next" href="' + n.file + '"><span class="dir">' + bi('บทถัดไป', 'Next') + ' →</span><span class="t">' + bi(n.th, n.en) + '</span></a>';
    }
    pager.innerHTML = html;
  }

  /* ---- chapter cards on a course home page (<div id="chapter-cards">) ---- */
  function buildCards(box) {
    var html = '';
    var lastPart = null, n = 0;
    for (var i = 0; i < CHAPTERS.length; i++) {
      var c = CHAPTERS[i];
      if (c.part !== lastPart) {
        if (lastPart !== null) html += '</div></section>';
        n++;
        var p = PARTS[c.part];
        html += '<section class="part" style="--accent:' + p.color + '">' +
          '<div class="part-head"><span class="part-no">' + bi('ภาคที่ ' + n, 'Part ' + n) + '</span><h2>' + bi(p.th, p.en) + '</h2></div><div class="cards">';
        lastPart = c.part;
      }
      html += '<a class="card' + (c.draft ? ' is-draft' : '') + '" href="chapters/' + c.file + '">' +
        '<div class="meta"><span class="ch">' + bi('บทที่ ' + (i + 1), 'Chapter ' + (i + 1)) + '</span>' +
        '<span>' + bi('สัปดาห์ ' + c.week, 'Week ' + c.week) + (c.sections ? ' · §' + c.sections : '') + '</span></div>' +
        '<h3>' + bi(c.th, c.en) + '</h3>' +
        (c.draft ? '<p class="draft-note">' + DRAFT_BADGE + ' ' + bi('กำลังเรียบเรียงเนื้อหา — ดูเอกสาร PDF ได้ก่อน', 'Notes in preparation — the PDF is available') + '</p>' : '') +
        '<span class="go">' + bi('เปิดบทนี้ →', 'Open →') + '</span></a>';
    }
    if (lastPart !== null) html += '</div></section>';
    box.innerHTML = html;
  }

  /* ---- math ---- */
  function renderMath() {
    if (typeof window.renderMathInElement !== 'function') return;
    window.renderMathInElement(document.body, {
      delimiters: [
        { left: '\\[', right: '\\]', display: true },
        { left: '\\(', right: '\\)', display: false }
      ],
      throwOnError: false,
      ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option']
    });
  }

  function addMainHomeLink() {
    var topbar = document.querySelector('.topbar');
    var controls = topbar && topbar.querySelector('.controls');
    if (!topbar || !controls || topbar.querySelector('.main-home-link')) return;
    if (!root.hasAttribute('data-course')) return;

    var link = document.createElement('a');
    link.className = 'main-home-link';
    link.href = 'https://prasanch.github.io/BAE_Course/index.html';
    link.setAttribute('aria-label', 'Return to main course page');
    link.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>' +
      '<span class="main-home-text">' + bi('หน้าหลัก', 'Main') + '</span>';
    topbar.insertBefore(link, controls);
  }

  /* ---- wire up ---- */
  document.addEventListener('DOMContentLoaded', function () {
    addMainHomeLink();
    syncLangButtons();
    document.addEventListener('click', function (e) {
      var langBtn = e.target.closest('[data-set-lang]');
      if (langBtn) { setLang(langBtn.getAttribute('data-set-lang')); return; }
      if (e.target.closest('.theme-toggle')) { toggleTheme(); return; }
      if (e.target.closest('.nav-toggle')) { document.body.classList.toggle('nav-open'); return; }
      if (e.target.closest('.scrim') || e.target.closest('a.side-link')) document.body.classList.remove('nav-open');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') document.body.classList.remove('nav-open');
    });

    var idx = currentIndex();
    var sidebar = document.getElementById('sidebar');
    if (sidebar) buildSidebar(sidebar, idx);
    var pager = document.getElementById('pager');
    if (pager) buildPager(pager, idx);
    var cards = document.getElementById('chapter-cards');
    if (cards) buildCards(cards);

    renderMath();
  });

  window.LAODE = { courses: COURSES, course: COURSE, chapters: CHAPTERS, parts: PARTS, currentTheme: currentTheme };
})();

(function () {
  'use strict';
  const E = window.PaletteEngine;
  const BRANDS = { bm: 'Benjamin Moore', sw: 'Sherwin-Williams' };
  const DATA_FILES = { bm: 'data/benjamin-moore.csv', sw: 'data/sherwin-williams.csv' };
  const PAINTS = { bm: [], sw: [] };
  function norm(s) { return String(s).toLowerCase().replace(/^sw\s*/, '').replace(/[\s.\-]/g, ''); }

  // ---------- embedded in another site (Squarespace) ----------
  const framed = window.parent !== window;
  if (framed) {
    document.documentElement.classList.add('framed');
    // Tell the parent page how tall the tool is, so the iframe never needs its own scrollbar
    let lastH = 0;
    const sendHeight = () => {
      const h = Math.ceil(document.documentElement.getBoundingClientRect().height);
      if (Math.abs(h - lastH) > 1) { lastH = h; window.parent.postMessage({ type: 'villa-palette:height', height: h }, '*'); }
    };
    const heightObserver = new ResizeObserver(sendHeight);
    heightObserver.observe(document.documentElement);
    window.addEventListener('load', sendHeight);
  }

  // ---------- colour lists (CSV files in /data, same columns as the spreadsheets) ----------
  function parseCSV(text) {
    const rows = []; let row = [], field = '', i = 0, inQ = false;
    text = text.replace(/^﻿/, '');
    while (i < text.length) {
      const ch = text[i];
      if (inQ) {
        if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
        else field += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(field); field = ''; rows.push(row); row = [];
      } else field += ch;
      i++;
    }
    if (field || row.length) { row.push(field); rows.push(row); }
    return rows;
  }
  function loadBrand(b) {
    return fetch(DATA_FILES[b], { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(DATA_FILES[b]); return r.text(); }).then((text) => {
      const rows = parseCSV(text);
      const head = rows.shift().map((h) => h.trim().toLowerCase());
      const col = (re) => head.findIndex((h) => re.test(h));
      const iN = col(/name/), iC = col(/^code|number/), iH = col(/hex/), iA = col(/alternate/), iL = col(/^lrv/);
      PAINTS[b] = rows.filter((r) => r[iN] && /^#?[0-9a-f]{6}$/i.test((r[iH] || '').trim())).map((r) => {
        const hex = r[iH].trim().toUpperCase();
        const p = { n: r[iN].trim(), c: String(r[iC] || '').trim(), h: hex[0] === '#' ? hex : '#' + hex, a: iA >= 0 ? (r[iA] || '').trim() : '', b };
        if (iL >= 0 && String(r[iL] || '').trim() !== '') p.lrv = parseFloat(r[iL]);
        p._search = (p.n + ' ' + p.c + ' ' + p.a).toLowerCase();
        p._codes = [p.c].concat(p.a ? p.a.split(/,\s*/) : []).map(norm);
        return E.analyse(p);
      });
    });
  }

  const BRAND_COLOURS = { title: '#525A62', text: '#6B7177', rust: '#8A4A38', grey: '#606569', light: '#9AA0A5' };
  const state = { brand: 'bm', base: null, scheme: 'monochromatic', palette: [] };

  // ---------- assets ----------
  const logoImg = new Image(); logoImg.src = 'assets/img/logo.png';
  const ready = Promise.all([
    new Promise((r) => { logoImg.complete ? r() : (logoImg.onload = r); }),
    // Avenir Next is built into Apple devices; VPSans (Nunito Sans) is the stand-in elsewhere
    document.fonts.load('400 22px VPSans'), document.fonts.load('500 22px VPSans'), document.fonts.load('600 22px VPSans'),
  ]).catch(() => {});

  // ---------- search ----------
  const q = document.getElementById('q');
  const results = document.getElementById('results');
  let matches = [], active = -1;

  function search(text) {
    const t = text.trim().toLowerCase();
    if (!t) return [];
    const nt = norm(t);
    const scored = [];
    for (const p of PAINTS[state.brand]) {
      let s = -1;
      const n = p.n.toLowerCase();
      if (p._codes.includes(nt)) s = 0;
      else if (n === t) s = 1;
      else if (n.startsWith(t)) s = 2;
      else if (p._codes.some((c) => c.startsWith(nt)) && nt.length >= 2) s = 3;
      else if (n.split(/\s+/).some((w) => w.startsWith(t))) s = 4;
      else if (p._search.includes(t)) s = 5;
      if (s >= 0) scored.push([s, p]);
    }
    scored.sort((a, b) => a[0] - b[0] || a[1].n.localeCompare(b[1].n));
    return scored.slice(0, 30).map((x) => x[1]);
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function renderResults() {
    if (!q.value.trim()) { results.classList.remove('open'); q.setAttribute('aria-expanded', 'false'); return; }
    results.innerHTML = matches.length ? matches.map((p, i) =>
      `<div class="result${i === active ? ' active' : ''}" role="option" data-i="${i}"><span class="dot" style="background:${p.h}"></span>` +
      `<span><span class="nm">${esc(p.n)}</span><br><span class="cd">${esc(p.c)}${p.a ? ' <span class="alt">· also ' + esc(p.a) + '</span>' : ''}</span></span></div>`
    ).join('') : '<div class="noresult">No colours match. Try the name or number.</div>';
    results.classList.add('open'); q.setAttribute('aria-expanded', 'true');
  }
  q.addEventListener('input', () => { matches = search(q.value); active = -1; renderResults(); });
  q.addEventListener('keydown', (e) => {
    if (!results.classList.contains('open')) return;
    if (e.key === 'ArrowDown') { active = Math.min(active + 1, matches.length - 1); renderResults(); e.preventDefault(); scrollActive(); }
    else if (e.key === 'ArrowUp') { active = Math.max(active - 1, 0); renderResults(); e.preventDefault(); scrollActive(); }
    else if (e.key === 'Enter') { const p = matches[active >= 0 ? active : 0]; if (p) choose(p); e.preventDefault(); }
    else if (e.key === 'Escape') { results.classList.remove('open'); }
  });
  function scrollActive() { const el = results.querySelector('.active'); if (el) el.scrollIntoView({ block: 'nearest' }); }
  results.addEventListener('mousedown', (e) => { const el = e.target.closest('.result'); if (el) { e.preventDefault(); choose(matches[+el.dataset.i]); } });
  document.addEventListener('click', (e) => { if (!e.target.closest('.search')) results.classList.remove('open'); });

  document.querySelectorAll('.brand-toggle button').forEach((btn) => btn.addEventListener('click', () => {
    if (state.brand === btn.dataset.brand) return;
    state.brand = btn.dataset.brand;
    document.querySelectorAll('.brand-toggle button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    q.placeholder = state.brand === 'bm' ? 'e.g. Tofino Sunset or CC-156' : 'e.g. Agreeable Gray or 7029';
    q.value = ''; results.classList.remove('open');
    // Put the cursor in the search box on computers only; on phones that would pop up the keyboard
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) q.focus();
  }));

  function showChosen(p) {
    const chosen = document.getElementById('chosen');
    chosen.innerHTML = `<span class="dot" style="background:${p.h}"></span><span><span class="nm">${esc(p.n)}</span><br><span class="cd">${BRANDS[p.b]} · ${esc(p.c)} · LRV ${p._lrv}</span></span>`;
    chosen.classList.add('show');
  }
  function choose(p) {
    state.base = p; state.brand = p.b;
    q.value = ''; results.classList.remove('open'); q.setAttribute('aria-expanded', 'false');
    showChosen(p);
    rebuild();
  }

  // ---------- palette ----------
  const schemeSel = document.getElementById('scheme');
  schemeSel.addEventListener('change', () => { state.scheme = schemeSel.value; rebuild(); });

  function rebuild() {
    if (!state.base) return;
    state.palette = E.buildPalette(PAINTS[state.base.b], state.base, state.scheme);
    renderSwatches(); draw();
  }

  const swatchList = document.getElementById('swatches');
  function renderSwatches() {
    const b = state.base;
    // The chosen colour comes first, so you can browse colours similar to it
    const baseRow = `<li class="swatch-row"><div class="swatch-main"><span class="dot" style="background:${b.h}"></span>` +
      `<div class="swatch-info"><div class="role">Your colour</div><div class="nm">${esc(b.n)}</div><div class="cd">${esc(b.c)} · LRV ${b._lrv}</div></div>` +
      `<button class="btn-ghost" type="button" data-swap="base" aria-expanded="false">Swap</button></div><div class="alts" id="altsbase"></div></li>`;
    swatchList.innerHTML = baseRow + state.palette.map((x, i) => {
      const p = x.paint;
      return `<li class="swatch-row"><div class="swatch-main"><span class="dot" style="background:${p.h}"></span>` +
        `<div class="swatch-info"><div class="role">${esc(x.slot.label)}</div><div class="nm">${esc(p.n)}</div><div class="cd">${esc(p.c)} · LRV ${p._lrv}</div></div>` +
        `<button class="btn-ghost" type="button" data-swap="${i}" aria-expanded="false">Swap</button></div><div class="alts" id="alts${i}"></div></li>`;
    }).join('');
  }
  // The closest-looking colours from the same brand
  function similarTo(base, n) {
    const d = (p) => Math.hypot(p._lab[0] - base._lab[0], p._lab[1] - base._lab[1], p._lab[2] - base._lab[2]);
    return PAINTS[base.b].filter((p) => p !== base && p.h !== base.h).map((p) => [d(p), p]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
  }
  swatchList.addEventListener('click', (e) => {
    const swap = e.target.closest('[data-swap]');
    if (swap) {
      const i = swap.dataset.swap, box = document.getElementById('alts' + i);
      const open = swap.getAttribute('aria-expanded') === 'true';
      swatchList.querySelectorAll('[data-swap]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
      swatchList.querySelectorAll('.alts').forEach((a) => a.classList.remove('open'));
      if (!open) {
        const alts = i === 'base' ? similarTo(state.base, 8) : E.alternatives(PAINTS[state.base.b], state.base, state.palette, +i, 8);
        box.innerHTML = alts.map((p) => `<button class="alt" type="button" data-pick="${i}" data-code="${esc(p.c)}"><span class="dot" style="background:${p.h}"></span><span class="txt"><span class="nm">${esc(p.n)}</span><span class="cd">${esc(p.c)}</span></span></button>`).join('');
        box.classList.add('open'); swap.setAttribute('aria-expanded', 'true');
      }
      return;
    }
    const pick = e.target.closest('[data-pick]');
    if (pick && pick.dataset.pick === 'base') {
      // Swap only the main colour; the six colours already in the palette stay as they are
      state.base = PAINTS[state.base.b].find((p) => p.c === pick.dataset.code);
      showChosen(state.base);
      renderSwatches(); draw();
      return;
    }
    if (pick) {
      const i = +pick.dataset.pick;
      state.palette[i].paint = PAINTS[state.base.b].find((p) => p.c === pick.dataset.code);
      renderSwatches(); draw();
    }
  });

  // ---------- template drawing (1080 x 1920 JPEG) ----------
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  function draw() {
    const ph = document.getElementById('ph');
    const dl = document.getElementById('dl');
    if (!state.base || !state.palette.length) { ph.style.display = 'flex'; dl.disabled = true; return; }
    ready.then(() => {
      ph.style.display = 'none'; dl.disabled = false;
      window.VillaTemplates.gallery(ctx, {
        base: state.base,
        palette: state.palette,
        logo: logoImg,
        title: state.base.n,
        scheme: E.SCHEMES[state.scheme],
        brand: BRANDS[state.base.b],
      });
      prepareFile();
    });
  }

  // ---------- download / save ----------
  // The JPEG is made as soon as the preview is drawn, so saving on a phone happens straight from the tap
  // (iPhones only open the share sheet if it follows the tap immediately).
  let file = null, fileToken = 0;
  function fileName() {
    const title = state.base.n.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim() || 'Palette';
    return `Villa Paint - ${title} - ${E.SCHEMES[state.scheme]}.jpg`;
  }
  function prepareFile() {
    const token = ++fileToken; file = null;
    saveBox.hidden = true;
    cv.toBlob((blob) => { if (token === fileToken && blob) file = new File([blob], fileName(), { type: 'image/jpeg' }); }, 'image/jpeg', 0.92);
  }
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const saveBox = document.getElementById('savebox');

  function downloadFile(f) {
    const url = URL.createObjectURL(f);
    const a = document.createElement('a');
    a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  function showPressAndHold(f) {
    // Fallback for phones that can't share or download from inside a website: show the image to press and hold
    const url = URL.createObjectURL(f);
    saveBox.innerHTML = `<p>Press and hold the image, then choose <strong>Save to Photos</strong>.</p><img alt="Your palette" src="${url}">`;
    saveBox.hidden = false;
    saveBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  document.getElementById('dl').addEventListener('click', () => {
    if (!state.base) return;
    if (!file) { setTimeout(() => document.getElementById('dl').click(), 150); return; } // still being made
    const f = file;
    if (isIOS) {
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        navigator.share({ files: [f], title: f.name.replace(/\.jpg$/, '') }).catch((err) => {
          if (err && err.name === 'AbortError') return; // the person closed the share sheet
          showPressAndHold(f);
        });
      } else showPressAndHold(f);
      return;
    }
    downloadFile(f);
  });

  // ---------- start ----------
  const ph = document.getElementById('ph');
  ph.textContent = 'Loading colours…';
  // Recommended whites for each colour (from the 3palette tool's pairings). Optional: if the file
  // is missing, the off-white falls back to the warm-white rule.
  function loadRecommended(file, prop) {
    return fetch(file, { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : '')).then((text) => {
      if (!text) return;
      const rows = parseCSV(text); rows.shift();
      const brandKey = { 'benjamin moore': 'bm', 'sherwin-williams': 'sw' };
      const index = { bm: {}, sw: {} };
      for (const b of ['bm', 'sw']) for (const p of PAINTS[b]) index[b][p.c] = p;
      for (const r of rows) {
        const b = brandKey[(r[0] || '').trim().toLowerCase()];
        const p = b && index[b][(r[1] || '').trim()];
        if (p) p[prop] = (r[3] || '').split('|').map((x) => x.trim()).filter(Boolean);
      }
    }).catch(() => {});
  }
  const loadRecommendedPairings = () => Promise.all([
    loadRecommended('data/recommended-whites.csv', '_recWhites'),
    loadRecommended('data/recommended-darks.csv', '_recDarks'),
  ]);

  Promise.all([loadBrand('bm'), loadBrand('sw')]).then(loadRecommendedPairings).then(() => {
    ph.textContent = 'Your palette will appear here.';
    // Start with an example so the page never looks empty
    const start = PAINTS.bm.find((p) => p.c === 'HC-114') || PAINTS.bm[0]; // Saybrook Sage
    if (start) choose(start);
  }).catch((err) => {
    ph.textContent = 'The colour lists could not be loaded. Please refresh the page.';
    console.error('Could not load colour list:', err);
  });
})();

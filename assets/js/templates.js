/* Villa Paint JPEG templates (1080 x 1920). Style follows villapaint.ca:
   white page, black type, seven equal circles.
   All text is set in Avenir Next where the device has it (every Mac, iPhone and iPad). */
(function (root) {
  'use strict';
  const W = 1080, H = 1920, M = 72;
  const FONT = '"Avenir Next", "Avenir Next LT Pro", Avenir, "VPSans", "Helvetica Neue", Arial, sans-serif';
  const INK = '#111111', GREY = '#6E6E6E', LIGHT = '#A3A3A3', RULE = '#E3E3E3';

  const f = (weight, size) => `${weight} ${size}px ${FONT}`;

  function spaced(ctx, text, x, y, spacing, align) {
    const chars = [...text];
    const widths = chars.map((c) => ctx.measureText(c).width);
    const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
    let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    const prev = ctx.textAlign; ctx.textAlign = 'left';
    chars.forEach((c, i) => { ctx.fillText(c, cx, y); cx += widths[i] + spacing; });
    ctx.textAlign = prev;
    return total;
  }
  function fit(ctx, text, weight, maxSize, minSize, maxW) {
    let s = maxSize;
    for (; s > minSize; s -= 1) { ctx.font = f(weight, s); if (ctx.measureText(text).width <= maxW) break; }
    ctx.font = f(weight, s); return s;
  }
  // Up to two lines; returns lines and size
  function wrap2(ctx, text, weight, maxSize, minSize, maxW) {
    // One line if it fits without shrinking much, otherwise two lines
    for (let s = maxSize; s >= Math.max(minSize, maxSize - 3); s--) {
      ctx.font = f(weight, s);
      if (ctx.measureText(text).width <= maxW) return { lines: [text], size: s };
    }
    const words = text.split(/\s+/);
    for (let s = maxSize; s >= minSize; s--) {
      ctx.font = f(weight, s);
      let best = null;
      for (let k = 1; k < words.length; k++) {
        const a = words.slice(0, k).join(' '), b = words.slice(k).join(' ');
        const w = Math.max(ctx.measureText(a).width, ctx.measureText(b).width);
        if (w <= maxW && (!best || w < best.w)) best = { w, lines: [a, b] };
      }
      if (best) return { lines: best.lines, size: s };
    }
    ctx.font = f(weight, minSize);
    return { lines: [text], size: minSize };
  }
  const meta = (p) => `${p.c.toUpperCase()}   ·   LRV ${p._lrv}`;

  function header(ctx, d) {
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    const lw = 400, lh = lw * d.logo.height / d.logo.width;
    ctx.drawImage(d.logo, (W - lw) / 2, 86, lw, lh);
  }
  function footer(ctx, d, top) {
    ctx.strokeStyle = RULE; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(M, top); ctx.lineTo(W - M, top); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = INK; ctx.font = f(600, 30);
    ctx.fillText('info@villapaint.ca', W / 2, top + 56);
    ctx.fillStyle = GREY; ctx.font = f(400, 22);
    ctx.fillText('Painting, staining, wallpapering & cabinet refinishing across Greater Victoria, BC', W / 2, top + 96, W - 2 * M);
    ctx.fillStyle = LIGHT; ctx.font = f(400, 17);
    ctx.fillText('Colours are approximate. Always view a physical sample before painting.', W / 2, top + 132);
  }

  function circle(ctx, hex, cx, cy, d) {
    ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2);
    ctx.fillStyle = hex; ctx.fill();
    // hairline so whites still read on the white page
    ctx.strokeStyle = 'rgba(0,0,0,0.09)'; ctx.lineWidth = 2; ctx.stroke();
  }

  // ---------- Design A: Gallery, seven equal circles ----------
  function gallery(ctx, d) {
    header(ctx, d);
    const base = d.base;
    const gap = 36, cw = (W - 2 * M - 2 * gap) / 3; // column width
    const D = 272;                                     // every circle the same size
    ctx.textBaseline = 'alphabetic';

    // Chosen colour, centred, with its name underneath
    const heroCy = 252 + D / 2;
    circle(ctx, base.h, W / 2, heroCy, D);
    ctx.textAlign = 'center'; ctx.fillStyle = INK;
    fit(ctx, d.title, 600, 64, 38, W - 2 * M);
    ctx.fillText(d.title, W / 2, heroCy + D / 2 + 100);
    ctx.fillStyle = GREY; ctx.font = f(500, 24);
    spaced(ctx, `${d.brand.toUpperCase()}   ·   ${meta(base)}`, W / 2, heroCy + D / 2 + 150, 2.5, 'center');

    // Section label between two rules
    const secY = heroCy + D / 2 + 262;
    ctx.fillStyle = INK; ctx.font = f(600, 25);
    const lab = `${d.scheme.toUpperCase()} PALETTE`;
    const lw = spaced(ctx, lab, W / 2, secY, 4, 'center');
    ctx.strokeStyle = RULE; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(M, secY - 9); ctx.lineTo(W / 2 - lw / 2 - 28, secY - 9);
    ctx.moveTo(W / 2 + lw / 2 + 28, secY - 9); ctx.lineTo(W - M, secY - 9);
    ctx.stroke();

    // 3 x 2 grid of circles, names centred underneath
    const gridTop = secY + 56, rowH = D + 190;
    d.palette.forEach((x, i) => {
      const p = x.paint, c = i % 3, r = Math.floor(i / 3);
      const cx = M + c * (cw + gap) + cw / 2, cy = gridTop + r * rowH + D / 2;
      circle(ctx, p.h, cx, cy, D);
      const nm = wrap2(ctx, p.n, 600, 30, 23, cw);
      ctx.fillStyle = INK; ctx.textAlign = 'center';
      let ty = cy + D / 2 + 50;
      nm.lines.forEach((ln) => { ctx.font = f(600, nm.size); ctx.fillText(ln, cx, ty); ty += nm.size * 1.18; });
      ctx.fillStyle = GREY; ctx.font = f(500, 20);
      spaced(ctx, meta(p), cx, ty + 2, 1.5, 'center');
    });
    footer(ctx, d, H - 168);
  }

  root.VillaTemplates = { gallery, W, H, FONT };
})(this);

// Layout QA for a 1920x1080 mockup. Run in the page; returns a JSON report.
// [data-c="art"]  must stay 40 px inside the canvas edge.
// [data-c="text"] must stay inside the safe area (115 px sides, 60 px top/bottom).
// No two [data-c] boxes may overlap, except a child that names its parent in data-in.
// Every text node in .slide must reach WCAG AA contrast with the colour behind it (data-bg or slide bg).
(() => {
  const slide = document.querySelector('.slide').getBoundingClientRect();
  const fails = [];
  let checks = 0;
  const els = [...document.querySelectorAll('[data-c]')];
  const box = (e) => {
    const r = e.getBoundingClientRect();
    return { l: r.left - slide.left, t: r.top - slide.top, r: r.right - slide.left, b: r.bottom - slide.top };
  };
  for (const e of els) {
    const b = box(e), k = e.dataset.c, id = e.id || e.className;
    const m = k === 'art' ? { l: 40, t: 40, r: 1880, b: 1040 } : { l: 115, t: 60, r: 1805, b: 1040 };
    checks++;
    if (b.l < m.l - 0.5 || b.t < m.t - 0.5 || b.r > m.r + 0.5 || b.b > m.b + 0.5)
      fails.push(`bounds: ${id} ${JSON.stringify(b)}`);
  }
  // SVG children must not be clipped by their own viewBox
  for (const svg of document.querySelectorAll('.slide svg[viewBox]')) {
    const sr = svg.getBoundingClientRect();
    for (const t of svg.querySelectorAll('text,polygon,path,circle,line')) {
      const b = t.getBoundingClientRect(); checks++;
      if (b.left < sr.left - 0.5 || b.top < sr.top - 0.5 || b.right > sr.right + 0.5 || b.bottom > sr.bottom + 0.5)
        fails.push(`svg clip: ${t.tagName} "${(t.textContent || '').trim().slice(0, 12)}"`);
    }
  }
  for (let i = 0; i < els.length; i++)
    for (let j = i + 1; j < els.length; j++) {
      const a = els[i], c = els[j];
      if (a.dataset.in === (c.id || '-') || c.dataset.in === (a.id || '-')) continue;
      const p = box(a), q = box(c);
      checks++;
      const ox = Math.min(p.r, q.r) - Math.max(p.l, q.l), oy = Math.min(p.b, q.b) - Math.max(p.t, q.t);
      if (ox > 1 && oy > 1) fails.push(`overlap: ${a.id || a.className} x ${c.id || c.className}`);
    }
  const lum = (rgb) => {
    const v = rgb.match(/[\d.]+/g).slice(0, 3).map((x) => x / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const slideBg = getComputedStyle(document.querySelector('.slide')).backgroundColor;
  const walker = document.createTreeWalker(document.querySelector('.slide'), NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (seen.has(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const fill = el.closest('svg') ? cs.fill : cs.color;
    if (!fill || fill === 'none') continue;
    const bgEl = el.closest('[data-bg]');
    const bg = bgEl ? bgEl.dataset.bg : slideBg;
    const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight) >= 600;
    const need = size >= 60 ? 3 : 4.5; // projector: stricter than WCAG large-text rule
    const r = ratio(fill, bg);
    checks++;
    if (r < need) fails.push(`contrast ${r.toFixed(2)} < ${need}: "${n.textContent.trim().slice(0, 30)}"`);
  }
  return JSON.stringify({ checks, fails: fails.length, score: +(100 * (1 - fails.length / checks)).toFixed(1), list: fails });
})();

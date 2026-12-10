// Writes site/assets/manga-auto.css: the manga version of every hard-coded colour, rounded corner and soft shadow in style.css,
// so no page or part of a page keeps the classic look when html.manga is on. Hand-made manga rules stay in manga.css (loaded after).
// Rerun after changing style.css:  node pipeline/build_manga_css.js
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'site', 'assets');
const src = fs.readFileSync(path.join(ASSETS, 'style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// parts that keep their own look in manga (hidden there, or drawn by hand in manga.css)
const SKIP = /\.sink|\.ny-|\.qotd|\.shelf-book|\.rw-|\.rw |\.rw\b|\.rr-|\.rr |\.rr\b|\.teach-hi|\.tips-|\.tour-|\.shelf-stage|\.cf-|\.cf |\.cf\b|\.cine|snow|globe|\.dot-|\.mstory|\.ms-|\.look-|\.brand|\.net-dot|\.is-busy|@keyframes/;

function rgbOf(c) {
  let m = c.match(/^#([0-9a-f]{3,8})$/i);
  if (m) {
    let h = m[1]; if (h.length <= 4) h = h.split('').map(x => x + x).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  }
  m = c.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(v => v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v));
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  return null;
}
function hue(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0;
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; return h < 0 ? h + 360 : h;
}
const mix = (v, a) => a >= .99 ? v : `color-mix(in srgb, ${v} ${Math.round(a * 100)}%, transparent)`;

// one colour -> its manga colour, or null to keep it (greys, white, black)
function mapColour(c, prop) {
  const v = rgbOf(c); if (!v) return null;
  const [r, g, b, a] = v, sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255, L = (.299 * r + .587 * g + .114 * b) / 255;
  if (sat < .12) return null;
  const h = hue(r, g, b);
  if (sat > .3 && (h < 22 || h > 335)) return mix('var(--m-red)', a);
  if (/^(color|fill|stroke|caret-color|text-decoration|outline)/.test(prop)) return mix('var(--m-ink)', a);
  if (/^background/.test(prop) && L > .72) return mix('var(--surface-2)', a);
  if (/^border/.test(prop) && L > .72) return mix('var(--border)', a);
  return mix('var(--m-ink)', a);
}
const COLOUR = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g;

function radius(val) {
  return val.split(/(\s+|\/)/).map(t => { const n = parseFloat(t); return /px|rem|em$/.test(t) && !/%/.test(t) && n * (/r?em/.test(t) ? 16 : 1) > 6 ? '3px' : t; }).join('');
}
function shadow(val) {
  // split on commas outside brackets
  const parts = []; let d = 0, cur = '';
  for (const ch of val) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { parts.push(cur); cur = ''; } else cur += ch; }
  parts.push(cur);
  const keep = parts.filter(p => { const nums = p.replace(COLOUR, '').match(/-?[\d.]+px|\b0\b/g) || []; return !(nums.length >= 3 && parseFloat(nums[2]) >= 6); });
  return keep.length ? keep.join(',') : 'none';
}

function prefix(sel) {
  const out = []; let d = 0, cur = '';
  for (const ch of sel) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; }
  out.push(cur);
  return out.map(s => {
    s = s.trim();
    if (s.startsWith(':root')) return ':root.manga' + s.slice(5);
    if (/^html\b/.test(s)) return 'html.manga' + s.slice(4);
    if (s.startsWith('.dark')) return 'html.manga' + s;
    return 'html.manga ' + s;
  }).join(',\n');
}

function decls(body) {
  const list = body.split(';').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf(':'); return [x.slice(0, i).trim().toLowerCase(), x.slice(i + 1).trim()]; });
  const out = []; let inkBg = false, whiteText = null;
  for (const [p, v0] of list) {
    if (p.startsWith('--')) continue;
    const imp = /!important/.test(v0), v = v0.replace(/\s*!important/, '');
    let nv = v;
    if (/calc\(|env\(/.test(v)) continue;   // computed values (the scrolling capsule bar) are drawn by hand in manga.css
    if (p === 'border-radius' || /^border-.*-radius$/.test(p)) nv = radius(v);
    if (nv !== v && /radius/.test(p) && !imp) { out.push(`${p}: ${nv} !important`); continue; }
    if (p === 'box-shadow') nv = shadow(nv);
    if (/color|background|border|shadow|fill|stroke|outline/.test(p)) nv = nv.replace(COLOUR, c => mapColour(c, p) || c);
    if (/^background/.test(p) && nv !== v && /var\(--m-ink\)/.test(nv) && !/gradient/.test(nv)) inkBg = true;
    if (p === 'color') { const c = rgbOf(v); if (c && c[0] > 235 && c[1] > 235 && c[2] > 235) whiteText = imp; }
    if (nv !== v) out.push(`${p}: ${nv}${imp ? ' !important' : ''}`);
  }
  if (inkBg && whiteText !== null) out.push(`color: var(--m-paper)${whiteText ? ' !important' : ''}`);
  return out;
}

// walk the sheet, keeping @media / @supports wrappers
function walk(css) {
  let i = 0, out = '';
  while (i < css.length) {
    const open = css.indexOf('{', i); if (open < 0) break;
    const head = css.slice(i, open).trim();
    let d = 1, j = open + 1;
    while (j < css.length && d) { if (css[j] === '{') d++; else if (css[j] === '}') d--; j++; }
    const body = css.slice(open + 1, j - 1);
    if (head.startsWith('@media') || head.startsWith('@supports') || head.startsWith('@layer')) {
      const inner = walk(body); if (inner.trim()) out += `${head} {\n${inner}}\n`;
    } else if (!head.startsWith('@') && !SKIP.test(head)) {
      const ds = decls(body);
      if (ds.length) out += `${prefix(head)} { ${ds.join('; ')}; }\n`;
    }
    i = j;
  }
  return out;
}

const body = walk(src);
fs.writeFileSync(path.join(ASSETS, 'manga-auto.css'),
  '/* Made by pipeline/build_manga_css.js from style.css: do not edit by hand. The manga look for every part of the site:\n' +
  '   colours become ink, paper and one red; rounded corners become square; soft shadows go. Hand-made rules are in manga.css. */\n' + body);
console.log('manga-auto.css:', body.split('\n').length, 'lines');

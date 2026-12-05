// Make the copy of a site that is deployed (and that students' devices download): every script, style and page minified,
// names shortened, comments and formatting removed. The readable source stays in site/ on this computer only.
// node tools/minify.js <site folder> <dist folder>
const fs = require('fs'), path = require('path');
const { minify: minJs } = require('terser');
const CleanCSS = require('clean-css');
const { minify: minHtml } = require('html-minifier-terser');
const [src, dst] = process.argv.slice(2).map(p => path.resolve(p));
if (!src || !dst || src === dst) { console.error('usage: node minify.js <site> <dist>'); process.exit(1); }
const css = new CleanCSS({ level: 2 });
const stats = { js: 0, css: 0, html: 0, copied: 0, before: 0, after: 0 };

function walk(d, out = []) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p, out) : out.push(p); } return out; }

(async () => {
  fs.rmSync(dst, { recursive: true, force: true });
  for (const f of walk(src)) {
    const rel = path.relative(src, f), out = path.join(dst, rel), ext = path.extname(f).toLowerCase();
    fs.mkdirSync(path.dirname(out), { recursive: true });
    if (ext === '.js' && !f.endsWith('.min.js')) {
      const code = fs.readFileSync(f, 'utf8');
      const r = await minJs(code, { compress: { passes: 2 }, mangle: true, format: { comments: false } });
      fs.writeFileSync(out, r.code); stats.js++; stats.before += code.length; stats.after += r.code.length;
    } else if (ext === '.css') {
      const code = fs.readFileSync(f, 'utf8'), r = css.minify(code);
      if (r.errors.length) throw new Error(rel + ': ' + r.errors.join('; '));
      fs.writeFileSync(out, r.styles); stats.css++; stats.before += code.length; stats.after += r.styles.length;
    } else if (ext === '.html') {
      const code = fs.readFileSync(f, 'utf8');
      const r = await minHtml(code, { collapseWhitespace: true, conservativeCollapse: true, removeComments: true, minifyCSS: true, minifyJS: { format: { comments: false } }, keepClosingSlash: true });
      fs.writeFileSync(out, r); stats.html++; stats.before += code.length; stats.after += r.length;
    } else { fs.copyFileSync(f, out); stats.copied++; }
  }
  console.log(`minified ${stats.js} scripts, ${stats.css} styles, ${stats.html} pages (${Math.round(stats.before / 1024)} KB -> ${Math.round(stats.after / 1024)} KB); copied ${stats.copied} other files into ${dst}`);
})().catch(e => { console.error('MINIFY FAILED', e.message); process.exit(1); });

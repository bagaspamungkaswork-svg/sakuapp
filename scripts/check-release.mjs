/* Memeriksa semua penanda versi sinkron sebelum rilis. Pakai: node scripts/check-release.mjs [folder-web] [package.json]
   Gagal (kode 1) bila ada yang tidak sama. Dipanggil oleh tes dan oleh workflow build mobile. */
import fs from 'node:fs';
import path from 'node:path';
const web = path.resolve(process.argv[2] || 'public'), pkgFile = process.argv[3] ? path.resolve(process.argv[3]) : autoPkg(path.resolve(web, '..', 'package.json'));
function autoPkg(f) { try { return /"name"\s*:\s*"saku-(domainesia|mobile)/.test(fs.readFileSync(f, 'utf8')) || fs.statSync(f).size === 0 ? f : null; } catch (e) { return null; } }
const app = fs.readFileSync(path.join(web, 'app.js'), 'utf8');
const m = /const APP_VERSION = '(\d+\.\d+\.\d+)', APP_BUILD = (\d+);/.exec(app);
const errs = [];
if (!m) errs.push('APP_VERSION/APP_BUILD tidak terbaca di app.js');
else {
  const [, ver, build] = m, vj = JSON.parse(fs.readFileSync(path.join(web, 'version.json'), 'utf8'));
  if (vj.version !== ver) errs.push(`version.json (${vj.version}) tidak sama dengan APP_VERSION (${ver})`);
  if (Number(vj.build) !== Number(build)) errs.push(`version.json build (${vj.build}) tidak sama dengan APP_BUILD (${build})`);
  if (pkgFile && JSON.parse(fs.readFileSync(pkgFile, 'utf8')).version !== ver) errs.push(`package.json tidak sama dengan APP_VERSION (${ver})`);
  const sw = path.join(web, 'sw.js');
  if (fs.existsSync(sw)) {   // edisi web (ada service worker): alamat app.js harus memuat nomor build agar tidak tertahan cache server/CDN
    const ih = fs.readFileSync(path.join(web, 'index.html'), 'utf8'), t = /<script src="\/app\.js(\?v=(\d+))?" defer>/.exec(ih);
    if (!t || t[2] !== build) errs.push(`index.html harus memuat <script src="/app.js?v=${build}"> (sekarang: ${t ? t[0] : 'tidak ada'})`);
    if (!fs.readFileSync(sw, 'utf8').includes(`/app.js?v=${build}`)) errs.push(`sw.js harus menyimpan /app.js?v=${build}`);
  }
  if (fs.existsSync(sw)) { const s = /const V = '([^']+)'/.exec(fs.readFileSync(sw, 'utf8')); if (!s || s[1] !== 'saku-b' + build) errs.push(`sw.js cache (${s && s[1]}) harus 'saku-b${build}'`); }
  const cl = [...app.matchAll(/^  \{ v: '(\d+)\.(\d+)\.(\d+)', d: '(\d{4}-\d{2}-\d{2})'/gm)].map(x => ({ v: x.slice(1, 4).map(Number), s: x.slice(1, 4).join('.'), d: x[4] }));
  if (!cl.length) errs.push('CHANGELOG kosong');
  else {
    if (cl[0].s !== ver) errs.push(`entri CHANGELOG teratas (${cl[0].s}) harus sama dengan APP_VERSION (${ver})`);
    for (let i = 1; i < cl.length; i++) { const a = cl[i - 1].v, b = cl[i].v; if (!(a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) || (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) < 0) errs.push(`urutan CHANGELOG salah: ${cl[i - 1].s} lalu ${cl[i].s} (harus menurun, tanpa duplikat)`); }
    if (cl[0].d !== vj.date) errs.push(`tanggal CHANGELOG teratas (${cl[0].d}) tidak sama dengan version.json (${vj.date})`);
  }
  if (!errs.length) console.log(`Versi sinkron: v${ver} build ${build}, ${cl.length} entri changelog`);
}
if (errs.length) { console.error('SINKRON GAGAL:\n- ' + errs.join('\n- ')); process.exit(1); }

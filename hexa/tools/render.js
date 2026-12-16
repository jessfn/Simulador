// Uso: node tools/render.js ep01 out.mp4 [escala]   |   node tools/render.js ep01 --still 12.5,30 [dir]
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const root = path.resolve(__dirname, '..'); const [ep, a, b, c] = process.argv.slice(2);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
  const br = await chromium.launch({ args: ['--no-sandbox'] }); const pg = await br.newPage({ viewport: { width: 720, height: 1280 } });
  pg.on('pageerror', e => console.log('PAGEERR', e.message)); pg.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text()));
  await pg.goto(`http://localhost:${port}/engine/index.html?ep=${ep}&cs=${process.env.CS||'A'}`); await pg.waitForFunction('window.READY === true', null, { timeout: 60000 });
  const fps = await pg.evaluate('FPS'), dur = await pg.evaluate('TL.duration');
  if (a === '--still') { const dir = c || '/tmp/claude-0/s/819017497194/scratchpad/stills'; fs.mkdirSync(dir, { recursive: true });
    for (const t of b.split(',')) { const d = await pg.evaluate(f => { renderFrame(f); return document.getElementById('c').toDataURL('image/png'); }, Math.round(parseFloat(t) * fps)); fs.writeFileSync(`${dir}/t${t}.png`, Buffer.from(d.split(',')[1], 'base64')); console.log('still', t); } }
  else {
    const scale = parseFloat(c || '1.5'); const out = a; const n = Math.round(dur * fps);
    const ff = cp.spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-', '-vf', `scale=iw*${scale}:ih*${scale}:flags=lanczos`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let f = 0; f < n; f++) { const d = await pg.evaluate(f => { renderFrame(f); return document.getElementById('c').toDataURL('image/jpeg', .94); }, f);
      if (!ff.stdin.write(Buffer.from(d.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); if (f % 120 === 0) console.log('frame', f, '/', n); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }
  await br.close(); srv.close();
})();

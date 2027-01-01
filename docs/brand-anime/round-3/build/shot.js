// node shot.js page.html out.png width height [scale] [query]: headless Chrome screenshot, own profile, 45s cap.
const { execFileSync } = require('child_process'), p = require('path'), fs = require('fs'), os = require('os');
const [, , page, out, w, h, s = '1', q = ''] = process.argv;
const dir = fs.mkdtempSync(p.join(os.tmpdir(), 'shot-'));
try {
  execFileSync(process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', `--user-data-dir=${dir}`, `--force-device-scale-factor=${s}`, '--virtual-time-budget=9000', `--window-size=${w},${h}`, `--screenshot=${p.resolve(out)}`, 'file:///' + p.resolve(page).replace(/\\/g, '/') + (q ? '?' + q : '')], { timeout: 45000, stdio: 'ignore' });
} finally { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }
console.log(out, fs.existsSync(out));

// Lai Chrome headless qua DevTools Protocol. Khong can Playwright/Puppeteer: Node >= 22 co san WebSocket.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export function findBrowser() {
  const c = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean).find((p) => existsSync(p));
  if (!c) throw new Error('Khong tim thay Chrome/Edge. Dat bien moi truong CHROME=<duong dan>.'); return c;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ width = 1280, height = 720 } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'game-check-'));
  const p = spawn(findBrowser(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, `--window-size=${width},${height}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), 'about:blank'], { stdio: 'ignore' });
  const f = join(dir, 'DevToolsActivePort'); let port, path; for (let i = 0; i < 100 && !port; i++) { await wait(100); if (existsSync(f)) [port, path] = readFileSync(f, 'utf8').trim().split('\n'); }
  if (!port) { p.kill(); throw new Error('Chrome khong mo duoc cong DevTools'); }
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('khong noi duoc DevTools')); });
  let id = 0; const P = new Map(), H = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const q = P.get(m.id); P.delete(m.id); m.error ? q.j(new Error(m.error.message)) : q.r(m.result); } else H.get(m.sessionId)?.(m.method, m.params); };
  const send = (method, params = {}, sessionId) => new Promise((r, j) => { const i = ++id; P.set(i, { r, j }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  return {
    async page(url, { w = width, h = height, dpr = 1, mobile = false } = {}) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }), S = (m, a) => send(m, a, sessionId), errors = [];
      H.set(sessionId, (m, a) => { if (m === 'Runtime.exceptionThrown') errors.push('EXCEPTION ' + (a.exceptionDetails.exception?.description || a.exceptionDetails.text)); if (m === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(a.type)) errors.push(a.type.toUpperCase() + ' ' + a.args.map((x) => x.value ?? x.description ?? '').join(' ').slice(0, 1600)); if (m === 'Log.entryAdded' && a.entry.level === 'error') errors.push('LOG ' + a.entry.text + ' ' + (a.entry.url || '')); });
      await S('Runtime.enable'); await S('Log.enable'); await S('Page.enable');
      await S('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile }); if (mobile) await S('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await S('Page.navigate', { url });
      const evaluate = async (x, timeout = 240000) => { const r = await S('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, timeout }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
      return { errors, evaluate, send: S,
        async until(x, ms = 60000) { const t = Date.now(); while (Date.now() - t < ms) { try { if (await evaluate(x)) return true; } catch { /* trang chua san sang */ } if (errors.some((e) => e.startsWith('EXCEPTION'))) return false; await wait(120); } return false; },
        async shot(type = 'jpeg', quality = 90) { const r = await S('Page.captureScreenshot', { format: type, ...(type === 'jpeg' ? { quality } : {}) }); return Buffer.from(r.data, 'base64'); },
        close: () => send('Target.closeTarget', { targetId }).catch(() => {}) };
    },
    async close() { await send('Browser.close').catch(() => {}); ws.close(); await wait(400); p.kill(); try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Windows con giu file tam: bo qua */ } },
  };
}

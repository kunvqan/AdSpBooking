import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { config } from 'dotenv';
import { hash } from 'bcryptjs';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../AdSp_Backend/dist/generated/prisma/client.js';

config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
if (process.env.NODE_ENV === 'production' || !['127.0.0.1', 'localhost'].includes(process.env.MYSQL_HOST)) {
  throw new Error('Chỉ thử giao diện với MySQL cục bộ.');
}
const db = new PrismaClient({ adapter: new PrismaMariaDb({
  host: process.env.MYSQL_HOST, port: Number(process.env.MYSQL_PORT),
  user: process.env.MYSQL_USER, password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
}) });
const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const suffix = randomBytes(8).toString('hex');
const password = `UiTest!${suffix}`;
let accountId;
let browser;
let socket;
let profileDir;

async function browserPort(dir) {
  for (let attempt = 0; attempt < 80; attempt++) {
    try { return Number((await readFile(join(dir, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); }
    catch { await delay(200); }
  }
  throw new Error('Chrome headless không khởi động được DevTools');
}

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((done, reject) => { ws.addEventListener('open', done, { once: true }); ws.addEventListener('error', reject, { once: true }); });
  let nextId = 0;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    const task = pending.get(message.id);
    if (!task) return;
    pending.delete(message.id);
    if (message.error) task.reject(new Error(message.error.message)); else task.resolve(message.result);
  });
  return { ws, send(method, params = {}) {
    const id = ++nextId;
    return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
  } };
}

try {
  let phone;
  do { phone = `09${Math.floor(10000000 + Math.random() * 90000000)}`; } while (await db.taiKhoan.findUnique({ where: { soDienThoai: phone } }));
  const account = await db.taiKhoan.create({ data: {
    hoTen: 'Khách Thử Giao Diện', soDienThoai: phone, email: `ui-smoke-${suffix}@example.test`,
    emailXacMinhLuc: new Date(), matKhauHash: await hash(password, 12), vaiTro: 'CUSTOMER',
    ngaySinh: new Date('2000-02-29'), maTinh: '01', tenTinh: 'Hà Nội', maXa: '00004', tenXa: 'Ba Đình', diaChiChiTiet: '12 Nguyễn Huệ',
  } });
  accountId = account.maTaiKhoan;
  profileDir = await mkdtemp(join(tmpdir(), 'adsp-ui-'));
  browser = spawn(chrome, ['--headless=new', '--no-first-run', '--disable-gpu', '--remote-debugging-port=0', `--user-data-dir=${profileDir}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  const port = await browserPort(profileDir);
  const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
  const page = pages.find((item) => item.type === 'page');
  if (!page) throw new Error('Chrome không có tab thử');
  const cdp = await connect(page.webSocketDebuggerUrl);
  socket = cdp.ws;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Page.navigate', { url: 'http://localhost:5173/dang-nhap' });
  await delay(1200);
  const login = await cdp.send('Runtime.evaluate', { expression: `fetch('http://localhost:3000/api/auth/login',{method:'POST',credentials:'include',headers:{'content-type':'application/json'},body:JSON.stringify({dinhDanh:${JSON.stringify(account.email)},matKhau:${JSON.stringify(password)}})}).then(r=>r.status)`, awaitPromise: true, returnByValue: true });
  if (login.result.value !== 201) throw new Error(`Không đăng nhập được trong Chrome: HTTP ${login.result.value}`);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: 'http://localhost:5173/ho-so' });
  await delay(1400);
  const inspect = () => cdp.send('Runtime.evaluate', { expression: `({heading:document.querySelector('main h1')?.textContent,account:!!document.querySelector('button.account-trigger[aria-label]'),name:document.querySelector('input[name="name"]')?.value,birth:document.querySelector('input[name="birth"]')?.value,province:document.querySelector('select[name="province"]')?.value,ward:document.querySelector('select[name="ward"]')?.value,street:document.querySelector('input[name="street-address"]')?.value,overflow:document.documentElement.scrollWidth-innerWidth})`, returnByValue: true });
  const desktop = (await inspect()).result.value;
  if (desktop.heading !== 'Hồ sơ của bạn' || !desktop.account || desktop.name !== account.hoTen || desktop.birth !== '2000-02-29' || desktop.province !== '01' || desktop.ward !== '00004' || desktop.street !== '12 Nguyễn Huệ' || desktop.overflow > 0) throw new Error(`Giao diện desktop sai: ${JSON.stringify(desktop)}`);
  const desktopPng = await cdp.send('Page.captureScreenshot', { format: 'png' });
  const desktopPath = join(tmpdir(), 'adsp-profile-desktop.png');
  await writeFile(desktopPath, Buffer.from(desktopPng.data, 'base64'));
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await delay(500);
  const mobile = (await inspect()).result.value;
  if (mobile.heading !== 'Hồ sơ của bạn' || !mobile.account || mobile.name !== account.hoTen || mobile.overflow > 0) throw new Error(`Giao diện điện thoại sai: ${JSON.stringify(mobile)}`);
  const mobilePng = await cdp.send('Page.captureScreenshot', { format: 'png' });
  const mobilePath = join(tmpdir(), 'adsp-profile-mobile.png');
  await writeFile(mobilePath, Buffer.from(mobilePng.data, 'base64'));
  await db.taiKhoan.update({ where: { maTaiKhoan: accountId }, data: { ngaySinh: null, maTinh: null, tenTinh: null, maXa: null, tenXa: null, diaChiChiTiet: null } });
  await cdp.send('Page.navigate', { url: 'http://localhost:5173/' });
  await delay(1400);
  const guard = (await cdp.send('Runtime.evaluate', { expression: `({path:location.pathname,heading:document.querySelector('main h1')?.textContent})`, returnByValue: true })).result.value;
  if (guard.path !== '/hoan-thien-ho-so' || guard.heading !== 'Hoàn thiện hồ sơ') throw new Error(`Chưa chặn hồ sơ thiếu trên giao diện: ${JSON.stringify(guard)}`);
  console.log(JSON.stringify({ result: 'PASS', desktop, mobile, guard, screenshots: [desktopPath, mobilePath] }));
  await cdp.send('Browser.close').catch(() => {});
} finally {
  socket?.close();
  browser?.kill();
  if (accountId) {
    await db.phienDangNhap.deleteMany({ where: { maTaiKhoan: accountId } });
    await db.taiKhoan.delete({ where: { maTaiKhoan: accountId } });
  }
  await db.$disconnect();
  if (profileDir && resolve(profileDir).startsWith(resolve(tmpdir(), 'adsp-ui-'))) {
    await rm(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

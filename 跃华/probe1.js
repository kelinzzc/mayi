const { chromium } = require('D:/蚂蚁/各种制度/MES跑数_宝润通/node_modules/playwright-core');
const fs = require('fs');
const BASE = 'http://mom.qzsmart.net';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function api(page, p, m = 'GET', b) {
  return page.evaluate(async ({ p, m, b }) => {
    const tok = localStorage.getItem('Admin-Token') || '';
    const fac = localStorage.getItem('currentFactoryCode') || '';
    const h = { accept: 'application/json, text/plain, */*', 'content-language': 'zh_CN', authorization: tok.startsWith('Bearer') ? tok : 'Bearer ' + tok, clientid: 'e5cd7e4891bf95d1d19206ce24a7b32e', 'factory-code': fac };
    if (m !== 'GET') h['content-type'] = 'application/json;charset=UTF-8';
    const r = await fetch('/prod-api' + p, { method: m, headers: h, body: b ? JSON.stringify(b) : undefined });
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
    return { status: r.status, text: t.slice(0, 600), json: j };
  }, { p, m, b: b || null });
}
const rowsOf = r => (r && r.json && r.json.rows) || [];

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: CHROME });
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('input', { timeout: 60000 });
    await sleep(1500);
    await page.evaluate(({ u, p }) => {
      const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set; d.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('blur', { bubbles: true })); };
      const i = document.querySelectorAll('input'); set(i[0], u); set(i[1], p);
    }, { u: 'yhrladmin', p: 'yhrl@1234' });
    await sleep(600);
    await page.evaluate(() => { for (const b of document.querySelectorAll('button')) if (b.textContent.replace(/\s/g, '').includes('登录')) { b.click(); return; } });
    await sleep(9000);
    console.log('URL', page.url());
    const info = await api(page, '/system/user/getInfo');
    const me = ((info.json || {}).data || {}).user || {};
    console.log('USER', me.userName, me.nickName, 'factory', await page.evaluate(() => localStorage.getItem('currentFactoryCode')));
    const out = { user: me, url: page.url(), factory: await page.evaluate(() => localStorage.getItem('currentFactoryCode')) };

    const mats = rowsOf(await api(page, '/material/material/list?pageNum=1&pageSize=9999'));
    out.materialCount = mats.length;
    out.materials = mats.map(m => ({ code: m.code, name: m.name, spec: m.specification, unit: m.unitName, cls: m.className, category: m.category }));
    const cls = {}; mats.forEach(m => cls[m.className || '未分类'] = (cls[m.className || '未分类'] || 0) + 1);
    out.classStat = cls;

    for (const [k, p] of [['customer', '/base/customer/list?pageNum=1&pageSize=9999'], ['supplier', '/base/supplier/list?pageNum=1&pageSize=9999'], ['bom', '/technology/bom/list?pageNum=1&pageSize=9999'], ['route', '/technology/route/list?pageNum=1&pageSize=200']]) {
      const r = await api(page, p);
      out[k] = { status: r.status, rows: rowsOf(r).length, sample: rowsOf(r).slice(0, 3), total: (r.json || {}).total };
    }
    fs.writeFileSync('D:/蚂蚁/跃华_probe.json', JSON.stringify(out, null, 2));
    console.log(JSON.stringify({ materialCount: out.materialCount, classStat: out.classStat, customer: out.customer.rows, supplier: out.supplier.rows, bom: out.bom.rows, route: out.route }, null, 2));
    console.log('SAMPLES', JSON.stringify({ customer: out.customer.sample, supplier: out.supplier.sample, bom: out.bom.sample, route: out.route.sample }, null, 2).slice(0, 3000));
  } finally { await browser.close(); }
})().catch(e => { console.error(e.stack || e.message); process.exit(1); });
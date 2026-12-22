const { chromium } = require('D:/蚂蚁/各种制度/MES跑数_宝润通/node_modules/playwright-core');
const fs = require('fs');
const BASE = 'http://mom.qzsmart.net';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(page, p) {
  return page.evaluate(async p => {
    const tok = localStorage.getItem('Admin-Token') || '';
    const fac = localStorage.getItem('currentFactoryCode') || '';
    const r = await fetch('/prod-api' + p, { headers: { accept: 'application/json', authorization: tok.startsWith('Bearer') ? tok : 'Bearer ' + tok, clientid: 'e5cd7e4891bf95d1d19206ce24a7b32e', 'factory-code': fac } });
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
    return { status: r.status, text: t.slice(0, 300), json: j };
  }, p);
}
const rowsOf = r => (r && r.json && r.json.rows) || [];
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: CHROME });
  const page = await browser.newPage();
  try {
    await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('input'); await sleep(1500);
    await page.evaluate(({ u, p }) => { const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set; d.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('blur', { bubbles: true })); }; const i = document.querySelectorAll('input'); set(i[0], u); set(i[1], p); }, { u: 'yhrladmin', p: 'yhrl@1234' });
    await sleep(600);
    await page.evaluate(() => { for (const b of document.querySelectorAll('button')) if (b.textContent.replace(/\s/g, '').includes('登录')) { b.click(); return; } });
    await sleep(9000);

    const proc = rowsOf(await api(page, '/production/process/list?pageNum=1&pageSize=100'));
    console.log('工序:');
    proc.forEach(p => console.log('  ', p.processCode, p.processName, '|', p.processType, '|', p.remark));

    const bom = rowsOf(await api(page, '/processmodel/bom/list?pageNum=1&pageSize=500'));
    const mats = JSON.parse(fs.readFileSync('D:/蚂蚁/跃华_probe.json', 'utf8')).materials;
    const matMap = Object.fromEntries(mats.map(m => [m.code, m]));
    console.log('BOM sample:', JSON.stringify(bom[0]));
    const d0 = rowsOf(await api(page, `/processmodel/bomDetail/list?pageNum=1&pageSize=50&bomId=${bom[0].id}`));
    console.log('BOM detail sample:', JSON.stringify(d0).slice(0, 800));

    // 统计成品BOM构成
    const comp = {}; let cnt = 0;
    for (const b of bom) {
      const ds = rowsOf(await api(page, `/processmodel/bomDetail/list?pageNum=1&pageSize=50&bomId=${b.id}`));
      if (ds.length) cnt++;
      ds.forEach(d => { const k = d.materialCode || d.childMaterialCode; comp[k] = (comp[k] || 0) + 1; });
    }
    console.log('BOM 有明细数', cnt, '子件构成', JSON.stringify(comp));

    // 工艺路线候选
    for (const p of ['/processmodel/route/list?pageNum=1&pageSize=50', '/production/route/list?pageNum=1&pageSize=50', '/production/workOrder/list?pageNum=1&pageSize=5', '/basedata/factory/list?pageNum=1&pageSize=10']) {
      const r = await api(page, p); console.log('TRY', p, r.status, rowsOf(r).length);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e.stack || e.message); process.exit(1); });
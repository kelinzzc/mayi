const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-23 09:34:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const wo = await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=30&salesOrderNo=XS260923001', 'GET', null, T);
    const rows = (((wo.json || {}).rows) || []);
    console.log('[WO] ' + JSON.stringify(rows.map(r => ({ id: r.id, no: r.orderNo, m: r.materialCode, q: r.planQuantity, st: r.status }))));
    const ids = rows.map(r => String(r.id));
    for (const ep of ['/prod/workOrder/release/preview']) {
      const pv = await L.api(page, ep, 'POST', ids, T);
      console.log('[PREVIEW] ' + ep + ' => ' + JSON.stringify(pv.json, null, 1).slice(0, 2500));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

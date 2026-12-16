const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-25 10:08:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'wangliming', '123456');
    await sleep(1500);
    for (const ep of ['/plan/purchaseOrder/list', '/plan/purchaseOrder/page', '/plan/purchaseRequest/list', '/plan/purchaseRequest/page']) {
      const r = await L.api(page, ep + '?pageNum=1&pageSize=10', 'GET', null, T);
      const rows = ((r.json || {}).rows) || ((r.json || {}).data) || [];
      console.log(ep + ' => ' + r.status + ' n=' + rows.length + ' ' + JSON.stringify(rows).slice(0, 300));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

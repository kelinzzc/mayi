const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-21 11:00:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'wangliming', '123456');
    await sleep(1500);
    const lst = await L.api(page, '/plan/purchaseOrder/list?pageNum=1&pageSize=5&purchaseOrderNo=CG2609210001', 'GET', null, T);
    const po = (((lst.json || {}).rows) || [])[0] || {};
    console.log('[PO] head full: ' + JSON.stringify(po, null, 1).slice(0, 1500));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

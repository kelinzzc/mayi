const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-25 10:05:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const j = (await L.api(page, '/plan/purchaseOrder/page?pageNum=1&pageSize=10', 'GET', null, T)).json || {};
    console.log('[PO] ' + JSON.stringify(((j.rows || []).map(r => ({ no: r.purchaseOrderNo, st: r.status, ap: r.approvalStatus, sup: r.supplierName, amt: r.purchaseAmount, qty: r.totalPurchaseQty })))));
    const pr = (await L.api(page, '/plan/purchaseRequest/page?pageNum=1&pageSize=10', 'GET', null, T)).json || {};
    console.log('[PR] ' + JSON.stringify(((pr.rows || []).map(r => ({ no: r.purchaseRequestNo, st: r.status, ap: r.approvalStatus })))));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

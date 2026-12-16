/**
 * wfrl_so_done.js —— 销售单收口：置完成并回查
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-25 09:40:00';
const SO = 'XS260923001';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'chaichenghai', '123456');
    await sleep(1500);
    const sol = await L.api(page, '/plan/salesOrder/list?pageNum=1&pageSize=5&salesOrderNo=' + SO, 'GET', null, T);
    const so = (((sol.json || {}).rows) || [])[0];
    console.log('[SO] 收口前: ' + JSON.stringify({ st: so.status, ship: so.shipmentStatus, shipQty: so.shippedQuantity, wait: so.waitShipQuantity }));
    const det = await L.api(page, '/plan/salesOrder/detail/list?pageNum=1&pageSize=20&salesOrderNo=' + SO, 'GET', null, T);
    console.log('[明细] ' + JSON.stringify((((det.json || {}).rows) || []).map(x => ({ m: x.materialCode, ord: x.salesQuantity, ship: x.shippedQty, wait: x.waitShipQty }))));
    const r = await L.api(page, '/plan/salesOrder/batchComplete', 'POST', [String(so.id)], T);
    console.log('[DONE] batchComplete => ' + r.status + ' ' + r.text.slice(0, 150));
    await sleep(1000);
    const s2 = await L.api(page, '/plan/salesOrder/' + so.id, 'GET', null, T);
    const s = (s2.json || {}).data || {};
    console.log('[SO] 收口后: ' + JSON.stringify({ st: s.status, ship: s.shipmentStatus, shipQty: s.shippedQuantity, wait: s.waitShipQuantity }));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

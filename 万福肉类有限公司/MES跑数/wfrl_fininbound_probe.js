const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-24 17:25:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'sikaihua', '123456');
    await sleep(1500);
    const io = await L.api(page, '/storage/inboundOrder/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=descending', 'GET', null, T);
    console.log('[INB] ' + JSON.stringify(((io.json || {}).rows || []).map(r => ({ no: r.inboundNumber, st: r.status, ap: r.approvalStatus, wh: r.inboundWarehouseCode, src: r.sourceOrderNo, mat: r.materialCode, pend: r.pendQuantity }))));
    const pd = await L.api(page, '/prod/stockPendingOrder/list?pageNum=1&pageSize=20', 'GET', null, T);
    console.log('[PENDING] st=' + pd.status + ' ' + JSON.stringify((((pd.json || {}).rows) || [])).slice(0, 800));
    const wo = await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=10&salesOrderNo=XS260923001', 'GET', null, T);
    console.log('[WO] ' + JSON.stringify((((wo.json || {}).rows) || []).map(r => ({ no: r.orderNo, st: r.status, good: r.goodQuantity, rep: r.reportedQuantity }))));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

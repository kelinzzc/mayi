/**
 * wfrl_live_state.js —— 只读盘点万福当前 SO/WO/采购/出入库/库存现状
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const g = async (p) => (await L.api(page, p, 'GET')).json || {};

    const so = await g('/plan/salesOrder/list?pageNum=1&pageSize=100&orderByColumn=createTime&isAsc=asc');
    console.log('[SO 共' + ((so.rows || []).length) + ']');
    (so.rows || []).forEach(r => console.log('  ' + r.salesOrderNo + ' ' + r.customerName + ' st=' + r.status + ' total=' + r.totalSalesQty + ' ship=' + r.totalShipQty + ' und=' + r.undeliveredQty + ' ' + r.createTime));

    const wo = await g('/prod/workOrder/page?pageNum=1&pageSize=100&orderByColumn=createTime&isAsc=asc');
    console.log('[WO 共' + ((wo.rows || []).length) + ']');
    (wo.rows || []).forEach(r => console.log('  ' + r.orderNo + ' ' + r.materialCode + ' ' + r.materialName + ' plan=' + r.planQuantity + ' good=' + r.goodQuantity + ' st=' + r.status + ' SO=' + r.salesOrderNo));

    const po = await g('/plan/purchaseOrder/list?pageNum=1&pageSize=50&orderByColumn=createTime&isAsc=asc');
    console.log('[PO 共' + ((po.rows || []).length) + ']');
    (po.rows || []).forEach(r => console.log('  ' + r.purchaseOrderNo + ' ' + r.supplierName + ' st=' + r.status + ' ' + r.createTime));

    const ib = await g('/storage/inboundOrder/list?pageNum=1&pageSize=100');
    console.log('[入库单 共' + ((ib.rows || []).length) + ']');
    const ob = await g('/storage/outboundOrder/list?pageNum=1&pageSize=100');
    console.log('[出库单 共' + ((ob.rows || []).length) + ']');

    const st = await g('/stock/StockDetail/list?pageNum=1&pageSize=200&tenantId=wfrl');
    console.log('[库存行' + ((st.rows || []).length) + ']');
    (st.rows || []).forEach(x => console.log('  ' + x.materialCode + ' ' + x.materialName + ' wh=' + x.warehouseCode + ' avail=' + x.availableQuantity + ' qty=' + x.quantity));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

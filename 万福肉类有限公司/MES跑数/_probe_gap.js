const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(1500);
    const g = async p => (await L.api(page, p, 'GET')).json || {};
    const wo = await g('/prod/workOrder/page?pageNum=1&pageSize=100&orderByColumn=createTime&isAsc=asc');
    console.log('[WO 共' + (wo.rows||[]).length + ']');
    (wo.rows||[]).forEach(r => console.log('  ' + r.orderNo + ' ' + r.materialCode + ' plan=' + r.planQuantity + ' good=' + r.goodQuantity + ' scrap=' + r.scrapQuantity + ' st=' + r.status + ' SO=' + r.salesOrderNo));
    const pd = await g('/prod/stockPendingOrder/list?pageNum=1&pageSize=50');
    console.log('[待入库 ' + (pd.rows||[]).length + ']');
    (pd.rows||[]).forEach(r => console.log('  ' + JSON.stringify({no:r.orderNo||r.pendingOrderNo, m:r.materialCode, q:r.quantity, wait:r.waitStockQuantity, wh:r.warehouseCode})));
    const io = await g('/storage/inboundOrder/list?pageNum=1&pageSize=100&orderByColumn=createTime&isAsc=asc');
    console.log('[入库单 ' + (io.rows||[]).length + ']');
    (io.rows||[]).forEach(r => console.log('  ' + (r.inboundNumber||'') + ' wh=' + r.inboundWarehouseCode + ' st=' + r.status + ' ap=' + r.approvalStatus + ' src=' + (r.sourceNumber||r.sourceOrderNo) + ' mat=' + r.materialCode));
    const st = await g('/stock/StockDetail/list?pageNum=1&pageSize=200&tenantId=wfrl');
    console.log('[库存行' + (st.rows||[]).length + ']');
    (st.rows||[]).forEach(x => console.log('  ' + x.materialCode + ' ' + x.materialName + ' wh=' + x.warehouseCode + ' avail=' + x.availableQuantity + ' qty=' + x.quantity));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack||e.message)));

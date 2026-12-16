/**
 * wfrl_audit.js —— 全链路收口只读回查
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-25 10:00:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const g = async (ep) => (await L.api(page, ep, 'GET', null, T)).json || {};
    let j;

    j = await g('/plan/salesOrder/list?pageNum=1&pageSize=10&salesOrderNo=XS260923001');
    console.log('【销售订单】' + JSON.stringify(((j.rows || []).map(r => ({ no: r.salesOrderNo, st: r.status, cust: r.customerName })))));

    j = await g('/prod/workOrder/page?pageNum=1&pageSize=10&salesOrderNo=XS260923001');
    console.log('【工单】' + JSON.stringify(((j.rows || []).map(r => ({ no: r.orderNo, mat: r.materialCode, st: r.status, good: r.goodQuantity })))));

    j = await g('/plan/purchaseOrder/page?pageNum=1&pageSize=10&purchaseOrderNo=CG2609210001');
    console.log('【采购订单】' + JSON.stringify(((j.rows || []).map(r => ({ no: r.purchaseOrderNo, st: r.status, ap: r.approvalStatus, amt: r.purchaseAmount })))));

    j = await g('/management/qmInspectionTask/list?pageNum=1&pageSize=10');
    console.log('【来料检】' + JSON.stringify(((j.rows || []).map(r => ({ no: r.qualityInspectionTaskNo, res: r.detectionResult })))));
    j = await g('/management/qmProcessTask/list?pageNum=1&pageSize=10');
    console.log('【工序检】' + JSON.stringify(((j.rows || []).map(r => ({ no: r.qualityInspectionTaskNo, wo: r.productionOrder, res: r.detectionResult, q: r.qualifiedNum, uq: r.unqualifiedNum, ap: r.approvalResult })))));
    j = await g('/management/qmCompletedTask/list?pageNum=1&pageSize=10');
    console.log('【完工检】' + JSON.stringify(((j.rows || []).map(r => ({ no: r.qualityInspectionTaskNo, wo: r.productionOrder, res: r.detectionResult, q: r.qualifiedNum, uq: r.unqualifiedNum, ap: r.approvalResult })))));

    j = await g('/storage/outboundOrder/list?pageNum=1&pageSize=10');
    console.log('【出库单】' + JSON.stringify(((j.rows || []).map(r => ({ no: r.outboundNumber, st: r.status, wh: r.outboundWarehouseCode, src: r.sourceOrderNo })))));
    j = await g('/storage/inboundOrder/list?pageNum=1&pageSize=10');
    console.log('【入库单】' + JSON.stringify(((j.rows || []).map(r => ({ no: r.inboundNumber, st: r.status, wh: r.inboundWarehouseCode })))));

    for (const m of ['030', '021', '038', '011', '012', '013']) {
      const s = await g('/stock/StockDetail/list?pageNum=1&pageSize=50&materialCode=' + m + '&tenantId=wfrl');
      const rows = (s.rows || []).filter(x => Number(x.availableQuantity || 0) > 0);
      console.log('【库存】' + m + ' 可用=' + Math.round(rows.reduce((a, x) => a + Number(x.availableQuantity || 0), 0) * 100) / 100 + JSON.stringify(rows.map(x => ({ wh: x.warehouseCode, avail: x.availableQuantity }))));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

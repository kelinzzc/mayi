/**
 * wfrl_gap_probe.js —— 只读核验 XS260923001 / MO260923002（021 差 1kg）现状
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const SO = 'XS260923001';
const WO = 'MO260923002';
const MAT = '021';

(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);

    const g = async (p) => (await L.api(page, p, 'GET')).json || {};

    const sol = await g('/plan/salesOrder/list?pageNum=1&pageSize=5&salesOrderNo=' + SO);
    const so = (sol.rows || [])[0] || {};
    console.log('[SO]', JSON.stringify({ id: so.id, no: so.salesOrderNo, st: so.status, ship: so.shipmentStatus, shipQty: so.shippedQuantity, wait: so.waitShipQuantity }));

    const det = await g('/plan/salesOrder/detail/list?pageNum=1&pageSize=20&salesOrderNo=' + SO);
    console.log('[SO明细]', JSON.stringify((det.rows || []).map(x => ({ m: x.materialCode, name: x.materialName, ord: x.salesQuantity, ship: x.shippedQty, wait: x.waitShipQty }))));

    const wo = await g('/prod/workOrder/page?pageNum=1&pageSize=10&orderNo=' + WO);
    console.log('[WO]', JSON.stringify((wo.rows || []).map(r => ({ no: r.orderNo, mat: r.materialCode, st: r.status, plan: r.plannedQuantity, rep: r.reportedQuantity, good: r.goodQuantity }))));

    const pt = await g('/prod/report/processTask/list?pageNum=1&pageSize=50&workOrderNo=' + WO);
    console.log('[工序任务]', JSON.stringify((pt.rows || []).map(r => ({ task: r.taskNo, proc: r.processName, st: r.status, plan: r.planQty, rep: r.reportedQty, good: r.goodQty, scrap: r.scrapQty }))));

    const fin = await g('/management/qmCompletedTask/list?pageNum=1&pageSize=20&productionOrder=' + WO);
    console.log('[完工检]', JSON.stringify((fin.rows || []).map(r => ({ no: r.qualityInspectionTaskNo, det: r.detectionStatus, res: r.detectionResult, plan: r.inspectionNumber, q: r.qualifiedNum, uq: r.unqualifiedNum, ap: r.approvalStatus, apRes: r.approvalResult, scrap: r.scrapQuantity }))));

    const io = await g('/storage/inboundOrder/list?pageNum=1&pageSize=20&sourceOrderNo=' + SO);
    console.log('[入库单]', JSON.stringify((io.rows || []).map(r => ({ no: r.inboundNumber, st: r.status, ap: r.approvalStatus, wh: r.inboundWarehouseCode, mat: r.materialCode, pend: r.pendQuantity }))));

    const od = await g('/storage/outboundOrder/list?pageNum=1&pageSize=20&sourceOrderNo=' + SO);
    console.log('[出库单]', JSON.stringify((od.rows || []).map(r => ({ no: r.outboundNumber, st: r.status, ap: r.approvalStatus, wh: r.outboundWarehouseCode, src: r.sourceOrderNo }))));

    for (const r of (od.rows || [])) {
      const dd = await g('/storage/outboundOrderDetail/list?pageNum=1&pageSize=60&outboundNumber=' + r.outboundNumber);
      console.log('[出库明细] ' + r.outboundNumber, JSON.stringify((dd.rows || []).map(x => ({ m: x.materialCode, plan: x.planQuantity, act: x.actualQuantity, wait: x.waitQuantity }))));
    }

    const st = await g('/stock/StockDetail/list?pageNum=1&pageSize=100&materialCode=' + MAT + '&tenantId=wfrl');
    console.log('[021库存]', JSON.stringify((st.rows || []).map(x => ({ wh: x.warehouseCode, batch: x.receiveBatchNo, avail: x.availableQuantity, qty: x.quantity }))));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

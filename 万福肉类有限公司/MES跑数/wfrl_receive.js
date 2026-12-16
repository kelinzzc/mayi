/**
 * wfrl_receive.js —— 收料确认，回查来料检任务与待入库单
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-22 08:40:00';
const SL = 'SL260922001';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'wangliming', '123456');
    await sleep(1500);
    const rcv = await L.api(page, '/storage/receiveMaterialRequisition/list?pageNum=1&pageSize=10&receiveNumber=' + SL, 'GET', null, T);
    const sl = (((rcv.json || {}).rows) || [])[0] || {};
    const d2 = await L.api(page, '/storage/receiveMaterialRequisitionDetail/list?pageNum=1&pageSize=20&receiveNumber=' + SL, 'GET', null, T);
    const dets = (((d2.json || {}).rows) || []);
    console.log('[RCV] 明细: ' + JSON.stringify(dets.map(x => ({ code: x.materialCode, plan: x.planReceiveQuantity, stock: x.storageQuantity, wh: x.receiveWarehouseCode }))));
    const afBody = Object.assign({}, sl, {
      actualDeliveryDate: T, actualReceiveQuantity: sl.planReceiveQuantity, storageQuantity: sl.planReceiveQuantity,
      receiveMaterialRequisitionDetailList: dets.map(d => Object.assign({}, d, {
        actualReceiveQuantity: d.planReceiveQuantity, storageQuantity: d.planReceiveQuantity, actualDeliveryDate: T
      }))
    });
    delete afBody.warehouseList; delete afBody.beginTime; delete afBody.endTime; delete afBody.receiveMaterialRequisitionDetailList;
    afBody.receiveMaterialRequisitionDetailList = dets.map(d => Object.assign({}, d, { actualReceiveQuantity: d.planReceiveQuantity, storageQuantity: d.planReceiveQuantity, actualDeliveryDate: T }));
    const af = await L.api(page, '/storage/receiveMaterialRequisition/receiveMaterialAffirm', 'POST', afBody, T);
    console.log('[RCV] 确认 => ' + af.text.slice(0, 300));
    await sleep(1500);

    const iqc = await L.api(page, '/management/qmInspectionTask/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=descending', 'GET', null, T);
    console.log('[IQC] ' + JSON.stringify(((iqc.json || {}).rows || []).slice(0, 8).map(r => ({ no: r.qualityInspectionTaskNo, st: r.status, det: r.detectionStatus, res: r.detectionResult, mat: r.materialCode, src: r.sourceOrderNo }))));
    const io = await L.api(page, '/storage/inboundOrder/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=descending', 'GET', null, T);
    console.log('[INB] ' + JSON.stringify(((io.json || {}).rows || []).slice(0, 8).map(r => ({ no: r.inboundNumber, st: r.status, ap: r.approvalStatus, src: r.sourceOrderNo, wh: r.inboundWarehouseCode, pend: r.pendQuantity }))));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

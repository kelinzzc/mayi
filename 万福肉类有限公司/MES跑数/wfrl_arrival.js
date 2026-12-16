/**
 * wfrl_arrival.js —— 采购到货 arrival，回查收料单/来料检任务/入库单
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-22 08:20:00';
const PO_NO = 'CG2609210001';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'wangliming', '123456');
    await sleep(1500);
    const lst = await L.api(page, '/plan/purchaseOrder/list?pageNum=1&pageSize=5&purchaseOrderNo=' + PO_NO, 'GET', null, T);
    const head = (((lst.json || {}).rows) || [])[0] || {};
    const det = await L.api(page, '/plan/purchaseOrder/detailList?pageNum=1&pageSize=20&purchaseOrderNo=' + PO_NO, 'GET', null, T);
    const rows = (((det.json || {}).rows) || []);
    const body = {
      purchaseOrderId: String(head.id), warehouseCode: '004', warehouseName: '原料库',
      expectedArrivalDate: '2026-09-22',
      detailList: rows.map(d => ({ id: d.id, materialCode: d.materialCode, arrivalQuantity: Number(d.purchaseQuantity) - Number(d.receivedQuantity || 0) }))
    };
    const ar = await L.api(page, '/plan/purchaseOrder/arrival', 'POST', body, T);
    console.log('[ARR] => ' + ar.text.slice(0, 300));
    await sleep(1500);

    const rcv = await L.api(page, '/storage/receiveMaterialRequisition/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=descending', 'GET', null, T);
    const sl = (((rcv.json || {}).rows) || []).find(x => x.purchaseOrderNo === PO_NO) || (((rcv.json || {}).rows) || [])[0];
    console.log('[RCV] 收料单: ' + JSON.stringify(sl, null, 1).slice(0, 800));

    for (const [k, p] of [
      ['iqc', '/management/qmInspectionTask/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=descending'],
      ['ib', '/storage/inboundOrder/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=descending']
    ]) {
      const x = await L.api(page, p, 'GET', null, T);
      console.log('[' + k + '] st=' + x.status + ' ' + JSON.stringify(((x.json || {}).rows || []).slice(0, 5).map(r => ({ no: r.receiveNumber || r.inboundNumber || r.qualityInspectionTaskNo, st: r.status, ap: r.approvalStatus, mat: r.materialCode, det: r.detectionStatus, res: r.detectionResult, src: r.sourceOrderNo || r.purchaseOrderNo }))));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

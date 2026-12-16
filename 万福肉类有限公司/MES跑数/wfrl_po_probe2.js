const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const lst = await L.api(page, '/plan/purchaseOrder/list?pageNum=1&pageSize=10&orderByColumn=createTime&isAsc=descending', 'GET');
    for (const h of ((lst.json || {}).rows || [])) {
      console.log('[PO]', JSON.stringify({ no: h.purchaseOrderNo, sup: h.supplierName, supCode: h.supplierCode, st: h.status, ap: h.approvalStatus, req: h.requestNo, src: h.sourceRequestIds, qty: h.totalPurchaseQty, amt: h.purchaseAmount, purchaser: h.purchaserName }));
    }
    const po = ((lst.json || {}).rows || [])[0];
    if (po) {
      const det = await L.api(page, '/plan/purchaseOrder/detailList?pageNum=1&pageSize=20&purchaseOrderNo=' + po.purchaseOrderNo, 'GET');
      console.log('[DET]', JSON.stringify(((det.json || {}).rows || []).map(d => ({ m: d.materialCode, name: d.materialName, qty: d.purchaseQuantity, price: d.purchasePrice, unit: d.unitName, recv: d.receivedQuantity }))));
      const pr = await L.api(page, '/plan/purchaseRequest/list?pageNum=1&pageSize=10&orderByColumn=createTime&isAsc=descending', 'GET');
      console.log('[PR]', JSON.stringify(((pr.json || {}).rows || []).map(r => ({ no: r.purchaseRequestNo, st: r.status, ap: r.approvalStatus, qty: r.totalRequiredQty }))));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

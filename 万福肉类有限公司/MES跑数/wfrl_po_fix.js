/**
 * wfrl_po_fix.js —— 补全 PO 供应商/采购员/价格 → 提交
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-21 11:10:00';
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
    const price = { '011': 8000, '004': 0.3, '008': 1.5, '001': 0.5 };
    const detailList = rows.map((d, i) => ({
      id: d.id, materialCode: d.materialCode, materialName: d.materialName,
      specification: d.specification || '', unitCode: d.unitCode, unitName: d.unitName,
      purchaseUnitCode: d.unitCode, purchaseQuantity: Number(d.purchaseQuantity), purchaseUnitQuantity: Number(d.purchaseQuantity),
      purchasePrice: price[d.materialCode], taxRate: '13',
      unitPriceExcludingTax: Math.round(price[d.materialCode] / 1.13 * 100) / 100,
      amountExcludingTax: Math.round(price[d.materialCode] * Number(d.purchaseQuantity) / 1.13 * 100) / 100,
      purchaseAmount: Math.round(price[d.materialCode] * Number(d.purchaseQuantity) * 100) / 100,
      expectedDeliveryDate: '2026-09-22', supplierCode: '001', supplierName: '承德犇牛畜禽养殖有限公司', lineNo: i + 1
    }));
    const payload = {
      id: head.id, purchaseOrderNo: PO_NO, supplierCode: '001', supplierName: '承德犇牛畜禽养殖有限公司',
      purchaseType: 'standard_procurement', orderType: 'standard_purchase',
      purchaseDeptCode: '', purchaseDeptName: '采购部', purchaserCode: 'wangliming', purchaserName: '王黎明',
      expectedDeliveryDate: '2026-09-22', factoryCode: '002', remark: '万福影子单备料', attachments: [],
      sourceRequestIds: [], detailList
    };
    const sv = await L.api(page, '/plan/purchaseOrder/saveAll', 'POST', payload, T);
    console.log('[PO] saveAll => ' + sv.text.slice(0, 250));
    const sub = await L.api(page, '/plan/purchaseOrder/submit?id=' + head.id, 'POST', { id: head.id }, T);
    console.log('[PO] submit => ' + sub.status + ' ' + sub.text.slice(0, 200));
    await sleep(1000);
    const l2 = await L.api(page, '/plan/purchaseOrder/list?pageNum=1&pageSize=5&purchaseOrderNo=' + PO_NO, 'GET', null, T);
    const h2 = (((l2.json || {}).rows) || [])[0] || {};
    console.log('[PO] 回查: ' + JSON.stringify({ no: h2.purchaseOrderNo, sup: h2.supplierName, st: h2.status, ap: h2.approvalStatus, amt: h2.purchaseAmount, qty: h2.totalPurchaseQty }));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

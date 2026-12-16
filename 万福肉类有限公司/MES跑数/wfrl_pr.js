/**
 * wfrl_pr.js —— 万福影子单 步骤1：采购申请 → 转采购订单（仅建单/提交/转单，不到货）
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T_REQ = '2026-09-21 10:30:00';
const T_PO = '2026-09-21 10:50:00';

(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T_REQ), null);
  try {
    await L.login(page, 'wangliming', '123456');
    await sleep(1500);

    // 物料信息
    const matCodes = ['011', '004', '008', '001'];
    const mats = {};
    const ml = await L.api(page, '/material/material/list?pageNum=1&pageSize=9999', 'GET', null, T_REQ);
    for (const m of ((ml.json || {}).rows || [])) mats[m.code] = m;
    const plan = [
      { code: '011', qty: 4, remark: '2头/天 × 2天' },
      { code: '004', qty: 300 },
      { code: '008', qty: 60 },
      { code: '001', qty: 60 }
    ];
    const detailList = plan.map((d, i) => {
      const m = mats[d.code] || {};
      return {
        lineNo: i + 1, materialCode: d.code, materialName: m.name,
        specification: m.specification || '', unitCode: m.unitCode, unitName: m.unitName,
        purchaseUnitCode: m.unitCode, requiredQuantity: d.qty, purchaseUnitQuantity: d.qty,
        requiredDate: '2026-09-22', remark: d.remark || ''
      };
    });
    const payload = {
      purchaseRequestNo: '', requiredDate: '2026-09-22',
      applicantCode: 'wangliming', applicantName: '王黎明',
      deptCode: '', deptName: '采购部', factoryCode: '002',
      remark: '万福影子单 9-23 生产备料', attachments: [],
      detailList, submitFlag: true
    };
    const sv = await L.api(page, '/plan/purchaseRequest/saveAll', 'POST', payload, T_REQ);
    console.log('[PR] saveAll => ' + sv.text.slice(0, 300));
    let id = (sv.json && sv.json.data && sv.json.data.id) || (sv.json && sv.json.msg && /\d{15,}/.test(sv.json.msg) ? sv.json.msg.match(/\d{15,}/)[0] : null);
    console.log('[PR] id=' + id);
    if (!id) throw new Error('采购申请未取到 id');

    const sub = await L.api(page, '/plan/purchaseRequest/submit?id=' + id, 'POST', { id }, T_PO);
    console.log('[PR] submit => ' + sub.status + ' ' + sub.text.slice(0, 200));
    await sleep(1000);
    const lst = await L.api(page, '/plan/purchaseRequest/list?pageNum=1&pageSize=5&id=' + id, 'GET', null, T_PO);
    const head = (((lst.json || {}).rows) || [])[0] || {};
    console.log('[PR] 回查: ' + JSON.stringify({ no: head.purchaseRequestNo, st: head.status, ap: head.approvalStatus, qty: head.totalRequiredQty }));

    // 转采购订单
    const conv = await L.api(page, '/plan/purchaseRequest/createPurchaseOrder', 'POST', { ids: [String(id)] }, T_PO);
    console.log('[PO] createPurchaseOrder => ' + conv.status + ' ' + conv.text.slice(0, 300));
    await sleep(1500);
    const pol = await L.api(page, '/plan/purchaseOrder/list?pageNum=1&pageSize=5&orderByColumn=createTime&isAsc=descending', 'GET', null, T_PO);
    const po = (((pol.json || {}).rows) || [])[0] || {};
    console.log('[PO] 最新: ' + JSON.stringify({ no: po.purchaseOrderNo, supplier: po.supplierName, st: po.status, ap: po.approvalStatus, req: po.requestNo, src: po.sourceRequestIds }));
    if (po.id) {
      const pd = await L.api(page, '/plan/purchaseOrder/detailList?pageNum=1&pageSize=20&purchaseOrderNo=' + po.purchaseOrderNo, 'GET', null, T_PO);
      console.log('[PO] 明细: ' + JSON.stringify((((pd.json || {}).rows) || []).map(x => ({ code: x.materialCode, name: x.materialName, qty: x.purchaseQuantity, unit: x.unitName, recv: x.receivedQuantity }))));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

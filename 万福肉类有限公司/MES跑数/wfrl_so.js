/**
 * wfrl_so.js —— 建销售订单（3 部位肉）→ 提交 → 排产预览（先不落工单）
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-23 09:10:00';
const T_SUB = '2026-09-23 09:18:00';

const PRODUCTS = [
  { code: '030', name: '霖肉', qty: 180 },
  { code: '021', name: 'A外脊', qty: 160 },
  { code: '038', name: '牛腩', qty: 160 }
];

(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'chaichenghai', '123456');
    await sleep(1500);
    const ml = await L.api(page, '/material/material/list?pageNum=1&pageSize=9999', 'GET', null, T);
    const mats = {};
    for (const m of ((ml.json || {}).rows || [])) mats[m.code] = m;

    const detailList = PRODUCTS.map(p => {
      const m = mats[p.code];
      return {
        materialCode: p.code, materialName: p.name, specification: m.specification || '', classCode: m.classCode,
        unitCode: m.unitCode, saleUnitCode: m.unitCode, salesQuantity: p.qty, saleUnitQuantity: p.qty,
        taxRate: null, unitPriceExcludingTax: null, salesPrice: 0, amountExcludingTax: null, salesAmount: 0,
        deliveryDate: '2026-09-24', remark: ''
      };
    });
    const payload = {
      salesOrderNo: '', orderType: 'standard_sales_order', customerCode: '001', customerName: '海底捞火锅（北京）',
      customerOrderNo: '', contractNo: '', salesmanCode: 'chaichenghai', shippingAddress: '', remark: '',
      attachments: [], factoryCode: '002', orderDate: '2026-09-23', detailList
    };
    const r = await L.api(page, '/plan/salesOrder/saveAll', 'POST', payload, T);
    console.log('[SO] saveAll => ' + r.text.slice(0, 250));
    const id = ((r.json || {}).data && r.json.data.id) || (r.json && r.json.msg && /\d{15,}/.test(r.json.msg) ? r.json.msg.match(/\d{15,}/)[0] : null);
    if (!id) throw new Error('SO 未取到 id');
    await sleep(800);
    const sub = await L.api(page, '/plan/salesOrder/submit?id=' + id, 'POST', { id }, T_SUB);
    console.log('[SO] submit => ' + sub.status + ' ' + sub.text.slice(0, 150));

    const prev = await L.api(page, '/plan/salesSchedule/previewWorkOrders', 'POST', { orderIds: [String(id)] }, T_SUB);
    console.log('[SCHED] preview => ' + JSON.stringify(prev.json, null, 1).slice(0, 2500));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

/**
 * wfrl_pick.js —— 工单领料（手工补齐 pickQty，原料库 004）
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-23 10:10:00';

// 每工单领料量（活牛按头/盒，包材按 BOM 子件）
const ALLOC = {
  MO260923001: { '011': 2, '004': 110, '008': 22, '001': 22 },
  MO260923002: { '011': 1, '004': 100, '008': 20, '001': 20 },
  MO260923003: { '011': 1, '004': 90,  '008': 18, '001': 18 }
};

(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'sikaihua', '123456');
    await sleep(1500);
    const wo = await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=30&salesOrderNo=XS260923001', 'GET', null, T);
    const wrows = (((wo.json || {}).rows) || []);
    for (const r of wrows) {
      const bom = await L.api(page, '/prod/workOrder/pick/bomLines?workOrderNo=' + r.orderNo, 'GET', null, T);
      const lines = (((bom.json || {}).data) || []).map(b => {
        const qty = (ALLOC[r.orderNo] || {})[b.materialCode] || 0;
        return {
          materialCode: b.materialCode, materialName: b.materialName, specification: b.specification || '',
          materialType: b.materialType, unitCode: b.unitCode, unitName: b.unitName,
          pickQty: qty, warehouseCode: '004', warehouseName: '原料库',
          reservoirCode: '010', reservoirName: '原料库区', locationCode: '011', locationName: '原料库位'
        };
      }).filter(x => x.pickQty > 0);
      const body = { workOrderNo: r.orderNo, workOrderId: String(r.id), factoryCode: '002', planQuantity: Number(r.planQuantity), lines };
      const sv = await L.api(page, '/prod/workOrder/pick/save', 'POST', body, T);
      console.log('[PICK] ' + r.orderNo + ' => ' + sv.text.slice(0, 200));
      await sleep(1000);
    }
    const pk = await L.api(page, '/prod/report/pickOrder/list?pageNum=1&pageSize=20', 'GET', null, T);
    console.log('[PICK 单] ' + JSON.stringify(((pk.json || {}).rows || []).map(x => ({ no: x.pickOrderNo, wo: x.workOrderNo, st: x.status, qty: x.totalPickQty }))));
    const ob = await L.api(page, '/storage/outboundOrder/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=descending', 'GET', null, T);
    console.log('[出库单] ' + JSON.stringify(((ob.json || {}).rows || []).map(x => ({ no: x.outboundNumber, wo: x.workOrderNo, st: x.status, ap: x.approvalStatus, wh: x.outboundWarehouseCode, src: x.sourceOrderNo }))));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

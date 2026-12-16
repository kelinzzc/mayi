/**
 * wfrl_gap_probe2.js —— 只读：021 入库明细、待入库单、发货 init、物料主数据
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const SO = 'XS260923001';
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const g = async (p) => (await L.api(page, p, 'GET')).json || {};

    const io = await g('/storage/inboundOrder/list?pageNum=1&pageSize=10&inboundNumber=RK260924002');
    const h = (io.rows || [])[0] || {};
    console.log('[RK头]', JSON.stringify({ id: h.id, no: h.inboundNumber, type: h.inboundType, st: h.status, wh: h.inboundWarehouseCode, src: h.sourceOrderNo, srcObj: h.sourceObject }));
    const idet = await g('/storage/inboundOrderDetail/list?pageNum=1&pageSize=20&inboundNumber=RK260924002');
    console.log('[RK明细]', JSON.stringify((idet.rows || []).map(x => ({ id: x.id, m: x.materialCode, name: x.materialName, type: x.materialType, unit: x.unitName, plan: x.planQuantity, act: x.actualQuantity, batch: x.inboundBatchNo, res: x.reservoirCode, loc: x.locationCode }))));

    const pd = await g('/prod/stockPendingOrder/list?pageNum=1&pageSize=20');
    console.log('[待入库单] st=' + pd.status, JSON.stringify((pd.rows || []).slice(0, 10).map(r => ({ wo: r.workOrderNo, mat: r.materialCode, qty: r.quantity, st: r.status }))));

    const sol = await g('/plan/salesOrder/list?pageNum=1&pageSize=5&salesOrderNo=' + SO);
    const so = (sol.rows || [])[0] || {};
    console.log('[SO id]', so.id);
    const init = await g('/plan/salesOrder/' + so.id + '/delivery/init');
    console.log('[发货init]', JSON.stringify(init.data || init).toString().slice(0, 800));

    const mat = await g('/prod/material/list?pageNum=1&pageSize=200&keyword=021');
    const mrow = (mat.rows || mat.data || []).find(x => x.code === '021' || x.materialCode === '021');
    console.log('[物料021]', JSON.stringify(mrow || mat).toString().slice(0, 500));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

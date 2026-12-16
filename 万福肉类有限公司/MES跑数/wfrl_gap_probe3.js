/**
 * wfrl_gap_probe3.js —— 只读：三张成品入库单明细 + WO/待入库完整字段
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const g = async (p) => (await L.api(page, p, 'GET')).json || {};

    for (const rk of ['RK260924001', 'RK260924002', 'RK260924003']) {
      const d = await g('/storage/inboundOrderDetail/list?pageNum=1&pageSize=20&inboundNumber=' + rk);
      console.log('[' + rk + ']', JSON.stringify((d.rows || []).map(x => ({ m: x.materialCode, name: x.materialName, plan: x.planQuantity, act: x.actualQuantity, batch: x.inboundBatchNo }))));
    }

    const wo = await g('/prod/workOrder/page?pageNum=1&pageSize=10&orderNo=MO260923002');
    console.log('[WO完整]', JSON.stringify((wo.rows || [])[0]));

    const pd = await g('/prod/stockPendingOrder/list?pageNum=1&pageSize=20');
    const p021 = (pd.rows || []).find(r => r.materialCode === '021');
    console.log('[待入库021完整]', JSON.stringify(p021));

    const sol = await g('/plan/salesOrder/list?pageNum=1&pageSize=5&salesOrderNo=XS260923001');
    const so = (sol.rows || [])[0];
    console.log('[SO完整]', JSON.stringify(so));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

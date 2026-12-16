/**
 * wfrl_schedule.js —— 排产保存，生成生产工单
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-23 09:26:00';
const SO_NO = 'XS260923001';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'chaichenghai', '123456');
    await sleep(1500);
    const sol = await L.api(page, '/plan/salesOrder/list?pageNum=1&pageSize=5&salesOrderNo=' + SO_NO, 'GET', null, T);
    const so = (((sol.json || {}).rows) || [])[0] || {};
    console.log('[SO] id=' + so.id + ' st=' + so.status);

    const prev = await L.api(page, '/plan/salesSchedule/previewWorkOrders', 'POST', { orderIds: [String(so.id)] }, T);
    const rows = ((prev.json || {}).data) || [];
    const workOrders = rows.filter(r => r.level === 1).map(r => Object.assign({}, r, {
      planStartTime: '2026-09-23 08:00:00', planEndTime: '2026-09-24 18:00:00',
      planQty: Number(r.demandQty || r.planQty),
      workshop: '005', workshopName: '生产车间', workCenter: '006', workCenterName: '生产工作中心'
    }));
    console.log('[SCHED] 工单行数=' + workOrders.length + ' ' + JSON.stringify(workOrders.map(w => ({ m: w.materialCode, q: w.planQty, route: w.routeCode }))));
    const sv = await L.api(page, '/plan/salesSchedule/save', 'POST', { factoryCode: '002', workOrders, forbidOverSchedule: false }, T);
    console.log('[SCHED] save => ' + sv.text.slice(0, 300));
    await sleep(2500);
    const wo = await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=30&orderByColumn=createTime&isAsc=descending', 'GET', null, T);
    const hits = (((wo.json || {}).rows) || []).filter(r => r.salesOrderNo === SO_NO);
    console.log('[WO] ' + JSON.stringify(hits.map(r => ({ no: r.orderNo, m: r.materialCode, q: r.planQuantity, st: r.status, bom: r.bomSourceId, route: r.routeCode, s: r.planStartTime, e: r.planEndTime }))));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

/**
 * wfrl_release.js —— 工单下发（生成工序任务）
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-23 09:42:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const wo = await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=30&salesOrderNo=XS260923001', 'GET', null, T);
    const rows = (((wo.json || {}).rows) || []);
    const ids = rows.map(r => String(r.id));
    const pv = await L.api(page, '/prod/workOrder/release/preview', 'POST', ids, T);
    const tasks = ((pv.json || {}).data || {}).processTasks || [];
    console.log('[REL] 工序任务数=' + tasks.length);
    const rel = await L.api(page, '/prod/workOrder/release', 'POST', { ids, processTasks: tasks }, T);
    console.log('[REL] release => ' + rel.status + ' ' + rel.text.slice(0, 250));
    await sleep(2500);
    const pt = await L.api(page, '/prod/report/processTask/list?pageNum=1&pageSize=50&orderByColumn=createTime&isAsc=descending', 'GET', null, T);
    const prs = (((pt.json || {}).rows) || []).filter(r => r.salesOrderNo === 'XS260923001' || ids.includes(String(r.workOrderId)));
    console.log('[TASK] ' + JSON.stringify(prs.map(x => ({ no: x.taskNo, proc: x.processName, wo: x.orderNo, q: x.planQuantity, st: x.status, s: x.planStartTime, e: x.planEndTime }))));
    const w2 = await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=30&salesOrderNo=XS260923001', 'GET', null, T);
    console.log('[WO] 状态: ' + JSON.stringify((((w2.json || {}).rows) || []).map(r => ({ no: r.orderNo, st: r.status, good: r.goodQuantity, rep: r.reportedQuantity }))));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

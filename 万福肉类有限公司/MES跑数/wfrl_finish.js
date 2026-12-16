/**
 * wfrl_finish.js —— 工序任务完工收口 + 工单完成
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-24 17:30:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const pt = await L.api(page, '/prod/report/processTask/list?pageNum=1&pageSize=50', 'GET', null, T);
    const tasks = (((pt.json || {}).rows) || []);
    for (const t of tasks) {
      const r = await L.api(page, '/prod/execute/task/complete', 'POST', { taskOrderId: t.taskOrderId }, T);
      console.log('[TASK] ' + t.taskNo + ' complete => ' + r.status + ' ' + r.text.slice(0, 60));
      await sleep(500);
    }
    await sleep(1000);
    const wo = await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=10&salesOrderNo=XS260923001', 'GET', null, T);
    console.log('[WO] ' + JSON.stringify((((wo.json || {}).rows) || []).map(r => ({ no: r.orderNo, st: r.status, good: r.goodQuantity, rep: r.reportedQuantity }))));
    for (const m of ['030', '021', '038']) {
      const s = await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=50&materialCode=' + m + '&tenantId=wfrl', 'GET', null, T);
      const sum = (((s.json || {}).rows) || []).reduce((a, x) => a + Number(x.availableQuantity || 0), 0);
      console.log('[成品库存] ' + m + ' 可用=' + Math.round(sum * 100) / 100);
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

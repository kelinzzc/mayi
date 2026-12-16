/**
 * wfrl_gap_step1_recover.js —— 恢复 MO260923002 并回读状态（只读回查，不新增报工）
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-24 17:35:00';
const WO = 'MO260923002';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const g = async (p) => (await L.api(page, p, 'GET', null, T)).json || {};

    const wo0 = (await g('/prod/workOrder/page?pageNum=1&pageSize=10&orderNo=' + WO)).rows[0];
    console.log('[恢复前]', JSON.stringify({ no: wo0.orderNo, st: wo0.status, good: wo0.goodQuantity, scrap: wo0.scrapQuantity }));

    const rc = await L.api(page, '/prod/workOrder/recover?id=' + wo0.id, 'POST', null, T);
    console.log('[recover]', rc.status, rc.text.slice(0, 200));
    await sleep(1000);

    const wo1 = (await g('/prod/workOrder/page?pageNum=1&pageSize=10&orderNo=' + WO)).rows[0];
    console.log('[恢复后]', JSON.stringify({ no: wo1.orderNo, st: wo1.status, ap: wo1.approvalStatus, good: wo1.goodQuantity, scrap: wo1.scrapQuantity }));

    const pt = await g('/prod/report/processTask/list?pageNum=1&pageSize=50&workOrderNo=' + WO);
    console.log('[工序任务]', JSON.stringify((pt.rows || []).map(r => ({ task: r.taskNo, proc: r.processName, st: r.status, plan: r.planQty, rep: r.reportedQty, good: r.goodQty, scrap: r.scrapQty }))));

    const pd = await g('/prod/stockPendingOrder/list?pageNum=1&pageSize=20');
    console.log('[待入库021]', JSON.stringify((pd.rows || []).find(r => r.materialCode === '021')));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

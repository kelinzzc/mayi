/**
 * wfrl_gap_step1b.js —— 暂停 MO260923002 → 恢复，回读状态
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
    console.log('[起点]', wo0.status, wo0.id);

    const ps = await L.api(page, '/prod/workOrder/pause?id=' + wo0.id, 'POST', null, T);
    console.log('[pause]', ps.status, ps.text.slice(0, 160));
    await sleep(1000);
    let w = (await g('/prod/workOrder/page?pageNum=1&pageSize=10&orderNo=' + WO)).rows[0];
    console.log('[暂停后]', w.status);

    if (w.status !== 'finished') {
      const rc = await L.api(page, '/prod/workOrder/recover?id=' + w.id, 'POST', null, T);
      console.log('[recover]', rc.status, rc.text.slice(0, 160));
      await sleep(1000);
      w = (await g('/prod/workOrder/page?pageNum=1&pageSize=10&orderNo=' + WO)).rows[0];
    }
    console.log('[最终]', JSON.stringify({ st: w.status, ap: w.approvalStatus, good: w.goodQuantity, scrap: w.scrapQuantity }));
    const pt = await g('/prod/report/processTask/list?pageNum=1&pageSize=50&workOrderNo=' + WO);
    console.log('[任务]', JSON.stringify((pt.rows || []).map(r => ({ task: r.taskNo, st: r.status, rep: r.reportedQty, good: r.goodQty }))));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

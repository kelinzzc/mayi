/**
 * wfrl_report_004.js —— 补报 MO002/003 的 004 分割修整（独立批次号）
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-24 17:00:00';
const START = '2026-09-24 10:30:00';
const TARGETS = [
  { task: 'MO260923002-004', batch: 'PC260924011' },
  { task: ' MO260923003-004'.trim(), batch: 'PC260924012' }
];

(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const me = (((await L.api(page, '/system/user/getInfo', 'GET', null, T)).json || {}).data || {}).user;
    const pt = await L.api(page, '/prod/report/processTask/list?pageNum=1&pageSize=50', 'GET', null, T);
    const tasks = (((pt.json || {}).rows) || []);
    for (const tg of TARGETS) {
      const t = tasks.find(x => x.taskNo === tg.task);
      if (!t) { console.log('[NO] ' + tg.task); continue; }
      if (Number(t.reportedQty) > 0) { console.log('[SKIP] ' + tg.task); continue; }
      const qty = Number(t.planQty);
      const cb = await L.api(page, '/prod/execute/execution/createBatch', 'POST',
        { processTaskNo: t.taskNo, taskOrderId: t.taskOrderId, batchNo: tg.batch }, T);
      console.log('[BATCH] ' + tg.task + ' => ' + cb.text.slice(0, 160));
      const batchId = cb.json && cb.json.data && (cb.json.data.id || cb.json.data);
      const reportInfo = {
        id: batchId ? String(batchId) : undefined,
        processTaskNo: t.taskNo, batchNo: tg.batch, orderNo: t.workOrderNo,
        reportType: 'execute', reportedQuantity: qty, quantity: qty, availableQuantity: qty,
        scrapQuantity: 0, actualStartTime: START, actualEndTime: T, orderHour: 6.5,
        reportPeople: me.nickName, status: 'finished'
      };
      const bc = await L.api(page, '/prod/execute/execution/batchComplete', 'POST', { reportInfo }, T);
      console.log('[REP] ' + tg.task + ' => ' + bc.text.slice(0, 120));
      await sleep(800);
      const b2 = await L.api(page, '/prod/report/batchRecord/list?pageNum=1&pageSize=10&batchNo=' + tg.batch, 'GET', null, T);
      const rec = (((b2.json || {}).rows) || [])[0] || {};
      console.log('[回查] ' + tg.batch + ' q=' + rec.reportQuantity + ' wo=' + rec.orderNo + ' proc=' + rec.processName);
    }
    const end = await L.api(page, '/prod/report/processTask/list?pageNum=1&pageSize=50', 'GET', null, T);
    for (const r of (((end.json || {}).rows) || []).sort((a,b)=>a.taskNo.localeCompare(b.taskNo)))
      console.log('[T] ' + r.taskNo + ' st=' + r.status + ' rep=' + r.reportedQty + ' good=' + r.goodQty);
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

/**
 * wfrl_report_d1.js —— 影子单 Day1（9-23）工序报工：001 活畜接收检验、002 屠宰
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const BASE_T = '2026-09-23 09:00:00';

const PLAN = [
  { proc: '001', start: '2026-09-23 08:30:00', end: '2026-09-23 09:00:00' },
  { proc: '002', start: '2026-09-23 09:30:00', end: '2026-09-23 12:00:00' }
];

(async () => {
  const { browser, page } = await L.launch(L.offsetTo(BASE_T), null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const info = await L.api(page, '/system/user/getInfo', 'GET', null, BASE_T);
    const nick = (((info.json || {}).data) || {}).user.nickName || '唐海军';

    const pt = await L.api(page, '/prod/report/processTask/list?pageNum=1&pageSize=50', 'GET', null, BASE_T);
    const tasks = (((pt.json || {}).rows) || []);

    let seq = 2;
    for (const step of PLAN) {
      for (const t of tasks.filter(x => x.processCode === step.proc)) {
        if (String(t.status) === 'finished' || Number(t.reportedQty) > 0) {
          console.log('[SKIP] ' + t.taskNo + ' 已报工'); continue;
        }
        const batchNo = 'PC260923' + String(seq++).padStart(3, '0');
        const qty = Number(t.planQty);
        const cb = await L.api(page, '/prod/execute/execution/createBatch', 'POST',
          { processTaskNo: t.taskNo, taskOrderId: t.taskOrderId, batchNo }, step.end);
        const batchId = cb.json && cb.json.data && (cb.json.data.id || cb.json.data);
        const reportInfo = {
          id: batchId ? String(batchId) : undefined,
          processTaskNo: t.taskNo, batchNo, orderNo: t.workOrderNo,
          reportType: 'execute', reportedQuantity: qty, quantity: qty, availableQuantity: qty,
          scrapQuantity: 0, actualStartTime: step.start, actualEndTime: step.end,
          orderHour: Math.round(((new Date(step.end.replace(' ', 'T') + '+08:00')) - (new Date(step.start.replace(' ', 'T') + '+08:00'))) / 3600000 * 100) / 100,
          reportPeople: nick, status: 'finished'
        };
        const bc = await L.api(page, '/prod/execute/execution/batchComplete', 'POST', { reportInfo }, step.end);
        await sleep(700);
        const b2 = await L.api(page, '/prod/report/batchRecord/list?pageNum=1&pageSize=10&batchNo=' + batchNo, 'GET', null, step.end);
        const rec = (((b2.json || {}).rows) || [])[0] || {};
        console.log('[REP] ' + t.taskNo + ' ' + t.processName + ' q=' + qty + ' 回查=' + JSON.stringify({ q: rec.reportQuantity, st: rec.status }));
      }
    }
    const end = await L.api(page, '/prod/report/processTask/list?pageNum=1&pageSize=50', 'GET', null, BASE_T);
    for (const r of (((end.json || {}).rows) || []).sort((a,b)=>a.taskNo.localeCompare(b.taskNo)))
      console.log('[T] ' + r.taskNo + ' ' + r.processName + ' st=' + r.status + ' rep=' + r.reportedQty + ' good=' + r.goodQty);
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-23 08:45:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const info = await L.api(page, '/system/user/getInfo', 'GET', null, T);
    const nick = (((info.json || {}).data) || {}).user.nickName || '唐海军';
    const pt = await L.api(page, '/prod/report/processTask/list?pageNum=1&pageSize=50&taskNo=MO260923001-001', 'GET', null, T);
    const t = (((pt.json || {}).rows) || [])[0];
    console.log('[T] ' + JSON.stringify({ no: t.taskNo, id: t.taskOrderId, q: t.planQty, st: t.status }));
    const batchNo = 'PC260923001';
    const cb = await L.api(page, '/prod/execute/execution/createBatch', 'POST', { processTaskNo: t.taskNo, taskOrderId: t.taskOrderId, batchNo }, T);
    console.log('[BATCH] create => ' + cb.text.slice(0, 200));
    const batchId = cb.json && cb.json.data && (cb.json.data.id || cb.json.data);
    const reportInfo = {
      id: batchId ? String(batchId) : undefined,
      processTaskNo: t.taskNo, batchNo, orderNo: t.workOrderNo,
      reportType: 'execute', reportedQuantity: Number(t.planQty), quantity: Number(t.planQty),
      availableQuantity: Number(t.planQty), scrapQuantity: 0,
      actualStartTime: '2026-09-23 08:30:00', actualEndTime: T, orderHour: 0.25, reportPeople: nick, status: 'finished'
    };
    const bc = await L.api(page, '/prod/execute/execution/batchComplete', 'POST', { reportInfo }, T);
    console.log('[REP] complete => ' + bc.text.slice(0, 200));
    await sleep(1000);
    const b2 = await L.api(page, '/prod/report/batchRecord/list?pageNum=1&pageSize=10&batchNo=' + batchNo, 'GET', null, T);
    const rec = (((b2.json || {}).rows) || [])[0] || {};
    console.log('[REP] 回查: ' + JSON.stringify({ q: rec.reportQuantity, s: rec.actualStartTime, e: rec.actualEndTime, st: rec.status }));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

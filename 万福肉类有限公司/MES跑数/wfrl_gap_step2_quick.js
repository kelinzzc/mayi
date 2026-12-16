/**
 * wfrl_gap_step2_quick.js —— 试探在 MO260923002-004 上 quickReport 补报 1kg（先只读任务字段）
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-24 17:36:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const g = async (p) => (await L.api(page, p, 'GET', null, T)).json || {};
    const pt = await g('/prod/report/processTask/list?pageNum=1&pageSize=50&workOrderNo=MO260923002');
    const t004 = (pt.rows || []).find(r => r.taskNo === 'MO260923002-004');
    console.log('[任务004]', JSON.stringify(t004));

    const me = (((await L.api(page, '/system/user/getInfo', 'GET', null, T)).json || {}).data || {}).user;
    const body = {
      items: [{
        taskOrderId: t004.taskOrderId, processTaskNo: t004.taskNo, orderNo: t004.workOrderNo,
        goodQuantity: 1, defectiveQuantity: 0, defectiveReason: '', defectiveCode: '',
        reportPeople: me.nickName, reportTime: T
      }]
    };
    const r = await L.api(page, '/prod/workOrder/quickReport', 'POST', body, T);
    console.log('[quickReport]', r.status, r.text.slice(0, 240));
    await sleep(1000);
    const pt2 = await g('/prod/report/processTask/list?pageNum=1&pageSize=50&workOrderNo=MO260923002');
    const t2 = (pt2.rows || []).find(r => r.taskNo === 'MO260923002-004');
    console.log('[回查]', JSON.stringify({ st: t2.status, rep: t2.reportedQty, good: t2.goodQty, scrap: t2.scrapQty }));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

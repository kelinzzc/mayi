const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-23 09:00:00';
const TASK = 'MO260923001-004';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const variants = [
      { processTaskNo: TASK, batchNo: 'PC260923001' },
      { taskNo: TASK, batchNo: 'PC260923001' },
      { processTaskNo: TASK, batchNo: 'PC260923001', id: '2129837467698040833' },
      { taskOrderId: '2129836406933393412', batchNo: 'PC260923001' }
    ];
    for (const v of variants) {
      const d = await L.api(page, '/prod/execute/execution/deleteBatch', 'POST', v, T);
      console.log('[DEL] ' + JSON.stringify(v) + ' => ' + d.text.slice(0, 150));
      await sleep(800);
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

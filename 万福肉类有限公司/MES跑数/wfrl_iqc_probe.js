const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-22 09:00:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tangxuejiao', '123456');
    await sleep(1500);
    const lst = await L.api(page, '/management/qmInspectionTask/list?pageNum=1&pageSize=20', 'GET', null, T);
    const tk = (((lst.json || {}).rows) || [])[0] || {};
    console.log('[IQC] head: ' + JSON.stringify(tk, null, 1));
    const it = await L.api(page, '/management/qmInspectionTaskItem/list?qualityInspectionTaskNo=' + tk.qualityInspectionTaskNo, 'GET', null, T);
    console.log('[IQC] items: ' + JSON.stringify(((it.json || {}).rows || []), null, 1).slice(0, 1200));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

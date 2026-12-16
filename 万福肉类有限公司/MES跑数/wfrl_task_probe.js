const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-23 10:40:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const pt = await L.api(page, '/prod/report/processTask/list?pageNum=1&pageSize=50', 'GET', null, T);
    const rows = (((pt.json || {}).rows) || []).slice(0, 4);
    console.log('[PT] keys: ' + Object.keys(rows[0] || {}).join(','));
    console.log('[PT] ' + JSON.stringify(rows, null, 1).slice(0, 1800));
    const ex = await L.api(page, '/prod/execute/permittedProcesses', 'GET', null, T);
    console.log('[PERM] ' + JSON.stringify(ex.json, null, 1).slice(0, 600));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

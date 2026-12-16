const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-24 17:10:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const br = await L.api(page, '/prod/report/batchRecord/list?pageNum=1&pageSize=30', 'GET', null, T);
    for (const x in (((br.json || {}).rows) || [])) {
      const r = (((br.json || {}).rows) || [])[x];
      console.log('[B] ' + r.batchNo + ' wo=' + r.orderNo + ' proc=' + r.processName + ' q=' + r.reportQuantity + ' st=' + r.status + ' qc=' + r.qcStatus);
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

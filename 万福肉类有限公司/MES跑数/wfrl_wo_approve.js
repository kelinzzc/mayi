const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-23 09:44:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const wo = await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=30&salesOrderNo=XS260923001', 'GET', null, T);
    const rows = (((wo.json || {}).rows) || []);
    for (const r of rows) {
      const a = await L.api(page, '/prod/workOrder/startApproval/' + r.id, 'POST', null, T);
      console.log('[APR] ' + r.orderNo + ' startApproval => ' + a.text.slice(0, 120));
      await sleep(600);
    }
    await sleep(1000);
    const w2 = await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=30&salesOrderNo=XS260923001', 'GET', null, T);
    console.log('[WO] ' + JSON.stringify((((w2.json || {}).rows) || []).map(r => ({ no: r.orderNo, st: r.status, ap: r.approvalStatus }))));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

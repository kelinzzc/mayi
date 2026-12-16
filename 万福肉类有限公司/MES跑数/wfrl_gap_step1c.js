const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-24 17:35:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const g = async (p) => (await L.api(page, p, 'GET', null, T)).json || {};
    const wo = (await g('/prod/workOrder/page?pageNum=1&pageSize=10&orderNo=MO260923002')).rows[0];
    for (const ep of ['/prod/workOrder/withdraw?id=', '/prod/workOrder/withdrawApproval/' + wo.id]) {
      const r = await L.api(page, ep.startsWith('/prod/workOrder/withdrawApproval') ? ep : ep + wo.id, 'POST', null, T);
      console.log(ep, r.status, r.text.slice(0, 160));
    }
    const w = (await g('/prod/workOrder/page?pageNum=1&pageSize=10&orderNo=MO260923002')).rows[0];
    console.log('[最终]', w.status, w.approvalStatus, w.goodQuantity, w.scrapQuantity);
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

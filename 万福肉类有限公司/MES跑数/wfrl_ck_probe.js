const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-25 09:25:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'sikaihua', '123456');
    await sleep(1500);
    for (const ep of ['/storage/outboundOrder/detail/list', '/storage/outboundOrderDetail/list', '/storage/outboundOrder/detail']) {
      const r = await L.api(page, ep + '?pageNum=1&pageSize=60&outboundNumber=CK260925001', 'GET', null, T);
      console.log(ep + ' => ' + r.status + ' n=' + (((r.json || {}).rows) || []).length + ' ' + JSON.stringify((((r.json || {}).rows) || [])).slice(0, 500));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

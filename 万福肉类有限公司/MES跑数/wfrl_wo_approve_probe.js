const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await sleep(1500);
    const w = await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=30&salesOrderNo=XS260927001', 'GET');
    const rows = (w.json||{}).rows||[];
    for (const x of rows) console.log('BEF', JSON.stringify({no:x.orderNo, st:x.status, ap:x.approvalStatus, route:x.routeCode}));
    const one = rows[0];
    if (one) {
      const ap = await L.api(page, '/prod/workOrder/startApproval/' + one.id, 'POST', null);
      console.log('startApproval =>', ap.status, ap.text.slice(0,200));
      await sleep(1000);
      const w2 = await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=30&salesOrderNo=XS260927001', 'GET');
      for (const x of ((w2.json||{}).rows||[])) console.log('AFT', JSON.stringify({no:x.orderNo, st:x.status, ap:x.approvalStatus}));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL '+(e.stack||e.message)));

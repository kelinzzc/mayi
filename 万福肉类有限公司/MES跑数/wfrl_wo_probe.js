const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const w = await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=30', 'GET');
    for (const x of ((w.json||{}).rows||[])) {
      console.log(JSON.stringify({ no:x.orderNo, m:x.materialCode, st:x.status, so:x.salesOrderNo, src:x.sourceOrderNo, srcType:x.sourceOrderType, plan:x.planQuantity, good:x.goodQuantity, keys:Object.keys(x).join(',') }));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL '+(e.stack||e.message)));

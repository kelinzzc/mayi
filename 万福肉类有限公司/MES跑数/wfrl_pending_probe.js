const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'sikaihua', '123456');
    await sleep(1500);
    const pd = await L.api(page, '/prod/stockPendingOrder/list?pageNum=1&pageSize=50', 'GET');
    for (const x of ((pd.json||{}).rows||[])) {
      console.log(JSON.stringify({id:x.id, no:x.orderNo, m:x.materialCode, name:x.materialName, plan:x.quantity, wait:x.waitStockQuantity, in:x.inStockQuantity, st:x.status, wh:x.warehouseCode, batch:x.batchNo, keys:Object.keys(x).join(',')}));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL '+(e.stack||e.message)));

const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    for (const m of ['030','021','038']) {
      const s = await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=50&materialCode=' + m + '&tenantId=wfrl', 'GET');
      const rows = (s.json||{}).rows||[];
      const sum = rows.reduce((a,x)=>a+Number(x.availableQuantity||0),0);
      console.log(m, '可用=', Math.round(sum*100)/100, JSON.stringify(rows.map(x=>({wh:x.warehouseCode,avail:x.availableQuantity,batch:x.inboundBatchNo}))));
    }
    const io = await L.api(page, '/storage/inboundOrder/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=descending', 'GET');
    for (const x of ((io.json||{}).rows||[])) console.log('INB', JSON.stringify({no:x.inboundNumber, st:x.status, ap:x.approvalStatus, wh:x.inboundWarehouseCode, src:x.sourceNumber, type:x.inboundType}));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL '+(e.stack||e.message)));

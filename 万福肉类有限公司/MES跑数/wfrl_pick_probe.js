const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'sikaihua', '123456');
    await sleep(1500);
    for (const ck of ['CK260927001','CK260927002','CK260927003']) {
      const h = await L.api(page, '/storage/outboundOrder/list?pageNum=1&pageSize=5&outboundNumber=' + ck, 'GET');
      const head = ((h.json||{}).rows||[])[0]||{};
      const d = await L.api(page, '/storage/outboundOrderDetail/list?pageNum=1&pageSize=20&outboundNumber=' + ck, 'GET');
      console.log('===', ck, 'src=' + head.sourceNumber, 'obj=' + head.sourceObject, 'doc=' + head.sourceDocument, 'st=' + head.status, 'ap=' + head.approvalStatus);
      for (const x of ((d.json||{}).rows||[])) console.log('  DET', JSON.stringify({m:x.materialCode,name:x.materialName,qty:x.planQuantity,wait:x.waitQuantity,avail:x.availableQuantity,batch:x.outboundBatchNo,wh:x.outboundWarehouseCode,keys:Object.keys(x).join(',')}));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL '+(e.stack||e.message)));

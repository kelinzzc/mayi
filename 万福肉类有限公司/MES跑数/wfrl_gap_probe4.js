const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const g = async (p) => (await L.api(page, p, 'GET')).json || {};
    const j = (await L.api(page, '/v3/api-docs', 'GET')).json || {};
    for (const n of Object.keys(j.components.schemas)) {
      if (/^InboundOrder(Bo|DetailBo?)$/.test(n)) {
        console.log('=== ' + n);
        console.log(Object.keys(j.components.schemas[n].properties || {}).join(','));
      }
    }
    const io = await g('/storage/inboundOrder/list?pageNum=1&pageSize=10&inboundNumber=RK260924001');
    console.log('[RK001头]', JSON.stringify((io.rows || [])[0]));
    const idet = await g('/storage/inboundOrderDetail/list?pageNum=1&pageSize=20&inboundNumber=RK260924001');
    console.log('[RK001明细]', JSON.stringify((idet.rows || [])[0]));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

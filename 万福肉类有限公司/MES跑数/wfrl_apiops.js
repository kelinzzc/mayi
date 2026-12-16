/**
 * wfrl_apiops.js —— 拉取线上 /v3/api-docs，打印关键接口方法与入参引用
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const KEY = ['recover', 'workOrder/finish', 'quickReport', 'pendingOrderInbound', 'salesOrder/withdraw', 'salesOrder/batchComplete', 'execution/createBatch', 'execution/batchComplete', 'inboundOrder/addInboundOrder', 'inboundOrder/inboundStorage'];
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const r = await L.api(page, '/v3/api-docs', 'GET');
    const j = r.json || {};
    const paths = j.paths || {};
    for (const p of Object.keys(paths)) {
      if (KEY.some(k => p.includes(k))) {
        for (const m of Object.keys(paths[p])) {
          const op = paths[p][m];
          console.log(m.toUpperCase() + ' ' + p + ' body=' + (op.requestBody && op.requestBody.content && Object.keys(op.requestBody.content)[0]));
        }
      }
    }
    const sc = j.components && j.components.schemas || {};
    for (const n of Object.keys(sc)) {
      if (/WorkOrder|PendingOrder|InboundOrderBo|SalesOrderBo/i.test(n)) console.log('SCHEMA ' + n + ': ' + sc[n].properties && Object.keys(sc[n].properties).join(','));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

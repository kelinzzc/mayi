const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const KEY = ['workOrder/recover', 'workOrder/finish', 'workOrder/quickReport', 'salesOrder/withdraw', 'stockPendingOrder/pendingOrderInbound', 'execution/batchComplete'];
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const j = (await L.api(page, '/v3/api-docs', 'GET')).json || {};
    for (const p of Object.keys(j.paths)) {
      if (KEY.some(k => p.includes(k))) {
        for (const m of Object.keys(j.paths[p])) {
          const op = j.paths[p][m];
          console.log('=== ' + m.toUpperCase() + ' ' + p);
          console.log('params=' + JSON.stringify(op.parameters || []));
          const rb = op.requestBody;
          if (rb) { const ct = Object.keys(rb.content || {})[0]; console.log('bodyRef=' + (rb.content[ct] && rb.content[ct].schema && rb.content[ct].schema.$ref)); }
        }
      }
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

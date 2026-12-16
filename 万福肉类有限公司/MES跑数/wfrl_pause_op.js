const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const j = (await L.api(page, '/v3/api-docs', 'GET')).json || {};
    for (const p of Object.keys(j.paths)) {
      if (p.includes('workOrder/pause') || p.includes('workOrder/withdraw') || p.includes('workOrder/recover')) {
        for (const m of Object.keys(j.paths[p])) {
          const op = j.paths[p][m];
          console.log(m.toUpperCase() + ' ' + p + ' params=' + JSON.stringify(op.parameters || []));
        }
      }
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

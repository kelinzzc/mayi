const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const j = (await L.api(page, '/v3/api-docs', 'GET')).json || {};
    for (const n of Object.keys(j.components.schemas)) {
      if (/QuickReport|BatchComplete|ReportInfo/i.test(n)) {
        console.log('=== ' + n);
        console.log(JSON.stringify(j.components.schemas[n].properties, null, 1).slice(0, 1500));
      }
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

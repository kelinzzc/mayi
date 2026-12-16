const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(1200);
    const out = await page.evaluate(async () => {
      const t = localStorage.getItem('Admin-Token');
      const doc = await (await fetch('/prod-api/v3/api-docs', { headers: { Authorization: 'Bearer ' + t, 'factory-code': '002', clientid: 'e5cd7e4891bf95d1d19206ce24a7b32e' } })).json();
      const op = doc.paths['/prod/execute/execution/deleteBatch'];
      return op ? JSON.stringify(op, null, 1).slice(0, 1200) : 'not found';
    });
    console.log(out);
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

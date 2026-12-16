const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const fs = require('fs');
const rowsOf = r => ((r.json || {}).rows) || [];
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(1500);
    const fac = await page.evaluate(() => ({ fac: localStorage.getItem('currentFactoryCode'), tok: (localStorage.getItem('Admin-Token')||'').slice(0,12) }));
    console.log('localStorage', JSON.stringify(fac));
    const out = {};
    for (const tp of ['FACTORY', 'WAREHOUSE', 'AREA', 'LOCATION']) {
      const h = await L.api(page, '/factorymodel/equipmentHierarchy/list', 'POST', { type: tp });
      out[tp] = rowsOf(h);
      console.log('HIER ' + tp + ' n=' + rowsOf(h).length, JSON.stringify(rowsOf(h).map(x => ({ code: x.code, name: x.name, parent: x.parentCode, type: x.type }))));
    }
    fs.writeFileSync(__dirname + '/wfrl_hier.json', JSON.stringify(out, null, 1));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

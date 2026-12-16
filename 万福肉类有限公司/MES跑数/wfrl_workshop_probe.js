const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const fs = require('fs');
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(1500);
    const out = await page.evaluate(async () => {
      const t = localStorage.getItem('Admin-Token');
      const h = { Authorization: 'Bearer ' + t, 'factory-code': '002', clientid: 'e5cd7e4891bf95d1d19206ce24a7b32e' };
      const doc = await (await fetch('/prod-api/v3/api-docs', { headers: h })).json();
      const paths = Object.keys(doc.paths).filter(p => /workshop|workCenter|work_center|workcenter|team|line|section|车间|产线/i.test(p));
      const types = {};
      for (const tp of ['WORKSHOP', 'WORK_CENTER', 'LINE', 'PRODUCTION_LINE', 'SECTION', 'TEAM', 'FACTORY', 'DEPARTMENT']) {
        const r = await fetch('/prod-api/factorymodel/equipmentHierarchy/list', { method: 'POST', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({ type: tp }) });
        const j = await r.json();
        types[tp] = (j.rows || []).map(x => ({ code: x.code, name: x.name, parent: x.parentCode, type: x.type }));
      }
      return { paths, types };
    });
    fs.writeFileSync(__dirname + '/wfrl_workshop.json', JSON.stringify(out, null, 1));
    console.log('paths: ' + out.paths.join('\n'));
    console.log(JSON.stringify(out.types, null, 1));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

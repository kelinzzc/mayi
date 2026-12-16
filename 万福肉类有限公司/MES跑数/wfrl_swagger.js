const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const fs = require('fs');
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(1500);
    const out = await page.evaluate(async () => {
      const t = localStorage.getItem('Admin-Token') || '';
      const h = { Authorization: 'Bearer ' + t, 'factory-code': '002', clientid: 'e5cd7e4891bf95d1d19206ce24a7b32e' };
      const res = await fetch('/prod-api/v3/api-docs', { headers: h });
      if (!res.ok) return { st: res.status, body: (await res.text()).slice(0, 200) };
      const doc = await res.json();
      const paths = Object.keys(doc.paths || {}).filter(p => /purchase|Purchase|receiveMaterial|inbound|outbound|salesOrder|salesSchedule|workOrder|execute|qm|completed|processTask|rework/i.test(p));
      const schemas = Object.keys(doc.components && doc.components.schemas || {}).filter(n => /Purchase|SalesOrder|WorkOrder|Inbound|Outbound|Receive|Qm|Report|Batch/i.test(n));
      const schemaBody = {};
      schemas.slice(0, 80).forEach(n => {
        const sc = doc.components.schemas[n];
        schemaBody[n] = Object.keys(sc.properties || {}).map(k => k + ':' + (sc.properties[k].type || (sc.properties[k].$ref || '').split('/').pop())).join(', ');
      });
      return { st: res.status, paths, schemaBody };
    });
    fs.writeFileSync(__dirname + '/wfrl_swagger.json', JSON.stringify(out, null, 1));
    console.log('st=' + out.st, 'paths=' + (out.paths || []).length);
    console.log((out.paths || []).join('\n'));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

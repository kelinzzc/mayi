const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const fs = require('fs');
const rowsOf = r => ((r.json || {}).rows) || [];
(async () => {
  const { browser, page } = await L.launch(null, null);
  const out = {};
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(1500);

    const cand = [
      ['wh1', '/storage/warehouse/list?pageNum=1&pageSize=100'],
      ['wh2', '/storage/warehouse/tree'],
      ['wh3', '/factorymodel/warehouse/list?pageNum=1&pageSize=100'],
      ['wh4', '/stock/warehouse/list?pageNum=1&pageSize=100'],
      ['wh5', '/storage/area/list?pageNum=1&pageSize=100'],
      ['wh6', '/storage/location/list?pageNum=1&pageSize=100'],
      ['pr', '/plan/purchaseRequest/list?pageNum=1&pageSize=20'],
      ['cal', '/calendar/factoryCalendar/list?pageNum=1&pageSize=100'],
      ['team', '/calendar/teamInfo/list?pageNum=1&pageSize=100'],
      ['equip', '/equipment/equipment/list?pageNum=1&pageSize=100']
    ];
    for (const [k, p] of cand) {
      const x = await L.api(page, p, 'GET', null);
      out[k] = { st: x.status, total: (x.json || {}).total, rows: rowsOf(x).slice(0, 10) };
      console.log(k, 'st=' + x.status, 'total=' + ((x.json || {}).total), 'n=' + rowsOf(x).length);
    }

    for (const p of ['/v2/api-docs', '/v3/api-docs', '/prod-api/v3/api-docs', '/swagger-resources']) {
      const x = await L.api(page, p, 'GET', null);
      console.log('DOC ' + p + ' st=' + x.status + ' len=' + (x.text || '').length);
      if (x.status === 200 && x.text && x.text.length > 200) { out.doc = p; out.docText = x.text.slice(0, 300); break; }
    }
    fs.writeFileSync(__dirname + '/wfrl_probe3.json', JSON.stringify(out, null, 1));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

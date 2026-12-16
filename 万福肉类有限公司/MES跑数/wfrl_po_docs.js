const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const j = (await L.api(page, '/v3/api-docs', 'GET')).json || {};
    const sc = j.components && j.components.schemas || {};
    for (const p of Object.keys(j.paths)) {
      if (/purchaseOrder\//.test(p) && /submit|audit|Approval|complete|saveAll|arrival/.test(p)) {
        for (const m of Object.keys(j.paths[p])) {
          const op = j.paths[p][m];
          let body = null;
          const rb = op.requestBody;
          if (rb) { const ct = Object.keys(rb.content || {})[0]; body = rb.content[ct] && rb.content[ct].schema && (rb.content[ct].schema.$ref || rb.content[ct].schema.type); }
          console.log(m.toUpperCase(), p, 'body=' + body);
        }
      }
    }
    for (const n of Object.keys(sc)) if (/PurchaseOrder/.test(n)) console.log('SCHEMA', n, Object.keys(sc[n].properties || {}).join(','));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

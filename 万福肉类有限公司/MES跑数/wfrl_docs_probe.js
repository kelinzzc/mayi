/**
 * wfrl_docs_probe.js —— 抓万福 /v3/api-docs，枚举异常/调拨/盘点/完工待入库接口与入参 schema（只读）
 * 输出：wfrl_docs_aux.json
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const fs = require('fs');
const sleep = L.sleep;

const KEY = /errorOrder|allocateOrder|stockTakeOrder|stockPendingOrder|reportError|errorTypes/i;

(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const j = (await L.api(page, '/v3/api-docs', 'GET')).json || {};
    const schemas = (j.components && j.components.schemas) || {};
    const resolve = (ref) => {
      if (!ref) return null;
      const n = ref.split('/').pop();
      const sc = schemas[n];
      if (!sc) return { name: n, props: null };
      return { name: n, props: Object.keys(sc.properties || {}).map(k => {
        const p = sc.properties[k];
        return k + ':' + (p.type || (p.$ref || '').split('/').pop() || (p.items && p.items.$ref ? 'array<' + p.items.$ref.split('/').pop() + '>' : ''));
      }) };
    };
    const out = { paths: {}, schemas: {} };
    for (const p of Object.keys(j.paths || {})) {
      if (!KEY.test(p)) continue;
      for (const m of Object.keys(j.paths[p])) {
        const op = j.paths[p][m];
        const rb = op.requestBody;
        let bodyRef = null;
        if (rb) { const ct = Object.keys(rb.content || {})[0]; bodyRef = rb.content[ct] && rb.content[ct].schema && (rb.content[ct].schema.$ref || (rb.content[ct].schema.type === 'array' ? 'array<' + (rb.content[ct].schema.items && rb.content[ct].schema.items.$ref || '').split('/').pop() + '>' : rb.content[ct].schema.type)); }
        out.paths[p] = out.paths[p] || {};
        out.paths[p][m] = { summary: op.summary || '', bodyRef, params: (op.parameters || []).map(x => ({ name: x.name, in: x.in, required: x.required })) };
        if (bodyRef && typeof bodyRef === 'string' && bodyRef.startsWith('#/')) {
          const r = resolve(bodyRef); out.schemas[r.name] = r.props;
        }
      }
    }
    fs.writeFileSync(__dirname + '/wfrl_docs_aux.json', JSON.stringify(out, null, 1), 'utf8');
    for (const p of Object.keys(out.paths).sort()) {
      for (const m of Object.keys(out.paths[p])) {
        const o = out.paths[p][m];
        console.log(m.toUpperCase().padEnd(6) + ' ' + p + '  body=' + (o.bodyRef || '-') + (o.summary ? '  // ' + o.summary : ''));
      }
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

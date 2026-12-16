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
      const doc = await (await fetch('/prod-api/v3/api-docs', { headers: h })).json();
      const wantPaths = ['/plan/purchaseRequest/saveAll','/plan/purchaseRequest/createPurchaseOrder','/plan/purchaseRequest/preparePurchaseOrder','/plan/purchaseRequest/submit','/plan/purchaseOrder/saveAll','/plan/purchaseOrder/arrival','/plan/salesOrder/saveAll','/plan/salesSchedule/previewWorkOrders','/plan/salesSchedule/save','/prod/workOrder/release','/prod/workOrder/pick/save'];
      const ops = {};
      wantPaths.forEach(p => {
        const item = doc.paths[p];
        if (!item) { ops[p] = 'NOT FOUND'; return; }
        ops[p] = {};
        Object.keys(item).forEach(m => {
          const op = item[m];
          const rb = op.requestBody && op.requestBody.content && op.requestBody.content['application/json'];
          ops[p][m] = { params: (op.parameters||[]).map(x=>x.name), bodyRef: rb && rb.schema && (rb.schema.$ref || rb.schema.items && rb.schema.items.$ref) };
        });
      });
      const schemas = {};
      Object.keys(doc.components.schemas).filter(n=>/PurchaseRequest|PurchaseOrder|SalesOrder|WorkOrder|Arrival|InboundOrder|OutboundOrder/i.test(n)).forEach(n=>{
        const sc = doc.components.schemas[n];
        schemas[n] = {};
        Object.entries(sc.properties||{}).forEach(([k,v])=>{
          schemas[n][k] = v.type || (v.$ref||'').split('/').pop() || (v.items&&(v.items.$ref||v.items.type)) || '';
        });
      });
      return { ops, schemas };
    });
    fs.writeFileSync(__dirname + '/wfrl_schema_ops.json', JSON.stringify(out, null, 1));
    console.log('ops:\n' + JSON.stringify(out.ops, null, 1).slice(0, 2500));
    console.log('\nschema names: ' + Object.keys(out.schemas).join(', '));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

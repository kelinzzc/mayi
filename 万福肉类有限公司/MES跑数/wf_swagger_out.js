const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'admin', null); await L.sleep(500);
  const sw = await L.api(page, '/v3/api-docs', 'GET');
  const op = sw.json.paths['/storage/allocateOrder/outboundAllocateStorage'].post;
  console.log('summary:', op.summary);
  const ref = op.requestBody.content['application/json'].schema.$ref;
  const name = ref.split('/').pop();
  const sch = sw.json.components.schemas[name];
  console.log('schema props:', Object.keys(sch.properties).join(', '));
  // 找明细嵌套 schema
  for (const [k, v] of Object.entries(sch.properties)) {
    if (v.type === 'array' && v.items && v.items.$ref) {
      const dn = v.items.$ref.split('/').pop();
      console.log('\n明细 ' + k + ' -> ' + dn + ' 字段:');
      console.log(Object.keys(sw.json.components.schemas[dn].properties).join(', '));
    }
  }
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'admin', null); await L.sleep(600);
  const sw = await L.api(page, '/v3/api-docs', 'GET');
  const paths = sw.json.paths;
  for (const p of ['/storage/allocateOrder/quickInbound', '/storage/allocateOrder/inboundAllocateStorage', '/storage/allocateOrder/updateAllocateOrder']) {
    const op = paths[p] && (paths[p].post || paths[p].put);
    console.log('\n=== ' + p);
    if (op && op.requestBody) console.log(JSON.stringify(op.requestBody.content).slice(0, 800));
  }
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

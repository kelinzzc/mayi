const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'admin', null); await L.sleep(600);
  const sw = await L.api(page, '/v3/api-docs', 'GET');
  const sch = sw.json.components.schemas;
  for (const n of ['AllocateOrder', 'AllocateOrderDetail']) {
    console.log('\n=== ' + n);
    console.log(JSON.stringify(sch[n].properties, null, 1).slice(0, 1500));
  }
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

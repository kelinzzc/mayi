const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'admin', null); await L.sleep(800);
  const el = W.rowsOf(await L.api(page, '/error/errorOrder/list?pageNum=1&pageSize=5&orderByColumn=createTime&isAsc=descending'));
  const one = el[0];
  console.log('LIST ROW: ' + JSON.stringify(one, null, 1));
  const det = await L.api(page, '/error/errorOrder/' + one.id, 'GET');
  console.log('\nDETAIL: ' + JSON.stringify(det.json && det.json.data, null, 1));
  const et = await L.api(page, '/prod/execute/execution/errorTypes', 'GET');
  console.log('\nERROR TYPES: ' + JSON.stringify(W.rowsOf(et), null, 1));
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'wh', null); await L.sleep(600);
  const al = W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=50&allocateNumber=DB261130001'));
  const h = al[0];
  console.log('HEAD: ' + JSON.stringify(h, null, 1));
  const dl = W.rowsOf(await L.api(page, '/storage/allocateOrderDetail/list?pageNum=1&pageSize=50&allocateOrderId=' + h.id));
  console.log('\nDETAIL n=' + dl.length);
  dl.forEach(d => console.log('  D: ' + JSON.stringify(d, null, 1)));
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'wh', null);
  const dl = W.rowsOf(await L.api(page, '/prod/report/returnOrder/detailList?pageNum=1&pageSize=50&returnOrderNo=RK260923001', 'GET'));
  console.log(JSON.stringify(dl, null, 1).slice(0, 1800));
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

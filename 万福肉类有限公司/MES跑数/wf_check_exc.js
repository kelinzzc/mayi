const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'admin', null); await L.sleep(600);
  const el = W.rowsOf(await L.api(page, '/error/errorOrder/list?pageNum=1&pageSize=200&orderNo=MO260923001'));
  el.forEach(x => console.log(JSON.stringify({ no: x.errorOrderNo, wo: x.orderNo, st: x.status, issue: x.errorIssue, rep: x.reporterName, repT: x.reporterTime, han: x.handlerName, hanT: x.handlingTime, reason: x.errorReason, measure: x.handlingMeasure })));
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

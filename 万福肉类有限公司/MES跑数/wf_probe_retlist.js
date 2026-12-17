const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'prod', null);
  const ex = W.rowsOf(await L.api(page, '/prod/report/returnOrder/list?pageNum=1&pageSize=200', 'GET'));
  console.log('退料单 ' + ex.length + ' 张');
  ex.forEach(x => console.log('  ' + (x.returnOrderNo || x.inboundNumber) + ' 工单=' + x.workOrderNo + ' 状态=' + x.status + ' 物料=' + x.materialCode + ' 数量=' + x.returnQuantity));
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

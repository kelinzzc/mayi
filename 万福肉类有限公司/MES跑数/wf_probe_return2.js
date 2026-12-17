const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'prod', null);
  const wo = W.rowsOf(await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=300', 'GET'));
  console.log('工单 ' + wo.length + ' 张；首单 ' + wo[0].orderNo + ' 状态=' + wo[0].status);
  const w = wo[0];
  const sel = await L.api(page, '/prod/workOrder/return/selectableLines?workOrderNo=' + w.orderNo, 'GET');
  console.log('raw:', sel.text.slice(0, 1200));
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'wh', null);
  const al = await W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=200', 'GET'));
  for (const a of al) {
    console.log('\n表头 ' + a.allocateNumber + ' id=' + a.id + ' 状态=' + a.status);
    const d = await W.rowsOf(await L.api(page, '/storage/allocateOrderDetail/list?pageNum=1&pageSize=20&allocateOrderId=' + a.id, 'GET'));
    d.forEach(x => console.log('  明细 id=' + x.id + ' 归属单号=' + x.allocateNumber + ' ' + x.materialCode + ' 计划=' + x.planAllocateQuantity + ' 待出=' + x.waitOutQuantity + ' 待入=' + x.waitInQuantity + ' 出=' + x.outQuantity + ' 入=' + x.inQuantity + ' 状态=' + x.allocateStatus));
  }
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

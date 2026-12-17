const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'wh', null);
  const al = await W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=200', 'GET'));
  for (const a of al) {
    const d = await W.rowsOf(await L.api(page, '/storage/allocateOrderDetail/list?pageNum=1&pageSize=20&allocateOrderId=' + a.id, 'GET'));
    console.log('\n' + a.allocateNumber + ' 表头状态=' + a.status + ' 出=' + a.outQuantitySum + ' 入=' + a.inQuantitySum);
    d.forEach(x => console.log('  明细 ' + x.materialCode + ' 计划=' + x.planAllocateQuantity + ' 待出=' + x.waitOutQuantity + ' 待入=' + x.waitInQuantity + ' 出量=' + x.outQuantity + ' 入量=' + x.inQuantity + ' 明细状态=' + x.allocateStatus + ' 源库位=' + x.reservoirCode + '/' + x.locationCode));
  }
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

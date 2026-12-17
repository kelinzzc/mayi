const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'admin', null);

  // 异常
  const ex = W.rowsOf(await L.api(page, '/error/errorOrder/list?pageNum=1&pageSize=200', 'GET'));
  const exClosed = ex.filter(x => x.status === 'closed').length;
  console.log('【异常工单】共 ' + ex.length + ' 张，closed ' + exClosed + '，其他 ' + (ex.length - exClosed));
  ex.forEach(x => console.log('  ' + x.errorOrderNo + ' 工单=' + x.orderNo + ' 状态=' + x.status));

  // 调拨
  const al = W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=200', 'GET'));
  console.log('\n【调拨单】共 ' + al.length + ' 张');
  al.forEach(a => console.log('  ' + a.allocateNumber + ' ' + a.sourceWarehouseCode + '->' + a.targetWarehouseCode + ' 状态=' + a.status + ' 出=' + a.outQuantitySum + ' 入=' + a.inQuantitySum + ' 备注=' + (a.remark || '')));

  // 盘点
  const tl = W.rowsOf(await L.api(page, '/storage/stockTakeOrder/list?pageNum=1&pageSize=200', 'GET'));
  console.log('\n【盘点单】共 ' + tl.length + ' 张');
  tl.forEach(t => console.log('  ' + t.stockTakeNumber + ' 仓库=' + t.warehouseCode + ' 状态=' + t.status + ' 建=' + t.createTime));

  // 退料
  const rt = W.rowsOf(await L.api(page, '/prod/report/returnOrder/list?pageNum=1&pageSize=200', 'GET'));
  const rtDone = rt.filter(x => x.status === 'completed_received').length;
  console.log('\n【退料单】共 ' + rt.length + ' 张，闭环 ' + rtDone);
  rt.forEach(x => console.log('  ' + x.returnOrderNo + ' 工单=' + x.workOrderNo + ' 状态=' + x.status));

  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

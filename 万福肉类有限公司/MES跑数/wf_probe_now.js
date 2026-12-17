const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'wh', null);
  for (const wh of ['003', '004']) {
    const sk = await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=200&warehouseCode=' + wh + '&tenantId=' + W.CONST.tenant, 'GET');
    const rows = W.rowsOf(sk);
    console.log('\n== 仓库 ' + wh + ' 库存 ' + rows.length + ' 行');
    rows.forEach(r => console.log('  ' + r.materialCode + ' ' + r.materialName + ' 批次=' + (r.batchNo || '') + ' 可用=' + r.availableQuantity + ' 现存量=' + r.quantity));
  }
  const al = await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=200', 'GET');
  console.log('\n== 调拨单 ' + W.rowsOf(al).length + ' 张');
  W.rowsOf(al).forEach(a => console.log('  ' + a.allocateNumber + ' ' + a.sourceWarehouseCode + '->' + a.targetWarehouseCode + ' 状态=' + a.status + ' 出=' + a.outQuantitySum + ' 入=' + a.inQuantitySum + ' 备注=' + (a.remark || '')));
  const tl = await L.api(page, '/storage/stockTakeOrder/list?pageNum=1&pageSize=200', 'GET');
  console.log('\n== 盘点单 ' + W.rowsOf(tl).length + ' 张');
  W.rowsOf(tl).forEach(t => console.log('  ' + t.stockTakeNumber + ' 仓库=' + t.warehouseCode + ' 状态=' + t.status + ' 建=' + t.createTime));
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

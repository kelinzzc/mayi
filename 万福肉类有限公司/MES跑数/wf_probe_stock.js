const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'wh', null);
  await L.sleep(800);

  const al = W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=200'));
  for (const h of al) {
    console.log('调拨 ' + h.allocateNumber + ' st=' + h.status + ' 出=' + h.outQuantitySum + ' 入=' + h.inQuantitySum + ' 源=' + h.sourceWarehouseCode + ' 目=' + h.targetWarehouseCode + ' date=' + h.createTime);
    const dl = W.rowsOf(await L.api(page, '/storage/allocateOrderDetail/list?pageNum=1&pageSize=50&allocateOrderId=' + h.id));
    for (const d of dl) {
      console.log('   行 ' + JSON.stringify({ mat: d.materialCode, name: d.materialName, plan: d.planAllocateQuantity, waitOut: d.waitOutQuantity, waitIn: d.waitInQuantity, in: d.inQuantity, batch: d.inboundBatchNo }));
    }
  }

  for (const wh of [['原料库', '004'], ['成品库', '003']]) {
    const sk = W.rowsOf(await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=200&warehouseCode=' + wh[1] + '&tenantId=' + W.CONST.tenant));
    const avail = sk.filter(r => Number(r.availableQuantity) > 0);
    console.log('\n' + wh[0] + ' 可用库存=' + avail.length);
    avail.slice(0, 30).forEach(r => console.log('  ' + r.materialCode + ' ' + r.materialName + ' 可用=' + r.availableQuantity + ' 批次=' + r.receiveBatchNo));
  }
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'wh', null);
  const ex = W.rowsOf(await L.api(page, '/prod/report/returnOrder/list?pageNum=1&pageSize=200', 'GET'));
  for (const o of ex.slice(0, 3)) {
    const dl = W.rowsOf(await L.api(page, '/prod/report/returnOrder/detailList?pageNum=1&pageSize=50&returnOrderNo=' + o.returnOrderNo, 'GET'));
    console.log('\n' + o.returnOrderNo + ' 工单=' + o.workOrderNo + ' 明细 ' + dl.length + ' 行');
    dl.forEach(d => console.log('  ' + d.materialCode + ' ' + d.materialName + ' 退=' + (d.returnQuantity || d.returnQty) + ' 批次=' + (d.batchNo || d.inBatchNo) + ' 库=' + d.warehouseCode));
  }
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

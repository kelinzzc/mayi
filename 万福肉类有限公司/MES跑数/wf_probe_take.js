const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'wh', null);
  const tl = W.rowsOf(await L.api(page, '/storage/stockTakeOrder/list?pageNum=1&pageSize=200', 'GET'));
  for (const t of tl) {
    const dl = W.rowsOf(await L.api(page, '/storage/stockTakeOrderDetail/list?pageNum=1&pageSize=200&stockTakeNumber=' + t.stockTakeNumber, 'GET'));
    const diff = dl.map(d => ({ m: d.materialCode, book: d.availableQuantity, take: d.stockTakeQuantity, diff: d.differenceQuantity || d.diffQuantity }));
    const sumDiff = diff.reduce((a, b) => a + Number(b.diff || 0), 0);
    console.log('\n' + t.stockTakeNumber + ' 仓库=' + t.warehouseCode + ' 状态=' + t.status + ' 行数=' + dl.length + ' 差异合计=' + sumDiff);
    diff.forEach(d => console.log('  ' + d.m + ' 账=' + d.book + ' 实=' + d.take + ' 差=' + d.diff));
  }
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

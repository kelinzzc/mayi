const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'wh', null);
  const sk = await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=200&warehouseCode=004&materialCode=008&tenantId=' + W.CONST.tenant, 'GET');
  W.rowsOf(sk).forEach(r => console.log('id=' + r.id + ' 批次=' + r.receiveBatchNo + ' 可用=' + r.availableQuantity + ' 库位=' + r.reservoirCode + '/' + r.locationCode + ' 来源=' + r.sourceOrderNo));
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

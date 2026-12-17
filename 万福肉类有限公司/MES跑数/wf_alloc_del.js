const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'wh', null);
  const APPLY = process.argv.includes('--apply');
  const HEAD = '2133381455767973890', DET = '2133381455751196673';
  // 快照
  for (const wh of ['003', '004']) {
    const sk = W.rowsOf(await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=200&warehouseCode=' + wh + '&tenantId=' + W.CONST.tenant, 'GET'));
    console.log('删除前 仓库' + wh + ': ' + sk.map(r => r.materialCode + '=' + r.availableQuantity + '(来源' + r.sourceOrderNo + ')').join(', '));
  }
  if (!APPLY) { console.log('dry-run，未删除'); await browser.close(); return; }
  const r = await W.apiCall(page, '/storage/allocateOrder/' + HEAD, 'DELETE', null, '2026-09-30 16:05:00', { allowFail: true });
  console.log('DELETE 表头 =>', r.text.slice(0, 220));
  await L.sleep(1000);
  const al = W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=200', 'GET'));
  console.log('剩余调拨单: ' + al.map(a => a.allocateNumber + '/' + a.status).join(', '));
  for (const wh of ['003', '004']) {
    const sk = W.rowsOf(await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=200&warehouseCode=' + wh + '&tenantId=' + W.CONST.tenant, 'GET'));
    console.log('删除后 仓库' + wh + ': ' + sk.map(r => r.materialCode + '=' + r.availableQuantity + '(来源' + r.sourceOrderNo + ')').join(', '));
  }
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

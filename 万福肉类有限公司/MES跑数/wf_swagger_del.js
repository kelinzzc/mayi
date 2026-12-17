const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'admin', null); await L.sleep(500);
  const sw = await L.api(page, '/v3/api-docs', 'GET');
  for (const [p, ops] of Object.entries(sw.json.paths)) {
    if (p.includes('allocateOrder') && ops.delete) {
      console.log('DELETE', p, JSON.stringify(ops.delete.parameters || []).slice(0, 300));
    }
  }
  // 库存明细字段探测：看一条 StockDetail 全字段
  const sk = await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=3&warehouseCode=003&tenantId=' + W.CONST.tenant, 'GET');
  console.log('\nStockDetail 字段:');
  console.log(JSON.stringify(W.rowsOf(sk)[0], null, 1).slice(0, 1200));
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

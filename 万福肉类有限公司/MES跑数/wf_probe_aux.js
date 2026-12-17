const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  const me = await W.loginRole(page, 'admin', null);
  await L.sleep(800);

  // 工单清单
  const wo = await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=300', 'GET');
  const woRows = W.rowsOf(wo);
  console.log('工单数=' + woRows.length);
  const byMonth = {};
  woRows.forEach(w => {
    const m = (w.planStartTime || w.createTime || '').slice(0, 7);
    (byMonth[m] = byMonth[m] || []).push(w);
  });
  Object.keys(byMonth).sort().forEach(m => {
    console.log('\n=== ' + m + ' (' + byMonth[m].length + ')');
    byMonth[m].forEach(w => console.log('  ' + w.orderNo + ' ' + (w.materialCode || '') + ' ' + (w.materialName || '') + ' 计划=' + w.planQuantity + ' 合格=' + (w.goodQuantity || 0) + ' 状态=' + w.status + ' 计划=' + w.planStartTime + '~' + w.planEndTime));
  });

  // 已有辅助单据
  const aux = [
    ['异常', '/error/errorOrder/list?pageNum=1&pageSize=200'],
    ['调拨', '/storage/allocateOrder/list?pageNum=1&pageSize=200'],
    ['盘点', '/storage/stockTakeOrder/list?pageNum=1&pageSize=200']
  ];
  for (const [name, path] of aux) {
    const r = await L.api(page, path, 'GET');
    const rows = W.rowsOf(r);
    console.log('\n' + name + '=' + rows.length);
    rows.slice(0, 30).forEach(x => console.log('  ' + JSON.stringify({ no: x.errorOrderNo || x.allocateNumber || x.stockTakeNumber, st: x.status, date: x.createTime, wo: x.orderNo || x.productionOrder })));
  }
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

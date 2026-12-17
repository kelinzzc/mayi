const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'wh', null);
  const ol = await L.api(page, '/storage/outboundOrder/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=descending', 'GET');
  const rows = W.rowsOf(ol);
  console.log('出库单 ' + rows.length + ' 张');
  rows.slice(0, 8).forEach(o => console.log(JSON.stringify({ no: o.outboundNumber, type: o.outboundType, typeName: o.outboundTypeName, wh: o.warehouseCode, status: o.status, source: o.sourceNumber, qty: o.totalQuantity })));
  if (rows[0]) console.log('\n首行全字段:\n' + JSON.stringify(rows[0], null, 1).slice(0, 1500));
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

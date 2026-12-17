const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'prod', null);
  const wo = W.rowsOf(await L.api(page, '/prod/workOrder/page?pageNum=1&pageSize=300', 'GET'));
  console.log('工单 ' + wo.length + ' 张');
  let withRet = 0;
  for (const w of wo) {
    const sel = W.rowsOf(await L.api(page, '/prod/workOrder/return/selectableLines?workOrderNo=' + w.orderNo, 'GET'));
    const ret = sel.filter(x => Number(x.canReturnQty || 0) > 0);
    if (ret.length) {
      withRet++;
      console.log('\n' + w.orderNo + ' 状态=' + w.status);
      ret.forEach(x => console.log('   ' + x.materialCode + ' ' + x.materialName + ' 可退=' + x.canReturnQty + ' 已退=' + x.returnedQty + ' 批次=' + x.inBatchNo + ' 库=' + x.warehouseCode));
    }
    await L.sleep(100);
  }
  console.log('\n含可退余额工单 ' + withRet + ' 张');
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

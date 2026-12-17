const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'prod', null);
  const wo = 'MO260923001';
  const sel = W.rowsOf(await L.api(page, '/prod/workOrder/return/selectableLines?workOrderNo=' + wo, 'GET'));
  console.log('=== selectableLines 包材行');
  sel.filter(x => ['004','008','001'].includes(x.materialCode)).forEach(x => console.log(JSON.stringify(x)));
  for (const mat of ['004','008','001']) {
    const pb = await L.api(page, '/prod/workOrder/return/pickBatches?workOrderNo=' + wo + '&materialCode=' + mat, 'GET');
    console.log('\n=== pickBatches ' + mat + ': ' + pb.text.slice(0, 400));
  }
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

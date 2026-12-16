const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'chaichenghai', '123456');
    await sleep(1500);
    const sol = await L.api(page, '/plan/salesOrder/list?pageNum=1&pageSize=5&salesOrderNo=XS260927001', 'GET');
    const so = ((sol.json||{}).rows||[])[0]||{};
    console.log(JSON.stringify(so, null, 1).slice(0, 2000));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL '+(e.stack||e.message)));

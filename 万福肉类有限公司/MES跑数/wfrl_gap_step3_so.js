/**
 * wfrl_gap_step3_so.js —— 试撤回 XS260923001（观察是否回到可发货状态），随后回读
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-25 09:42:00';
const SO = 'XS260923001';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'chaichenghai', '123456');
    await sleep(1500);
    const g = async (p) => (await L.api(page, p, 'GET', null, T)).json || {};
    const sol = await g('/plan/salesOrder/list?pageNum=1&pageSize=5&salesOrderNo=' + SO);
    const so = (sol.rows || [])[0];
    console.log('[撤回前]', JSON.stringify({ st: so.status, ap: so.approvalStatus, ship: so.totalShipQty, und: so.undeliveredQty }));
    const r = await L.api(page, '/plan/salesOrder/withdraw/' + so.id, 'POST', null, T);
    console.log('[withdraw]', r.status, r.text.slice(0, 160));
    await sleep(1000);
    const s2 = (await g('/plan/salesOrder/list?pageNum=1&pageSize=5&salesOrderNo=' + SO)).rows[0];
    console.log('[撤回后]', JSON.stringify({ st: s2.status, ap: s2.approvalStatus, ship: s2.totalShipQty, und: s2.undeliveredQty }));
    const init = await g('/plan/salesOrder/' + so.id + '/delivery/init');
    console.log('[init]', JSON.stringify(init.data || init).toString().slice(0, 400));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

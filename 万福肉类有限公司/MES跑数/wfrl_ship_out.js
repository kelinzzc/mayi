/**
 * wfrl_ship_out.js —— 仓储执行发货出库（成品库 003）
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-25 09:20:00';
const CK = 'CK260925001';
const n4 = v => Math.round(Number(v || 0) * 10000) / 10000;
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'sikaihua', '123456');
    await sleep(1500);
    const list = await L.api(page, '/storage/outboundOrder/list?pageNum=1&pageSize=10&outboundNumber=' + CK, 'GET', null, T);
    const head = (((list.json || {}).rows) || [])[0];
    console.log('[OUT] ' + CK + ' ' + JSON.stringify({ st: head.status, ap: head.approvalStatus, wh: head.outboundWarehouseCode }));
    if (!['no_approval', 'approved', 'finish'].includes(head.approvalStatus)) {
      const ap = await L.api(page, '/storage/outboundOrder/startApproval/' + head.id, 'POST', null, T);
      console.log('[OUT] 审批 => ' + ap.status); await sleep(1000);
    }
    for (let guard = 0; guard < 15; guard++) {
      const dl = await L.api(page, '/storage/outboundOrderDetail/list?pageNum=1&pageSize=60&outboundNumber=' + CK, 'GET', null, T);
      const row = ((((dl.json || {}).rows) || []).find(x => Number(x.waitQuantity) > 0));
      if (!row) break;
      const need = n4(row.waitQuantity);
      const sk = await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=100&materialCode=' + row.materialCode + '&warehouseCode=003&tenantId=wfrl', 'GET', null, T);
      const stock = (((sk.json || {}).rows) || []).filter(r => Number(r.availableQuantity) > 0);
      if (!stock.length) { console.log('[OUT] ' + row.materialCode + ' 无可用库存，余 ' + need); break; }
      const s = stock[0];
      const take = Math.min(n4(s.availableQuantity), need);
      const body = Object.assign({}, row, { inputQuantity: take, stockDetailList: [Object.assign({}, s, { inputQuantity: take })] });
      const r = await L.api(page, '/storage/outboundOrder/outboundStorage', 'POST', body, T);
      console.log('[OUT] ' + row.materialCode + ' 出 ' + take + ' => ' + r.status + ' ' + (r.status !== 200 ? r.text.slice(0, 80) : ''));
      await sleep(800);
    }
    const after = await L.api(page, '/storage/outboundOrderDetail/list?pageNum=1&pageSize=60&outboundNumber=' + CK, 'GET', null, T);
    console.log('[OUT] 明细: ' + JSON.stringify((((after.json || {}).rows) || []).map(x => ({ m: x.materialCode, plan: x.planQuantity, act: x.actualQuantity, wait: x.waitQuantity }))));
    const h2 = await L.api(page, '/storage/outboundOrder/list?pageNum=1&pageSize=10&outboundNumber=' + CK, 'GET', null, T);
    console.log('[OUT] 状态: ' + JSON.stringify((((h2.json || {}).rows) || []).map(x => ({ st: x.status, ap: x.approvalStatus }))));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

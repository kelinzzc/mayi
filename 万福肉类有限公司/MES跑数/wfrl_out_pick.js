/**
 * wfrl_out_pick.js —— 领料出库执行：审批 + 逐行 outboundStorage（原料库）
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-23 10:25:00';
const n4 = v => Math.round(Number(v || 0) * 10000) / 10000;
const CKs = ['CK260923003', 'CK260923002', 'CK260923001']; // 对应 MO001/002/003

(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'sikaihua', '123456');
    await sleep(1500);
    for (const ck of CKs) {
      const list = await L.api(page, '/storage/outboundOrder/list?pageNum=1&pageSize=10&outboundNumber=' + ck, 'GET', null, T);
      const head = (((list.json || {}).rows) || [])[0];
      if (!head) { console.log('[OUT] ' + ck + ' 不存在'); continue; }
      console.log('[OUT] ' + ck + ' 头: ' + JSON.stringify({ st: head.status, ap: head.approvalStatus, wh: head.outboundWarehouseCode, wo: head.workOrderNo }));
      if (!['no_approval', 'approved', 'finish'].includes(head.approvalStatus)) {
        const ap = await L.api(page, '/storage/outboundOrder/startApproval/' + head.id, 'POST', null, T);
        console.log('[OUT] 审批 => ' + ap.text.slice(0, 100));
        await sleep(800);
      }
      for (let g = 0; g < 15; g++) {
        const dl = await L.api(page, '/storage/outboundOrderDetail/list?pageNum=1&pageSize=60&outboundNumber=' + ck, 'GET', null, T);
        const row = (((dl.json || {}).rows) || []).find(x => Number(x.waitQuantity) > 0);
        if (!row) break;
        const need = n4(row.waitQuantity);
        const sk = await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=100&materialCode=' + row.materialCode + '&warehouseCode=004&tenantId=wfrl', 'GET', null, T);
        const stock = (((sk.json || {}).rows) || []).filter(r => Number(r.availableQuantity) > 0);
        if (!stock.length) { console.log('[OUT] ' + row.materialCode + ' 无可用库存'); break; }
        const s = stock[0];
        const take = Math.min(n4(s.availableQuantity), need);
        const body = Object.assign({}, row, { inputQuantity: take, stockDetailList: [Object.assign({}, s, { inputQuantity: take })] });
        const r = await L.api(page, '/storage/outboundOrder/outboundStorage', 'POST', body, T);
        console.log('[OUT] ' + row.materialCode + ' 出 ' + take + ' => ' + r.status + ' ' + r.text.slice(0, 80));
        await sleep(800);
      }
      const after = await L.api(page, '/storage/outboundOrderDetail/list?pageNum=1&pageSize=60&outboundNumber=' + ck, 'GET', null, T);
      console.log('[OUT] 明细: ' + JSON.stringify((((after.json || {}).rows) || []).map(x => ({ m: x.materialCode, plan: x.planQuantity, act: x.actualQuantity, wait: x.waitQuantity }))));
    }
    for (const m of ['011', '004', '008', '001']) {
      const s = await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=50&materialCode=' + m + '&tenantId=wfrl', 'GET', null, T);
      const sum = (((s.json || {}).rows) || []).reduce((a, x) => a + Number(x.availableQuantity || 0), 0);
      console.log('[STOCK] ' + m + ' 余=' + Math.round(sum * 100) / 100);
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

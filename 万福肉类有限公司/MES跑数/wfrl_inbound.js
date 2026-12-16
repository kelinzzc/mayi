/**
 * wfrl_inbound.js —— 采购入库：审批 → 入库执行（原料库 004 / 库区 010 / 库位 011）
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-22 09:30:00';
const RK = 'RK260922001';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'sikaihua', '123456');
    await sleep(1500);
    const io = await L.api(page, '/storage/inboundOrder/list?pageNum=1&pageSize=10&inboundNumber=' + RK, 'GET', null, T);
    const h = (((io.json || {}).rows) || [])[0] || {};
    console.log('[INB] 头: ' + JSON.stringify({ no: h.inboundNumber, st: h.status, ap: h.approvalStatus, wh: h.inboundWarehouseCode }));
    if (!['no_approval', 'approved', 'finish'].includes(h.approvalStatus)) {
      const ap = await L.api(page, '/storage/inboundOrder/startApproval/' + h.id, 'POST', null, T);
      console.log('[INB] 审批 => ' + ap.text.slice(0, 120));
      await sleep(1000);
    }
    const dl = await L.api(page, '/storage/inboundOrderDetail/list?pageNum=1&pageSize=20&inboundNumber=' + RK, 'GET', null, T);
    const rkd = (((dl.json || {}).rows) || []).map(d => Object.assign({}, d, {
      inputQuantity: Number(d.pendInventoryQuantity || d.pendQuantity || d.planQuantity),
      pendInventoryQuantity: Number(d.pendInventoryQuantity || d.pendQuantity || d.planQuantity),
      inboundBatchNo: d.materialCode + T.slice(2, 4) + T.slice(5, 7) + T.slice(8, 10) + '01',
      reservoirCode: '010', reservoirName: '原料库区', locationCode: '011', locationName: '原料库位',
      productionDate: T.slice(0, 10)
    }));
    console.log('[INB] 明细: ' + JSON.stringify(rkd.map(x => ({ m: x.materialCode, in: x.inputQuantity, pend: x.pendInventoryQuantity }))));
    const l2 = await L.api(page, '/storage/inboundOrder/list?pageNum=1&pageSize=10&inboundNumber=' + RK, 'GET', null, T);
    const h2 = (((l2.json || {}).rows) || [])[0] || {};
    const ib = await L.api(page, '/storage/inboundOrder/inboundStorage', 'POST', Object.assign({}, h2, { inboundOrderDetailList: rkd }), T);
    console.log('[INB] 入库 => ' + ib.text.slice(0, 250));
    await sleep(1500);
    for (const m of ['011', '004', '008', '001']) {
      const s = await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=50&materialCode=' + m + '&tenantId=wfrl', 'GET', null, T);
      const sum = (((s.json || {}).rows) || []).reduce((a, x) => a + Number(x.availableQuantity || 0), 0);
      console.log('[STOCK] ' + m + ' 可用=' + Math.round(sum * 100) / 100);
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

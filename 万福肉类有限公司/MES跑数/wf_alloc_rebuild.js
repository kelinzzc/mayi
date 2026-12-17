/**
 * wf_alloc_rebuild.js —— 补建 09-30 月末调拨（原料库004 -> 成品库003，白膜5），三段式闭环
 * 建单后按 remark 精确匹配定位，避免 list[0] 误取历史单。
 */
const W = require('./wfrl_chain_lib.js');
const L = W.L;
const fs = require('fs');
const STATE = __dirname + '/wf_alloc_state.json';
const APPLY = process.argv.includes('--apply');
const n4 = v => Math.round(Number(v || 0) * 10000) / 10000;
const SRC = W.CONST.raw, TGT = W.CONST.finished;
const DATE = '2026-09-30', REMARK = DATE + ' 月末调拨';

let ST = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { items: {} };
const save = () => fs.writeFileSync(STATE, JSON.stringify(ST, null, 1));

(async () => {
  const { browser, page } = await W.launchAt(null);
  try {
    await W.loginRole(page, 'wh', null);
    if (ST.items[DATE] && ST.items[DATE].status === 'completed_received') { console.log('[SKIP] 已闭环'); await browser.close(); return; }
    const mats = await W.materialMap(page, null);

    // 原料库白膜可用
    const avail = await W.stockInWarehouse(page, SRC.warehouseCode, DATE + ' 16:10:00');
    const pick = avail.find(a => a.materialCode === '001') || avail.find(a => a.materialCode === '008') || avail[0];
    const m = mats[pick.materialCode] || {};
    const qty = n4(Math.min(Number(pick.availableQuantity), 5));
    const mtype = m.classCode === '001' ? '001' : (m.classCode === '002' ? '002' : '004');
    console.log('[PLAN]', DATE, pick.materialCode, pick.materialName, '调出=' + qty, SRC.warehouseCode + '->' + TGT.warehouseCode);
    if (!APPLY) { await browser.close(); return; }

    const detail = {
      materialCode: pick.materialCode, materialName: pick.materialName || m.name, specification: m.specification || '',
      materialType: mtype, unitCode: m.unitCode, unitName: m.unitName,
      inventoryUnitCode: m.unitCode, inventoryUnitName: m.unitName,
      planAllocateQuantity: qty, inboundBatchNo: '', itemNo: '1'
    };
    const head = {
      businessType: 'direct_allocation', factoryCode: W.CONST.factoryCode, remark: REMARK,
      sourceWarehouseCode: SRC.warehouseCode, sourceWarehouseName: SRC.warehouseName,
      targetWarehouseCode: TGT.warehouseCode, targetWarehouseName: TGT.warehouseName,
      allocateOrderDetailList: [detail]
    };
    const add = await W.apiCall(page, '/storage/allocateOrder/addAllocateOrder', 'POST', head, DATE + ' 16:10:00', { allowFail: true });
    console.log('[ADD-RESP]', add.text.slice(0, 200));
    await L.sleep(1200);

    // 按 remark 精确定位新单
    let al = W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=200', 'GET', null, DATE + ' 16:10:00'));
    let ah = al.find(x => x.remark === REMARK) || al[0];
    ST.items[DATE] = { id: ah.id, no: ah.allocateNumber, status: ah.status }; save();
    console.log('[ADD]', ah.allocateNumber, pick.materialCode, qty, '备注=' + ah.remark);

    // 出库
    let ds = W.rowsOf(await L.api(page, '/storage/allocateOrderDetail/list?pageNum=1&pageSize=200', 'GET', null, DATE + ' 16:10:00'));
    let own = ds.filter(x => x.allocateNumber === ah.allocateNumber);
    await W.apiCall(page, '/storage/allocateOrder/oneClickAllocate', 'POST', Object.assign({}, ah, { allocateOrderDetailList: own }), DATE + ' 16:15:00', { allowFail: true });
    await L.sleep(1000);
    al = W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=200', 'GET', null, DATE + ' 16:15:00'));
    ah = al.find(x => x.id === ah.id);
    ds = W.rowsOf(await L.api(page, '/storage/allocateOrderDetail/list?pageNum=1&pageSize=200', 'GET', null, DATE + ' 16:15:00'));
    own = ds.filter(x => x.allocateNumber === ah.allocateNumber);
    ST.items[DATE] = { id: ah.id, no: ah.allocateNumber, status: ah.status }; save();
    console.log('[OUT]', ah.allocateNumber, ah.status);

    // 入库
    const id2 = own.map(x => Object.assign({}, x, {
      inputQuantity: n4(x.waitInQuantity || x.planAllocateQuantity), inQuantity: n4(x.waitInQuantity || x.planAllocateQuantity),
      reservoirCode: TGT.reservoirCode, reservoirName: TGT.reservoirName,
      locationCode: TGT.locationCode, locationName: TGT.locationName
    }));
    await W.apiCall(page, '/storage/allocateOrder/inboundAllocateStorage', 'POST', Object.assign({}, ah, { allocateOrderDetailList: id2 }), DATE + ' 16:20:00', { allowFail: true });
    await L.sleep(1000);
    al = W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=200', 'GET', null, DATE + ' 16:20:00'));
    ah = al.find(x => x.id === ah.id);
    ST.items[DATE] = { id: ah.id, no: ah.allocateNumber, status: ah.status, out: n4(ah.outQuantitySum), in: n4(ah.inQuantitySum) }; save();
    console.log('[IN]', ah.allocateNumber, ah.status, '出=' + n4(ah.outQuantitySum), '入=' + n4(ah.inQuantitySum));
  } finally { await browser.close(); }
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

/**
 * wf_alloc_run.js —— 万福月末调拨补录（仓储司凯华），原料库004 -> 成品库003
 *  --apply  实际执行；缺省 dry-run 仅回查/打印
 *  历史遗留 DB261130001 后端无合法闭环入口，保留现状。
 */
const W = require('./wfrl_chain_lib.js');
const L = W.L;
const fs = require('fs');
const STATE = __dirname + '/wf_alloc_state.json';
const APPLY = process.argv.includes('--apply');
const n4 = v => Math.round(Number(v || 0) * 10000) / 10000;

let ST = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { items: {} };
const save = () => fs.writeFileSync(STATE, JSON.stringify(ST, null, 1));

const SRC = W.CONST.raw;      // 原料库 004/010/011
const TGT = W.CONST.finished; // 成品库 003/008/009

// 每月底一条；12 月底未到（今天 12-17）不建
const PLAN = [
  { date: '2026-09-30', pref: ['008', '001'] },
  { date: '2026-10-30', pref: ['001', '008'] }
];

(async () => {
  const { browser, page } = await W.launchAt(null);
  try {
    await W.loginRole(page, 'wh', null);
    const mats = await W.materialMap(page, null);

    for (const p of PLAN) {
      const k = p.date;
      if (ST.items[k] && ST.items[k].status === 'completed_received') { console.log('[SKIP]', k, '已闭环'); continue; }
      const t1 = p.date + ' 16:10:00', t2 = p.date + ' 16:15:00', t3 = p.date + ' 16:20:00';

      // 原料库可用库存，按偏好顺序挑物料
      const avail = await W.stockInWarehouse(page, SRC.warehouseCode, t1);
      let pick = null;
      for (const code of p.pref) { pick = avail.find(a => a.materialCode === code); if (pick) break; }
      if (!pick) pick = avail[0];
      if (!pick) { console.log('[HOLD]', k, '原料库无可用库存'); continue; }
      const m = mats[pick.materialCode] || {};
      const qty = n4(Math.min(Number(pick.availableQuantity), 10));
      const mtype = m.classCode === '001' ? '001' : (m.classCode === '002' ? '002' : '004');
      console.log('[PLAN]', k, pick.materialCode, pick.materialName, '调出=' + qty, SRC.warehouseCode + '->' + TGT.warehouseCode);
      if (!APPLY) continue;

      const detail = {
        materialCode: pick.materialCode, materialName: pick.materialName || m.name, specification: m.specification || '',
        materialType: mtype, unitCode: m.unitCode, unitName: m.unitName,
        inventoryUnitCode: m.unitCode, inventoryUnitName: m.unitName,
        planAllocateQuantity: qty, inboundBatchNo: '', itemNo: '1'
      };
      const head = {
        businessType: 'direct_allocation', factoryCode: W.CONST.factoryCode, remark: p.date + ' 月末调拨',
        sourceWarehouseCode: SRC.warehouseCode, sourceWarehouseName: SRC.warehouseName,
        targetWarehouseCode: TGT.warehouseCode, targetWarehouseName: TGT.warehouseName,
        allocateOrderDetailList: [detail]
      };
      const add = await W.apiCall(page, '/storage/allocateOrder/addAllocateOrder', 'POST', head, t1, { allowFail: true });
      await L.sleep(1200);
      const al = await W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=10&orderByColumn=createTime&isAsc=descending', 'GET', null, t1));
      let ah = al[0] || {};
      if (!ah.id) { console.log('[ADD-FAIL]', add.text.slice(0, 150)); continue; }
      ST.items[k] = { id: ah.id, no: ah.allocateNumber, status: ah.status }; save();
      console.log('[ADD]', ah.allocateNumber, pick.materialCode, qty);

      // 一键出库
      const d1 = await W.rowsOf(await L.api(page, '/storage/allocateOrderDetail/list?pageNum=1&pageSize=20&allocateOrderId=' + ah.id, 'GET', null, t1));
      await W.apiCall(page, '/storage/allocateOrder/oneClickAllocate', 'POST', Object.assign({}, ah, { allocateOrderDetailList: d1 }), t2, { allowFail: true });
      await L.sleep(1000);
      const al2 = await W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=10&allocateNumber=' + ah.allocateNumber, 'GET', null, t2));
      ah = al2[0] || ah;
      const d2 = await W.rowsOf(await L.api(page, '/storage/allocateOrderDetail/list?pageNum=1&pageSize=20&allocateOrderId=' + ah.id, 'GET', null, t2));
      ST.items[k] = { id: ah.id, no: ah.allocateNumber, status: ah.status }; save();
      console.log('[OUT]', ah.allocateNumber, ah.status);

      // 调拨入库
      const id2 = d2.map(x => Object.assign({}, x, {
        inputQuantity: n4(x.waitInQuantity || x.planAllocateQuantity), inQuantity: n4(x.waitInQuantity || x.planAllocateQuantity),
        reservoirCode: TGT.reservoirCode, reservoirName: TGT.reservoirName,
        locationCode: TGT.locationCode, locationName: TGT.locationName
      }));
      await W.apiCall(page, '/storage/allocateOrder/inboundAllocateStorage', 'POST', Object.assign({}, ah, { allocateOrderDetailList: id2 }), t3, { allowFail: true });
      await L.sleep(1000);
      const al3 = await W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=10&allocateNumber=' + ah.allocateNumber, 'GET', null, t3));
      ah = al3[0] || ah;
      ST.items[k] = { id: ah.id, no: ah.allocateNumber, status: ah.status, out: n4(ah.outQuantitySum), in: n4(ah.inQuantitySum) }; save();
      console.log('[IN]', ah.allocateNumber, ah.status, '出=' + n4(ah.outQuantitySum), '入=' + n4(ah.inQuantitySum));
    }
  } finally { await browser.close(); }
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

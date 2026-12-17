const W = require('./wfrl_chain_lib.js');
const L = W.L;
const n4 = v => Math.round(Number(v || 0) * 10000) / 10000;
const SRC = W.CONST.raw;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'wh', null);
  const al = W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=200', 'GET'));
  const ah = al.find(x => x.allocateNumber === 'DB260930001');
  const ds = W.rowsOf(await L.api(page, '/storage/allocateOrderDetail/list?pageNum=1&pageSize=200', 'GET'));
  const own = ds.filter(x => x.allocateNumber === 'DB260930001')[0];
  const sk = W.rowsOf(await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=200&warehouseCode=004&materialCode=008&tenantId=' + W.CONST.tenant, 'GET'))[0];
  const qty = n4(own.waitOutQuantity);
  const body = {
    id: own.id, allocateNumber: ah.allocateNumber, materialCode: own.materialCode, materialName: own.materialName,
    materialType: own.materialType, unitCode: own.unitCode, unitName: own.unitName,
    inventoryUnitCode: own.inventoryUnitCode, inventoryUnitName: own.inventoryUnitName,
    planAllocateQuantity: own.planAllocateQuantity, waitOutQuantity: qty, outQuantity: qty, realQuantity: qty,
    reservoirCode: SRC.reservoirCode, reservoirName: SRC.reservoirName, locationCode: SRC.locationCode, locationName: SRC.locationName,
    stockDetailList: [{
      id: sk.id, materialCode: sk.materialCode, materialName: sk.materialName, receiveBatchNo: sk.receiveBatchNo, inBatchNo: sk.inBatchNo,
      pickQuantity: qty, availableQuantity: n4(sk.availableQuantity), stockQuantity: n4(sk.stockQuantity),
      warehouseCode: sk.warehouseCode, reservoirCode: sk.reservoirCode, locationCode: sk.locationCode
    }]
  };
  const r = await W.apiCall(page, '/storage/allocateOrder/outboundAllocateStorage', 'POST', body, '2026-09-30 16:15:00', { allowFail: true });
  console.log('outbound =>', r.text.slice(0, 220));
  await L.sleep(1000);
  const al2 = W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=200', 'GET'));
  const a2 = al2.find(x => x.allocateNumber === 'DB260930001');
  const ds2 = W.rowsOf(await L.api(page, '/storage/allocateOrderDetail/list?pageNum=1&pageSize=200', 'GET'));
  const o2 = ds2.filter(x => x.allocateNumber === 'DB260930001');
  console.log('补后表头=' + a2.status, '明细=' + o2.map(x => '待出=' + x.waitOutQuantity + '/出=' + x.outQuantity + '/状态=' + x.allocateStatus));
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

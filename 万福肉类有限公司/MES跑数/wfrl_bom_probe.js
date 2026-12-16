const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const g = async (p) => (await L.api(page, p, 'GET')).json || {};
    for (const wo of ['MO260923001', 'MO260923002', 'MO260923003']) {
      const b = await g('/prod/workOrder/pick/bomLines?workOrderNo=' + wo);
      console.log('[' + wo + ' BOM]', JSON.stringify((b.data || []).map(x => ({ m: x.materialCode, name: x.materialName, qty: x.standardQuantity, unit: x.unitName, type: x.materialType }))));
    }
    for (const m of ['011', '012', '013', '004', '005', '008', '001', '002', '009']) {
      const s = await g('/stock/StockDetail/list?pageNum=1&pageSize=50&materialCode=' + m + '&tenantId=wfrl');
      const rows = s.rows || [];
      console.log('[库存 ' + m + ']', JSON.stringify(rows.map(x => ({ wh: x.warehouseCode, avail: x.availableQuantity, qty: x.quantity, batch: x.receiveBatchNo }))));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

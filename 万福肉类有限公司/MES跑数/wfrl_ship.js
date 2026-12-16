/**
 * wfrl_ship.js —— 销售发货：按成品库存生成发货出库单（021 仅 159，切削报废 1）
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-25 09:00:00';
const SO = 'XS260923001';
const SHIP = { '030': 180, '021': 159, '038': 160 };
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'chaichenghai', '123456');
    await sleep(1500);
    const sol = await L.api(page, '/plan/salesOrder/list?pageNum=1&pageSize=5&salesOrderNo=' + SO, 'GET', null, T);
    const so = (((sol.json || {}).rows) || [])[0];
    const r0 = await L.api(page, '/plan/salesOrder/' + so.id + '/delivery/init', 'GET', null, T);
    const init = (r0.json || {}).data || {};
    const body = {
      salesOrderId: String(so.id), salesOrderNo: SO,
      warehouseCode: '003', warehouseName: '成品库', remark: '',
      lines: (init.lines || []).map(l => Object.assign({}, l, {
        warehouseCode: '003', warehouseName: '成品库',
        shipQty: SHIP[l.materialCode] != null ? SHIP[l.materialCode] : l.waitShipQty
      }))
    };
    console.log('[SHIP] 待发: ' + JSON.stringify(body.lines.map(l => ({ m: l.materialCode, q: l.shipQty }))));
    const r = await L.api(page, '/plan/salesOrder/' + so.id + '/delivery', 'POST', body, T);
    console.log('[SHIP] 生成出库单 => ' + r.status + ' ' + r.text.slice(0, 200));
    await sleep(1000);
    const ol = await L.api(page, '/storage/outboundOrder/list?pageNum=1&pageSize=10&sourceOrderNo=' + SO, 'GET', null, T);
    console.log('[CK] ' + JSON.stringify((((ol.json || {}).rows) || []).map(x => ({ no: x.outboundNumber, st: x.status, ap: x.approvalStatus, wh: x.outboundWarehouseCode, src: x.sourceOrderNo }))));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

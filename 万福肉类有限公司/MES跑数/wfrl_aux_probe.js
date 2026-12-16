/**
 * wfrl_aux_probe.js —— 只读回查：老出入库单结构 / 待入库 / 异常 / 调拨 / 盘点 / 异常类型
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const fs = require('fs');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  const out = {};
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await sleep(1500);
    const g = async (p) => (await L.api(page, p, 'GET')).json || {};

    const ib = await g('/storage/inboundOrder/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=asc');
    out.inbound = (ib.rows || []).map(r => ({ no: r.inboundNumber, st: r.status, ap: r.approvalStatus, wh: r.inboundWarehouseCode, src: r.sourceOrderNo, srcType: r.sourceOrderType, mat: r.materialCode, pend: r.pendQuantity, plan: r.planQuantity, head: Object.keys(r) }));
    console.log('[INB] ' + JSON.stringify(out.inbound, null, 1));

    if (out.inbound[0]) {
      const d = await g('/storage/inboundOrderDetail/list?pageNum=1&pageSize=20&inboundNumber=' + out.inbound[0].no);
      out.inboundDetailSample = (d.rows || [])[0];
    }

    const ob = await g('/storage/outboundOrder/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=asc');
    out.outbound = (ob.rows || []).map(r => ({ no: r.outboundNumber, st: r.status, ap: r.approvalStatus, wh: r.outboundWarehouseCode, src: r.sourceOrderNo, mat: r.materialCode }));
    console.log('[OUT] ' + JSON.stringify(out.outbound, null, 1));

    const pd = await g('/prod/stockPendingOrder/list?pageNum=1&pageSize=20');
    out.pending = pd.rows || [];
    console.log('[PENDING] n=' + out.pending.length + ' ' + JSON.stringify(out.pending.slice(0, 3), null, 1));

    const et = await g('/prod/execute/execution/errorTypes');
    out.errorTypes = et;
    console.log('[ERRTYPE] ' + JSON.stringify(et, null, 1));

    const eo = await g('/error/errorOrder/list?pageNum=1&pageSize=20');
    out.errorOrders = eo.rows || [];
    console.log('[ERROR] n=' + out.errorOrders.length);

    const al = await g('/storage/allocateOrder/list?pageNum=1&pageSize=20');
    out.allocate = al.rows || [];
    console.log('[ALLOC] n=' + out.allocate.length);

    const st = await g('/storage/stockTakeOrder/list?pageNum=1&pageSize=20');
    out.stockTake = st.rows || [];
    console.log('[TAKE] n=' + out.stockTake.length);

    fs.writeFileSync(__dirname + '/wfrl_aux_probe.json', JSON.stringify(out, null, 1), 'utf8');
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

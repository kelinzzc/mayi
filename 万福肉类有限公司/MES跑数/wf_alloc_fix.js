/**
 * wf_alloc_fix.js —— 补救两张新建调拨单（按单号精确定位表头/归属明细）
 *  DB261030001 正常：出库 -> 入库
 *  DB260930001  补出库（明细已入库、待出10）
 */
const W = require('./wfrl_chain_lib.js');
const L = W.L;
const n4 = v => Math.round(Number(v || 0) * 10000) / 10000;
const TGT = W.CONST.finished;

async function heads(page) { return W.rowsOf(await L.api(page, '/storage/allocateOrder/list?pageNum=1&pageSize=200', 'GET')); }
async function dets(page) { return W.rowsOf(await L.api(page, '/storage/allocateOrderDetail/list?pageNum=1&pageSize=200', 'GET')); }

(async () => {
  const { browser, page } = await W.launchAt(null);
  try {
    await W.loginRole(page, 'wh', null);
    const apply = process.argv.includes('--apply');

    // ---- DB261030001 001 计划5 正常出库->入库 ----
    let al = await heads(page);
    let ah = al.find(x => x.allocateNumber === 'DB261030001');
    let ds = await dets(page);
    let own = ds.filter(x => x.allocateNumber === 'DB261030001');
    console.log('\n[10-30] 表头=' + ah.status + ' 明细=' + own.map(x => x.materialCode + '/' + x.waitOutQuantity).join(','));
    if (apply && ah.status === 'wait_delivery') {
      await W.apiCall(page, '/storage/allocateOrder/oneClickAllocate', 'POST', Object.assign({}, ah, { allocateOrderDetailList: own }), '2026-10-30 16:15:00', { allowFail: true });
      await L.sleep(1000);
      al = await heads(page); ah = al.find(x => x.allocateNumber === 'DB261030001');
      ds = await dets(page); own = ds.filter(x => x.allocateNumber === 'DB261030001');
      console.log('[10-30] 出库后=' + ah.status);
      if (ah.status === 'wait_received') {
        const id2 = own.map(x => Object.assign({}, x, {
          inputQuantity: n4(x.waitInQuantity || x.planAllocateQuantity), inQuantity: n4(x.waitInQuantity || x.planAllocateQuantity),
          reservoirCode: TGT.reservoirCode, reservoirName: TGT.reservoirName,
          locationCode: TGT.locationCode, locationName: TGT.locationName
        }));
        await W.apiCall(page, '/storage/allocateOrder/inboundAllocateStorage', 'POST', Object.assign({}, ah, { allocateOrderDetailList: id2 }), '2026-10-30 16:20:00', { allowFail: true });
        await L.sleep(1000);
        al = await heads(page); ah = al.find(x => x.allocateNumber === 'DB261030001');
        console.log('[10-30] 入库后=' + ah.status + ' 出=' + n4(ah.outQuantitySum) + ' 入=' + n4(ah.inQuantitySum));
      }
    }

    // ---- DB260930001 008 计划10 补出库 ----
    al = await heads(page);
    ah = al.find(x => x.allocateNumber === 'DB260930001');
    ds = await dets(page); own = ds.filter(x => x.allocateNumber === 'DB260930001');
    console.log('\n[09-30] 表头=' + ah.status + ' 明细=' + own.map(x => x.materialCode + '/待出=' + x.waitOutQuantity + '/入=' + x.inQuantity).join(','));
    if (apply && own.some(x => Number(x.waitOutQuantity) > 0)) {
      await W.apiCall(page, '/storage/allocateOrder/oneClickAllocate', 'POST', Object.assign({}, ah, { allocateOrderDetailList: own }), '2026-09-30 16:15:00', { allowFail: true });
      await L.sleep(1000);
      al = await heads(page); ah = al.find(x => x.allocateNumber === 'DB260930001');
      ds = await dets(page); own = ds.filter(x => x.allocateNumber === 'DB260930001');
      console.log('[09-30] 补出库后=' + ah.status + ' 明细=' + own.map(x => '待出=' + x.waitOutQuantity + '/出=' + x.outQuantity).join(','));
    }
  } finally { await browser.close(); }
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

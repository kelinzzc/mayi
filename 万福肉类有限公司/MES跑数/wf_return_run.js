/**
 * wf_return_run.js —— 万福生产退料单补录并一步入库闭环（生产唐海军提报）
 * 仅退包材 004 白真空袋 / 008 纸箱 / 001 白膜；不退 011 活牛。
 *  --apply 实际提交；缺省 dry-run；--one MOxxx 只跑指定工单
 */
const W = require('./wfrl_chain_lib.js');
const L = W.L;
const fs = require('fs');
const STATE = __dirname + '/wf_return_state.json';
const APPLY = process.argv.includes('--apply');
const ONE = process.argv.find(a => a.startsWith('--one='));

let ST = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { items: {} };
const save = () => fs.writeFileSync(STATE, JSON.stringify(ST, null, 1));

const PACK = ['004', '008', '001'];
const QTY = { '004': 5, '008': 2, '001': 1 };

const PLAN = [
  { time: '2026-09-23 16:40:00', wo: 'MO260923001' },
  { time: '2026-09-29 15:30:00', wo: 'MO260929001' },
  { time: '2026-10-13 11:10:00', wo: 'MO261013001' },
  { time: '2026-10-19 15:20:00', wo: 'MO261019001' },
  { time: '2026-10-26 10:40:00', wo: 'MO261026001' },
  { time: '2026-11-05 14:50:00', wo: 'MO261105001' },
  { time: '2026-11-16 10:30:00', wo: 'MO261116001' },
  { time: '2026-11-26 15:10:00', wo: 'MO261126001' },
  { time: '2026-12-01 11:20:00', wo: 'MO261201001' },
  { time: '2026-12-07 16:00:00', wo: 'MO261207004' }
];

(async () => {
  const { browser, page } = await W.launchAt(null);
  try {
    await W.loginRole(page, 'prod', null);
    const mats = await W.materialMap(page, null);
    const existing = W.rowsOf(await L.api(page, '/prod/report/returnOrder/list?pageNum=1&pageSize=200', 'GET'));
    const exWos = new Set(existing.map(x => x.workOrderNo));

    for (const p of PLAN) {
      if (ONE && p.wo !== ONE.split('=')[1]) continue;
      if (ST.items[p.wo] && ST.items[p.wo].status === 'completed_received') { console.log('[SKIP]', p.wo); continue; }
      if (exWos.has(p.wo)) { console.log('[DUP]', p.wo); continue; }

      const sel = W.rowsOf(await L.api(page, '/prod/workOrder/return/selectableLines?workOrderNo=' + p.wo, 'GET'));
      const byMat = new Map();
      for (const ln of sel.filter(x => PACK.includes(x.materialCode))) {
        if (!byMat.has(ln.materialCode)) byMat.set(ln.materialCode, ln);
      }
      const lines = [];
      for (const ln of byMat.values()) {
        const can = Number(ln.canReturnQty || 0);
        if (can <= 0) continue;
        const qty = Math.min(QTY[ln.materialCode], Math.floor(can));
        if (qty <= 0) continue;
        const pb = W.rowsOf(await L.api(page, '/prod/workOrder/return/pickBatches?workOrderNo=' + p.wo + '&materialCode=' + ln.materialCode, 'GET'));
        const b = pb[0];
        if (!b) { console.log('[MISS-BATCH]', p.wo, ln.materialCode); continue; }
        const m = mats[ln.materialCode] || {};
        lines.push({
          materialCode: ln.materialCode, materialName: ln.materialName, specification: ln.specification || '',
          materialType: ln.materialType, unitCode: ln.unitCode, unitName: m.unitName || '个',
          returnQty: qty.toFixed(2), batchNo: b.receiveBatchNo,
          warehouseCode: b.warehouseCode, warehouseName: b.warehouseName,
          reservoirCode: b.reservoirCode, reservoirName: b.reservoirName,
          locationCode: b.locationCode, locationName: b.locationName,
          workingProcess: ln.workingProcess || '', remark: '工单完工后剩余包材退回'
        });
        await L.sleep(200);
      }
      if (!lines.length) { console.log('[NO-LINE]', p.wo); continue; }
      console.log((APPLY ? '[SUBMIT] ' : '[DRY] ') + p.wo + ' ' + lines.map(l => l.materialCode + '×' + l.returnQty).join(', '));
      if (!APPLY) continue;

      const r = await W.apiCall(page, '/prod/workOrder/return/saveAndComplete', 'POST', { workOrderNo: p.wo, lines }, p.time, { allowFail: true });
      const ok = (r.json || {}).code === 200;
      const data = (r.json || {}).data;
      const no = ok && data ? (data.inboundNumbers || data.returnOrderNo || JSON.stringify(data)) : '';
      console.log(ok ? '[DONE]' : '[FAIL]', p.wo, no, ok ? '' : r.text.slice(0, 160));
      if (ok) { ST.items[p.wo] = { no: typeof no === 'string' ? no : '', status: 'completed_received' }; save(); }
      await L.sleep(500);
    }
  } finally { await browser.close(); }
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

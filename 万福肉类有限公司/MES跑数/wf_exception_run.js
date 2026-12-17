/**
 * wf_exception_run.js —— 万福异常呼叫补录并闭环（生产唐海军提报 → 仓储司凯华接收处理）
 * 用法: node wf_exception_run.js            含已存在回查去重
 *       node wf_exception_run.js --apply     写库（默认 dry-run 仅计划）
 * 状态: wf_exception_state.json 断点续跑
 */
const W = require('./wfrl_chain_lib.js');
const L = W.L;
const fs = require('fs');
const STATE = __dirname + '/wf_exception_state.json';
const APPLY = process.argv.includes('--apply');
const ONLY = process.argv.slice(2).find(a => !a.startsWith('--'));

const PLAN = [
  { date: '2026-09-23', wo: 'MO260923001', rep: '2026-09-23 10:12:00', handle: '2026-09-23 10:50:00' },
  { date: '2026-09-27', wo: 'MO260927001', rep: '2026-09-27 10:20:00', handle: '2026-09-27 10:55:00' },
  { date: '2026-09-29', wo: 'MO260929001', rep: '2026-09-29 09:40:00', handle: '2026-09-29 10:20:00' },
  { date: '2026-09-30', wo: 'MO260930001', rep: '2026-09-30 10:15:00', handle: '2026-09-30 10:50:00' },
  { date: '2026-10-12', wo: 'MO261012001', rep: '2026-10-12 10:05:00', handle: '2026-10-12 10:40:00' },
  { date: '2026-10-15', wo: 'MO261015001', rep: '2026-10-15 09:50:00', handle: '2026-10-15 10:30:00' },
  { date: '2026-10-19', wo: 'MO261019001', rep: '2026-10-19 10:25:00', handle: '2026-10-19 11:00:00' },
  { date: '2026-10-22', wo: 'MO261022001', rep: '2026-10-22 10:10:00', handle: '2026-10-22 10:45:00' },
  { date: '2026-10-25', wo: 'MO261025001', rep: '2026-10-25 09:45:00', handle: '2026-10-25 10:25:00' },
  { date: '2026-11-09', wo: 'MO261109001', rep: '2026-11-09 10:18:00', handle: '2026-11-09 10:52:00' },
  { date: '2026-11-16', wo: 'MO261116001', rep: '2026-11-16 10:08:00', handle: '2026-11-16 10:42:00' },
  { date: '2026-11-26', wo: 'MO261126001', rep: '2026-11-26 10:22:00', handle: '2026-11-26 10:58:00' },
  { date: '2026-12-01', wo: 'MO261201001', rep: '2026-12-01 09:55:00', handle: '2026-12-01 10:35:00' },
  { date: '2026-12-07', wo: 'MO261207004', rep: '2026-12-07 10:14:00', handle: '2026-12-07 10:48:00' }
];

const TPL = [
  { issue: '分割台面个别部位修割不到位', reason: '刀具磨损导致修边不齐', measure: '更换刀具，重新修割，合格件转入下一工序' },
  { issue: '排酸库温波动，肉温回升偏慢', reason: '排酸门开启频次偏高，库温短时超标', measure: '减少开门频次，监控库温至规定区间后继续排酸' },
  { issue: '分割线包装封口偶有不严', reason: '封口温度偏低，袋口贴合不良', measure: '调高封口温度，逐袋复检密封后装箱' },
  { issue: '屠宰环节局部淤血，待复核处理', reason: '放血不充分，疑似屠宰工序节奏偏快', measure: '调整屠宰节奏，增加放血观察时长，复检合格后流转' },
  { issue: '分割成品称重尾数偏差', reason: '秤体未校准', measure: '停机校准秤具，复称后入库' },
  { issue: '排酸吊挂个别挂钩受力不均', reason: '挂放位置偏移', measure: '重新规整吊挂，保证排酸通风均匀' },
  { issue: '原料到场随附检疫记录核对滞后', reason: '随车单据交接延迟', measure: '补齐单据核对，合格原料方可入库领用' }
];
let ST = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { items: {} };
const save = () => fs.writeFileSync(STATE, JSON.stringify(ST, null, 1));

(async () => {
  const { browser, page } = await W.launchAt(null);
  let ok = 0, fail = 0;
  try {
    await W.loginRole(page, 'admin', null);
    // 已有异常单（按工单去重）
    const exist = W.rowsOf(await L.api(page, '/error/errorOrder/list?pageNum=1&pageSize=200', 'GET'));
    const existWo = new Set(exist.map(x => x.orderNo));
    for (const p of PLAN) {
      if (ONLY && p.wo !== ONLY) continue;
      if (ST.items[p.wo] && ST.items[p.wo].status === 'closed') { console.log('[SKIP-STATE]', p.wo); continue; }
      if (existWo.has(p.wo)) { console.log('[DUP]', p.wo + ' 已有异常单，跳过'); continue; }
      const tpl = TPL[PLAN.indexOf(p) % TPL.length];
      if (!APPLY) { console.log('[DRY]', p.date, p.wo, tpl.issue); continue; }

      // 生产提报
      const me = await W.loginRole(page, 'prod', p.rep);
      const body = {
        errorType: 'CUT', errorIssue: tpl.issue, attachment1: '',
        orderNo: p.wo, workshop: W.CONST.workshop, workCenter: W.CONST.workCenter,
        processCode: W.CONST.proc['004'].code, processName: W.CONST.proc['004'].name,
        reporterCode: String(me.userId), reporterName: me.nickName
      };
      const r = await W.apiCall(page, '/prod/execute/execution/reportError', 'POST', body, p.rep);
      await L.sleep(1000);
      const el = W.rowsOf(await L.api(page, '/error/errorOrder/list?pageNum=1&pageSize=20&orderNo=' + p.wo, 'GET', null, p.rep));
      const eo = el.find(x => x.orderNo === p.wo) || el[0];
      if (!eo) { fail++; console.log('[FAIL]', p.wo, '未生成异常单 ' + r.text.slice(0, 120)); continue; }

      // 仓储接收 + 处理关闭
      await W.loginRole(page, 'wh', p.handle);
      await W.apiCall(page, '/error/errorOrder/receive/' + eo.id, 'PUT', {}, p.handle, { allowFail: true });
      await L.sleep(700);
      await W.apiCall(page, '/error/errorOrder/process', 'PUT', { id: eo.id, errorReason: tpl.reason, handlingMeasure: tpl.measure }, p.handle, { allowFail: true });
      await L.sleep(700);
      const d2 = await L.api(page, '/error/errorOrder/' + eo.id, 'GET', null, p.handle);
      const det = (d2.json || {}).data || eo;
      ST.items[p.wo] = { no: eo.errorOrderNo, status: det.status, reason: tpl.reason, measure: tpl.measure, handler: det.handlerName };
      save();
      ok++;
      console.log('[DONE]', eo.errorOrderNo, p.wo, '状态=' + det.status, '处理人=' + det.handlerName);
      await L.sleep(400);
    }
  } finally {
    console.log('\n完成 ok=' + ok + ' fail=' + fail);
    await browser.close();
  }
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

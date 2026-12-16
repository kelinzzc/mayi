/**
 * wfrl_run.js —— 万福肉类 MES 批量跑数驱动（可断点续跑）
 *
 * 用法：
 *   node wfrl_run.js [startDate] [endDate] [stage] [--day=YYYY-MM-DD]
 *   默认切片 2026-09-27 ~ 2026-10-29，stage=all
 *   stage 可选：all | purchase | sales | production | qc | finish | inbound | ship | aux
 *
 * 调度节奏（工作日周日~周四，周五六休，国庆 10-01~07 跳过；计划文件已剔除）：
 *   D-2 工作日：PR -> 提交 -> 转 PO
 *   D-1 工作日：到货 -> 收料确认 -> 来料检合格 -> 原料入库
 *   D   工作日：SO -> 提交 -> 排产 -> 下发 -> 领料 -> 原料出库 -> 报工 001/002
 *   D+1 工作日：报工 003 -> 工序检 PQC -> 报工 004 -> 完工检 -> 工单完工 -> 成品入库
 *   D+2 工作日：发货 -> 发货出库 -> SO 收口（发货量=下单量）
 * 状态：wfrl_state.json（按 day + 阶段标记完成/失败/单据号/数量）；已完成阶段不重复提交。
 */
const C = require('./wfrl_chain_lib.js');
const { L, CONST, loadPlan, loadState, saveState, dayState, log, launchAt, loginRole, setTime, shiftWorkday, sleep, n4 } = C;

// ---------- 参数 ----------
const argv = process.argv.slice(2);
const START = argv[0] || '2026-09-27';
const END = argv[1] || '2026-10-29';
const STAGE = (argv[2] || 'all').toLowerCase();
const ONLY_DAY = (argv.find(a => a.startsWith('--day=')) || '').split('=')[1] || null;

const plan = loadPlan();
const state = loadState();
const prodDays = plan.plan.filter(p => p.day >= START && p.day <= END && (!ONLY_DAY || p.day === ONLY_DAY));

function slot(day, hm) { return day + ' ' + hm; }
// 按日索引生成轻微差异的时刻，避免每天同一时间
function vary(base, idx, min) {
  const d = new Date(base.replace(' ', 'T') + '+08:00');
  d.setMinutes(d.getMinutes() + ((idx * min) % 17) - 8);
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}

async function run() {
  const browserCtx = await launchAt(null);
  const { browser, page } = browserCtx;
  let exitCode = 0;
  try {
    // 预热登录主账号（仅取 token/环境，实际步骤按角色切换）
    await loginRole(page, 'admin', null);

    for (const pd of prodDays) {
      const dr = dayState(state, pd.day);
      dr.customer = pd.customer; dr.supplier = pd.supplier;
      dr.lines = pd.lines; dr.totalSalesQty = pd.totalSalesQty; dr.cattleHead = pd.cattleHead; dr.pack = pd.pack;
      const idx = pd.idx;

      // ---- 第一趟：备料采购 ----
      if (['all', 'purchase'].includes(STAGE)) {
        const prDay = shiftWorkday(pd.day, -2), arrDay = shiftWorkday(pd.day, -1);
        log('\n===== ' + pd.day + ' 采购链路 (PR/PO ' + prDay + ' / 到货入库 ' + arrDay + ') =====');
        await C.stepPurchaseRequest(page, state, dr, pd, slot(prDay, '10:30:00'));
        await C.stepPoApprove(page, state, dr, slot(prDay, '10:50:00'));
        await C.stepPurchaseArrival(page, state, dr, slot(arrDay, '08:20:00'));
        await C.stepReceiveAffirm(page, state, dr, slot(arrDay, '08:40:00'));
        await C.stepIqcPass(page, state, dr, slot(arrDay, '09:10:00'));
        await C.stepRawInbound(page, state, dr, slot(arrDay, '09:30:00'));
        saveState(state);
      }

      // ---- 第一趟：销售建单 + 排产 + 下发 + 领料出库 + D 日报工 ----
      if (['all', 'sales', 'production'].includes(STAGE)) {
        log('\n===== ' + pd.day + ' 销售/排产/下发 =====');
        await C.stepCreateSalesOrder(page, state, dr, pd, slot(pd.day, '09:10:00'), slot(pd.day, '09:18:00'));
        await C.stepSchedule(page, state, dr, slot(pd.day, '09:26:00'));
        await C.stepRelease(page, state, dr, slot(pd.day, '09:42:00'));
        await C.stepPick(page, state, dr, slot(pd.day, '10:10:00'));
        await C.stepRawOutbound(page, state, dr, slot(pd.day, '10:25:00'));
        saveState(state);
      }

      if (['all', 'production'].includes(STAGE)) {
        log('\n===== ' + pd.day + ' D 日报工 001/002 =====');
        await C.stepReport(page, state, dr, '001', slot(pd.day, '08:30:00'), slot(pd.day, '09:00:00'), slot(pd.day, '09:00:00'));
        await C.stepReport(page, state, dr, '002', slot(pd.day, '09:30:00'), vary(slot(pd.day, '12:00:00'), idx, 6), slot(pd.day, '12:00:00'));
        saveState(state);
      }

      // ---- 第二趟：D+1 报工 003/004 + 质检 + 完工 + 成品入库 ----
      const d1 = shiftWorkday(pd.day, 1);
      if (['all', 'production', 'qc', 'finish', 'inbound'].includes(STAGE)) {
        log('\n===== ' + d1 + ' 加工 ' + pd.day + ' 工单 =====');
        await C.stepReport(page, state, dr, '003', slot(d1, '08:30:00'), vary(slot(d1, '11:00:00'), idx, 5), slot(d1, '11:00:00'));
      }
      if (['all', 'qc'].includes(STAGE)) {
        await C.stepPqc(page, state, dr, slot(d1, '11:10:00'));
      }
      if (['all', 'production', 'qc'].includes(STAGE)) {
        await C.stepReport(page, state, dr, '004', slot(d1, '13:30:00'), vary(slot(d1, '17:00:00'), idx, 6), slot(d1, '17:00:00'));
      }
      if (['all', 'qc'].includes(STAGE)) {
        await C.stepFinInspect(page, state, dr, slot(d1, '17:15:00'));
      }
      if (['all', 'finish'].includes(STAGE)) {
        await C.stepFinishWorkOrders(page, state, dr, slot(d1, '17:30:00'));
      }
      if (['all', 'inbound'].includes(STAGE)) {
        await C.stepFinishedInbound(page, state, dr, slot(d1, '17:45:00'));
      }
      saveState(state);

      // ---- 第三趟：D+2 发货 ----
      const d2 = shiftWorkday(pd.day, 2);
      if (['all', 'ship'].includes(STAGE)) {
        log('\n===== ' + d2 + ' 发货 ' + pd.day + ' 订单 =====');
        await C.stepDelivery(page, state, dr, slot(d2, '09:00:00'));
        await C.stepShipOutbound(page, state, dr, slot(d2, '09:20:00'));
        await C.stepSoComplete(page, state, dr, slot(d2, '09:40:00'));
        saveState(state);
      }
    }

    // ---- 辅助单据 ----
    if (['all', 'aux'].includes(STAGE)) {
      // 异常呼叫：按计划日期关联当日工单
      for (const ex of plan.aux.exception) {
        if (ex.date < START || ex.date > END) continue;
        // 反查关联生产工单：优先 D+1==ex.date，其次 D==ex.date，最后取最近有工单的生产日
        let pd = plan.plan.find(x => shiftWorkday(x.day, 1) === ex.date) || plan.plan.find(x => x.day === ex.date);
        if (!pd) pd = [...plan.plan].reverse().find(x => state.days[x.day] && state.days[x.day].schedule && state.days[x.day].schedule.workOrders && state.days[x.day].schedule.workOrders.length);
        const dr = pd ? dayState(state, pd.day) : dayState(state, ex.date);
        await C.stepException(page, state, ex, dr, slot(ex.date, '10:30:00'), slot(ex.date, '15:00:00'));
        saveState(state);
      }
      // 月末调拨
      for (const tr of plan.aux.transfer) {
        if (tr.date < START || tr.date > END) continue;
        await C.stepTransfer(page, state, tr, slot(tr.date, '16:00:00'));
        saveState(state);
      }
      // 月度盘点
      for (const tk of plan.aux.stocktake) {
        if (tk.date < START || tk.date > END) continue;
        await C.stepStocktake(page, state, tk, slot(tk.date, '16:30:00'));
        saveState(state);
      }
    }

    log('\n=== 驱动跑完 stage=' + STAGE + ' 天数=' + prodDays.length + ' ===');
  } catch (e) {
    exitCode = 1;
    log('FATAL ' + (e && e.stack || e));
  } finally {
    saveState(state);
    await browser.close();
    process.exit(exitCode);
  }
}

if (require.main === module) {
  run().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });
}

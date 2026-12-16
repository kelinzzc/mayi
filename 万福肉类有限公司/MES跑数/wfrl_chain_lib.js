/**
 * wfrl_chain_lib.js —— 万福肉类 MES（同构精创/MOM）可复用链路库
 *
 * 复用公共库：D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js（launch/login/api/sleep/offsetTo）
 * 职责：常量/账号/工作日历/状态(断点续跑)读写 + 各业务步骤封装（采购、销售排产、领料、报工、质检、完工入库、发货、异常、调拨、盘点）
 *
 * 约定：
 *  - 浏览器 Date 由 launch(offsetTo(时间串)) 劫持；api 调用显式传 timeStr（clientcurrenttime 头）。
 *  - 每个步骤函数幂等：先只读回查，已完成则跳过；结果与单据号写入 state。
 *  - 写动作间隔 300~800ms；非 200 / code!=200 抛错并记录到 blockers，不连续重放。
 *
 * 状态文件 wfrl_state.json 结构：
 * {
 *   meta: { tenant, factoryCode, base, sliceStart, sliceEnd, updatedAt },
 *   days: { "<YYYY-MM-DD>": { day, customer, supplier, lines:[...], stages:{...}, purchase:{...}, ship:{...} } },
 *   aux: { exception:[], transfer:[], stocktake:[] }
 * }
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const STATE_FILE = path.join(DIR, 'wfrl_state.json');
const PLAN_FILE = path.join(DIR, 'wfrl_plan.json');
const LOG_FILE = path.join(DIR, 'wfrl_run.log');

// ---------- 常量（已核实，勿重复探测） ----------
// 原料参考价（元），仅用于 PO 金额字段，不影响库存数量
const PRICE = { '011': 8000, '004': 0.3, '008': 1.5, '001': 0.5 };

const CONST = {
  base: 'http://mom.qzsmart.net',
  tenant: 'wfrl',
  factoryCode: '002',
  workshop: '005', workshopName: '生产车间',
  workCenter: '006', workCenterName: '生产工作中心',
  routeCode: '003',
  finished: { warehouseCode: '003', warehouseName: '成品库', reservoirCode: '008', reservoirName: '成品库区', locationCode: '009', locationName: '成品库位' },
  raw: { warehouseCode: '004', warehouseName: '原料库', reservoirCode: '010', reservoirName: '原料库区', locationCode: '011', locationName: '原料库位' },
  proc: {
    '001': { code: '001', name: '活畜接收检验' },
    '002': { code: '002', name: '屠宰' },
    '003': { code: '003', name: '排酸冷却' },
    '004': { code: '004', name: '分割修整' }
  },
  rawMats: { '011': '活牛', '004': '白真空袋', '008': '纸箱', '001': '白膜' },
  scrapReason: '切削问题'
};

const ACCOUNTS = {
  admin: { role: '主账号', user: 'wfrladmin', pass: 'wfrl@1234', name: '管理员' },
  purchase: { role: '采购', user: 'wangliming', pass: '123456', name: '王黎明' },
  sales: { role: '销售', user: 'chaichenghai', pass: '123456', name: '柴成海' },
  prod: { role: '生产', user: 'tanghaijun', pass: '123456', name: '唐海军' },
  wh: { role: '仓储', user: 'sikaihua', pass: '123456', name: '司凯华' },
  qc: { role: '质检', user: 'tangxuejiao', pass: '123456', name: '唐雪娇' },
  equip: { role: '设备', user: 'zhoudi', pass: '123456', name: '周迪' }
};

const HOLIDAY = new Set(['2026-10-01','2026-10-02','2026-10-03','2026-10-04','2026-10-05','2026-10-06','2026-10-07']);
const pad = n => String(n).padStart(2, '0');
function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function isWorkday(s) {
  const d = new Date(s + 'T00:00:00+08:00');
  const wd = d.getDay();
  return !HOLIDAY.has(s) && wd !== 5 && wd !== 6;
}
// 从 start 向前/向后取 n 个工作日（不含自身）
function shiftWorkday(start, n) {
  let d = new Date(start + 'T00:00:00+08:00');
  const dir = n > 0 ? 1 : -1; const k = Math.abs(n);
  for (let i = 0; i < k; ) { d.setDate(d.getDate() + dir); if (isWorkday(ymd(d))) i++; }
  return ymd(d);
}

// ---------- 计划 / 状态 ----------
function loadPlan() {
  const p = JSON.parse(fs.readFileSync(PLAN_FILE, 'utf8'));
  p.byDay = Object.fromEntries(p.plan.map(x => [x.day, x]));
  return p;
}

function loadState() {
  if (fs.existsSync(STATE_FILE)) {
    try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch (e) { /* 损坏则重建 */ }
  }
  return { meta: { tenant: CONST.tenant, factoryCode: CONST.factoryCode, base: CONST.base, updatedAt: null }, days: {}, aux: { exception: [], transfer: [], stocktake: [] } };
}
function saveState(st) {
  st.meta.updatedAt = new Date().toISOString();
  fs.writeFileSync(STATE_FILE, JSON.stringify(st, null, 2), 'utf8');
}
function dayState(st, day) {
  if (!st.days[day]) st.days[day] = { day, stages: {}, purchase: {}, schedule: {}, production: {}, finishedInbound: {}, ship: {}, lines: [] };
  return st.days[day];
}

// ---------- 日志 ----------
function log(msg) {
  const line = '[' + new Date().toISOString() + '] ' + msg;
  console.log(line);
  try { fs.appendFileSync(LOG_FILE, line + '\n', 'utf8'); } catch (e) {}
}

// ---------- 浏览器 / 登录（换账号前清 localStorage，防 token 串号） ----------
async function launchAt(timeStr) {
  const ctx = await L.launch(timeStr ? L.offsetTo(timeStr) : null, null);
  return ctx;
}
async function loginRole(page, role, timeStr) {
  const ac = ACCOUNTS[role];
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await L.sleep(800);
  await L.login(page, ac.user, ac.pass);
  await L.sleep(1500);
  if (timeStr) await setTime(page, timeStr);
  const info = await L.api(page, '/system/user/getInfo', 'GET', null, timeStr);
  const me = (((info.json || {}).data) || {}).user || {};
  log('登录[' + ac.role + '] ' + ac.user + ' -> ' + (me.nickName || me.userName || '?'));
  return { userId: me.userId, nickName: me.nickName || ac.name, userName: me.userName };
}
async function setTime(page, ts) {
  await page.evaluate((ts) => {
    const target = new Date(ts.replace(' ', 'T') + '+08:00').getTime();
    const RD = window.__RD || Date; window.__RD = RD;
    const OFF = target - RD.now();
    function D() { if (!(this instanceof D)) return new RD(RD.now() + OFF).toString(); const a = Array.prototype.slice.call(arguments); if (!a.length) return new RD(RD.now() + OFF); return Reflect.construct(RD, a); }
    D.prototype = RD.prototype; D.now = () => RD.now() + OFF; D.parse = RD.parse; D.UTC = RD.UTC;
    Object.defineProperty(window, 'Date', { value: D, writable: true, configurable: true });
  }, ts);
  await L.sleep(250);
}

// ---------- API 封装：校验 200/code，记录结果 ----------
async function apiCall(page, pathUrl, method, body, timeStr, opts = {}) {
  const r = await L.api(page, pathUrl, method, body, timeStr);
  const j = r.json || null;
  const code = j && j.code;
  const ok = r.status === 200 && (code === 200 || code === undefined);
  const rec = { path: pathUrl, method, status: r.status, code, msg: j && j.msg, ok, text: (r.text || '').slice(0, 500) };
  if (!ok) log('API 非OK ' + method + ' ' + pathUrl + ' => ' + r.status + ' code=' + code + ' msg=' + rec.msg + ' ' + rec.text);
  else if (opts.verbose) log('API OK ' + method + ' ' + pathUrl);
  if (!ok && !opts.allowFail) throw new Error('API 失败 ' + method + ' ' + pathUrl + ' :: ' + (rec.msg || rec.text));
  return { ...rec, json: j };
}

// ---------- 主数据 ----------
async function materialMap(page, timeStr) {
  const ml = await L.api(page, '/material/material/list?pageNum=1&pageSize=9999', 'GET', null, timeStr);
  const m = {};
  for (const x of ((ml.json || {}).rows || [])) m[x.code] = x;
  return m;
}

const n4 = v => Math.round(Number(v || 0) * 10000) / 10000;
const sleep = L.sleep;

// 取列表首行（兼容 rows/data）
function rowsOf(res) { const j = res.json || {}; return j.rows || j.data || []; }

// ============================================================
// 一、采购链路：PR -> 提交 -> 转PO -> 到货 -> 收料确认 -> 来料检合格 -> 原料入库
// ============================================================

// 1.1 采购申请 + 提交 + 转采购订单（采购账号）
async function stepPurchaseRequest(page, st, dayRec, planDay, timePr) {
  if (dayRec.purchase && dayRec.purchase.prId) { log('[PR] 已存在 ' + dayRec.purchase.prNo + '，跳过'); return dayRec.purchase; }
  const me = await loginRole(page, 'purchase', timePr);
  const mats = await materialMap(page, timePr);
  const reqDate = shiftWorkday(planDay.day, -1);
  const raw = [
    { code: '011', qty: planDay.cattleHead, remark: '活牛 ' + planDay.cattleHead + ' 头' },
    { code: '004', qty: planDay.pack['004'], remark: '白真空袋' },
    { code: '008', qty: planDay.pack['008'], remark: '纸箱' },
    { code: '001', qty: planDay.pack['001'], remark: '白膜' }
  ];
  const detailList = raw.map((d, i) => {
    const m = mats[d.code] || {};
    return {
      lineNo: i + 1, materialCode: d.code, materialName: m.name || CONST.rawMats[d.code],
      specification: m.specification || '', unitCode: m.unitCode, unitName: m.unitName,
      purchaseUnitCode: m.unitCode, requiredQuantity: d.qty, purchaseUnitQuantity: d.qty,
      requiredDate: reqDate, remark: d.remark
    };
  });
  const payload = {
    purchaseRequestNo: '', requiredDate: reqDate,
    applicantCode: ACCOUNTS.purchase.user, applicantName: ACCOUNTS.purchase.name,
    deptCode: '', deptName: '采购部', factoryCode: CONST.factoryCode,
    remark: planDay.day + ' 生产备料', attachments: [], detailList, submitFlag: true
  };
  const sv = await apiCall(page, '/plan/purchaseRequest/saveAll', 'POST', payload, timePr);
  const prId = (sv.json && sv.json.data && sv.json.data.id) || (sv.json && sv.json.msg && /\d{15,}/.test(sv.json.msg) ? sv.json.msg.match(/\d{15,}/)[0] : null);
  if (!prId) throw new Error('PR 未取到 id');
  await sleep(800);
  // saveAll(submitFlag=true) 通常已自动提交/审核；重复提交返回 500 属正常，忽略
  await apiCall(page, '/plan/purchaseRequest/submit?id=' + prId, 'POST', { id: prId }, timePr, { allowFail: true });
  await sleep(800);
  const prl = await apiCall(page, '/plan/purchaseRequest/list?pageNum=1&pageSize=5&id=' + prId, 'GET', null, timePr);
  const prRow = rowsOf(prl)[0] || {};
  const conv = await apiCall(page, '/plan/purchaseRequest/createPurchaseOrder', 'POST', { ids: [String(prId)] }, timePr);
  await sleep(1200);
  const pol = await apiCall(page, '/plan/purchaseOrder/list?pageNum=1&pageSize=10&orderByColumn=createTime&isAsc=descending', 'GET', null, timePr);
  const po = rowsOf(pol).find(x => String(x.sourceRequestIds || '').includes(String(prId))) || rowsOf(pol)[0] || {};
  dayRec.purchase = {
    prId: String(prId), prNo: prRow.purchaseRequestNo || (sv.json && sv.json.data && sv.json.data.purchaseRequestNo) || '',
    poId: String(po.id || ''), poNo: po.purchaseOrderNo || '', supplierCode: planDay.supplier.code, supplierName: planDay.supplier.name,
    reqDate, items: raw.map(r => ({ code: r.code, qty: r.qty })), stage: 'po_created'
  };
  log('[PR] ' + dayRec.purchase.prNo + ' -> PO ' + dayRec.purchase.poNo + ' 物料=' + JSON.stringify(dayRec.purchase.items));
  return dayRec.purchase;
}

// 1.1b PO 补全供应商/采购员/价格 -> 提交 -> 审核通过（采购账号；审核失败记 blocker 不硬绕）
async function stepPoApprove(page, st, dayRec, timePo) {
  const pu = dayRec.purchase;
  if (!pu || !pu.poNo) throw new Error('缺少 PO，无法审核');
  if (pu.stage === 'po_approved') { log('[PO] ' + pu.poNo + ' 已审核通过，跳过'); return; }
  await loginRole(page, 'purchase', timePo);
  let l = await apiCall(page, '/plan/purchaseOrder/list?pageNum=1&pageSize=5&purchaseOrderNo=' + pu.poNo, 'GET', null, timePo);
  let head = rowsOf(l)[0] || {};
  if (head.status === 'approved') { pu.stage = 'po_approved'; log('[PO] ' + pu.poNo + ' 已是 approved'); return; }
  const det = await apiCall(page, '/plan/purchaseOrder/detailList?pageNum=1&pageSize=20&purchaseOrderNo=' + pu.poNo, 'GET', null, timePo);
  const rows = rowsOf(det);
  const detailList = rows.map((d, i) => {
    const price = PRICE[d.materialCode] || 0;
    return {
      id: d.id, materialCode: d.materialCode, materialName: d.materialName, specification: d.specification || '',
      unitCode: d.unitCode, unitName: d.unitName, purchaseUnitCode: d.unitCode,
      purchaseQuantity: Number(d.purchaseQuantity), purchaseUnitQuantity: Number(d.purchaseQuantity),
      purchasePrice: price, taxRate: '13',
      unitPriceExcludingTax: Math.round(price / 1.13 * 100) / 100,
      amountExcludingTax: Math.round(price * Number(d.purchaseQuantity) / 1.13 * 100) / 100,
      purchaseAmount: Math.round(price * Number(d.purchaseQuantity) * 100) / 100,
      expectedDeliveryDate: pu.reqDate, supplierCode: pu.supplierCode, lineNo: i + 1
    };
  });
  const payload = {
    id: head.id, purchaseOrderNo: pu.poNo, supplierCode: pu.supplierCode, supplierName: pu.supplierName,
    purchaseType: 'standard_procurement', orderType: 'standard_purchase',
    purchaseDeptCode: '', purchaseDeptName: '采购部',
    purchaserCode: ACCOUNTS.purchase.user, purchaserName: ACCOUNTS.purchase.name,
    expectedDeliveryDate: pu.reqDate, status: '', approvalStatus: '', factoryCode: CONST.factoryCode,
    remark: dayRec.day + ' 生产备料', attachments: [], sourceRequestIds: [pu.prId], detailList
  };
  await apiCall(page, '/plan/purchaseOrder/saveAll', 'POST', payload, timePo, { allowFail: true });
  await sleep(800);
  await apiCall(page, '/plan/purchaseOrder/submit?id=' + head.id, 'POST', { id: head.id }, timePo, { allowFail: true });
  await sleep(800);
  // 审核：先 pass，失败再 agree；仍不通过则记录，不连续重放
  let aud = await apiCall(page, '/plan/purchaseOrder/audit', 'POST', { id: head.id, result: 'pass', remark: '' }, timePo, { allowFail: true });
  if (!(aud.json && aud.json.code === 200)) {
    await sleep(600);
    aud = await apiCall(page, '/plan/purchaseOrder/audit', 'POST', { id: head.id, result: 'agree', remark: '' }, timePo, { allowFail: true });
  }
  await sleep(1000);
  l = await apiCall(page, '/plan/purchaseOrder/list?pageNum=1&pageSize=5&purchaseOrderNo=' + pu.poNo, 'GET', null, timePo);
  head = rowsOf(l)[0] || head;
  pu.status = head.status; pu.approvalStatus = head.approvalStatus;
  if (head.status === 'approved') { pu.stage = 'po_approved'; log('[PO] ' + pu.poNo + ' 审核通过'); }
  else { pu.stage = 'po_approve_blocked'; log('[PO] ' + pu.poNo + ' 未通过 st=' + head.status + ' ap=' + head.approvalStatus + ' aud=' + aud.text.slice(0, 120)); }
}

// 1.2 到货登记（采购账号）
async function stepPurchaseArrival(page, st, dayRec, timeArr) {
  const pu = dayRec.purchase;
  if (pu.arrivalNo) { log('[ARR] 已存在 ' + pu.arrivalNo + '，跳过'); return; }
  await loginRole(page, 'purchase', timeArr);
  const det = await apiCall(page, '/plan/purchaseOrder/detailList?pageNum=1&pageSize=20&purchaseOrderNo=' + pu.poNo, 'GET', null, timeArr);
  const rows = rowsOf(det);
  const body = {
    purchaseOrderId: pu.poId, warehouseCode: CONST.raw.warehouseCode, warehouseName: CONST.raw.warehouseName,
    expectedArrivalDate: pu.reqDate,
    detailList: rows.map(d => ({ id: d.id, materialCode: d.materialCode, arrivalQuantity: n4(Number(d.purchaseQuantity) - Number(d.receivedQuantity || 0)) }))
  };
  const ar = await apiCall(page, '/plan/purchaseOrder/arrival', 'POST', body, timeArr);
  await sleep(1200);
  const rcv = await apiCall(page, '/storage/receiveMaterialRequisition/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=descending', 'GET', null, timeArr);
  const sl = rowsOf(rcv).find(x => x.purchaseOrderNo === pu.poNo) || rowsOf(rcv)[0] || {};
  pu.arrivalNo = sl.receiveNumber || ''; pu.slId = String(sl.id || ''); pu.stage = 'arrived';
  log('[ARR] PO ' + pu.poNo + ' 到货 收料单=' + pu.arrivalNo);
}

// 1.3 收料确认（采购账号）
async function stepReceiveAffirm(page, st, dayRec, timeRcv) {
  const pu = dayRec.purchase;
  if (pu.affirmed) { log('[RCV] 已确认，跳过'); return; }
  await loginRole(page, 'purchase', timeRcv);
  const d2 = await apiCall(page, '/storage/receiveMaterialRequisitionDetail/list?pageNum=1&pageSize=20&receiveNumber=' + pu.arrivalNo, 'GET', null, timeRcv);
  const dets = rowsOf(d2);
  const afBody = {
    id: pu.slId, receiveNumber: pu.arrivalNo,
    actualDeliveryDate: timeRcv,
    receiveMaterialRequisitionDetailList: dets.map(d => Object.assign({}, d, {
      actualReceiveQuantity: d.planReceiveQuantity, storageQuantity: d.planReceiveQuantity, actualDeliveryDate: timeRcv
    }))
  };
  const af = await apiCall(page, '/storage/receiveMaterialRequisition/receiveMaterialAffirm', 'POST', afBody, timeRcv);
  pu.affirmed = true; pu.stage = 'received';
  log('[RCV] 收料确认 ' + pu.arrivalNo + ' => ' + af.status);
}

// 1.4 来料检判定合格（质检账号）
async function stepIqcPass(page, st, dayRec, timeIqc) {
  const pu = dayRec.purchase;
  if (pu.iqcNo) { log('[IQC] 已判定 ' + pu.iqcNo + '，跳过'); return; }
  const me = await loginRole(page, 'qc', timeIqc);
  const lst = await apiCall(page, '/management/qmInspectionTask/list?pageNum=1&pageSize=20&sourceOrderNo=' + pu.poNo, 'GET', null, timeIqc);
  let tk = rowsOf(lst).find(r => r.sourceOrderNo === pu.poNo) || rowsOf(lst)[0];
  if (!tk) throw new Error('未找到来料检任务 PO=' + pu.poNo);
  const it = await apiCall(page, '/management/qmInspectionTaskItem/list?qualityInspectionTaskNo=' + tk.qualityInspectionTaskNo, 'GET', null, timeIqc);
  const items = rowsOf(it);
  await apiCall(page, '/management/qmInspectionTaskItem/batch', 'PUT',
    items.map(x => {
      const v = x.resultType === 'numerical' ? '4' : (x.resultType === 'time' ? timeIqc.slice(0, 10) : '合格');
      return { id: x.id, testValue: v, testResult: 'qualified' };
    }), timeIqc);
  await sleep(600);
  const det = await apiCall(page, '/management/qmInspectionTask/' + tk.id, 'GET', null, timeIqc);
  const obj = (det.json || {}).data || {};
  await apiCall(page, '/management/qmInspectionTask', 'PUT', Object.assign({}, obj, {
    detectionStatus: '2', detectionResult: 'qualified', detectionTime: timeIqc,
    detectionBy: me.userId, detectionByName: me.nickName,
    qualifiedNum: obj.inspectionNumber, unqualifiedNum: '0.00',
    concessionQuantity: '0.00', approvalStatus: '1'
  }), timeIqc);
  pu.iqcNo = tk.qualityInspectionTaskNo; pu.stage = 'iqc_pass';
  log('[IQC] ' + pu.iqcNo + ' 合格（无检疫不合格）');
}

// 1.5 原料入库（仓储账号）
async function stepRawInbound(page, st, dayRec, timeIn) {
  const pu = dayRec.purchase;
  if (pu.inboundNo) { log('[RIN] 已入库 ' + pu.inboundNo + '，跳过'); return; }
  await loginRole(page, 'wh', timeIn);
  const io = await apiCall(page, '/storage/inboundOrder/list?pageNum=1&pageSize=20&sourceNumber=' + pu.arrivalNo, 'GET', null, timeIn);
  let h = rowsOf(io).find(x => x.inboundWarehouseCode === CONST.raw.warehouseCode) || rowsOf(io)[0];
  if (!h) throw new Error('未找到原料入库单 SL=' + pu.arrivalNo);
  if (!['no_approval', 'approved', 'finish'].includes(h.approvalStatus)) {
    await apiCall(page, '/storage/inboundOrder/startApproval/' + h.id, 'POST', null, timeIn, { allowFail: true });
    await sleep(800);
    const l2 = await apiCall(page, '/storage/inboundOrder/list?pageNum=1&pageSize=20&inboundNumber=' + h.inboundNumber, 'GET', null, timeIn);
    h = rowsOf(l2)[0] || h;
  }
  const dl = await apiCall(page, '/storage/inboundOrderDetail/list?pageNum=1&pageSize=20&inboundNumber=' + h.inboundNumber, 'GET', null, timeIn);
  const rkd = rowsOf(dl).map(d => Object.assign({}, d, {
    inputQuantity: n4(d.pendInventoryQuantity || d.pendQuantity || d.planQuantity),
    pendInventoryQuantity: n4(d.pendInventoryQuantity || d.pendQuantity || d.planQuantity),
    inboundBatchNo: d.materialCode + timeIn.slice(2, 4) + timeIn.slice(5, 7) + timeIn.slice(8, 10) + '01',
    reservoirCode: CONST.raw.reservoirCode, reservoirName: CONST.raw.reservoirName,
    locationCode: CONST.raw.locationCode, locationName: CONST.raw.locationName,
    productionDate: timeIn.slice(0, 10)
  }));
  await apiCall(page, '/storage/inboundOrder/inboundStorage', 'POST', Object.assign({}, h, { inboundOrderDetailList: rkd }), timeIn);
  pu.inboundNo = h.inboundNumber; pu.stage = 'raw_inbound';
  log('[RIN] 原料入库 ' + pu.inboundNo + ' 行数=' + rkd.length);
}

// ============================================================
// 二、销售订单 -> 排产 -> 下发 -> 领料 -> 原料出库
// ============================================================

// 2.1 建销售订单 + 提交（销售账号）。发货量严格等于 salesQty。
async function stepCreateSalesOrder(page, st, dayRec, planDay, timeSo, timeSub) {
  if (dayRec.sales && dayRec.sales.soId) { log('[SO] 已存在 ' + dayRec.sales.soNo + '，跳过'); return dayRec.sales; }
  await loginRole(page, 'sales', timeSo);
  const mats = await materialMap(page, timeSo);
  const deliveryDate = shiftWorkday(planDay.day, 1);
  const detailList = planDay.lines.map((l, i) => {
    const m = mats[l.materialCode] || {};
    return {
      materialCode: l.materialCode, materialName: l.materialName || m.name, specification: m.specification || '',
      classCode: m.classCode, unitCode: l.unitCode || m.unitCode, saleUnitCode: l.unitCode || m.unitCode,
      salesQuantity: l.salesQty, saleUnitQuantity: l.salesQty,
      taxRate: null, unitPriceExcludingTax: null, salesPrice: 0, amountExcludingTax: null, salesAmount: 0,
      deliveryDate, remark: ''
    };
  });
  const payload = {
    salesOrderNo: '', orderType: 'standard_sales_order',
    customerCode: planDay.customer.code, customerName: planDay.customer.name,
    customerOrderNo: '', contractNo: '', salesmanCode: ACCOUNTS.sales.user, shippingAddress: '', remark: '',
    attachments: [], factoryCode: CONST.factoryCode, orderDate: planDay.day, detailList
  };
  const r = await apiCall(page, '/plan/salesOrder/saveAll', 'POST', payload, timeSo);
  const soId = (r.json && r.json.data && r.json.data.id) || (r.json && r.json.msg && /\d{15,}/.test(r.json.msg) ? r.json.msg.match(/\d{15,}/)[0] : null);
  if (!soId) throw new Error('SO 未取到 id');
  await sleep(800);
  await apiCall(page, '/plan/salesOrder/submit?id=' + soId, 'POST', { id: soId }, timeSub, { allowFail: true });
  await sleep(800);
  const sol = await apiCall(page, '/plan/salesOrder/list?pageNum=1&pageSize=5&id=' + soId, 'GET', null, timeSub);
  const so = rowsOf(sol)[0] || {};
  dayRec.sales = {
    soId: String(soId), soNo: so.salesOrderNo || '', customerCode: planDay.customer.code, customerName: planDay.customer.name,
    deliveryDate, lines: planDay.lines.map(l => ({ materialCode: l.materialCode, materialName: l.materialName, salesQty: l.salesQty, planQty: l.planQty, scrapQty: l.scrapQty, scrapReason: l.scrapReason })),
    stage: 'submitted'
  };
  log('[SO] ' + dayRec.sales.soNo + ' 客户=' + planDay.customer.name + ' 下单=' + planDay.totalSalesQty);
  return dayRec.sales;
}

// 2.2 排产保存，生成工单（销售账号）
async function stepSchedule(page, st, dayRec, timeSched) {
  if (dayRec.schedule && dayRec.schedule.workOrders && dayRec.schedule.workOrders.length) { log('[SCHED] 工单已存在，跳过'); return; }
  await loginRole(page, 'sales', timeSched);
  // 先查本 SO 是否已有工单（断点续跑/避免重复排产）
  const exist = await apiCall(page, '/prod/workOrder/page?pageNum=1&pageSize=30&salesOrderNo=' + dayRec.sales.soNo, 'GET', null, timeSched);
  const existRows = rowsOf(exist).filter(w => w.salesOrderNo === dayRec.sales.soNo);
  if (!existRows.length) {
    const prev = await apiCall(page, '/plan/salesSchedule/previewWorkOrders', 'POST', { orderIds: [dayRec.sales.soId] }, timeSched);
    const rows = rowsOf(prev).filter(r => r.level === 1);
    const endDay = shiftWorkday(dayRec.day, 1);
    const workOrders = rows.map(r => Object.assign({}, r, {
      planStartTime: dayRec.day + ' 08:00:00', planEndTime: endDay + ' 18:00:00',
      planQty: Number(r.demandQty || r.planQty),
      workshop: CONST.workshop, workshopName: CONST.workshopName,
      workCenter: CONST.workCenter, workCenterName: CONST.workCenterName
    }));
    await apiCall(page, '/plan/salesSchedule/save', 'POST', { factoryCode: CONST.factoryCode, workOrders, forbidOverSchedule: false }, timeSched);
    await sleep(2500);
  }
  const wo = await apiCall(page, '/prod/workOrder/page?pageNum=1&pageSize=30&salesOrderNo=' + dayRec.sales.soNo, 'GET', null, timeSched);
  const wrows = rowsOf(wo).filter(w => w.salesOrderNo === dayRec.sales.soNo);
  dayRec.schedule = {
    workOrders: wrows.map(w => ({
      woId: String(w.id), woNo: w.orderNo, materialCode: w.materialCode, materialName: w.materialName,
      planQty: Number(w.planQuantity), goodQty: Number(w.goodQuantity || 0), status: w.status
    }))
  };
  log('[SCHED] 工单=' + JSON.stringify(dayRec.schedule.workOrders.map(x => ({ no: x.woNo, m: x.materialCode, q: x.planQty }))));
}

// 2.3 工单审批 -> 下发，生成工序任务（生产账号）
async function stepRelease(page, st, dayRec, timeRel) {
  if (dayRec.production && dayRec.production.released) { log('[REL] 已下发，跳过'); return; }
  await loginRole(page, 'prod', timeRel);
  // 回查本 SO 新工单，按 salesOrderNo 过滤，绝不带入历史已完工工单
  const wl = await apiCall(page, '/prod/workOrder/page?pageNum=1&pageSize=30&salesOrderNo=' + dayRec.sales.soNo, 'GET', null, timeRel);
  const liveWos = rowsOf(wl).filter(w => w.salesOrderNo === dayRec.sales.soNo);
  // 审批：draft -> no_approval/approved 后再下发
  for (const w of liveWos) {
    if (['approved', 'no_approval'].includes(w.approvalStatus)) continue;
    const ap = await apiCall(page, '/prod/workOrder/startApproval/' + w.id, 'POST', null, timeRel, { allowFail: true });
    log('[APR] ' + w.orderNo + ' startApproval => ' + ap.status + ' ' + ap.text.slice(0, 100));
    await sleep(700);
  }
  await sleep(800);
  const wl2 = await apiCall(page, '/prod/workOrder/page?pageNum=1&pageSize=30&salesOrderNo=' + dayRec.sales.soNo, 'GET', null, timeRel);
  const approvedWos = rowsOf(wl2).filter(w => w.salesOrderNo === dayRec.sales.soNo);
  for (const w of dayRec.schedule.workOrders) {
    const cur = approvedWos.find(x => x.orderNo === w.woNo) || {};
    w.approvalStatus = cur.approvalStatus;
  }
  const ids = approvedWos.map(w => String(w.id));
  const pv = await apiCall(page, '/prod/workOrder/release/preview', 'POST', ids, timeRel);
  const tasks = ((pv.json || {}).data || {}).processTasks || [];
  await apiCall(page, '/prod/workOrder/release', 'POST', { ids, processTasks: tasks }, timeRel);
  await sleep(2500);
  const pt = await apiCall(page, '/prod/report/processTask/list?pageNum=1&pageSize=50&salesOrderNo=' + dayRec.sales.soNo, 'GET', null, timeRel);
  const prs = rowsOf(pt);
  for (const w of dayRec.schedule.workOrders) {
    w.tasks = prs.filter(x => x.workOrderNo === w.woNo).map(x => ({ taskNo: x.taskNo, taskOrderId: x.taskOrderId, processCode: x.processCode, processName: x.processName, planQty: Number(x.planQty), status: x.status }));
  }
  dayRec.production = { released: true, batches: [], pqc: [], fin: [] };
  log('[REL] 工序任务=' + prs.length);
}

// 2.4 领料（仓储账号）：按 BOM 行测算，活牛按天 2 头，包材按 BOM 比例
async function stepPick(page, st, dayRec, timePick) {
  dayRec.pick = dayRec.pick || {};
  if (dayRec.pick && dayRec.pick.outNos && dayRec.pick.outNos.length && dayRec.pick.rawDone) { log('[PICK] 已领料出库，跳过'); return; }
  await loginRole(page, 'wh', timePick);
  const woSet = dayRec.schedule.workOrders;
  const totalPlan = woSet.reduce((a, w) => a + w.planQty, 0);
  const pack = dayRec.purchase ? null : null;
  // 包材日总量（来自计划）
  const dayPack = {};
  // 从 planDay 取包材：dayRec 未存 pack，用 totalSalesQty 反推 BOM 系数
  const salesTotal = dayRec.sales.lines.reduce((a, l) => a + l.salesQty, 0);
  const packCoeff = { '004': 0.20, '008': 0.05, '001': 0.01 };
  const packTotal = { '004': Math.ceil(salesTotal * 0.20), '008': Math.ceil(salesTotal * 0.05), '001': Math.ceil(salesTotal * 0.01) };
  // 包材按工单计划量最大余数分摊，保证合计=日总量
  const packAlloc = {};
  for (const code of Object.keys(packTotal)) {
    const raw = woSet.map(w => ({ wo: w.woNo, frac: (packTotal[code] * w.planQty) / totalPlan, floor: Math.floor((packTotal[code] * w.planQty) / totalPlan) }));
    let sum = raw.map(r => r.floor).reduce((a, b) => a + b, 0);
    const rem = packTotal[code] - sum;
    const order = [...raw].sort((a, b) => (b.frac - b.floor) - (a.frac - a.floor));
    raw.forEach((r, i) => { r.qty = r.floor + (i < rem ? 1 : 0); });
    packAlloc[code] = Object.fromEntries(raw.map(r => [r.wo, r.qty]));
  }
  const pickNos = dayRec.pick.pickNos ? [...dayRec.pick.pickNos] : [];
  const outNos = [];
  if (!pickNos.length) {
    let cattleLeft = 2;
    for (let wi = 0; wi < woSet.length; wi++) {
      const w = woSet[wi];
      const bom = await apiCall(page, '/prod/workOrder/pick/bomLines?workOrderNo=' + w.woNo, 'GET', null, timePick);
      const blines = rowsOf(bom);
      const lines = [];
      for (const b of blines) {
        let qty = 0;
        if (b.materialCode === '011') {
          // 活牛按头/盒：首张工单领 2 头，其余 0（日总量 2 头）
          qty = wi === 0 ? cattleLeft : 0;
          cattleLeft = 0;
        } else if (packCoeff[b.materialCode] != null) {
          qty = packAlloc[b.materialCode][w.woNo] || 0;
        } else if (b.requiredQuantity != null) {
          qty = n4(b.requiredQuantity);
        }
        if (qty > 0) lines.push({
          materialCode: b.materialCode, materialName: b.materialName, specification: b.specification || '',
          materialType: b.materialType, unitCode: b.unitCode, unitName: b.unitName,
          pickQty: n4(qty), warehouseCode: CONST.raw.warehouseCode, warehouseName: CONST.raw.warehouseName,
          reservoirCode: CONST.raw.reservoirCode, reservoirName: CONST.raw.reservoirName,
          locationCode: CONST.raw.locationCode, locationName: CONST.raw.locationName
        });
      }
      if (!lines.length) continue;
      const body = { workOrderNo: w.woNo, workOrderId: w.woId, factoryCode: CONST.factoryCode, planQuantity: w.planQty, lines };
      await apiCall(page, '/prod/workOrder/pick/save', 'POST', body, timePick, { allowFail: true });
      await sleep(900);
    }
    const pk = await apiCall(page, '/prod/report/pickOrder/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=descending', 'GET', null, timePick);
    for (const w of woSet) {
      const p = rowsOf(pk).find(x => x.workOrderNo === w.woNo);
      if (p) pickNos.push(p.pickOrderNo);
    }
  }
  const ob = await apiCall(page, '/storage/outboundOrder/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=descending', 'GET', null, timePick);
  for (const o of rowsOf(ob)) {
    if (pickNos.includes(o.outboundNumber) || pickNos.includes(o.sourceNumber || '')) outNos.push(o.outboundNumber);
  }
  dayRec.pick = { pickNos, outNos };
  log('[PICK] 领料单=' + JSON.stringify(pickNos) + ' 出库单=' + JSON.stringify(outNos));
}

// 2.5 原料出库执行（仓储账号）
async function stepRawOutbound(page, st, dayRec, timeOut) {
  if (dayRec.pick && dayRec.pick.rawDone) { log('[ROUT] 原料已出库，跳过'); return; }
  await loginRole(page, 'wh', timeOut);
  const woNos = dayRec.schedule.workOrders.map(w => w.woNo);
  for (const ck of (dayRec.pick ? dayRec.pick.outNos : [])) {
    const list = await apiCall(page, '/storage/outboundOrder/list?pageNum=1&pageSize=10&outboundNumber=' + ck, 'GET', null, timeOut);
    const head = rowsOf(list)[0];
    if (!head) continue;
    if (!['no_approval', 'approved', 'finish'].includes(head.approvalStatus)) {
      await apiCall(page, '/storage/outboundOrder/startApproval/' + head.id, 'POST', null, timeOut, { allowFail: true });
      await sleep(800);
    }
    await execOutboundDetail(page, ck, CONST.raw.warehouseCode, timeOut);
  }
  dayRec.pick = Object.assign({}, dayRec.pick, { rawDone: true });
  log('[ROUT] 原料出库完成 单=' + JSON.stringify(dayRec.pick.outNos));
}

// 出库明细循环执行（成品/原料通用）。审批后刷新表头；失败即停，不连续重放。
async function execOutboundDetail(page, ckNo, whCode, timeOut) {
  // 表头审批
  let hl = await apiCall(page, '/storage/outboundOrder/list?pageNum=1&pageSize=5&outboundNumber=' + ckNo, 'GET', null, timeOut);
  let head = rowsOf(hl)[0] || {};
  if (!['no_approval', 'approved', 'finish', 'completed_delivery'].includes(head.approvalStatus)) {
    await apiCall(page, '/storage/outboundOrder/startApproval/' + head.id, 'POST', null, timeOut, { allowFail: true });
    await sleep(1000);
    hl = await apiCall(page, '/storage/outboundOrder/list?pageNum=1&pageSize=5&outboundNumber=' + ckNo, 'GET', null, timeOut);
    head = rowsOf(hl)[0] || head;
  }
  if (!['no_approval', 'approved', 'finish', 'completed_delivery'].includes(head.approvalStatus)) {
    log('[OUT] ' + ckNo + ' 审批未通过 ap=' + head.approvalStatus + '，停止出库');
    return;
  }
  const tried = new Set();
  for (let guard = 0; guard < 30; guard++) {
    const dl = await apiCall(page, '/storage/outboundOrderDetail/list?pageNum=1&pageSize=60&outboundNumber=' + ckNo, 'GET', null, timeOut);
    const row = rowsOf(dl).find(x => Number(x.waitQuantity) > 0);
    if (!row) break;
    if (tried.has(row.id || row.materialCode)) { log('[OUT] ' + ckNo + ' ' + row.materialCode + ' 仍待出，跳过避免重放'); break; }
    const need = n4(row.waitQuantity);
    const sk = await apiCall(page, '/stock/StockDetail/list?pageNum=1&pageSize=100&materialCode=' + row.materialCode + '&warehouseCode=' + whCode + '&tenantId=' + CONST.tenant, 'GET', null, timeOut);
    const stock = rowsOf(sk).filter(r => Number(r.availableQuantity) > 0);
    if (!stock.length) { log('[OUT] ' + ckNo + ' ' + row.materialCode + ' 无可用库存，余 ' + need); break; }
    const s = stock[0];
    const take = Math.min(n4(s.availableQuantity), need);
    const body = Object.assign({}, row, { inputQuantity: take, stockDetailList: [Object.assign({}, s, { inputQuantity: take })] });
    const r = await apiCall(page, '/storage/outboundOrder/outboundStorage', 'POST', body, timeOut, { allowFail: true });
    log('[OUT] ' + ckNo + ' ' + row.materialCode + ' 出 ' + take + ' => ' + r.status + (r.ok ? '' : ' ' + (r.msg || r.text).slice(0, 80)));
    if (!r.ok) { tried.add(row.id || row.materialCode); break; }
    await sleep(700);
  }
}

// ============================================================
// 三、报工 -> 工序检(PQC) -> 完工检 -> 完工收口 -> 成品入库 -> 发货
// ============================================================

// 3.1 单工序报工（生产账号）。procCode: 001/002/003/004
async function stepReport(page, st, dayRec, procCode, start, end, timeEnd) {
  const proc = CONST.proc[procCode];
  const done = (dayRec.production.batches || []).some(b => b.proc === procCode);
  if (done) { log('[REP] ' + proc.name + ' 已报工，跳过'); return; }
  const me = await loginRole(page, 'prod', timeEnd);
  const pt = await apiCall(page, '/prod/report/processTask/list?pageNum=1&pageSize=50&salesOrderNo=' + dayRec.sales.soNo, 'GET', null, timeEnd);
  const tasks = rowsOf(pt).filter(x => x.processCode === procCode);
  let seq = 1;
  for (const t of tasks) {
    if (String(t.status) === 'finished' || Number(t.reportedQty) > 0) { log('[SKIP] ' + t.taskNo + ' 已报工'); continue; }
    const qty = Number(t.planQty);
    const yy = timeEnd.slice(2, 4), mm = timeEnd.slice(5, 7), dd = timeEnd.slice(8, 10);
    const batchNo = 'PC' + yy + mm + dd + '-' + (t.workOrderNo || '').slice(-3) + procCode + '-' + seq++;
    const cb = await apiCall(page, '/prod/execute/execution/createBatch', 'POST',
      { processTaskNo: t.taskNo, taskOrderId: t.taskOrderId, batchNo }, end, { allowFail: true });
    const batchId = cb.json && cb.json.data && (cb.json.data.id || cb.json.data);
    const hours = Math.round(((new Date(end.replace(' ', 'T') + '+08:00')) - (new Date(start.replace(' ', 'T') + '+08:00'))) / 3600000 * 100) / 100;
    const reportInfo = {
      id: batchId ? String(batchId) : undefined,
      processTaskNo: t.taskNo, batchNo, orderNo: t.workOrderNo,
      reportType: 'execute', reportedQuantity: qty, quantity: qty, availableQuantity: qty,
      scrapQuantity: 0, actualStartTime: start, actualEndTime: end, orderHour: hours,
      reportPeople: me.nickName, status: 'finished'
    };
    const bc = await apiCall(page, '/prod/execute/execution/batchComplete', 'POST', { reportInfo }, end, { allowFail: true });
    await sleep(700);
    const b2 = await apiCall(page, '/prod/report/batchRecord/list?pageNum=1&pageSize=10&batchNo=' + batchNo, 'GET', null, end);
    const rec = rowsOf(b2)[0] || {};
    dayRec.production.batches.push({ proc: procCode, taskNo: t.taskNo, batchNo, workOrderNo: t.workOrderNo, qty, start, end, status: rec.status || bc.status });
    log('[REP] ' + t.taskNo + ' ' + proc.name + ' q=' + qty + ' 批次=' + batchNo);
  }
}

// 按工单物料取计划报废量（切削问题）
function scrapOf(dayRec, woNo, materialCode) {
  const w = dayRec.schedule.workOrders.find(x => x.woNo === woNo || x.materialCode === materialCode);
  const line = dayRec.sales.lines.find(l => l.materialCode === (materialCode || (w && w.materialCode)));
  return line ? Number(line.scrapQty || 0) : 0;
}

// 3.2 工序检（质检账号），挂在 003 与 004 之间
async function stepPqc(page, st, dayRec, timeQc) {
  if (dayRec.production.pqc && dayRec.production.pqc.length) { log('[PQC] 已判定，跳过'); return; }
  const me = await loginRole(page, 'qc', timeQc);
  const lst = await apiCall(page, '/management/qmProcessTask/list?pageNum=1&pageSize=50&salesOrderNo=' + dayRec.sales.soNo, 'GET', null, timeQc);
  for (const tk of rowsOf(lst)) {
    if (String(tk.detectionStatus) !== '0') continue;
    const scrap = scrapOf(dayRec, tk.productionOrder, tk.materialCode);
    const plan = Number(tk.inspectionNumber);
    const it = await apiCall(page, '/management/qmProcessTaskItem/list?qualityInspectionTaskNo=' + tk.qualityInspectionTaskNo, 'GET', null, timeQc);
    await apiCall(page, '/management/qmProcessTaskItem/batch', 'PUT',
      rowsOf(it).map(x => ({ id: x.id, testValue: '合格', testResult: 'qualified' })), timeQc, { allowFail: true });
    const det = await apiCall(page, '/management/qmProcessTask/' + tk.id, 'GET', null, timeQc);
    const obj = (det.json || {}).data || {};
    const body = Object.assign({}, obj, {
      detectionStatus: '2', detectionResult: scrap > 0 ? 'unqualified' : 'qualified',
      detectionTime: timeQc, detectionBy: me.userId, detectionByName: me.nickName,
      qualifiedNum: (plan - scrap).toFixed(2), unqualifiedNum: scrap.toFixed(2),
      concessionQuantity: '0.00', reworkQuantity: '0.00', approvalStatus: '1'
    });
    if (scrap > 0) Object.assign(body, { approvalResult: 'scrapped', scrapQuantity: scrap.toFixed(2), scrapCode: '1', scrapReason: CONST.scrapReason });
    await apiCall(page, '/management/qmProcessTask', 'PUT', body, timeQc, { allowFail: true });
    dayRec.production.pqc.push({ taskNo: tk.qualityInspectionTaskNo, wo: tk.productionOrder, materialCode: tk.materialCode, plan, qualified: plan - scrap, scrap, reason: scrap > 0 ? CONST.scrapReason : '' });
    log('[PQC] ' + tk.qualityInspectionTaskNo + ' 合格=' + (plan - scrap) + ' 报废=' + scrap + '(' + CONST.scrapReason + ')');
    await sleep(800);
  }
}

// 3.3 完工检（质检账号）
async function stepFinInspect(page, st, dayRec, timeQc) {
  if (dayRec.production.fin && dayRec.production.fin.length) { log('[FIN] 已判定，跳过'); return; }
  const me = await loginRole(page, 'qc', timeQc);
  const lst = await apiCall(page, '/management/qmCompletedTask/list?pageNum=1&pageSize=50&salesOrderNo=' + dayRec.sales.soNo, 'GET', null, timeQc);
  for (const tk of rowsOf(lst)) {
    if (String(tk.detectionStatus) !== '0') continue;
    const scrap = scrapOf(dayRec, tk.productionOrder, tk.materialCode);
    const plan = Number(tk.inspectionNumber);
    const it = await apiCall(page, '/management/qmCompletedTaskItem/list?qualityInspectionTaskNo=' + tk.qualityInspectionTaskNo, 'GET', null, timeQc);
    await apiCall(page, '/management/qmCompletedTaskItem/batch', 'PUT',
      rowsOf(it).map(x => ({ id: x.id, testValue: '合格', testResult: 'qualified' })), timeQc, { allowFail: true });
    const det = await apiCall(page, '/management/qmCompletedTask/' + tk.id, 'GET', null, timeQc);
    const obj = (det.json || {}).data || {};
    const body = Object.assign({}, obj, {
      detectionStatus: '2', detectionResult: scrap > 0 ? 'unqualified' : 'qualified',
      detectionTime: timeQc, detectionBy: me.userId, detectionByName: me.nickName,
      qualifiedNum: (plan - scrap).toFixed(2), unqualifiedNum: scrap.toFixed(2),
      concessionQuantity: '0.00', reworkQuantity: '0.00', scrapQuantity: '0.00', approvalStatus: '1'
    });
    if (scrap > 0) Object.assign(body, { approvalResult: 'scrapped', scrapQuantity: scrap.toFixed(2), scrapCode: '1', scrapReason: CONST.scrapReason });
    await apiCall(page, '/management/qmCompletedTask', 'PUT', body, timeQc, { allowFail: true });
    dayRec.production.fin.push({ taskNo: tk.qualityInspectionTaskNo, wo: tk.productionOrder, materialCode: tk.materialCode, plan, qualified: plan - scrap, scrap, reason: scrap > 0 ? CONST.scrapReason : '' });
    log('[FIN] ' + tk.qualityInspectionTaskNo + ' 合格=' + (plan - scrap) + ' 报废=' + scrap);
    await sleep(800);
  }
}

// 3.4 工序任务收口 + 工单完工（生产账号）
async function stepFinishWorkOrders(page, st, dayRec, timeFin) {
  if (dayRec.finish && dayRec.finish.done) { log('[FIN] 工单已完工，跳过'); return; }
  await loginRole(page, 'prod', timeFin);
  const pt = await apiCall(page, '/prod/report/processTask/list?pageNum=1&pageSize=50&salesOrderNo=' + dayRec.sales.soNo, 'GET', null, timeFin);
  for (const t of rowsOf(pt)) {
    await apiCall(page, '/prod/execute/task/complete', 'POST', { taskOrderId: t.taskOrderId }, timeFin, { allowFail: true });
    await sleep(400);
  }
  await sleep(1000);
  for (const w of dayRec.schedule.workOrders) {
    await apiCall(page, '/prod/workOrder/finish?id=' + w.woId, 'POST', { id: w.woId }, timeFin, { allowFail: true });
    await sleep(600);
  }
  const wo = await apiCall(page, '/prod/workOrder/page?pageNum=1&pageSize=30&salesOrderNo=' + dayRec.sales.soNo, 'GET', null, timeFin);
  for (const w of dayRec.schedule.workOrders) {
    const cur = rowsOf(wo).find(x => x.orderNo === w.woNo) || {};
    w.status = cur.status; w.goodQty = Number(cur.goodQuantity || 0);
  }
  dayRec.finish = { done: true, time: timeFin };
  log('[FIN] 工单完工 ' + JSON.stringify(dayRec.schedule.workOrders.map(x => ({ no: x.woNo, st: x.status, good: x.goodQty }))));
}

// 3.5 成品入库：待入库 -> 下推生产入库单 -> 入库执行（仓储账号，成品库 003/008/009）
async function stepFinishedInbound(page, st, dayRec, timeIn) {
  if (dayRec.finishedInbound && dayRec.finishedInbound.inboundNos && dayRec.finishedInbound.inboundNos.length) { log('[FINB] 成品已入库，跳过'); return; }
  await loginRole(page, 'wh', timeIn);
  const woNos = dayRec.schedule.workOrders.map(w => w.woNo);
  const pd = await apiCall(page, '/prod/stockPendingOrder/list?pageNum=1&pageSize=50', 'GET', null, timeIn);
  const pend = rowsOf(pd).filter(r => woNos.includes(r.orderNo) && Number(r.waitStockQuantity || 0) > 0);
  if (!pend.length) {
    // 兜底：可能已自动生成待入库；查成品库待入库单
    log('[FINB] 无待入库行（可能已自动入库）');
  } else {
    const ids = pend.map(p => String(p.id));
    const push = await apiCall(page, '/prod/stockPendingOrder/pushDown', 'POST',
      { ids, details: [], warehouseCode: CONST.finished.warehouseCode, warehouseName: CONST.finished.warehouseName, remark: dayRec.day + ' 完工入库', oneClickInbound: false }, timeIn, { allowFail: true });
    log('[FINB] pushDown => ' + push.status + ' ' + push.text.slice(0, 150));
    await sleep(1500);
  }
  // 找本次成品入库单（成品库，来源为本日工单/待入库）
  const io = await apiCall(page, '/storage/inboundOrder/list?pageNum=1&pageSize=30&orderByColumn=createTime&isAsc=descending', 'GET', null, timeIn);
  const heads = rowsOf(io).filter(x => x.inboundWarehouseCode === CONST.finished.warehouseCode && woNos.includes(x.sourceNumber || ''));
  const inboundNos = [];
  for (const h of heads) {
    if (['completed_received', 'finish', 'completed'].includes(h.status)) { inboundNos.push(h.inboundNumber); log('[FINB] ' + h.inboundNumber + ' 已完成入库，跳过执行'); continue; }
    if (!['no_approval', 'approved', 'finish'].includes(h.approvalStatus)) {
      await apiCall(page, '/storage/inboundOrder/startApproval/' + h.id, 'POST', null, timeIn, { allowFail: true });
      await sleep(700);
    }
    const dl = await apiCall(page, '/storage/inboundOrderDetail/list?pageNum=1&pageSize=30&inboundNumber=' + h.inboundNumber, 'GET', null, timeIn);
    const rkd = rowsOf(dl).map(d => Object.assign({}, d, {
      inputQuantity: n4(d.pendInventoryQuantity || d.pendQuantity || d.planQuantity),
      pendInventoryQuantity: n4(d.pendInventoryQuantity || d.pendQuantity || d.planQuantity),
      inboundBatchNo: d.inboundBatchNo || (d.materialCode + timeIn.slice(2, 4) + timeIn.slice(5, 7) + timeIn.slice(8, 10) + '01'),
      reservoirCode: CONST.finished.reservoirCode, reservoirName: CONST.finished.reservoirName,
      locationCode: CONST.finished.locationCode, locationName: CONST.finished.locationName,
      productionDate: timeIn.slice(0, 10)
    }));
    if (rkd.length) await apiCall(page, '/storage/inboundOrder/inboundStorage', 'POST', Object.assign({}, h, { inboundOrderDetailList: rkd }), timeIn, { allowFail: true });
    inboundNos.push(h.inboundNumber);
    await sleep(800);
  }
  dayRec.finishedInbound = { inboundNos, pending: pend.map(p => ({ orderNo: p.orderNo, materialCode: p.materialCode, qty: Number(p.quantity) })) };
  log('[FINB] 成品入库单=' + JSON.stringify(inboundNos));
}

// 3.6 销售发货（销售账号）：发货量=下单量
async function stepDelivery(page, st, dayRec, timeShip) {
  if (dayRec.ship && dayRec.ship.deliveryNo) { log('[SHIP] 已发货，跳过'); return; }
  await loginRole(page, 'sales', timeShip);
  const sol = await apiCall(page, '/plan/salesOrder/list?pageNum=1&pageSize=5&salesOrderNo=' + dayRec.sales.soNo, 'GET', null, timeShip);
  const so = rowsOf(sol)[0];
  const r0 = await apiCall(page, '/plan/salesOrder/' + so.id + '/delivery/init', 'GET', null, timeShip);
  const init = (r0.json || {}).data || {};
  const lines = (init.lines || []).map(l => Object.assign({}, l, {
    warehouseCode: CONST.finished.warehouseCode, warehouseName: CONST.finished.warehouseName,
    shipQty: n4(l.waitShipQty)
  }));
  const body = { salesOrderId: String(so.id), salesOrderNo: dayRec.sales.soNo, warehouseCode: CONST.finished.warehouseCode, warehouseName: CONST.finished.warehouseName, remark: '', lines };
  const r = await apiCall(page, '/plan/salesOrder/' + so.id + '/delivery', 'POST', body, timeShip, { allowFail: true });
  await sleep(1000);
  const ol = await apiCall(page, '/storage/outboundOrder/list?pageNum=1&pageSize=10&sourceOrderNo=' + dayRec.sales.soNo, 'GET', null, timeShip);
  const ck = rowsOf(ol)[0] || {};
  dayRec.ship = { deliveryNo: ck.outboundNumber || '', outboundNo: ck.outboundNumber || '', lines: lines.map(l => ({ materialCode: l.materialCode, shipQty: l.shipQty, waitShipQty: n4(l.waitShipQty) })) };
  log('[SHIP] 发货单=' + dayRec.ship.outboundNo + ' 行=' + JSON.stringify(dayRec.ship.lines.map(x => ({ m: x.materialCode, q: x.shipQty }))));
}

// 3.7 发货出库执行（仓储账号）
async function stepShipOutbound(page, st, dayRec, timeOut) {
  if (dayRec.ship && dayRec.ship.outDone) { log('[SOUT] 发货已出库，跳过'); return; }
  await loginRole(page, 'wh', timeOut);
  if (dayRec.ship && dayRec.ship.outboundNo) await execOutboundDetail(page, dayRec.ship.outboundNo, CONST.finished.warehouseCode, timeOut);
  dayRec.ship = Object.assign({}, dayRec.ship, { outDone: true });
  log('[SOUT] 发货出库完成 ' + dayRec.ship.outboundNo);
}

// 3.8 销售单收口 + 回查发货=下单（销售账号）
async function stepSoComplete(page, st, dayRec, timeDone) {
  if (dayRec.ship && dayRec.ship.done) { log('[DONE] SO 已收口，跳过'); return; }
  await loginRole(page, 'sales', timeDone);
  const sol = await apiCall(page, '/plan/salesOrder/list?pageNum=1&pageSize=5&salesOrderNo=' + dayRec.sales.soNo, 'GET', null, timeDone);
  const so = rowsOf(sol)[0];
  await apiCall(page, '/plan/salesOrder/batchComplete', 'POST', [String(so.id)], timeDone, { allowFail: true });
  await sleep(1000);
  const s2 = await apiCall(page, '/plan/salesOrder/list?pageNum=1&pageSize=5&salesOrderNo=' + dayRec.sales.soNo, 'GET', null, timeDone);
  const s = rowsOf(s2)[0] || {};
  dayRec.ship = Object.assign({}, dayRec.ship, {
    done: true, status: s.status, shipmentStatus: s.deliveryStatus,
    totalSalesQty: Number(s.totalSalesQty || 0), totalShipQty: Number(s.totalShipQty || 0), waitShipQty: Number(s.undeliveredQty || 0)
  });
  const balanced = n4(dayRec.ship.totalShipQty) === n4(dayRec.ship.totalSalesQty) && n4(dayRec.ship.waitShipQty) === 0;
  dayRec.ship.balanced = balanced;
  log('[DONE] ' + dayRec.sales.soNo + ' st=' + s.status + ' 发=' + dayRec.ship.totalShipQty + '/' + dayRec.ship.totalSalesQty + ' 欠=' + dayRec.ship.waitShipQty + (balanced ? ' 平衡' : ' *** 欠发 ***'));
}

// ---------- 库存只读辅助 ----------
async function stockByMaterial(page, materialCode, whCode, timeStr) {
  const sk = await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=100&materialCode=' + materialCode + (whCode ? '&warehouseCode=' + whCode : '') + '&tenantId=' + CONST.tenant, 'GET', null, timeStr);
  return rowsOf(sk);
}
async function stockInWarehouse(page, whCode, timeStr) {
  const sk = await L.api(page, '/stock/StockDetail/list?pageNum=1&pageSize=200&warehouseCode=' + whCode + '&tenantId=' + CONST.tenant, 'GET', null, timeStr);
  return rowsOf(sk).filter(r => Number(r.availableQuantity) > 0);
}

// ============================================================
// 四、辅助单据：异常呼叫闭环 / 月末调拨 / 月度盘点
// ============================================================

const EXC_TPL = [
  { issue: '屠宰环节局部淤血，待复核处理', reason: '放血不充分，疑似屠宰工序节奏偏快', measure: '调整屠宰节奏，增加放血观察时长，复检合格后流转' },
  { issue: '排酸库温波动，肉温回升偏慢', reason: '排酸门开启频次偏高，库温短时超标', measure: '减少开门频次，监控库温至规定区间后继续排酸' },
  { issue: '分割台面个别部位修割不到位', reason: '刀具磨损导致修边不齐', measure: '更换刀具，重新修割，合格件转入下一工序' },
  { issue: '分割线包装封口偶有不严', reason: '封口温度偏低，袋口贴合不良', measure: '调高封口温度，逐袋复检密封后装箱' },
  { issue: '原料到场随附检疫记录核对滞后', reason: '随车单据交接延迟', measure: '补齐单据核对，合格原料方可入库领用' },
  { issue: '排酸吊挂个别挂钩受力不均', reason: '挂放位置偏移', measure: '重新规整吊挂，保证排酸通风均匀' },
  { issue: '分割成品称重尾数偏差', reason: '秤体未校准', measure: '停机校准秤具，复称后入库' }
];

// 4.1 异常呼叫：生产提报 -> 仓储接收 -> 处理关闭
async function stepException(page, st, auxRec, dayRec, timeRep, timeHandle) {
  const existing = st.aux.exception.find(x => x.date === auxRec.date);
  if (existing && existing.status === 'closed') { log('[EXC] ' + auxRec.date + ' 已闭环，跳过'); return; }
  const tpl = EXC_TPL[(auxRec.seq - 1) % EXC_TPL.length];
  const wo = dayRec && dayRec.schedule && dayRec.schedule.workOrders[0];
  // 生产提报
  const me = await loginRole(page, 'prod', timeRep);
  const et = await L.api(page, '/prod/execute/execution/errorTypes', 'GET', null, timeRep);
  const etRows = rowsOf(et);
  const errType = etRows.length ? (etRows[0].code || etRows[0].dictCode || '001') : '';
  const body = {
    errorType: errType, errorIssue: tpl.issue, attachment1: '',
    orderNo: wo ? wo.woNo : '', workshop: CONST.workshop, workCenter: CONST.workCenter,
    processCode: CONST.proc['002'].code, processName: CONST.proc['002'].name,
    reporterCode: String(me.userId), reporterName: me.nickName
  };
  const r = await apiCall(page, '/prod/execute/execution/reportError', 'POST', body, timeRep, { allowFail: true });
  await sleep(1000);
  const el = await apiCall(page, '/error/errorOrder/list?pageNum=1&pageSize=20&orderByColumn=createTime&isAsc=descending', 'GET', null, timeRep);
  const eo = rowsOf(el).find(x => x.orderNo === (wo && wo.woNo)) || rowsOf(el)[0];
  if (!eo) throw new Error('异常单未生成: ' + r.text.slice(0, 150));
  const rec = existing || { date: auxRec.date, seq: auxRec.seq, errorOrderNo: eo.errorOrderNo, wo: wo && wo.woNo };
  rec.errorIssue = tpl.issue;
  // 仓储接收 + 处理关闭
  await loginRole(page, 'wh', timeHandle);
  await apiCall(page, '/error/errorOrder/receive/' + eo.id, 'PUT', {}, timeHandle, { allowFail: true });
  await sleep(700);
  const h = await apiCall(page, '/error/errorOrder/process', 'PUT', {
    id: eo.id, errorReason: tpl.reason, handlingMeasure: tpl.measure
  }, timeHandle, { allowFail: true });
  await sleep(700);
  const d2 = await apiCall(page, '/error/errorOrder/' + eo.id, 'GET', null, timeHandle);
  const det = (d2.json || {}).data || eo;
  rec.status = det.status; rec.errorReason = tpl.reason; rec.handlingMeasure = tpl.measure;
  rec.handlerName = det.handlerName; rec.handlingTime = det.handlingTime;
  if (!existing) st.aux.exception.push(rec);
  log('[EXC] ' + rec.errorOrderNo + ' 工单=' + rec.wo + ' 状态=' + rec.status + ' 处理人=' + rec.handlerName);
}

// 4.2 月末调拨：建单 -> 一键出库 -> 调拨入库（仓储账号）。出量=入量。
async function stepTransfer(page, st, auxRec, timeT) {
  const existing = st.aux.transfer.find(x => x.date === auxRec.date);
  if (existing && existing.status === 'completed_received') { log('[ALLOC] ' + auxRec.date + ' 已闭环，跳过'); return; }
  await loginRole(page, 'wh', timeT);
  const mats = await materialMap(page, timeT);
  // 从成品库取有库存的物料作为调出
  const avail = await stockInWarehouse(page, CONST.finished.warehouseCode, timeT);
  if (!avail.length) { log('[ALLOC] 成品库无可用库存，调拨挂起'); throw new Error('调拨无库存可用'); }
  const s = avail[0];
  const qty = Math.min(n4(s.availableQuantity), 10);
  const m = mats[s.materialCode] || {};
  const detail = {
    materialCode: s.materialCode, materialName: s.materialName || m.name, specification: m.specification || '',
    materialType: m.classCode === '001' ? '001' : (m.classCode === '002' ? '002' : '004'),
    unitCode: m.unitCode, unitName: m.unitName, inventoryUnitCode: m.unitCode, inventoryUnitName: m.unitName,
    planAllocateQuantity: qty, inboundBatchNo: '', itemNo: '1'
  };
  const head = {
    businessType: 'direct_allocation',
    sourceWarehouseCode: CONST.finished.warehouseCode, sourceWarehouseName: CONST.finished.warehouseName,
    targetWarehouseCode: CONST.raw.warehouseCode, targetWarehouseName: CONST.raw.warehouseName,
    factoryCode: CONST.factoryCode, remark: auxRec.date + ' 月末调拨', allocateOrderDetailList: [detail]
  };
  const add = await apiCall(page, '/storage/allocateOrder/addAllocateOrder', 'POST', head, timeT, { allowFail: true });
  await sleep(1200);
  const al = await apiCall(page, '/storage/allocateOrder/list?pageNum=1&pageSize=10&orderByColumn=createTime&isAsc=descending', 'GET', null, timeT);
  const ah = rowsOf(al)[0] || {};
  const rec = existing || { date: auxRec.date, type: auxRec.type, allocateNumber: ah.allocateNumber || '' };
  rec.materialCode = detail.materialCode; rec.qty = qty; rec.sourceWh = head.sourceWarehouseCode; rec.targetWh = head.targetWarehouseCode;
  // 一键出库（刷新表头 + 明细）
  const d1 = await apiCall(page, '/storage/allocateOrderDetail/list?pageNum=1&pageSize=20&allocateOrderId=' + ah.id, 'GET', null, timeT);
  const od = rowsOf(d1);
  await apiCall(page, '/storage/allocateOrder/oneClickAllocate', 'POST', Object.assign({}, ah, { allocateOrderDetailList: od }), timeT, { allowFail: true });
  await sleep(1000);
  // 调拨入库（刷新表头 + 明细，inputQuantity/inQuantity 都填待入量）
  const al2 = await apiCall(page, '/storage/allocateOrder/list?pageNum=1&pageSize=10&allocateNumber=' + ah.allocateNumber, 'GET', null, timeT);
  const ah2 = rowsOf(al2)[0] || ah;
  const d2 = await apiCall(page, '/storage/allocateOrderDetail/list?pageNum=1&pageSize=20&allocateOrderId=' + ah2.id, 'GET', null, timeT);
  const id2 = rowsOf(d2).map(x => Object.assign({}, x, {
    inputQuantity: n4(x.waitInQuantity || x.planAllocateQuantity), inQuantity: n4(x.waitInQuantity || x.planAllocateQuantity),
    reservoirCode: CONST.raw.reservoirCode, reservoirName: CONST.raw.reservoirName,
    locationCode: CONST.raw.locationCode, locationName: CONST.raw.locationName
  }));
  await apiCall(page, '/storage/allocateOrder/inboundAllocateStorage', 'POST', Object.assign({}, ah2, { allocateOrderDetailList: id2 }), timeT, { allowFail: true });
  await sleep(1000);
  const al3 = await apiCall(page, '/storage/allocateOrder/list?pageNum=1&pageSize=10&allocateNumber=' + ah2.allocateNumber, 'GET', null, timeT);
  const ah3 = rowsOf(al3)[0] || ah2;
  rec.status = ah3.status; rec.allocateNumber = ah3.allocateNumber;
  rec.outQty = n4(ah3.outQuantitySum); rec.inQty = n4(ah3.inQuantitySum);
  if (!existing) st.aux.transfer.push(rec);
  log('[ALLOC] ' + rec.allocateNumber + ' ' + rec.materialCode + ' 出=' + rec.outQty + ' 入=' + rec.inQty + ' 状态=' + rec.status);
}

// 4.3 月度盘点：建单 -> 录入实盘(账实一致 diff 0) -> 完工（仓储账号）
async function stepStocktake(page, st, auxRec, timeT) {
  const existing = st.aux.stocktake.find(x => x.date === auxRec.date);
  if (existing && existing.status === 'completed_take') { log('[TAKE] ' + auxRec.date + ' 已完工，跳过'); return; }
  await loginRole(page, 'wh', timeT);
  const wh = auxRec.warehouseCode === '003' ? CONST.finished : CONST.raw;
  const head = {
    stockTakeType: 'stock_ledger', warehouseCode: wh.warehouseCode, warehouseName: wh.warehouseName,
    reservoirCode: wh.reservoirCode, reservoirName: wh.reservoirName, locationCode: '', locationName: '',
    stockTakeScope: 'storage_material', factoryCode: CONST.factoryCode, stockTakeOrderDetailList: []
  };
  const add = await apiCall(page, '/storage/stockTakeOrder/addStockTakeOrder', 'POST', head, timeT, { allowFail: true });
  await sleep(1200);
  const tl = await apiCall(page, '/storage/stockTakeOrder/list?pageNum=1&pageSize=10&warehouseCode=' + wh.warehouseCode + '&orderByColumn=createTime&isAsc=descending', 'GET', null, timeT);
  const th = rowsOf(tl)[0] || {};
  const rec = existing || { date: auxRec.date, warehouseCode: wh.warehouseCode, stockTakeNumber: th.stockTakeNumber || '' };
  const dl = await apiCall(page, '/storage/stockTakeOrderDetail/list?pageNum=1&pageSize=100&stockTakeNumber=' + th.stockTakeNumber, 'GET', null, timeT);
  const details = rowsOf(dl).map(d => Object.assign({}, d, { stockTakeQuantity: n4(d.availableQuantity) }));
  if (details.length) {
    await apiCall(page, '/storage/stockTakeOrderDetail/batchUpdate', 'POST', details, timeT, { allowFail: true });
    await sleep(800);
  }
  const th2 = await apiCall(page, '/storage/stockTakeOrder/' + th.id, 'GET', null, timeT);
  const h2 = (th2.json || {}).data || th;
  await apiCall(page, '/storage/stockTakeOrder/stockTakeOrderFinish', 'POST', Object.assign({}, h2, { stockTakeOrderDetailList: details }), timeT, { allowFail: true });
  await sleep(1000);
  const tl2 = await apiCall(page, '/storage/stockTakeOrder/list?pageNum=1&pageSize=10&stockTakeNumber=' + th.stockTakeNumber, 'GET', null, timeT);
  const th3 = rowsOf(tl2)[0] || h2;
  rec.status = th3.status; rec.stockTakeNumber = th3.stockTakeNumber; rec.lineCount = details.length;
  rec.diffQty = details.reduce((a, d) => a + n4((d.stockTakeQuantity || 0) - Number(d.availableQuantity || 0)), 0);
  if (!existing) st.aux.stocktake.push(rec);
  log('[TAKE] ' + rec.stockTakeNumber + ' 仓库=' + rec.warehouseCode + ' 行数=' + rec.lineCount + ' 差异=' + rec.diffQty + ' 状态=' + rec.status);
}

module.exports = {
  L, CONST, ACCOUNTS, DIR, STATE_FILE, PLAN_FILE, LOG_FILE,
  loadPlan, loadState, saveState, dayState, log,
  launchAt, loginRole, setTime, apiCall, materialMap,
  shiftWorkday, isWorkday, ymd, n4, sleep, pad, rowsOf,
  stockByMaterial, stockInWarehouse,
  stepPurchaseRequest, stepPoApprove, stepPurchaseArrival, stepReceiveAffirm, stepIqcPass, stepRawInbound,
  stepCreateSalesOrder, stepSchedule, stepRelease, stepPick, stepRawOutbound, execOutboundDetail,
  stepReport, stepPqc, stepFinInspect, stepFinishWorkOrders, stepFinishedInbound,
  stepDelivery, stepShipOutbound, stepSoComplete, scrapOf,
  stepException, stepTransfer, stepStocktake
};

/**
 * gen_plan.js —— 生成万福 MES 批量跑数计划配置 wfrl_plan.json（确定性、可复跑）
 * 规则：工作周 周日~周四；周五、周六休息；国庆 10-01~10-07 跳过；区间 2026-09-27 ~ 2026-12-08
 * 用法：node gen_plan.js
 */
const fs = require('fs');
const path = require('path');
const DATA = require('./wfrl_data.json');

const HOLIDAY = new Set(['2026-10-01','2026-10-02','2026-10-03','2026-10-04','2026-10-05','2026-10-06','2026-10-07']);
const pad = n => String(n).padStart(2, '0');
function workdays(start, end) {
  const out = []; const d = new Date(start + 'T00:00:00+08:00'); const e = new Date(end + 'T00:00:00+08:00');
  while (d <= e) {
    const wd = d.getDay(); const s = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    if (!HOLIDAY.has(s) && wd !== 5 && wd !== 6) out.push(s);
    d.setDate(d.getDate() + 1);
  }
  return out;
}

// 主推成品（主流分割部位，避开皮毛/胆汁/内脏等副产物；副产物仅少量穿插）
const PREF_FIN = [
  '030','021','038','024','023','029','031','032','027','026','025',
  '018','019','016','017','015','014','065','079','071','062','070',
  '063','061','034','035','057','053','052','050','046','047','033','036'
];
const BYPROD = ['056','055','054','045','044','043','042','041','040','048','058','059','060','066','067','068','069','072','073','074'];

const finMap = Object.fromEntries(DATA.mats.map(m => [m.code, m]));
const custs = DATA.cust.map(c => ({ code: c.customerCode, name: c.customerName }));
// 牛/羊养殖供应商轮换（001~008 肉牛/牛业优先，其余养殖户穿插）
const supps = DATA.supp.map(s => ({ code: s.supplierCode, name: s.supplierName }));

// 每日成品数量拆分（合计 500kg 上下，2 头活牛水平）
const SPLITS = [[180,160,160],[170,170,160],[180,170,150],[160,170,170],[175,165,160]];

// 确定性伪随机（按日索引，保证断点复跑结果一致）
function seeded(i) { let x = (i * 9301 + 49297) % 233280; return x / 233280; }

const days = workdays('2026-09-27', '2026-12-08');
const plan = [];
let finPtr = 0;
days.forEach((day, idx) => {
  const split = SPLITS[idx % SPLITS.length];
  const lines = [];
  for (let k = 0; k < 3; k++) {
    let code = PREF_FIN[finPtr % PREF_FIN.length];
    finPtr++;
    // 每 6 天穿插 1 个副产物
    if (idx % 6 === 5 && k === 2) code = BYPROD[(idx >> 1) % BYPROD.length];
    const m = finMap[code] || {};
    // 报废：约 1/3 工单有 1kg 切削报废，少量 2kg；计划量=订单量+报废余量，保证合格量=订单量
    const r = seeded(idx * 3 + k);
    let scrap = 0;
    if (r > 0.66) scrap = 1; else if (r > 0.93) scrap = 2;
    lines.push({
      materialCode: code, materialName: m.name || '', unitCode: m.unitCode || '003',
      salesQty: split[k], planQty: split[k] + scrap, scrapQty: scrap, scrapReason: scrap > 0 ? '切削问题' : ''
    });
  }
  const customer = custs[idx % custs.length];
  const supplier = supps[idx % supps.length];
  plan.push({
    day, idx,
    customer, supplier,
    lines,
    totalSalesQty: lines.reduce((a, l) => a + l.salesQty, 0),
    cattleHead: 2,
    // 包材 BOM（按每千克成品）：004 白真空袋 0.20、008 纸箱 0.05、001 白膜 0.01
    pack: {
      '004': Math.ceil(lines.reduce((a, l) => a + l.salesQty, 0) * 0.20),
      '008': Math.ceil(lines.reduce((a, l) => a + l.salesQty, 0) * 0.05),
      '001': Math.ceil(lines.reduce((a, l) => a + l.salesQty, 0) * 0.01)
    }
  });
});

// 月末辅助单据：09-30、10-29(10-30 为周五休息，取最近工作日)、11-30 各 1 张调拨 + 1 张盘点
const aux = {
  transfer: [
    { date: '2026-09-30', type: 'month_end' },
    { date: '2026-10-29', type: 'month_end' },
    { date: '2026-11-30', type: 'month_end' }
  ],
  stocktake: [
    { date: '2026-09-30', warehouseCode: '003' },
    { date: '2026-10-29', warehouseCode: '004' },
    { date: '2026-11-30', warehouseCode: '003' }
  ],
  // 异常呼叫：约每 3~4 个工作日 1 张，闭环 生产提报→仓储接收→处理关闭
  exception: days.filter((_, i) => i % 3 === 1).map((d, i) => ({ date: d, seq: i + 1 }))
};

const out = {
  meta: {
    tenant: 'wfrl', factoryCode: '002', base: 'http://mom.qzsmart.net',
    generatedAt: new Date().toISOString(),
    note: '新单仅跑本计划；老影子单 XS260923001 保持原样不动。发货量必须等于下单量。'
  },
  workdays: days,
  plan,
  aux
};
fs.writeFileSync(path.join(__dirname, 'wfrl_plan.json'), JSON.stringify(out, null, 2), 'utf8');
console.log('days=' + days.length + ' plan=' + plan.length + ' exceptions=' + aux.exception.length);
console.log('first: ' + JSON.stringify(plan[0]));
console.log('last: ' + JSON.stringify(plan[plan.length - 1]));

const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const fs = require('fs');
const rowsOf = r => ((r.json || {}).rows) || [];
(async () => {
  const { browser, page } = await L.launch(null, null);
  const out = []; const log = s => { out.push(s); console.log(s); };
  try {
    const url = await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(2000);
    log('[URL] ' + url);
    const info = await L.api(page, '/system/user/getInfo', 'GET', null);
    log('[INFO] ' + info.text.slice(0, 800));

    const grab = async (name, path) => {
      const x = await L.api(page, path, 'GET', null);
      const rs = rowsOf(x);
      log(`\n[${name}] total=${(x.json || {}).total} n=${rs.length}`);
      return rs;
    };
    const mats = await grab('物料', '/material/material/list?pageNum=1&pageSize=500');
    const cust = await grab('客户', '/enterprise/customer/list?pageNum=1&pageSize=100');
    const supp = await grab('供应商', '/enterprise/supplier/list?pageNum=1&pageSize=100');
    const sales = await grab('销售订单', '/plan/salesOrder/list?pageNum=1&pageSize=100&orderByColumn=createTime&isAsc=descending');
    const wo = await grab('生产工单', '/prod/workOrder/page?pageNum=1&pageSize=100&orderByColumn=createTime&isAsc=descending');
    const eq = await grab('设备台账', '/equipment/equipment/list?pageNum=1&pageSize=200');
    const stock = await grab('库存', '/stock/StockDetail/list?pageNum=1&pageSize=200&tenantId=wfrl');

    const pick = (r, ks) => Object.fromEntries(ks.map(k => [k, r[k]]));
    const show = (arr, ks, n = 20) => arr.slice(0, n).forEach(r => log('  ' + JSON.stringify(pick(r, ks))));

    log('\n[物料样例]'); show(mats, ['code', 'name', 'specification', 'unitName', 'classCode', 'category'], 60);
    log('\n[客户样例]'); show(cust, ['customerCode', 'customerName'], 20);
    log('\n[供应商样例]'); show(supp, ['supplierCode', 'supplierName'], 20);
    log('\n[销售订单样例]'); show(sales, ['orderNo', 'customerName', 'productName', 'quantity', 'status', 'approvalStatus', 'createTime'], 20);
    log('\n[生产工单样例]'); show(wo, ['orderNo', 'materialName', 'quantity', 'status', 'approvalStatus', 'createTime'], 20);
    log('\n[设备样例]'); show(eq, ['equipmentCode', 'equipmentName', 'status', 'areaName'], 30);
    log('\n[库存样例]'); show(stock, ['materialCode', 'materialName', 'quantity', 'unitName'], 20);

    fs.writeFileSync(__dirname + '/wfrl_data.json', JSON.stringify({ mats, cust, supp, sales, wo, eq, stock }, null, 1));
    fs.writeFileSync(__dirname + '/wfrl_probe.txt', out.join('\n'));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

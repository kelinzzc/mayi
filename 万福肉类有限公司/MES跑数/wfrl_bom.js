const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const rowsOf = r => ((r.json || {}).rows) || [];
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(1500);
    const cands = [
      ['BOM', '/processmodel/bom/list?pageNum=1&pageSize=100'],
      ['标准工序', '/processmodel/standardProcess/list?pageNum=1&pageSize=100'],
      ['标准工艺', '/processmodel/standardCraft/list?pageNum=1&pageSize=100'],
      ['工艺路线', '/processmodel/processRoute/list?pageNum=1&pageSize=100'],
      ['工序', '/production/process/list?pageNum=1&pageSize=100'],
      ['客户数', '/enterprise/customer/list?pageNum=1&pageSize=1'],
      ['供应商数', '/enterprise/supplier/list?pageNum=1&pageSize=1']
    ];
    for (const [n, p] of cands) {
      const x = await L.api(page, p, 'GET', null);
      const rs = rowsOf(x);
      console.log(`[${n}] st=${x.status} total=${(x.json || {}).total} n=${rs.length}`);
      rs.slice(0, 5).forEach(r => console.log('  ' + JSON.stringify(r).slice(0, 220)));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

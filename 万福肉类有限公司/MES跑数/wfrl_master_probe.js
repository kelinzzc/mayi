const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const fs = require('fs');
const rowsOf = r => ((r.json || {}).rows) || [];
const dump = {};

(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(1500);

    const mats = rowsOf(await L.api(page, '/material/material/list?pageNum=1&pageSize=9999', 'GET', null));
    dump.mats = mats.map(m => ({ code: m.code, name: m.name, classCode: m.classCode, className: m.className, category: m.category, unitName: m.unitName, unitCode: m.unitCode }));
    console.log('[MAT] n=' + mats.length);

    const bom = rowsOf(await L.api(page, '/processmodel/bom/list?pageNum=1&pageSize=500', 'GET', null));
    dump.bom = [];
    for (const b of bom) {
      const rs = rowsOf(await L.api(page, `/processmodel/bomDetail/list?pageNum=1&pageSize=999&bomId=${b.id}`, 'GET', null));
      dump.bom.push({ id: b.id, code: b.materialCode, name: b.materialName, version: b.bomVersion, status: b.status, children: rs.map(r => ({ code: r.materialCode, name: r.materialName, qty: r.quantity, unit: r.unitName || r.unitCode, type: r.materialType })) });
    }
    console.log('[BOM] n=' + dump.bom.length);

    // 仓库层级
    for (const t of ['WAREHOUSE', 'AREA', 'LOCATION']) {
      const h = await L.api(page, '/factorymodel/equipmentHierarchy/list', 'POST', { type: t });
      dump['hier_' + t] = (h.json && h.json.data) || [];
      console.log('[HIER] ' + t + ' n=' + dump['hier_' + t].length);
    }

    const proc = rowsOf(await L.api(page, '/production/process/list?pageNum=1&pageSize=999', 'GET', null));
    dump.processes = proc.map(p => ({ code: p.processCode, name: p.processName, type: p.processType, factoryCode: p.factoryCode }));
    console.log('[PROC] n=' + proc.length);

    const cust = rowsOf(await L.api(page, '/enterprise/customer/list?pageNum=1&pageSize=200', 'GET', null));
    dump.customers = cust.map(c => ({ code: c.customerCode, name: c.customerName }));
    const supp = rowsOf(await L.api(page, '/enterprise/supplier/list?pageNum=1&pageSize=200', 'GET', null));
    dump.suppliers = supp.map(s => ({ code: s.supplierCode, name: s.supplierName }));
    console.log('[CUST] ' + cust.length + ' [SUPP] ' + supp.length);

    // 质检相关候选接口
    const qc = {};
    for (const [k, p] of [
      ['scheme', '/management/qmScheme/list?pageNum=1&pageSize=100'],
      ['project', '/management/qmProject/list?pageNum=1&pageSize=100'],
      ['completed', '/management/qmCompletedTask/list?pageNum=1&pageSize=20'],
      ['defect', '/management/qmDefect/list?pageNum=1&pageSize=100'],
      ['rework', '/management/qmRework/list?pageNum=1&pageSize=20']
    ]) {
      const x = await L.api(page, p, 'GET', null);
      qc[k] = { st: x.status, total: (x.json || {}).total, rows: rowsOf(x).slice(0, 5) };
      console.log('[QC] ' + k + ' st=' + x.status + ' total=' + ((x.json || {}).total));
    }
    dump.qc = qc;

    fs.writeFileSync(__dirname + '/wfrl_master.json', JSON.stringify(dump, null, 1));
    console.log('saved wfrl_master.json');
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const fs = require('fs');
const rowsOf = r => ((r.json || {}).rows) || [];

(async () => {
  const { browser, page } = await L.launch(null, null);
  const out = {};
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(1500);
    const get = async (k, p, body) => {
      const x = await L.api(page, p, body ? 'POST' : 'GET', body || null);
      out[k] = { st: x.status, total: (x.json || {}).total, rows: rowsOf(x).slice(0, 8) };
      console.log(k, 'st=' + x.status, 'total=' + ((x.json || {}).total), 'keys=' + Object.keys(((x.json||{}).rows||x.json||{})[0]||{}).join(','));
    };
    await get('scheme', '/management/inspectionScheme/list?pageNum=1&pageSize=20');
    await get('defectCode', '/management/defectCode/list?pageNum=1&pageSize=100');
    await get('defectCause', '/quality/defectCause/list?pageNum=1&pageSize=100');
    await get('team', '/calendar/teamInfo/list?pageNum=1&pageSize=200');
    await get('equip', '/equipment/equipment/list?pageNum=1&pageSize=200');
    await get('route', '/processmodel/productRoute/list?pageNum=1&pageSize=100');
    await get('factory', '/factorymodel/equipmentHierarchy/factoryOptions');

    for (const body of [{}, { type: 'WAREHOUSE' }, { nodeType: 'WAREHOUSE' }]) {
      const h = await L.api(page, '/factorymodel/equipmentHierarchy/list', 'POST', body);
      console.log('HIER body=' + JSON.stringify(body) + ' st=' + h.status + ' n=' + ((h.json||{}).data||[]).length, JSON.stringify((h.json||{}).data||[]).slice(0,200));
    }

    // BOM 子件原始字段
    const bom = rowsOf(await L.api(page, '/processmodel/bom/list?pageNum=1&pageSize=10', 'GET', null));
    if (bom[0]) {
      const rs = rowsOf(await L.api(page, `/processmodel/bomDetail/list?pageNum=1&pageSize=999&bomId=${bom[0].id}`, 'GET', null));
      out.bomChildRaw = rs.slice(0, 3);
      console.log('BOM child raw:', JSON.stringify(rs[0], null, 1).slice(0, 600));
    }

    for (const t of ['project_type', 'result_type', 'detection_result', 'detection_status', 'process_approval_conclusion']) {
      const d = await L.api(page, `/system/dict/data/type/${t}?tenantId=wfrl`, 'GET', null);
      out['dict_' + t] = (d.json || {}).data || [];
      console.log('dict ' + t, 'n=' + out['dict_' + t].length);
    }
    fs.writeFileSync(__dirname + '/wfrl_probe2.json', JSON.stringify(out, null, 1));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

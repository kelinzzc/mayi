const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-24 09:45:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tangxuejiao', '123456');
    await sleep(1500);
    const lst = await L.api(page, '/management/qmProcessTask/list?pageNum=1&pageSize=30', 'GET', null, T);
    const rows = (((lst.json || {}).rows) || []);
    console.log('[PQC] n=' + rows.length);
    for (const r of rows) {
      console.log('[PQC] ' + JSON.stringify({ no: r.qualityInspectionTaskNo, proc: r.inspectionProcess, batch: r.productionBatches, wo: r.productionOrder, mat: r.materialCode, plan: r.inspectionNumber, det: r.detectionStatus, res: r.detectionResult, ap: r.approvalStatus }));
      const it = await L.api(page, '/management/qmProcessTaskItem/list?qualityInspectionTaskNo=' + r.qualityInspectionTaskNo, 'GET', null, T);
      console.log('   items: ' + JSON.stringify(((it.json || {}).rows || []).map(x => ({ id: x.id, n: x.projectName, res: x.testResult, v: x.testValue }))));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

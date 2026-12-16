/**
 * wfrl_fin_done.js —— 完工检判定：MO002 切削不合格 1kg，其余合格
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-24 17:15:00';
const SCRAP = { MO260923001: 0, MO260923002: 1, MO260923003: 0 };

(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tangxuejiao', '123456');
    await sleep(1500);
    const me = (((await L.api(page, '/system/user/getInfo', 'GET', null, T)).json || {}).data || {}).user;
    const lst = await L.api(page, '/management/qmCompletedTask/list?pageNum=1&pageSize=30', 'GET', null, T);
    for (const tk of (((lst.json || {}).rows) || [])) {
      const scrap = SCRAP[tk.productionOrder] || 0;
      const plan = Number(tk.inspectionNumber);
      const it = await L.api(page, '/management/qmCompletedTaskItem/list?qualityInspectionTaskNo=' + tk.qualityInspectionTaskNo, 'GET', null, T);
      await L.api(page, '/management/qmCompletedTaskItem/batch', 'PUT',
        (((it.json || {}).rows) || []).map(x => ({ id: x.id, testValue: '合格', testResult: 'qualified' })), T);
      const det = await L.api(page, '/management/qmCompletedTask/' + tk.id, 'GET', null, T);
      const obj = (det.json || {}).data || {};
      const body = Object.assign({}, obj, {
        detectionStatus: '2', detectionResult: scrap > 0 ? 'unqualified' : 'qualified',
        detectionTime: T, detectionBy: me.userId, detectionByName: me.nickName,
        qualifiedNum: (plan - scrap).toFixed(2), unqualifiedNum: scrap.toFixed(2),
        concessionQuantity: '0.00', reworkQuantity: '0.00', scrapQuantity: '0.00',
        approvalStatus: '1'
      });
      if (scrap > 0) Object.assign(body, { approvalResult: 'scrapped', scrapQuantity: scrap.toFixed(2), scrapCode: '1', scrapReason: '切削问题' });
      const up = await L.api(page, '/management/qmCompletedTask', 'PUT', body, T);
      console.log('[FIN] ' + tk.qualityInspectionTaskNo + ' ' + tk.productionOrder + ' 合格=' + (plan - scrap) + ' 不合格=' + scrap + ' => ' + up.status);
      await sleep(900);
    }
    const c = await L.api(page, '/management/qmCompletedTask/list?pageNum=1&pageSize=30', 'GET', null, T);
    for (const r of (((c.json || {}).rows) || []))
      console.log('[回查] ' + r.qualityInspectionTaskNo + ' ' + r.productionOrder + ' det=' + r.detectionStatus + ' res=' + r.detectionResult + ' q=' + r.qualifiedNum + ' uq=' + r.unqualifiedNum + ' ap=' + r.approvalStatus + ' res2=' + r.approvalResult);
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

/**
 * wfrl_iqc_done.js —— 来料检判定合格（检疫/瘦肉精/中心温度均合格）
 */
const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
const T = '2026-09-22 09:10:00';
(async () => {
  const { browser, page } = await L.launch(L.offsetTo(T), null);
  try {
    await L.login(page, 'tangxuejiao', '123456');
    await sleep(1500);
    const info = await L.api(page, '/system/user/getInfo', 'GET', null, T);
    const me = (((info.json || {}).data) || {}).user || {};
    console.log('[ME] ' + JSON.stringify({ id: me.userId, nick: me.nickName, name: me.userName }));

    const lst = await L.api(page, '/management/qmInspectionTask/list?pageNum=1&pageSize=20', 'GET', null, T);
    const tk = (((lst.json || {}).rows) || []).find(r => r.qualityInspectionTaskNo === 'LL260922001') || (((lst.json || {}).rows) || [])[0];
    const it = await L.api(page, '/management/qmInspectionTaskItem/list?qualityInspectionTaskNo=' + tk.qualityInspectionTaskNo, 'GET', null, T);
    const items = (((it.json || {}).rows) || []);
    const body = items.map(x => {
      const v = x.resultType === 'numerical' ? '4' : (x.resultType === 'time' ? T.slice(0, 10) : '合格');
      return { id: x.id, testValue: v, testResult: 'qualified' };
    });
    const ib = await L.api(page, '/management/qmInspectionTaskItem/batch', 'PUT', body, T);
    console.log('[IQC] items batch => ' + ib.status + ' ' + ib.text.slice(0, 150));

    const det = await L.api(page, '/management/qmInspectionTask/' + tk.id, 'GET', null, T);
    const obj = (det.json || {}).data || {};
    const up = await L.api(page, '/management/qmInspectionTask', 'PUT', Object.assign({}, obj, {
      detectionStatus: '2', detectionResult: 'qualified', detectionTime: T,
      detectionBy: me.userId, detectionByName: me.nickName,
      qualifiedNum: obj.inspectionNumber, unqualifiedNum: '0.00',
      concessionQuantity: '0.00', approvalStatus: '1'
    }), T);
    console.log('[IQC] 完成 => ' + up.status + ' ' + up.text.slice(0, 200));
    await sleep(1000);
    const c = await L.api(page, '/management/qmInspectionTask/list?pageNum=1&pageSize=20', 'GET', null, T);
    const cur = (((c.json || {}).rows) || []).find(r => r.qualityInspectionTaskNo === tk.qualityInspectionTaskNo);
    console.log('[IQC] 回查: ' + JSON.stringify({ no: cur.qualityInspectionTaskNo, det: cur.detectionStatus, res: cur.detectionResult, q: cur.qualifiedNum, uq: cur.unqualifiedNum, ap: cur.approvalStatus }));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

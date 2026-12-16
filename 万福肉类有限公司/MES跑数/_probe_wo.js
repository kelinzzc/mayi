const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'tanghaijun', '123456');
    await L.sleep(1500);
    const g = async p => (await L.api(page, p, 'GET')).json || {};
    for (const wo of ['MO260928001','MO260929003']) {
      const pt = await g('/prod/report/processTask/list?pageNum=1&pageSize=20&workOrderNo=' + wo);
      console.log('=== ' + wo + ' 工序任务');
      (pt.rows||[]).forEach(r => console.log('  ' + r.taskNo + ' ' + r.processCode + ' ' + r.processName + ' st=' + r.status + ' rep=' + r.reportedQty + ' plan=' + r.planQty + ' good=' + r.goodQty + ' scrap=' + r.scrapQty));
    }
    // 尝试对一张已报满的工单看 finish 返回（allowFail 仅读报错）
    const wo = await g('/prod/workOrder/page?pageNum=1&pageSize=10&orderNo=MO260928001');
    const w = (wo.rows||[])[0];
    if (w) {
      console.log('=== finish 试探 ' + w.orderNo + ' id=' + w.id + ' st=' + w.status);
      const f = await L.api(page, '/prod/workOrder/finish?id=' + w.id, 'POST', { id: w.id }, null);
      console.log('finish => ' + f.status + ' ' + f.text.slice(0, 300));
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack||e.message)));

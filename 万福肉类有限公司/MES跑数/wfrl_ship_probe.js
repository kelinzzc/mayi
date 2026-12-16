const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const sleep = L.sleep;
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'sikaihua', '123456');
    await sleep(1500);
    const ck = 'CK260929001';
    let h = await L.api(page, '/storage/outboundOrder/list?pageNum=1&pageSize=5&outboundNumber=' + ck, 'GET');
    const head = ((h.json||{}).rows||[])[0]||{};
    console.log('BEF', JSON.stringify({st:head.status, ap:head.approvalStatus, id:head.id}));
    const ap = await L.api(page, '/storage/outboundOrder/startApproval/' + head.id, 'POST', null);
    console.log('startApproval =>', ap.status, ap.text.slice(0,200));
    await sleep(1200);
    h = await L.api(page, '/storage/outboundOrder/list?pageNum=1&pageSize=5&outboundNumber=' + ck, 'GET');
    const h2 = ((h.json||{}).rows||[])[0]||{};
    console.log('AFT', JSON.stringify({st:h2.status, ap:h2.approvalStatus}));
    const j = (await L.api(page, '/v3/api-docs', 'GET')).json || {};
    for (const p of ['/storage/outboundOrder/oneClickOutbound','/storage/outboundOrder/outboundStorage']) {
      const op = j.paths[p] && j.paths[p]['post'];
      if (op) { const rb=op.requestBody; const ct=rb&&Object.keys(rb.content||{})[0]; const ref=rb&&rb.content[ct]&&rb.content[ct].schema&&(rb.content[ct].schema.$ref||rb.content[ct].schema.type); console.log(p, 'body='+ref);
        if(ref && ref.startsWith('#/')){ const n=ref.split('/').pop(); const sc=j.components.schemas[n]; if(sc) console.log('  fields:', Object.keys(sc.properties||{}).join(',')); } }
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL '+(e.stack||e.message)));

const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(1500);
    const info = await L.api(page, '/system/user/getInfo', 'GET', null);
    console.log('== getInfo roles raw:', JSON.stringify(info.json.data.roles).slice(0, 400));
    console.log('== perm sample:', (info.json.data.permissions || []).slice(0, 5));
    const cands = [
      '/system/menu/getRouters',
      '/system/menu/list',
      '/system/menu/treeselect',
      '/system/menu/getMenuTree',
      '/system/menu/routeTree'
    ];
    for (const p of cands) {
      const x = await L.api(page, p, 'GET', null);
      const txt = x.text.slice(0, 300);
      console.log(`\n[${p}] st=${x.status} ${txt}`);
    }
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

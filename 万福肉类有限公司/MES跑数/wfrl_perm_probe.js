const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
(async () => {
  for (const [u, p] of [['tanghaijun', '123456'], ['chaichenghai', '123456']]) {
    const { browser, page } = await L.launch(null, null);
    try {
      await L.login(page, u, p);
      await L.sleep(1200);
      const info = await L.api(page, '/system/user/getInfo', 'GET', null);
      const perms = info.json.data.permissions || [];
      console.log(`\n== ${u} roles=${JSON.stringify(info.json.data.roles)} perm=${perms.length}`);
      console.log(perms.slice(0, 80).join('\n'));
    } finally { await browser.close(); }
  }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const fs = require('fs');
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(1500);
    const ml = await L.api(page, '/system/menu/list', 'GET', null);
    const rows = (ml.json.data || []).map(m => ({ menuId: m.menuId, parentId: m.parentId, name: m.menuName, type: m.menuType, perms: m.perms, visible: m.visible, path: m.path, orderNum: m.orderNum }));
    fs.writeFileSync(__dirname + '/wfrl_menu_rows.json', JSON.stringify(rows, null, 1));
    console.log('menu rows:', rows.length);
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

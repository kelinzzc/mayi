const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
(async () => {
  const { browser, page } = await L.launch(null, null);
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(1500);
    const role = await L.api(page, '/system/role/list?pageNum=1&pageSize=100', 'GET', null);
    console.log('== roles:', role.text.slice(0, 1200));
    const tree = await L.api(page, '/system/menu/treeselect', 'GET', null);
    const flat = (n, o) => (n || []).forEach(x => { o.push(x.label); if (x.children) flat(x.children, o); });
    const labels = []; flat(tree.json.data, labels);
    console.log('== admin treeselect nodes:', labels.length);
    console.log(labels.join(' / ').slice(0, 1500));
  } finally { await browser.close(); }
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

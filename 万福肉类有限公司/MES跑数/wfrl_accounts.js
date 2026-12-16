const L = require('D:/蚂蚁/各种制度/MES跑数_宝润通/lib_mes.js');
const fs = require('fs');

const ACCOUNTS = [
  { role: '主账号', user: 'wfrladmin', pass: 'wfrl@1234' },
  { role: '采购', user: 'wangliming', pass: '123456' },
  { role: '销售', user: 'chaichenghai', pass: '123456' },
  { role: '生产', user: 'tanghaijun', pass: '123456' },
  { role: '仓储', user: 'sikaihua', pass: '123456' },
  { role: '质检', user: 'tangxuejiao', pass: '123456' },
  { role: '设备', user: 'zhoudi', pass: '123456' }
];

function flattenMenus(nodes, out) {
  (nodes || []).forEach(n => {
    const title = (n.meta && n.meta.title) || n.name || '';
    const path = n.path || '';
    out.push({ title, path, children: [] });
    if (n.children && n.children.length) flattenMenus(n.children, out[out.length - 1].children);
  });
  return out;
}

(async () => {
  const results = [];
  for (const ac of ACCOUNTS) {
    const rec = { ...ac, ok: false, status: null, msg: null, user: null, roles: [], permCount: 0, menus: [] };
    const { browser, page } = await L.launch(null, null);
    try {
      const url = await L.login(page, ac.user, ac.pass);
      const info = await L.api(page, '/system/user/getInfo', 'GET', null);
      rec.status = info.status;
      if (info.json && info.json.code === 200 && info.json.data) {
        const u = info.json.data.user || {};
        rec.ok = true;
        rec.msg = '登录成功';
        rec.user = {
          userId: u.userId, userName: u.userName, nickName: u.nickName,
          deptId: u.deptId, deptName: u.deptName, status: u.status,
          phonenumber: u.phonenumber, email: u.email, createTime: u.createTime,
          superAdmin: info.json.data.superAdmin
        };
        rec.roles = (info.json.data.roles || []).map(r => ({ roleId: r.roleId, roleName: r.roleName, roleKey: r.roleKey, dataScope: r.dataScope }));
        rec.permCount = (info.json.data.permissions || []).length;
        const rt = await L.api(page, '/system/menu/getRouters', 'GET', null);
        if (rt.json && rt.json.code === 200) {
          rec.menus = flattenMenus(rt.json.data || [], []);
        } else {
          rec.menuStatus = rt.status; rec.menuMsg = rt.text.slice(0, 200);
        }
      } else {
        rec.msg = (info.json && info.json.msg) || info.text.slice(0, 200);
      }
    } catch (e) {
      rec.msg = String(e && e.message || e);
    } finally {
      await browser.close();
    }
    results.push(rec);
    console.log(`[${ac.role}] ${ac.user} ok=${rec.ok} perm=${rec.permCount} menus=${rec.menus.length} msg=${rec.msg}`);
  }
  fs.writeFileSync(__dirname + '/wfrl_accounts.json', JSON.stringify(results, null, 1));
  console.log('saved wfrl_accounts.json');
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

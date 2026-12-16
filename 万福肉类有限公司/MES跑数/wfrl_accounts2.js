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

(async () => {
  // 主账号：拉角色映射 + 全量菜单（含 perms）
  const { browser, page } = await L.launch(null, null);
  let roleMap = {}, menuRows = [], menuById = {};
  try {
    await L.login(page, 'wfrladmin', 'wfrl@1234');
    await L.sleep(1500);
    const role = await L.api(page, '/system/role/list?pageNum=1&pageSize=100', 'GET', null);
    (role.json.rows || []).forEach(r => { roleMap[r.roleKey] = { roleId: r.roleId, roleName: r.roleName, dataScope: r.dataScope, status: r.status }; });
    const ml = await L.api(page, '/system/menu/list', 'GET', null);
    menuRows = ml.json.data || [];
    menuRows.forEach(m => { menuById[m.menuId] = m; });
  } finally { await browser.close(); }

  const results = [];
  for (const ac of ACCOUNTS) {
    const rec = { ...ac, ok: false, status: null, msg: null, user: null, roleKeys: [], roleNames: [], permCount: 0, perms: [], menuNames: [] };
    const { browser: b2, page: p2 } = await L.launch(null, null);
    try {
      await L.login(p2, ac.user, ac.pass);
      await L.sleep(1200);
      const info = await L.api(p2, '/system/user/getInfo', 'GET', null);
      if (info.json && info.json.code === 200 && info.json.data) {
        const u = info.json.data.user || {};
        rec.ok = true; rec.msg = '登录成功';
        rec.user = { userId: u.userId, userName: u.userName, nickName: u.nickName, deptId: u.deptId, deptName: u.deptName, status: u.status, phonenumber: u.phonenumber, createTime: u.createTime };
        rec.roleKeys = info.json.data.roles || [];
        rec.roleNames = rec.roleKeys.map(k => (roleMap[k] || {}).roleName || k);
        rec.perms = info.json.data.permissions || [];
        rec.permCount = rec.perms.length;
        // 按 perms 反查菜单，收集祖先菜单名
        const permSet = new Set(rec.perms);
        const matched = menuRows.filter(m => m.perms && permSet.has(m.perms));
        const names = new Set();
        matched.forEach(m => {
          let cur = m;
          while (cur && cur.menuName) { names.add(cur.menuName); cur = menuById[cur.parentId]; }
        });
        rec.menuNames = [...names];
      } else {
        rec.msg = (info.json && info.json.msg) || info.text.slice(0, 200);
      }
    } catch (e) { rec.msg = String(e && e.message || e); }
    finally { await b2.close(); }
    results.push(rec);
    console.log(`[${ac.role}] ${ac.user} ok=${rec.ok} roles=${rec.roleNames.join('/')} perm=${rec.permCount} menus=${rec.menuNames.length} ${rec.msg}`);
  }
  fs.writeFileSync(__dirname + '/wfrl_accounts.json', JSON.stringify({ roleMap, results }, null, 1));
  console.log('saved');
})().catch(e => console.log('FATAL ' + (e.stack || e.message)));

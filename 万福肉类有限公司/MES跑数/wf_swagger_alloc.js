const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'admin', null); await L.sleep(600);
  const sw = await L.api(page, '/v3/api-docs', 'GET');
  const paths = Object.keys((sw.json || {}).paths || {}).filter(p => /allocate/i.test(p));
  paths.forEach(p => Object.keys(sw.json.paths[p]).forEach(m => console.log(m.toUpperCase() + ' ' + p)));
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

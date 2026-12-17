const W = require('./wfrl_chain_lib.js');
const L = W.L;
(async () => {
  const { browser, page } = await W.launchAt(null);
  await W.loginRole(page, 'admin', null); await L.sleep(600);
  const sw = await L.api(page, '/v3/api-docs', 'GET');
  for (const [p, ops] of Object.entries(sw.json.paths)) {
    if (p.includes('allocate')) {
      for (const [m, op] of Object.entries(ops)) {
        if (['get','post','put','delete'].includes(m)) console.log(m.toUpperCase(), p, '-', op.summary || '');
      }
    }
  }
  await browser.close();
})().catch(e => { console.log('FATAL ' + (e.stack || e.message)); process.exit(1); });

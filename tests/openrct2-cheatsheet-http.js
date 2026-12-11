const { run } = require('./workshop-page-check');
run('/workshops/openrct2-cheatsheet.html', { challenge: false, reflect: false }).catch((e) => { console.error(e); process.exit(1); });

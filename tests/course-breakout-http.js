const { run } = require('./multi-engine-course-page');
run('workshops/course-breakout.html', { minEngines: 6 }).then(() => {
  console.log('PASS course-breakout-http: engine tabs, links and layout at 390/1440');
}).catch((e) => { console.error(e); process.exit(1); });

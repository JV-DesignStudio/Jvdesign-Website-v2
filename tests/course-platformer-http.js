const { run } = require('./multi-engine-course-page');
run('workshops/course-platformer.html', { minEngines: 12 }).then(() => {
  console.log('PASS course-platformer-http: engine tabs, links and layout at 390/1440');
}).catch((e) => { console.error(e); process.exit(1); });

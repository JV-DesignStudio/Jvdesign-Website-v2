const { run } = require('./multi-engine-course-page');
run('workshops/course-pong.html', { minEngines: 7 }).then(() => {
  console.log('PASS course-pong-http: engine tabs, links and layout at 390/1440');
}).catch((e) => { console.error(e); process.exit(1); });

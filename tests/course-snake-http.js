const { run } = require('./multi-engine-course-page');
run('workshops/course-snake.html', { minEngines: 5 }).then(() => {
  console.log('PASS course-snake-http: engine tabs, links and layout at 390/1440');
}).catch((e) => { console.error(e); process.exit(1); });

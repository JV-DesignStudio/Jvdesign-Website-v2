const {run}=require('./workshop-post-canvas-suite');
run('/workshops/cpp-tower-part1-workshop.html',{steps:6}).catch(e=>{console.error(e);process.exit(1);});


const {run}=require('./workshop-post-canvas-suite');
run('/workshops/scratch-catch-workshop.html',{steps:6}).catch(e=>{console.error(e);process.exit(1);});


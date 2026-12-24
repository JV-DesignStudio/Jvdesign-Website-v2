const {run}=require('./workshop-post-canvas-suite');
run('/workshops/pico8-snake-workshop.html',{steps:6}).catch(e=>{console.error(e);process.exit(1);});


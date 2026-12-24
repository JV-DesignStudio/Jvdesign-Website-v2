const {run}=require('./workshop-post-canvas-suite');
run('/workshops/defold-platformer-workshop.html',{steps:6}).catch(e=>{console.error(e);process.exit(1);});


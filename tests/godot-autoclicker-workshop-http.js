const {run}=require('./workshop-post-canvas-suite');
run('/workshops/godot-autoclicker-workshop.html',{steps:7}).catch(e=>{console.error(e);process.exit(1);});

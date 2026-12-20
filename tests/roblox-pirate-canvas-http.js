const {run}=require('./canvas-workshop-suite');
run('/workshops/roblox-pirate-canvas.html',{steps:6}).catch(e=>{console.error(e);process.exit(1);});

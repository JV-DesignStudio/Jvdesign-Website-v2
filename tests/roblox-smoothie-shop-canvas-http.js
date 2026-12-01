const {run}=require('./canvas-workshop-suite');
run('/workshops/roblox-smoothie-shop-canvas.html',{steps:6}).catch(e=>{console.error(e);process.exit(1);});

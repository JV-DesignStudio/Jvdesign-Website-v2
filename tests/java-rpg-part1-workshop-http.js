const {run}=require('./java-workshop-post-canvas-suite');
run('/workshops/java-rpg-part1-workshop.html',{steps:6}).catch(e=>{console.error(e);process.exit(1);});

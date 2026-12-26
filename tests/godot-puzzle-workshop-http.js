const {run}=require('./workshop-page-check');
run('/workshops/godot-puzzle-workshop.html',{challenge:false}).catch(e=>{console.error(e);process.exit(1);});

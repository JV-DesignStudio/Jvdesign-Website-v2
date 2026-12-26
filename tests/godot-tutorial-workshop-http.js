const {run}=require('./workshop-page-check');
run('/workshops/godot-tutorial-workshop.html',{challenge:false}).catch(e=>{console.error(e);process.exit(1);});

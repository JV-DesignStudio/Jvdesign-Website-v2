const {run}=require('./workshop-page-check');
run('/workshops/terraria-world-workshop.html',{challenge:false}).catch(e=>{console.error(e);process.exit(1);});

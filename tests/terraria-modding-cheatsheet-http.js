const {run}=require('./workshop-page-check');
run('/workshops/terraria-modding-cheatsheet.html',{challenge:false}).catch(e=>{console.error(e);process.exit(1);});

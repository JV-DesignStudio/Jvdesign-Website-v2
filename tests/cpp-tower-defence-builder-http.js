const {run}=require('./workshop-page-check');
run('/workshops/cpp-tower-defence-builder.html',{challenge:false}).catch(e=>{console.error(e);process.exit(1);});

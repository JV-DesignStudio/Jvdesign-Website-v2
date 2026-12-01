const {run}=require('./workshop-page-check');
run('/workshops/roblox-smoothie-shop-workshop.html',{next:'engine-roblox.html'}).catch(e=>{console.error(e);process.exit(1);});

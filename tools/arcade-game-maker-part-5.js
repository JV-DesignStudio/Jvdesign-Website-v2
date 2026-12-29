document.addEventListener('DOMContentLoaded', function(){
  if(window.EmberGuide) EmberGuide.init({ id: 'arcade-game-maker', steps: [{"target":"#starterTemplates","title":"Templates","text":"Start from a template or blank. 23 genres - pick one and play with it."},{"target":"canvas","title":"Game canvas","text":"Play here. Use arrows/WASD and space. Edit on the left, test instantly."},{"target":"button[onclick*=\"export\"]","fallback":["button[onclick*=\"share\"]"],"title":"Export & share","text":"Save keeps it in browser. Share gives a link you can send to anyone."}] });
});

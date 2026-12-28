#!/usr/bin/env node
// Builds the Bug Hunter's Guide search dictionary from the cards in
// tools/error-guide.html. Each engine gets its own JSON chunk so the page only
// fetches the dictionary it needs. Run after editing a card:
//   node scripts/generate-error-guide-data.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PAGE = path.join(ROOT, 'tools', 'error-guide.html');
const OUT = path.join(ROOT, 'data', 'error-guide');

const meta = {
  'sprite-not-moving': {
    raw: /sprite.*(not moving|won'?t move|stays in the same place)|move \d+ steps.*nothing/i,
    ip: 'Echo',
    plain: 'The sprite has a move block, but nothing is telling it when to run. It needs a start event and a loop.',
    symptoms: ['logic-not-responding']
  },
  'costume-not-changing': {
    raw: /costume.*(not changing|won'?t change|doesn'?t change)/i,
    ip: 'Echo',
    plain: 'The costume name in your block does not match a costume on the sprite. Spelling and spaces matter.',
    symptoms: ['visual-wrong']
  },
  'variable-not-updating': {
    raw: /variable.*(not updating|stays at|same number)|score.*(stays at 0|not updating)/i,
    ip: 'Echo',
    plain: 'The score is being set back to zero, or the sprite changing it is not the one showing it.',
    symptoms: ['logic-score']
  },
  'lives-not-decreasing': {
    raw: /(lives|hearts|health).*(not (decreasing|going down|dropping|changing)|stays? (at|full)|won'?t (go down|decrease))/i,
    ip: 'Echo',
    plain: 'The lives or health value is not being changed, or the hitting sprite and the display are reading two different copies of it.',
    symptoms: ['logic-score']
  },
  'clone-issues': {
    raw: /clone(s)?.*(not appearing|won'?t go away|same thing|issues?)/i,
    ip: 'Echo',
    plain: 'A clone needs its own start block and a delete block, or it keeps piling up and doing the same thing.',
    symptoms: ['logic-not-responding']
  },
  'script-not-running': {
    raw: /script.*(not running|won'?t run|doesn'?t execute)|no output.*console/i,
    ip: 'Echo',
    plain: 'The script is in the wrong place for its type, or it is disabled. A print at the top shows whether it starts.',
    symptoms: ['logic-not-responding']
  },
  'part-not-anchored': {
    raw: /part.*(fall|fly|anchor)|falls? through.*baseplate/i,
    ip: 'Echo',
    plain: 'Gravity is pulling the part down because Anchored is off. Turn it on for floors, walls and props.',
    symptoms: ['physics-fall']
  },
  'remote-event-not-firing': {
    raw: /remote.?event.*(not firing|never receives|nothing happens)/i,
    ip: 'Echo',
    plain: 'The client and server are not listening on the same event, or the event is not in ReplicatedStorage.',
    symptoms: ['logic-not-responding']
  },
  'leaderstats-not-saving': {
    raw: /leaderstats.*(not saving|reset|gone)|data ?store.*(not saving|error)/i,
    ip: 'Echo',
    plain: 'Leaderstats only shows the number. A DataStore has to save and load it when the player joins and leaves.',
    symptoms: ['logic-score']
  },
  'node-not-found': {
    raw: /node not found|get_node.*(null|invalid)|null instance/i,
    ip: 'Lumo',
    plain: 'The scene is looking for a node that is not there, or its name is spelled differently.',
    symptoms: ['logic-not-responding'],
    snippet: 'gd-spawn'
  },
  'signal-not-connected': {
    raw: /signal.*(not connected|non-existent|never runs)/i,
    ip: 'Lumo',
    plain: 'The signal name does not match, or the function was never connected to it.',
    symptoms: ['logic-not-responding'],
    snippet: 'gd-state'
  },
  'physics-not-working': {
    raw: /physics.*(not working|fall through)|(fall|pass).*through.*(floor|each other)|collision.*not (trigger|detect)/i,
    ip: 'Lumo',
    plain: 'The two objects are not set up to collide, so they pass through each other.',
    symptoms: ['physics-fall', 'physics-stuck'],
    snippet: 'gd-collide'
  },
  'scene-not-loading': {
    raw: /(invalid scene|can'?t load resource|scene.*not loading)/i,
    ip: 'Lumo',
    plain: 'The scene file has moved or its path is wrong, so Godot cannot load it.',
    symptoms: ['visual-blank']
  },
  'null-reference-exception': {
    raw: /nullreferenceexception|object reference not set to an instance/i,
    ip: 'Lumo',
    plain: 'Something you are using has not been set yet, so Unity has nothing to work with.',
    symptoms: ['logic-not-responding'],
    snippet: 'cs-singleton'
  },
  'component-not-assigned': {
    raw: /component.*(not assigned|none)|inspector.*none/i,
    ip: 'Lumo',
    plain: 'The Inspector field is empty. Drag the object in, or find it in code before using it.',
    symptoms: ['logic-not-responding']
  },
  'physics-jitter': {
    raw: /(physics|object|movement).*(jitter|shak|jerky)/i,
    ip: 'Lumo',
    plain: 'Physics is being moved in the wrong update, so the object fights itself every frame.',
    symptoms: ['visual-jitter', 'physics-stuck'],
    snippet: 'cs-move'
  },
  'module-not-found': {
    raw: /modulenotfounderror|no module named/i,
    ip: 'Lumo',
    plain: 'Python cannot find that package on this computer, so the import stops.',
    symptoms: ['logic-not-responding']
  },
  'window-not-showing': {
    raw: /(pygame|window).*(not showing|blank|white)|display.*not.*appear/i,
    ip: 'Lumo',
    plain: 'The display is created before Pygame starts, or the loop never flips the screen.',
    symptoms: ['visual-blank'],
    snippet: 'py-gameloop'
  },
  'collision-not-detecting': {
    raw: /collision.*(not detecting|doesn'?t|says.*don'?t)/i,
    ip: 'Lumo',
    plain: 'The rectangle used for collision is not moving with the sprite, so the game checks the old position.',
    symptoms: ['physics-stuck'],
    snippet: 'py-collide'
  },
  'sound-not-playing': {
    raw: /(sound|mixer|audio).*(not playing|silent|no sound)/i,
    ip: 'Lumo',
    plain: 'The mixer needs a click, a supported file, or a different format before it will play.',
    symptoms: ['visual-silent']
  },
  'typeerror-cannot-read-properties-of-undefined': {
    raw: /cannot read propert(?:y|ies) of undefined(?: \(reading ['"]?([^'")\s]+)['"]?\))?|cannot read property ['"]?([^'"\s]+)['"]? of undefined/i,
    kid: 'The Ghost Variable',
    ip: 'Lumo',
    plain: 'You told the game to use {value}, but it has not been created yet. The name is either spelled differently or it does not exist at this point.',
    symptoms: ['logic-not-responding'],
    snippet: 'js-emitter'
  },
  'referenceerror-x-is-not-defined': {
    raw: /referenceerror|is not defined/i,
    ip: 'Lumo',
    plain: 'JavaScript cannot find that name. It may be misspelled, in another scope, or never declared.',
    symptoms: ['logic-not-responding']
  },
  'canvas-not-drawing': {
    raw: /canvas.*(not drawing|blank|nothing appears)/i,
    ip: 'Lumo',
    plain: 'The drawing code is running, but it is drawing to the wrong place or before the canvas is ready.',
    symptoms: ['visual-blank']
  },
  'event-not-firing': {
    raw: /event.*(not firing|never runs|doesn'?t respond)/i,
    ip: 'Lumo',
    plain: 'The element is not there when the listener is added, or another element is catching the click.',
    symptoms: ['logic-not-responding'],
    snippet: 'js-emitter'
  },
  'image-not-loading': {
    raw: /image.*(not loading|broken)|onload.*never/i,
    ip: 'Lumo',
    plain: 'The image path is wrong, or the drawing happens before the image has loaded.',
    symptoms: ['visual-blank']
  },
  'sound-block-silent': {
    raw: /(scratch).*(sound|no sound|not playing)|sound.*(not playing|silent|no sound)/i,
    ip: 'Echo',
    plain: 'The sound is not on that sprite, the block has the wrong name, or the volume is down.',
    symptoms: ['visual-silent']
  },
  'sprite-hidden-or-off-stage': {
    raw: /sprite.*(disappear|hidden|off.?stage|not visible)|nothing.*(shows|visible)/i,
    ip: 'Echo',
    plain: 'The sprite is hidden, behind another sprite, or has moved past the edge of the stage.',
    symptoms: ['visual-blank', 'visual-wrong']
  },
  'key-press-not-working': {
    raw: /(key|space|arrow).*(not working|nothing happens|won'?t)/i,
    ip: 'Echo',
    plain: 'The key name is different, or the check runs once instead of inside a forever loop.',
    symptoms: ['logic-not-responding']
  },
  'broadcast-not-received': {
    raw: /broadcast.*(not|never|nothing)|message.*not received/i,
    ip: 'Echo',
    plain: 'The message name does not match, or the receiving script has no when I receive block.',
    symptoms: ['logic-not-responding']
  },
  'sprite-moves-the-wrong-way': {
    raw: /(glide|move|turn).*(wrong|sideways|upside|rotate)|rotation style/i,
    ip: 'Echo',
    plain: 'The rotation style or direction is set so the sprite does not face the way it moves.',
    symptoms: ['visual-wrong']
  },
  'wait-or-timer-not-working': {
    raw: /(wait|timer|delay).*(not working|too fast|instant)|timer.*never/i,
    ip: 'Echo',
    plain: 'The wait is measured in seconds, and a fast forever loop with no wait seems to ignore it.',
    symptoms: ['logic-not-responding']
  },
  'attempt-to-index-nil': {
    raw: /attempt to index (a )?nil|index nil with/i,
    ip: 'Echo',
    plain: 'You are using a value that is nil, which means it has not loaded or was never set.',
    symptoms: ['logic-not-responding']
  },
  'unknown-global': {
    raw: /unknown global/i,
    ip: 'Echo',
    plain: 'The name is not defined in this script, and it is not a real Roblox service or function.',
    symptoms: ['logic-not-responding']
  },
  'infinite-yield-possible': {
    raw: /infinite yield possible/i,
    ip: 'Echo',
    plain: 'The code is waiting on something that will never happen, like an object that does not exist.',
    symptoms: ['logic-not-responding']
  },
  'touched-event-not-firing': {
    raw: /touched.*(not|never)|can.?touch.*not/i,
    ip: 'Echo',
    plain: 'Touched only fires when physics parts meet, and CanTouch and a moving part are needed.',
    symptoms: ['physics-stuck']
  },
  'gui-not-showing': {
    raw: /(gui|screengui|frame).*(not showing|invisible|blank)/i,
    ip: 'Echo',
    plain: 'The GUI is not in StarterGui, its Visible property is off, or another element covers it.',
    symptoms: ['visual-blank']
  },
  'character-not-spawning': {
    raw: /(character|player).*(not spawning|not appearing|fall)|humanoid.*(nil|dead)/i,
    ip: 'Echo',
    plain: 'The character has no Humanoid or no spawn, so Roblox cannot place it in the world.',
    symptoms: ['logic-not-responding', 'physics-fall']
  },
  'module-require-failed': {
    raw: /require.*(failed|error|not a valid)|module.*(not found|error)/i,
    ip: 'Echo',
    plain: 'The module path is wrong, or the module returns something that is not a table.',
    symptoms: ['logic-not-responding']
  },
  'null-instance-on-function-call': {
    raw: /attempt to call (function )?on a null instance|null instance/i,
    ip: 'Lumo',
    plain: 'A variable points at a node that was freed or never loaded, so calling a function on it fails.',
    symptoms: ['logic-not-responding'],
    snippet: 'gd-spawn'
  },
  'identifier-not-declared': {
    raw: /identifier .* not declared|not declared in the current scope/i,
    ip: 'Lumo',
    plain: 'The name is misspelled or declared in a different function, so GDScript cannot see it.',
    symptoms: ['logic-not-responding']
  },
  'parser-error': {
    raw: /parser error|expected .* after/i,
    ip: 'Lumo',
    plain: 'A line is missing something, like a colon, a bracket or a matching quote.',
    symptoms: ['logic-not-responding']
  },
  'input-action-missing': {
    raw: /(input.?map|action).*(not found|does not exist|missing)|input action/i,
    ip: 'Lumo',
    plain: 'The action name does not match the Input Map, so Godot never reports the key press.',
    symptoms: ['logic-not-responding']
  },
  'animation-not-playing': {
    raw: /(animation|anim).*(not playing|won'?t play|stuck)/i,
    ip: 'Lumo',
    plain: 'The AnimationPlayer is not playing, the name is wrong, or the node is not ready yet.',
    symptoms: ['visual-blank']
  },
  'character-not-moving': {
    raw: /(character|player).*(not moving|won'?t move|stuck)/i,
    ip: 'Lumo',
    plain: 'move_and_slide needs a velocity, and the input must be read every physics frame.',
    symptoms: ['logic-not-responding']
  },
  'missing-script-or-component': {
    raw: /(missing|referenced) script|monobehaviour.*could not be loaded|script.*missing/i,
    ip: 'Lumo',
    plain: 'Unity cannot find the script on a GameObject, often after a rename, delete or failed import.',
    symptoms: ['logic-not-responding']
  },
  'index-out-of-range': {
    raw: /indexoutofrangeexception|index was outside the bounds/i,
    ip: 'Lumo',
    plain: 'Your loop or array access asks for an item that is past the end of the list.',
    symptoms: ['logic-not-responding']
  },
  'input-not-responding': {
    raw: /input.*(not responding|not working|getaxis|getkey)/i,
    ip: 'Lumo',
    plain: 'The input axis name does not match the Input Manager, or the code reads it in the wrong place.',
    symptoms: ['logic-not-responding']
  },
  'animator-not-playing': {
    raw: /(animator|animation).*(not playing|won'?t play|stuck)/i,
    ip: 'Lumo',
    plain: 'The Animator has no default state, or the parameter name does not match.',
    symptoms: ['visual-blank']
  },
  'collision-not-detected': {
    raw: /(collision|ontrigger|oncollision).*(not|never)/i,
    ip: 'Lumo',
    plain: 'One object needs a Rigidbody, both need colliders, and the layers must be allowed to touch.',
    symptoms: ['physics-stuck', 'physics-fall']
  },
  'coroutine-not-starting': {
    raw: /coroutine.*(not|never)|startcoroutine/i,
    ip: 'Lumo',
    plain: 'A coroutine must be started with StartCoroutine and must yield, or it does nothing.',
    symptoms: ['logic-not-responding']
  },
  'indentation-error': {
    raw: /indentationerror|unexpected indent|expected an indented block/i,
    ip: 'Lumo',
    plain: 'Python uses spaces to show blocks, and one line has the wrong number of spaces.',
    symptoms: ['logic-not-responding']
  },
  'invalid-syntax': {
    raw: /syntaxerror.*(invalid syntax|expected)|invalid syntax/i,
    ip: 'Lumo',
    plain: 'A line is missing a colon, bracket or comma, so Python cannot read it.',
    symptoms: ['logic-not-responding']
  },
  'name-not-defined': {
    raw: /nameerror.*(is not defined|name .* not defined)/i,
    ip: 'Lumo',
    plain: 'The name is misspelled or used before it is assigned.',
    symptoms: ['logic-not-responding']
  },
  'list-index-out-of-range': {
    raw: /indexerror|list index out of range/i,
    ip: 'Lumo',
    plain: 'You asked for an item past the end of the list, or the list was empty.',
    symptoms: ['logic-not-responding']
  },
  'type-error-in-function-call': {
    raw: /typeerror.*(positional|unsupported operand|not callable|takes)/i,
    ip: 'Lumo',
    plain: 'A function got the wrong number or the wrong type of values.',
    symptoms: ['logic-not-responding']
  },
  'module-has-no-attribute': {
    raw: /attributeerror.*(has no attribute|module)/i,
    ip: 'Lumo',
    plain: 'The module or object does not have that name, often a typo or the wrong import.',
    symptoms: ['logic-not-responding']
  },
  'video-system-not-initialized': {
    raw: /video system not initialized|pygame\.error/i,
    ip: 'Lumo',
    plain: 'Pygame was used before pygame.init() ran, or the display was not created.',
    symptoms: ['visual-blank']
  },
  'file-not-found': {
    raw: /filenotfounderror|no such file or directory/i,
    ip: 'Lumo',
    plain: 'The file path is wrong, or the file is not next to your script.',
    symptoms: ['visual-blank']
  },
  'syntaxerror-unexpected-token': {
    raw: /syntaxerror.*(unexpected token|unexpected end)|unexpected token/i,
    ip: 'Lumo',
    plain: 'A bracket, quote or comma is missing, so the browser stops reading the file.',
    symptoms: ['logic-not-responding']
  },
  'typeerror-x-is-not-a-function': {
    raw: /typeerror.*is not a function/i,
    ip: 'Lumo',
    plain: 'The name exists but it is not a function, or the file that defines it did not load.',
    symptoms: ['logic-not-responding']
  },
  'cannot-set-properties-of-null': {
    raw: /cannot set propert(?:y|ies) of null|null.*(getelementbyid|queryselector)/i,
    ip: 'Lumo',
    plain: 'The element was not found, so JavaScript has nothing to set the value on.',
    symptoms: ['logic-not-responding']
  },
  'cannot-access-before-initialization': {
    raw: /cannot access .* before initialization|referenceerror.*before initialization/i,
    ip: 'Lumo',
    plain: 'You used a let or const variable before its declaration line ran.',
    symptoms: ['logic-not-responding']
  },
  'maximum-call-stack-size-exceeded': {
    raw: /maximum call stack size exceeded|stack overflow/i,
    ip: 'Lumo',
    plain: 'A function keeps calling itself with no way to stop.',
    symptoms: ['logic-not-responding']
  },
  'promise-rejection-not-handled': {
    raw: /uncaught \(in promise\)|promise.*(rejection|rejected)|unhandled/i,
    ip: 'Lumo',
    plain: 'An async task failed and nothing caught the error, so it only shows in the console.',
    symptoms: ['logic-not-responding']
  },
  'module-script-failed-to-load': {
    raw: /failed to load module script|module script.*(mime|cors)|type=.?module/i,
    ip: 'Lumo',
    plain: 'The module did not load: the path is wrong, the server sent the wrong type, or CORS blocked it.',
    symptoms: ['visual-blank']
  },
  'undefined-reference': {
    raw: /undefined reference/i,
    ip: 'Lumo',
    plain: 'The linker cannot find a function you used. The definition or its file is missing from the build.',
    symptoms: ['logic-not-responding']
  },
  'missing-semicolon': {
    raw: /expected ';' before|expected ; before/i,
    ip: 'Lumo',
    plain: 'A semicolon is missing at the end of the line before the error.',
    symptoms: ['logic-not-responding']
  },
  'was-not-declared-in-this-scope': {
    raw: /was not declared in this scope|not declared in this scope/i,
    ip: 'Lumo',
    plain: 'The compiler cannot see that name here. It is misspelled, not declared, or missing an include.',
    symptoms: ['logic-not-responding']
  },
  'segmentation-fault': {
    raw: /segmentation fault|segfault|access violation/i,
    ip: 'Lumo',
    plain: 'The program used memory that did not belong to it, often a bad pointer or an index past the end.',
    symptoms: ['logic-not-responding']
  },
  'expected-primary-expression': {
    raw: /expected primary-expression/i,
    ip: 'Lumo',
    plain: 'A value is missing or a bracket or operator is in the wrong place.',
    symptoms: ['logic-not-responding']
  },
  'cannot-find-symbol': {
    raw: /cannot find symbol/i,
    ip: 'Lumo',
    plain: 'Java cannot find that class, method or variable. It is misspelled or not imported.',
    symptoms: ['logic-not-responding']
  },
  'missing-semicolon-or-brace': {
    raw: /';' expected|reached end of file while parsing|missing .* brace/i,
    ip: 'Lumo',
    plain: 'A semicolon or brace is missing, so Java cannot finish reading the file.',
    symptoms: ['logic-not-responding']
  },
  'null-pointer-exception': {
    raw: /nullpointerexception/i,
    ip: 'Lumo',
    plain: 'An object is null when a method is called on it.',
    symptoms: ['logic-not-responding']
  },
  'array-index-out-of-bounds': {
    raw: /arrayindexoutofboundsexception|index out of bounds/i,
    ip: 'Lumo',
    plain: 'You asked for an array item past the end, or the array was empty.',
    symptoms: ['logic-not-responding']
  },
  'class-not-found-or-wrong-main': {
    raw: /class .* should be declared in a file|main method not found|class not found/i,
    ip: 'Lumo',
    plain: 'The file name does not match the public class, or the main method is missing.',
    symptoms: ['logic-not-responding']
  },
  'variable-not-set-before-reading': {
    raw: /variable .* not set before reading/i,
    ip: 'Lumo',
    plain: 'The variable is read before it is created. Set it in the Create event first.',
    symptoms: ['logic-not-responding']
  },
  'wrong-number-of-arguments': {
    raw: /wrong number of arguments|takes \d+ arguments/i,
    ip: 'Lumo',
    plain: 'A function was called with the wrong number of values.',
    symptoms: ['logic-not-responding']
  },
  'instance-does-not-exist': {
    raw: /instance does not exist|invalid instance/i,
    ip: 'Lumo',
    plain: 'The instance was destroyed or never created, so it cannot be used.',
    symptoms: ['logic-not-responding']
  },
  'sprite-or-object-not-found': {
    raw: /(sprite|object).*(not found|does not exist)/i,
    ip: 'Lumo',
    plain: 'The asset name is wrong or the asset is not in the project.',
    symptoms: ['visual-blank']
  },
  'draw-event-nothing-shows': {
    raw: /(draw|nothing).*(shows|appears|visible)/i,
    ip: 'Lumo',
    plain: 'The object draws nothing because the Draw event or its sprite is missing.',
    symptoms: ['visual-blank']
  },
  'object-not-on-the-scene': {
    raw: /object.*(not on|not in).*scene/i,
    ip: 'Lumo',
    plain: 'The object exists in the project but not on the scene, so events cannot use it.',
    symptoms: ['logic-not-responding']
  },
  'event-not-running': {
    raw: /event.*(not running|never runs|nothing happens)/i,
    ip: 'Lumo',
    plain: 'The event conditions are never true, or the wrong scene is running.',
    symptoms: ['logic-not-responding']
  },
  'sprite-animation-not-playing': {
    raw: /(sprite|animation).*(not playing|stuck|one frame)/i,
    ip: 'Lumo',
    plain: 'The animation has one frame, the wrong name, or was never started.',
    symptoms: ['visual-blank']
  },
  'gdevelop-variable-not-updating': {
    raw: /(gdevelop|variable).*(not updating|stays the same|stuck)/i,
    ip: 'Lumo',
    plain: 'The wrong variable type is changed, or the event that changes it never runs.',
    symptoms: ['logic-not-responding']
  },
  'collision-not-working': {
    raw: /collision.*(not working|never|does not)/i,
    ip: 'Lumo',
    plain: 'The collision condition or behaviour is missing, or the objects are on layers that cannot meet.',
    symptoms: ['physics-stuck', 'physics-fall']
  },
  'lua-attempt-to-index-nil': {
    raw: /attempt to index (a )?nil|index a nil value/i,
    ip: 'Lumo',
    plain: 'A Lua value is nil, so reading a field from it fails. It may not be loaded yet.',
    symptoms: ['logic-not-responding']
  },
  'message-not-received': {
    raw: /message.*(not received|never received)|on_message.*(missing|not)/i,
    ip: 'Lumo',
    plain: 'The receiver URL or message name is wrong, or on_message is missing.',
    symptoms: ['logic-not-responding']
  },
  'factory-or-collection-not-found': {
    raw: /factory.*(not found|error)|collection.*(not found|proxy)/i,
    ip: 'Lumo',
    plain: 'The factory or collection path is wrong, or the collection is not loaded.',
    symptoms: ['logic-not-responding']
  },
  'defold-input-not-working': {
    raw: /(defold|input).*(not working|acquire_input_focus|on_input)/i,
    ip: 'Lumo',
    plain: 'The input bindings are missing, or the script never acquired input focus.',
    symptoms: ['logic-not-responding']
  },
  'game-object-not-spawning': {
    raw: /(object|actor).*(not spawning|does not appear|not appear)/i,
    ip: 'Lumo',
    plain: 'The object spawns off screen, with no sprite, or at zero scale.',
    symptoms: ['visual-blank']
  },
  'syntax-error': {
    raw: /syntax error/i,
    ip: 'Lumo',
    plain: 'A line is missing a then, do, end, bracket or quote.',
    symptoms: ['logic-not-responding']
  },
  'nil-value': {
    raw: /nil value|attempt to (index|call).*nil/i,
    ip: 'Lumo',
    plain: 'A table or variable is nil, so it is used before it is created.',
    symptoms: ['logic-not-responding']
  },
  'sprite-not-drawing': {
    raw: /sprite.*(not drawing|does not appear|invisible)/i,
    ip: 'Lumo',
    plain: 'The sprite is the wrong number, off screen, or drawn before cls().',
    symptoms: ['visual-blank']
  },
  'button-not-working': {
    raw: /button.*(not working|does nothing)|btnp?.*(not|nothing)/i,
    ip: 'Lumo',
    plain: 'The button is not checked every frame, or the wrong button number is used.',
    symptoms: ['logic-not-responding']
  },
  'number-overflow': {
    raw: /number.*(overflow|wrap)|overflow.*number/i,
    ip: 'Lumo',
    plain: 'The number is larger than the engine can hold, so it wraps around.',
    symptoms: ['logic-not-responding']
  },
  'blueprint-compile-error': {
    raw: /blueprint.*(compile|error)|compile.*blueprint/i,
    ip: 'Lumo',
    plain: 'A Blueprint node has an unconnected pin or the wrong type.',
    symptoms: ['logic-not-responding']
  },
  'object-reference-is-null': {
    raw: /accessed none|object reference.*null/i,
    ip: 'Lumo',
    plain: 'A Blueprint reference is null when it is used.',
    symptoms: ['logic-not-responding']
  },
  'unreal-input-not-working': {
    raw: /(unreal|input).*(not working|action|mapping)/i,
    ip: 'Lumo',
    plain: 'The input action or mapping context is missing, or the input mode is wrong.',
    symptoms: ['logic-not-responding']
  },
  'actor-not-spawning': {
    raw: /(actor|spawn).*(not spawning|none|fails)/i,
    ip: 'Lumo',
    plain: 'The spawn class is missing, or the spawn point is blocked by collision.',
    symptoms: ['logic-not-responding']
  },
  'montage-not-playing': {
    raw: /montage.*(not playing|does not play)/i,
    ip: 'Lumo',
    plain: 'The montage is played wrong, or the AnimBP slot does not match.',
    symptoms: ['visual-blank']
  },
  'nothing-renders-or-black-image': {
    raw: /(render|image).*(black|empty|nothing)/i,
    ip: 'Lumo',
    plain: 'There is no camera or light, or the camera points away from the objects.',
    symptoms: ['visual-blank']
  },
  'object-missing-in-render': {
    raw: /object.*(missing|not).*(render|rendered)/i,
    ip: 'Lumo',
    plain: 'The object is hidden from the render or outside the camera frame.',
    symptoms: ['visual-blank']
  },
  'mesh-looks-broken': {
    raw: /mesh.*(broken|inside out|stretched)|recalculate normals/i,
    ip: 'Lumo',
    plain: 'The normals or scale are wrong, so the faces look dark or inside out.',
    symptoms: ['visual-wrong']
  },
  'texture-not-showing': {
    raw: /texture.*(not showing|missing|stretched)/i,
    ip: 'Lumo',
    plain: 'The image is not packed, or the UVs or material node are not connected.',
    symptoms: ['visual-wrong']
  },
  'export-failed-or-empty': {
    raw: /export.*(failed|empty|missing)|exported.*empty/i,
    ip: 'Lumo',
    plain: 'The export missed the objects or their modifiers were not applied.',
    symptoms: ['logic-not-responding']
  },
  'mod-not-loading': {
    raw: /mod.*(not loading|not appear|not showing)/i,
    ip: 'Lumo',
    plain: 'The mod is in the wrong folder, or its version does not match the game.',
    symptoms: ['logic-not-responding']
  },
  'json-syntax-error': {
    raw: /json.*(syntax|error|invalid)|syntax.*json/i,
    ip: 'Lumo',
    plain: 'A recipe or model JSON has a missing comma, quote or bracket.',
    symptoms: ['logic-not-responding']
  },
  'texture-missing': {
    raw: /texture.*(missing|not found)|missing texture/i,
    ip: 'Lumo',
    plain: 'The texture path or file name is wrong, or the pack format does not match.',
    symptoms: ['visual-wrong']
  },
  'game-crashes-on-launch': {
    raw: /(game|minecraft).*(crash|closes).*(launch|loading)/i,
    ip: 'Lumo',
    plain: 'A mod or file fails while loading, often a version or dependency problem.',
    symptoms: ['logic-not-responding']
  },
  'function-does-not-run': {
    raw: /function.*(does not run|not running)|datapack.*(not|disabled)/i,
    ip: 'Lumo',
    plain: 'The function path or namespace is wrong, or the data pack is not enabled.',
    symptoms: ['logic-not-responding']
  },
  'state-not-found': {
    raw: /state.*(not found|does not exist)|invalid state/i,
    ip: 'Lumo',
    plain: 'The state number has no Statedef, so the character has nowhere to go.',
    symptoms: ['logic-not-responding']
  },
  'animation-not-found': {
    raw: /anim.*(not found|does not exist)|missing anim/i,
    ip: 'Lumo',
    plain: 'The AIR action is missing or the file is not listed in the .def.',
    symptoms: ['visual-blank']
  },
  'command-not-registering': {
    raw: /command.*(not registering|not working)|special move.*not/i,
    ip: 'Lumo',
    plain: 'The command name or input sequence does not match the ChangeState trigger.',
    symptoms: ['logic-not-responding']
  },
  'character-crashes-on-select': {
    raw: /character.*crash.*select|def.*(sprite|error)/i,
    ip: 'Lumo',
    plain: 'A path, sprite file or version in the .def is wrong.',
    symptoms: ['logic-not-responding']
  },
  'hitbox-or-collision-wrong': {
    raw: /hitbox.*(wrong|miss)|clsn|collision.*wrong/i,
    ip: 'Lumo',
    plain: 'The CLSN hitboxes are missing or on the wrong frames.',
    symptoms: ['physics-stuck']
  },
  'plugin-not-loading': {
    raw: /plugin.*(not loading|not appearing)/i,
    ip: 'Lumo',
    plain: 'The plugin folder or manifest.json is wrong, or the API version does not match.',
    symptoms: ['logic-not-responding']
  },
  'park-or-ride-not-found': {
    raw: /(ride|guest|park).*(not found|does not exist)/i,
    ip: 'Lumo',
    plain: 'The ride or guest id is wrong, or the object is not in this park.',
    symptoms: ['logic-not-responding']
  },
  'plugin-event-not-firing': {
    raw: /event.*(not firing|never runs)|subscribe.*event/i,
    ip: 'Lumo',
    plain: 'The plugin never subscribed, or the event name is wrong.',
    symptoms: ['logic-not-responding']
  },
  'ride-or-scenery-not-building': {
    raw: /(ride|scenery).*(not building|not placed)/i,
    ip: 'Lumo',
    plain: 'The tile coordinates, height or object availability is wrong.',
    symptoms: ['logic-not-responding']
  },
  'plugin-error-in-console': {
    raw: /plugin.*(error|console)/i,
    ip: 'Lumo',
    plain: 'A JavaScript error stopped the plugin, often a missing API object or a typo.',
    symptoms: ['logic-not-responding']
  },
  'smapi-mod-not-loading': {
    raw: /smapi.*(mod.*not loading|not loading)|mod.*(not loading).*stardew/i,
    ip: 'Lumo',
    plain: 'The mod folder or manifest.json is wrong, or the version does not match.',
    symptoms: ['logic-not-responding']
  },
  'content-patcher-patch-not-applying': {
    raw: /content patcher.*(not applying|nothing)|patch.*not applying/i,
    ip: 'Lumo',
    plain: 'The content.json target or entries are wrong, or Content Patcher is out of date.',
    symptoms: ['logic-not-responding']
  },
  'game-crashes-on-load': {
    raw: /(game|stardew).*(crash|closes).*(load|launch)/i,
    ip: 'Lumo',
    plain: 'A mod dependency or version fails while loading.',
    symptoms: ['logic-not-responding']
  },
  'texture-or-sprite-missing': {
    raw: /(texture|sprite).*(missing|not showing)/i,
    ip: 'Lumo',
    plain: 'The asset path, file name or PNG size is wrong.',
    symptoms: ['visual-wrong']
  },
  'mod-works-but-nothing-changes': {
    raw: /mod.*(works|loads).*(nothing|no change)/i,
    ip: 'Lumo',
    plain: 'The wrong save, asset target or config is in use.',
    symptoms: ['logic-not-responding']
  },
  'mod-not-loading-in-tmodloader': {
    raw: /tmodloader.*(not loading|not appear)|terraria.*mod.*not/i,
    ip: 'Lumo',
    plain: 'The tModLoader version or a dependency does not match.',
    symptoms: ['logic-not-responding']
  },
  'world-or-player-won-t-load': {
    raw: /world.*(won'?t load|fails to load)|player.*won'?t load/i,
    ip: 'Lumo',
    plain: 'The world file is corrupted or needs a mod or version that is missing.',
    symptoms: ['logic-not-responding']
  },
  'recipe-or-item-not-appearing': {
    raw: /(recipe|item).*(not appearing|missing)/i,
    ip: 'Lumo',
    plain: 'The item is not registered or the recipe was not added.',
    symptoms: ['logic-not-responding']
  },
  'sprite-not-showing': {
    raw: /sprite.*(not showing|invisible)/i,
    ip: 'Lumo',
    plain: 'The texture path, size or autoload is wrong.',
    symptoms: ['visual-wrong']
  },
  'world-edit-did-not-save': {
    raw: /world.*(not saved|edit.*not)/i,
    ip: 'Lumo',
    plain: 'The wrong world file was edited, or the save was not written.',
    symptoms: ['logic-not-responding']
  },
  'design-won-t-export': {
    raw: /(design|export).*(won'?t export|export fails|empty)/i,
    ip: 'Lumo',
    plain: 'The shapes are not grouped, or the design is empty.',
    symptoms: ['logic-not-responding']
  },
  'shape-looks-wrong-or-broken': {
    raw: /shape.*(wrong|broken|overlap)/i,
    ip: 'Lumo',
    plain: 'The shapes are ungrouped, off the workplane, or a stray shape is left behind.',
    symptoms: ['visual-wrong']
  },
  'print-comes-out-too-small-or-big': {
    raw: /print.*(too small|too big|wrong size)/i,
    ip: 'Lumo',
    plain: 'The model units or slicer scale is wrong.',
    symptoms: ['visual-wrong']
  },
  'hole-or-cut-not-working': {
    raw: /hole.*(not working|does not cut)|cut.*not working/i,
    ip: 'Lumo',
    plain: 'The shape is not set to Hole, or it was not grouped with the solid.',
    symptoms: ['visual-wrong']
  },
  'design-not-saving': {
    raw: /design.*(not saving|disappears)/i,
    ip: 'Lumo',
    plain: 'The browser or account did not save the design.',
    symptoms: ['logic-not-responding']
  }
};

function slugify(text) {
  return text
    .replace(/^🐛\s*/, '')
    .toLowerCase()
    .replace(/&[a-z]+;/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function stripTags(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function divBlock(src, start) {
  let depth = 0;
  let i = start;
  while (i < src.length) {
    const open = src.indexOf('<div', i);
    const close = src.indexOf('</div>', i);
    if (close === -1) return null;
    if (open !== -1 && open < close) {
      depth++;
      i = open + 4;
    } else {
      depth--;
      i = close + 6;
      if (depth === 0) return src.slice(start, i);
    }
  }
  return null;
}

const html = fs.readFileSync(PAGE, 'utf8');
const engines = {};
const sectionRe = /<div class="engine-section[^"]*"[^>]*id="engine-([a-z0-9]+)"[^>]*>/g;
const sections = [];
let sm;
while ((sm = sectionRe.exec(html))) {
  sections.push({ engine: sm[1], start: sm.index });
}
sections.forEach((section, index) => {
  const end = index + 1 < sections.length ? sections[index + 1].start : html.length;
  const body = html.slice(section.start, end);
  const cards = [];
  const cardRe = /<div class="error-card"/g;
  let cm;
  while ((cm = cardRe.exec(body))) {
    const block = divBlock(body, cm.index);
    if (!block) continue;
    const keywordMatch = block.match(/data-keywords="([^"]*)"/);
    const titleMatch = block.match(/<div class="error-title">([\s\S]*?)<\/div>/);
    const problemMatch = block.match(/<div class="box-problem">[\s\S]*?<div class="box-text">([\s\S]*?)<\/div>/);
    const stepsMatch = block.match(/<ol class="solution-steps">([\s\S]*?)<\/ol>/);
    const preventMatch = block.match(/<div class="box-prevent">[\s\S]*?<div class="box-text">([\s\S]*?)<\/div>/);
    const title = titleMatch ? stripTags(titleMatch[1]) : 'Untitled bug';
    const slug = slugify(title);
    const steps = [];
    if (stepsMatch) {
      const liRe = /<li>([\s\S]*?)<\/li>/g;
      let lm;
      while ((lm = liRe.exec(stepsMatch[1]))) steps.push(stripTags(lm[1]));
    }
    const info = meta[slug] || {};
    const id = section.engine + '-' + slug;
    cards.push({
      id,
      engine: section.engine,
      raw_signature: info.raw ? info.raw.source : '',
      kid_title: info.kid || title.replace(/^🐛\s*/, ''),
      ip_character: info.ip || 'Echo',
      plain_translation: info.plain || (problemMatch ? stripTags(problemMatch[1]) : ''),
      checklist_fixes: steps,
      snippet_handoff_id: info.snippet || null,
      problem_html: problemMatch ? problemMatch[1].trim() : '',
      prevention_html: preventMatch ? preventMatch[1].trim() : '',
      keywords: keywordMatch ? keywordMatch[1] : '',
      symptoms: info.symptoms || []
    });
  }
  engines[section.engine] = cards;
});

fs.mkdirSync(OUT, { recursive: true });
for (const [engine, cards] of Object.entries(engines)) {
  const file = path.join(OUT, 'errors-' + engine + '.json');
  fs.writeFileSync(file, JSON.stringify(cards, null, 2) + '\n', 'utf8');
  console.log('Wrote ' + path.relative(ROOT, file) + ' (' + cards.length + ' cards)');
}

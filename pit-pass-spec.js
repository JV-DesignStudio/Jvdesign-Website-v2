(function (root, factory) {
  var spec = factory();
  if (typeof module === 'object' && module.exports) module.exports = spec;
  if (root) root.JVDS_PIT_PASS = spec;
})(typeof window !== 'undefined' ? window : null, function () {
  return {
    key: 'jvds_pit_pass',
    workshop: {
      url: '/workshops/scratch-platformer-workshop.html',
      title: 'Jump & Run! Build a Platformer in Scratch'
    },
    labels: {
      when: 'WHEN space key pressed',
      jump: 'SET pvy to 9',
      forever: 'FOREVER',
      move: 'CHANGE y by pvy',
      gravity: 'CHANGE pvy by -0.5',
      ifCoin: 'IF touching coin',
      hideCoin: 'HIDE coin',
      score: 'CHANGE score by 1',
      whenScore: 'WHEN score = 5',
      setWin: 'SET gameState to win',
      say: 'SAY Finished!',
      stopAll: 'STOP all'
    },
    stops: [
      {
        id: 'jump',
        step: 4,
        stamp: 'Jump',
        title: 'Build the jump.',
        lede: 'This is the exact wiring inside the Scratch platformer. One script fires when you press space. One loop runs every frame. Put each block in the right script, then run it.',
        stage: { ramp: true, flag: true },
        blocks: [
          { id: 'gravity', kind: 'rule' },
          { id: 'move', kind: 'move' },
          { id: 'when', kind: 'event' },
          { id: 'forever', kind: 'loop' },
          { id: 'jump', kind: 'action' }
        ],
        trays: [
          { id: 'jump', name: 'Jump script', sub: 'runs when you press space', count: 2 },
          { id: 'loop', name: 'Gravity loop', sub: 'runs every frame', count: 3 }
        ],
        order: { jump: ['when', 'jump'], loop: ['forever', 'move', 'gravity'] },
        hints: [
          'Silly crash. The jump script starts with the event: WHEN space key pressed.',
          'Silly crash. The jump needs a push: SET pvy to 9.',
          'Silly crash. The gravity loop starts with FOREVER.',
          'Silly crash. Inside the loop, move the car first: CHANGE y by pvy.',
          'Silly crash. Then add gravity: CHANGE pvy by -0.5.'
        ],
        predict: {
          question: 'What will the car do when you run this?',
          options: ['Hop the ramp and land', 'Fly off the top', 'Stay still'],
          correct: 0
        },
        success: 'Both scripts wired. That is the exact jump the Scratch platformer builds. Now make the rally car yours.'
      },
      {
        id: 'coin',
        step: 5,
        stamp: 'Coin',
        title: 'Catch the coin.',
        lede: 'A condition checks something before it acts. Put the blocks in order so the car only scores when it touches the coin.',
        stage: { coin: true },
        blocks: [
          { id: 'score', kind: 'action' },
          { id: 'hideCoin', kind: 'action' },
          { id: 'forever', kind: 'loop' },
          { id: 'ifCoin', kind: 'condition' }
        ],
        trays: [
          { id: 'coin', name: 'Coin script', sub: 'runs every frame', count: 4 }
        ],
        order: { coin: ['forever', 'ifCoin', 'hideCoin', 'score'] },
        hints: [
          'Silly crash. Start the coin script with FOREVER.',
          'Silly crash. Add the check: IF touching coin.',
          'Silly crash. Hide the coin inside the check.',
          'Silly crash. Then add the score inside the check.'
        ],
        predict: {
          question: 'What will the coin script do?',
          options: ['Hide the coin and add 1 to score', 'Add 1 to score every frame', 'Do nothing'],
          correct: 0
        },
        success: 'That is a condition. The coin hides and the score goes up only when the car touches it. A silly crash here usually means the score fires every frame.'
      },
      {
        id: 'finish',
        step: 6,
        stamp: 'Finish',
        title: 'Cross the finish.',
        lede: 'The flag ends the run. Say the result before you stop the script, or the learner never sees it.',
        stage: { flag: true, bubble: true },
        blocks: [
          { id: 'stopAll', kind: 'rule' },
          { id: 'whenScore', kind: 'event' },
          { id: 'setWin', kind: 'action' },
          { id: 'say', kind: 'action' }
        ],
        trays: [
          { id: 'finish', name: 'Win script', sub: 'runs when the score reaches 5', count: 4 }
        ],
        order: { finish: ['whenScore', 'setWin', 'say', 'stopAll'] },
        hints: [
          'Silly crash. Start with the event: WHEN score = 5.',
          'Silly crash. Set gameState to win.',
          'Silly crash. Say the result before you stop.',
          'Silly crash. STOP all comes last, after the message.'
        ],
        predict: {
          question: 'What will happen at the end?',
          options: ['Say Finished!, then stop', 'Stop before saying anything', 'Start another lap'],
          correct: 0
        },
        success: 'That is the win screen. Score 5, set gameState to win, say the result, then stop the scripts. Now the rally has a start, a score and an ending.'
      }
    ],
    lab: {
      jump: { min: 3, max: 16, step: 1, value: 9 },
      gravity: { min: -1, max: -0.1, step: 0.1, value: -0.5 }
    }
  };
});

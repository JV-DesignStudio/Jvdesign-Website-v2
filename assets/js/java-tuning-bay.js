/* Java Tuning Bay + Java Lab (A3540)
   Edit the real GamePanel.java values, run a live Pong in the page, then take
   the same numbers into a browser IDE or the JDK. Plain script, CSP-safe. */
(function () {
  'use strict';

  var source = document.getElementById('jtb-source');
  var runBtn = document.getElementById('jtb-run');
  var statusEl = document.getElementById('jtb-status');
  var canvas = document.getElementById('jtb-canvas');
  var speedEl = document.getElementById('jtb-speed');
  var aiEl = document.getElementById('jtb-ai');
  var winEl = document.getElementById('jtb-win');
  var whyEl = document.getElementById('jtb-why');
  var snippetEl = document.getElementById('jtb-snippet');
  var copyBtn = document.getElementById('jtb-copy');
  var presetBtns = document.querySelectorAll('.jtb-preset');
  var fullEl = document.getElementById('jtb-full');
  var fullCopyBtn = document.getElementById('jtb-copy-full');
  var downloadBtn = document.getElementById('jtb-lab-download');
  var labCopyBtn = document.getElementById('jtb-lab-copy');
  var labStatus = document.getElementById('jtb-lab-status');
  var ideBtns = document.querySelectorAll('[data-ide]');

  if (!source || !runBtn || !statusEl || !canvas || !canvas.getContext || !speedEl || !aiEl || !winEl || !snippetEl || !copyBtn || !fullEl) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var STORE = 'jvds_java_tune_v1';
  var DEFAULTS = { paddleSpeed: 5, ballSpeed: 4, aiSpeed: 4, winScore: 7, paddleHeight: 70 };
  var LIMITS = {
    paddleSpeed: { min: 1, max: 12, label: 'paddle speed' },
    ballSpeed: { min: 1, max: 12, label: 'ball speed' },
    aiSpeed: { min: 1, max: 12, label: 'AI speed' },
    winScore: { min: 1, max: 21, label: 'win score' },
    paddleHeight: { min: 40, max: 160, label: 'paddle height' }
  };
  var PRESETS = {
    stock: { values: { paddleSpeed: 5, ballSpeed: 4, aiSpeed: 4, winScore: 7, paddleHeight: 70 }, note: 'Stock: balanced and easy to learn.' },
    turbo: { values: { paddleSpeed: 5, ballSpeed: 9, aiSpeed: 5, winScore: 7, paddleHeight: 70 }, note: 'Turbo ball: fast rallies and quick reactions.' },
    sleepy: { values: { paddleSpeed: 6, ballSpeed: 4, aiSpeed: 1, winScore: 7, paddleHeight: 70 }, note: 'Sleepy AI: you get time to line up your shots.' },
    giant: { values: { paddleSpeed: 5, ballSpeed: 4, aiSpeed: 4, winScore: 7, paddleHeight: 130 }, note: 'Giant paddles: hard to miss, so rallies last longer.' },
    sudden: { values: { paddleSpeed: 5, ballSpeed: 6, aiSpeed: 5, winScore: 3, paddleHeight: 80 }, note: 'Sudden death: first to 3, so every point counts.' }
  };

  var W = 600, H = 400, PAD_W = 10, BALL = 10;
  var values = Object.assign({}, DEFAULTS);

  var state = {
    p1Y: (H - DEFAULTS.paddleHeight) / 2,
    p2Y: (H - DEFAULTS.paddleHeight) / 2,
    bx: W / 2, by: H / 2,
    bvx: DEFAULTS.ballSpeed, bvy: Math.round(DEFAULTS.ballSpeed * 0.75),
    score1: 0, score2: 0, over: false, flash: 0
  };
  var keys = { up: false, down: false };
  var last = 0;
  var booted = false;

  function sourceFromValues(v) {
    return 'int paddleSpeed = ' + v.paddleSpeed + ';\n' +
      'int ballSpeed = ' + v.ballSpeed + ';\n' +
      'int aiSpeed = ' + v.aiSpeed + ';\n' +
      'int winScore = ' + v.winScore + ';\n' +
      'int paddleHeight = ' + v.paddleHeight + ';';
  }

  function snippetFromValues(v) {
    return 'static final int PADDLE_SPEED = ' + v.paddleSpeed + ';\n' +
      'static final int BALL_SPEED   = ' + v.ballSpeed + ';\n' +
      'static final int AI_SPEED     = ' + v.aiSpeed + ';\n' +
      'static final int WIN_SCORE    = ' + v.winScore + ';\n' +
      'static final int PADDLE_HEIGHT = ' + v.paddleHeight + ';';
  }

  function gameSource(v) {
    return [
      'import javax.swing.*;',
      'import java.awt.*;',
      'import java.awt.event.*;',
      '',
      'public class GamePanel extends JPanel implements ActionListener, KeyListener {',
      '    static final int WIDTH = 600, HEIGHT = 400;',
      '    static final int PADDLE_SPEED = ' + v.paddleSpeed + ';',
      '    static final int BALL_SPEED = ' + v.ballSpeed + ';',
      '    static final int AI_SPEED = ' + v.aiSpeed + ';',
      '    static final int WIN_SCORE = ' + v.winScore + ';',
      '    static final int PADDLE_HEIGHT = ' + v.paddleHeight + ';',
      '    static final int PADDLE_WIDTH = 10;',
      '    static final int BALL_SIZE = 10;',
      '',
      '    int p1Y = (HEIGHT - PADDLE_HEIGHT) / 2;',
      '    int p2Y = (HEIGHT - PADDLE_HEIGHT) / 2;',
      '    int bx = WIDTH / 2, by = HEIGHT / 2;',
      '    int bvx = BALL_SPEED, bvy = Math.max(1, BALL_SPEED * 3 / 4);',
      '    int score1 = 0, score2 = 0;',
      '    boolean wHeld = false, sHeld = false;',
      '',
      '    public GamePanel() {',
      '        setPreferredSize(new Dimension(WIDTH, HEIGHT));',
      '        setBackground(new Color(12, 14, 24));',
      '        setFocusable(true);',
      '        addKeyListener(this);',
      '        new Timer(1000 / 60, this).start();',
      '    }',
      '',
      '    void serve(int dir) {',
      '        bx = WIDTH / 2; by = HEIGHT / 2;',
      '        bvx = BALL_SPEED * dir;',
      '        bvy = (Math.random() < 0.5 ? -1 : 1) * Math.max(1, BALL_SPEED * 3 / 4);',
      '    }',
      '',
      '    public void actionPerformed(ActionEvent e) {',
      '        if (score1 >= WIN_SCORE || score2 >= WIN_SCORE) return;',
      '        if (wHeld) p1Y -= PADDLE_SPEED;',
      '        if (sHeld) p1Y += PADDLE_SPEED;',
      '        p1Y = Math.max(0, Math.min(HEIGHT - PADDLE_HEIGHT, p1Y));',
      '',
      '        bx += bvx; by += bvy;',
      '        if (by <= 0 || by + BALL_SIZE >= HEIGHT) bvy = -bvy;',
      '',
      '        if (bvx < 0 && bx <= 25 && bx + BALL_SIZE >= 15 && by + BALL_SIZE >= p1Y && by <= p1Y + PADDLE_HEIGHT) {',
      '            bvx = -bvx;',
      '            bvy = ((by + BALL_SIZE / 2) - (p1Y + PADDLE_HEIGHT / 2)) / 5;',
      '        }',
      '        if (bvx > 0 && bx + BALL_SIZE >= 575 && bx <= 585 && by + BALL_SIZE >= p2Y && by <= p2Y + PADDLE_HEIGHT) {',
      '            bvx = -bvx;',
      '            bvy = ((by + BALL_SIZE / 2) - (p2Y + PADDLE_HEIGHT / 2)) / 5;',
      '        }',
      '',
      '        int padCentre = p2Y + PADDLE_HEIGHT / 2, ballCentre = by + BALL_SIZE / 2;',
      '        if (padCentre < ballCentre - 10) p2Y += AI_SPEED;',
      '        if (padCentre > ballCentre + 10) p2Y -= AI_SPEED;',
      '        p2Y = Math.max(0, Math.min(HEIGHT - PADDLE_HEIGHT, p2Y));',
      '',
      '        if (bx < -10) { score2++; serve(1); }',
      '        if (bx > WIDTH + 10) { score1++; serve(-1); }',
      '        repaint();',
      '    }',
      '',
      '    protected void paintComponent(Graphics g) {',
      '        super.paintComponent(g);',
      '        g.setColor(new Color(60, 66, 96));',
      '        for (int y = 0; y < HEIGHT; y += 20) g.fillRect(WIDTH / 2 - 3, y, 6, 12);',
      '        g.setColor(Color.WHITE);',
      '        g.fillRect(15, p1Y, PADDLE_WIDTH, PADDLE_HEIGHT);',
      '        g.fillRect(WIDTH - 25, p2Y, PADDLE_WIDTH, PADDLE_HEIGHT);',
      '        g.fillRect(bx, by, BALL_SIZE, BALL_SIZE);',
      '        g.setFont(new Font("Monospaced", Font.BOLD, 48));',
      '        g.drawString(String.valueOf(score1), WIDTH / 2 - 80, 60);',
      '        g.drawString(String.valueOf(score2), WIDTH / 2 + 60, 60);',
      '        if (score1 >= WIN_SCORE || score2 >= WIN_SCORE) {',
      '            g.setFont(new Font("Monospaced", Font.BOLD, 28));',
      '            String msg = score1 >= WIN_SCORE ? "YOU WIN!" : "COMPUTER WINS";',
      '            g.drawString(msg, WIDTH / 2 - g.getFontMetrics().stringWidth(msg) / 2, HEIGHT / 2);',
      '        }',
      '    }',
      '',
      '    public void keyPressed(KeyEvent e) {',
      '        if (e.getKeyCode() == KeyEvent.VK_W || e.getKeyCode() == KeyEvent.VK_UP) wHeld = true;',
      '        if (e.getKeyCode() == KeyEvent.VK_S || e.getKeyCode() == KeyEvent.VK_DOWN) sHeld = true;',
      '    }',
      '    public void keyReleased(KeyEvent e) {',
      '        if (e.getKeyCode() == KeyEvent.VK_W || e.getKeyCode() == KeyEvent.VK_UP) wHeld = false;',
      '        if (e.getKeyCode() == KeyEvent.VK_S || e.getKeyCode() == KeyEvent.VK_DOWN) sHeld = false;',
      '    }',
      '    public void keyTyped(KeyEvent e) {}',
      '',
      '    public static void main(String[] args) {',
      '        JFrame frame = new JFrame("My Java Pong");',
      '        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);',
      '        frame.add(new GamePanel());',
      '        frame.pack();',
      '        frame.setLocationRelativeTo(null);',
      '        frame.setVisible(true);',
      '    }',
      '}'
    ].join('\n');
  }

  function demoSource(v) {
    return [
      'public class Main {',
      '    static final int PADDLE_SPEED = ' + v.paddleSpeed + ';',
      '    static final int BALL_SPEED = ' + v.ballSpeed + ';',
      '    static final int AI_SPEED = ' + v.aiSpeed + ';',
      '    static final int WIN_SCORE = ' + v.winScore + ';',
      '    static final int PADDLE_HEIGHT = ' + v.paddleHeight + ';',
      '',
      '    public static void main(String[] args) {',
      '        System.out.println("My Java Pong settings");',
      '        System.out.println("Paddle speed:  " + PADDLE_SPEED);',
      '        System.out.println("Ball speed:    " + BALL_SPEED);',
      '        System.out.println("AI speed:      " + AI_SPEED);',
      '        System.out.println("Paddle height: " + PADDLE_HEIGHT);',
      '        System.out.println("First to:      " + WIN_SCORE);',
      '        System.out.println();',
      '        int rallies = 0, you = 0, ai = 0;',
      '        while (you < WIN_SCORE && ai < WIN_SCORE) {',
      '            rallies++;',
      '            boolean youWin = Math.random() < 0.5 + (BALL_SPEED - AI_SPEED) * 0.03;',
      '            if (youWin) you++; else ai++;',
      '            System.out.println("Rally " + rallies + ": " + you + " - " + ai);',
      '        }',
      '        System.out.println(you >= WIN_SCORE ? "You win!" : "Computer wins");',
      '    }',
      '}'
    ].join('\n');
  }

  function setStatus(text, kind) {
    statusEl.textContent = text;
    statusEl.className = 'jtb-status' + (kind ? ' ' + kind : '');
  }

  function parse(text) {
    var out = {};
    var keysInOrder = ['paddleSpeed', 'ballSpeed', 'aiSpeed', 'winScore', 'paddleHeight'];
    for (var i = 0; i < keysInOrder.length; i++) {
      var key = keysInOrder[i];
      var re = new RegExp('\\b' + key + '\\s*=\\s*(-?\\d+)');
      var m = text.match(re);
      if (!m) {
        return { error: 'Add a line like "int ' + key + ' = ..." so the game knows your ' + LIMITS[key].label + '.' };
      }
      var n = parseInt(m[1], 10);
      var lim = LIMITS[key];
      if (isNaN(n) || n < lim.min || n > lim.max) {
        return { error: 'The ' + lim.label + ' must be between ' + lim.min + ' and ' + lim.max + '.' };
      }
      out[key] = n;
    }
    return { values: out };
  }

  function applyValues(v) {
    values = Object.assign({}, v);
    state.p1Y = Math.max(0, Math.min(H - values.paddleHeight, state.p1Y));
    state.p2Y = Math.max(0, Math.min(H - values.paddleHeight, state.p2Y));
    speedEl.textContent = String(values.ballSpeed);
    aiEl.textContent = String(values.aiSpeed);
    winEl.textContent = String(values.winScore);
    snippetEl.textContent = snippetFromValues(values);
    fullEl.textContent = gameSource(values);
    if (whyEl) {
      whyEl.textContent = 'A paddle speed of ' + values.paddleSpeed + ' moves your bat ' + (values.paddleSpeed <= 2 ? 'slowly, so plan ahead' : values.paddleSpeed >= 9 ? 'fast, so you can snap across the court' : 'at a steady pace') +
        '. A ball speed of ' + values.ballSpeed + ' makes each rally ' + (values.ballSpeed >= 8 ? 'short and quick' : values.ballSpeed <= 2 ? 'slow and easy' : 'feel balanced') +
        '. An AI speed of ' + values.aiSpeed + ' gives you ' + (values.aiSpeed <= 1 ? 'plenty of time' : values.aiSpeed >= 9 ? 'almost no time' : 'a fair challenge') + ' to line up.';
    }
    reset();
  }

  function reset() {
    state.p1Y = (H - values.paddleHeight) / 2;
    state.p2Y = (H - values.paddleHeight) / 2;
    state.bx = W / 2;
    state.by = H / 2;
    state.bvx = (Math.random() < 0.5 ? 1 : -1) * values.ballSpeed;
    state.bvy = (Math.random() < 0.5 ? 1 : -1) * Math.max(1, Math.round(values.ballSpeed * 0.75));
    state.score1 = 0;
    state.score2 = 0;
    state.over = false;
    state.flash = 0;
  }

  function serve(dir) {
    state.bx = W / 2;
    state.by = H / 2;
    state.bvx = values.ballSpeed * dir;
    state.bvy = (Math.random() < 0.5 ? 1 : -1) * Math.max(1, Math.round(values.ballSpeed * 0.75));
  }

  function draw() {
    ctx.fillStyle = '#0c0e18';
    ctx.fillRect(0, 0, W, H);
    if (state.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + (state.flash / 12 * 0.15) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.fillStyle = '#3c4260';
    for (var ny = 0; ny < H; ny += 20) ctx.fillRect(W / 2 - 3, ny, 6, 12);
    ctx.fillStyle = '#fff';
    ctx.fillRect(15, state.p1Y, PAD_W, values.paddleHeight);
    ctx.fillRect(W - 25, state.p2Y, PAD_W, values.paddleHeight);
    ctx.fillRect(state.bx, state.by, BALL, BALL);
    ctx.font = 'bold 48px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(state.score1), W / 2 - 80, 60);
    ctx.fillText(String(state.score2), W / 2 + 80, 60);
    if (state.over) {
      ctx.font = 'bold 34px monospace';
      var msg = state.score1 >= values.winScore ? 'YOU WIN!' : 'COMPUTER WINS';
      ctx.fillText(msg, W / 2, H / 2);
      ctx.font = '18px monospace';
      ctx.fillText('Press R to play again', W / 2, H / 2 + 38);
    }
    ctx.textAlign = 'left';
  }

  function frame(now) {
    if (!last) last = now;
    var dt = Math.min(32, now - last) / 16.667;
    last = now;

    if (!state.over) {
      if (keys.up) state.p1Y -= values.paddleSpeed * dt;
      if (keys.down) state.p1Y += values.paddleSpeed * dt;
      state.p1Y = Math.max(0, Math.min(H - values.paddleHeight, state.p1Y));

      state.bx += state.bvx * dt;
      state.by += state.bvy * dt;
      if (state.by <= 0 || state.by + BALL >= H) {
        state.bvy = -state.bvy;
        state.by = Math.max(0, Math.min(H - BALL, state.by));
      }

      if (state.bvx < 0 && state.bx <= 25 && state.bx + BALL >= 15 && state.by + BALL >= state.p1Y && state.by <= state.p1Y + values.paddleHeight) {
        state.bvx = -state.bvx;
        state.bvy = ((state.by + BALL / 2) - (state.p1Y + values.paddleHeight / 2)) / 5;
      }
      if (state.bvx > 0 && state.bx + BALL >= 575 && state.bx <= 585 && state.by + BALL >= state.p2Y && state.by <= state.p2Y + values.paddleHeight) {
        state.bvx = -state.bvx;
        state.bvy = ((state.by + BALL / 2) - (state.p2Y + values.paddleHeight / 2)) / 5;
      }
      if (Math.abs(state.bvy) < 1) state.bvy = (state.bvy < 0 ? -1 : 1) * Math.max(1, Math.round(values.ballSpeed * 0.5));

      var padCentre = state.p2Y + values.paddleHeight / 2;
      var ballCentre = state.by + BALL / 2;
      if (padCentre < ballCentre - 10) state.p2Y += values.aiSpeed * dt;
      if (padCentre > ballCentre + 10) state.p2Y -= values.aiSpeed * dt;
      state.p2Y = Math.max(0, Math.min(H - values.paddleHeight, state.p2Y));

      if (state.bx < -10) { state.score2++; state.flash = 12; serve(1); }
      if (state.bx > W + 10) { state.score1++; state.flash = 12; serve(-1); }
      if (state.flash > 0) state.flash--;
      if (state.score1 >= values.winScore || state.score2 >= values.winScore) state.over = true;
    }

    draw();
    canvas.setAttribute('data-p1y', String(Math.round(state.p1Y)));
    if (!booted) { booted = true; canvas.setAttribute('data-ready', '1'); }
    requestAnimationFrame(frame);
  }

  function runFromText() {
    var text = source.value || '';
    var parsed = parse(text);
    if (parsed.error) {
      setStatus(parsed.error, 'bad');
      return;
    }
    applyValues(parsed.values);
    try { localStorage.setItem(STORE, text); } catch (e) {}
    setStatus('Updated: the game now uses your values. Play it on the court.', 'good');
  }

  function copyText(text, done) {
    /* Copy synchronously so the feedback never depends on a clipboard promise
       settling, then also ask the Clipboard API (best effort). */
    legacyCopy(text);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { navigator.clipboard.writeText(text).catch(function () {}); } catch (e) {}
    }
    try { done(); } catch (e) {}
  }

  function legacyCopy(text) {
    var t = document.createElement('textarea');
    t.value = text;
    t.setAttribute('readonly', '');
    t.style.position = 'absolute';
    t.style.left = '-9999px';
    document.body.appendChild(t);
    t.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(t);
  }

  runBtn.addEventListener('click', runFromText);
  source.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { runFromText(); e.preventDefault(); }
  });

  Array.prototype.forEach.call(presetBtns, function (btn) {
    btn.addEventListener('click', function () {
      var preset = PRESETS[btn.getAttribute('data-preset')];
      if (!preset) return;
      var text = sourceFromValues(preset.values);
      source.value = text;
      applyValues(preset.values);
      try { localStorage.setItem(STORE, text); } catch (e) {}
      setStatus(preset.note + ' Press Run to keep it.', 'good');
    });
  });

  copyBtn.addEventListener('click', function () {
    copyText(snippetFromValues(values), function () {
      setStatus('Copied the constants. Paste them into GamePanel.java.', 'good');
    });
  });

  if (fullCopyBtn) fullCopyBtn.addEventListener('click', function () {
    copyText(gameSource(values), function () {
      if (labStatus) labStatus.textContent = 'Copied the full GamePanel.java.';
    });
  });

  if (labCopyBtn) labCopyBtn.addEventListener('click', function () {
    copyText(demoSource(values), function () {
      if (labStatus) labStatus.textContent = 'Copied Main.java. Paste it into the IDE, then press Run.';
    });
  });

  if (downloadBtn) downloadBtn.addEventListener('click', function () {
    try {
      var blob = new Blob([gameSource(values)], { type: 'text/plain' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'GamePanel.java';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      if (labStatus) labStatus.textContent = 'Downloaded GamePanel.java with your values.';
    } catch (e) {
      if (labStatus) labStatus.textContent = 'Could not download here. Use Copy full file instead.';
    }
  });

  Array.prototype.forEach.call(ideBtns, function (btn) {
    btn.addEventListener('click', function () {
      var which = btn.getAttribute('data-ide');
      var url = which === 'programiz'
        ? 'https://www.programiz.com/java-programming/online-compiler/'
        : 'https://www.jdoodle.com/online-java-compiler';
      copyText(demoSource(values), function () {
        if (labStatus) labStatus.textContent = 'Main.java copied. Paste it into the IDE, then press Run.';
      });
      window.open(url, '_blank', 'noopener');
    });
  });

  function onKey(e, down) {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { keys.up = down; e.preventDefault(); }
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { keys.down = down; e.preventDefault(); }
    if (down && (e.key === 'r' || e.key === 'R') && state.over) { reset(); e.preventDefault(); }
  }
  canvas.addEventListener('keydown', function (e) { onKey(e, true); });
  canvas.addEventListener('keyup', function (e) { onKey(e, false); });
  canvas.addEventListener('blur', function () { keys.up = keys.down = false; });
  canvas.addEventListener('click', function () { canvas.focus(); });
  canvas.addEventListener('pointerdown', function () { canvas.focus(); });

  var restored = null;
  try { restored = localStorage.getItem(STORE); } catch (e) {}
  if (restored) {
    source.value = restored;
    var fromStore = parse(restored);
    applyValues(fromStore.values || DEFAULTS);
    if (fromStore.values) setStatus('Your saved values are back. Press Run to replay.', 'good');
  } else {
    source.value = sourceFromValues(DEFAULTS);
    applyValues(DEFAULTS);
    setStatus('Stock game ready. Press Run or start playing.');
  }

  requestAnimationFrame(frame);
})();

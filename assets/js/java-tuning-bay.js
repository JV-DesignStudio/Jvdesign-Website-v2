/* Java Tuning Bay + Java Lab (A3540, A3541)
   One shared script, one config per episode. Each page sets
   data-jtb-game on the mount and this script builds the bay, the live
   mini-game, the copyable Java card and the Java Lab bridge.
   Plain script, CSP-safe, no inline executable code. */
(function (root) {
  'use strict';

  var NL = String.fromCharCode(10);

  function genericSource(fields, v) {
    var out = [];
    for (var i = 0; i < fields.length; i++) out.push('int ' + fields[i].java + ' = ' + v[fields[i].key] + ';');
    return out.join(NL);
  }
  function genericSnippet(fields, v) {
    var out = [];
    for (var i = 0; i < fields.length; i++) out.push('static final int ' + fields[i].constName + ' = ' + v[fields[i].key] + ';');
    return out.join(NL);
  }

  function isWordChar(c) { return /[A-Za-z0-9_]/.test(c); }

  function readIntAfter(text, key) {
    var i = 0;
    while (i < text.length) {
      var at = text.indexOf(key, i);
      if (at === -1) return null;
      if (at > 0 && isWordChar(text.charAt(at - 1))) { i = at + key.length; continue; }
      var j = at + key.length;
      while (j < text.length && (text.charAt(j) === ' ' || text.charAt(j) === '\t')) j++;
      if (text.charAt(j) !== '=') { i = at + key.length; continue; }
      j++;
      while (j < text.length && (text.charAt(j) === ' ' || text.charAt(j) === '\t')) j++;
      var neg = false;
      if (text.charAt(j) === '-') { neg = true; j++; }
      var start = j;
      while (j < text.length && text.charAt(j) >= '0' && text.charAt(j) <= '9') j++;
      if (j === start) return null;
      var n = parseInt(text.slice(start, j), 10);
      return neg ? -n : n;
    }
    return null;
  }

  function buildEpisodes() {
    var EP = {};

    EP.pong = {
      width: 600, height: 400, fileName: 'GamePanel.java',
      title: 'Change the numbers, then play it',
      lede: 'Before you type a line in your IDE, change the numbers that make Pong feel the way you want. Edit the Java values, press Run, then play the game in this page. These are the same values you paste into GamePanel.java, so the game you build is your own.',
      hint: 'Click the court, then use <b>W</b> and <b>S</b> or the arrows. Beat the computer to the win score.',
      canvasLabel: 'Pong court. Click the court, then use W and S or the up and down arrows to move your paddle. First to the win score wins.',
      takeNote: 'Paste these constants into your file, or open the full Java file in the Java Lab below.',
      labLede: 'A browser IDE is the quickest place to run real Java with nothing installed. The full Pong window needs the free JDK at home, so use both: check the logic in the browser, then play the window on your own machine.',
      labDemo: 'This small file prints how a rally plays with your values. It has no window, so it runs anywhere, even on a school computer.',
      labHome: 'Download the reference project and open GamePanel.java.',
      fields: [
        { key: 'paddleSpeed', java: 'paddleSpeed', constName: 'PADDLE_SPEED', label: 'paddle speed', min: 1, max: 12 },
        { key: 'ballSpeed', java: 'ballSpeed', constName: 'BALL_SPEED', label: 'ball speed', min: 1, max: 12 },
        { key: 'aiSpeed', java: 'aiSpeed', constName: 'AI_SPEED', label: 'AI speed', min: 1, max: 12 },
        { key: 'winScore', java: 'winScore', constName: 'WIN_SCORE', label: 'win score', min: 1, max: 21 },
        { key: 'paddleHeight', java: 'paddleHeight', constName: 'PADDLE_HEIGHT', label: 'paddle height', min: 40, max: 160 }
      ],
      defaults: { paddleSpeed: 5, ballSpeed: 4, aiSpeed: 4, winScore: 7, paddleHeight: 70 },
      presets: [
        { id: 'stock', label: 'Stock', values: { paddleSpeed: 5, ballSpeed: 4, aiSpeed: 4, winScore: 7, paddleHeight: 70 }, note: 'Stock: balanced and easy to learn.' },
        { id: 'turbo', label: 'Turbo ball', values: { paddleSpeed: 5, ballSpeed: 9, aiSpeed: 5, winScore: 7, paddleHeight: 70 }, note: 'Turbo ball: fast rallies and quick reactions.' },
        { id: 'sleepy', label: 'Sleepy AI', values: { paddleSpeed: 6, ballSpeed: 4, aiSpeed: 1, winScore: 7, paddleHeight: 70 }, note: 'Sleepy AI: you get time to line up your shots.' },
        { id: 'giant', label: 'Giant paddles', values: { paddleSpeed: 5, ballSpeed: 4, aiSpeed: 4, winScore: 7, paddleHeight: 130 }, note: 'Giant paddles: hard to miss, so rallies last longer.' },
        { id: 'sudden', label: 'Sudden death', values: { paddleSpeed: 5, ballSpeed: 6, aiSpeed: 5, winScore: 3, paddleHeight: 80 }, note: 'Sudden death: first to 3, so every point counts.' }
      ],
      hud: [
        { id: 'jtb-speed', label: 'Rally speed', key: 'ballSpeed' },
        { id: 'jtb-ai', label: 'AI reaction', key: 'aiSpeed' },
        { id: 'jtb-win', label: 'First to', key: 'winScore' }
      ],
      why: function (v) {
        return 'A paddle speed of ' + v.paddleSpeed + ' moves your bat ' + (v.paddleSpeed <= 2 ? 'slowly, so plan ahead' : v.paddleSpeed >= 9 ? 'fast, so you can snap across the court' : 'at a steady pace') +
          '. A ball speed of ' + v.ballSpeed + ' makes each rally ' + (v.ballSpeed >= 8 ? 'short and quick' : v.ballSpeed <= 2 ? 'slow and easy' : 'feel balanced') +
          '. An AI speed of ' + v.aiSpeed + ' gives you ' + (v.aiSpeed <= 1 ? 'plenty of time' : v.aiSpeed >= 9 ? 'almost no time' : 'a fair challenge') + ' to line up.';
      },
      source: genericSource,
      snippet: function (fields, v) {
        return 'static final int PADDLE_SPEED = ' + v.paddleSpeed + ';' + NL +
          'static final int BALL_SPEED   = ' + v.ballSpeed + ';' + NL +
          'static final int AI_SPEED     = ' + v.aiSpeed + ';' + NL +
          'static final int WIN_SCORE    = ' + v.winScore + ';' + NL +
          'static final int PADDLE_HEIGHT = ' + v.paddleHeight + ';';
      },
      full: function (v) { return `import javax.swing.*;
import java.awt.*;
import java.awt.event.*;

public class GamePanel extends JPanel implements ActionListener, KeyListener {
    static final int WIDTH = 600, HEIGHT = 400;
    static final int PADDLE_SPEED = ${v.paddleSpeed};
    static final int BALL_SPEED = ${v.ballSpeed};
    static final int AI_SPEED = ${v.aiSpeed};
    static final int WIN_SCORE = ${v.winScore};
    static final int PADDLE_HEIGHT = ${v.paddleHeight};
    static final int PADDLE_WIDTH = 10;
    static final int BALL_SIZE = 10;

    int p1Y = (HEIGHT - PADDLE_HEIGHT) / 2;
    int p2Y = (HEIGHT - PADDLE_HEIGHT) / 2;
    int bx = WIDTH / 2, by = HEIGHT / 2;
    int bvx = BALL_SPEED, bvy = Math.max(1, BALL_SPEED * 3 / 4);
    int score1 = 0, score2 = 0;
    boolean wHeld = false, sHeld = false;

    public GamePanel() {
        setPreferredSize(new Dimension(WIDTH, HEIGHT));
        setBackground(new Color(12, 14, 24));
        setFocusable(true);
        addKeyListener(this);
        new Timer(1000 / 60, this).start();
    }

    void serve(int dir) {
        bx = WIDTH / 2; by = HEIGHT / 2;
        bvx = BALL_SPEED * dir;
        bvy = (Math.random() < 0.5 ? -1 : 1) * Math.max(1, BALL_SPEED * 3 / 4);
    }

    public void actionPerformed(ActionEvent e) {
        if (score1 >= WIN_SCORE || score2 >= WIN_SCORE) return;
        if (wHeld) p1Y -= PADDLE_SPEED;
        if (sHeld) p1Y += PADDLE_SPEED;
        p1Y = Math.max(0, Math.min(HEIGHT - PADDLE_HEIGHT, p1Y));

        bx += bvx; by += bvy;
        if (by <= 0 || by + BALL_SIZE >= HEIGHT) bvy = -bvy;

        if (bvx < 0 && bx <= 25 && bx + BALL_SIZE >= 15 && by + BALL_SIZE >= p1Y && by <= p1Y + PADDLE_HEIGHT) {
            bvx = -bvx;
            bvy = ((by + BALL_SIZE / 2) - (p1Y + PADDLE_HEIGHT / 2)) / 5;
        }
        if (bvx > 0 && bx + BALL_SIZE >= 575 && bx <= 585 && by + BALL_SIZE >= p2Y && by <= p2Y + PADDLE_HEIGHT) {
            bvx = -bvx;
            bvy = ((by + BALL_SIZE / 2) - (p2Y + PADDLE_HEIGHT / 2)) / 5;
        }

        int padCentre = p2Y + PADDLE_HEIGHT / 2, ballCentre = by + BALL_SIZE / 2;
        if (padCentre < ballCentre - 10) p2Y += AI_SPEED;
        if (padCentre > ballCentre + 10) p2Y -= AI_SPEED;
        p2Y = Math.max(0, Math.min(HEIGHT - PADDLE_HEIGHT, p2Y));

        if (bx < -10) { score2++; serve(1); }
        if (bx > WIDTH + 10) { score1++; serve(-1); }
        repaint();
    }

    protected void paintComponent(Graphics g) {
        super.paintComponent(g);
        g.setColor(new Color(60, 66, 96));
        for (int y = 0; y < HEIGHT; y += 20) g.fillRect(WIDTH / 2 - 3, y, 6, 12);
        g.setColor(Color.WHITE);
        g.fillRect(15, p1Y, PADDLE_WIDTH, PADDLE_HEIGHT);
        g.fillRect(WIDTH - 25, p2Y, PADDLE_WIDTH, PADDLE_HEIGHT);
        g.fillRect(bx, by, BALL_SIZE, BALL_SIZE);
        g.setFont(new Font("Monospaced", Font.BOLD, 48));
        g.drawString(String.valueOf(score1), WIDTH / 2 - 80, 60);
        g.drawString(String.valueOf(score2), WIDTH / 2 + 60, 60);
        if (score1 >= WIN_SCORE || score2 >= WIN_SCORE) {
            g.setFont(new Font("Monospaced", Font.BOLD, 28));
            String msg = score1 >= WIN_SCORE ? "YOU WIN!" : "COMPUTER WINS";
            g.drawString(msg, WIDTH / 2 - g.getFontMetrics().stringWidth(msg) / 2, HEIGHT / 2);
        }
    }

    public void keyPressed(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.VK_W || e.getKeyCode() == KeyEvent.VK_UP) wHeld = true;
        if (e.getKeyCode() == KeyEvent.VK_S || e.getKeyCode() == KeyEvent.VK_DOWN) sHeld = true;
    }
    public void keyReleased(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.VK_W || e.getKeyCode() == KeyEvent.VK_UP) wHeld = false;
        if (e.getKeyCode() == KeyEvent.VK_S || e.getKeyCode() == KeyEvent.VK_DOWN) sHeld = false;
    }
    public void keyTyped(KeyEvent e) {}

    public static void main(String[] args) {
        JFrame frame = new JFrame("My Java Pong");
        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        frame.add(new GamePanel());
        frame.pack();
        frame.setLocationRelativeTo(null);
        frame.setVisible(true);
    }
}`; },
      demo: function (v) { return `public class Main {
    static final int PADDLE_SPEED = ${v.paddleSpeed};
    static final int BALL_SPEED = ${v.ballSpeed};
    static final int AI_SPEED = ${v.aiSpeed};
    static final int WIN_SCORE = ${v.winScore};
    static final int PADDLE_HEIGHT = ${v.paddleHeight};

    public static void main(String[] args) {
        System.out.println("My Java Pong settings");
        System.out.println("Paddle speed:  " + PADDLE_SPEED);
        System.out.println("Ball speed:    " + BALL_SPEED);
        System.out.println("AI speed:      " + AI_SPEED);
        System.out.println("Paddle height: " + PADDLE_HEIGHT);
        System.out.println("First to:      " + WIN_SCORE);
        System.out.println();
        int rallies = 0, you = 0, ai = 0;
        while (you < WIN_SCORE && ai < WIN_SCORE) {
            rallies++;
            boolean youWin = Math.random() < 0.5 + (BALL_SPEED - AI_SPEED) * 0.03;
            if (youWin) you++; else ai++;
            System.out.println("Rally " + rallies + ": " + you + " - " + ai);
        }
        System.out.println(you >= WIN_SCORE ? "You win!" : "Computer wins");
    }
}`; },
      createGame: pongGame
    };

    EP.platformer = {
      width: 600, height: 400, fileName: 'GamePanel.java',
      title: 'Change gravity and jump power, then play it',
      lede: 'Before you build the platformer, tune the three numbers that decide how it feels. Edit the Java values, press Run, then run and jump around the little level in this page.',
      hint: 'Click the stage, then use the arrow keys or <b>A</b> and <b>D</b> to run. Press <b>Space</b> or <b>Up</b> to jump.',
      canvasLabel: 'Platformer level. Click the stage, then use the arrow keys or A and D to run and Space or the up arrow to jump.',
      takeNote: 'Paste these constants into your GamePanel.java, or open the full file in the Java Lab below.',
      labLede: 'Run the small file in a browser IDE to see your jump maths, then open the full window at home with the free JDK.',
      labDemo: 'This small file prints your jump height and hang time, so you can predict how the level will feel before you build it.',
      labHome: 'Download the reference project and open GamePanel.java.',
      fields: [
        { key: 'gravity', java: 'gravity', constName: 'GRAVITY', label: 'gravity', min: 1, max: 6 },
        { key: 'jumpPower', java: 'jumpPower', constName: 'JUMP_POWER', label: 'jump power', min: 8, max: 24 },
        { key: 'moveSpeed', java: 'moveSpeed', constName: 'MOVE_SPEED', label: 'move speed', min: 2, max: 10 }
      ],
      defaults: { gravity: 2, jumpPower: 14, moveSpeed: 4 },
      presets: [
        { id: 'stock', label: 'Stock', values: { gravity: 2, jumpPower: 14, moveSpeed: 4 }, note: 'Stock: a steady, friendly jump.' },
        { id: 'moon', label: 'Moon jump', values: { gravity: 1, jumpPower: 10, moveSpeed: 4 }, note: 'Moon gravity: floaty and slow.' },
        { id: 'rocket', label: 'Rocket boots', values: { gravity: 3, jumpPower: 22, moveSpeed: 4 }, note: 'Rocket boots: huge leaps.' },
        { id: 'heavy', label: 'Heavy lander', values: { gravity: 6, jumpPower: 18, moveSpeed: 4 }, note: 'Heavy gravity: fast falls and solid landings.' },
        { id: 'sprinter', label: 'Sprinter', values: { gravity: 3, jumpPower: 14, moveSpeed: 8 }, note: 'Sprinter: quick across the level.' }
      ],
      hud: [
        { id: 'jtb-gravity', label: 'Gravity', key: 'gravity' },
        { id: 'jtb-jump', label: 'Jump power', key: 'jumpPower' },
        { id: 'jtb-move', label: 'Move speed', key: 'moveSpeed' }
      ],
      why: function (v) {
        var h = Math.round((v.jumpPower * v.jumpPower) / (2 * v.gravity));
        return 'Gravity of ' + v.gravity + ' pulls you down ' + (v.gravity >= 5 ? 'fast, so jumps are short' : v.gravity <= 1 ? 'gently, so you float' : 'at a steady pace') +
          '. A jump power of ' + v.jumpPower + ' lifts your player about ' + h + ' pixels high. A move speed of ' + v.moveSpeed + ' moves you ' + (v.moveSpeed >= 8 ? 'quickly across the level' : v.moveSpeed <= 2 ? 'slowly, one careful step at a time' : 'at a comfortable pace') + '.';
      },
      source: genericSource,
      snippet: genericSnippet,
      full: function (v) { return `import javax.swing.*;
import java.awt.*;
import java.awt.event.*;

public class GamePanel extends JPanel implements ActionListener, KeyListener {
    static final int WIDTH = 600, HEIGHT = 400;
    static final int GRAVITY = ${v.gravity};
    static final int JUMP_POWER = ${v.jumpPower};
    static final int MOVE_SPEED = ${v.moveSpeed};
    static final int PLAYER = 28;

    int px = 40, py = HEIGHT - PLAYER - 24;
    int vy = 0;
    boolean onGround = true, leftHeld = false, rightHeld = false, jumpHeld = false;
    int[][] platforms = {
        {0, HEIGHT - 24, WIDTH, 24},
        {80, 300, 110, 14},
        {250, 240, 120, 14},
        {430, 180, 110, 14},
        {160, 140, 100, 14}
    };

    public GamePanel() {
        setPreferredSize(new Dimension(WIDTH, HEIGHT));
        setBackground(new Color(18, 22, 36));
        setFocusable(true);
        addKeyListener(this);
        new Timer(1000 / 60, this).start();
    }

    public void actionPerformed(ActionEvent e) {
        if (leftHeld) px -= MOVE_SPEED;
        if (rightHeld) px += MOVE_SPEED;
        px = Math.max(0, Math.min(WIDTH - PLAYER, px));
        if (jumpHeld && onGround) { vy = -JUMP_POWER; onGround = false; }
        vy += GRAVITY;
        py += vy;
        onGround = false;
        if (py + PLAYER >= HEIGHT - 24) { py = HEIGHT - 24 - PLAYER; vy = 0; onGround = true; }
        for (int[] p : platforms) {
            boolean over = px + PLAYER > p[0] && px < p[0] + p[2];
            boolean landing = py + PLAYER >= p[1] && py + PLAYER - vy <= p[1] + 4;
            if (over && landing && vy >= 0) { py = p[1] - PLAYER; vy = 0; onGround = true; }
        }
        repaint();
    }

    protected void paintComponent(Graphics g) {
        super.paintComponent(g);
        g.setColor(new Color(70, 120, 90));
        for (int[] p : platforms) g.fillRect(p[0], p[1], p[2], p[3]);
        g.setColor(new Color(250, 200, 80));
        g.fillRect(px, py, PLAYER, PLAYER);
        g.setColor(Color.WHITE);
        g.drawString("Gravity " + GRAVITY + "  Jump " + JUMP_POWER + "  Speed " + MOVE_SPEED, 12, 18);
    }

    public void keyPressed(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.VK_LEFT || e.getKeyCode() == KeyEvent.VK_A) leftHeld = true;
        if (e.getKeyCode() == KeyEvent.VK_RIGHT || e.getKeyCode() == KeyEvent.VK_D) rightHeld = true;
        if (e.getKeyCode() == KeyEvent.VK_SPACE || e.getKeyCode() == KeyEvent.VK_UP) jumpHeld = true;
    }
    public void keyReleased(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.VK_LEFT || e.getKeyCode() == KeyEvent.VK_A) leftHeld = false;
        if (e.getKeyCode() == KeyEvent.VK_RIGHT || e.getKeyCode() == KeyEvent.VK_D) rightHeld = false;
        if (e.getKeyCode() == KeyEvent.VK_SPACE || e.getKeyCode() == KeyEvent.VK_UP) jumpHeld = false;
    }
    public void keyTyped(KeyEvent e) {}

    public static void main(String[] args) {
        JFrame frame = new JFrame("My Java Platformer");
        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        frame.add(new GamePanel());
        frame.pack();
        frame.setLocationRelativeTo(null);
        frame.setVisible(true);
    }
}`; },
      demo: function (v) { return `public class Main {
    static final int GRAVITY = ${v.gravity};
    static final int JUMP_POWER = ${v.jumpPower};
    static final int MOVE_SPEED = ${v.moveSpeed};

    public static void main(String[] args) {
        System.out.println("My Java Platformer settings");
        System.out.println("Gravity:    " + GRAVITY);
        System.out.println("Jump power: " + JUMP_POWER);
        System.out.println("Move speed: " + MOVE_SPEED);
        int height = (JUMP_POWER * JUMP_POWER) / (2 * GRAVITY);
        System.out.println("Your jump clears about " + height + " pixels.");
        System.out.println("Higher gravity means a lower jump at the same power.");
    }
}`; },
      createGame: platformerGame
    };

    EP.breakout = {
      width: 600, height: 400, fileName: 'GamePanel.java',
      title: 'Change the bat and ball, then play it',
      lede: 'Tune the numbers that decide how Breakout feels. Edit the Java values, press Run, then smash the bricks in this page before you write the code.',
      hint: 'Click the court, then use the arrow keys or <b>A</b> and <b>D</b> to move the bat.',
      canvasLabel: 'Breakout court. Click the court, then use the arrow keys or A and D to move the bat and bounce the ball into the bricks.',
      takeNote: 'Paste these constants into your GamePanel.java, or open the full file in the Java Lab below.',
      labLede: 'Check the maths in a browser IDE, then open the full window at home with the free JDK.',
      labDemo: 'This small file prints how many bricks you must clear and how the ball travels, so you can plan your level.',
      labHome: 'Download the reference project and open GamePanel.java.',
      fields: [
        { key: 'paddleSpeed', java: 'paddleSpeed', constName: 'PADDLE_SPEED', label: 'bat speed', min: 3, max: 12 },
        { key: 'ballSpeed', java: 'ballSpeed', constName: 'BALL_SPEED', label: 'ball speed', min: 2, max: 8 },
        { key: 'brickRows', java: 'brickRows', constName: 'BRICK_ROWS', label: 'brick rows', min: 2, max: 6 },
        { key: 'lives', java: 'lives', constName: 'LIVES', label: 'lives', min: 1, max: 5 }
      ],
      defaults: { paddleSpeed: 6, ballSpeed: 4, brickRows: 4, lives: 3 },
      presets: [
        { id: 'stock', label: 'Stock', values: { paddleSpeed: 6, ballSpeed: 4, brickRows: 4, lives: 3 }, note: 'Stock: a friendly first wall of bricks.' },
        { id: 'quick', label: 'Quick ball', values: { paddleSpeed: 8, ballSpeed: 7, brickRows: 4, lives: 3 }, note: 'Quick ball: fast and bouncy.' },
        { id: 'tower', label: 'Brick tower', values: { paddleSpeed: 7, ballSpeed: 4, brickRows: 6, lives: 3 }, note: 'Brick tower: six rows to clear.' },
        { id: 'easy', label: 'Easy mode', values: { paddleSpeed: 7, ballSpeed: 3, brickRows: 2, lives: 5 }, note: 'Easy mode: a wide bat, a slow ball and 5 lives.' }
      ],
      hud: [
        { id: 'jtb-bat', label: 'Bat speed', key: 'paddleSpeed' },
        { id: 'jtb-ball', label: 'Ball speed', key: 'ballSpeed' },
        { id: 'jtb-rows', label: 'Brick rows', key: 'brickRows' },
        { id: 'jtb-lives', label: 'Lives', key: 'lives' }
      ],
      why: function (v) {
        return 'A bat speed of ' + v.paddleSpeed + ' lets you ' + (v.paddleSpeed >= 10 ? 'fly across the court' : v.paddleSpeed <= 3 ? 'nudge the bat carefully' : 'track the ball') +
          '. A ball speed of ' + v.ballSpeed + ' makes the ball ' + (v.ballSpeed >= 7 ? 'fast and tricky to follow' : v.ballSpeed <= 2 ? 'slow and easy to watch' : 'travel at a fair pace') +
          '. You must clear ' + (v.brickRows * 8) + ' bricks with ' + v.lives + ' ' + (v.lives === 1 ? 'life' : 'lives') + '.';
      },
      source: genericSource,
      snippet: genericSnippet,
      full: function (v) { return `import javax.swing.*;
import java.awt.*;
import java.awt.event.*;

public class GamePanel extends JPanel implements ActionListener, KeyListener {
    static final int WIDTH = 600, HEIGHT = 400;
    static final int PADDLE_SPEED = ${v.paddleSpeed};
    static final int BALL_SPEED = ${v.ballSpeed};
    static final int BRICK_ROWS = ${v.brickRows};
    static final int LIVES = ${v.lives};
    static final int PADDLE_W = 80, PADDLE_H = 10, BALL = 12, COLS = 8, GAP = 6, MARGIN = 20;

    int paddleX = (WIDTH - PADDLE_W) / 2;
    int ballX = WIDTH / 2, ballY = HEIGHT - 70;
    int bvx = BALL_SPEED, bvy = -BALL_SPEED;
    int lives = LIVES, score = 0;
    boolean leftHeld = false, rightHeld = false;
    boolean[][] bricks = new boolean[BRICK_ROWS][COLS];
    int brickW = (WIDTH - 2 * MARGIN - GAP * (COLS - 1)) / COLS;

    public GamePanel() {
        setPreferredSize(new Dimension(WIDTH, HEIGHT));
        setBackground(new Color(10, 12, 24));
        setFocusable(true);
        addKeyListener(this);
        fillBricks();
        new Timer(1000 / 60, this).start();
    }

    void fillBricks() {
        for (int r = 0; r < BRICK_ROWS; r++)
            for (int c = 0; c < COLS; c++)
                bricks[r][c] = true;
    }

    void resetBall() {
        ballX = WIDTH / 2; ballY = HEIGHT - 70;
        bvx = BALL_SPEED; bvy = -BALL_SPEED;
    }

    public void actionPerformed(ActionEvent e) {
        if (leftHeld) paddleX -= PADDLE_SPEED;
        if (rightHeld) paddleX += PADDLE_SPEED;
        paddleX = Math.max(0, Math.min(WIDTH - PADDLE_W, paddleX));
        ballX += bvx; ballY += bvy;
        if (ballX <= 0 || ballX + BALL >= WIDTH) bvx = -bvx;
        if (ballY <= 0) bvy = -bvy;
        if (bvy > 0 && ballY + BALL >= HEIGHT - 28 && ballY + BALL <= HEIGHT - 16
                && ballX + BALL >= paddleX && ballX <= paddleX + PADDLE_W) {
            bvy = -Math.abs(bvy);
        }
        for (int r = 0; r < BRICK_ROWS; r++) {
            for (int c = 0; c < COLS; c++) {
                if (!bricks[r][c]) continue;
                int bx = MARGIN + c * (brickW + GAP);
                int by = 40 + r * 22;
                if (ballX + BALL >= bx && ballX <= bx + brickW && ballY + BALL >= by && ballY <= by + 16) {
                    bricks[r][c] = false; score++; bvy = -bvy;
                }
            }
        }
        if (ballY > HEIGHT) {
            lives--;
            if (lives <= 0) { lives = LIVES; score = 0; fillBricks(); }
            resetBall();
        }
        repaint();
    }

    protected void paintComponent(Graphics g) {
        super.paintComponent(g);
        for (int r = 0; r < BRICK_ROWS; r++) {
            for (int c = 0; c < COLS; c++) {
                if (!bricks[r][c]) continue;
                int bx = MARGIN + c * (brickW + GAP);
                int by = 40 + r * 22;
                g.setColor(new Color(220, 90 + r * 25, 80));
                g.fillRect(bx, by, brickW, 16);
            }
        }
        g.setColor(Color.WHITE);
        g.fillRect(paddleX, HEIGHT - 28, PADDLE_W, PADDLE_H);
        g.fillRect(ballX, ballY, BALL, BALL);
        g.setColor(new Color(200, 210, 230));
        g.drawString("Score " + score + "   Lives " + lives, 12, 22);
    }

    public void keyPressed(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.VK_LEFT || e.getKeyCode() == KeyEvent.VK_A) leftHeld = true;
        if (e.getKeyCode() == KeyEvent.VK_RIGHT || e.getKeyCode() == KeyEvent.VK_D) rightHeld = true;
    }
    public void keyReleased(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.VK_LEFT || e.getKeyCode() == KeyEvent.VK_A) leftHeld = false;
        if (e.getKeyCode() == KeyEvent.VK_RIGHT || e.getKeyCode() == KeyEvent.VK_D) rightHeld = false;
    }
    public void keyTyped(KeyEvent e) {}

    public static void main(String[] args) {
        JFrame frame = new JFrame("My Java Breakout");
        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        frame.add(new GamePanel());
        frame.pack();
        frame.setLocationRelativeTo(null);
        frame.setVisible(true);
    }
}`; },
      demo: function (v) { return `public class Main {
    static final int PADDLE_SPEED = ${v.paddleSpeed};
    static final int BALL_SPEED = ${v.ballSpeed};
    static final int BRICK_ROWS = ${v.brickRows};
    static final int LIVES = ${v.lives};

    public static void main(String[] args) {
        int bricks = BRICK_ROWS * 8;
        System.out.println("My Java Breakout settings");
        System.out.println("Bat speed:  " + PADDLE_SPEED);
        System.out.println("Ball speed: " + BALL_SPEED);
        System.out.println("Bricks:     " + bricks);
        System.out.println("Lives:      " + LIVES);
        for (int life = 1; life <= LIVES; life++) {
            System.out.println("Life " + life + ": keep the ball above the bat.");
        }
    }
}`; },
      createGame: breakoutGame
    };

    EP.space = {
      width: 600, height: 400, fileName: 'GamePanel.java',
      title: 'Change the ship and shots, then play it',
      lede: 'Tune the numbers that decide how the space shooter feels. Edit the Java values, press Run, then defend the bottom of the screen in this page.',
      hint: 'Click the stage, then use the arrow keys or <b>A</b> and <b>D</b> to move. Your ship fires on its own.',
      canvasLabel: 'Space shooter stage. Click the stage, then use the arrow keys or A and D to move your ship. The ship fires automatically.',
      takeNote: 'Paste these constants into your GamePanel.java, or open the full file in the Java Lab below.',
      labLede: 'Predict the pace in a browser IDE, then open the full window at home with the free JDK.',
      labDemo: 'This small file prints how often you fire and how far each shot travels, so you can judge the pace.',
      labHome: 'Download the reference project and open GamePanel.java.',
      fields: [
        { key: 'playerSpeed', java: 'playerSpeed', constName: 'PLAYER_SPEED', label: 'ship speed', min: 2, max: 10 },
        { key: 'bulletSpeed', java: 'bulletSpeed', constName: 'BULLET_SPEED', label: 'bullet speed', min: 4, max: 16 },
        { key: 'enemySpeed', java: 'enemySpeed', constName: 'ENEMY_SPEED', label: 'enemy speed', min: 1, max: 5 },
        { key: 'fireDelay', java: 'fireDelay', constName: 'FIRE_DELAY', label: 'fire delay', min: 8, max: 40 }
      ],
      defaults: { playerSpeed: 5, bulletSpeed: 8, enemySpeed: 2, fireDelay: 18 },
      presets: [
        { id: 'stock', label: 'Stock', values: { playerSpeed: 5, bulletSpeed: 8, enemySpeed: 2, fireDelay: 18 }, note: 'Stock: a steady defender.' },
        { id: 'rapid', label: 'Rapid fire', values: { playerSpeed: 6, bulletSpeed: 10, enemySpeed: 2, fireDelay: 8 }, note: 'Rapid fire: a stream of shots.' },
        { id: 'sniper', label: 'Sniper', values: { playerSpeed: 5, bulletSpeed: 16, enemySpeed: 2, fireDelay: 30 }, note: 'Sniper: slow to fire, fast shots.' },
        { id: 'swarm', label: 'Swarm', values: { playerSpeed: 7, bulletSpeed: 10, enemySpeed: 5, fireDelay: 14 }, note: 'Swarm: fast enemies everywhere.' }
      ],
      hud: [
        { id: 'jtb-ship', label: 'Ship speed', key: 'playerSpeed' },
        { id: 'jtb-shot', label: 'Bullet speed', key: 'bulletSpeed' },
        { id: 'jtb-enemy', label: 'Enemy speed', key: 'enemySpeed' },
        { id: 'jtb-fire', label: 'Fire delay', key: 'fireDelay' }
      ],
      why: function (v) {
        return 'A ship speed of ' + v.playerSpeed + ' lets you ' + (v.playerSpeed >= 8 ? 'dash across the sky' : v.playerSpeed <= 2 ? 'move in careful steps' : 'slide between lanes') +
          '. Bullets travel at ' + v.bulletSpeed + ', so each shot ' + (v.bulletSpeed >= 14 ? 'reaches the top fast' : v.bulletSpeed <= 5 ? 'drifts up slowly' : 'rises at a fair pace') +
          '. Enemies fall at ' + v.enemySpeed + ', and you fire every ' + v.fireDelay + ' frames.';
      },
      source: genericSource,
      snippet: genericSnippet,
      full: function (v) { return `import javax.swing.*;
import java.awt.*;
import java.awt.event.*;
import java.util.ArrayList;
import java.util.Random;

public class GamePanel extends JPanel implements ActionListener, KeyListener {
    static final int WIDTH = 600, HEIGHT = 400;
    static final int PLAYER_SPEED = ${v.playerSpeed};
    static final int BULLET_SPEED = ${v.bulletSpeed};
    static final int ENEMY_SPEED = ${v.enemySpeed};
    static final int FIRE_DELAY = ${v.fireDelay};
    static final int PLAYER_W = 32, PLAYER_H = 22, SHOT = 6;

    int px = WIDTH / 2 - PLAYER_W / 2, py = HEIGHT - 40;
    boolean leftHeld = false, rightHeld = false;
    int fireTimer = 0, lives = 3, score = 0;
    ArrayList<int[]> bullets = new ArrayList<>();
    ArrayList<int[]> enemies = new ArrayList<>();
    Random rng = new Random();

    public GamePanel() {
        setPreferredSize(new Dimension(WIDTH, HEIGHT));
        setBackground(new Color(8, 10, 26));
        setFocusable(true);
        addKeyListener(this);
        new Timer(1000 / 60, this).start();
    }

    public void actionPerformed(ActionEvent e) {
        if (leftHeld) px -= PLAYER_SPEED;
        if (rightHeld) px += PLAYER_SPEED;
        px = Math.max(0, Math.min(WIDTH - PLAYER_W, px));

        fireTimer++;
        if (fireTimer >= FIRE_DELAY) {
            bullets.add(new int[]{px + PLAYER_W / 2 - SHOT / 2, py});
            fireTimer = 0;
        }
        for (int i = bullets.size() - 1; i >= 0; i--) {
            int[] b = bullets.get(i);
            b[1] -= BULLET_SPEED;
            if (b[1] < -10) bullets.remove(i);
        }
        if (rng.nextInt(55) == 0) enemies.add(new int[]{rng.nextInt(WIDTH - 30), -20});
        for (int i = enemies.size() - 1; i >= 0; i--) {
            int[] en = enemies.get(i);
            en[1] += ENEMY_SPEED;
            if (en[1] > HEIGHT) { enemies.remove(i); lives--; }
        }
        for (int i = enemies.size() - 1; i >= 0; i--) {
            int[] en = enemies.get(i);
            for (int j = bullets.size() - 1; j >= 0; j--) {
                int[] b = bullets.get(j);
                if (b[0] + SHOT > en[0] && b[0] < en[0] + 28 && b[1] < en[1] + 20 && b[1] + SHOT > en[1]) {
                    enemies.remove(i); bullets.remove(j); score++; break;
                }
            }
        }
        if (lives <= 0) { lives = 3; score = 0; }
        repaint();
    }

    protected void paintComponent(Graphics g) {
        super.paintComponent(g);
        g.setColor(new Color(120, 220, 250));
        g.fillRect(px + PLAYER_W / 2 - 4, py, 8, PLAYER_H);
        g.fillRect(px, py + 6, PLAYER_W, 10);
        g.setColor(new Color(250, 220, 120));
        for (int[] b : bullets) g.fillRect(b[0], b[1], SHOT, SHOT);
        g.setColor(new Color(240, 90, 110));
        for (int[] en : enemies) g.fillRect(en[0], en[1], 28, 20);
        g.setColor(Color.WHITE);
        g.drawString("Score " + score + "   Lives " + lives, 12, 22);
    }

    public void keyPressed(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.VK_LEFT || e.getKeyCode() == KeyEvent.VK_A) leftHeld = true;
        if (e.getKeyCode() == KeyEvent.VK_RIGHT || e.getKeyCode() == KeyEvent.VK_D) rightHeld = true;
    }
    public void keyReleased(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.VK_LEFT || e.getKeyCode() == KeyEvent.VK_A) leftHeld = false;
        if (e.getKeyCode() == KeyEvent.VK_RIGHT || e.getKeyCode() == KeyEvent.VK_D) rightHeld = false;
    }
    public void keyTyped(KeyEvent e) {}

    public static void main(String[] args) {
        JFrame frame = new JFrame("My Java Space Shooter");
        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        frame.add(new GamePanel());
        frame.pack();
        frame.setLocationRelativeTo(null);
        frame.setVisible(true);
    }
}`; },
      demo: function (v) { return `public class Main {
    static final int PLAYER_SPEED = ${v.playerSpeed};
    static final int BULLET_SPEED = ${v.bulletSpeed};
    static final int ENEMY_SPEED = ${v.enemySpeed};
    static final int FIRE_DELAY = ${v.fireDelay};

    public static void main(String[] args) {
        System.out.println("My Java Space Shooter settings");
        System.out.println("Ship speed:    " + PLAYER_SPEED);
        System.out.println("Bullet speed:  " + BULLET_SPEED);
        System.out.println("Enemy speed:   " + ENEMY_SPEED);
        System.out.println("Fire delay:    " + FIRE_DELAY);
        System.out.println("Shots per second: " + (60 / FIRE_DELAY));
        int travel = 360 / Math.max(1, BULLET_SPEED);
        System.out.println("A shot takes about " + travel + " frames to leave the screen.");
    }
}`; },
      createGame: spaceGame
    };

    EP.rpg1 = {
      width: 600, height: 400, fileName: 'RPG.java',
      title: 'Change your hero, then walk the map',
      lede: 'Part 1 is about the hero and the world. Tune the starting stats and speed, press Run, then walk the little tile map in this page to feel how it plays.',
      hint: 'Click the map, then use the arrow keys or <b>W</b>, <b>A</b>, <b>S</b>, <b>D</b> to walk. Bump the practice dummy to see your attack.',
      canvasLabel: 'RPG tile map. Click the map, then use the arrow keys or W, A, S and D to walk. Bump the practice dummy to show your attack.',
      takeNote: 'Paste these constants into your hero class, or open the full RPG.java in the Java Lab below.',
      labLede: 'Run the small file in a browser IDE to check your hero stats, then open the full project at home with the free JDK.',
      labDemo: 'This small file creates your hero and walks a path, printing the stats along the way.',
      labHome: 'Download the reference project and open RPG.java.',
      fields: [
        { key: 'startHealth', java: 'startHealth', constName: 'START_HEALTH', label: 'start health', min: 50, max: 200 },
        { key: 'startAttack', java: 'startAttack', constName: 'START_ATTACK', label: 'start attack', min: 5, max: 30 },
        { key: 'moveSpeed', java: 'moveSpeed', constName: 'MOVE_SPEED', label: 'move speed', min: 2, max: 8 }
      ],
      defaults: { startHealth: 100, startAttack: 12, moveSpeed: 3 },
      presets: [
        { id: 'stock', label: 'Stock hero', values: { startHealth: 100, startAttack: 12, moveSpeed: 3 }, note: 'Stock: a balanced starter hero.' },
        { id: 'tank', label: 'Tank', values: { startHealth: 200, startAttack: 8, moveSpeed: 2 }, note: 'Tank: lots of health, slower feet.' },
        { id: 'glass', label: 'Glass cannon', values: { startHealth: 60, startAttack: 28, moveSpeed: 5 }, note: 'Glass cannon: hits hard, breaks fast.' },
        { id: 'scout', label: 'Scout', values: { startHealth: 90, startAttack: 10, moveSpeed: 8 }, note: 'Scout: quick feet across the map.' }
      ],
      hud: [
        { id: 'jtb-hp', label: 'Health', key: 'startHealth' },
        { id: 'jtb-atk', label: 'Attack', key: 'startAttack' },
        { id: 'jtb-step', label: 'Move speed', key: 'moveSpeed' }
      ],
      why: function (v) {
        return 'Starting health of ' + v.startHealth + ' means your hero can take ' + (v.startHealth >= 170 ? 'plenty of hits' : v.startHealth <= 70 ? 'only a few hits' : 'a fair number of hits') +
          '. Starting attack of ' + v.startAttack + ' means each hit deals ' + v.startAttack + ' damage. A move speed of ' + v.moveSpeed + ' ' + (v.moveSpeed >= 7 ? 'races around the map' : v.moveSpeed <= 2 ? 'walks very slowly' : 'walks at a steady pace') + '.';
      },
      source: genericSource,
      snippet: genericSnippet,
      full: function (v) { return `public class RPG {
    static final int START_HEALTH = ${v.startHealth};
    static final int START_ATTACK = ${v.startAttack};
    static final int MOVE_SPEED = ${v.moveSpeed};

    static class Hero {
        String name;
        int health = START_HEALTH;
        int attack = START_ATTACK;
        int x = 4, y = 4;

        Hero(String name) { this.name = name; }

        void move(String dir) {
            if (dir.equals("up")) y -= 1;
            else if (dir.equals("down")) y += 1;
            else if (dir.equals("left")) x -= 1;
            else if (dir.equals("right")) x += 1;
        }

        void show() {
            System.out.println(name + "  HP " + health + "  ATK " + attack + "  at (" + x + "," + y + ")");
        }
    }

    public static void main(String[] args) {
        Hero hero = new Hero("Ember");
        System.out.println("My Java RPG hero");
        hero.show();
        for (int step = 0; step < MOVE_SPEED; step++) hero.move("right");
        hero.move("down");
        hero.show();
        System.out.println("With move speed " + MOVE_SPEED + " your hero covers more of the map each turn.");
    }
}`; },
      demo: function (v) { return `public class Main {
    static final int START_HEALTH = ${v.startHealth};
    static final int START_ATTACK = ${v.startAttack};
    static final int MOVE_SPEED = ${v.moveSpeed};

    public static void main(String[] args) {
        System.out.println("My Java RPG hero");
        System.out.println("Health: " + START_HEALTH);
        System.out.println("Attack: " + START_ATTACK);
        System.out.println("Move speed: " + MOVE_SPEED);
        int turns = 3;
        System.out.println("You can cross " + (MOVE_SPEED * turns) + " tiles in " + turns + " turns.");
        int dummyHealth = 60;
        int hits = (dummyHealth + START_ATTACK - 1) / START_ATTACK;
        System.out.println("The practice dummy takes " + hits + " hits to knock down.");
    }
}`; },
      createGame: rpg1Game
    };

    EP.rpg2 = {
      width: 600, height: 400, fileName: 'RPG.java',
      title: 'Change the fighters, then watch the duel',
      lede: 'Part 2 adds monsters and combat. Tune the hero and monster numbers, press Run, then watch the duel play out in this page before you write the loop.',
      hint: 'The duel runs on its own. Watch the health bars, then press Run again with different numbers to change the winner.',
      canvasLabel: 'RPG duel between your hero and a monster. The fight runs automatically and shows both health bars.',
      takeNote: 'Paste these constants into your combat class, or open the full RPG.java in the Java Lab below.',
      labLede: 'Run the small file in a browser IDE to see the whole fight in text, then open the full project at home with the free JDK.',
      labDemo: 'This small file runs the whole duel and prints each round, so you can predict the winner before you build it.',
      labHome: 'Download the reference project and open RPG.java.',
      fields: [
        { key: 'playerHealth', java: 'playerHealth', constName: 'PLAYER_HEALTH', label: 'hero health', min: 50, max: 200 },
        { key: 'playerAttack', java: 'playerAttack', constName: 'PLAYER_ATTACK', label: 'hero attack', min: 5, max: 30 },
        { key: 'monsterHealth', java: 'monsterHealth', constName: 'MONSTER_HEALTH', label: 'monster health', min: 40, max: 160 },
        { key: 'monsterAttack', java: 'monsterAttack', constName: 'MONSTER_ATTACK', label: 'monster attack', min: 3, max: 20 }
      ],
      defaults: { playerHealth: 100, playerAttack: 12, monsterHealth: 60, monsterAttack: 8 },
      presets: [
        { id: 'stock', label: 'Stock duel', values: { playerHealth: 100, playerAttack: 12, monsterHealth: 60, monsterAttack: 8 }, note: 'Stock: a close, fair duel.' },
        { id: 'tough', label: 'Tough monster', values: { playerHealth: 100, playerAttack: 12, monsterHealth: 140, monsterAttack: 14 }, note: 'Tough monster: you need a plan.' },
        { id: 'mighty', label: 'Mighty hero', values: { playerHealth: 160, playerAttack: 26, monsterHealth: 80, monsterAttack: 6 }, note: 'Mighty hero: this one ends quickly.' }
      ],
      hud: [
        { id: 'jtb-hp', label: 'Hero HP', key: 'playerHealth' },
        { id: 'jtb-atk', label: 'Hero ATK', key: 'playerAttack' },
        { id: 'jtb-mhp', label: 'Monster HP', key: 'monsterHealth' },
        { id: 'jtb-matk', label: 'Monster ATK', key: 'monsterAttack' }
      ],
      why: function (v) {
        var heroHits = Math.ceil(v.monsterHealth / v.playerAttack);
        var monsterHits = Math.ceil(v.playerHealth / v.monsterAttack);
        return 'Your hero needs ' + heroHits + ' hits to win, and the monster needs ' + monsterHits + ' hits. ' +
          (heroHits <= monsterHits ? 'Your hero wins the race to knock out.' : 'The monster wins the race unless you heal or hit harder.') +
          ' Change one number and watch the winner change.';
      },
      source: genericSource,
      snippet: genericSnippet,
      full: function (v) { return `public class RPG {
    static final int PLAYER_HEALTH = ${v.playerHealth};
    static final int PLAYER_ATTACK = ${v.playerAttack};
    static final int MONSTER_HEALTH = ${v.monsterHealth};
    static final int MONSTER_ATTACK = ${v.monsterAttack};

    public static void main(String[] args) {
        int hero = PLAYER_HEALTH, monster = MONSTER_HEALTH, round = 0;
        System.out.println("A monster blocks the path!");
        while (hero > 0 && monster > 0) {
            round++;
            monster -= PLAYER_ATTACK;
            System.out.println("Round " + round + ": you hit for " + PLAYER_ATTACK + ", monster has " + Math.max(0, monster));
            if (monster <= 0) break;
            hero -= MONSTER_ATTACK;
            System.out.println("Round " + round + ": monster hits for " + MONSTER_ATTACK + ", you have " + Math.max(0, hero));
        }
        System.out.println(hero > 0 ? "You win!" : "You lose. Try more attack or less monster health.");
    }
}`; },
      demo: function (v) { return `public class Main {
    static final int PLAYER_HEALTH = ${v.playerHealth};
    static final int PLAYER_ATTACK = ${v.playerAttack};
    static final int MONSTER_HEALTH = ${v.monsterHealth};
    static final int MONSTER_ATTACK = ${v.monsterAttack};

    public static void main(String[] args) {
        int hero = PLAYER_HEALTH, monster = MONSTER_HEALTH, round = 0;
        System.out.println("My Java RPG duel");
        while (hero > 0 && monster > 0) {
            round++;
            monster -= PLAYER_ATTACK;
            System.out.println("Round " + round + ": hero hits for " + PLAYER_ATTACK + " -> monster " + Math.max(0, monster));
            if (monster <= 0) break;
            hero -= MONSTER_ATTACK;
            System.out.println("Round " + round + ": monster hits for " + MONSTER_ATTACK + " -> hero " + Math.max(0, hero));
        }
        System.out.println(hero > 0 ? "Hero wins in " + round + " rounds!" : "Monster wins after " + round + " rounds.");
    }
}`; },
      createGame: rpg2Game
    };

    EP.rpg3 = {
      width: 600, height: 400, fileName: 'RPG.java',
      title: 'Change the boss fight, then play the finale',
      lede: 'Part 3 is the dragon finale. Tune your attack, the boss and your potions, press Run, then press Space to drink a potion during the fight.',
      hint: 'The fight runs on its own. Press <b>Space</b> to drink a potion when your health drops.',
      canvasLabel: 'Dragon boss fight. The fight runs automatically. Press Space to drink a potion and heal.',
      takeNote: 'Paste these constants into your boss class, or open the full RPG.java in the Java Lab below.',
      labLede: 'Run the small file in a browser IDE to see the whole boss fight, then open the full project at home with the free JDK.',
      labDemo: 'This small file runs the boss fight and prints each round, including your potion heals.',
      labHome: 'Download the reference project and open RPG.java.',
      fields: [
        { key: 'heroAttack', java: 'heroAttack', constName: 'HERO_ATTACK', label: 'hero attack', min: 10, max: 50 },
        { key: 'bossHealth', java: 'bossHealth', constName: 'BOSS_HEALTH', label: 'boss health', min: 150, max: 400 },
        { key: 'bossAttack', java: 'bossAttack', constName: 'BOSS_ATTACK', label: 'boss attack', min: 8, max: 40 },
        { key: 'healAmount', java: 'healAmount', constName: 'HEAL_AMOUNT', label: 'heal amount', min: 15, max: 60 },
        { key: 'potionCount', java: 'potionCount', constName: 'POTION_COUNT', label: 'potion count', min: 1, max: 5 }
      ],
      defaults: { heroAttack: 20, bossHealth: 250, bossAttack: 18, healAmount: 30, potionCount: 3 },
      presets: [
        { id: 'stock', label: 'Stock fight', values: { heroAttack: 20, bossHealth: 250, bossAttack: 18, healAmount: 30, potionCount: 3 }, note: 'Stock: a long, tense finale.' },
        { id: 'maxed', label: 'Maxed hero', values: { heroAttack: 45, bossHealth: 300, bossAttack: 20, healAmount: 50, potionCount: 5 }, note: 'Maxed hero: hit hard and heal often.' },
        { id: 'hard', label: 'Nightmare', values: { heroAttack: 15, bossHealth: 380, bossAttack: 34, healAmount: 20, potionCount: 1 }, note: 'Nightmare: one potion and a very angry dragon.' }
      ],
      hud: [
        { id: 'jtb-atk', label: 'Hero ATK', key: 'heroAttack' },
        { id: 'jtb-bhp', label: 'Boss HP', key: 'bossHealth' },
        { id: 'jtb-batk', label: 'Boss ATK', key: 'bossAttack' },
        { id: 'jtb-pots', label: 'Potions', key: 'potionCount' }
      ],
      why: function (v) {
        var hits = Math.ceil(v.bossHealth / v.heroAttack);
        return 'You need ' + hits + ' hits to beat the dragon, and the dragon hits for ' + v.bossAttack + ' each round. ' +
          'Your ' + v.potionCount + ' ' + (v.potionCount === 1 ? 'potion heals' : 'potions heal') + ' ' + v.healAmount + ' each. Use them before your health runs out.';
      },
      source: genericSource,
      snippet: genericSnippet,
      full: function (v) { return `public class RPG {
    static final int HERO_ATTACK = ${v.heroAttack};
    static final int BOSS_HEALTH = ${v.bossHealth};
    static final int BOSS_ATTACK = ${v.bossAttack};
    static final int HEAL_AMOUNT = ${v.healAmount};
    static final int POTION_COUNT = ${v.potionCount};

    public static void main(String[] args) {
        int hero = 100, boss = BOSS_HEALTH, potions = POTION_COUNT, round = 0;
        System.out.println("The dragon wakes!");
        while (hero > 0 && boss > 0) {
            round++;
            boss -= HERO_ATTACK;
            System.out.println("Round " + round + ": you strike for " + HERO_ATTACK + ", dragon has " + Math.max(0, boss));
            if (boss <= 0) break;
            hero -= BOSS_ATTACK;
            if (hero < 40 && potions > 0) {
                potions--;
                hero += HEAL_AMOUNT;
                System.out.println("You drink a potion and heal " + HEAL_AMOUNT + ". Potions left " + potions + ".");
            }
            System.out.println("Round " + round + ": dragon hits for " + BOSS_ATTACK + ", you have " + Math.max(0, hero));
        }
        System.out.println(hero > 0 ? "The dragon falls. You win!" : "The dragon wins. Try more attack or healing.");
    }
}`; },
      demo: function (v) { return `public class Main {
    static final int HERO_ATTACK = ${v.heroAttack};
    static final int BOSS_HEALTH = ${v.bossHealth};
    static final int BOSS_ATTACK = ${v.bossAttack};
    static final int HEAL_AMOUNT = ${v.healAmount};
    static final int POTION_COUNT = ${v.potionCount};

    public static void main(String[] args) {
        int hero = 100, boss = BOSS_HEALTH, potions = POTION_COUNT, round = 0;
        System.out.println("My Java RPG finale");
        while (hero > 0 && boss > 0) {
            round++;
            boss -= HERO_ATTACK;
            System.out.println("Round " + round + ": hero hits for " + HERO_ATTACK + " -> dragon " + Math.max(0, boss));
            if (boss <= 0) break;
            hero -= BOSS_ATTACK;
            if (hero < 40 && potions > 0) {
                potions--;
                hero += HEAL_AMOUNT;
                System.out.println("Potion used. Healed " + HEAL_AMOUNT + ". Potions left " + potions + ".");
            }
            System.out.println("Round " + round + ": dragon hits for " + BOSS_ATTACK + " -> hero " + Math.max(0, hero));
        }
        System.out.println(hero > 0 ? "Hero wins in " + round + " rounds!" : "Dragon wins after " + round + " rounds.");
    }
}`; },
      createGame: rpg3Game
    };


    return EP;
  }

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  function bar(ctx, x, y, w, h, frac, col) {
    ctx.fillStyle = '#2a2a36';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = col;
    ctx.fillRect(x, y, Math.max(0, w * clamp(frac, 0, 1)), h);
  }

  function pongGame(canvas, W, H) {
    var PAD_W = 10, BALL = 10;
    var v = { paddleSpeed: 5, ballSpeed: 4, aiSpeed: 4, winScore: 7, paddleHeight: 70 };
    var s = { p1Y: 0, p2Y: 0, bx: 0, by: 0, bvx: 0, bvy: 0, score1: 0, score2: 0, over: false };
    function reset() {
      s.p1Y = (H - v.paddleHeight) / 2;
      s.p2Y = (H - v.paddleHeight) / 2;
      s.bx = W / 2; s.by = H / 2;
      s.bvx = (Math.random() < 0.5 ? 1 : -1) * v.ballSpeed;
      s.bvy = (Math.random() < 0.5 ? 1 : -1) * Math.max(1, Math.round(v.ballSpeed * 0.75));
      s.score1 = 0; s.score2 = 0; s.over = false;
    }
    function serve(dir) {
      s.bx = W / 2; s.by = H / 2;
      s.bvx = v.ballSpeed * dir;
      s.bvy = (Math.random() < 0.5 ? 1 : -1) * Math.max(1, Math.round(v.ballSpeed * 0.75));
    }
    function tick(dt, keys) {
      if (s.over) return;
      if (keys.up) s.p1Y -= v.paddleSpeed * dt;
      if (keys.down) s.p1Y += v.paddleSpeed * dt;
      s.p1Y = clamp(s.p1Y, 0, H - v.paddleHeight);
      s.bx += s.bvx * dt; s.by += s.bvy * dt;
      if (s.by <= 0 || s.by + BALL >= H) { s.bvy = -s.bvy; s.by = clamp(s.by, 0, H - BALL); }
      if (s.bvx < 0 && s.bx <= 25 && s.bx + BALL >= 15 && s.by + BALL >= s.p1Y && s.by <= s.p1Y + v.paddleHeight) {
        s.bvx = -s.bvx;
        s.bvy = ((s.by + BALL / 2) - (s.p1Y + v.paddleHeight / 2)) / 5;
      }
      if (s.bvx > 0 && s.bx + BALL >= 575 && s.bx <= 585 && s.by + BALL >= s.p2Y && s.by <= s.p2Y + v.paddleHeight) {
        s.bvx = -s.bvx;
        s.bvy = ((s.by + BALL / 2) - (s.p2Y + v.paddleHeight / 2)) / 5;
      }
      if (Math.abs(s.bvy) < 1) s.bvy = (s.bvy < 0 ? -1 : 1) * Math.max(1, Math.round(v.ballSpeed * 0.5));
      var padCentre = s.p2Y + v.paddleHeight / 2, ballCentre = s.by + BALL / 2;
      if (padCentre < ballCentre - 10) s.p2Y += v.aiSpeed * dt;
      if (padCentre > ballCentre + 10) s.p2Y -= v.aiSpeed * dt;
      s.p2Y = clamp(s.p2Y, 0, H - v.paddleHeight);
      if (s.bx < -10) { s.score2++; serve(1); }
      if (s.bx > W + 10) { s.score1++; serve(-1); }
      if (s.score1 >= v.winScore || s.score2 >= v.winScore) s.over = true;
      canvas.setAttribute('data-p1y', String(Math.round(s.p1Y)));
    }
    function draw(ctx) {
      ctx.fillStyle = '#0c0e18'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#3c4260';
      for (var ny = 0; ny < H; ny += 20) ctx.fillRect(W / 2 - 3, ny, 6, 12);
      ctx.fillStyle = '#fff';
      ctx.fillRect(15, s.p1Y, PAD_W, v.paddleHeight);
      ctx.fillRect(W - 25, s.p2Y, PAD_W, v.paddleHeight);
      ctx.fillRect(s.bx, s.by, BALL, BALL);
      ctx.font = 'bold 48px monospace'; ctx.textAlign = 'center';
      ctx.fillText(String(s.score1), W / 2 - 80, 60);
      ctx.fillText(String(s.score2), W / 2 + 80, 60);
      if (s.over) {
        ctx.font = 'bold 30px monospace';
        ctx.fillText(s.score1 >= v.winScore ? 'YOU WIN!' : 'COMPUTER WINS', W / 2, H / 2);
        ctx.font = '16px monospace';
        ctx.fillText('Press R to play again', W / 2, H / 2 + 34);
      }
      ctx.textAlign = 'left';
    }
    reset();
    return { setValues: function (nv) { v = Object.assign({}, nv); reset(); }, reset: reset, tick: tick, draw: draw };
  }

  function platformerGame(canvas, W, H) {
    var v = { gravity: 2, jumpPower: 14, moveSpeed: 4 };
    var P = 28, GROUND = 24;
    var platforms = [
      { x: 0, y: H - GROUND, w: W, h: GROUND },
      { x: 80, y: 300, w: 110, h: 14 },
      { x: 250, y: 240, w: 120, h: 14 },
      { x: 430, y: 180, w: 110, h: 14 },
      { x: 160, y: 140, w: 100, h: 14 }
    ];
    var s = { x: 40, y: 0, vy: 0, onGround: true };
    var jumpLock = false;
    function reset() { s.x = 40; s.y = H - GROUND - P; s.vy = 0; s.onGround = true; jumpLock = false; }
    function tick(dt, keys) {
      if (keys.left) s.x -= v.moveSpeed * dt;
      if (keys.right) s.x += v.moveSpeed * dt;
      s.x = clamp(s.x, 0, W - P);
      var jumping = keys.jump || keys.up;
      if (jumping && s.onGround && !jumpLock) { s.vy = -v.jumpPower; s.onGround = false; jumpLock = true; }
      if (!jumping) jumpLock = false;
      s.vy += v.gravity * dt;
      s.y += s.vy * dt;
      s.onGround = false;
      for (var i = 0; i < platforms.length; i++) {
        var p = platforms[i];
        var over = s.x + P > p.x && s.x < p.x + p.w;
        var landing = s.y + P >= p.y && s.y + P - s.vy * dt <= p.y + 6;
        if (over && landing && s.vy >= 0) { s.y = p.y - P; s.vy = 0; s.onGround = true; }
      }
      if (s.y > H + 40) reset();
      canvas.setAttribute('data-p1y', String(Math.round(s.y)));
    }
    function draw(ctx) {
      ctx.fillStyle = '#121622'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#46785a';
      for (var i = 0; i < platforms.length; i++) ctx.fillRect(platforms[i].x, platforms[i].y, platforms[i].w, platforms[i].h);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(s.x, s.y, P, P);
      ctx.fillStyle = '#e8e2d4'; ctx.font = '14px monospace'; ctx.textAlign = 'left';
      ctx.fillText('Gravity ' + v.gravity + '  Jump ' + v.jumpPower + '  Speed ' + v.moveSpeed, 12, 20);
    }
    reset();
    return { setValues: function (nv) { v = Object.assign({}, nv); reset(); }, reset: reset, tick: tick, draw: draw };
  }

  function breakoutGame(canvas, W, H) {
    var v = { paddleSpeed: 6, ballSpeed: 4, brickRows: 4, lives: 3 };
    var PAD_W = 80, PAD_H = 10, BALL = 12, COLS = 8, GAP = 6, MARGIN = 20;
    var brickW = (W - 2 * MARGIN - GAP * (COLS - 1)) / COLS;
    var s = { paddleX: 0, bx: 0, by: 0, bvx: 0, bvy: 0, lives: 3, bricks: [], over: false, won: false };
    function buildBricks() {
      var rows = [];
      for (var r = 0; r < v.brickRows; r++) {
        var row = [];
        for (var c = 0; c < COLS; c++) row.push(true);
        rows.push(row);
      }
      return rows;
    }
    function resetBall() {
      s.bx = W / 2; s.by = H - 70;
      s.bvx = (Math.random() < 0.5 ? 1 : -1) * v.ballSpeed;
      s.bvy = -v.ballSpeed;
    }
    function reset() {
      s.paddleX = (W - PAD_W) / 2;
      s.lives = v.lives; s.bricks = buildBricks(); s.over = false; s.won = false;
      resetBall();
    }
    function tick(dt, keys) {
      if (s.over) return;
      if (keys.left) s.paddleX -= v.paddleSpeed * dt;
      if (keys.right) s.paddleX += v.paddleSpeed * dt;
      s.paddleX = clamp(s.paddleX, 0, W - PAD_W);
      s.bx += s.bvx * dt; s.by += s.bvy * dt;
      if (s.bx <= 0 || s.bx + BALL >= W) { s.bvx = -s.bvx; s.bx = clamp(s.bx, 0, W - BALL); }
      if (s.by <= 0) { s.bvy = -s.bvy; s.by = 0; }
      if (s.bvy > 0 && s.by + BALL >= H - 28 && s.by + BALL <= H - 16 && s.bx + BALL >= s.paddleX && s.bx <= s.paddleX + PAD_W) {
        s.bvy = -Math.abs(s.bvy);
        s.bvx += ((s.bx + BALL / 2) - (s.paddleX + PAD_W / 2)) / 20;
      }
      var left = 0;
      for (var r = 0; r < s.bricks.length; r++) {
        for (var c = 0; c < COLS; c++) {
          if (!s.bricks[r][c]) continue;
          left++;
          var bxp = MARGIN + c * (brickW + GAP);
          var byp = 40 + r * 22;
          if (s.bx + BALL >= bxp && s.bx <= bxp + brickW && s.by + BALL >= byp && s.by <= byp + 16) {
            s.bricks[r][c] = false; s.bvy = -s.bvy; left--;
          }
        }
      }
      if (left <= 0) { s.won = true; s.over = true; }
      if (s.by > H) {
        s.lives--;
        if (s.lives <= 0) s.over = true; else resetBall();
      }
      canvas.setAttribute('data-p1y', String(Math.round(s.paddleX)));
    }
    function draw(ctx) {
      ctx.fillStyle = '#0a0c18'; ctx.fillRect(0, 0, W, H);
      for (var r = 0; r < s.bricks.length; r++) {
        for (var c = 0; c < COLS; c++) {
          if (!s.bricks[r][c]) continue;
          ctx.fillStyle = 'rgb(220,' + (90 + r * 25) + ',80)';
          ctx.fillRect(MARGIN + c * (brickW + GAP), 40 + r * 22, brickW, 16);
        }
      }
      ctx.fillStyle = '#e8e2d4';
      ctx.fillRect(s.paddleX, H - 28, PAD_W, PAD_H);
      ctx.fillRect(s.bx, s.by, BALL, BALL);
      ctx.font = '14px monospace'; ctx.textAlign = 'left';
      ctx.fillText('Lives ' + Math.max(0, s.lives), 12, 22);
      if (s.over) {
        ctx.font = 'bold 30px monospace'; ctx.textAlign = 'center';
        ctx.fillText(s.won ? 'CLEARED!' : 'GAME OVER', W / 2, H / 2);
        ctx.font = '16px monospace';
        ctx.fillText('Press R to play again', W / 2, H / 2 + 30);
        ctx.textAlign = 'left';
      }
    }
    reset();
    return { setValues: function (nv) { v = Object.assign({}, nv); reset(); }, reset: reset, tick: tick, draw: draw };
  }

  function spaceGame(canvas, W, H) {
    var v = { playerSpeed: 5, bulletSpeed: 8, enemySpeed: 2, fireDelay: 18 };
    var PW = 32, PH = 22, SHOT = 6;
    var s = { x: 0, bullets: [], enemies: [], fireTimer: 0, spawnTimer: 0, lives: 3, score: 0, over: false };
    function reset() {
      s.x = W / 2 - PW / 2; s.bullets = []; s.enemies = [];
      s.fireTimer = 0; s.spawnTimer = 0; s.lives = 3; s.score = 0; s.over = false;
    }
    function tick(dt, keys) {
      if (s.over) return;
      if (keys.left) s.x -= v.playerSpeed * dt;
      if (keys.right) s.x += v.playerSpeed * dt;
      s.x = clamp(s.x, 0, W - PW);
      s.fireTimer += dt;
      if (s.fireTimer >= v.fireDelay) { s.bullets.push({ x: s.x + PW / 2 - SHOT / 2, y: H - 40 }); s.fireTimer = 0; }
      s.spawnTimer += dt;
      if (s.spawnTimer >= 55) { s.enemies.push({ x: Math.random() * (W - 28), y: -20 }); s.spawnTimer = 0; }
      var i;
      for (i = s.bullets.length - 1; i >= 0; i--) {
        s.bullets[i].y -= v.bulletSpeed * dt;
        if (s.bullets[i].y < -10) s.bullets.splice(i, 1);
      }
      for (i = s.enemies.length - 1; i >= 0; i--) {
        s.enemies[i].y += v.enemySpeed * dt;
        if (s.enemies[i].y > H) { s.enemies.splice(i, 1); s.lives--; }
      }
      for (i = s.enemies.length - 1; i >= 0; i--) {
        var en = s.enemies[i];
        for (var j = s.bullets.length - 1; j >= 0; j--) {
          var b = s.bullets[j];
          if (b.x + SHOT > en.x && b.x < en.x + 28 && b.y < en.y + 20 && b.y + SHOT > en.y) {
            s.enemies.splice(i, 1); s.bullets.splice(j, 1); s.score++; break;
          }
        }
      }
      if (s.lives <= 0) s.over = true;
      canvas.setAttribute('data-p1y', String(Math.round(s.x)));
    }
    function draw(ctx) {
      ctx.fillStyle = '#080a1a'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#78dcfa';
      ctx.fillRect(s.x + PW / 2 - 4, H - 40, 8, PH);
      ctx.fillRect(s.x, H - 34, PW, 10);
      ctx.fillStyle = '#fadc78';
      for (var i = 0; i < s.bullets.length; i++) ctx.fillRect(s.bullets[i].x, s.bullets[i].y, SHOT, SHOT);
      ctx.fillStyle = '#f05a6e';
      for (var k = 0; k < s.enemies.length; k++) ctx.fillRect(s.enemies[k].x, s.enemies[k].y, 28, 20);
      ctx.fillStyle = '#e8e2d4'; ctx.font = '14px monospace'; ctx.textAlign = 'left';
      ctx.fillText('Score ' + s.score + '   Lives ' + Math.max(0, s.lives), 12, 22);
      if (s.over) {
        ctx.font = 'bold 30px monospace'; ctx.textAlign = 'center';
        ctx.fillText('GAME OVER', W / 2, H / 2);
        ctx.font = '16px monospace';
        ctx.fillText('Press R to play again', W / 2, H / 2 + 30);
        ctx.textAlign = 'left';
      }
    }
    reset();
    return { setValues: function (nv) { v = Object.assign({}, nv); reset(); }, reset: reset, tick: tick, draw: draw };
  }

  function rpg1Game(canvas, W, H) {
    var v = { startHealth: 100, startAttack: 12, moveSpeed: 3 };
    var P = 22, tiles = [];
    var s = { x: 40, y: 40, dummy: 60, dummyReset: 0, flash: 0 };
    function buildTiles() {
      tiles = [];
      var cols = W / 40, rows = H / 40;
      for (var ty = 0; ty < rows; ty++) {
        for (var tx = 0; tx < cols; tx++) {
          var wall = (tx === 0 || ty === 0 || tx === cols - 1 || ty === rows - 1) ||
            (tx >= 5 && tx <= 7 && ty >= 3 && ty <= 5) ||
            (tx >= 11 && tx <= 12 && ty >= 6 && ty <= 8);
          if (wall) tiles.push({ x: tx * 40, y: ty * 40 });
        }
      }
    }
    function blocked(nx, ny) {
      for (var i = 0; i < tiles.length; i++) {
        if (nx + P > tiles[i].x && nx < tiles[i].x + 40 && ny + P > tiles[i].y && ny < tiles[i].y + 40) return true;
      }
      return false;
    }
    function reset() { s.x = 40; s.y = 40; s.dummy = 60; s.dummyReset = 0; s.flash = 0; buildTiles(); }
    function tick(dt, keys) {
      var dx = 0, dy = 0;
      if (keys.left) dx -= v.moveSpeed * dt;
      if (keys.right) dx += v.moveSpeed * dt;
      if (keys.up) dy -= v.moveSpeed * dt;
      if (keys.down) dy += v.moveSpeed * dt;
      if (dx && !blocked(clamp(s.x + dx, 0, W - P), s.y)) s.x = clamp(s.x + dx, 0, W - P);
      if (dy && !blocked(s.x, clamp(s.y + dy, 0, H - P))) s.y = clamp(s.y + dy, 0, H - P);
      var dummyX = W - 90, dummyY = H - 110;
      if (s.flash > 0) s.flash -= dt;
      if (s.dummy > 0 && s.x + P > dummyX && s.x < dummyX + 30 && s.y + P > dummyY && s.y < dummyY + 30) {
        s.dummy -= v.startAttack; s.flash = 8;
        s.x = Math.max(0, s.x - 14);
      }
      if (s.dummy <= 0) {
        s.dummyReset += dt;
        if (s.dummyReset > 90) { s.dummy = 60; s.dummyReset = 0; }
      }
      canvas.setAttribute('data-p1y', String(Math.round(s.y)));
    }
    function draw(ctx) {
      ctx.fillStyle = '#1a2a1c'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#24402a';
      for (var i = 0; i < tiles.length; i++) ctx.fillRect(tiles[i].x, tiles[i].y, 40, 40);
      ctx.fillStyle = s.flash > 0 ? '#ffffff' : '#b8a2f0';
      ctx.fillRect(s.x, s.y, P, P);
      ctx.fillStyle = '#c0603a';
      ctx.fillRect(W - 90, H - 110, 30, 30);
      ctx.fillStyle = '#e8e2d4'; ctx.font = '13px monospace'; ctx.textAlign = 'left';
      ctx.fillText('HP ' + v.startHealth + '   ATK ' + v.startAttack, 12, 20);
      ctx.textAlign = 'right';
      ctx.fillText('Dummy ' + Math.max(0, Math.round(s.dummy)), W - 12, 20);
      ctx.textAlign = 'left';
    }
    reset();
    return { setValues: function (nv) { v = Object.assign({}, nv); reset(); }, reset: reset, tick: tick, draw: draw };
  }

  function rpg2Game(canvas, W, H) {
    var v = { playerHealth: 100, playerAttack: 12, monsterHealth: 60, monsterAttack: 8 };
    var s = { hero: 100, monster: 60, timer: 0, turn: 0, heroHit: 0, monsterHit: 0, over: false, won: false, endTimer: 0 };
    function reset() {
      s.hero = v.playerHealth; s.monster = v.monsterHealth;
      s.timer = 0; s.turn = 0; s.heroHit = 0; s.monsterHit = 0; s.over = false; s.won = false; s.endTimer = 0;
    }
    function tick(dt, keys) {
      if (s.over) { s.endTimer += dt; if (s.endTimer > 150) reset(); return; }
      if (s.heroHit > 0) s.heroHit -= dt;
      if (s.monsterHit > 0) s.monsterHit -= dt;
      s.timer += dt;
      if (s.timer >= 45) {
        s.timer = 0; s.turn++;
        if (s.turn % 2 === 1) { s.monster -= v.playerAttack; s.monsterHit = 12; }
        else { s.hero -= v.monsterAttack; s.heroHit = 12; }
        if (s.monster <= 0) { s.monster = 0; s.over = true; s.won = true; }
        else if (s.hero <= 0) { s.hero = 0; s.over = true; s.won = false; }
      }
    }
    function draw(ctx) {
      ctx.fillStyle = '#14121e'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#78b4f0';
      ctx.fillRect(90, 150, 70, 90);
      ctx.fillStyle = '#f07a6a';
      ctx.fillRect(W - 160, 150, 70, 90);
      ctx.fillStyle = '#e8e2d4'; ctx.font = '13px monospace'; ctx.textAlign = 'left';
      ctx.fillText('Hero ' + Math.max(0, Math.round(s.hero)) + ' HP', 90, 130);
      ctx.fillText('ATK ' + v.playerAttack, 90, 270);
      bar(ctx, 90, 112, 70, 8, s.hero / Math.max(1, v.playerHealth), '#7be08a');
      ctx.textAlign = 'right';
      ctx.fillText('Monster ' + Math.max(0, Math.round(s.monster)) + ' HP', W - 90, 130);
      ctx.textAlign = 'left';
      ctx.fillText('ATK ' + v.monsterAttack, W - 160, 270);
      bar(ctx, W - 160, 112, 70, 8, s.monster / Math.max(1, v.monsterHealth), '#f07a6a');
      if (s.monsterHit > 0) { ctx.fillStyle = '#ffd166'; ctx.fillText('-' + v.playerAttack, 170, 140); }
      if (s.heroHit > 0) { ctx.fillStyle = '#ff8a8a'; ctx.textAlign = 'right'; ctx.fillText('-' + v.monsterAttack, W - 170, 140); ctx.textAlign = 'left'; }
      if (s.over) {
        ctx.textAlign = 'center'; ctx.font = 'bold 28px monospace';
        ctx.fillStyle = s.won ? '#7be08a' : '#f07a6a';
        ctx.fillText(s.won ? 'YOU WIN!' : 'YOU LOSE', W / 2, H / 2);
        ctx.textAlign = 'left';
      }
    }
    reset();
    return { setValues: function (nv) { v = Object.assign({}, nv); reset(); }, reset: reset, tick: tick, draw: draw };
  }

  function rpg3Game(canvas, W, H) {
    var v = { heroAttack: 20, bossHealth: 250, bossAttack: 18, healAmount: 30, potionCount: 3 };
    var MAXHP = 100;
    var s = { hero: 100, boss: 250, potions: 3, timer: 0, turn: 0, heroHit: 0, bossHit: 0, over: false, won: false, endTimer: 0, healFlash: 0 };
    var actionLock = false;
    function reset() {
      s.hero = MAXHP; s.boss = v.bossHealth; s.potions = v.potionCount;
      s.timer = 0; s.turn = 0; s.heroHit = 0; s.bossHit = 0; s.over = false; s.won = false; s.endTimer = 0; s.healFlash = 0;
      actionLock = false;
    }
    function tick(dt, keys) {
      if (keys.action && !actionLock && !s.over && s.potions > 0 && s.hero > 0) {
        s.potions--; s.hero = Math.min(MAXHP, s.hero + v.healAmount); s.healFlash = 20; actionLock = true;
      }
      if (!keys.action) actionLock = false;
      if (s.heroHit > 0) s.heroHit -= dt;
      if (s.bossHit > 0) s.bossHit -= dt;
      if (s.healFlash > 0) s.healFlash -= dt;
      if (s.over) { s.endTimer += dt; if (s.endTimer > 160) reset(); return; }
      s.timer += dt;
      if (s.timer >= 50) {
        s.timer = 0; s.turn++;
        if (s.turn % 2 === 1) { s.boss -= v.heroAttack; s.bossHit = 14; }
        else { s.hero -= v.bossAttack; s.heroHit = 14; }
        if (s.boss <= 0) { s.boss = 0; s.over = true; s.won = true; }
        else if (s.hero <= 0) { s.hero = 0; s.over = true; s.won = false; }
      }
    }
    function draw(ctx) {
      ctx.fillStyle = '#1a0f14'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#c23a4a';
      ctx.fillRect(W / 2 - 60, 80, 120, 70);
      ctx.fillStyle = '#222222';
      ctx.fillRect(W / 2 - 70, 60, 20, 26);
      ctx.fillRect(W / 2 + 50, 60, 20, 26);
      ctx.fillStyle = s.bossHit > 0 ? '#ffd166' : '#f0a03a';
      ctx.fillRect(W / 2 - 30, 150, 60, 50);
      ctx.fillStyle = '#78b4f0';
      ctx.fillRect(60, H - 130, 50, 80);
      ctx.fillStyle = '#e8e2d4'; ctx.font = '13px monospace'; ctx.textAlign = 'left';
      ctx.fillText('Dragon ' + Math.max(0, Math.round(s.boss)) + ' HP', W / 2 - 60, 46);
      bar(ctx, W / 2 - 60, 28, 120, 8, s.boss / Math.max(1, v.bossHealth), '#f07a6a');
      ctx.fillText('Hero ' + Math.max(0, Math.round(s.hero)) + ' HP', 60, H - 145);
      bar(ctx, 60, H - 166, 120, 8, s.hero / MAXHP, '#7be08a');
      ctx.fillText('Potions ' + s.potions, 60, H - 100);
      if (s.healFlash > 0) { ctx.fillStyle = '#7be08a'; ctx.fillText('+' + v.healAmount, 120, H - 120); }
      if (s.bossHit > 0) { ctx.fillStyle = '#ffd166'; ctx.textAlign = 'center'; ctx.fillText('-' + v.heroAttack, W / 2, 210); ctx.textAlign = 'left'; }
      if (s.heroHit > 0) { ctx.fillStyle = '#ff8a8a'; ctx.fillText('-' + v.bossAttack, 120, H - 120); }
      if (s.over) {
        ctx.textAlign = 'center'; ctx.font = 'bold 26px monospace';
        ctx.fillStyle = s.won ? '#7be08a' : '#f07a6a';
        ctx.fillText(s.won ? 'DRAGON DEFEATED!' : 'THE DRAGON WINS', W / 2, H / 2);
        ctx.textAlign = 'left';
      }
    }
    reset();
    return { setValues: function (nv) { v = Object.assign({}, nv); reset(); }, reset: reset, tick: tick, draw: draw };
  }


  var EPISODES = buildEpisodes();
  if (typeof module !== 'undefined' && module.exports) module.exports = { EPISODES: EPISODES };

  if (typeof document === 'undefined') return;

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        if (k === 'class') n.className = attrs[k];
        else n.setAttribute(k, attrs[k]);
      }
    }
    if (text != null) n.textContent = text;
    return n;
  }

  function episodeSlug(id) {
    return id === 'rpg1' ? 'rpg-part1' : id === 'rpg2' ? 'rpg-part2' : id === 'rpg3' ? 'rpg-part3' : id;
  }

  function buildUI(mount, ep, epId) {
    mount.className = 'jtb';
    mount.setAttribute('aria-labelledby', 'jtb-title');
    mount.textContent = '';

    var kicker = el('p', { class: 'jtb-kicker' });
    kicker.appendChild(el('img', { src: '/assets/mascots/ember-badge.webp', alt: '', width: '22', height: '22', loading: 'lazy' }));
    kicker.appendChild(document.createTextNode(' Ember Java tuning bay'));
    mount.appendChild(kicker);
    mount.appendChild(el('h2', { id: 'jtb-title' }, ep.title));
    mount.appendChild(el('p', { class: 'jtb-lede' }, ep.lede));

    var bay = el('div', { class: 'jtb-bay' });
    var code = el('div', { class: 'jtb-code' });
    code.appendChild(el('label', { class: 'jtb-label', 'for': 'jtb-source' }, ep.fileName + ' values (edit, then Run)'));
    var source = el('textarea', { id: 'jtb-source', class: 'jtb-source', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'off' });
    source.value = '';
    code.appendChild(source);

    var runRow = el('div', { class: 'jtb-run-row' });
    runRow.appendChild(el('button', { id: 'jtb-run', class: 'jtb-btn', type: 'button' }, 'Run my game'));
    runRow.appendChild(el('span', { id: 'jtb-status', class: 'jtb-status', role: 'status', 'aria-live': 'polite' }, 'Stock game ready. Press Run or start playing.'));
    code.appendChild(runRow);

    var presets = el('div', { class: 'jtb-presets', role: 'group', 'aria-label': 'Silly game presets' });
    presets.appendChild(el('span', { class: 'jtb-presets-label' }, 'Try a silly setup'));
    for (var p = 0; p < ep.presets.length; p++) {
      presets.appendChild(el('button', { type: 'button', class: 'jtb-preset', 'data-preset': ep.presets[p].id }, ep.presets[p].label));
    }
    code.appendChild(presets);
    bay.appendChild(code);

    var stage = el('div', { class: 'jtb-stage' });
    var canvas = el('canvas', { id: 'jtb-canvas', width: String(ep.width), height: String(ep.height), tabindex: '0', role: 'img', 'aria-label': ep.canvasLabel });
    stage.appendChild(canvas);
    var hint = el('p', { class: 'jtb-hint', id: 'jtb-hint' });
    hint.innerHTML = ep.hint;
    stage.appendChild(hint);
    stage.appendChild(el('div', { class: 'jtb-hud', id: 'jtb-hud' }));
    bay.appendChild(stage);
    mount.appendChild(bay);
    mount.appendChild(el('p', { class: 'jtb-why', id: 'jtb-why' }));

    var take = el('div', { class: 'jtb-take' });
    take.appendChild(el('p', { class: 'jtb-take-title' }, 'Take it to ' + ep.fileName));
    take.appendChild(el('p', { class: 'jtb-take-note' }, ep.takeNote));
    var pre = el('pre', { class: 'jtb-snippet' });
    pre.appendChild(el('code', { id: 'jtb-snippet' }));
    take.appendChild(pre);
    take.appendChild(el('button', { id: 'jtb-copy', class: 'jtb-copy', type: 'button' }, 'Copy for ' + ep.fileName));
    mount.appendChild(take);

    var lab = el('section', { class: 'jtb jtb-lab', id: 'java-lab', 'aria-labelledby': 'jtb-lab-title' });
    var labKicker = el('p', { class: 'jtb-kicker' });
    labKicker.appendChild(el('img', { src: '/assets/mascots/lumo-badge.webp', alt: '', width: '22', height: '22', loading: 'lazy' }));
    labKicker.appendChild(document.createTextNode(' Lumo Java Lab'));
    lab.appendChild(labKicker);
    lab.appendChild(el('h2', { id: 'jtb-lab-title' }, 'Take your values into real Java'));
    lab.appendChild(el('p', { class: 'jtb-lede' }, ep.labLede));

    var grid = el('div', { class: 'jtb-lab-grid' });
    var card1 = el('div', { class: 'jtb-lab-card' });
    card1.appendChild(el('h3', {}, '1. Run the logic in a browser IDE'));
    card1.appendChild(el('p', {}, ep.labDemo));
    var btns1 = el('div', { class: 'jtb-lab-btns' });
    btns1.appendChild(el('button', { class: 'jtb-btn', type: 'button', 'data-ide': 'jdoodle' }, 'Open JDoodle'));
    btns1.appendChild(el('button', { class: 'jtb-btn jtb-btn-ghost', type: 'button', 'data-ide': 'programiz' }, 'Open Programiz'));
    btns1.appendChild(el('button', { class: 'jtb-btn jtb-btn-ghost', type: 'button', id: 'jtb-lab-copy' }, 'Copy Main.java'));
    card1.appendChild(btns1);
    card1.appendChild(el('p', { class: 'jtb-lab-note', id: 'jtb-lab-status', role: 'status', 'aria-live': 'polite' }));

    var card2 = el('div', { class: 'jtb-lab-card' });
    card2.appendChild(el('h3', {}, '2. Play the real game at home'));
    var steps = el('ol', { class: 'jtb-lab-steps' });
    steps.appendChild(el('li', {}, 'Install the free JDK from Adoptium.'));
    steps.appendChild(el('li', {}, ep.labHome));
    steps.appendChild(el('li', {}, 'Replace the constants with your values, then run it.'));
    card2.appendChild(steps);
    card2.appendChild(el('a', { class: 'jtb-btn jtb-btn-ghost', href: '/downloads/java-' + episodeSlug(epId) + '-workshop-reference.zip', download: '' }, 'Download the project'));
    grid.appendChild(card1);
    grid.appendChild(card2);
    lab.appendChild(grid);

    var details = el('details', { class: 'jtb-file' });
    details.appendChild(el('summary', {}, 'Show the full ' + ep.fileName + ' with your values'));
    var fullPre = el('pre', { class: 'jtb-full' });
    fullPre.appendChild(el('code', { id: 'jtb-full' }));
    details.appendChild(fullPre);
    var fullBtns = el('div', { class: 'jtb-lab-btns' });
    fullBtns.appendChild(el('button', { id: 'jtb-copy-full', class: 'jtb-btn', type: 'button' }, 'Copy full file'));
    fullBtns.appendChild(el('button', { id: 'jtb-lab-download', class: 'jtb-btn jtb-btn-ghost', type: 'button' }, 'Download ' + ep.fileName));
    details.appendChild(fullBtns);
    lab.appendChild(details);

    mount.parentNode.insertBefore(lab, mount.nextSibling);
  }

  function boot() {
    var mount = document.getElementById('java-tuning-bay');
    if (!mount) return;
    var epId = mount.getAttribute('data-jtb-game') || 'pong';
    var ep = EPISODES[epId];
    if (!ep) return;

    buildUI(mount, ep, epId);

    var source = document.getElementById('jtb-source');
    var runBtn = document.getElementById('jtb-run');
    var statusEl = document.getElementById('jtb-status');
    var canvas = document.getElementById('jtb-canvas');
    var snippetEl = document.getElementById('jtb-snippet');
    var whyEl = document.getElementById('jtb-why');
    var copyBtn = document.getElementById('jtb-copy');
    var presetBtns = document.querySelectorAll('.jtb-preset');
    var fullEl = document.getElementById('jtb-full');
    var fullCopyBtn = document.getElementById('jtb-copy-full');
    var downloadBtn = document.getElementById('jtb-lab-download');
    var labCopyBtn = document.getElementById('jtb-lab-copy');
    var labStatus = document.getElementById('jtb-lab-status');
    var ideBtns = document.querySelectorAll('[data-ide]');
    var hudEl = document.getElementById('jtb-hud');

    if (!source || !runBtn || !statusEl || !canvas || !canvas.getContext || !snippetEl || !copyBtn || !fullEl) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var W = ep.width, H = ep.height;
    var STORE = 'jvds_java_tune_' + epId;
    var values = Object.assign({}, ep.defaults);
    var game = ep.createGame(canvas, W, H);

    var hudBits = {};
    for (var h = 0; h < ep.hud.length; h++) {
      var item = ep.hud[h];
      var wrap = document.createElement('span');
      wrap.appendChild(document.createTextNode(item.label + ' '));
      var b = document.createElement('b');
      b.id = item.id;
      b.textContent = String(values[item.key]);
      hudBits[item.key] = b;
      wrap.appendChild(b);
      hudEl.appendChild(wrap);
    }

    function setStatus(text, kind) {
      statusEl.textContent = text;
      statusEl.className = 'jtb-status' + (kind ? ' ' + kind : '');
    }

    function parse(text) {
      var out = {};
      for (var i = 0; i < ep.fields.length; i++) {
        var f = ep.fields[i];
        var n = readIntAfter(text, f.java);
        if (n === null) return { error: 'Add a line like int ' + f.java + ' = ... so the game knows your ' + f.label + '.' };
        if (n < f.min || n > f.max) return { error: 'The ' + f.label + ' must be between ' + f.min + ' and ' + f.max + '.' };
        out[f.key] = n;
      }
      return { values: out };
    }

    function applyValues(v) {
      values = Object.assign({}, v);
      for (var i = 0; i < ep.fields.length; i++) {
        var f = ep.fields[i];
        if (hudBits[f.key]) hudBits[f.key].textContent = String(values[f.key]);
      }
      snippetEl.textContent = ep.snippet(ep.fields, values);
      fullEl.textContent = ep.full(values);
      if (whyEl) whyEl.textContent = ep.why ? ep.why(values) : '';
      game.setValues(values);
    }

    function runFromText() {
      var parsed = parse(source.value || '');
      if (parsed.error) { setStatus(parsed.error, 'bad'); return; }
      applyValues(parsed.values);
      try { localStorage.setItem(STORE, source.value); } catch (e) {}
      setStatus('Updated: the game now uses your values. Play it on the stage.', 'good');
    }

    function legacyCopy(text) {
      var t = document.createElement('textarea');
      t.value = text; t.setAttribute('readonly', '');
      t.style.position = 'absolute'; t.style.left = '-9999px';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(t);
    }
    function copyText(text, done) {
      legacyCopy(text);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        try { navigator.clipboard.writeText(text).catch(function () {}); } catch (e) {}
      }
      try { done(); } catch (e) {}
    }

    runBtn.addEventListener('click', runFromText);
    source.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { runFromText(); e.preventDefault(); }
    });

    Array.prototype.forEach.call(presetBtns, function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-preset');
        var preset = null;
        for (var i = 0; i < ep.presets.length; i++) if (ep.presets[i].id === id) preset = ep.presets[i];
        if (!preset) return;
        source.value = ep.source(ep.fields, preset.values);
        applyValues(preset.values);
        try { localStorage.setItem(STORE, source.value); } catch (e) {}
        setStatus(preset.note + ' Press Run to keep it.', 'good');
      });
    });

    copyBtn.addEventListener('click', function () {
      copyText(ep.snippet(ep.fields, values), function () { setStatus('Copied the constants. Paste them into ' + ep.fileName + '.', 'good'); });
    });
    if (fullCopyBtn) fullCopyBtn.addEventListener('click', function () {
      copyText(ep.full(values), function () { if (labStatus) labStatus.textContent = 'Copied the full ' + ep.fileName + '.'; });
    });
    if (labCopyBtn) labCopyBtn.addEventListener('click', function () {
      copyText(ep.demo(values), function () { if (labStatus) labStatus.textContent = 'Copied Main.java. Paste it into the IDE, then press Run.'; });
    });
    if (downloadBtn) downloadBtn.addEventListener('click', function () {
      try {
        var blob = new Blob([ep.full(values)], { type: 'text/plain' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = ep.fileName;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        if (labStatus) labStatus.textContent = 'Downloaded ' + ep.fileName + ' with your values.';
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
        copyText(ep.demo(values), function () {
          if (labStatus) labStatus.textContent = 'Main.java copied. Paste it into the IDE, then press Run.';
        });
        window.open(url, '_blank', 'noopener');
      });
    });

    var keys = { up: false, down: false, left: false, right: false, jump: false, action: false };
    function onKey(e, down) {
      var k = e.key;
      var handled = true;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') keys.up = down;
      else if (k === 'ArrowDown' || k === 's' || k === 'S') keys.down = down;
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = down;
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = down;
      else if (k === ' ' || k === 'Spacebar' || k === 'Space') { keys.jump = down; keys.action = down; }
      else if (k === 'r' || k === 'R') { if (down) game.reset(); }
      else handled = false;
      if (handled) e.preventDefault();
    }
    canvas.addEventListener('keydown', function (e) { onKey(e, true); });
    canvas.addEventListener('keyup', function (e) { onKey(e, false); });
    canvas.addEventListener('blur', function () { keys.up = keys.down = keys.left = keys.right = keys.jump = keys.action = false; });
    canvas.addEventListener('click', function () { canvas.focus(); });
    canvas.addEventListener('pointerdown', function () { canvas.focus(); });

    var restored = null;
    try { restored = localStorage.getItem(STORE); } catch (e) {}
    if (restored) {
      source.value = restored;
      var parsed = parse(restored);
      applyValues(parsed.values || ep.defaults);
      setStatus(parsed.values ? 'Your saved values are back. Press Run to replay.' : 'Saved values were invalid, so the stock game is ready.', parsed.values ? 'good' : 'bad');
    } else {
      source.value = ep.source(ep.fields, ep.defaults);
      applyValues(ep.defaults);
      setStatus('Stock game ready. Press Run or start playing.');
    }

    var last = 0;
    var booted = false;
    function frame(now) {
      if (!last) last = now;
      var dt = Math.min(32, now - last) / 16.667;
      last = now;
      game.tick(dt, keys);
      game.draw(ctx);
      if (!booted) { booted = true; canvas.setAttribute('data-ready', '1'); mount.setAttribute('data-jtb-ready', '1'); }
      requestAnimationFrame(frame);
    }
    mount.setAttribute('data-jtb-ready', '1');
    requestAnimationFrame(frame);
  }

  boot();

})(typeof window !== 'undefined' ? window : this);

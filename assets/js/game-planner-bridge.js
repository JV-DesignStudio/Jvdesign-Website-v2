/* game-planner-bridge.js
   One small handoff into the Game Planner (tools/quest-board.html).
   Any tool, workshop or game can call:
     GamePlannerBridge.add({ title, desc, priority, link })
     GamePlannerBridge.add([{...}, {...}])
   It writes the same qb-data-v1 shape the planner reads, keeps existing
   columns and cards, skips exact duplicate titles, and never touches XP. */
(function () {
  if (window.GamePlannerBridge) return;
  var KEY = 'qb-data-v1';
  var COLUMNS = [
    { id: 'todo', title: 'To Do', colour: '#42d3b2' },
    { id: 'doing', title: 'In Progress', colour: '#f5c842' },
    { id: 'done', title: 'Complete', colour: '#9eacc4' }
  ];

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }
  function idNum(card) {
    return Number(String(card && card.id || '').replace(/\D/g, '')) || 0;
  }

  function add(tasks) {
    tasks = Array.isArray(tasks) ? tasks : (tasks ? [tasks] : []);
    tasks = tasks.filter(function (t) { return t && t.title; });
    if (!tasks.length) return { added: 0 };

    var plan = read();
    if (!plan || typeof plan !== 'object' || !Array.isArray(plan.cards)) {
      plan = { columns: COLUMNS.slice(), cards: [], nextId: 1 };
    }
    if (!Array.isArray(plan.columns) || !plan.columns.length) plan.columns = COLUMNS.slice();

    var maxId = plan.cards.reduce(function (m, c) { return Math.max(m, idNum(c)); }, 0);
    var next = Math.max(Number(plan.nextId) || 1, maxId + 1);
    var added = 0, duplicate = 0;

    tasks.forEach(function (t) {
      var title = String(t.title).slice(0, 120);
      if (plan.cards.some(function (c) { return c && c.title === title; })) { duplicate++; return; }
      plan.cards.push({
        id: 'q' + (next++),
        title: title,
        desc: String(t.desc || t.description || '').slice(0, 800),
        colId: t.colId || 'todo',
        priority: t.priority || 'med',
        link: t.link || '',
        createdAt: new Date().toISOString()
      });
      added++;
    });

    plan.nextId = next;
    try { localStorage.setItem(KEY, JSON.stringify(plan)); }
    catch (e) { return { added: 0, error: true }; }

    return { added: added, duplicate: duplicate, total: plan.cards.length };
  }

  window.GamePlannerBridge = { add: add, read: read };
})();

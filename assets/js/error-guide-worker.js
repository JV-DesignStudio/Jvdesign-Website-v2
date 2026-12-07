self.onmessage = function (event) {
  var message = event.data || {};
  var id = message.id;
  var query = String(message.query || '');
  var cards = message.cards || [];
  var needle = query.toLowerCase();
  var words = searchTokens(query);
  var strong = [];
  var weak = [];

  for (var i = 0; i < cards.length; i++) {
    var card = cards[i];
    var groups = [];
    var hit = false;
    var isWeak = false;
    var weakScore = 0;

    if (card.raw_signature) {
      try {
        var match = new RegExp(card.raw_signature, 'i').exec(query);
        if (match) {
          hit = true;
          groups = match.slice(1).filter(function (group) { return group != null && group !== ''; });
        }
      } catch (error) {}
    }

    if (!hit) {
      var haystack = [
        card.kid_title,
        card.plain_translation,
        card.keywords,
        (card.checklist_fixes || []).join(' ')
      ].join(' ').toLowerCase();
      hit = haystack.indexOf(needle) !== -1;
      if (!hit) {
        var score = 0;
        for (var w = 0; w < words.length; w++) {
          if (haystack.indexOf(words[w]) !== -1) score++;
        }
        if (score > 0) { hit = true; isWeak = true; weakScore = score; }
      }
    }

    if (hit) {
      var entry = { id: card.id, groups: groups };
      if (isWeak) weak.push({ id: entry.id, groups: entry.groups, score: weakScore });
      else strong.push(entry);
    }
  }

  var matches = strong;
  if (!strong.length) {
    weak.sort(function (a, b) { return b.score - a.score; });
    matches = weak.slice(0, 12).map(function (entry) { return { id: entry.id, groups: entry.groups }; });
  }
  self.postMessage({ id: id, matches: matches });
};

var STOP_WORDS = {
  and: 1, are: 1, but: 1, can: 1, error: 1, exception: 1, for: 1, from: 1,
  has: 1, have: 1, into: 1, line: 1, not: 1, that: 1, the: 1, this: 1,
  was: 1, were: 1, will: 1, with: 1, your: 1
};

var SYNONYM_SETS = [
  ['crash', 'crashes', 'crashed', 'error', 'exception', 'stops'],
  ['freeze', 'freezes', 'frozen', 'stuck', 'loop'],
  ['blank', 'black', 'empty', 'invisible'],
  ['hidden', 'disappear', 'invisible', 'gone'],
  ['broken', 'error', 'crash'],
  ['silent', 'sound', 'muted', 'audio'],
  ['missing', 'undefined', 'nil', 'null', 'gone'],
  ['syntax', 'syntaxerror', 'bracket', 'colon', 'quote']
];

function searchTokens(query) {
  var lower = String(query == null ? '' : query).toLowerCase();
  var base = lower
    .split(/[^a-z0-9_]+/)
    .filter(function (word) {
      return word.length >= 4 && word.length <= 40 && !STOP_WORDS[word];
    });
  var out = base.slice();
  for (var i = 0; i < SYNONYM_SETS.length; i++) {
    var set = SYNONYM_SETS[i];
    var hit = false;
    for (var j = 0; j < set.length; j++) {
      if (base.indexOf(set[j]) !== -1 || lower.indexOf(set[j]) !== -1) { hit = true; break; }
    }
    if (!hit) continue;
    for (var k = 0; k < set.length; k++) {
      if (set[k].length >= 4 && out.indexOf(set[k]) === -1) out.push(set[k]);
    }
  }
  return out;
}

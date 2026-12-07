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
        for (var w = 0; w < words.length; w++) {
          if (haystack.indexOf(words[w]) !== -1) { hit = true; isWeak = true; break; }
        }
      }
    }

    if (hit) {
      var entry = { id: card.id, groups: groups };
      if (isWeak) weak.push(entry);
      else strong.push(entry);
    }
  }

  self.postMessage({ id: id, matches: strong.length ? strong : weak });
};

var STOP_WORDS = {
  and: 1, are: 1, but: 1, can: 1, error: 1, exception: 1, for: 1, from: 1,
  has: 1, have: 1, into: 1, line: 1, not: 1, that: 1, the: 1, this: 1,
  was: 1, were: 1, will: 1, with: 1, your: 1
};

function searchTokens(query) {
  return String(query == null ? '' : query)
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter(function (word) {
      return word.length >= 4 && word.length <= 40 && !STOP_WORDS[word];
    });
}

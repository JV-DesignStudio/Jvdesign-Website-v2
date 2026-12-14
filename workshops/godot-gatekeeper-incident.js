/* Echo's Incident Room + Lumo's Inspection Test for Who Goes There? Part 1.
   Break-it-then-fix-it debugging and a write-the-check exercise, themed to the
   checkpoint. No persistence: reload gives a clean room. */
(function () {
  "use strict";

  var room = document.getElementById("incident-room");
  if (room) {
    var cards = Array.prototype.slice.call(room.querySelectorAll(".gk-card"));
    var solved = new Set();
    var progress = document.getElementById("gk-incident-progress");

    function updateProgress() {
      if (progress) progress.textContent = solved.size + " of " + cards.length + " cleared";
    }

    cards.forEach(function (card, index) {
      if (card.hasAttribute("data-mc")) {
        var fb = card.querySelector(".gk-feedback");
        card.querySelectorAll(".gk-opt").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var ok = btn.getAttribute("data-ok") === "1";
            card.querySelectorAll(".gk-opt").forEach(function (b) { b.disabled = true; });
            btn.classList.add(ok ? "correct" : "wrong");
            if (ok) {
              card.classList.add("solved");
              fb.textContent = "Fixed. That check now turns the right visitors away.";
              fb.className = "gk-feedback ok";
              solved.add(index);
              updateProgress();
            } else {
              fb.textContent = "Not quite. Look at what the check returns when the temperature is over the limit.";
              fb.className = "gk-feedback bad";
              var right = card.querySelector('.gk-opt[data-ok="1"]');
              if (right) right.classList.add("correct");
            }
          });
        });
      } else if (card.hasAttribute("data-fill")) {
        var blanks = Array.prototype.slice.call(card.querySelectorAll(".gk-blank"));
        var fillFb = card.querySelector(".gk-feedback");
        blanks.forEach(function (sel) {
          sel.addEventListener("change", function () {
            var all = blanks.every(function (s) { return s.value === s.getAttribute("data-answer"); });
            if (all) {
              card.classList.add("solved");
              fillFb.textContent = "Fixed. That is a safe check.";
              fillFb.className = "gk-feedback ok";
              solved.add(index);
              updateProgress();
            }
          });
        });
      } else if (card.hasAttribute("data-signals")) {
        var pairs = { green_pressed: "admit_visitor", red_pressed: "deny_visitor", day_ended: "next_day" };
        var selected = null;
        var wired = 0;
        var wiredCount = document.getElementById("gk-wired-count");
        var sigFb = card.querySelector(".gk-feedback");
        card.querySelectorAll(".gk-node[data-signal]").forEach(function (node) {
          node.addEventListener("click", function () {
            if (node.classList.contains("wired")) return;
            card.querySelectorAll(".gk-node[data-signal]").forEach(function (n) { n.classList.remove("selected"); });
            node.classList.add("selected");
            selected = node;
          });
        });
        card.querySelectorAll(".gk-target").forEach(function (target) {
          target.addEventListener("click", function () {
            if (!selected || target.classList.contains("wired")) return;
            var sig = selected.getAttribute("data-signal");
            if (pairs[sig] === target.getAttribute("data-target")) {
              selected.classList.add("wired");
              target.classList.add("wired");
              selected.classList.remove("selected");
              selected.disabled = true;
              target.disabled = true;
              wired += 1;
              if (wiredCount) wiredCount.textContent = wired + " of 3 wired";
              if (wired === 3) {
                card.classList.add("solved");
                sigFb.textContent = "Wired. The buttons now drive the gate and the day.";
                sigFb.className = "gk-feedback ok";
                solved.add(index);
                updateProgress();
              }
            } else {
              sigFb.textContent = "That signal does not belong to that handler. Try another.";
              sigFb.className = "gk-feedback bad";
            }
            selected = null;
          });
        });
      }
    });
    updateProgress();
  }

  var write = document.getElementById("gk-write");
  var checkBtn = document.getElementById("gk-check");
  var writeFb = document.getElementById("gk-write-feedback");
  var list = document.getElementById("gk-checklist");
  var refBtn = document.getElementById("gk-ref-toggle");
  var reference = document.getElementById("gk-reference");
  if (!write || !checkBtn || !list) return;

  function codeOnly(text) {
    return String(text).split("\n").map(function (line) {
      var hash = line.indexOf("#");
      return hash >= 0 ? line.slice(0, hash) : line;
    }).join("\n").toLowerCase();
  }

  var labels = {
    temp: "read the temperature",
    max: "compare it to max_temp",
    spots: "check green spots",
    permit: "check the permit or district",
    return: "return true or false"
  };

  var checks = {
    temp: function (c) { return /temperature|temp/.test(c); },
    max: function (c) { return /(max_temp|max temp|100)/.test(c) && /[<>]=?|==/.test(c); },
    spots: function (c) { return /has_spots|spots/.test(c); },
    permit: function (c) { return /permit/.test(c) || /district/.test(c); },
    return: function (c) { return /return\b/.test(c); }
  };

  checkBtn.addEventListener("click", function () {
    var code = codeOnly(write.value);
    var done = 0;
    var missing = [];
    Object.keys(checks).forEach(function (key) {
      var pass = checks[key](code);
      var li = list.querySelector('[data-check="' + key + '"]');
      if (li) li.classList.toggle("done", pass);
      if (pass) done += 1;
      else missing.push(labels[key]);
    });
    if (done === Object.keys(checks).length) {
      writeFb.textContent = "Strong check. That would turn away the right visitors. Compare it with the reference.";
      writeFb.className = "gk-feedback ok";
    } else {
      writeFb.textContent = "Good start. Still to add: " + missing.join(", ") + ".";
      writeFb.className = "gk-feedback bad";
    }
  });

  if (refBtn && reference) {
    refBtn.addEventListener("click", function () {
      var show = reference.hasAttribute("hidden");
      if (show) {
        reference.removeAttribute("hidden");
        refBtn.textContent = "Hide reference";
        refBtn.setAttribute("aria-expanded", "true");
      } else {
        reference.setAttribute("hidden", "");
        refBtn.textContent = "Show reference";
        refBtn.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Build journal: saves to this device only.
  var journal = document.getElementById("gk-journal");
  if (journal) {
    var journalStatus = document.getElementById("gk-journal-status");
    var journalKey = "jvds-gatekeeper-part1-journal";
    var saveTimer = null;
    try {
      var existing = localStorage.getItem(journalKey);
      if (existing) journal.value = existing;
    } catch (e) {}
    journal.addEventListener("input", function () {
      clearTimeout(saveTimer);
      var value = journal.value;
      saveTimer = setTimeout(function () {
        try {
          localStorage.setItem(journalKey, value);
          if (journalStatus) {
            journalStatus.textContent = "Saved on this device.";
            journalStatus.className = "gk-feedback ok";
          }
        } catch (e) {
          if (journalStatus) {
            journalStatus.textContent = "Could not save on this device.";
            journalStatus.className = "gk-feedback bad";
          }
        }
      }, 300);
    });
    var clearJournal = document.getElementById("gk-journal-clear");
    if (clearJournal) {
      clearJournal.addEventListener("click", function () {
        journal.value = "";
        try { localStorage.removeItem(journalKey); } catch (e) {}
        if (journalStatus) {
          journalStatus.textContent = "Notes cleared.";
          journalStatus.className = "gk-feedback";
        }
        journal.focus();
      });
    }
  }
})();

/* Echo's Night Ledger + Lumo's Shift Check for Who Goes There? Part 2.
   Part 2 version of the practice loop: debug the economy, then write the
   end-of-day check. No persistence for the puzzles; the journal saves locally. */
(function () {
  "use strict";

  var room = document.getElementById("night-ledger");
  if (room) {
    var cards = Array.prototype.slice.call(room.querySelectorAll(".gk-card"));
    var solved = new Set();
    var progress = document.getElementById("gk-night-progress");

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
              fb.textContent = "Fixed. The ledger balances again.";
              fb.className = "gk-feedback ok";
              solved.add(index);
              updateProgress();
            } else {
              fb.textContent = "Not quite. Read the code again and look for what runs every frame or never runs.";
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
              fillFb.textContent = "Fixed. Rent leaves the bank and the base survives the shortfall.";
              fillFb.className = "gk-feedback ok";
              solved.add(index);
              updateProgress();
            }
          });
        });
      } else if (card.hasAttribute("data-signals")) {
        var pairs = { correct_call: "add_credits", day_ended: "pay_rent", rent_paid: "next_day" };
        var selected = null;
        var wired = 0;
        var wiredCount = document.getElementById("gk-night-wired");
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
                sigFb.textContent = "Wired. Correct calls bank coins, the day pays rent, then the next day starts.";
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

  var write = document.getElementById("gk-shift-write");
  var checkBtn = document.getElementById("gk-shift-check");
  var writeFb = document.getElementById("gk-shift-feedback");
  var list = document.getElementById("gk-shift-checklist");
  var refBtn = document.getElementById("gk-shift-ref-toggle");
  var reference = document.getElementById("gk-shift-reference");
  if (write && checkBtn && list) {
    var labels = {
      rent: "work out the rent",
      credits: "take it from the credits",
      shortfall: "apply the shortfall to health",
      nextday: "move to the next day",
      "return": "return true or false"
    };
    var checks = {
      rent: function (c) { return /rent|owed|base_rent|food/.test(c); },
      credits: function (c) { return /credits/.test(c); },
      shortfall: function (c) { return /health|shortfall/.test(c); },
      nextday: function (c) { return /current_day|next_day|day\s*\+/.test(c); },
      "return": function (c) { return /return\b/.test(c); }
    };
    function codeOnly(text) {
      return String(text).split("\n").map(function (line) {
        var hash = line.indexOf("#");
        return hash >= 0 ? line.slice(0, hash) : line;
      }).join("\n").toLowerCase();
    }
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
        writeFb.textContent = "Strong check. Rent is taken, the shortfall hurts the base, and the day moves on. Compare it with the reference.";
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
  }

  var journal = document.getElementById("gk-journal-p2");
  if (journal) {
    var journalStatus = document.getElementById("gk-journal-p2-status");
    var journalKey = "jvds-gatekeeper-part2-journal";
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
    var clearJournal = document.getElementById("gk-journal-p2-clear");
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

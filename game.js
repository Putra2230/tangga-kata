// TANGGA KATA — Chain Ladder word game. Pure logic, no DOM.
// Rules: climb rungs 3 -> 8 letters. Every word must start with the last
// letter of the previous word and be exactly one letter longer. After the
// 8-letter summit the ladder keeps going at 8 letters (endless mode).
// 3 lives, a shrinking timer per rung, hints cost 25 points.
(function (root) {
  var WORDS = root.TANGGA_WORDS ||
    (typeof require !== "undefined" ? require("./words.js") : {});
  var MAX_LEN = 8;
  var START_LEN = 3;
  var START_LIVES = 3;
  var HINT_COST = 25;
  var SUMMIT_BONUS = 100;

  function timeForRung(rung) {
    // 30s on rung 1, -3s each rung, floor 12s.
    return Math.max(12, 33 - 3 * rung);
  }

  function candidates(len, startLetter, used) {
    var list = WORDS[len] || [];
    return list.filter(function (w) {
      if (startLetter && w.charAt(0) !== startLetter) return false;
      if (used && used.indexOf(w) !== -1) return false;
      return true;
    });
  }

  function newGame() {
    return {
      rung: 1,
      targetLen: START_LEN,
      requiredStart: null, // null = any starting letter (first word / free rung)
      lives: START_LIVES,
      score: 0,
      streak: 0,
      bestStreak: 0,
      timeLeft: timeForRung(1),
      used: [],
      lastWord: null,
      status: "playing", // playing | summit | over
      summitReached: false,
      freeRung: false,
      message: "Type any 3-letter word to start climbing.",
      messageKind: "info",
      hintsUsed: 0
    };
  }

  function loseLife(state, message) {
    state.lives -= 1;
    state.streak = 0;
    state.message = message;
    state.messageKind = "bad";
    if (state.lives <= 0) {
      state.status = "over";
      // Keep the specific reason visible: append the game-over line
      // instead of replacing the message that explains the mistake.
      state.message = message + " Out of lives! Final score: " + state.score + ".";
    }
    return state;
  }

  // Submit a word. Returns {ok, reason} — reason is a short machine code
  // the UI turns into readable feedback; state.message always explains why.
  function submitWord(state, raw) {
    if (state.status === "over") return { ok: false, reason: "over" };
    var word = String(raw || "").trim().toLowerCase();
    if (!word) {
      return { ok: false, reason: "empty" };
    }
    if (!/^[a-z]+$/.test(word)) {
      return loseLife(state, "\u201C" + word + "\u201D has non-letters in it. That costs a life."),
        { ok: false, reason: "chars" };
    }
    if (word.length !== state.targetLen) {
      return loseLife(state, "\u201C" + word + "\u201D is " + word.length +
        " letters — this rung needs exactly " + state.targetLen + ". That costs a life."),
        { ok: false, reason: "length" };
    }
    if (state.requiredStart && word.charAt(0) !== state.requiredStart) {
      return loseLife(state, "\u201C" + word + "\u201D must start with \u201C" +
        state.requiredStart.toUpperCase() + "\u201D (last letter of \u201C" +
        state.lastWord + "\u201D). That costs a life."),
        { ok: false, reason: "start" };
    }
    if (state.used.indexOf(word) !== -1) {
      return loseLife(state, "\u201C" + word + "\u201D was already used on this climb. That costs a life."),
        { ok: false, reason: "repeat" };
    }
    var list = WORDS[state.targetLen] || [];
    if (list.indexOf(word) === -1) {
      return loseLife(state, "\u201C" + word + "\u201D is not in the dictionary. That costs a life."),
        { ok: false, reason: "unknown" };
    }

    // Accepted.
    var gained = state.targetLen * 10 + state.timeLeft * 2 + state.streak * 5;
    state.score += gained;
    state.streak += 1;
    if (state.streak > state.bestStreak) state.bestStreak = state.streak;
    state.used.push(word);
    state.lastWord = word;

    var wasSummitRung = state.targetLen === MAX_LEN;
    state.rung += 1;
    state.targetLen = Math.min(MAX_LEN, state.targetLen + 1);
    state.timeLeft = timeForRung(state.rung);

    var nextStart = word.charAt(word.length - 1);
    var next = candidates(state.targetLen, nextStart, state.used);
    if (next.length === 0) {
      // Dead end: no word of the next length starts with that letter.
      // Fairness rule — free rung, any starting letter allowed.
      state.requiredStart = null;
      state.freeRung = true;
    } else {
      state.requiredStart = nextStart;
      state.freeRung = false;
    }

    if (wasSummitRung && !state.summitReached) {
      state.summitReached = true;
      state.score += SUMMIT_BONUS;
      state.status = "summit";
      state.message = "SUMMIT! You climbed to 8 letters (+" + SUMMIT_BONUS +
        " bonus). Keep going at 8 letters for endless bonus points.";
      state.messageKind = "good";
    } else {
      state.status = "playing";
      state.message = "Nice! \u201C" + word + "\u201D +" + gained + " pts. " +
        (state.freeRung
          ? "Dead end — no " + state.targetLen + "-letter word starts with \u201C" +
            nextStart.toUpperCase() + "\u201D, so this rung is FREE: any " +
            state.targetLen + "-letter word works."
          : "Next: a " + state.targetLen + "-letter word starting with \u201C" +
            state.requiredStart.toUpperCase() + "\u201D.");
      state.messageKind = "good";
    }
    return { ok: true, reason: "accepted", gained: gained };
  }

  // Timer hit zero on the current rung.
  function timeout(state) {
    if (state.status === "over") return { ok: false, reason: "over" };
    state.timeLeft = timeForRung(state.rung);
    return loseLife(state, "Time ran out on rung " + state.rung +
      "! Same rung, fresh timer — that costs a life."),
      { ok: false, reason: "timeout" };
  }

  // Hint: reveal one valid word for the current rung. Costs points, never a life.
  function hint(state) {
    if (state.status === "over") return null;
    var pool = candidates(state.targetLen, state.requiredStart, state.used);
    if (pool.length === 0) return null;
    var pick = pool[Math.floor(Math.random() * pool.length)];
    state.score = Math.max(0, state.score - HINT_COST);
    state.hintsUsed += 1;
    state.message = "Hint (-" + HINT_COST + " pts): try \u201C" + pick + "\u201D.";
    state.messageKind = "info";
    return pick;
  }

  function prompt(state) {
    if (state.status === "over") return "Game over.";
    if (!state.requiredStart) {
      return "Rung " + state.rung + ": any " + state.targetLen + "-letter word";
    }
    return "Rung " + state.rung + ": a " + state.targetLen + "-letter word starting with " +
      state.requiredStart.toUpperCase();
  }

  var api = {
    newGame: newGame,
    submitWord: submitWord,
    timeout: timeout,
    hint: hint,
    prompt: prompt,
    timeForRung: timeForRung,
    candidates: candidates,
    HINT_COST: HINT_COST,
    SUMMIT_BONUS: SUMMIT_BONUS,
    START_LIVES: START_LIVES,
    MAX_LEN: MAX_LEN
  };
  root.TanggaKata = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

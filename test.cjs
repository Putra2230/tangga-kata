// TANGGA KATA — core-loop tests, run from a clean state: node test.mjs
// Exercises: start, correct climb to the summit, every wrong-answer kind,
// timeout, lives running out, restart, hint cost, free-rung helper.
const assert = require("assert");
const fs = require("fs");
const WORDS = require("./game/words.js");
const G = require("./game/game.js");

let pass = 0;
function t(name, fn) {
  try { fn(); pass++; console.log("PASS", name); }
  catch (e) { console.log("FAIL", name, "->", e.message); process.exitCode = 1; }
}

// 0. Wordlist sanity: right lengths only, a-z start coverage every length.
t("wordlist: lengths exact + a-z start coverage 3-8", () => {
  for (const len of [3, 4, 5, 6, 7, 8]) {
    assert.ok(Array.isArray(WORDS[len]) && WORDS[len].length > 40, "len " + len + " too small");
    assert.ok(WORDS[len].every((w) => w.length === len), "len " + len + " has wrong-length word");
    const starts = new Set(WORDS[len].map((w) => w[0]));
    assert.strictEqual(starts.size, 26, "len " + len + " missing starts");
  }
});

// 1. Fresh game defaults.
t("newGame defaults", () => {
  const s = G.newGame();
  assert.strictEqual(s.rung, 1);
  assert.strictEqual(s.targetLen, 3);
  assert.strictEqual(s.requiredStart, null);
  assert.strictEqual(s.lives, 3);
  assert.strictEqual(s.score, 0);
  assert.strictEqual(s.timeLeft, 30);
  assert.strictEqual(s.status, "playing");
});

// 2. Timer curve.
t("timeForRung shrinks 30 -> 12", () => {
  assert.strictEqual(G.timeForRung(1), 30);
  assert.strictEqual(G.timeForRung(2), 27);
  assert.strictEqual(G.timeForRung(6), 15);
  assert.strictEqual(G.timeForRung(7), 12);
  assert.strictEqual(G.timeForRung(20), 12);
});

// 3. Full climb to the summit: cat -> tree -> eagle -> engine -> emerald -> downtown
t("full climb to summit (3..8 letters, chain rule)", () => {
  const s = G.newGame();
  const chain = ["cat", "tree", "eagle", "engine", "emerald", "downtown"];
  const lens = [3, 4, 5, 6, 7, 8];
  chain.forEach((w, i) => {
    assert.strictEqual(s.targetLen, lens[i], "targetLen before " + w);
    if (i > 0) assert.strictEqual(s.requiredStart, chain[i - 1].slice(-1), "start letter before " + w);
    const r = G.submitWord(s, w);
    assert.ok(r.ok, w + " rejected: " + JSON.stringify(r) + " msg=" + s.message);
  });
  assert.strictEqual(s.status, "summit");
  assert.strictEqual(s.summitReached, true);
  assert.ok(s.score >= 6 * 30 + 100, "score too low: " + s.score);
  assert.strictEqual(s.lives, 3);
});

// 4. Endless mode after summit: keep playing at 8 letters.
t("endless mode continues at 8 letters after summit", () => {
  const s = G.newGame();
  ["cat", "tree", "eagle", "engine", "emerald", "downtown"].forEach((w) => G.submitWord(s, w));
  assert.strictEqual(s.targetLen, 8);
  assert.strictEqual(s.requiredStart, "n"); // downtown ends in n
  const r = G.submitWord(s, "notebook");
  assert.ok(r.ok, "notebook rejected: " + s.message);
  assert.strictEqual(s.status, "playing");
  assert.strictEqual(s.targetLen, 8);
  assert.strictEqual(s.requiredStart, "k"); // notebook ends in k
});

// 5. Wrong length costs a life.
t("wrong length loses a life", () => {
  const s = G.newGame();
  const r = G.submitWord(s, "cats");
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, "length");
  assert.strictEqual(s.lives, 2);
  assert.ok(/4 letters/.test(s.message) && /3/.test(s.message));
});

// 6. Wrong starting letter costs a life.
t("wrong starting letter loses a life", () => {
  const s = G.newGame();
  G.submitWord(s, "cat");
  const r = G.submitWord(s, "able");
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, "start");
  assert.strictEqual(s.lives, 2);
  assert.ok(/T/.test(s.message));
});

// 7. Unknown word costs a life.
t("word not in dictionary loses a life", () => {
  const s = G.newGame();
  const r = G.submitWord(s, "zzz");
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, "unknown");
  assert.strictEqual(s.lives, 2);
});

// 8. Repeat costs a life. A repeat can only match the current rung in
// endless mode (length stays 8), so test the branch on a crafted state.
t("repeated word loses a life", () => {
  const s = G.newGame();
  s.used = ["cat"];
  s.targetLen = 3;
  const r = G.submitWord(s, "cat");
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, "repeat");
  assert.strictEqual(s.lives, 2);
  // And end-to-end in endless mode: climb to summit, then repeat a word.
  const e = G.newGame();
  ["cat", "tree", "eagle", "engine", "emerald", "downtown"].forEach((w) => G.submitWord(e, w));
  G.submitWord(e, "notebook"); // ends k
  G.submitWord(e, "keyboard"); // ends d
  G.submitWord(e, "decision"); // ends n
  const r2 = G.submitWord(e, "notebook");
  assert.strictEqual(r2.ok, false);
  assert.strictEqual(r2.reason, "repeat");
});

// 9. Timeout costs a life and refreshes the timer; 3 timeouts = game over.
t("timeout x3 ends the game", () => {
  const s = G.newGame();
  for (let i = 0; i < 3; i++) {
    const r = G.timeout(s);
    assert.strictEqual(r.reason, "timeout");
    assert.strictEqual(s.timeLeft, 30);
  }
  assert.strictEqual(s.status, "over");
  assert.strictEqual(s.lives, 0);
  const r = G.submitWord(s, "cat");
  assert.strictEqual(r.reason, "over");
});

// 10. Three mistakes = game over; restart gives a fresh game.
t("3 mistakes = over; newGame is fresh", () => {
  const s = G.newGame();
  G.submitWord(s, "zzzz");
  G.submitWord(s, "qqqq");
  G.submitWord(s, "wwww");
  assert.strictEqual(s.status, "over");
  const s2 = G.newGame();
  assert.strictEqual(s2.lives, 3);
  assert.strictEqual(s2.score, 0);
  assert.strictEqual(s2.used.length, 0);
});

// 11. Hint returns a valid candidate and costs 25 (floored at 0).
t("hint returns valid word, costs 25, never below 0", () => {
  const s = G.newGame();
  G.submitWord(s, "cat"); // score 90, next: 4 letters starting with t
  const before = s.score;
  const h = G.hint(s);
  assert.ok(h && h.length === 4 && h[0] === "t" && WORDS[4].includes(h), "bad hint: " + h);
  assert.strictEqual(s.score, before - 25);
  const s2 = G.newGame();
  const h2 = G.hint(s2);
  assert.ok(h2 && h2.length === 3);
  assert.strictEqual(s2.score, 0);
  assert.strictEqual(s2.hintsUsed, 1);
});

// 12. Score math: length*10 + timeLeft*2 + streak*5.
t("score math on accept", () => {
  const s = G.newGame();
  s.timeLeft = 20;
  const r = G.submitWord(s, "cat");
  assert.strictEqual(r.gained, 3 * 10 + 20 * 2 + 0 * 5);
  assert.strictEqual(s.score, 70);
});

// 13. Free-rung helper: candidates() can return empty when exhausted.
t("candidates() empty when the letter's words are used up", () => {
  assert.deepStrictEqual(G.candidates(3, "q", ["qat"]), []);
  assert.ok(G.candidates(3, "q", []).length >= 1);
});

// 14. Case/whitespace tolerant; non-letters rejected.
t("case + whitespace tolerated; non-letters rejected", () => {
  const s = G.newGame();
  const r = G.submitWord(s, "  CAT ");
  assert.ok(r.ok, s.message);
  const s2 = G.newGame();
  const r2 = G.submitWord(s2, "c@t");
  assert.strictEqual(r2.ok, false);
  assert.strictEqual(r2.reason, "chars");
});

// 15. Prompt text describes the current rung.
t("prompt() describes rung + required letter", () => {
  const s = G.newGame();
  assert.ok(/3-letter/.test(G.prompt(s)));
  G.submitWord(s, "cat");
  assert.ok(/4-letter/.test(G.prompt(s)) && /T/.test(G.prompt(s)));
});

// 16. index.html wires the game: script order + no external URLs.
t("index.html: local scripts only, no external assets", () => {
  const html = fs.readFileSync("game/index.html", "utf8");
  assert.ok(html.includes('<script src="words.js">'), "missing words.js");
  assert.ok(html.includes('<script src="game.js">'), "missing game.js");
  assert.ok(!/https?:\/\//.test(html.replace(/make\.fun/g, "")), "external URL in page");
  assert.ok(html.includes("How to play"), "rules missing");
});

console.log(pass + " tests passed");

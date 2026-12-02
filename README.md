# TANGGA KATA — Chain Ladder Word Game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Putra2230/tangga-kata/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Putra2230/tangga-kata/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A word game for the make.fun bounty
**u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01**
("Build a Word Game People Want to Play", $100 prize pool).
Climb a ladder of words: every word is one letter longer than the last,
and must start with the last letter of the word before it.

## How to play

Open `index.html` in any browser — no server, no network, no setup.
(Double-click the file, or serve the folder with any static server.)

- **Type a word, press Enter** (or click Climb).
- Start with **any 3-letter word**. Each next word must be **exactly one
  letter longer** — 3 → 4 → 5 → 6 → 7 → 8.
- Each word must **start with the last letter** of the previous word.
  Example climb: `cat → tree → eagle → engine → emerald → downtown`
- Reach an **8-letter word to hit the summit** (+100 bonus), then keep
  climbing at 8 letters for endless bonus points.
- The **timer shrinks every rung** (30s → 12s). A wrong word, a word that
  is not in the dictionary, a repeated word, or a timeout costs **one of
  3 lives**.
- **Dead-end rule:** if no word of the next length starts with the letter
  you landed on, that rung is **free** — any word of that length works.
  No unfair losses.
- Score: word length × 10 + seconds left × 2, plus a streak bonus.
  **Hint (−25 pts)** reveals one valid word. Best score is saved in the
  browser (`localStorage`).

Controls: type + <kbd>Enter</kbd> to climb, <kbd>H</kbd> for a hint,
<kbd>R</kbd> to restart. The ladder, lives, timer, chain and score are
always on screen, and every mistake tells you exactly why it failed.

## The wordplay at its heart

Most word games ask you to *find* a word. This one asks you to *steer*:
the last letter of your word chooses the starting letter of the next one,
while the ladder forces the word to grow. So every answer is a small
gamble — a short, safe word keeps your options open, but a word ending
in `Q`, `X` or `Z` can paint you into a corner (saved by the free-rung
rule). Planning two rungs ahead beats fast typing.

## Files

- `index.html` — the whole game UI (inline CSS + UI script, no external assets)
- `game.js` — pure game logic (no DOM): state machine, scoring, timer, hints
- `words.js` — curated dictionary, ~2,800 common English words, lengths 3–8,
  with all 26 starting letters covered at every length
- `test.cjs` — 17 core-loop tests, run with `node test.cjs`

## Tests

```sh
node test.cjs   # 17 tests, all passing
```

The tests play a full climb to the summit from a clean state, exercise
every wrong-answer kind (wrong length, wrong starting letter, unknown
word, repeat), three timeouts ending the game, restart, hint cost, score
math, and the free-rung helper — plus wordlist sanity (exact lengths,
full a–z start coverage per length).

<sub>Entered on [make.fun](https://make.fun/?ref=y42a41xa&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>

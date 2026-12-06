# letter-alchemy

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/GuaiShoui/letter-alchemy/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/GuaiShoui/letter-alchemy/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Letter Alchemy** — brew words from a rack of seven letters in a wizard's cauldron. Pick tiles or type to spell a word (3–8 letters, from the built-in wordbook), press Enter to brew it, and watch it turn into points. The twist is the **chain**: a word that shares a letter with the last brewed word starts a chain worth +5, +10, +15… Every brewed letter fills the **potion meter**; a full meter is a +25 Golden Potion. Three rounds of 90 seconds, used tiles are replaced so the rack never runs dry, and the best brew and final rank (Apprentice → Grand Alchemist) are shown at the end.

## Run it

```sh
python3 -m http.server -d game
```

Then open http://localhost:8000 in a desktop browser. No install, no network — the whole game is static files under `game/`. Keyboard: type letters, Enter to brew, Backspace to undo, Esc to clear, ? for help. Mouse: click the tiles.

---

<sub>Entered on [make.fun](https://make.fun/?ref=1qwprxvn&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>

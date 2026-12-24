# Earth To Go

You are a very small UFO with a very big appetite. Eat the farm, then the town, then the skyline. A 3D browser game: three-minute rounds, four towns, five rival saucers. The design is in `GAME.md`.

Plain JavaScript modules, three.js and HTML/CSS. No build step: `game/` is the web build (about 8 MB).

## Commands
```bash
npm run dev                          # play on http://127.0.0.1:8080/ (?seed=5 for a fixed town)
node tests/playtest.mjs              # rule checks and bot rounds
node tests/smoke.mjs                 # the bot plays a round in Chromium through the real page
tools/verify.sh                      # all of it, plus the web build in build/web
node tools/balance.mjs 6 hungry      # growth curves over many bot rounds (add "solo" for the other mode)
node tools/bench.mjs firefox valley 144 60   # how evenly frames come in a real browser
node tools/shots.mjs port rush 5,60,170 gpu  # pictures of a bot round in build/look
node tools/cover.mjs shots           # the itch.io cover and store screenshots
node tools/models/build.mjs          # repack the models after changing tools/models/list.mjs or custom.mjs
```

## Layout
- `game/js/data.js` tuning and content, `world.js` town builder, `sim.js` rules, `ai.js` rivals, `bot.js` playtest bot: pure, run in Node.
- `game/js/scene.js`, `shaders.js`, `saucers.js`, `soup.js` drawing; `ui.js`, `input.js`, `audio.js`, `save.js`, `main.js` the page.
- `tools/models/` turns `art_sources/kenney` and coded models into `game/assets/models.bin` and `game/js/models.js`.

A green build of a `claude/*` branch merges itself, and `main` ships to itch.io (see `CLAUDE.md`).

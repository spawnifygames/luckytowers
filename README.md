# Lucky Towers — Voxel Brawler

A fan-made, browser-playable take on **Bloxd.io Lucky Towers**: you spawn on a tiny voxel pillar above a rising sea of lava, random loot drops straight into your hotbar every 3 seconds, and you build, bridge, shoot, bomb and bonk rival bots off their towers until only one player is left standing.

Everything runs offline from a single folder — no build step, no runtime dependencies. Solo play works straight from `file://`; online multiplayer with friends adds a tiny bundled Node room server (or serverless copy-paste WebRTC invite codes).

## How to play

Open **`index.html`** directly in a modern desktop browser (Chrome, Edge, Firefox, Safari):

```
file:///home/emils/Projects/lucky-towers/index.html
```

Pick a callsign, rival count (3–11), bot skill (Chill / Normal / Sweaty) and arena, then hit **ENTER THE TOWERS**. While in the menu you can watch the bots fight it out in an attract-mode background match.

### Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` | Move |
| Mouse | Look / aim |
| `Space` | Jump |
| Left click | Use the selected item (place block, swing sword, fire bow, throw bomb, eat, drink, cast gadget…) |
| Right click | Break the block you're looking at |
| `1`–`6` / mouse wheel | Swap hotbar slot |
| `M` | Mute / unmute |
| `Esc` | Pause (resume, restart, quit to menu) |

On the title screen desktop, click the game view to capture the mouse. When aiming at the edge of your tower or a placed bridge while holding a block, a **bridge assist** lets you place a block one cell ahead so you can walk out over the gap instead of having to pixel-hunt the far side.

## What's in the game

- **Lucky loot every 3s** — blocks, four tiers of swords, bows, potions (Speed, Jump, Chaos), apples and golden apples, Iron Armor, Respawn Totems, Bouncy Bombs, Moonstone Charges, Steal Balls **and** gadgets: Snowdash (forward dash + ram), Updraft (launch skyward) and the Floor Creator (instant 3×3 platform, or a 5×5 skirt when cast on solid ground). Your six-slot hotbar is shared with everything you pick up, so choose what to keep.
- **Real bot opponents** — bots loot and manage a six-slot hotbar, score reachable rivals and spread their targets, then path across the voxel arena: they bridge gaps cell by cell with their own blocks, leap single-cell gaps when out of blocks, pillar up to reach higher rivals, and circle/strike from angles that shove rivals toward ledges. They pick targets with line of sight, fire bows with ballistic lead, throw and detonate bombs/charges, steal items, drink potions, eat to heal and retreat, dodge incoming arrows and steal balls, scramble away from primed bombs, and recover from knock-ups with floor creators/updrafts/snowdash. They can absolutely win the match. Three skill levels (Chill / Normal / Sweaty) tune their damage, speed, reaction, aim spread, dodge chance, bridging aggression and think rate.
- **Bots that play like people** — each bot gets a random playstyle (rusher, sniper, builder, trickster or scrapper) that shapes how aggressively it pushes, how far it likes to fight from, how much it scouts chests, how wildly it strafes and how stubbornly it hunts. They don't see through walls: rivals are only noticed inside a wide view cone with clear line of sight (or heard up close, or when hit), and a bot keeps a short memory of where someone was last seen before walking over to investigate. Spotting a rival takes a beat of reaction time before the first swing or arrow, aim turns at human speed with style-dependent spread, and they don't insta-snap. Matches start with bots waking up at staggered moments — looking around, hopping and sizing up the arena — and idle bots scan, hop and patrol between towers instead of freezing. They also keep chasing rivals through bridges and props like anyone else, and read incoming projectiles before side-stepping.
- **Tower physics & knockback** — every hit has knockback and vertical launch; fall into the liquid or get bonked off your bridge and you're out (unless a **Respawn Totem** shatters and returns you to your pillar with 8 HP). Platforms cast with the Floor Creator crumble after 16 seconds, and endgame bombardments make camping on a bridge or the top of a tower a losing strategy.
- **Random events** cycling through the match:
  - **Supply Chest** — a golden platform rises in the middle; first to reach it gets top-tier loot.
  - **Double Loot** — drops every 1.5s for 15s.
  - **Jump Boost** — everyone jumps higher.
  - **Rising Lava** — the liquid climbs up the pillars for a while, then slowly recedes.
  - **Bombardment** — primed bombs rain onto every fighter's feet.
- **Anti-stall endgame** — if the arena goes quiet for ~25s, or the match reaches 100s, *the towers start collapsing*: escalating waves of heavy collapse shells (plus regular bombardments) rain down on the stragglers until someone falls, so matches always finish.
- **Three arenas (themes)** — **The OG** (stone towers, rising lava, orange dusk), **Frostbite** (ice spires, frozen depths, aurora night sky) and **Cosmic** (low-gravity glass towers, rising void, starfields).
- **Presentation** — first-person voxel hand/viewmodel per item, 3D pixel-art style blocks with custom generated textures, sky shaders, animated liquid, drifting particles, kill feed, health bars and nameplates over players, event banners, pause menu, spectating after elimination ("Watch the rest"), win / elimination / final-standings cards with confetti, and locally saved settings, stats and win streaks.
- **Polished graphics** — custom hand-rolled post-processing pipeline (HDR render target, half-resolution bloom, ACES tone mapping, colour grade, vignette, film grain and subtle chromatic aberration) on hardware WebGL, with automatic fallback to a lighter direct path on software GL. Force either path with `?quality=high` / `?quality=low` or `localStorage.setItem('luckyTowers.quality', 'high')`.
- **New sound engine** — all effects and themed ambience are synthesised in the browser with Web Audio: layered oscillators, filtered noise, a generated plate reverb and a soft compressor, with per-sound throttling, a persisted mute toggle (`M`) and online sound relay so you hear other players' actions.
- **Hand-crafted UI** — paper-and-ink / arcade inspired menus and HUD with the bundled Lilita One + Nunito fonts, custom map cards, stickers, segmented controls and animated overlays.

## Multiplayer

Three tabs on the title card: **Solo vs. bots**, **Host room**, **Join room**.

1. **Room codes (server)** — run the bundled zero-dependency Node server and share its address:
   ```bash
   node server.js            # default port 8080; or: PORT=9000 node server.js
   ```
   Open `http://<host>:8080/` (the server prints Local and LAN URLs), go to **Host room**, pick arena / bot fill / bot skill, press **OPEN A ROOM** and share the 4-letter code. Friends open the same URL, pick **Join room**, type the code and appear in the lobby. Up to 8 humans (host + 7 guests) plus bots up to 12 fighters total. The host starts the match, and everyone can request a rematch from the results card.
2. **Invite codes (no server, peer-to-peer)** — if the room server is unreachable (or from `file://`), the host falls back to a WebRTC data channel: press **Create invite code**, send the copy-paste string to a friend, paste their reply code back and connect. Guests can also use the **Got a peer-to-peer invite code?** box on the Join tab. Requires only a browser with WebRTC (no extra packages).
3. **How online play works** — the host runs the authoritative simulation; guests send their input and locally predict their own movement for responsive controls, while the host streams snapshots (~15 Hz) and targeted events (loot toasts, damage, deaths, feeds, sound cues). Blocks, projectiles, chests, events, hotbar/inventory changes, HP/armour and results stay in sync. If a guest disconnects mid-match, their fighter is eliminated; if the host leaves, guests return to the menu with a notice.
4. **Extra URL override** — `?server=ws://host:8080/ws` points a page at a room server on another origin/host.

## Files

```
index.html        page shell, menus, HUD and overlays
styles.css        all UI styling and animations
three.min.js      Three.js r152.2 (local UMD build)
fonts/            locally bundled display/body fonts
server.js         zero-dependency static file + WebSocket room relay server (Node)
game.js           the playable bundle (sources concatenated, classic IIFE)
src/              readable source files in load order:
  01-core.js        constants, items, loot tables, difficulty, themes, SoundEngine, save data
  02-render.js      renderer, PostFX pipeline, pixel-art textures, sky, liquid, particles
  03-scene.js       world voxel grid, arena/pillar generation, glass cages, lights, save/load
  04a-entities.js   entities, hotbar, loot rolls, starting kit, announcements
  04b-actions.js    placement/breaking, item use, projectiles, damage, deaths, chest
  05a-physics.js    movement/collision, effects, arrows/steal hits
  05b-bots.js       bot AI (perception/memory, playstyles, looting, building, bridging, combat, recovery)
  05c-sim.js        events, loot distribution, per-frame simulation
  06a-controls.js   input, hotbar UI, camera, first-person viewmodel, player control
  07-net.js         multiplayer: room host/join UI, WebSocket relay + WebRTC transports,
                    lobby, host-authoritative snapshots/events, client prediction
  06b-lifecycle.js  menus, match lifecycle, pause/results, spectating, render loop, boot
```

To rebuild the bundle after editing anything in `src/`:

```bash
{ cat src/01-core.js src/02-render.js src/03-scene.js src/04a-entities.js \
      src/04b-actions.js src/05a-physics.js src/05b-bots.js src/05c-sim.js \
      src/06a-controls.js src/07-net.js src/06b-lifecycle.js; printf '\n})();\n'; } > game.js
```

The room server is plain Node (no npm install): `server.js` serves the static folder and speaks a small hand-rolled WebSocket relay on `/ws` (rooms keyed by 4-letter codes, host relays messages between connected peers).

## Notes

- This is an unofficial fan project inspired by Bloxd.io's Lucky Towers mode; all code, art (procedurally generated), and audio (synthesised in-browser) are original to this folder.
- A desktop browser with WebGL and a mouse/keyboard is required.
- A small debug API is exposed as `window.__lucky` (used by automated tests), and runtime errors are collected in `window.__errors`.

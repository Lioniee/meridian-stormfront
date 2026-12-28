# the workflow behind MERIDIAN: Stormfront

if this helps you, please [star the repo](https://github.com/Lioniee/meridian-stormfront) before you grab it.

this game was made with Claude Code from one prompt. there are two versions below: the blank template, and the same prompt filled in with the choices this game ended up using.

## how to use it

1. open Claude Code in an empty folder, on a machine or cloud session with Node and a Chromium browser it can control. it needs the browser to take screenshots of its own work.
2. copy the template, fill in the brackets and paste it in. if you leave them blank, Claude picks for you. that's what happened here.
3. let it build, look at its own screenshots and fix what it sees. most of the quality comes from this loop.
4. play it yourself on a real graphics card and send back what feels wrong.

## the template

```text
# The task

**Two things matter more than anything else.**

**1. AAA VISUALS & FEEL.** Every frame must look and feel like a real studio game, not a basic WebGL demo. Real lighting, PBR materials, atmospheric depth, responsive camera, weighty physics.

**2. MAKE IT 1000x BETTER THAN THE REFERENCE.** Use [REFERENCE AAA GAME] as your benchmark. Push realism, detail, lighting, sound, and game feel as far as Three.js + WebGL can go.

Build a fully playable 3D [GAME GENRE & SETTING] game in Three.js that runs smoothly in the browser.

# Gameplay & Core Features
- **Camera & Feel:** [e.g., first-person / third-person chase camera with subtle bob, recoil, FOV kick, smooth damping].
- **Controls:** [WASD / mouse aim / click to shoot / shift to sprint / etc.] with pointer lock and clean sensitivity.
- **Core Loop:** [Exact objective, enemy AI / obstacles, scoring, win & game-over states, instant restart].
- **World & Set Pieces:** [3–4 distinct landmarks, weather/lighting, interactive elements].
- **Game Juice:** [Physics engine e.g. Jolt/Rapier or custom ballistics, particles, muzzle flash/sparks, procedural Web Audio SFX, clean minimal HUD].

# What must work
- Runs in a single Vite + Three.js web app at 60 fps on desktop, 1920x1080 and smaller viewports, zero console errors.
- Full title screen → playable game → pause/restart → victory/game-over flow.
- Readable on a 400 px wide phone preview (for clips/trailers).

# How to work
- You get this once. Nobody will send notes or answer questions. Decide everything yourself and keep iterating until it feels genuinely playable and impressive.
- Build the hero models, terrain, and custom shaders in code. CC0/CC-BY textures or HDRIs are allowed if listed in `CREDITS.md`. No AI image/video generators.
- Launch the game locally, capture screenshots and short gameplay clips of every state (title, active gameplay, action/effects, HUD, game over), compare them against real screenshots of [REFERENCE AAA GAME], and fix any clipping, floating geometry, broken physics, or flat lighting before finishing.
```

## what the brackets became for this game

```text
REFERENCE AAA GAME: Ace Combat 7
GAME GENRE & SETTING: third-person jet combat over a volcanic island chain

Camera & Feel: third-person chase camera with smooth damping, bank, shake, afterburner FOV kick and an optional nose view.
Controls: mouse steers, left click cannon, right click missile, Shift afterburner, S air brake, A/D roll, X flares, Tab next target, V nose view, Esc pause. Pointer lock, with a sensitivity slider.
Core Loop: clear two waves of fighters, destroy an island fortress, then bring down a giant flying warship by breaking its four reactors and its core. Score, rank, checkpoints, game over, victory, instant restart.
World & Set Pieces: active volcano, sea canyon with rock arches to fly under, fortress with radar, missile sites and destroyers, and a storm that rolls in for the boss.
Game Juice: custom flight model and ballistics, homing missiles, flares, smoke trails, explosions, burning wrecks, all sound and music made with Web Audio, minimal HUD.
```

## the steps Claude followed

1. **renderer first.** sky, fog, clouds, water and terrain share the same sun and weather values, so everything matches.
2. **models in code.** the jets, ships and boss are built from curves and simple shapes, with panel lines and wear added by a shader.
3. **the game on top.** flight, enemies, weapons, mission, HUD, menus and sound.
4. **screenshot every landmark and state,** list what looks wrong, fix it, and shoot again.
5. **write an autopilot that plays the whole mission.** it found a crash at the boss core and a scoring exploit that screenshots could never show.
6. **test with real mouse and keyboard input,** from the title screen to pause, retry and victory.
7. **isolate strange visuals one part at a time.** white blocks around the flares turned out to be a single shader value being blended when it shouldn't be.

the short engine-start intro came later and is the one part not made in code: an AI video of an invented pilot, made from a character sheet. if you add one, take "No AI image/video generators" out of the prompt.

## two lines worth adding to your prompt

these weren't in the original prompt, but they made the biggest difference:

```text
- Write an autopilot that plays the full game from start to victory several times. Fix every crash, dead end and unfair difficulty spike it finds.
- Test the menus and controls with real mouse and keyboard events, and tell me plainly what you could not verify.
```

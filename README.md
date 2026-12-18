# TOKYO DRIFT — Spring Edition

[Play in your browser](https://tokyo-drift-rho.vercel.app/)

Drive five sports cars around a pedestrian-free interpretation of Tokyo. The 5.61 km road network connects commercial streets, a shrine, a cherry-lined canal, residential hills, a parking area and a curved tunnel. Start in the afternoon and switch to golden hour or rainy night. The underground garage is a separate selection scene.

## Run locally

Download index.html and open it in a recent desktop Chrome or Edge with hardware acceleration. The file contains all five models, the sky data and the game code. It works offline. Press a driving key to start audio.

To edit the game, clone this repository and use Node.js and npm (tested on Node 26). Run these commands from the repository root.

~~~sh
cd Source
npm ci
npm start
~~~

Open http://127.0.0.1:4173/. Run npm run build from Source to regenerate the root index.html. The static production deployment serves this single file at the site root.

## Starting a drive

The loading screen opens the garage when the cars and renderer are ready. Use the arrows or A / D to browse cars and press Enter or Next. Pick Performance (73% render scale), Balanced (adaptive, initially 100%) or High (135%). Press Escape or Change car to go back. Select Start driving or press Enter to enter the city. The in-game garage remains a direct car switch.

## Controls

| Key | Action |
| --- | --- |
| W / S or up / down | Accelerate, brake, hold to reverse |
| A / D or left / right | Steer |
| Space | Handbrake |
| C / B | Cycle chase, cockpit, hood, orbit and cinematic views / hold to look back |
| Drag / scroll | Orbit / zoom |
| G, then left or right, Enter | Select a car and return to the street |
| M, then 1–8 | Map and starting points |
| T | Change time and weather |
| L / R | Slow-motion replay / recover |
| H / P | Hide interface / save photo |
| Q / V / F | Quality / mute / fullscreen |
| Escape | Pause or resume |

## Technology and performance

Three.js 0.187, WebGPU, Three Shading Language, Web Audio and a 120 Hz vehicle simulation. Blender and Python were used to create the original assets. The editable browser source includes the procedural city, shaders, physics and five GLBs. The build uses esbuild.

The Spring Edition build before the startup menu update averaged **83.9 fps** over ten short, fixed 1920 × 1080 WebGPU driving runs in accelerated headless Chromium on an NVIDIA RTX 3050 Laptop GPU. Individual run averages ranged from 64.1 to 107.8 fps. This previous benchmark excludes load time and does not guarantee a steady frame rate.

## Limitations and credits

WebGL 2 fallback is available on compatible devices. Append ?webgl to request it. Initial download is about 25 MB. Shader compilation may delay startup. Mobile performance is unverified. The city and vehicle handling are artistic interpretations, with shared cockpit parts and approximate lighting and collisions.

Three.js is distributed under the [MIT license](THIRD-PARTY-NOTICES.txt). The game uses custom models, procedural textures and synthesized audio. No reference photographs or external recordings are distributed. Vehicle names, manufacturer marks and sponsor logos belong to their respective owners. This independent project is unaffiliated with those brands. No third-party trademark or livery rights are granted.

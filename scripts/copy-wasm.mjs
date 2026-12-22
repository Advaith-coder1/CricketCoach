// Serve MediaPipe's WebAssembly from our own site instead of a third-party CDN.
import { cp, mkdir } from 'node:fs/promises';
const from = 'node_modules/@mediapipe/tasks-vision/wasm', to = 'public/mediapipe';
await mkdir(to, { recursive: true });
for (const f of ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) await cp(`${from}/${f}`, `${to}/${f}`);

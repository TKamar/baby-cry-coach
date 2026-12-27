// Downloads the MediaPipe model files the stage 0 lab needs, checks each against a pinned
// SHA-256, and copies the WASM runtime from node_modules. Run once: `npm run lab:assets`.
// Everything goes to lab/public/mediapipe/, which is git-ignored and never deployed.
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const out = path.join(root, 'lab', 'public', 'mediapipe')
const BASE = 'https://storage.googleapis.com/mediapipe-models'

/** Versioned paths (`/1/`), so a new upstream "latest" cannot change what the lab measures. */
const MODELS = [
  { file: 'face_landmarker.task', url: `${BASE}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`, sha256: '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff' },
  { file: 'hand_landmarker.task', url: `${BASE}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`, sha256: 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1' },
  { file: 'pose_landmarker_lite.task', url: `${BASE}/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`, sha256: '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a' },
  { file: 'pose_landmarker_full.task', url: `${BASE}/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task`, sha256: '5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1' },
  { file: 'yamnet.tflite', url: `${BASE}/audio_classifier/yamnet/float32/1/yamnet.tflite`, sha256: '4d8b4a53282dc83ef04e3e7dbc4fbc98082e34e44ed798e16c3a0cdd4c584faf' },
]

/** The WASM runtimes ship with the installed packages, so they always match the JS API. */
const WASM = [
  { from: 'node_modules/@mediapipe/tasks-vision/wasm', to: 'wasm-vision', prefix: 'vision_' },
  { from: 'node_modules/@mediapipe/tasks-audio/wasm', to: 'wasm-audio', prefix: 'audio_' },
]

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

async function readIfPresent(file) {
  try {
    return await readFile(file)
  } catch {
    return null
  }
}

let failed = false
await mkdir(path.join(out, 'models'), { recursive: true })

for (const model of MODELS) {
  const target = path.join(out, 'models', model.file)
  const existing = await readIfPresent(target)
  if (existing && model.sha256 && sha256(existing) === model.sha256) {
    console.log(`ok      ${model.file} (already here)`)
    continue
  }
  const response = await fetch(model.url)
  if (!response.ok) {
    console.error(`FAILED  ${model.file}: HTTP ${response.status}`)
    failed = true
    continue
  }
  const bytes = Buffer.from(await response.arrayBuffer())
  const hash = sha256(bytes)
  if (!model.sha256) {
    console.error(`PIN     ${model.file}: sha256 '${hash}' (not saved until pinned in scripts/lab-assets.mjs)`)
    failed = true
  } else if (hash !== model.sha256) {
    console.error(`FAILED  ${model.file}: sha256 ${hash} does not match the pinned ${model.sha256}`)
    failed = true
  } else {
    await writeFile(target, bytes)
    console.log(`ok      ${model.file} (${(bytes.length / 2 ** 20).toFixed(1)} MB, verified)`)
  }
}

for (const { from, to, prefix } of WASM) {
  const source = path.join(root, from)
  const target = path.join(out, to)
  await mkdir(target, { recursive: true })
  const files = (await readdir(source)).filter((name) => name.startsWith(prefix))
  for (const name of files) await copyFile(path.join(source, name), path.join(target, name))
  console.log(`ok      ${to}/ (${files.length} files from ${from})`)
}

if (failed) {
  console.error('\nSome model files are missing or unverified (see above).')
  process.exit(1)
}

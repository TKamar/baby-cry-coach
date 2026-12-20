// Runs the Vitest CLI with an upper-case Windows drive letter.
//
// When the working directory is `c:\…` (VS Code often opens folders that way), Vitest
// starts its test workers from the lower-case path, while test files import `vitest`
// from the real path `C:\…`. Node loads the two as separate modules, so the runner the
// worker sets up is not the one `describe` sees, and every test file fails with
// "Cannot read properties of undefined (reading 'config')".
// Normalising the drive letter before Vitest loads keeps a single copy. No-op elsewhere.
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase())
process.chdir(cwd)
await import(pathToFileURL(path.join(cwd, 'node_modules', 'vitest', 'vitest.mjs')).href)

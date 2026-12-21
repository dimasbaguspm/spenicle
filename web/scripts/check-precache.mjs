import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const sw = await readFile(join(dist, 'sw.js'), 'utf8')
const urls = [...sw.matchAll(/["']?url["']?\s*:\s*["']([^"']+)["']/g)].map((match) => match[1])
const files = [...new Set(urls)].filter((url) => !url.startsWith('/api/'))

const offenders = files.filter((file) => {
  const path = file.replace(/^\//, '')

  if (path.startsWith('palettes/') && !path.startsWith('palettes/spenicle/')) {
    return true
  }

  return path.endsWith('.woff2') && !/(?:^|\/)(?:inter|jetbrains-mono)-latin-/.test(path)
})

if (offenders.length > 0) {
  process.stderr.write(`Precache contains non-default assets:\n${offenders.join('\n')}\n`)
  process.exit(1)
}

const sizes = await Promise.all(
  files.map(async (file) => {
    const info = await stat(join(dist, file.replace(/^\//, ''))).catch(() => null)

    return info?.size ?? 0
  }),
)
const bytes = sizes.reduce((total, size) => total + size, 0)

const budget = 4 * 1024 * 1024
if (bytes > budget) {
  process.stderr.write(
    `Precache is ${(bytes / 1024 / 1024).toFixed(2)} MiB, over ${budget / 1024 / 1024} MiB\n`,
  )
  process.exit(1)
}

process.stdout.write(`precache: ${files.length} files, ${(bytes / 1024 / 1024).toFixed(2)} MiB\n`)

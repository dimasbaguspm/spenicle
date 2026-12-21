import { readdir, readFile } from 'node:fs/promises'
import { extname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../src/', import.meta.url))
const maxLines = 300
const ignored = [/(?:^|\/)generated\.ts$/, /(?:^|\/)locales\//, /\.test\.[jt]sx?$/]

async function filesIn(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = join(dir, entry.name)

      if (entry.isDirectory()) {
        return filesIn(path)
      }

      return ['.ts', '.tsx'].includes(extname(entry.name)) ? [path] : []
    }),
  )

  return nested.flat()
}

const offenders = (
  await Promise.all(
    (await filesIn(root)).map(async (path) => {
      const rel = relative(root, path).replaceAll('\\', '/')

      if (ignored.some((pattern) => pattern.test(rel))) {
        return null
      }

      const lines = (await readFile(path, 'utf8')).split('\n').length

      return lines > maxLines ? `${rel} (${String(lines)} lines)` : null
    }),
  )
).filter((row) => row !== null)

if (offenders.length > 0) {
  process.stderr.write(`Files over ${String(maxLines)} lines:\n${offenders.join('\n')}\n`)
  process.exit(1)
}

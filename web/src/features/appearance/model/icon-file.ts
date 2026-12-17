const acceptedTypes = new Set(['image/png', 'image/webp', 'image/svg+xml', 'image/gif'])
const maxIconBytes = 256 * 1024

export function iconFileProblem(file: File): 'types' | 'size' | undefined {
  const byExtension = /\.(png|webp|svg|gif)$/i.test(file.name)

  if (!acceptedTypes.has(file.type) && !byExtension) {
    return 'types'
  }

  if (file.size > maxIconBytes) {
    return 'size'
  }

  return undefined
}

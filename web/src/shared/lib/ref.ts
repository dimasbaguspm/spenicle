export const REF_PREFIX_LENGTH = 8

export function shortRef(ref: string): string {
  return ref.slice(0, REF_PREFIX_LENGTH)
}

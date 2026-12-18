import { storageKeys } from '@/shared/constant/storage'

/** A cosmetic memory of the owner's name for the signed-out greeting; never a credential. */
export function rememberOwnerName(name: string): void {
  const trimmed = name.trim()

  if (trimmed === '') {
    return
  }

  try {
    window.localStorage.setItem(storageKeys.ownerName, trimmed)
  } catch {
    /* storage is optional */
  }
}

export function rememberedOwnerName(): string {
  try {
    return (window.localStorage.getItem(storageKeys.ownerName) ?? '').trim()
  } catch {
    return ''
  }
}

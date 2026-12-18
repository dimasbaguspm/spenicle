/** True when the app is running from an installed home-screen or desktop shortcut. */
export function isInstalledApp(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false
  }

  const legacy = (navigator as Navigator & { standalone?: boolean }).standalone === true
  const media =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches

  return legacy || media
}

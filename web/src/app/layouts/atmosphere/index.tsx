/**
 * One fixed, non-interactive layer behind the shell. The selected palette supplies the
 * pattern, glow and motion; content always sits above it on its own stacking layer.
 */
export function ShellAtmosphere() {
  return <div aria-hidden="true" className="shell-atmosphere" />
}

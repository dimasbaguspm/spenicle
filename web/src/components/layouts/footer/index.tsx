import { Brand } from '@/components/layouts/brand'
import { ThemeToggle } from '@/components/layouts/theme-toggle'
import { Version } from '@/components/layouts/version'
import { buttonStyles } from '@/components/primitives/button'
import { Text } from '@/components/primitives/text'
import { cn } from '@/lib/cn'

const sourceURL = 'https://github.com/dimasbaguspm/spenicle'

/** The product in three words: what comes in, what is kept, and what it tells you. */
const slogan = 'Capture. Keep. Know.'

/** lucide dropped the brand marks, so the one logo this app shows is its path. */
function GithubMark() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 fill-current">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  )
}

/**
 * One footer for both shells: the wordmark, the one sentence about what this is, the build, and the
 * theme control. The signed-in shell hides it below `lg`, where the thumb bar already owns the
 * bottom of the screen; the signed-out shell always shows it, because there is nothing else there.
 *
 * `source` adds the repository link, which the signed-out shell shows and the signed-in one does
 * not: a person deciding whether to sign in cares that this is open source, and a person posting a
 * coffee does not.
 */
export function ShellFooter({
  width = 'max-w-[96rem]',
  className,
  source = false,
}: {
  width?: string | undefined
  className?: string | undefined
  source?: boolean | undefined
}) {
  return (
    <footer className={cn('border-border/60 border-t', className)}>
      <div
        className={cn(
          'mx-auto flex w-full flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-8',
          width,
        )}
      >
        <div className="flex items-center gap-3">
          <Brand size="sm" />
          <Text as="span" tone="caption" className="text-text-faint">
            {slogan}
          </Text>
        </div>
        <div className="flex items-center gap-3">
          {source ? (
            <a
              href={sourceURL}
              target="_blank"
              rel="noreferrer noopener"
              className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }), 'px-2')}
            >
              <GithubMark />
              <Text as="span" tone="caption" className="text-text-muted">
                GitHub
              </Text>
            </a>
          ) : null}
          <Version />
          <ThemeToggle />
        </div>
      </div>
    </footer>
  )
}

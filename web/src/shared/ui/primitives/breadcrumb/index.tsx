import { Link } from '@tanstack/react-router'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'

type Crumb = {
  label: string
  to?: string | undefined
}

type TrailItem = Crumb | { ellipsis: true; hidden: readonly Crumb[] }

/** A long trail keeps its first and last two stops and folds the middle into one ellipsis. */
function trailOf(items: readonly Crumb[]): TrailItem[] {
  if (items.length <= 4) {
    return [...items]
  }

  return [items[0] as Crumb, { ellipsis: true, hidden: items.slice(1, -2) }, ...items.slice(-2)]
}

/**
 * Where a screen sits, instead of an eyebrow saying it twice. A crumb without a `to` is the page
 * being read and never a link; every ancestor carries its `to`, including a detail page's final
 * list crumb, whose own title stands in for the missing current crumb.
 *
 * Five stops or more would push the page name off a phone, so the middle folds into an ellipsis
 * that still names the hidden stops for a screen reader.
 */
export function Breadcrumb({ items }: { items: readonly Crumb[] }) {
  const { t } = useTranslation()
  const trail = trailOf(items)

  return (
    <nav aria-label={t('common.breadcrumb')}>
      <ol className="text-text-faint flex flex-wrap items-center gap-2 text-[0.6875rem] tracking-[0.14em] uppercase">
        {trail.map((item, index) => (
          <Fragment key={`${'ellipsis' in item ? 'ellipsis' : item.label}-${String(index)}`}>
            {index === 0 ? null : (
              <li aria-hidden="true" className="text-border-strong">
                /
              </li>
            )}
            {'ellipsis' in item ? (
              <li className="text-text-muted">
                <span aria-hidden="true">…</span>
                <span className="sr-only">
                  {item.hidden.map((crumb) => crumb.label).join(', ')}
                </span>
              </li>
            ) : (
              <li>
                {item.to === undefined ? (
                  <span aria-current="page" className="text-text-muted">
                    {item.label}
                  </span>
                ) : (
                  <Link
                    to={item.to}
                    activeOptions={{ exact: true }}
                    className="hover:text-text transition-colors"
                  >
                    {item.label}
                  </Link>
                )}
              </li>
            )}
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}

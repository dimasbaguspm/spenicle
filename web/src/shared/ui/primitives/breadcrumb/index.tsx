import { Link } from '@tanstack/react-router'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'

type Crumb = {
  label: string
  to?: string | undefined
}

/**
 * Where a screen sits, instead of an eyebrow saying it twice. A crumb without a `to` is the page
 * being read and never a link; every ancestor carries its `to`, including a detail page's final
 * list crumb, whose own title stands in for the missing current crumb.
 */
export function Breadcrumb({ items }: { items: readonly Crumb[] }) {
  const { t } = useTranslation()

  return (
    <nav aria-label={t('common.breadcrumb')}>
      <ol className="text-text-faint flex flex-wrap items-center gap-2 text-[0.6875rem] tracking-[0.14em] uppercase">
        {items.map((item, index) => (
          <Fragment key={`${item.label}-${String(index)}`}>
            {index === 0 ? null : (
              <li aria-hidden="true" className="text-border-strong">
                /
              </li>
            )}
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
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}

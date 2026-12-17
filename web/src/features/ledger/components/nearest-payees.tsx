import { useState } from 'react'
import { MapPin, Navigation } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Payee } from '@/shared/api/types'
import { Button } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'
import { distanceLabel, distanceMetres, nearest, pointOf, type Point } from '@/shared/lib/geo'

/** The radius that means "you are here": a shop, a counter, the other side of a food court. */
const DOORSTEP = 150

type Fix = { at: Point; places: Payee[]; tried: boolean; failure: string | undefined }

const pointOfPayee = (payee: Payee): Point => ({
  latE6: payee.lat_e6 ?? 0,
  lngE6: payee.lng_e6 ?? 0,
})

/**
 * The payees near this person, offered as one tap. It is a suggestion and nothing else: nothing is
 * filled until a chip is tapped, the permission is asked only when the button is pressed, and a
 * device that refuses says so once instead of asking every time.
 *
 * A payee's place is written by a person standing in it (the payee form's own button), never guessed
 * from where an entry happened to be typed — so this list is a memory of places, not of habits.
 */
export function NearestPayees({
  payees,
  selected,
  onPick,
}: {
  payees: readonly Payee[]
  /** the ref already chosen, so the strip can say which one it was */
  selected: string
  onPick: (ref: string) => void
}) {
  const { t } = useTranslation()
  const [fix, setFix] = useState<Fix>()

  const placed = payees.flatMap((payee) =>
    payee.lat_e6 === undefined || payee.lng_e6 === undefined
      ? []
      : [{ payee, at: { latE6: payee.lat_e6, lngE6: payee.lng_e6 } }],
  )

  if (placed.length === 0) {
    return null
  }

  const locate = () => {
    if (typeof navigator === 'undefined' || navigator.geolocation === undefined) {
      setFix({ at: { latE6: 0, lngE6: 0 }, places: [], tried: true, failure: 'no-place' })

      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const at = pointOf(position)

        if (at === undefined) {
          setFix({ at: { latE6: 0, lngE6: 0 }, places: [], tried: true, failure: 'no-place' })

          return
        }

        const byRef = new Map(placed.map(({ payee }) => [payee.ref, payee]))

        setFix({
          at,
          places: nearest(
            placed.map(({ payee, at: point }) => ({
              ref: payee.ref,
              latE6: point.latE6,
              lngE6: point.lngE6,
            })),
            at,
            DOORSTEP,
          ).flatMap((place) => byRef.get(place.ref) ?? []),
          tried: true,
          failure: undefined,
        })
      },
      (error) => {
        setFix({
          at: { latE6: 0, lngE6: 0 },
          places: [],
          tried: true,
          failure: error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable',
        })
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 },
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button tone="quiet" size="sm" onClick={locate}>
          <Navigation className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
          {t('entry.intake.nearMe')}
        </Button>

        {fix?.failure === 'denied' ? (
          <Text as="span" tone="caption" className="text-text-faint">
            {t('entry.intake.denied')}
          </Text>
        ) : fix?.failure === 'unavailable' ? (
          <Text as="span" tone="caption" className="text-text-faint">
            {t('entry.intake.unavailable')}
          </Text>
        ) : fix?.tried === true && fix.places.length === 0 ? (
          <Text as="span" tone="caption" className="text-text-faint">
            {t('entry.intake.nothingNear', { distance: distanceLabel(DOORSTEP) })}
          </Text>
        ) : null}
      </div>

      {fix === undefined || fix.places.length === 0 ? null : (
        <div className="flex flex-wrap gap-2">
          {fix.places.map((payee) => (
            <button
              key={payee.ref}
              type="button"
              onClick={() => {
                onPick(payee.ref)
              }}
              className="border-border bg-surface text-text hover:border-accent focus-visible:ring-accent/40 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors focus-visible:ring-2 focus-visible:outline-none data-[chosen]:border-accent data-[chosen]:text-accent"
              data-chosen={payee.ref === selected ? '' : undefined}
              aria-pressed={payee.ref === selected}
            >
              <MapPin className="size-3" aria-hidden="true" strokeWidth={1.75} />
              {payee.name}
              <span className="text-text-faint">
                {distanceLabel(distanceMetres(fix.at, pointOfPayee(payee)))}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

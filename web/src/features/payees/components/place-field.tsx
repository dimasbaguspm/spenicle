import { Navigation, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'
import { useFormProvider } from '@/shared/ui/primitives/form/use-form-provider'
import { pointOf } from '@/shared/lib/geo'

import type { PayeeFormValues } from '../model/schema'

/**
 * Where a payee is. The button is pressed while standing in the place — that is the whole rule: a
 * location is a fact a person confirms, never a guess from where an entry was typed or where a phone
 * happened to be. Once saved, an entry form suggests this payee when the person is nearby, and that
 * suggestion is one tap away from filling the account and the category the payee already defaults to.
 */
export function PlaceField() {
  const { t } = useTranslation()
  const form = useFormProvider<PayeeFormValues>()
  const latE6 = form.watch('latE6')
  const lngE6 = form.watch('lngE6')
  const placed = latE6 !== undefined && lngE6 !== undefined

  const save = () => {
    if (typeof navigator === 'undefined' || navigator.geolocation === undefined) {
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const at = pointOf(position)

        if (at === undefined) {
          return
        }

        form.setValue('latE6', at.latE6, { shouldDirty: true })
        form.setValue('lngE6', at.lngE6, { shouldDirty: true })
      },
      () => {
        /* a refusal leaves the field as it was: the payee is worth saving without a place */
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
    )
  }

  return (
    <div className="border-border space-y-2 rounded-md border p-3">
      <Text as="p" tone="caption" className="text-text-faint">
        {placed
          ? t('payee.place.saved', {
              lat: (latE6 / 1e6).toFixed(5),
              lng: (lngE6 / 1e6).toFixed(5),
            })
          : t('payee.place.empty')}
      </Text>

      <div className="flex flex-wrap gap-2">
        <Button type="button" tone="quiet" size="sm" onClick={save}>
          <Navigation className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
          {placed ? t('payee.place.move') : t('payee.place.save')}
        </Button>

        {placed ? (
          <Button
            type="button"
            tone="ghost"
            size="sm"
            onClick={() => {
              form.setValue('latE6', undefined, { shouldDirty: true })
              form.setValue('lngE6', undefined, { shouldDirty: true })
            }}
          >
            <X className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
            {t('payee.place.forget')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}

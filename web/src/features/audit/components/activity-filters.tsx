import { useTranslation } from 'react-i18next'

import { DateRangePickerField, SelectField } from '@/shared/ui/primitives/form'

import {
  activityActions,
  activityActors,
  activityKinds,
  type ActivitySearch,
} from '../model/search'

const kindLabels: Record<(typeof activityKinds)[number], string> = {
  ledger_entry: 'settings.activity.kinds.entry',
  account: 'settings.activity.kinds.account',
  payee: 'settings.activity.kinds.payee',
  categorization_rule: 'settings.activity.kinds.rule',
  budget: 'settings.activity.kinds.budget',
  recurring_rule: 'settings.activity.kinds.recurring',
  capture: 'settings.activity.kinds.capture',
  api_token: 'settings.activity.kinds.token',
  setting: 'settings.activity.kinds.setting',
  system: 'settings.activity.kinds.system',
}

const actionLabels: Record<(typeof activityActions)[number], string> = {
  create: 'settings.activity.actions.create',
  update: 'settings.activity.actions.update',
  reverse: 'settings.activity.actions.reverse',
  approve: 'settings.activity.actions.approve',
  reject: 'settings.activity.actions.reject',
  revoke: 'settings.activity.actions.revoke',
  reconcile: 'settings.activity.actions.reconcile',
  unreconcile: 'settings.activity.actions.unreconcile',
  start: 'settings.activity.actions.start',
}

const actorLabels: Record<(typeof activityActors)[number], string> = {
  user: 'settings.activity.actors.you',
  worker: 'settings.activity.actors.worker',
}

/** The drawer body: when, what kind of thing, what action and who did it. */
export function ActivityFilterFields() {
  const { t } = useTranslation()

  return (
    <div className="grid gap-4">
      <DateRangePickerField<ActivitySearch> from="from" to="to" label={t('entry.filters.when')} />
      <SelectField<ActivitySearch>
        name="kind"
        label={t('settings.activity.kindsLabel')}
        placeholder={t('settings.activity.allKinds')}
        options={activityKinds.map((value) => ({
          value,
          label: t(kindLabels[value] as never),
        }))}
      />
      <SelectField<ActivitySearch>
        name="action"
        label={t('settings.activity.actionsLabel')}
        placeholder={t('settings.activity.allActions')}
        options={activityActions.map((value) => ({
          value,
          label: t(actionLabels[value] as never),
        }))}
      />
      <SelectField<ActivitySearch>
        name="actor"
        label={t('settings.activity.actorLabel')}
        placeholder={t('settings.activity.anyone')}
        options={activityActors.map((value) => ({
          value,
          label: t(actorLabels[value] as never),
        }))}
      />
    </div>
  )
}

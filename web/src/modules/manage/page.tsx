import { tours } from '@/lib/tour'

/** The hub: everything a person keeps, and the queues the worker fills. */
export const managePage = {
  items: [{ label: 'Manage' }] as const,
  title: 'Everything you keep',
  subtitle: 'Accounts, categories, payees, the queues the worker fills, and the devices signed in.',
}

/** The rates screen lives under manage: the sheet, one row per pair, for the day picked. */
export const ratesPage = {
  tour: tours.rates,
  items: [{ label: 'Manage', to: '/manage' }, { label: 'Rates' }] as const,
  title: 'What a currency is worth',
  subtitle: 'The stored ECB sheet, one row per pair, for the day you pick.',
}

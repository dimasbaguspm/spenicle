import {
  Bell,
  Coins,
  Database,
  Compass,
  FileDown,
  FileUp,
  History,
  Inbox,
  KeyRound,
  Languages,
  ListChecks,
  LockKeyhole,
  Mail,
  Palette,
  PiggyBank,
  Repeat,
  Plug,
  Tags,
  Type,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

type ManagePath =
  | '/manage/accounts'
  | '/manage/categories'
  | '/manage/payees'
  | '/manage/budgets'
  | '/manage/rates'
  | '/manage/recurring'
  | '/manage/rules'
  | '/manage/captures'
  | '/manage/integrations'
  | '/manage/mail'
  | '/manage/imports'
  | '/manage/exports'
  | '/manage/access'
  | '/manage/password'
  | '/manage/appearance'
  | '/manage/language'
  | '/manage/font'
  | '/manage/notifications'
  | '/manage/activity'
  | '/manage/databases'
  | '/welcome'

type ManageLabelKey =
  | 'manage.items.accounts'
  | 'manage.items.categories'
  | 'manage.items.payees'
  | 'manage.items.budgets'
  | 'manage.items.rates'
  | 'manage.items.recurring'
  | 'manage.items.rules'
  | 'manage.items.captures'
  | 'manage.items.integrations'
  | 'manage.items.mail'
  | 'manage.items.imports'
  | 'manage.items.exports'
  | 'manage.items.access'
  | 'manage.items.password'
  | 'manage.items.appearance'
  | 'manage.items.language'
  | 'manage.items.font'
  | 'manage.items.notifications'
  | 'manage.items.activity'
  | 'manage.items.databases'
  | 'onboarding.replay'

type ManageCaptionKey =
  | 'manage.items.accountsCaption'
  | 'manage.items.categoriesCaption'
  | 'manage.items.payeesCaption'
  | 'manage.items.budgetsCaption'
  | 'manage.items.ratesCaption'
  | 'manage.items.recurringCaption'
  | 'manage.items.rulesCaption'
  | 'manage.items.capturesCaption'
  | 'manage.items.integrationsCaption'
  | 'manage.items.mailCaption'
  | 'manage.items.importsCaption'
  | 'manage.items.exportsCaption'
  | 'manage.items.accessCaption'
  | 'manage.items.passwordCaption'
  | 'manage.items.appearanceCaption'
  | 'manage.items.languageCaption'
  | 'manage.items.fontCaption'
  | 'manage.items.notificationsCaption'
  | 'manage.items.activityCaption'
  | 'manage.items.databasesCaption'
  | 'onboarding.replayCaption'

type ManageGroupKey =
  | 'manage.groups.money'
  | 'manage.groups.routine'
  | 'manage.groups.inbox'
  | 'manage.groups.security'
  | 'manage.groups.device'
  | 'manage.groups.instance'

export type ManageItem = {
  to: ManagePath
  labelKey: ManageLabelKey
  captionKey: ManageCaptionKey
  Icon: LucideIcon
}

export type ManageGroup = {
  key: string
  labelKey: ManageGroupKey
  items: readonly ManageItem[]
}

/**
 * What lives under Manage, in the order the hub shows it. Every item carries its own icon: the
 * icon is the quickest way to tell two similar rows apart on a phone.
 */
export const manageGroups: readonly ManageGroup[] = [
  {
    key: 'money',
    labelKey: 'manage.groups.money',
    items: [
      {
        to: '/manage/accounts',
        labelKey: 'manage.items.accounts',
        captionKey: 'manage.items.accountsCaption',
        Icon: Wallet,
      },
      {
        to: '/manage/categories',
        labelKey: 'manage.items.categories',
        captionKey: 'manage.items.categoriesCaption',
        Icon: Tags,
      },
      {
        to: '/manage/payees',
        labelKey: 'manage.items.payees',
        captionKey: 'manage.items.payeesCaption',
        Icon: Users,
      },
      {
        to: '/manage/budgets',
        labelKey: 'manage.items.budgets',
        captionKey: 'manage.items.budgetsCaption',
        Icon: PiggyBank,
      },
      {
        to: '/manage/rates',
        labelKey: 'manage.items.rates',
        captionKey: 'manage.items.ratesCaption',
        Icon: Coins,
      },
    ],
  },
  {
    key: 'routine',
    labelKey: 'manage.groups.routine',
    items: [
      {
        to: '/manage/recurring',
        labelKey: 'manage.items.recurring',
        captionKey: 'manage.items.recurringCaption',
        Icon: Repeat,
      },
      {
        to: '/manage/rules',
        labelKey: 'manage.items.rules',
        captionKey: 'manage.items.rulesCaption',
        Icon: ListChecks,
      },
    ],
  },
  {
    key: 'inbox',
    labelKey: 'manage.groups.inbox',
    items: [
      {
        to: '/manage/captures',
        labelKey: 'manage.items.captures',
        captionKey: 'manage.items.capturesCaption',
        Icon: Inbox,
      },
      {
        to: '/manage/mail',
        labelKey: 'manage.items.mail',
        captionKey: 'manage.items.mailCaption',
        Icon: Mail,
      },
      {
        to: '/manage/imports',
        labelKey: 'manage.items.imports',
        captionKey: 'manage.items.importsCaption',
        Icon: FileUp,
      },
      {
        to: '/manage/exports',
        labelKey: 'manage.items.exports',
        captionKey: 'manage.items.exportsCaption',
        Icon: FileDown,
      },
    ],
  },
  {
    key: 'security',
    labelKey: 'manage.groups.security',
    items: [
      {
        to: '/manage/access',
        labelKey: 'manage.items.access',
        captionKey: 'manage.items.accessCaption',
        Icon: KeyRound,
      },
      {
        to: '/manage/integrations',
        labelKey: 'manage.items.integrations',
        captionKey: 'manage.items.integrationsCaption',
        Icon: Plug,
      },
      {
        to: '/manage/password',
        labelKey: 'manage.items.password',
        captionKey: 'manage.items.passwordCaption',
        Icon: LockKeyhole,
      },
    ],
  },
  {
    key: 'device',
    labelKey: 'manage.groups.device',
    items: [
      {
        to: '/manage/appearance',
        labelKey: 'manage.items.appearance',
        captionKey: 'manage.items.appearanceCaption',
        Icon: Palette,
      },
      {
        to: '/manage/language',
        labelKey: 'manage.items.language',
        captionKey: 'manage.items.languageCaption',
        Icon: Languages,
      },
      {
        to: '/manage/font',
        labelKey: 'manage.items.font',
        captionKey: 'manage.items.fontCaption',
        Icon: Type,
      },
      {
        to: '/manage/notifications',
        labelKey: 'manage.items.notifications',
        captionKey: 'manage.items.notificationsCaption',
        Icon: Bell,
      },
    ],
  },
  {
    key: 'instance',
    labelKey: 'manage.groups.instance',
    items: [
      {
        to: '/manage/databases',
        labelKey: 'manage.items.databases',
        captionKey: 'manage.items.databasesCaption',
        Icon: Database,
      },
      {
        to: '/manage/activity',
        labelKey: 'manage.items.activity',
        captionKey: 'manage.items.activityCaption',
        Icon: History,
      },
      {
        to: '/welcome',
        labelKey: 'onboarding.replay',
        captionKey: 'onboarding.replayCaption',
        Icon: Compass,
      },
    ],
  },
]

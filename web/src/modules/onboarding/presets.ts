/**
 * The starter catalogue: what a person in Indonesia most often needs on day one, written as presets
 * rather than as an empty form. Nothing here is created until it is ticked, and a name that already
 * exists is skipped, so the wizard is safe to open twice.
 */
/** What creating one preset produced: the list says it beside the name. */
export type Outcome = 'pending' | 'created' | 'existed' | 'failed'

export type PresetKind = 'asset' | 'liability' | 'expense' | 'income' | 'payee'

export type Preset = {
  name: string
  kind: PresetKind
  /** ticked when the wizard opens: the rows almost everyone needs */
  starter: boolean
}

export type PresetGroup = {
  key: string
  title: string
  hint: string
  rows: readonly Preset[]
}

const row = (name: string, kind: PresetKind, starter = false): Preset => ({ name, kind, starter })

export const presetGroups: readonly PresetGroup[] = [
  {
    key: 'money',
    title: 'Where the money sits',
    hint: 'an account is a place, not a purpose',
    rows: [
      row('Cash', 'asset', true),
      row('BCA', 'asset', true),
      row('Mandiri', 'asset'),
      row('BNI', 'asset'),
      row('BRI', 'asset'),
      row('Jago', 'asset'),
      row('GoPay', 'asset', true),
      row('OVO', 'asset'),
      row('DANA', 'asset'),
      row('ShopeePay', 'asset'),
      row('Kartu Kredit', 'liability'),
      row('Kredivo', 'liability'),
      row('PayLater', 'liability'),
    ],
  },
  {
    key: 'expense',
    title: 'What the money was for',
    hint: 'a category is a purpose, and it is an account too',
    rows: [
      row('Makan & Minum', 'expense', true),
      row('Belanja Harian', 'expense', true),
      row('Transport', 'expense', true),
      row('Tempat Tinggal', 'expense', true),
      row('Listrik & Air', 'expense'),
      row('Internet & Pulsa', 'expense'),
      row('Kesehatan', 'expense'),
      row('Belanja', 'expense'),
      row('Hiburan', 'expense'),
      row('Pendidikan', 'expense'),
      row('Donasi', 'expense'),
      row('Perawatan Diri', 'expense'),
      row('Langganan', 'expense'),
    ],
  },
  {
    key: 'income',
    title: 'Where it comes from',
    hint: 'income is a category with the other sign',
    rows: [
      row('Gaji', 'income', true),
      row('Bonus', 'income'),
      row('Freelance', 'income'),
      row('Bunga', 'income'),
    ],
  },
  {
    key: 'payee',
    title: 'Who gets paid',
    hint: 'a payee is a name, and a default category rides along',
    rows: [
      row('Indomaret', 'payee', true),
      row('Alfamart', 'payee', true),
      row('Gojek', 'payee', true),
      row('Grab', 'payee', true),
      row('Tokopedia', 'payee'),
      row('Shopee', 'payee'),
      row('Kopi Kenangan', 'payee', true),
      row('Pertamina', 'payee'),
      row('PLN', 'payee'),
      row('Telkomsel', 'payee'),
      row('Netflix', 'payee'),
      row('Warteg', 'payee'),
      row('Lazada', 'payee'),
      row('Blibli', 'payee'),
    ],
  },
]

export const presets = presetGroups.flatMap((group) => group.rows)

export const starterNames = presets.filter((preset) => preset.starter).map((preset) => preset.name)

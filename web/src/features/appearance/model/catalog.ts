import {
  Banknote,
  Bike,
  BookOpen,
  Briefcase,
  Bus,
  Calculator,
  Car,
  Coffee,
  CreditCard,
  Droplets,
  Dumbbell,
  Film,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  Laptop,
  Lightbulb,
  Music,
  Package,
  PawPrint,
  Percent,
  PiggyBank,
  Pill,
  Plane,
  Receipt,
  Repeat,
  Scale,
  Shirt,
  ShoppingBasket,
  ShoppingCart,
  Smartphone,
  Sofa,
  Store,
  Umbrella,
  Utensils,
  Wallet,
  Wifi,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

export type IconPreset = {
  key: string
  group: string
  Icon?: LucideIcon
  /** a bundled illustration, rendered as an image instead of a line glyph */
  src?: string
  /** extra search words (English and Indonesian) that are not in the visible label */
  keywords?: string
}

export type ColorPreset = {
  key: string
  hex: string
}

export const iconPresets: readonly IconPreset[] = [
  { key: 'wallet', group: 'money', Icon: Wallet },
  { key: 'bank', group: 'money', Icon: Landmark },
  { key: 'cash', group: 'money', Icon: Banknote },
  { key: 'card', group: 'money', Icon: CreditCard },
  { key: 'savings', group: 'money', Icon: PiggyBank },
  { key: 'receipt', group: 'money', Icon: Receipt },
  { key: 'calculator', group: 'money', Icon: Calculator },
  { key: 'percent', group: 'money', Icon: Percent },
  { key: 'coffee', group: 'food', Icon: Coffee },
  { key: 'food', group: 'food', Icon: Utensils },
  { key: 'cart', group: 'food', Icon: ShoppingCart },
  { key: 'basket', group: 'food', Icon: ShoppingBasket },
  { key: 'store', group: 'food', Icon: Store },
  { key: 'car', group: 'move', Icon: Car },
  { key: 'bus', group: 'move', Icon: Bus },
  { key: 'bike', group: 'move', Icon: Bike },
  { key: 'fuel', group: 'move', Icon: Fuel },
  { key: 'plane', group: 'move', Icon: Plane },
  { key: 'home', group: 'home', Icon: House },
  { key: 'light', group: 'home', Icon: Lightbulb },
  { key: 'wifi', group: 'home', Icon: Wifi },
  { key: 'water', group: 'home', Icon: Droplets },
  { key: 'sofa', group: 'home', Icon: Sofa },
  { key: 'health', group: 'life', Icon: HeartPulse },
  { key: 'medicine', group: 'life', Icon: Pill },
  { key: 'gym', group: 'life', Icon: Dumbbell },
  { key: 'game', group: 'life', Icon: Gamepad2 },
  { key: 'music', group: 'life', Icon: Music },
  { key: 'film', group: 'life', Icon: Film },
  { key: 'book', group: 'life', Icon: BookOpen },
  { key: 'shirt', group: 'life', Icon: Shirt },
  { key: 'gift', group: 'life', Icon: Gift },
  { key: 'pet', group: 'life', Icon: PawPrint },
  { key: 'work', group: 'other', Icon: Briefcase },
  { key: 'laptop', group: 'other', Icon: Laptop },
  { key: 'phone', group: 'other', Icon: Smartphone },
  { key: 'repeat', group: 'other', Icon: Repeat },
  { key: 'umbrella', group: 'other', Icon: Umbrella },
  { key: 'package', group: 'other', Icon: Package },
  { key: 'school', group: 'other', Icon: GraduationCap },
  { key: 'repair', group: 'other', Icon: Wrench },
  { key: 'equity', group: 'money', Icon: Scale },
  {
    key: 'pepe-happy',
    group: 'pepe',
    src: '/appearance/pepe/pepe-happy.svg',
    keywords: 'pepe frog meme happy lucu senang',
  },
  {
    key: 'pepe-laugh',
    group: 'pepe',
    src: '/appearance/pepe/pepe-laugh.svg',
    keywords: 'pepe frog meme laugh ketawa lucu',
  },
  {
    key: 'pepe-cry',
    group: 'pepe',
    src: '/appearance/pepe/pepe-cry.svg',
    keywords: 'pepe frog meme cry sedih nangis',
  },
  {
    key: 'pepe-smug',
    group: 'pepe',
    src: '/appearance/pepe/pepe-smug.svg',
    keywords: 'pepe frog meme smug sombong',
  },
  {
    key: 'pepe-shocked',
    group: 'pepe',
    src: '/appearance/pepe/pepe-shocked.svg',
    keywords: 'pepe frog meme shocked kaget',
  },
  {
    key: 'pepe-dead',
    group: 'pepe',
    src: '/appearance/pepe/pepe-dead.svg',
    keywords: 'pepe frog meme dead mati capek',
  },
  {
    key: 'pepe-coffee',
    group: 'pepe',
    src: '/appearance/pepe/pepe-coffee.svg',
    keywords: 'pepe frog meme coffee kopi ngopi',
  },
  {
    key: 'pepe-money',
    group: 'pepe',
    src: '/appearance/pepe/pepe-money.svg',
    keywords: 'pepe frog meme money rich uang kaya',
  },
  {
    key: 'pepe-facepalm',
    group: 'pepe',
    src: '/appearance/pepe/pepe-facepalm.svg',
    keywords: 'pepe frog meme facepalm pusing',
  },
  {
    key: 'pepe-thumbs-up',
    group: 'pepe',
    src: '/appearance/pepe/pepe-thumbs-up.svg',
    keywords: 'pepe frog meme thumbs up mantap ok',
  },
  {
    key: 'pepe-sleep',
    group: 'pepe',
    src: '/appearance/pepe/pepe-sleep.svg',
    keywords: 'pepe frog meme sleep bobo tidur',
  },
  {
    key: 'pepe-love',
    group: 'pepe',
    src: '/appearance/pepe/pepe-love.svg',
    keywords: 'pepe frog meme love cinta sayang',
  },
]

export const iconGroups = ['money', 'food', 'move', 'home', 'life', 'other', 'pepe'] as const

export const colorPresets: readonly ColorPreset[] = [
  { key: 'brass', hex: '#C7A252' },
  { key: 'cherry', hex: '#B23A3F' },
  { key: 'jade', hex: '#3F8A6C' },
  { key: 'amber', hex: '#C77C1E' },
  { key: 'lapis', hex: '#4A6FA5' },
  { key: 'plum', hex: '#7A4E8A' },
  { key: 'moss', hex: '#5E7D4E' },
  { key: 'ink', hex: '#64625C' },
]

export const iconByKey = new Map(iconPresets.map((preset) => [preset.key, preset]))

/** Read a preset's icon so a caller can render it outside the picker if it needs to. */
export function presetIcon(key: string) {
  return iconByKey.get(key)?.Icon
}

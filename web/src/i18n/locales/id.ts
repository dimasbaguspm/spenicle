import type { IdCatalogue } from './shape'

/**
 * The catalog in Indonesian. The register is `kamu`: second person, informal, the same one
 * sentence per idea the English carries — written, not substituted, because a word-for-word shadow
 * of a terse English line reads stiff here.
 *
 * `Intl.PluralRules` answers `other` alone for `id`, so a countable message carries `_other` and
 * nothing else. See `shape.ts`.
 */
export const id: IdCatalogue = {
  common: {
    home: 'Beranda',
    close: 'Tutup',
  },
  nav: {
    sections: 'Bagian',
    register: 'Catatan',
    analytics: 'Analitik',
    manage: 'Kelola',
    settings: 'Pengaturan',
    signOut: 'Keluar',
  },
  settings: {
    crumb: 'Pengaturan',
    appearance: {
      crumb: 'Tampilan',
      title: 'Terang atau gelap',
      subtitle: 'Tema yang dipakai peramban ini.',
      themeGroup: 'Tema',
      light: 'Terang',
      dark: 'Gelap',
      system: 'Ikuti perangkat',
      lightCaption: 'Kertas dan tinta.',
      darkCaption: 'Arang dan cahaya lampu.',
      systemCaption: 'Mana pun yang diminta perangkat ini, dan ikut berganti saat itu berubah.',
      nowSystem:
        '{{theme}} sekarang, karena peramban ini memintanya. Ia ikut berganti saat pilihannya berubah.',
      nowPinned: '{{theme}} sekarang, karena kamu yang memilih.',
      whereTitle: 'Di mana pilihan ini disimpan',
      whereBody:
        'Hanya di peramban ini, tidak pernah di buku besar: ponsel dan komputer bisa berbeda, dan pilihan ini bertahan setelah muat ulang tanpa satu pun permintaan.',
      costTitle: 'Apa harganya',
      costBody:
        'Tidak ada yang dikirim ke instance. Paletnya hanya kumpulan token, jadi setiap layar, angka dan grafik berganti tanpa memuat ulang.',
    },
    language: {
      group: 'Bahasa',
      english: 'English',
      indonesian: 'Bahasa Indonesia',
      system: 'Ikuti perangkat',
      systemCaption: 'Mana pun yang diminta perangkat ini, dan ikut berganti saat itu berubah.',
      caption:
        'Kata-kata di setiap layar, disimpan di peramban ini bersama tema. Catatannya tetap sama.',
      nowSystem: '{{language}} sekarang, karena perangkat ini memintanya.',
      nowPinned: '{{language}} sekarang, karena kamu yang memilih.',
    },
  },
}

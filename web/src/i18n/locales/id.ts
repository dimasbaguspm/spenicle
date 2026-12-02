import type { IdCatalogue } from './shape'

/**
 * The catalog in Indonesian. The register is `kamu`: second person, informal, the same one sentence
 * per idea the English carries — written, not substituted, because a word-for-word shadow of a terse
 * English line reads stiff here.
 *
 * `Intl.PluralRules` answers `other` alone for `id`, so a countable message carries `_other` and
 * nothing else. See `shape.ts`.
 */
export const id: IdCatalogue = {
  common: {
    home: 'Beranda',
    close: 'Tutup',
    back: 'Kembali',
    continue: 'Lanjut',
  },
  theme: {
    group: 'Tema',
    light: 'Terang',
    dark: 'Gelap',
    system: 'Ikuti peramban',
    lightCaption: 'Kertas dan tinta.',
    darkCaption: 'Arang dan cahaya lampu.',
    systemCaption: 'Mana pun yang diminta perangkat ini, dan ikut berganti saat itu berubah.',
  },
  nav: {
    sections: 'Bagian',
    register: 'Catatan',
    analytics: 'Analitik',
    manage: 'Kelola',
    settings: 'Pengaturan',
    signOut: 'Keluar',
  },
  auth: {
    signIn: {
      title: 'Masuk',
      description:
        'Satu kata sandi membuka instance ini. Keluar hanya mengakhiri sesi di perangkat ini.',
      currency: 'Mata uang',
      timezone: 'Zona waktu',
      password: 'Kata sandi instance',
      passwordPlaceholder: 'Kata sandi instance',
      unlock: 'Buka',
      unlocking: 'Membuka',
      local: 'Catatan ini lokal. Tidak ada yang keluar dari container ini.',
      notOpened: 'Catatan ini belum dibuka.',
      finishSetup: 'Selesaikan penyiapannya',
    },
  },
  setup: {
    title: 'Siapkan catatan ini',
    description:
      'Empat keputusan, lalu catatan ini milikmu. Tidak ada yang bisa dibatalkan nanti: mata uang dan saldo awal terkunci begitu ia dibuka.',
    progress: '{{index}} dari {{total}} · {{step}}',
    steps: {
      you: 'Kamu',
      money: 'Catatannya',
      start: 'Titik awal',
      review: 'Buka',
    },
    opening: 'Membuka',
    open: 'Buka catatan',
    password: {
      tooShort: 'Minimal {{min}} karakter.',
      tooLong: 'Maksimal {{max}} karakter.',
      rule: 'Delapan karakter dengan huruf besar dan kecil, angka dan simbol.',
      gap: {
        lower: 'huruf kecil',
        upper: 'huruf besar',
        digit: 'angka',
        symbol: 'simbol',
      },
    },
    owner: {
      name: 'Catatan ini mau dinamai apa?',
      namePlaceholder: 'Namamu',
      password: 'Kata sandi barumu',
      passwordPlaceholder: '{{min}} karakter atau lebih',
      confirm: 'Sekali lagi',
      confirmPlaceholder: 'Kata sandi yang sama',
      differ: 'Kedua kata sandi berbeda.',
      note: 'Ini menggantikan kata sandi yang dicetak saat boot ke log container. Simpan di sini, di pengelola kata sandi: tidak ada reset yang tidak ikut mengorbankan bukti yang tersegel.',
    },
    currency: {
      label: 'Catatan ini dihitung dalam apa?',
      placeholder: 'pilih mata uang',
      note: 'Setiap saldo dilaporkan dalam mata uang ini dan setiap nilai asing dikonversi ke sini dengan kurs hari itu sendiri. Ia terkunci begitu instance dibuka — pilih yang kamu terima gajinya, bukan yang kamu tabung.',
    },
    accounts: {
      intro:
        'Apa yang sudah kamu punya, supaya saldo pertamanya benar. Biarkan kosong dan catatan mulai dari nol.',
      none: 'Belum ada akun.',
      account: 'Akun',
      accountPlaceholder: 'Tunai, Kartu, Bank',
      kind: 'Jenis',
      amount: 'Saldo awal ({{currency}})',
      remove: 'Hapus {{name}}',
      thisAccount: 'akun ini',
      add: 'Tambah akun',
      needsAmount: 'Setiap akun perlu nominal. Tulis 0 kalau isinya kosong.',
      liability:
        'Liabilitas (kartu, utang) adalah uang yang kamu pinjam: isi sisa utangnya dan catatan langsung dibuka dengan utang itu di dalamnya.',
      kinds: {
        asset: 'Aset — tunai, bank',
        liability: 'Liabilitas — kartu, utang',
      },
    },
    review: {
      ledger: 'Catatan',
      base: 'Mata uang dasar',
      starting: 'Akun awal',
      none: 'tidak ada — catatan mulai dari nol',
      note: 'Membuka catatan mengunci mata uang dan mencatat satu entri seimbang per akun. Setelah ini, uang hanya bergerak lewat entri.',
    },
  },
  welcome: {
    crumb: 'Selamat datang',
    title: 'Empat kata, lalu semuanya siap',
    subtitle:
      'Semua di sini bisa diganti namanya nanti: akun adalah tempat uang berada, kategori adalah untuk apa uangnya, penerima adalah ke siapa uangnya pergi, dan entri adalah catatan yang menyatukan semuanya.',
    account: 'Akun',
    accountSays: 'BCA, Tunai, GoPay. Tempat uangnya berada.',
    category: 'Kategori',
    categorySays: 'Makan & Minum, Transport. Untuk apa uangnya.',
    payee: 'Penerima',
    payeeSays: 'Indomaret, Gojek. Ke siapa uangnya pergi.',
    entry: 'Entri',
    entrySays: 'Dua sisi, satu nominal. Apa yang sebenarnya terjadi.',
    added: 'ditambahkan',
    existed: 'sudah ada',
    failed: 'gagal',
    create: 'Buat baris yang ditandai',
    skip: 'Lewati dulu',
  },
  settings: {
    crumb: 'Pengaturan',
    appearance: {
      crumb: 'Tampilan',
      title: 'Terang atau gelap',
      subtitle: 'Tema yang dipakai peramban ini.',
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
  error: {
    unknown: 'Ada yang gagal. Coba lagi.',
    internal_error: 'Instance tidak bisa menyelesaikan itu. Coba lagi sebentar.',
    degraded: 'Instance belum sepenuhnya siap. Coba lagi sebentar.',
    invalid_password: 'Kata sandi itu tidak membuka instance ini.',
    password_change_required:
      'Instance ini masih memakai kata sandi yang dicetak saat boot pertama.',
    weak_password: 'Kata sandi minimal delapan karakter, dengan huruf, angka dan simbol.',
    setup_required: 'Instance ini belum dibuka.',
    setup_conflict: 'Instance ini sudah dibuka. Masuk dengan kata sandi yang kamu pilih.',
    base_currency_locked: 'Mata uang dasar terkunci begitu catatan dibuka.',
    empty_setup: 'Penyiapan ini tidak membawa kata sandi.',
    forbidden: 'Ini butuh kredensial yang lebih lebar dari yang kamu pakai.',
    not_found: 'Baris itu sudah tidak ada.',
    gone: 'Itu sudah diambil kembali dan tidak lagi disimpan.',
    invalid_request: 'Salah satu nilai itu bukan yang diterima instance ini.',
    invalid_json: 'Permintaannya tidak bisa dibaca.',
    unknown_reference: 'Ada yang disebutnya tidak ada.',
    invalid_state: 'Baris itu tidak dalam keadaan yang mengizinkan ini.',
    unsupported_currency: 'Mata uang itu bukan yang bisa dihargai instance ini.',
    unsupported_patch: 'Kolom itu tidak bisa diubah di sini.',
    empty_patch: 'Tidak ada yang perlu diubah.',
    invalid_split: 'Pembagian itu tidak berjumlah pas.',
    duplicate: 'Itu sudah ada.',
    archived: 'Baris itu diarsipkan.',
  },
}

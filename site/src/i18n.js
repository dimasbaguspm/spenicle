/**
 * Two languages, chosen by the reader rather than guessed at by the server.
 *
 * The browser already says which languages its owner reads: `navigator.languages`, in preference
 * order. That is the honest signal (`navigator.userAgent` describes a browser, not a person), so it
 * is the default, and a click on EN/ID overrides it for good on that device.
 *
 * Every string lives here. The markup carries the English as its default, so a page that never runs
 * this file still reads.
 */

export const languages = ['en', 'id']

export const messages = {
  en: {
    'meta.title': 'Spenicle: a self-hosted expense tracker for one person',
    'meta.description':
      'Expense trackers fail because they ask you to sort things while you are paying for them. Spenicle keeps the two apart: log it in two seconds, decide later.',
    'a11y.skip': 'Skip to the content',
    'nav.readme': 'Readme',
    'nav.releases': 'Releases',
    'nav.github': 'GitHub',

    'hero.slogan': 'Capture. Keep. Know.',
    'hero.title': 'Free to use. Yours to keep. Nowhere else.',
    'hero.lede':
      'A spending diary that runs on your own computer. No subscription, no sign-up, no server of ours. Your history lives on your machine and never travels anywhere you did not send it.',
    'hero.run': 'Get it free',
    'hero.source': 'Read the code first',
    'hero.free.title': 'Free for your own use',
    'hero.free.body': 'No subscription, no per-seat fee, no upsell.',
    'hero.privacy.title': 'Your data stays at home',
    'hero.privacy.body':
      'One file on your disk. Nothing is uploaded to us, because there is no us.',
    'hero.readable.title': 'Nothing to take on trust',
    'hero.readable.body':
      'The whole program is readable, so you can check what it sends. It sends nothing.',

    'p01.step': '01 / The problem',
    'p01.title': 'Every tracker asks you to sort things while you are paying for them.',
    'p01.lede':
      'A coffee is two seconds of attention. Pick a category, a person, an account, and those two seconds are gone. So the app goes quiet for a week, and the week is what makes people quit.',
    'p01.a.title': 'Filling the form is the work.',
    'p01.a.body':
      'You were standing at a counter. You did not want to file a receipt. Most apps spend your two seconds deciding a category for you.',
    'p01.b.title': 'Silent guesses.',
    'p01.b.body':
      'The sorting gets invented quietly. Then it is wrong, and you have to notice, and noticing is another job you did not ask for.',
    'p01.c.title': 'Your history is not yours.',
    'p01.c.body':
      "A subscription holds the data, the bank login and the backup. One price change and ten years of your life sit on someone else's disk.",

    'p02.step': '02 / Why this one',
    'p02.title': 'Saving it and sorting it out are two different jobs.',
    'p02.lede': 'That is the whole idea, and the app cannot quietly break it.',
    'p02.a.title': 'Saving is not recording.',
    'p02.a.body':
      'A photo, a sentence or a forwarded email waits in a queue. Only you can turn one into a real entry, so a wrong guess costs one correction instead of one receipt.',
    'p02.b.title': 'It never decides for you.',
    'p02.b.body':
      'The app may suggest where something belongs. It never fills it in behind your back. Ignore every suggestion and your books are still right.',
    'p02.c.title': 'Nothing disappears.',
    'p02.c.body':
      'A mistake is cancelled, not erased. Both the mistake and its cancellation stay in the history, and the totals stop counting it.',
    'p02.d.title': 'Every number adds up.',
    'p02.d.body':
      'Money leaves one place and arrives in another, always in the same amount, and the app refuses a record that does not balance.',
    'p02.e.title': 'One small box, in your house.',
    'p02.e.body':
      'One program, one file, nothing else to run. No database to babysit, no queue server, no sidecar.',

    'p03.step': '03 / How it works',
    'p03.title': 'Three steps, and the middle one is yours.',
    'p03.a.tag': 'Save it',
    'p03.a.title': 'Anything, in two seconds',
    'p03.a.body':
      'Type the amount, photograph the receipt, or say it out loud. A forwarded email and a bank statement land in the same place.',
    'p03.b.tag': 'Sort it',
    'p03.b.title': 'A pile you clear later',
    'p03.b.body':
      'Everything waits as a card: what arrived, what was read from it, two choices. Ten minutes on Sunday, or whenever you feel like it.',
    'p03.c.tag': 'Keep it',
    'p03.c.title': 'A book that balances',
    'p03.c.body':
      'What you confirm becomes a proper record: both sides of the money, the same amount, and the app checks it adds up before saving.',
    'p03.shot1': 'Three ways in. No form first.',
    'p03.shot2': 'A receipt waits until you say what it was.',
    'p03.shot3': 'The year, once there is a year.',

    'p04.step': '04 / Everything in it',
    'p04.title': 'Small enough to learn in an evening, complete enough to keep for years.',
    'f.intake.title': 'Four ways to add something',
    'f.intake.body':
      'Type it, photograph it, say it out loud, or forward the email. A statement file works too.',
    'f.statements.title': 'Bank statements',
    'f.statements.body':
      'Upload the file your bank gives you. Every line arrives as a draft you accept or skip, one by one.',
    'f.recurring.title': 'Bills that come back',
    'f.recurring.body':
      'Rent, subscriptions, salary. They appear in your queue on the day they are due, waiting for your yes.',
    'f.rules.title': 'It learns your shops',
    'f.rules.body':
      'Tell it once that the corner shop is groceries, and next time it offers that. You still confirm.',
    'f.reconcile.title': 'Match the statement',
    'f.reconcile.body':
      'Tick off what your bank already shows, so the gap between your books and reality is a number you can see.',
    'f.reports.title': 'Where the month went',
    'f.reports.body':
      'Months, categories, people, accounts. What came in, what went out, and what stayed.',
    'f.money.title': 'More than one currency',
    'f.money.body':
      "Travel spending converts at the day's rate and keeps that rate forever. Amounts stay exact to the cent.",
    'f.export.title': 'Take it with you',
    'f.export.body':
      'Ask for everything as one file, or as spreadsheets. It is yours, and no one can switch it off.',
    'f.lang.title': 'Two languages',
    'f.lang.body': 'English or Bahasa Indonesia, chosen per device, remembered on that device.',
    'f.theme.title': 'Day or night',
    'f.theme.body':
      'Light, dark, or whatever your phone prefers. It follows you without a reload.',

    'p05.step': '05 / Worth pointing out',
    'p05.title': 'Four things you will not find in the usual app.',
    'h.intake.tag': 'Four doors, one room',
    'h.intake.title': 'Photograph, speak, type, forward',
    'h.intake.body':
      'Most apps have one way in, and it is a form. Here the camera reads the receipt, the microphone takes a sentence, a forwarded email becomes a card, and a statement becomes lines you tick off. All four land in the same queue, and none of them touches your books until you say so.',
    'h.audit.tag': 'Nothing lost',
    'h.audit.title': 'A diary of every change',
    'h.audit.body':
      'Every edit, approval, cancellation and rename is written down, with what changed and who changed it. Nothing is ever deleted, so a year from now you can still answer why a number moved, and when it moved.',
    'h.agent.tag': 'Scripts welcome',
    'h.agent.title': 'A key for your own tools',
    'h.agent.body':
      'If you write scripts, give one its own key that can only do what you allow, and revoke it later without touching your password. Your phone stays signed in while a forgotten script stops working.',
    'h.own.tag': 'Yours',
    'h.own.title': 'No account, no server, no expiry',
    'h.own.body':
      'There is no sign-up and nothing phones home. Your history lives in one file you can copy to a stick, and the app keeps working on a laptop with no internet, for as long as you keep the file.',

    'p06.step': '06 / Put it on your computer',
    'p06.title': 'One command. Then it is yours.',
    'p06.lede':
      'You need Docker, and one password of your own. The first start prints a temporary password, and the welcome screen replaces it with yours.',
    'p06.bar': 'Run it',
    'p06.a': 'One program',
    'p06.b': 'One file of your own',
    'p06.c': 'No extra services',
    'p06.d': 'English or Bahasa Indonesia',

    'p07.step': '07 / What you get',
    'p07.title': 'A year you can read.',
    'p07.lede':
      'Not a wall of guesses. Twelve months, both directions, by category and by person, built only from what you confirmed.',
    'p07.a.title': 'What a month really cost.',
    'p07.a.body': 'Money out, money in, and the part of your income that stayed.',
    'p07.b.title': 'Where it went.',
    'p07.b.body': 'Each category and each person against its own biggest, in both directions.',
    'p07.c.title': 'What is still waiting.',
    'p07.c.body': 'The pile to sort, and the spending no bank statement has matched yet.',
    'p07.d.title': 'A file, whenever you want one.',
    'p07.d.body':
      'Everything as one document, or as spreadsheets you can open in any office app.',

    'not.title': 'What it is not',
    'not.a': 'One person. No shared accounts, no family plan, no workspace.',
    'not.b': 'No bank login. You download the statement and upload it yourself.',
    'not.c': 'No phone app and no sync. It is a web page your own computer serves.',
    'not.d': 'No budgeting envelopes, no bill detection, no month-end closing ceremony.',
    'not.e': 'No tracking. Nothing leaves your computer unless you ask.',

    'lic.title': 'Free to use, not open source',
    'lic.body':
      'You may read the code and run an unchanged copy for yourself. You may not modify it, share it, or sell it. That is the PolyForm Strict License 1.0.0, used as written.',
    'lic.link': 'Read the full licence',
    'cta.get': 'Get it free',
    'cta.source': 'Read the code',
  },

  id: {
    'meta.title': 'Spenicle: pencatat pengeluaran untuk satu orang, di komputer sendiri',
    'meta.description':
      'Aplikasi pengeluaran gagal karena meminta kamu merapikan sambil membayar. Spenicle memisahkan keduanya: catat dua detik, rapikan nanti.',
    'a11y.skip': 'Lewati ke isi',
    'nav.readme': 'Baca',
    'nav.releases': 'Rilis',
    'nav.github': 'GitHub',

    'hero.slogan': 'Catat. Simpan. Tahu.',
    'hero.title': 'Gratis dipakai. Milikmu. Tidak ke mana-mana.',
    'hero.lede':
      'Buku pengeluaran yang jalan di komputer kamu sendiri. Tanpa langganan, tanpa pendaftaran, tanpa server milik kami. Riwayatmu ada di mesinmu dan tidak pergi ke mana pun yang tidak kamu kirimi.',
    'hero.run': 'Ambil gratis',
    'hero.source': 'Baca kodenya dulu',
    'hero.free.title': 'Gratis untuk dipakai sendiri',
    'hero.free.body': 'Tanpa langganan, tanpa biaya per pengguna, tanpa jualan tambahan.',
    'hero.privacy.title': 'Datamu tetap di rumah',
    'hero.privacy.body':
      'Satu berkas di diskmu. Tidak ada yang diunggah ke kami, karena tidak ada kami.',
    'hero.readable.title': 'Tidak ada yang perlu dipercaya buta',
    'hero.readable.body':
      'Seluruh programnya bisa dibaca, jadi kamu bisa periksa apa yang ia kirim. Ia tidak mengirim apa pun.',

    'p01.step': '01 / Masalahnya',
    'p01.title': 'Aplikasi pengeluaran meminta kamu merapikan sambil membayar.',
    'p01.lede':
      'Kopi hanya dua detik perhatian. Pilih kategori, penerima, akun, dan dua detik itu habis. Jadi aplikasinya sunyi seminggu, dan minggu itulah yang membuat orang berhenti.',
    'p01.a.title': 'Mengisi formulir adalah pekerjaannya.',
    'p01.a.body':
      'Kamu sedang berdiri di kasir. Kamu tidak sedang ingin memfiling struk. Kebanyakan aplikasi menghabiskan dua detikmu untuk menebak kategori.',
    'p01.b.title': 'Tebakan yang diam-diam.',
    'p01.b.body':
      'Kategorinya diciptakan tanpa suara. Lalu salah, dan kamu harus menyadarinya, dan menyadari adalah pekerjaan tambahan yang tidak kamu minta.',
    'p01.c.title': 'Riwayatmu bukan milikmu.',
    'p01.c.body':
      'Langganan memegang datanya, login banknya, dan cadangannya. Satu perubahan harga dan sepuluh tahun hidupmu ada di disk orang lain.',

    'p02.step': '02 / Kenapa yang ini',
    'p02.title': 'Menyimpan dan merapikan adalah dua pekerjaan berbeda.',
    'p02.lede': 'Itu seluruh idenya, dan aplikasinya tidak bisa diam-diam melanggarnya.',
    'p02.a.title': 'Menyimpan bukan mencatat.',
    'p02.a.body':
      'Foto, kalimat, atau surel yang diteruskan menunggu di antrean. Hanya kamu yang bisa menjadikannya catatan sungguhan, jadi tebakan salah cuma butuh satu perbaikan, bukan satu struk.',
    'p02.b.title': 'Ia tidak pernah memutuskan untukmu.',
    'p02.b.body':
      'Aplikasi boleh menyarankan tempat sesuatu. Ia tidak pernah mengisinya diam-diam. Abaikan semua saran dan bukumu tetap benar.',
    'p02.c.title': 'Tidak ada yang hilang.',
    'p02.c.body':
      'Kesalahan dibatalkan, bukan dihapus. Kesalahannya dan pembatalannya tetap ada di riwayat, dan totalnya berhenti menghitungnya.',
    'p02.d.title': 'Setiap angka berjumlah pas.',
    'p02.d.body':
      'Uang keluar dari satu tempat dan masuk ke tempat lain, selalu dengan jumlah yang sama, dan aplikasi menolak catatan yang tidak seimbang.',
    'p02.e.title': 'Satu kotak kecil, di rumahmu.',
    'p02.e.body':
      'Satu program, satu berkas, tidak ada yang lain. Tanpa basis data yang harus dijaga, tanpa server antrean, tanpa layanan tambahan.',

    'p03.step': '03 / Cara kerjanya',
    'p03.title': 'Tiga langkah, dan yang di tengah milikmu.',
    'p03.a.tag': 'Simpan',
    'p03.a.title': 'Apa saja, dalam dua detik',
    'p03.a.body':
      'Ketik nominalnya, foto struknya, atau ucapkan. Surel yang diteruskan dan rekening koran mendarat di tempat yang sama.',
    'p03.b.tag': 'Rapikan',
    'p03.b.title': 'Tumpukan yang dibereskan nanti',
    'p03.b.body':
      'Semuanya menunggu sebagai kartu: apa yang datang, apa yang terbaca, dua pilihan. Sepuluh menit hari Minggu, atau kapan pun kamu mau.',
    'p03.c.tag': 'Simpan permanen',
    'p03.c.title': 'Buku yang seimbang',
    'p03.c.body':
      'Yang kamu konfirmasi menjadi catatan sungguhan: kedua sisi uangnya, jumlah yang sama, dan aplikasi memeriksa kecocokannya sebelum menyimpan.',
    'p03.shot1': 'Tiga cara masuk. Tanpa formulir lebih dulu.',
    'p03.shot2': 'Struk menunggu sampai kamu bilang isinya apa.',
    'p03.shot3': 'Setahunnya, setelah ada setahun.',

    'p04.step': '04 / Isinya',
    'p04.title': 'Cukup kecil untuk dipelajari satu malam, cukup lengkap untuk bertahun-tahun.',
    'f.intake.title': 'Empat cara menambah',
    'f.intake.body':
      'Ketik, foto, ucapkan, atau teruskan surelnya. Berkas rekening koran juga bisa.',
    'f.statements.title': 'Rekening koran',
    'f.statements.body':
      'Unggah berkas dari bankmu. Tiap baris datang sebagai draf yang kamu terima atau lewati, satu per satu.',
    'f.recurring.title': 'Tagihan yang berulang',
    'f.recurring.body':
      'Sewa, langganan, gaji. Semuanya muncul di antrean pada hari jatuh temponya, menunggu persetujuanmu.',
    'f.rules.title': 'Ia mengenali tokoku',
    'f.rules.body':
      'Beri tahu sekali bahwa warung pojok itu bahan makanan, dan lain kali ia menawarkannya. Kamu tetap yang memastikan.',
    'f.reconcile.title': 'Cocokkan dengan rekening',
    'f.reconcile.body':
      'Centang yang sudah muncul di rekening bankmu, jadi selisih antara bukumu dan kenyataan adalah angka yang bisa kamu lihat.',
    'f.reports.title': 'Ke mana bulan ini pergi',
    'f.reports.body':
      'Bulan, kategori, orang, akun. Apa yang masuk, apa yang keluar, dan apa yang tersisa.',
    'f.money.title': 'Lebih dari satu mata uang',
    'f.money.body':
      'Belanja di luar negeri dikonversi dengan kurs hari itu dan kursnya disimpan selamanya. Nominalnya tetap tepat sampai sen.',
    'f.export.title': 'Bawa pergi',
    'f.export.body':
      'Minta semuanya sebagai satu berkas, atau sebagai lembar kerja. Itu milikmu, dan tidak ada yang bisa mematikannya.',
    'f.lang.title': 'Dua bahasa',
    'f.lang.body': 'English atau Bahasa Indonesia, dipilih per perangkat, diingat di perangkat itu.',
    'f.theme.title': 'Siang atau malam',
    'f.theme.body':
      'Terang, gelap, atau apa pun yang dipilih ponselmu. Ia mengikuti tanpa muat ulang.',

    'p05.step': '05 / Yang perlu ditunjuk',
    'p05.title': 'Empat hal yang tidak kamu temukan di aplikasi biasa.',
    'h.intake.tag': 'Empat pintu, satu ruang',
    'h.intake.title': 'Foto, ucapkan, ketik, teruskan',
    'h.intake.body':
      'Kebanyakan aplikasi punya satu jalan masuk, dan itu formulir. Di sini kamera membaca struknya, mikrofon menangkap kalimat, surel yang diteruskan jadi kartu, dan rekening koran jadi baris yang kamu centang. Keempatnya mendarat di antrean yang sama, dan tidak satu pun menyentuh bukumu sebelum kamu bilang begitu.',
    'h.audit.tag': 'Tidak ada yang hilang',
    'h.audit.title': 'Catatan setiap perubahan',
    'h.audit.body':
      'Setiap perubahan, persetujuan, pembatalan dan penggantian nama dicatat, beserta apa yang berubah dan siapa yang mengubahnya. Tidak ada yang dihapus, jadi setahun lagi kamu masih bisa menjawab kenapa sebuah angka bergerak, dan kapan.',
    'h.agent.tag': 'Skrip diterima',
    'h.agent.title': 'Kunci untuk alatmu sendiri',
    'h.agent.body':
      'Kalau kamu menulis skrip, beri satu kunci yang hanya bisa melakukan apa yang kamu izinkan, dan cabut nanti tanpa menyentuh kata sandimu. Ponselmu tetap masuk sementara skrip yang terlupakan berhenti bekerja.',
    'h.own.tag': 'Milikmu',
    'h.own.title': 'Tanpa akun, tanpa server, tanpa kedaluwarsa',
    'h.own.body':
      'Tidak ada pendaftaran dan tidak ada yang menelepon pulang. Riwayatmu ada di satu berkas yang bisa kamu salin ke flashdisk, dan aplikasinya tetap jalan di laptop tanpa internet, selama berkasnya kamu simpan.',

    'p06.step': '06 / Pasang di komputermu',
    'p06.title': 'Satu perintah. Lalu ia milikmu.',
    'p06.lede':
      'Kamu butuh Docker, dan satu kata sandi buatanmu. Saat pertama dijalankan ia mencetak kata sandi sementara, dan layar selamat datang menggantinya dengan punyamu.',
    'p06.bar': 'Jalankan',
    'p06.a': 'Satu program',
    'p06.b': 'Satu berkas milikmu',
    'p06.c': 'Tanpa layanan tambahan',
    'p06.d': 'English atau Bahasa Indonesia',

    'p07.step': '07 / Yang kamu dapat',
    'p07.title': 'Setahun yang bisa dibaca.',
    'p07.lede':
      'Bukan dinding tebakan. Dua belas bulan, dua arah, per kategori dan per orang, hanya dari yang kamu konfirmasi.',
    'p07.a.title': 'Berapa biaya satu bulan sebenarnya.',
    'p07.a.body': 'Uang keluar, uang masuk, dan bagian pemasukan yang tersisa.',
    'p07.b.title': 'Ke mana perginya.',
    'p07.b.body': 'Tiap kategori dan tiap orang dibanding yang terbesar di sisinya, dua arah.',
    'p07.c.title': 'Apa yang masih menunggu.',
    'p07.c.body': 'Tumpukan yang belum dirapikan, dan pengeluaran yang belum cocok dengan rekening.',
    'p07.d.title': 'Berkas, kapan pun kamu mau.',
    'p07.d.body': 'Semuanya sebagai satu dokumen, atau sebagai lembar kerja yang bisa dibuka di mana saja.',

    'not.title': 'Yang bukan',
    'not.a': 'Satu orang. Tanpa akun bersama, tanpa paket keluarga, tanpa ruang kerja.',
    'not.b': 'Tanpa login bank. Kamu mengunduh rekeningnya dan mengunggahnya sendiri.',
    'not.c': 'Tanpa aplikasi ponsel dan tanpa sinkronisasi. Ini halaman web dari komputermu.',
    'not.d': 'Tanpa kantong anggaran, tanpa deteksi tagihan, tanpa upacara tutup buku.',
    'not.e': 'Tanpa pelacakan. Tidak ada yang keluar dari komputermu kecuali kamu minta.',

    'lic.title': 'Gratis dipakai, bukan open source',
    'lic.body':
      'Kamu boleh membaca kodenya dan menjalankan salinan tanpa perubahan untuk dirimu sendiri. Kamu tidak boleh mengubahnya, membagikannya, atau menjualnya. Itu PolyForm Strict License 1.0.0, apa adanya.',
    'lic.link': 'Baca lisensinya',
    'cta.get': 'Ambil gratis',
    'cta.source': 'Baca kodenya',
  },
}

const storageKey = 'spenicle.site.lang'

/** `id-ID`, `id`, `in`: every tag that means Indonesian, and nothing else. */
const fromTag = (tag) => {
  const value = String(tag).toLowerCase()

  return value.startsWith('id') || value.startsWith('in') ? 'id' : 'en'
}

/**
 * What the reader asked for, in order: the address bar, then their last click, then the languages
 * their browser prefers. Nothing else.
 */
export function detect() {
  const asked = new URLSearchParams(window.location.search).get('lang')
  if (asked !== null && languages.includes(asked)) {
    return asked
  }

  const stored = window.localStorage.getItem(storageKey)
  if (stored !== null && languages.includes(stored)) {
    return stored
  }

  for (const tag of navigator.languages ?? [navigator.language ?? 'en']) {
    const code = fromTag(tag)
    if (code === 'id') {
      return code
    }
  }

  return 'en'
}

const setAttribute = (node, spec, text) => {
  const [attribute] = spec.split(':')
  node.setAttribute(attribute, text)
}

/** Paint one language onto the page, and say so on `<html>`. */
export function apply(language) {
  const dictionary = messages[language] ?? messages.en
  document.documentElement.lang = language

  for (const node of document.querySelectorAll('[data-i18n]')) {
    const key = node.getAttribute('data-i18n')
    const text = dictionary[key]
    if (text !== undefined) {
      node.textContent = text
    }
  }

  for (const node of document.querySelectorAll('[data-i18n-attr]')) {
    const key = node.getAttribute('data-i18n-attr')
    const spec = key?.split(':')[1]
    const text = dictionary[key?.split(':')[0] ?? '']
    if (spec !== undefined && text !== undefined) {
      setAttribute(node, spec, text)
    }
  }

  document.documentElement.dataset.lang = language

  for (const button of document.querySelectorAll('[data-lang]')) {
    button.setAttribute('aria-pressed', String(button.getAttribute('data-lang') === language))
  }
}

/** The switch, and the memory of it. A click is a decision, so it outranks the browser's guess. */
export function mount() {
  const chosen = detect()
  apply(chosen)

  for (const button of document.querySelectorAll('[data-lang]')) {
    button.addEventListener('click', () => {
      const next = button.getAttribute('data-lang')
      if (next === null || !languages.includes(next)) {
        return
      }

      window.localStorage.setItem(storageKey, next)
      apply(next)
    })
  }
}

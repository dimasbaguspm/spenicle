const preview = (file) => new URL(`./assets/previews/${file}`, import.meta.url).href

export const slides = [
  {
    id: 'dashboard',
    image: preview('dashboard.webp'),
    en: {
      title: 'Your month at a glance',
      description:
        'See what came in, what went out, and what you have left. The dashboard shows the current month first, with a six-month trend and anything waiting for your review.',
    },
    id: {
      title: 'Bulanmu sekilas',
      description:
        'Lihat pemasukan, pengeluaran, dan sisa uangmu. Dasbor menampilkan bulan ini lebih dulu, lengkap dengan tren enam bulan dan hal yang menunggu dicek.',
    },
  },
  {
    id: 'entries',
    image: preview('entries.webp'),
    en: {
      title: 'Every expense in one calm list',
      description:
        'Search, filter, and scan your history. Split one payment across categories, follow running balances, and fix a mistake with a reversal instead of deleting history.',
    },
    id: {
      title: 'Semua pengeluaran di satu daftar',
      description:
        'Cari, filter, dan telusuri riwayatmu. Bagi satu pembayaran ke beberapa kategori, ikuti saldo berjalan, dan perbaiki kesalahan dengan pembalikan tanpa menghapus riwayat.',
    },
  },
  {
    id: 'captures',
    image: preview('captures.webp'),
    en: {
      title: 'Save now, sort it out later',
      description:
        'Type it, take a photo, say it, or forward an email. Everything waits in one inbox until you decide what it is. Nothing enters your records until you say yes.',
    },
    id: {
      title: 'Simpan dulu, rapikan nanti',
      description:
        'Ketik, foto, ucapkan, atau teruskan email. Semuanya menunggu di satu kotak masuk sampai kamu menentukan isinya. Tidak ada yang masuk catatan sebelum kamu setujui.',
    },
  },
  {
    id: 'analytics',
    image: preview('analytics.webp'),
    en: {
      title: 'See where the money went',
      description:
        'Seven clear reports for the same date range. Compare periods, switch between bars and lines, and focus on one account, category, or person.',
    },
    id: {
      title: 'Lihat ke mana uang pergi',
      description:
        'Tujuh laporan jelas untuk rentang tanggal yang sama. Bandingkan periode, ganti tampilan batang atau garis, dan fokus ke satu akun, kategori, atau orang.',
    },
  },
  {
    id: 'appearance',
    image: preview('appearance.webp'),
    en: {
      title: 'Make it feel like yours',
      description:
        'Pick from 24 colour themes, 8 font pairs, and 29 backgrounds. Choose a theme once and the whole app follows it, from buttons and charts to the background.',
    },
    id: {
      title: 'Bikin tampilannya milikmu',
      description:
        'Pilih dari 24 tema warna, 8 pasangan font, dan 29 latar. Pilih tema sekali dan seluruh aplikasi mengikutinya, dari tombol dan grafik sampai latarnya.',
    },
  },
  {
    id: 'daybreak',
    image: preview('dashboard-daybreak.webp'),
    en: {
      title: 'Same app, lighter look',
      description:
        'Switch to a light theme and a softer typeface without changing your data. Every theme covers the whole app, including text, buttons, cards, and charts.',
    },
    id: {
      title: 'Aplikasi sama, tampilan lebih terang',
      description:
        'Ganti ke tema terang dan huruf yang lebih lembut tanpa mengubah datamu. Setiap tema berlaku untuk seluruh aplikasi, termasuk teks, tombol, kartu, dan grafik.',
    },
  },
  {
    id: 'phone',
    portrait: true,
    image: preview('dashboard-mobile.webp'),
    en: {
      title: 'Fits in your hand too',
      description:
        'Open it in your phone browser or add it to your home screen like a regular app. Search and your monthly summary stay close by.',
    },
    id: {
      title: 'Muat juga di ponselmu',
      description:
        'Buka di browser ponsel atau pasang di layar utama seperti aplikasi biasa. Pencarian dan ringkasan bulanan tetap dekat.',
    },
  },
  {
    id: 'dracula',
    image: preview('analytics-dracula.webp'),
    en: {
      title: 'Dark, bright, or retro',
      description:
        'Try a dark theme when you want less glare or a burst of colour when you want a change. The data stays the same; only the look moves.',
    },
    id: {
      title: 'Gelap, terang, atau retro',
      description:
        'Coba tema gelap saat ingin lebih nyaman di mata, atau warna yang lebih hidup saat ingin suasana lain. Datanya tetap sama; yang berubah cuma tampilannya.',
    },
  },
]

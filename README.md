# Tokoku

Aplikasi kasir dan pencatatan stok untuk toko. Login pakai Google, data tersimpan online (Firebase) dan otomatis sinkron di semua HP dan komputer.

## Apa itu Tokoku?

Aplikasi web untuk mengelola jualan sehari-hari: catat barang, hitung stok otomatis (dus, renceng, sachet, pcs), kasir eceran dan grosir, nota cetak, dan laporan untung. Satu toko bisa dipakai banyak orang: pemilik menambah kasir, lalu kasir masuk dari HP atau web mana pun dan langsung terhubung ke toko yang sama.

## Alur Pemakaian

1. **Pemilik masuk** dengan Google, lalu **buat toko** (nama toko, nama pemilik).
2. **Isi barang** di menu Barang (harga modal, harga eceran/grosir, satuan, stok minimum).
3. **Tambah kasir** di menu Pengguna: isi email Google kasir. Selesai, tidak ada password.
4. **Kasir masuk** dengan Google dari perangkat mana pun, otomatis terhubung ke toko pemilik.
5. **Jualan** di menu Kasir: pilih barang, bayar, nota dibuat, stok berkurang di semua perangkat.
6. **Pantau** lewat Dashboard, Transaksi, dan Laporan (pemilik).

Pemilik bisa menonaktifkan atau menghapus kasir kapan saja, akunnya langsung tidak bisa masuk.

## Hak Akses

| Menu | Pemilik | Kasir |
|---|---|---|
| Dashboard, Kasir, Barang (lihat), Transaksi (miliknya), Pengaturan | ya | ya |
| Tambah/ubah barang, Stok, Laporan, Pengguna, Backup | ya | tidak |

## Pasang di GitHub Pages (sekali saja)

1. **Upload** semua file di folder ini ke repository GitHub, aktifkan **Settings > Pages**.
2. Di **Firebase Console > Firestore Database > Rules**, tempel isi `firestore.rules`, klik **Publish**.
3. Di **Firebase Console > Authentication > Settings > Authorized domains**, tambahkan alamat GitHub Pages kamu (contoh: `namakamu.github.io`).
4. Buka websitenya, masuk dengan Google, buat toko.

Login Google tidak jalan kalau file dibuka langsung dari komputer (`file://`). Pakai alamat GitHub Pages.

## Backup Data

Data sudah tersimpan online, jadi tidak hilang saat HP rusak atau cache dihapus. Backup tetap berguna sebagai salinan cadangan: **Pengaturan > Unduh backup (.json)**. Untuk mengembalikan: **Pulihkan dari backup**.

Data lama dari versi sebelumnya (yang tersimpan di browser) bisa diimpor saat membuat toko, atau lewat **Pengaturan > Impor data lama**.

## Offline

Kalau sinyal putus, aplikasi tetap bisa dipakai. Transaksi dikirim otomatis saat online lagi. Titik di pojok atas menunjukkan status: hijau tersinkron, kuning sedang menyimpan, merah offline.

## File

| File | Fungsi |
|---|---|
| `index.html` | Kerangka halaman |
| `style.css`, `fonts.css` | Tampilan dan font (Inter, tertanam) |
| `script.js` | Logika aplikasi |
| `firebase-config.js` | Kunci project Firebase |
| `firestore.rules` | Aturan keamanan database |

## Catatan

- Harga modal disembunyikan dari kasir di tampilan, tapi tidak dari database. Jangan jadikan kasir pemilik kalau tidak dipercaya.
- Pemilik pertama yang membuat toko adalah pemilik. Pemilik lain bisa ditambah lewat menu Pengguna (peran Pemilik).

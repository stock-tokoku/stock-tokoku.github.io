# Tokoku

Aplikasi kasir dan stok untuk toko. Data tersimpan online (Firebase), jadi bisa dipakai di banyak HP dan komputer sekaligus.

## Fitur
- Kasir eceran dan grosir, nota bisa dicetak
- Stok otomatis per satuan (dus, renceng, sachet, pcs)
- Peringatan stok menipis dan laporan penjualan
- Pemilik menambah kasir lewat menu **Pengguna**
- Tetap bisa dibuka saat internet putus, data tersinkron lagi saat online

## Cara masuk
- **Daftar:** isi nama dan password, lalu pilih akun Google. Google dipakai untuk memastikan email itu milikmu, jadi tidak perlu verifikasi lewat email.
- **Masuk:** email dan password yang dibuat saat daftar, atau tombol **Lanjutkan dengan Google**.
- Centang **Ingat saya** agar tidak perlu login ulang di perangkat itu.

## Lupa password
1. Di halaman login tekan **Lupa password?**, lalu **Lanjut dengan Google** dan pilih akun emailmu.
2. Buat password baru. Password lama otomatis diganti.

## Menu di HP
Lima tombol bawah: **Beranda, Kasir, Stok, Keuangan, Profil**. Keuangan berisi Transaksi, Kasbon, Pengeluaran, dan Laporan. Profil berisi Pengguna, Pengaturan, Notifikasi, dan Keluar. Di laptop semua menu tampil di sisi kiri.

## Struk dan QR
Struk memuat kode QR (nomor dan total nota). Isinya bisa diganti dengan link WhatsApp atau Instagram toko di Pengaturan > Toko, atau dimatikan.

## Alur pemakaian
1. Pemilik masuk, lalu **Buat toko**.
2. Pemilik menambah kasir di **Pengguna** (isi email kasir).
3. Kasir masuk dengan email itu, otomatis terhubung ke toko pemilik.
4. Isi barang dan stok awal, lalu mulai berjualan di **Kasir**.

## Pengaturan
| Tab | Isi |
|---|---|
| Akun | Profil dan tombol keluar |
| Toko | Nama, alamat, telepon, catatan kaki nota (pemilik) |
| Keamanan | Ganti password, kunci otomatis |
| Data | Backup, pulihkan, hapus semua data (pemilik) |

## Backup
Data sudah tersimpan online. Backup (.json) adalah salinan cadangan di luar server. Unduh di **Pengaturan > Data**. Memulihkan atau menghapus data harus mengetik kata konfirmasi.

## Keamanan
- Password minimal 8 karakter, berisi huruf dan angka
- Login dikunci 30 detik setelah 5 kali salah
- Keluar otomatis jika tidak aktif (atur di Pengaturan > Keamanan)
- Hanya akun Google (atau password yang dibuat dari akun Google) yang bisa masuk, jadi email orang lain tidak bisa dipakai menyamar
- Aturan Firestore: kasir hanya bisa mencatat penjualan, pemilik yang mengubah barang dan data lain

## Pasang di GitHub Pages
1. Upload semua file ke repository: `index.html`, `style.css`, `fonts.css`, `script.js`, `firebase-config.js`, `firestore.rules`.
2. Aktifkan **Settings > Pages** (branch main).
3. Di Firebase Console:
   - **Authentication > Sign-in method**: aktifkan Google dan Email/Password
   - **Authentication > Settings > Authorized domains**: tambahkan `namakamu.github.io`
   - **Firestore Database > Rules**: tempel isi `firestore.rules`, lalu **Publish**
4. Setiap mengganti `firestore.rules`, tempel ulang dan Publish lagi.

## Batasan
- Kasir masih bisa melihat harga modal di database (tidak tampil di menu kasir).
- Email reset dikirim Firebase ke email pengguna, pemilik tidak bisa melihat link-nya.

## Struktur file
| File | Fungsi |
|---|---|
| `index.html` | Halaman utama |
| `style.css`, `fonts.css` | Tampilan dan font |
| `script.js` | Seluruh logika aplikasi |
| `firebase-config.js` | Kunci proyek Firebase |
| `firestore.rules` | Aturan keamanan database |

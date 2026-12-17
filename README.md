# Stok Tokoku

Aplikasi kasir dan pencatatan stok untuk toko. Data tersimpan di browser (localStorage).

## Apa itu Stok Tokoku?

Stok Tokoku adalah aplikasi web sederhana untuk membantu pemilik toko mengelola jualan sehari-hari: mencatat barang, menghitung stok otomatis, melayani pembeli di kasir, mencetak nota, dan melihat laporan untung rugi. Semua dikerjakan di browser, tanpa internet dan tanpa biaya langganan, jadi cocok untuk toko kecil. Tujuannya agar stok tidak salah hitung, transaksi tidak terlewat, dan pemilik tahu berapa keuntungan tokonya.

## Alur Aplikasi

1. **Pertama kali dibuka**
   Buat akun pemilik (nama toko, username, password). Aplikasi menampilkan **kode pemulihan** yang harus disimpan.

2. **Masuk (login)**
   Masuk sebagai **pemilik** (akses penuh) atau **kasir** (hanya kasir, barang, transaksi). Password bisa dilihat dengan tombol mata. Jika lupa, pakai **Lupa password** (kode pemulihan) atau **Pulihkan akun** (file backup).

3. **Isi data barang**
   Menu **Barang**: tambah barang beserta harga modal, harga eceran/grosir, stok minimum, dan satuan (mis. 1 dus = 48 pcs).

4. **Atur stok**
   Menu **Stok**: catat barang masuk (belanja/restok) dan barang keluar (rusak/hilang). Stok dihitung otomatis dari catatan ini.

5. **Jualan di kasir**
   Menu **Kasir**: pilih mode eceran atau grosir, klik barang, isi jumlah dan uang bayar, lalu bayar.
   Setelah itu otomatis: nota dibuat, stok berkurang, transaksi tercatat.

6. **Cek hasil**
   - **Dashboard**: penjualan hari ini, keuntungan, stok menipis.
   - **Transaksi**: riwayat nota, bisa cetak atau batalkan (stok dikembalikan).
   - **Laporan**: harian, bulanan, atau rentang tanggal, bisa diunduh CSV.

7. **Amankan data**
   Menu **Pengaturan**: unduh backup `.json` secara rutin, atur data toko, ganti password.

## Kegunaan Backup Data

Data toko hanya disimpan di browser perangkat ini, tidak di internet. Backup adalah salinan seluruh data (barang, stok, transaksi, akun) dalam satu file `.json`.

Kenapa penting:
- **Data aman**: kalau cache/data browser terhapus, browser di-reset, atau komputer rusak, data tidak ikut hilang.
- **Pindah perangkat**: unduh backup di perangkat lama, lalu pulihkan di perangkat baru.
- **Pulihkan akun**: kalau lupa password dan kode pemulihan, file backup bisa mengembalikan semuanya.
- **Arsip**: simpan backup per bulan sebagai cadangan catatan usaha.

Cara pakai:
- **Backup**: Pengaturan > Unduh backup. Simpan file di flashdisk atau Google Drive.
- **Restore**: Pengaturan > Pulihkan dari backup (atau **Pulihkan akun** di halaman login), lalu pilih file `.json`.
- Restore **menimpa** data yang ada, jadi pastikan file yang dipilih benar.
- Disarankan backup sekali seminggu. Dashboard akan mengingatkan jika sudah lama tidak backup.

## Kode Pemulihan

Kode unik yang muncul saat akun dibuat. Dipakai di **Lupa password** untuk membuat password baru tanpa file backup. Simpan di tempat aman dan jangan dibagikan.

## Hak Akses

| Menu | Pemilik | Kasir |
|---|---|---|
| Dashboard, Kasir, Barang, Transaksi, Pengaturan | ya | ya |
| Stok, Laporan, Pengguna | ya | tidak |

## Ringkas

```
Buat akun -> Login -> Isi barang -> Stok masuk -> Kasir -> Nota + stok berkurang -> Laporan -> Backup
```

## Mode Demo

Di halaman login pilih **Coba mode demo**. Datanya contoh dan terpisah dari data asli.
Pemilik: `pemilik` / `pemilik123`, kasir: `kasir` / `kasir123`.

# 🚗 Product Requirements Document (PRD)
## Sistem Informasi Management StockYard Kendaraan — PT Astra International Tbk (Daihatsu Sales Operation / DSO Area Lampung)

---

## 1. Metadata Dokumen

| Atribut | Spesifikasi Resmi |
| :--- | :--- |
| **Nama Sistem** | Management StockYard (Astra Daihatsu DSO Lampung) |
| **Unit Kerja / Instansi** | PT Astra International Tbk — Daihatsu Sales Operation (DSO) Area Lampung |
| **Cakupan Wilayah** | Sentra DSO Lampung (`ALL`), 5 Cabang Resmi (`D660 - Ahmad Yani`, `D661 - Soekarno Hatta`, `D662 - Bandar Jaya`, `D663 - Lampung Utara`, `D664 - Lampung Timur`), & Pengiriman Eksternal (`Luar Lampung`) |
| **Versi Aplikasi** | `v2.27 PRO Enterprise` (PWA Cache `stockyard-pwa-v1.9.11` • Manifest ID `management-stockyard-dso-lampung-v3`) |
| **Platform** | Progressive Web App (PWA) Cross-Platform: Mobile Android, iOS (Safari Home Screen), & Desktop PC/Laptop (Windows / macOS) |
| **Arsitektur** | Three-Tier Serverless (Modular Vanilla JS + Tailwind CSS ➔ Vercel Reverse Proxy `/api/proxy` ➔ Google Apps Script + Google Sheets + Google Drive + Gmail API) |
| **Status Dokumen** | **Final / Production-Ready** (Disusun 100% sesuai implementasi kode sumber aktual per 17 Desember 2026) |
| **Dokumen Pendamping** | [BLUEPRINT.md](./BLUEPRINT.md) (Rekayasa Teknis End-to-End) & [LAPORAN_PKL.md](./LAPORAN_PKL.md) (Laporan PKL Bab I–V) |

---

## 2. Ringkasan Eksekutif & Permasalahan Operasional

### 2.1 Latar Belakang Masalah Bisnis
Operasional pengelolaan persediaan fisik kendaraan baru (*stockyard*) pada **PT Astra International Tbk — Daihatsu Sales Operation (DSO) Area Lampung** melibatkan keluar-masuk kendaraan berfrekuensi tinggi setiap hari lintas 5 cabang operasional (`D660`–`D664`) serta pengiriman lintas provinsi (*Luar Lampung*). Sebelum sistem ini dibangun, pencatatan lapangan menghadapi 6 kendala utama:
1. **Kesalahan Baca & Ketik VIN Manual:** Pencatatan 17 digit Nomor Rangka (*Vehicle Identification Number* / VIN) dan Nomor Mesin di buku log pos *security* sering tertukar antara karakter `0`/`O` dan `1`/`I`, ditambah stiker kaca Daihatsu memuat 5–7 baris barcode bertumpuk.
2. **Duplikasi Data & Selisih Stok:** Unit yang sudah tercatat masuk rentan diinput ulang karena belum ada validasi *Last State* secara langsung di gerbang pool.
3. **Blind Spot Unit *In-Transit* Antar-Cabang & Luar Lampung:** Admin DSO tidak memiliki papan pemantauan real-time untuk melihat unit yang sedang bergerak (*OKK* / *SPPDC Eksternal*), durasi tempuh, maupun peringatan keterlambatan SLA.
4. **Arsip Foto Tersebar & Tidak Audit-Ready:** Foto fisik kendaraan dan dokumen legal (**SPPDC**, **BSTKB**, **OKK**) dikirim terpisah melalui grup pesan instan sehingga sulit dilacak dan rawan terhapus.
5. **Rekapitulasi Laporan Harian Lambat:** Penggabungan laporan dari 5 cabang ke format Excel/PDF berkop resmi memakan waktu 45–60 menit setiap hari.
6. **Risiko Bentrok Data Bersamaan (*Concurrency*):** Pencatatan simultan dari beberapa pos cabang berisiko saling menimpa jika tidak dilindungi mekanisme penguncian transaksi atomik.

### 2.2 Visi Produk
Menghadirkan ekosistem aplikasi web modern berbasis **Progressive Web App (PWA)** yang ringan, instan, bebas biaya sewa server bulanan, dan mampu mendigitalisasi seluruh siklus hidup kendaraan di *stockyard* — mulai dari pemindaian kamera di gerbang pool, pelacakan *In-Transit* real-time, pengarsipan foto otomatis ke Google Drive, hingga pengiriman laporan eksekutif PDF & Excel otomatis setiap pagi pukul 08:00 WIB.

### 2.3 Ruang Lingkup Produk (*In-Scope vs Out-of-Scope*)

| Kategori | Cakupan Fitur |
| :--- | :--- |
| **In-Scope (Masuk Lingkup Sistem)** | • Autentikasi 6 akun resmi berbasis server (`DSO LAMPUNG`, `D660`–`D664`) + proteksi *anti brute-force* 60 detik.<br>• Pemindaian ganda (*Native Hardware `BarcodeDetector`*, *ZXing MultiFormat*, & *Tesseract OCR*) dengan filter VIN `MHK...` & alarm anti-duplikat multi-sensor.<br>• Pencatatan mutasi 17 kolom (`Unit Masuk` / `Unit Keluar`), dokumen (`SPPDC`, `BSTKB`, `OKK`), foto fisik unit & foto dokumen terkompresi ke Google Drive.<br>• Dashboard Eksekutif (Hero Carousel 13 Model, Filter Periode, 4 KPI, Grafik Donat Interaktif, Okupansi 120 Slot Yard).<br>• Inventory Dual-Mode: Katalog 13 Model (+ Detail Model) & **Radar Logistik In-Transit Kanban 3 Kolom** (+ Rute Luar Lampung & Modal Validasi Selesai).<br>• Riwayat Audit lengkap + Ekspor langsung **PDF (`jsPDF`)** & **Excel (`.xlsx` via `ExcelJS`)** berkop Astra Daihatsu berfoto.<br>• Otomatisasi laporan harian terjadwal 08:00 WIB via Gmail API, Notifikasi Native Android/Desktop, & Instalasi PWA lintas platform. |
| **Out-of-Scope (Di Luar Lingkup v2.27)** | • Integrasi langsung ke API ERP/DMS inti PT Astra International pusat (SAP/DMS).<br>• Pencatatan transaksi keuangan/harga jual unit, kredit leasing, atau manajemen faktur pajak pelanggan.<br>• Pelacakan koordinat GPS perangkat keras (*hardware GPS tracker*) yang tertanam pada truk pengangkut (*car carrier*).<br>• Manajemen akun individual per nomor pegawai (NPK) — sistem secara sengaja memakai akun cabang universal agar pergantian shift security berjalan tanpa hambatan. |

---

## 3. Aktor Pengguna, User Stories & Matriks Hak Akses (RBAC)

Sistem menerapkan prinsip **Role-Based Access Control (RBAC)** dan *Least Privilege* yang dievaluasi terpusat melalui `AppState.isAdmin()` (`assets/js/state.js`) dan diterapkan pada antarmuka oleh `UI.syncRoleBranchUI()` (`assets/js/ui.js`).

### 3.1 Aktor Pengguna & User Stories

#### A. Admin Head / Branch Manager (`Username: DSO LAMPUNG`, Role: `Admin`)
- **US-ADM-01:** Sebagai Admin DSO, saya ingin memantau total stok, unit masuk, unit keluar, dan okupansi pool dari seluruh 5 cabang (`D660`–`D664`) secara real-time di satu Dashboard agar dapat mengambil keputusan distribusi cepat.
- **US-ADM-02:** Sebagai Admin DSO, saya ingin melihat papan Kanban **Radar Logistik In-Transit** untuk melacak unit yang sedang dikirim antar-cabang maupun ke **Luar Lampung**, lengkap dengan timer perjalanan dan indikator keterlambatan SLA.
- **US-ADM-03:** Sebagai Admin DSO, saya ingin memvalidasi penyelesaian pengiriman unit **Luar Lampung** melalui modal konfirmasi resmi agar siklus status unit tertutup rapi.
- **US-ADM-04:** Sebagai Admin DSO, saya ingin mengatur jadwal kirim laporan harian, daftar email penerima per cabang, serta matriks durasi SLA perjalanan antar-cabang tanpa bisa diubah oleh petugas lapangan.
- **US-ADM-05:** Sebagai Admin DSO, saya ingin memeriksa status kesehatan koneksi Cloud/Vercel Proxy dan mengekspor laporan PDF/Excel master semua cabang dalam 1 klik.

#### B. Petugas Security Cabang (`Username: D660` s/d `D664`, Role: `User`)
- **US-SEC-01:** Sebagai Security Cabang, saya ingin login menggunakan akun cabang universal tanpa input NPK agar pergantian regu jaga berlangsung cepat.
- **US-SEC-02:** Sebagai Security Cabang, saya ingin memindai stiker kaca mobil Daihatsu dengan kamera HP (Barcode atau OCR) agar 17 digit VIN dan No. Mesin terisi otomatis tanpa salah ketik.
- **US-SEC-03:** Sebagai Security Cabang, saya ingin langsung mendapat peringatan suara dan getar jika tidak sengaja memindai unit duplikat agar tidak terjadi kesalahan input.
- **US-SEC-04:** Sebagai Security Cabang, saya ingin memotret bukti fisik mobil dan surat jalan (**SPPDC/BSTKB/OKK**) langsung dari form agar terunggah otomatis ke Google Drive.
- **US-SEC-05:** Sebagai Security Cabang, saya ingin melihat dan mengekspor riwayat mutasi khusus cabang saya sendiri untuk serah terima laporan shift harian.

### 3.2 Matriks Hak Akses (RBAC) Akurat Sesuai Kode

| Fitur / Modul | Admin DSO (`DSO LAMPUNG`) | Security Cabang (`D660`–`D664`) | Mekanisme Penegakan di Kode |
| :--- | :---: | :---: | :--- |
| **Login & Edit Nama/Foto Profil** | ✅ Penuh | ✅ Nama & Foto Saja | `UI.saveProfileData()` mengunci `branch` & `role` untuk non-Admin. |
| **Filter & Lihat Dashboard / Riwayat** | ✅ Semua 5 Cabang (`all` / per cabang) | 🔒 Terkunci Cabang Sendiri | `dashFilterBa`, `invFilterBa`, `histFilterBa`, `modelFilterBa` di-`disabled` & diisi `getUserBranchCode()`. |
| **Scan Barcode/OCR & Simpan Mutasi** | ✅ Bebas Pilih 5 Cabang Asal | ✅ Cabang Asal Terkunci (`TERKUNCI: D66x`) | `UI.syncRoleBranchUI()` & `UI.openOptionPicker('noBa')` menolak perubahan cabang asal oleh User. |
| **Inventory — Katalog 13 Model & Detail** | ✅ Semua Cabang | ✅ Cabang Sendiri | `viewInventory` & `viewModelDetail` memfilter berdasarkan `isBranchMatch()`. |
| **Inventory — Tab Radar In-Transit Kanban** | ✅ Tampil & Kelola | ❌ Disembunyikan Total | `UI.syncRoleBranchUI()` menyembunyikan `#invViewModeSwitcherCard` & `#inventoryBranchesView`. |
| **Ekspor Laporan PDF & Excel** | ✅ Semua / Terfilter | ✅ Khusus Cabang Sendiri | `exportHistoryPDF()` & `exportHistoryExcel()` mengikuti data terfilter cabang aktif. |
| **Otomatisasi Laporan (Jadwal & Email)** | ✅ Edit Penuh | 🔒 Read-Only (Terkunci) | `openEditScheduleModal()` & `openEditTargetEmailModal()` mengecek `AppState.isAdmin()`. |
| **Durasi Perjalanan SLA Antar-Cabang** | ✅ Tampil & Edit | ❌ Disembunyikan Total | Kartu `adminTransitSettingsCard` disembunyikan untuk non-Admin. |
| **Status Koneksi Cloud & Database** | ✅ Tampil & Cek | ❌ Disembunyikan Total | Kartu `adminCloudHealthCard` disembunyikan untuk non-Admin. |
| **Notifikasi Native & Pasang Aplikasi PWA** | ✅ Semua Cabang | ✅ Khusus Cabang Sendiri | `NotificationService` menyaring mutasi & delay SLA sesuai peran aktif. |

---

## 4. Peta Navigasi & Alur Pengguna (User Flow)

### 4.1 Peta Navigasi Aplikasi (*Application Site Map*)

```mermaid
flowchart TD
    LOGIN["Portal Login Enterprise\n(enterpriseLoginPortal)"] -->|"Auth Sukses"| SHELL["App Shell (Floating Desktop Header / Mobile Bottom Nav)"]

    SHELL --> DASH["1. Dashboard\n(viewDashboard)\n• Hero Carousel 13 Model\n• Filter Periode & Cabang\n• 4 KPI & Grafik Donat\n• Okupansi Yard & Aktivitas"]
    SHELL --> INV["2. Inventory\n(viewInventory)"]
    SHELL --> SCAN["3. Tombol Scan Unit\n(scannerModal)\n• Dual Barcode/OCR\n• Form 11–13 Kolom\n• Upload Foto Unit & Dok"]
    SHELL --> HIST["4. Riwayat Audit\n(viewHistory)\n• Filter Multi-Kriteria\n• Tabel 10 Kolom\n• Ekspor PDF & Excel"]
    SHELL --> SET["5. Pengaturan\n(viewSettings)\n• 8 Kartu 1-Kolom\n• Edit Profil\n• PWA, Otomatisasi, SLA,\n  Notif, Cloud, Logout"]

    INV --> CAT["Mode Katalog 13 Model\n(inventoryCatalogView)"]
    INV --> RADAR["Mode Radar In-Transit\n(inventoryBranchesView)\n[Admin Only]\n• 3-Kolom Kanban\n• Drawer Stok Fisik\n• Modal Luar Lampung"]
    CAT -->|"Klik Model"| DETAIL["Detail & Audit Per Model\n(viewModelDetail)"]
```

> **[REMINDER DIAGRAM — PIC: TIM UI/TEKNIS]:** Render kode Mermaid di atas menjadi gambar PNG melalui Mermaid Live Editor untuk dimasukkan sebagai Gambar 4.1.

### 4.2 Alur Utama Pengguna (*End-to-End Mutation & Transit User Flow*)

```mermaid
flowchart LR
    U1["1. Buka Aplikasi PWA\n& Login Cabang"] --> U2["2. Ketuk Tombol\nScan Unit"]
    U2 --> U3["3. Bidik Barcode Kaca\n/ Mode OCR Teks"]
    U3 --> U4{"4. Evaluasi Last State\n(evaluateMutationAllowed)"}
    U4 -- "Duplikat" --> U5["Alarm 440Hz + Getar\nTombol Submit Terkunci"]
    U4 -- "Valid" --> U6["5. Isi Dokumen (SPPDC/BSTKB/OKK),\nTujuan & Foto Unit + Dokumen"]
    U6 --> U7["6. Klik Simpan & Verifikasi\n(Mutex Lock + Sync Cloud)"]
    U7 --> U8{"7. Unit Keluar\nOKK / Luar Lampung?"}
    U8 -- "Ya" --> U9["Masuk Kanban\nSedang Di Jalan (Timer SLA)"]
    U9 --> U10["8. Konfirmasi Tiba Cabang /\nValidasi Selesai Luar Lampung"]
    U8 -- "Tidak (Masuk / BSTKB)" --> U11["Stok & Riwayat Audit\nTerbarui Realtime + Email"]
```

> **[REMINDER DIAGRAM — PIC: TIM UI/TEKNIS]:** Render kode Mermaid di atas menjadi gambar PNG melalui Mermaid Live Editor untuk dimasukkan sebagai Gambar 4.2.

---

## 5. Spesifikasi Fungsional Detail per Menu / Modul

### 5.1 Modul Autentikasi & Portal Login Enterprise (`enterpriseLoginPortal`)
- **Tampilan & Mode Input:** Menyediakan 2 tab mode login — **Pilih Cabang** (grid kartu 6 akun resmi `DSO LAMPUNG`, `D660`–`D664` dengan badge peran & avatar) dan **Input Manual**.
- **Komponen Form:** Input username, input kata sandi dengan tombol toggle visibilitas (*show/hide*), checkbox *Ingat Saya*, serta tombol submit dengan spinner animasi.
- **Validasi & Keamanan:** Verifikasi *server-first* ke Apps Script (`action=login`). Jika gagal **3 kali berturut-turut**, `UI.startLoginLockoutCountdown(60)` mengunci tombol login selama **60 detik** (*anti brute-force*).

> **[REMINDER SCREENSHOT — PIC: TIM UI]**
> - **Nomor & Judul:** Gambar 5.1 Tampilan Portal Login Enterprise (Pemilih Cabang Cepat)
> - **Target Screenshot:** Buka aplikasi live -> pastikan kondisi belum login (atau klik Logout) sehingga muncul `enterpriseLoginPortal` -> tampilkan kondisi tab `Pilih Cabang` dengan kartu `DSO LAMPUNG` terpilih.
> - **Catatan:** Pastikan data sensitif asli perusahaan disamarkan jika perlu.

### 5.2 Navigasi Global & Header Adaptif
- **Desktop (`>= 768px`):** Menggunakan *Floating Solid White Pill Header* (`rounded-[22px]`) dengan logo resmi Daihatsu, menu navigasi tengah seragam (**`Dashboard` · `Inventory` · `History` · `Settings`**) terisolasi dalam slot `flex-1` beranimasi **Circular-to-Pill** (`40px` lingkaran saat tidak aktif ➔ melebar mulus menjadi pil biru saat aktif), tombol cepat **Scan Unit**, Lonceng Notifikasi Email (dengan titik merah `#headerNotifBadgeDot`), Badge Peran, dan Avatar Profil berlebar tetap (*fixed-width*) agar tidak pernah bergeser atau terpotong saat berpindah menu. Pada jendela desktop sempit (`768px–1023px`), label diringkas otomatis (`StockYard`, `Scan`, `Admin`) agar tetap proporsional.
- **Mobile (`< 768px`):** Header atas ringkas (`StockYard • DSO Lampung`) + *Bottom Navigation Bar* (`Dashboard`, `Inventory`, tombol tengah **FAB Scanner** beranimasi aura `pulseAura`, `History`, `Settings`) + dukungan gestur *Pull-to-Refresh*. Judul halaman otomatis menyesuaikan menjadi label ringkas (`Inventory`, `History`, `Settings`) pada layar mobile agar tidak terpotong, sementara pada desktop menampilkan judul lengkap.
- **Transisi Tab 60fps (`UI.switchTab`):** Menggunakan animasi GPU `.tab-view-enter` (`0.22s`), penundaan render konten 1 frame (`requestAnimationFrame`), penghapusan render off-screen berlebih, visibilitas instan `.scroll-reveal`, serta *throttle* sinkronisasi jaringan (maksimal 1x per 15 detik) agar perpindahan antar menu berjalan instan tanpa jeda atau kedipan.

> **[REMINDER SCREENSHOT — PIC: TIM UI]**
> - **Nomor & Judul:** Gambar 5.2 Tampilan Floating Desktop Header & Animasi Navigasi Circular-to-Pill
> - **Target Screenshot:** Buka aplikasi live di browser desktop -> tampilkan bagian atas layar (header mengambang) saat tab `Dashboard` atau `Inventory` aktif dengan semua ikon navigasi terlihat jelas.
> - **Catatan:** Pastikan data sensitif asli perusahaan disamarkan jika perlu.

### 5.3 Menu Dashboard (`viewDashboard`)
- **Hero Carousel 13 Model:** Slider visual HD seluruh 13 model Daihatsu dengan *auto-scroll*, tombol navigasi kiri/kanan, indikator dots, serta badge live jumlah `Masuk`, `Keluar`, dan `Total Stok` per model.
- **Filter Periode & Cabang:** Tombol filter cepat 1-tap (*Hari Ini*, *Bulan Ini*, *Semua*, *Kustom*) + dropdown Tanggal/Bulan/Tahun + pemilih Cabang (terkunci untuk Security).
- **4 Kartu KPI Strip:** Menampilkan `Total Stok Fisik`, `Unit Masuk`, `Unit Keluar`, dan `Status Pool` (`Tersedia` / `Kosong`).
- **Grafik Donat Distribusi Interaktif:** Grafik SVG interaktif mendukung *hover* (desktop) & *touch swipe* (mobile) yang memperbarui kapsul persentase mengambang serta **Kartu Preview Mobil Dinamis** lengkap dengan pintasan ke Riwayat/Stok model tersebut.
- **Status Okupansi Yard & Aktivitas Terbaru:** Progress bar okupansi terhadap kapasitas **120 slot yard** (indikator warna indigo/amber/merah), penghitung `DO Siap Verifikasi` & `BASTK Valid`, serta feed log mutasi terbaru.

> **[REMINDER SCREENSHOT — PIC: TIM UI]**
> - **Nomor & Judul:** Gambar 5.3 Tampilan Menu Dashboard Eksekutif (Hero Carousel, KPI & Grafik Donat)
> - **Target Screenshot:** Buka aplikasi live -> masuk ke tab `Dashboard` (`viewDashboard`) -> tampilkan kondisi filter `Semua` atau `Hari Ini` aktif sehingga Hero Carousel, 4 KPI, dan Grafik Donat beserta Kartu Preview Mobil terlihat penuh.
> - **Catatan:** Pastikan data sensitif asli perusahaan disamarkan jika perlu.

### 5.4 Menu Inventory — Katalog 13 Model & Detail Model (`viewInventory` & `viewModelDetail`)
- **Floating Pill Switch (Admin):** Sakelar pil mengambang terpusat untuk beralih antara mode **Katalog Model** dan **In-Transit** (dengan ikon truk pengiriman).
- **Katalog 13 Model:** Pencarian model real-time, filter status (*Semua*, *Tersedia*, *Kosong*), filter cabang, dan grid kartu 13 lini Daihatsu (foto resmi, kategori, stok fisik, masuk, keluar).
- **Halaman Detail Model (`viewModelDetail`):** Terbuka saat kartu model diklik; memuat KPI khusus model, tab filter (`Semua / Masuk / Keluar`), filter tanggal/cabang, pencarian VIN/Mesin/PIC, serta tabel 10 kolom lengkap dengan baris ringkasan total (`tfoot`).

> **[REMINDER SCREENSHOT — PIC: TIM UI]**
> - **Nomor & Judul:** Gambar 5.4 Tampilan Inventory Mode Katalog 13 Model Daihatsu
> - **Target Screenshot:** Buka aplikasi live -> masuk ke tab `Inventory` (`viewInventory`) -> pastikan mode `Katalog Model` aktif dan grid kartu kendaraan Daihatsu tampil rapi.
> - **Catatan:** Pastikan data sensitif asli perusahaan disamarkan jika perlu.

### 5.5 Menu Inventory — Radar Logistik & Flight Board In-Transit (`inventoryBranchesView` — Admin Only)
- **4 KPI Radar & Peta 5 Pool DSO:** Menampilkan `Sedang Di Jalan (OTW)`, `Tiba Di Pool`, `Rata-Rata Waktu (SLA Rute)`, `Jaringan Pool DSO (5 Cabang)`, serta strip interaktif 5 cabang (`D660`–`D664`) yang dapat diklik untuk menyaring rute dan membuka **Drawer Tabel Stok Fisik Anti-Wrap (`min-w-[880px]`)**.
- **3-Kolom Kanban Simetris (`items-stretch`):**
  1. **Pool Asal:** Unit yang baru keluar dari cabang asal.
  2. **Sedang Di Jalan (In-Transit):** Kartu unit aktif bergerak antar-cabang atau **Luar Lampung**, lengkap dengan rute asal ➔ tujuan, timer perjalanan live, status SLA (*On-Track* vs *Melebihi Estimasi*), tombol **Konfirmasi Tiba** (cabang DSO), atau tombol **Validasi Selesai (Unit Telah Diterima)** via **Modal Konfirmasi Astra Daihatsu** khusus rute Luar Lampung.
  3. **Tiba di Tujuan:** Unit yang telah selesai diverifikasi masuk di pool tujuan / diterima di luar Lampung.

> **[REMINDER SCREENSHOT — PIC: TIM UI]**
> - **Nomor & Judul:** Gambar 5.5 Tampilan Radar Logistik & Flight Board In-Transit (Kanban 3 Kolom)
> - **Target Screenshot:** Login sebagai Admin (`DSO LAMPUNG`) -> masuk ke tab `Inventory` -> klik switch `In-Transit` (`inventoryBranchesView`) -> tampilkan KPI Radar, strip 5 pool DSO, dan 3 kolom Kanban simetris.
> - **Catatan:** Pastikan data sensitif asli perusahaan disamarkan jika perlu.

### 5.6 Modul Pemindai Dual-Engine & Form Verifikasi Mutasi (`scannerModal`)
- **Kontrol Kamera & Dual-Engine:** Resolusi 720p continuous-focus, zoom `1x/1.5x/2x`, *Tap-to-Focus*, senter/torch, tombol switch mode **Barcode Auto** (*Hardware BarcodeDetector* + *ZXing MultiFormat*) dan **Baca Teks Stiker (OCR)** (*Tesseract.js* + ambil dari galeri), serta tombol tempel clipboard VIN/Mesin.
- **Form Verifikasi Mutasi Ketat (11–13 Kolom Wajib):**
  1. Nomor Rangka (VIN) & 2. Nomor Mesin
  3. Jenis Mutasi (`Unit Masuk` / `Unit Keluar`) & 4. Jenis Dokumen (`SPPDC`, `BSTKB`, `OKK`)
  5. Model Kendaraan (13 Model) & 6. Warna Mobil (10 warna standar + ketik kustom) — via *Bottom Sheet Option Picker*
  7. Cabang Asal (`D660`–`D664`, terkunci untuk Security) & 8. Nama Petugas Lapangan
  9. **Cabang Tujuan Pengiriman** (muncul otomatis pada `Unit Keluar` OKK/SPPDC; menolak cabang tujuan = cabang asal; mendukung opsi **Luar Lampung** dengan input kota tujuan & preset SLA 1–4 Hari)
  10. Foto Fisik Unit & 11. Foto Dokumen (kamera langsung / galeri, kompresi otomatis Canvas; otomatis tersimpan ke sub-folder Google Drive **`Foto_Fisik_Unit`** & **`Foto_Dokumen_Mutasi`** dengan penamaan informatif `UNIT_<MASUK/KELUAR>_<BA>_<MODEL>_<VIN>_<TS>.jpg` dan `DOC_<TIPE>_<MASUK/KELUAR>_<BA>_<VIN>_<TS>.jpg`)
  12. Catatan Kondisi Unit.
- **Auto-Sync Data Unit Sebelumnya (`window.autoSyncUnitDataFromHistory`):** Saat petugas memindai ulang VIN atau No. Mesin unit yang sudah tercatat `Unit Masuk` lalu mengalihkan jenis mutasi ke **`Unit Keluar`** (atau sebaliknya saat menerima unit transit `OKK` ke **`Unit Masuk`**), sistem otomatis menyinkronkan **Model Kendaraan**, **Warna Mobil** (termasuk swatch warna), pasangan **VIN/No. Mesin** yang belum terbaca, serta **Cabang Asal** (khusus Admin) sesuai data riwayat sebelumnya sehingga mencegah kesalahan input manual dan ketidakcocokan data.
- **Validasi Real-Time (`window.checkMutationFormCompleteness`):** Tombol *Simpan & Verifikasi* tetap `disabled` hingga seluruh kolom wajib terisi dan lolos cek anti-duplikat `AppState.evaluateMutationAllowed()`.

> **[REMINDER SCREENSHOT — PIC: TIM UI]**
> - **Nomor & Judul:** Gambar 5.6 Tampilan Modal Dual Scanner & Formulir Verifikasi Mutasi
> - **Target Screenshot:** Buka aplikasi live -> klik tombol `Scan Unit` (`scannerModal`) -> tampilkan viewfinder kamera + formulir mutasi dengan VIN, Jenis Dokumen `OKK`/`SPPDC`, serta pratinjau Foto Unit & Dokumen terisi.
> - **Catatan:** Pastikan data sensitif asli perusahaan disamarkan jika perlu.

### 5.7 Menu Riwayat Audit & Ekspor Dokumen Resmi (`viewHistory`)
- **Toolbar Filter & Pencarian:** Subjudul menjelaskan cakupan audit lengkap (*"Rekapitulasi mutasi unit masuk/keluar, No. Rangka (VIN), petugas PIC, serta dokumen SPPDC, BSTKB, & OKK"*). Toolbar menggunakan proporsi grid adaptif `3 : 3 : 6` dengan 4 dropdown proporsional (`1fr : 1fr : 1fr : 1.35fr`) untuk **Tanggal**, **Bulan**, **Tahun**, dan **Semua Cabang** sehingga seluruh teks filter tampil utuh tanpa terpotong, disertai pencarian bebas dan tab segmen `Semua`, `Masuk`, dan `Keluar` dengan counter live.
- **Tabel Audit 10 Kolom:** Menampilkan ID Mutasi, Waktu, Jenis Mutasi, Kendaraan & Warna, **Lencana Bertumpuk Cabang Asal ➔ Tujuan Pengiriman**, No. Rangka & Mesin, Petugas Lapangan, Catatan, Thumbnail Foto Unit & Dokumen (klik membuka *Image Lightbox*), dan Status `Valid`.
- **Ekspor Resmi 1-Klik:**
  - **Ekspor PDF (`jsPDF` + `AutoTable`):** A4 Landscape berkop resmi PT Astra International Tbk — Daihatsu Sales Operation, 13 kolom lengkap, thumbnail foto dimuat via `/api/proxy?action=imageProxy`, baris total rekapitulasi, dan 2 blok tanda tangan (*Petugas Security* & *ADH/BM*).
  - **Ekspor Excel (`.xlsx` via `ExcelJS`):** Format identik 100% dengan PDF dengan gambar unit & dokumen tersemat langsung di dalam sel Excel.

> **[REMINDER SCREENSHOT — PIC: TIM UI]**
> - **Nomor & Judul:** Gambar 5.7 Tampilan Menu Riwayat Audit & Tombol Ekspor PDF/Excel
> - **Target Screenshot:** Buka aplikasi live -> masuk ke tab `Riwayat Audit` (`viewHistory`) -> tampilkan toolbar filter, tabel log mutasi dengan lencana Cabang Asal ➔ Tujuan serta thumbnail foto unit/dokumen, dan tombol Ekspor PDF/Excel.
> - **Catatan:** Pastikan data sensitif asli perusahaan disamarkan jika perlu.

### 5.8 Menu Pengaturan 1-Kolom & Sub-Halaman Edit Profil (`viewSettings`)
Disusun rapi dalam **1 kolom terpusat (`max-w-5xl`)** dengan urutan 8 kartu:
1. **Kartu Header Pengaturan** (judul, badge `Astra Daihatsu DSO`, lokasi cabang, versi `v2.27 PRO`).
2. **Kartu Hero Info User** + Sub-halaman **Edit Profil** (ubah nama & unggah foto terkompresi maks `500×500px` ke sub-folder **`Foto_Profil_Petugas`** dengan format `AVATAR_<USERNAME>_<NAMA>_<TS>.jpg`; foto lama dihapus otomatis via `setTrashed(true)` di Google Drive).
3. **Kartu Pasang Aplikasi (PWA):** Tombol instalasi 1-klik (`beforeinstallprompt`) untuk HP Android & Desktop PC/Laptop (Windows/Mac) serta panduan instalasi Safari iOS.
4. **Kartu Otomatisasi Laporan (*Admin Only*):** Modal **Jam Analog** untuk jadwal harian/mingguan/bulanan + Modal **Target Email Multi-Chips** per cabang (`DSO LAMPUNG`, `D660`–`D664`) + toggle *Daily Digest*.
5. **Kartu Durasi Perjalanan Unit Antar Cabang (*Admin Only*):** Manajemen matriks rute SLA *point-to-point* dinamis.
6. **Kartu Notifikasi Sistem Android:** Tombol vertikal **Izinkan Notifikasi** dan **Uji Notifikasi**.
7. **Kartu Status Koneksi Cloud & Database (*Admin Only*):** Diagnostik live Vercel Proxy & Google Apps Script.
8. **Kartu Keamanan Sesi Petugas & Logout:** Tombol keluar penuh beserta modal konfirmasi logout.

> **[REMINDER SCREENSHOT — PIC: TIM UI]**
> - **Nomor & Judul:** Gambar 5.8 Tampilan Menu Pengaturan 1-Kolom (Profil, Pasang Aplikasi, Otomatisasi & SLA)
> - **Target Screenshot:** Login sebagai Admin -> masuk ke tab `Pengaturan` (`viewSettings`) -> tampilkan susunan kartu 1-kolom mulai dari Header Pengaturan, Kartu Hero Profil, Pasang Aplikasi, hingga Otomatisasi Laporan.
> - **Catatan:** Pastikan data sensitif asli perusahaan disamarkan jika perlu.

---

## 6. Ringkasan Arsitektur Database (Google Spreadsheet Master)

Seluruh persistensi data operasional tersimpan secara terstruktur pada **5 Sheet (Tab)** di Google Spreadsheet Master yang terhubung melalui Google Apps Script:

| No | Nama Sheet / Tabel | Jumlah Kolom | Kunci Utama | Fungsi Utama dalam Sistem |
| :---: | :--- | :---: | :--- | :--- |
| **1** | `HistoryMutasi` | 17 Kolom | `ID_Mutasi` | Menyimpan seluruh log audit transaksi `Unit Masuk` & `Unit Keluar`, identitas VIN/Mesin, cabang asal & tujuan (termasuk Luar Lampung + SLA), petugas lapangan, jenis dokumen (`SPPDC`/`BSTKB`/`OKK`), serta tautan foto unit & dokumen di Google Drive. |
| **2** | `Inventory` | 6 Kolom | `Catalog_ID` | Menyimpan rekapitulasi matematis stok 13 model resmi Daihatsu dengan pemisahan `Total_Masuk`, `Total_Keluar`, dan rumus otomatis `Stock_Yard = MAX(0, Masuk - Keluar)`. |
| **3** | `UserPIC` | 10 Kolom | `ID_User` | Menyimpan daftar 6 akun operasional (`DSO LAMPUNG`, `D660`–`D664`), kata sandi yang diverifikasi di sisi server, jabatan RBAC, cabang penugasan, daftar multi-email target laporan per cabang (Kolom G), URL avatar profil, status akun, dan timestamp login terakhir. |
| **4** | `SystemConfig` | 3 Kolom (Key-Value-Desc) | `Parameter Key` | Menyimpan konfigurasi global: `TARGET_EMAIL`, `AUTO_SCHEDULE_TEXT`, `DAILY_REPORT_HOUR`, `AUTO_EMAIL_ENABLED`, durasi SLA default per cabang (`TRANSIT_TIME_D660`–`D664`), serta matriks rute dinamis `TRANSIT_ROUTES_JSON`. |
| **5** | `ReportLogs` | 12 Kolom | `ID Laporan` | Mencatat riwayat eksekusi pengiriman email rekap harian otomatis/manual (waktu kirim, periode, target email, total unit/masuk/keluar, jumlah lampiran, status `SUCCESS`/`FAILED`, keterangan, dan cabang terkait) sebagai sumber notifikasi anti-miss 24 jam di aplikasi. |

---

## 7. Kebutuhan Non-Fungsional (NFR), Acceptance Criteria & Edge Cases

### 7.1 Kebutuhan Non-Fungsional (NFR)
1. **Keamanan (*Security*):**
   - Tidak ada *hardcoded password* maupun *secret token* di sisi klien; `APPSCRIPT_URL` dan `API_SECRET_TOKEN` diisolasi pada Vercel Environment Variables (`api/proxy.js`).
   - Header keamanan HTTP aktif di `vercel.json` (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `X-XSS-Protection`, `Referrer-Policy`).
   - Proteksi *anti brute-force* (lockout 60 detik setelah 3x gagal login) dan isolasi RBAC ketat.
2. **Performa & Kapabilitas Offline (*Performance & Offline Cache*):**
   - *Instant Boot* < 1 detik menggunakan cache `localStorage` + *App Shell Pre-Cache* Service Worker (`sw.js` `stockyard-pwa-v1.9.11`) serta perpindahan tab 60fps tanpa kedipan.
   - Strategi *Stale-While-Revalidate* untuk aset statis, *Network-First* untuk HTML, dan *Network-Only* untuk endpoint API agar data stok selalu akurat.
   - Kompresi foto otomatis di sisi browser sebelum unggah sehingga ukuran payload tetap ringan di jaringan seluler lapangan.
3. **Konkurensi & Integritas Data (*Reliability*):**
   - Proteksi 5 lapis: Client Mutex (`_isSavingMutation`), Validasi *Last State* (`evaluateMutationAllowed`), Strict Form Guard, Deduplikasi `fetchInitialData`, dan *Server Atomic Lock* (`LockService.getScriptLock().tryLock(15000)` + `finally { lock.releaseLock(); }` pada `kode.gs`).
4. **Kompatibilitas & Responsivitas:**
   - Tampil optimal dari lebar `360px` (smartphone) hingga `1920px+` (desktop lebar) tanpa *horizontal overflow* maupun *phantom gap*.
   - Instalasi PWA native pada Android Chrome, iOS Safari (`apple-touch-icon` opaque via rewrite `vercel.json`), dan Windows Desktop (ikon `icon-rounded-*.png` transparan tanpa sudut putih).

### 7.2 Penanganan *Edge Cases* Lapangan
- **Jaringan Terputus Saat Simpan Mutasi:** Aplikasi tetap mencatat *Optimistic UI* di cache lokal dan menampilkan status `PENDING_OFFLINE` tanpa kehilangan data sesi.
- **Stiker Barcode Rusak / Kotor / Bertumpuk:** Petugas dapat mengaktifkan zoom `1.5x`/`2x`, *Tap-to-Focus*, senter kamera, atau beralih 1-tap ke **Mode OCR** (*Tesseract.js*) untuk membaca teks cetakan stiker secara langsung.
- **Petugas Salah Pilih Cabang Tujuan = Cabang Asal pada OKK:** Validator `checkMutationFormCompleteness()` dan `saveMutationData()` otomatis memblokir penyimpanan dengan peringatan tegas.
- **Aplikasi Tidak Dibuka Tepat Jam 08:00 WIB:** `NotificationService` menggunakan toleransi **24 jam** berbasis ID laporan unik (`_seenReportIds`) sehingga notifikasi rekap harian tetap muncul kapan pun petugas membuka aplikasi pada hari tersebut.
- **Pengguna Ganti Foto Profil Berulang Kali:** Backend secara otomatis menghapus file avatar lama di Google Drive agar kapasitas penyimpanan tetap hemat.

### 7.3 Acceptance Criteria & KPI Keberhasilan

| Indikator Keberhasilan (KPI) | Target / Kriteria Penerimaan (*Acceptance Criteria*) |
| :--- | :--- |
| **Kecepatan Pencatatan per Unit** | Proses scan hingga simpan tersinkronisasi selesai dalam **≤ 25 detik** (turun dari 3–5 menit manual). |
| **Akurasi Pencatatan VIN** | **0% kesalahan ketik VIN** berkat auto-scan Barcode/OCR + normalisasi karakter ISO. |
| **Pencegahan Duplikasi & Bentrok** | **100% duplikasi *Last State* terblokir** di gerbang & **0% kehilangan data** saat 2+ perangkat menyimpan bersamaan. |
| **Kepatuhan RBAC** | **100% fitur administratif tersembunyi/terkunci** pada akun Security (`D660`–`D664`). |
| **Keandalan Ekspor & Rekap Harian** | Ekspor PDF & Excel berfoto berhasil 100% tanpa galat CORS, dan laporan harian terkirim otomatis tepat pukul **08:00 WIB** terpartisi per cabang. |
| **Kesiapan Lintas Perangkat (PWA)** | Aplikasi dapat dipasang (*standalone*) dengan ikon bersih pada Android, iOS, dan Windows Desktop serta lolos seluruh uji responsivitas layar. |

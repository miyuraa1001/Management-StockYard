# 📐 BLUEPRINT PEMBUATAN PROJEK END-TO-END (DARI NOL SAMPAI LIVE PRODUCTION)
## Sistem Management StockYard Kendaraan — PT Astra International Tbk (Daihatsu Sales Operation / DSO Lampung)

> **Versi Blueprint:** v2.27 PRO Enterprise (PWA v1.9.3)  
> **Arsitektur:** Zero-Build Modular Vanilla JavaScript + Tailwind CSS + Vercel Serverless Reverse Proxy + Google Workspace Cloud (Google Sheets, Google Drive, Google Apps Script, Gmail API)  
> **Tujuan Dokumen:** Panduan teknis yang sangat deskriptif dan terstruktur untuk membangun ulang, mengembangkan, atau mempresentasikan proses pembuatan sistem Management StockYard dari tahap persiapan awal hingga aplikasi terpasang resmi (PWA) di HP Android, iPhone (iOS), dan Desktop PC/Laptop (Windows/Mac).

---

## 🗺️ Peta Arsitektur & Alur Pembangunan (10 Fase)

```mermaid
flowchart LR
    F0["Fase 0\nPersiapan Tools"] --> F1["Fase 1\nGoogle Sheets & Drive"]
    F1 --> F2["Fase 2\nBackend GAS (Code.gs)"]
    F2 --> F3["Fase 3\nVercel Proxy & Security"]
    F3 --> F4["Fase 4\nStruktur Folder & Aset"]
    F4 --> F5["Fase 5\nCore JS Modular"]
    F5 --> F6["Fase 6\nUI/UX Enterprise"]
    F6 --> F7["Fase 7\nPWA Cross-Platform"]
    F7 --> F8["Fase 8\nPengujian Menyeluruh"]
    F8 --> F9["Fase 9\nDeploy Vercel & Install"]
    F9 --> F10["Fase 10\nMaintenance & Troubleshoot"]
```

---

## FASE 0: Persiapan Lingkungan Kerja & Prasyarat (*Prerequisites*)

Sebelum menulis satu baris kode pun, siapkan seluruh peralatan berikut agar alur kerja (*workflow*) berjalan tanpa hambatan:

### 0.1 Perangkat Lunak & Akun Wajib
1. **Visual Studio Code (VS Code)** — Editor kode utama dengan ekstensi rekomendasi: *Live Server*, *Prettier*, dan *GitLens*.
2. **Git & Akun GitHub** — Untuk version control dan pemicu deployment otomatis (*CI/CD*) ke Vercel.
3. **Akun Google Workspace / Gmail Resmi** — Sebagai pusat database (**Google Sheets**), penyimpanan foto dokumentasi (**Google Drive**), server logika bisnis (**Google Apps Script**), dan pengirim laporan otomatis (**Gmail API**).
4. **Akun Vercel (Hobby / Pro)** — Hosting statis HTTPS berkecepatan tinggi sekaligus penyedia *Serverless Function* (`/api/proxy`) untuk menyembunyikan URL asli Google Apps Script dan kunci API.
5. **Browser Google Chrome / Microsoft Edge & Smartphone (Android/iOS)** — Untuk inspeksi DevTools, pengujian kamera scanner, serta pengujian instalasi PWA.

### 0.2 Inisialisasi Repositori Lokal
Buka terminal PowerShell / Git Bash, lalu buat folder proyek dan inisialisasi Git:

```powershell
mkdir "Management StockYard"
cd "Management StockYard"
git init
git branch -M main
```

Buat file `.gitignore` agar berkas sampah, environment rahasia lokal, dan cache OS tidak pernah terunggah ke GitHub:

```gitignore
.env
.env.local
.vercel
node_modules/
.DS_Store
Thumbs.db
*.code-workspace
```

---

## FASE 1: Perancangan & Pembuatan Database Cloud (Google Sheets & Google Drive)

Sistem ini menggunakan pendekatan **Serverless Cloud Database** berbasis Google Sheets agar tim manajemen Astra Daihatsu DSO Lampung dapat langsung memantau, memfilter, dan mengaudit data mentah secara real-time tanpa memerlukan server database berbayar (seperti VPS/RDS).

### 1.1 Membuat Folder Arsip di Google Drive
1. Buka Google Drive menggunakan akun sentra operasional.
2. Buat folder induk bernama: **`ARSIP_STOCKYARD_DAIHATSU_DSO_LAMPUNG`**.
3. Di dalamnya buat 3 sub-folder rapi:
   - `Foto_Fisik_Unit` (menyimpan foto kendaraan saat masuk/keluar)
   - `Foto_Dokumen_Mutasi` (menyimpan foto SPPDC, BSTKB, OKK)
   - `Foto_Profil_Petugas` (menyimpan avatar petugas; foto lama otomatis dihapus oleh backend saat petugas mengganti foto baru)
4. Catat **Folder ID** masing-masing (rangkaian karakter unik pada URL Drive setelah `/folders/`).
5. Atur izin akses folder foto ke **"Anyone with the link — Viewer"** agar thumbnail foto dapat dimuat di aplikasi dan laporan PDF/Excel.

### 1.2 Membuat Google Spreadsheet Master (5 Tab Resmi)
Buat Spreadsheet baru bernama **`DB_MANAGEMENT_STOCKYARD_DSO_LAMPUNG`**, lalu buat **5 sheet (tab)** dengan susunan kolom presisi berikut:

#### Tab 1: `HistoryMutasi` (17 Kolom — Log Audit Utama)
| Kolom | Header | Tipe Data | Keterangan |
| :---: | :--- | :--- | :--- |
| A | `ID_Mutasi` | String | ID unik transaksi (misal `MUT-20261214-001`) |
| B | `Timestamp` | ISO DateTime | Waktu presisi server (`YYYY-MM-DDTHH:mm:ss+07:00`) |
| C | `Tanggal` | String | Format `DD/MM/YYYY` |
| D | `Jam` | String | Format `HH:mm WIB` |
| E | `Jenis_Mutasi` | Enum | `Unit Masuk` atau `Unit Keluar` |
| F | `Dokumen` | Enum | `SPPDC`, `BSTKB`, atau `OKK` |
| G | `Model` | String | Salah satu dari 13 model resmi Daihatsu |
| H | `Warna` | String | Warna resmi kendaraan (Putih, Hitam, Silver, dll.) |
| I | `VIN` | String (17 Char) | Nomor Rangka resmi standar ISO (misal `MHK...`) |
| J | `No_Mesin` | String | Nomor Mesin kendaraan |
| K | `Cabang_Asal` | String | Kode & nama cabang (`D660 - Ahmad Yani` s/d `D664 - Lampung Timur`) |
| L | `Cabang_Tujuan` | String | Cabang penerima OKK atau `Luar Lampung (Nama Kota)` |
| M | `Status_Transit` | Enum | `In-Yard`, `In-Transit`, `Tiba`, atau `Selesai (Luar Lampung)` |
| N | `Petugas_PIC` | String | Nama petugas security / admin pelapor |
| O | `Catatan` | String | Keterangan lapangan & target SLA rute (jika Luar Lampung) |
| P | `Foto_Unit_URL` | URL | Tautan file Google Drive foto fisik kendaraan |
| Q | `Foto_Dokumen_URL` | URL | Tautan file Google Drive foto dokumen fisik |

#### Tab 2: `Inventory` (6 Kolom — Rekapitulasi Stok Matematis)
| Kolom | Header | Rumus / Mekanisme |
| :---: | :--- | :--- |
| A | `Catalog_ID` | Kode unik katalog (`CAT-01` s/d `CAT-13`) |
| B | `Model` | Nama model resmi (13 model Daihatsu) |
| C | `Kategori` | `SUV`, `MPV`, `LCGC`, `Komersial`, `City Car`, `Hybrid` |
| D | `Total_Masuk` | Akumulasi mutasi `Unit Masuk` (diperbarui atomik oleh backend & fungsi rekonsiliasi) |
| E | `Total_Keluar` | Akumulasi mutasi `Unit Keluar` |
| F | `Net_Stock` | Formula otomatis `=MAX(0, D2-E2)` |

#### Tab 3: `UserPIC` (7 Kolom — Manajemen Akun & RBAC)
Berisi 6 akun resmi operasional (`DSO LAMPUNG` sebagai `Admin`, serta `D660`, `D661`, `D662`, `D663`, `D664` sebagai `User` Security Cabang). Kolom terdiri dari: `ID_User`, `Username`, `Password_Hash` (hanya diverifikasi di server, tidak pernah dikirim ke browser), `Nama_Lengkap`, `Cabang`, `Jabatan`, dan `Avatar_URL`.

#### Tab 4: `ConfigOtomatisasi` (Parameter Sistem)
Menyimpan konfigurasi global: jadwal kirim laporan (`08:00 WIB`), status aktif *Daily Digest*, daftar email penerima per cabang (`DSO LAMPUNG`, `D660`–`D664`), serta matriks durasi SLA perjalanan antar-cabang (dalam menit).

#### Tab 5: `EmailLogs` (Log Audit Pengiriman Laporan)
Mencatat setiap pengiriman email otomatis/manual: `Log_ID`, `Timestamp`, `Cabang`, `Penerima`, `Jumlah_Unit`, `Status` (`Terkirim` / `Gagal`), dan `Pesan`. Data tab ini dibaca oleh modul notifikasi aplikasi (`notification.js`) agar pengguna menerima notifikasi rekap harian.

---

## FASE 2: Pembangunan Backend Serverless (Google Apps Script — `Code.gs`)

Buka Google Spreadsheet ➔ menu **Extensions ➔ Apps Script**. Di sinilah seluruh logika server berjalan secara gratis dan aman.

### 2.1 Komponen Inti yang Dibangun di `Code.gs`
1. **Validasi Token Rahasia (`API_SECRET_TOKEN`)**:
   - Disimpan di **Project Settings ➔ Script Properties** (bukan ditulis terbuka di kode).
   - Setiap request dari Vercel Proxy wajib menyertakan token yang cocok; jika tidak, backend langsung menolak (`401 Unauthorized`).
2. **Router `doGet(e)` & `doPost(e)`**:
   - `action=ping`: Pengecekan kesehatan cloud (*Cloud Health Check*).
   - `action=getAllData`: Mengembalikan data `historyData`, `inventoryData`, `automationConfig`, `emailLogs`, dan `transitRoutes` dalam satu paket JSON cepat.
   - `action=login`: Memverifikasi `username` & `password` terhadap tab `UserPIC` di sisi server tanpa membocorkan password ke klien.
   - `action=saveMutation`: Menyimpan transaksi scan baru.
   - `action=confirmArrival` / `action=confirmExternalDelivery`: Memperbarui status unit *In-Transit* menjadi tiba/selesai.
   - `action=updateProfile`: Memperbarui nama/foto profil dan **menghapus foto lama di Google Drive** (`DriveApp.getFileById(oldId).setTrashed(true)`).
   - `action=saveConfig` & `action=sendDailyReportNow`: Menyimpan jadwal/email/SLA dan memicu pengiriman email laporan.
3. **Proteksi Konkurensi Atomik (`LockService`)**:
   - Di dalam `saveMutation`, wajib membungkus proses baca-validasi-tulis dengan:
     ```javascript
     const lock = LockService.getScriptLock();
     lock.waitLock(15000); // Antre hingga 15 detik jika ada petugas lain menyimpan bersamaan
     try {
       // 1. Cek duplikat VIN + Jenis_Mutasi terbaru
       // 2. Upload foto Base64 ke Google Drive
       // 3. Append baris baru ke HistoryMutasi
       // 4. Update counter Total_Masuk / Total_Keluar di tab Inventory
       SpreadsheetApp.flush();
     } finally {
       lock.releaseLock();
     }
     ```
   - Mekanisme ini menjamin **nol bentrok data (*zero race condition*)** meskipun 5 pos security menyimpan unit di detik yang sama persis.
4. **Otomasi Laporan Harian PDF & Excel (`sendScheduledDailyReports`)**:
   - Mengambil seluruh mutasi 24 jam terakhir.
   - Mempartisi laporan: Admin DSO menerima rekap master 5 cabang; masing-masing cabang (`D660`–`D664`) hanya menerima lampiran eksklusif cabangnya sendiri.
   - Mengirim via `GmailApp.sendEmail()` dan mencatat hasilnya ke tab `EmailLogs`.
   - Pasang **Time-driven Trigger** harian pada pukul **07:00–08:00 WIB** melalui menu *Triggers* di Apps Script.
5. **Deploy Web App**:
   - Klik **Deploy ➔ New deployment ➔ Web app**.
   - *Execute as:* **Me** | *Who has access:* **Anyone**.
   - Salin **Web App URL** (`https://script.google.com/macros/s/.../exec`).

---

## FASE 3: Pembuatan Vercel Serverless Reverse Proxy & Konfigurasi Hosting

Agar URL Google Apps Script dan `API_SECRET_TOKEN` tidak pernah terekspos di browser pengguna, kita menggunakan Vercel Serverless Function sebagai perantara (*Reverse Proxy*).

### 3.1 Membuat `api/proxy.js`
Buat folder `api/` dan file `api/proxy.js`:
- Menerima request `GET` dan `POST` dari frontend di endpoint `/api/proxy`.
- Membaca `process.env.APPSCRIPT_URL` dan `process.env.API_SECRET_TOKEN` dari *Environment Variables* Vercel.
- Menyisipkan token rahasia sebelum meneruskan request ke Google Apps Script.
- Menyediakan jalur `action=imageProxy&fileId=...` untuk mengunduh gambar dari Google Drive menjadi stream biner yang bebas hambatan CORS saat proses ekspor PDF/Excel di browser.

### 3.2 Membuat `vercel.json`
Konfigurasi routing, rewrite ikon iOS/favicon, dan HTTP security headers:
- **Rewrites**: Memetakan `/apple-touch-icon.png`, `/apple-touch-icon-precomposed.png`, `/apple-touch-icon-180x180.png`, `/favicon.ico` langsung ke file PNG di `/assets/icons/` agar perangkat iOS Safari otomatis mengenali ikon aplikasi tanpa 404.
- **Security Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1; mode=block`, `Referrer-Policy: strict-origin-when-cross-origin`.
- **Cache Control**: `no-cache, no-store, must-revalidate` khusus untuk `/sw.js` agar pembaruan Service Worker selalu langsung terdeteksi browser; `public, max-age=0, must-revalidate` untuk `/manifest.json` dan `/assets/(.*)`.

---

## FASE 4: Perancangan Struktur Direktori & Aset Visual

Susun struktur folder proyek secara bersih tanpa folder backend lokal atau berkas sementara yang tidak terpakai:

```text
Management StockYard/
├── index.html                  # Single Page Application (SPA) Shell & Seluruh View/Modal
├── manifest.json               # Konfigurasi PWA (Nama, ID, Ikon Full-Bleed, Standalone)
├── sw.js                       # Service Worker (Offline App Shell, SWR, Push/Sync Hooks)
├── vercel.json                 # Konfigurasi Rewrite iOS, Security & Cache Headers
├── api/
│   └── proxy.js                # Vercel Serverless Reverse Proxy & Drive Image Proxy
├── assets/
│   ├── css/
│   │   └── styles.css          # Styling Custom, Animasi Circular-to-Pill Nav, & Safe Area
│   ├── icons/
│   │   ├── icon-192.png        # Ikon PWA PNG Murni 192×192 (Full-Bleed Tanpa Sudut Putih)
│   │   ├── icon-512.png        # Ikon PWA PNG Murni 512×512 (Full-Bleed Tanpa Sudut Putih)
│   │   └── badge-icon.png      # Ikon Monokrom Status Bar Notifikasi Android
│   ├── images/
│   │   ├── daihatsu-logo.png   # Logo Resmi Astra Daihatsu
│   │   ├── hero-*.jpg          # Banner Hero Carousel 13 Model Kendaraan
│   │   └── Inventory_*.jpeg    # Foto Katalog Resmi 13 Model Daihatsu
│   └── js/
│       ├── config.js           # Konstanta Cabang D660–D664, Daftar Akun, & SLA Default
│       ├── state.js            # Reactive State Manager, Cache LocalStorage, & RBAC Helpers
│       ├── api.js              # HTTP Client (Proxy/Direct Auto-Fallback) & Anti-Double Submit
│       ├── scanner.js          # Dual-Engine ZXing Barcode + Tesseract OCR + Alarm Duplikat
│       ├── notification.js     # Notifikasi Native Android/Desktop + Standarisasi Foto
│       ├── ui.js               # Rendering Seluruh View, Kanban Radar OKK, & Ekspor PDF/Excel
│       └── app.js              # Bootstrapper, Auto-Sync Background, & Event Orchestrator
├── PRD.md                      # Product Requirements Document Lengkap
├── BLUEPRINT_PEMBUATAN_PROJEK.md # Dokumen Blueprint Teknis Ini
└── LAPORAN_PKL_STOCKYARD.md    # Naskah Lengkap Laporan PKL (Bab I–V)
```

> **Catatan Penting Ikon PWA:** Pastikan `icon-192.png` dan `icon-512.png` adalah file **PNG murni (`image/png`)** berdimensi presisi (`192×192` dan `512×512`) dengan latar belakang penuh hingga ke 4 sudut (*full-bleed*), bukan JPEG yang di-rename, agar syarat `beforeinstallprompt` Chrome terpenuhi dan tidak muncul sudut putih pada shortcut Windows Desktop maupun iOS.

---

## FASE 5: Pembangunan Modul JavaScript Inti (*Core Modular Engine*)

Aplikasi dibangun menggunakan **Vanilla JavaScript ES6+ Modular** (tanpa bundler/build step yang rumit) sehingga sangat ringan, cepat dimuat di jaringan seluler lapangan, dan mudah dirawat.

### 5.1 `assets/js/config.js`
- Mendefinisikan `BRANCH_LIST` 5 cabang resmi (`D660 - Ahmad Yani`, `D661 - Soekarno Hatta`, `D662 - Bandar Jaya`, `D663 - Lampung Utara`, `D664 - Lampung Timur`).
- Mendefinisikan `DEFAULT_TRANSIT_TIMES` (estimasi waktu tempuh dalam menit) dan profil dasar `USER_ACCOUNTS` (tanpa password!).
- Menyediakan helper `CONFIG.formatBranch(ba)` untuk menormalisasi penulisan nama cabang di seluruh UI.

### 5.2 `assets/js/state.js`
- Menyimpan seluruh state aplikasi di memori (`AppState.historyData`, `AppState.inventoryData`, `AppState.vehicleCatalog` berisi 13 model Daihatsu, `AppState.userProfile`, `AppState.automationConfig`, `AppState.transitRoutes`).
- Menyediakan fungsi RBAC terpusat: `AppState.isAdmin()`, `AppState.getUserBranch()`, `AppState.getUserBranchCode()`.
- Menyimpan dan memulihkan sesi autentikasi & cache lokal (`localStorage`) agar aplikasi bisa dibuka seketika (*instant boot*) walau sinyal lemah.

### 5.3 `assets/js/api.js`
- Mengelola komunikasi HTTP ke `/api/proxy` dengan timeout aman dan *in-flight request mutex* untuk mencegah pengiriman ganda (*double submit*) jika petugas tidak sengaja mengetuk tombol Simpan dua kali.
- Menyediakan metode: `login()`, `fetchAllData()`, `saveMutation()`, `confirmArrival()`, `updateProfile()`, `saveAutomationConfig()`, `triggerDailyReport()`, dan `checkHealth()`.

### 5.4 `assets/js/scanner.js` (Dual-Engine Computer Vision)
- **Mesin 1 (Barcode Scanner)**: Memanfaatkan pustaka **ZXing (`@zxing/library`)** melalui kamera belakang beresolusi tinggi dengan dukungan tombol *Torch/Flash*.
- **Filter Cerdas (`smartFilterBarcodes`)**: Stiker kaca Daihatsu memiliki 5–7 barcode berdekatan; algoritma secara otomatis memilih kode 17 karakter berawalan `MHK` (standar VIN Daihatsu Indonesia) dan menormalisasi kesalahan baca optik (`O`➔`0`, `I`➔`1`).
- **Mesin 2 (OCR Fallback)**: Memanfaatkan **Tesseract.js v5** untuk membaca teks Nomor Rangka & Nomor Mesin langsung dari cetakan dokumen/stiker apabila barcode rusak atau tergores.
- **Proteksi Anti-Duplikat Multi-Sensor**: Begitu VIN terbaca, sistem mengecek histori mutasi secara instan. Jika terdeteksi duplikat, sistem mengeluarkan nada alarm frekuensi tinggi (1760Hz via Web Audio API), getaran haptik (`navigator.vibrate`), dan mengunci tombol simpan.
- **Kompresi Foto Lapangan**: Foto fisik unit dan foto dokumen dikompresi otomatis via HTML5 `<canvas>` sebelum diunggah agar hemat kuota dan cepat tersimpan (< 2 detik).

### 5.5 `assets/js/notification.js` (Native Notification Engine)
- **Standarisasi Foto Thumbnail (`resolveUnitPhoto`)**: Selalu memprioritaskan foto dokumentasi fisik security (`unitPhoto`), fallback ke foto katalog model (`modelPhoto`), dan terakhir ke `icon-192.png`.
- **Format Khusus Luar Lampung**: Membedakan judul & isi notifikasi kedatangan (`🏁 Unit Tiba di [Kota]: [Model]`) dan keberangkatan (`🚛 Pengiriman ke [Kota]: [Model]`) agar tidak rancu dengan mutasi internal.
- **Anti-Miss Rekap Harian 24 Jam**: Melacak ID laporan terakhir (`daihatsu_last_notified_report_id`) dengan toleransi 24 jam penuh (menghapus batas lama 15 menit) dan toleransi mutasi latar belakang 2 jam, sehingga notifikasi rekap harian 08:00 WIB selalu muncul saat pengguna membuka aplikasi.

### 5.6 `assets/js/ui.js` (Presentation, Kanban, & Document Export)
- **SPA Router (`switchTab`)**: Mengelola perpindahan antar 4 tab utama (`dashboard`, `inventory`, `history`, `settings`) + sub-halaman `viewModelDetail` tanpa reload halaman.
- **Dashboard Interaktif**: Hero Carousel 13 model dengan *auto-scroll*, filter cepat (*Hari Ini / Bulan Ini / Semua / Kustom*), 4 KPI Strip, Grafik Donat SVG interaktif yang mendukung *hover* desktop & *touch swipe* mobile, serta indikator okupansi 120 slot yard.
- **Inventory Dual-Mode**:
  - Mode 1 (**Katalog Model**): Grid 13 model Daihatsu dengan badge stok live dan halaman detail riwayat per model.
  - Mode 2 (**Radar Logistik & In-Transit Kanban** — *Admin Only*): 3 kolom Kanban simetris (*Pool Asal*, *Sedang Di Jalan* dengan timer live & indikator SLA, *Tiba di Tujuan*), dukungan pengiriman **Luar Lampung** + Modal Konfirmasi kustom Astra Daihatsu, dan Drawer Tabel Stok Fisik Anti-Wrap (`min-w-[880px]`).
- **Ekspor Dokumen Resmi Berfoto**:
  - **PDF (`jsPDF` + `AutoTable`)**: Landscape A4 berkop resmi PT Astra International Tbk — Daihatsu Sales Operation, 13 kolom lengkap, lencana asal ➔ tujuan, thumbnail foto unit & dokumen (dimuat via multi-tier CORS bypass `/api/proxy?action=imageProxy`), total rekapitulasi, dan 2 blok tanda tangan resmi (*Security* & *ADH/BM*).
  - **Excel Murni (`.xlsx` via `ExcelJS`)**: Format visual 100% identik dengan PDF, foto unit & dokumen tersemat langsung di dalam sel (*embedded image*), header biru navy `#00205B`, dan baris tanda tangan.

### 5.7 `assets/js/app.js` (Application Bootstrapper)
- Memuat cache lokal untuk tampilan instan, memeriksa sesi login (`enterpriseLoginPortal`), menjalankan sinkronisasi awal ke cloud, dan menjadwalkan *background auto-sync* berkala (tetap aktif meski tab diminimalkan) untuk menjaga kesegaran data & notifikasi.

---

## FASE 6: Pembangunan Antarmuka Enterprise (`index.html` & `assets/css/styles.css`)

### 6.1 Sistem Desain & Tipografi
- Menggunakan **Tailwind CSS** + font **Plus Jakarta Sans** dengan palet korporat Astra Daihatsu: Navy `#00205B`, Astra Red `#ED1B24`, Primary Blue `#2563EB`, dan Slate Neutral `#F8FAFC`.
- **Anti-Phantom-Gap Layout**: Setiap kontainer view utama (`viewDashboard`, `viewInventory`, `viewModelDetail`, `viewHistory`, `settingsMainView`) menggunakan pola `[&:not(.hidden)]:flex flex-col gap-*` (bukan `space-y-*`) sehingga elemen anak pertama yang berstatus `.hidden` tidak pernah menciptakan ruang kosong tak terlihat di bagian atas halaman.

### 6.2 Floating Desktop Header & Navigasi Adaptif
- **Desktop (`>= 768px`)**: Header mengambang (*floating solid white pill* `rounded-[22px]`) dengan navigasi tengah bergaya **Circular-to-Pill** — tombol tidak aktif berbentuk lingkaran sempurna (`40px × 40px`) dan melebar mulus dengan transisi `cubic-bezier(0.22, 1, 0.36, 1)` menjadi pil biru saat aktif.
- **Adaptasi 3 Tingkat Layar Desktop**:
  - `md` (`768px–1023px`, jendela diperkecil): Judul ringkas `StockYard / DSO Lampung`, tombol `Scan`, badge `Admin` — dijamin tidak pernah meluber keluar jalur navbar.
  - `lg` (`1024px–1279px`, laptop): Judul penuh `Management StockYard / Astra Daihatsu DSO Lampung` dan tombol `Scan Unit`.
  - `xl` (`1280px+`, desktop lebar): Menampilkan penuh termasuk `Admin (Semua)` dan nama+jabatan operator di samping avatar.
- **Mobile (`< 768px`)**: Header atas ringkas (`StockYard / DSO Lampung`) + Bottom Navigation Bar dengan tombol tengah FAB Scanner beranimasi aura (`pulseAura`).

### 6.3 Tata Letak Pengaturan 1-Kolom Terstruktur
Halaman Pengaturan disusun 1 kolom terpusat (`max-w-5xl mx-auto`) dalam 8 kartu berurutan sesuai hierarki kebutuhan operasional:
1. Kartu Header Putih **Pengaturan** (dengan badge cabang & versi `v2.27 PRO`)
2. Kartu Hero Biru **Info User** (Avatar, Nama, Jabatan, Lokasi Cabang, & tombol Edit Profil)
3. Kartu **Pasang Aplikasi** (dukungan instalasi HP Android/iOS & Desktop PC/Laptop)
4. Kartu **Otomatisasi Laporan** (Jadwal Jam Analog & Target Multi-Email per cabang — *Admin Only*)
5. Kartu **Durasi Perjalanan Unit Antar Cabang** (Manajemen SLA Rute — *Admin Only*)
6. Kartu **Notifikasi Sistem Android** (Tombol Izinkan & Uji Notifikasi tersusun vertikal)
7. Kartu **Status Koneksi Cloud & Database** (*Admin Only*)
8. Kartu **Keamanan Sesi Petugas & Keluar Akun (Logout)** (Tombol Logout penuh di bawah)

### 6.4 Footer Minimalis Profesional
Di bagian bawah setiap halaman menggunakan baris hak cipta tunggal yang bersih tanpa kartu tebal:
`© 2026 Management StockYard • Astra Daihatsu DSO Lampung`

---

## FASE 7: Implementasi Progressive Web App (PWA) Cross-Platform

### 7.1 `manifest.json`
- Menetapkan `"display": "standalone"`, `"theme_color": "#00205B"`, `"background_color": "#F8FAFC"`.
- Menggunakan `"id": "management-stockyard-dso-lampung-v2"` dan ikon PNG dengan parameter versi (`?v=20261214`) untuk mencegah bentrokan cache `.ico` pada Windows Desktop.

### 7.2 `sw.js` (Service Worker `stockyard-pwa-v1.9.3`)
- **Pre-cache App Shell**: Menyimpan HTML, CSS, JS, logo, dan ikon saat event `install`.
- **Auto-Cleanup**: Menghapus cache versi lama otomatis saat event `activate`.
- **Strategi Fetch Hybrid**:
  - *Network-Only* untuk endpoint API (`/api/proxy`, `script.google.com`, `drive.google.com`) agar data stok dan mutasi selalu 100% real-time.
  - *Stale-While-Revalidate* untuk aset statis agar aplikasi terbuka dalam hitungan milidetik.
- **Kesiapan Background**: Memasang listener `push`, `notificationclick`, dan `periodicsync`.

### 7.3 Dukungan Instalasi Lintas Perangkat
- **Android Chrome / Edge & Windows Desktop**: Menangkap event `beforeinstallprompt` dan memicunya lewat tombol **"Pasang di Perangkat Ini"** di menu Pengaturan.
- **iOS Safari (iPhone / iPad)**: Menyediakan `<link rel="apple-touch-icon">` tanpa query string + rewrite di `vercel.json`, serta panduan visual *"Bagikan ➔ Tambah ke Layar Utama"*.

---

## FASE 8: Pengujian Menyeluruh (*Quality Assurance*)

Lakukan verifikasi wajib sebelum rilis ke pengguna lapangan:
1. **Uji Autentikasi & RBAC**: Login sebagai `DSO LAMPUNG` (pastikan semua menu Admin tampil) vs `D660` (pastikan tab Radar OKK, Durasi Perjalanan, dan Cloud Health tersembunyi serta Otomatisasi Laporan terkunci). Uji 3x salah password untuk memastikan lockout 60 detik aktif.
2. **Uji Dual Scanner & Anti-Duplikat**: Pindai stiker kaca mobil Daihatsu asli; pastikan VIN `MHK...` terkunci otomatis. Pindai ulang VIN yang sama untuk memastikan alarm 1760Hz & blokir duplikat bekerja.
3. **Uji Alur OKK & Luar Lampung**: Kirim unit `D661 ➔ D660`, cek kemunculannya di Kanban *Sedang Di Jalan*, lalu konfirmasi tiba. Kirim unit ke `Luar Lampung (Palembang)` dengan SLA 2 Hari, lalu selesaikan lewat Modal Konfirmasi Astra Daihatsu.
4. **Uji Concurrency**: Buka 2 perangkat berbeda dan tekan Simpan Mutasi secara bersamaan — pastikan keduanya tercatat utuh di Google Sheets tanpa saling menimpa.
5. **Uji Ekspor Dokumen**: Ekspor PDF dan Excel dari menu Riwayat Audit; verifikasi logo Daihatsu, lencana asal ➔ tujuan, foto unit & dokumen tersemat, serta blok tanda tangan.
6. **Uji Responsivitas & PWA**: Perkecil jendela browser desktop ke `768px`, `1024px`, `1280px`, dan uji di layar HP `360px`–`430px`. Uji instalasi PWA di Android, iOS, dan Windows Desktop (ikon bersih tanpa sudut putih).

---

## FASE 9: Deployment CI/CD ke GitHub & Vercel

1. **Push ke GitHub**:
   ```powershell
   git add -A
   git commit -m "release: Management StockYard v2.27 PRO Enterprise PWA"
   git push origin main
   ```
2. **Hubungkan ke Vercel**:
   - Buka [vercel.com](https://vercel.com) ➔ **Add New Project** ➔ Import repositori `Management-StockYard`.
   - Framework Preset: **Other** (Static + Serverless Functions).
   - Buka **Settings ➔ Environment Variables** dan tambahkan:
     - `APPSCRIPT_URL` = URL Web App Google Apps Script Anda
     - `API_SECRET_TOKEN` = Token rahasia yang sama dengan Script Properties di GAS
   - Klik **Deploy**. Setiap `git push` berikutnya ke branch `main` akan otomatis di-deploy dalam ±30 detik.

---

## FASE 10: Pemeliharaan & Troubleshooting Umum

| Kendala yang Mungkin Muncul | Penyebab Utama | Solusi Cepat |
| :--- | :--- | :--- |
| **Ikon Desktop Windows masih menampilkan sudut putih setelah update ikon** | Windows Explorer meng-cache file `.ico` lama berdasarkan path `_crx_<hash>` dari `manifest.id`. | Rotasi `"id"` di `manifest.json`, uninstall PWA lama lewat `chrome://apps`, `Ctrl + Shift + R`, lalu install ulang. |
| **Tombol "Pasang di Perangkat Ini" tidak memicu dialog install Chrome** | Ikon di `manifest.json` bukan PNG murni (`image/png`) atau dimensinya tidak presisi `192×192` / `512×512`. | Pastikan file benar-benar PNG asli dengan dimensi tepat `192×192` dan `512×512`, serta `sw.js` terdaftar aktif. |
| **Foto gagal tampil saat ekspor PDF/Excel** | Hambatan CORS langsung ke `drive.google.com`. | Pastikan endpoint `/api/proxy?action=imageProxy&fileId=...` aktif di Vercel dan izin folder Drive disetel *Anyone with the link*. |
| **Error "Script function not found" atau 401 saat simpan data** | Deployment Google Apps Script belum dibuat versi baru setelah edit `Code.gs`, atau `API_SECRET_TOKEN` tidak cocok. | Di Apps Script klik **Deploy ➔ Manage deployments ➔ Edit ➔ New version ➔ Deploy**, lalu samakan token di Vercel & Script Properties. |
| **Perubahan UI belum muncul di HP petugas** | Service Worker masih menyajikan cache versi lama. | Naikkan string `CACHE_NAME` di `sw.js` (misal `v1.9.3` ➔ `v1.9.4`) dan bump query `?v=` pada `<script>`/`<link>` di `index.html`. |

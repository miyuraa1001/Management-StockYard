# 📐 BLUEPRINT REKAYASA TEKNIS END-TO-END (`BLUEPRINT.md`)
## Sistem Informasi Management StockYard Kendaraan — PT Astra International Tbk (Daihatsu Sales Operation / DSO Lampung)

> **Versi Sistem:** v2.27 PRO Enterprise (PWA Cache `stockyard-pwa-v1.9.11` • Manifest ID `management-stockyard-dso-lampung-v3`)  
> **Basis Kode Aktual:** Seluruh spesifikasi pada dokumen ini disusun 100% berdasarkan inspeksi langsung (*ground-truth*) terhadap kode sumber aktif di repositori (`index.html`, `assets/css/styles.css`, `assets/js/*.js`, `api/proxy.js`, `manifest.json`, `sw.js`, `vercel.json`, serta backend Google Apps Script `kode.gs`).  
> **Cakupan Operasional:** Sentra DSO Lampung (`ALL`), 5 Cabang Resmi (`D660 - Ahmad Yani`, `D661 - Soekarno Hatta`, `D662 - Bandar Jaya`, `D663 - Lampung Utara`, `D664 - Lampung Timur`), serta Rute Pengiriman Eksternal (`Luar Lampung`).

---

## 1. Gambaran Umum Arsitektur Sistem

Sistem **Management StockYard** menerapkan **Arsitektur Serverless Tiga Lapis (*Three-Tier Serverless Web Architecture*)** berbasis *Progressive Web App (PWA)* tanpa ketergantungan framework berat (*Zero-Build Modular Vanilla JavaScript*).

### 1.1 Diagram Arsitektur End-to-End (3-Tier)

```mermaid
flowchart TB
    subgraph T1["TIER 1: Presentation & Client Runtime (Android / iOS / Windows Desktop PWA)"]
        HTML["index.html + assets/css/styles.css\n(Tailwind CSS SPA + Floating Header)"]
        CORE["Core Modular JS\nconfig.js • state.js • api.js • app.js"]
        FEAT["Feature Modules\nscanner.js (BarcodeDetector + ZXing + OCR)\nnotification.js (Native Tray & SLA Alert)\nui.js (Kanban Radar OKK + jsPDF + ExcelJS)"]
        PWA["PWA Layer\nmanifest.json (v3 Rounded Icons)\nsw.js (stockyard-pwa-v1.9.11)\nLocalStorage Cache (Instant Boot)"]
    end

    subgraph T2["TIER 2: Security & Edge Gateway (Vercel Serverless)"]
        PROXY["api/proxy.js (/api/proxy)\n• Multi-Alias Env Detection\n• API_SECRET_TOKEN Injection\n• Action Normalization\n• CORS-Free Drive imageProxy"]
        VCONF["vercel.json\n• iOS /apple-touch-icon Rewrites\n• HTTP Security Headers (DENY, nosniff)\n• No-Cache Policy untuk sw.js"]
    end

    subgraph T3["TIER 3: Serverless Backend & Cloud Persistence (Google Workspace)"]
        GAS["Google Apps Script Web App\n(doGet & doPost + LockService)"]
        GS[("Google Spreadsheet Master\n• HistoryMutasi (17 Kolom)\n• Inventory (6 Kolom)\n• UserPIC (10 Kolom)\n• SystemConfig (3 Kolom Key-Value)\n• ReportLogs (12 Kolom Audit Email)")]
        GD[("Google Drive Archive (3 Sub-Folder Otomatis)\n• Foto_Fisik_Unit (UNIT_MASUK/KELUAR_BA_MODEL_VIN_TS)\n• Foto_Dokumen_Mutasi (DOC_TIPE_MASUK/KELUAR_BA_VIN_TS)\n• Foto_Profil_Petugas (AVATAR_USER_NAMA_TS)")]
        GMAIL["Gmail API & Time-Driven Trigger\n(Rekap Harian Otomatis 08:00 WIB\n& Notifikasi Mutasi Realtime)"]
    end

    HTML <--> CORE
    CORE <--> FEAT
    CORE <--> PWA
    CORE <-->|"HTTPS JSON / Fetch"| PROXY
    VCONF -.-> HTML
    PROXY <-->|"HTTPS + token (redirect: follow)\nPOST text/plain;charset=utf-8"| GAS
    GAS <-->|"Atomic LockService"| GS
    GAS <-->|"Base64 Upload & Trash Old"| GD
    GAS -->|"Daily Digest & Realtime Mail"| GMAIL
    PROXY -.->|"GET ?action=imageProxy&fileId=..."| GD
```

### 1.2 Alasan Pemilihan Arsitektur
1. **Zero-Build Modular Vanilla JS + Tailwind CDN:** Menghilangkan kompleksitas *bundler* (Webpack/Vite) sehingga ukuran muat awal sangat ringan di jaringan seluler lapangan dan kode dapat langsung dipelihara oleh tim internal tanpa instalasi *toolchain* berat.
2. **Vercel Serverless Reverse Proxy (`api/proxy.js`):** Menyembunyikan URL asli Google Apps Script dan `API_SECRET_TOKEN` di *Server Environment Variables* (*zero client-side secret leakage*), sekaligus menyediakan endpoint `imageProxy` untuk melewati hambatan CORS Google Drive saat ekspor PDF/Excel berfoto di browser.
3. **Google Workspace Cloud sebagai Backend & Database:** Biaya operasional **Rp 0** (*serverless*), manajemen DSO Lampung tetap dapat membuka dan mengaudit data mentah secara langsung di Google Sheets, arsip foto terkelola otomatis di Google Drive, serta pengiriman rekap harian otomatis berjalan mandiri lewat Gmail API *Time-Driven Trigger*.
4. **Progressive Web App (PWA) Cross-Platform:** Satu basis kode berjalan layaknya aplikasi *native* di Android, iOS Safari, dan Desktop Windows/Mac dengan dukungan *offline app shell*, kamera barcode/OCR langsung di browser, dan notifikasi status bar.

---

## 2. Struktur Direktori & Tanggung Jawab Modul

### 2.1 Struktur Direktori Aktual Repositori

```text
Management StockYard/
├── index.html                        # SPA Shell, seluruh View (Dashboard, Inventory, History, Settings) & Modal
├── manifest.json                     # Web App Manifest (id: v3, standalone, icon-rounded PNG)
├── sw.js                             # Service Worker (stockyard-pwa-v1.9.11, hybrid fetch, push & sync)
├── vercel.json                       # Rewrite iOS apple-touch-icon, favicon, Security & Cache Headers
├── PRD.md                            # Product Requirements Document resmi
├── BLUEPRINT.md                      # Dokumen Rekayasa Teknis End-to-End ini
├── LAPORAN_PKL.md                    # Naskah Laporan PKL lengkap Bab I–V (Standar Polinela)
├── kode.gs                           # Backend Google Apps Script (lokal/git-ignored via *.gs demi keamanan)
├── api/
│   └── proxy.js                      # Vercel Serverless Reverse Proxy, Health Check & Drive Image Proxy
└── assets/
    ├── css/
    │   └── styles.css                # Custom CSS, animasi Circular-to-Pill desktop nav, FAB pulseAura, safe-area
    ├── icons/
    │   ├── icon-192.png              # Ikon PNG 192×192 Full-Bleed Opaque (khusus iOS apple-touch-icon)
    │   ├── icon-512.png              # Ikon PNG 512×512 Full-Bleed Opaque (khusus iOS apple-touch-icon)
    │   ├── icon-rounded-192.png      # Ikon PNG 192×192 Sudut Melengkung Transparan (Desktop/Android/Favicon)
    │   ├── icon-rounded-512.png      # Ikon PNG 512×512 Sudut Melengkung Transparan (Desktop/Android PWA)
    │   └── badge-icon.png            # Ikon Monokrom Status Bar Notifikasi Android
    ├── images/
    │   ├── daihatsu-logo.png         # Logo Resmi Astra Daihatsu
    │   ├── hero-*.jpg                # 13 Foto Banner Hero Carousel Dashboard
    │   └── Inventory_*.jpeg          # 13 Foto Katalog Resmi Kendaraan Daihatsu
    └── js/
        ├── config.js                 # Konstanta 5 Cabang (D660–D664), 6 Akun UserPIC, SLA Default & Endpoint Resolver
        ├── state.js                  # Single Source of Truth (AppState), RBAC, Evaluasi Siklus Mutasi & Radar Transit
        ├── api.js                    # HTTP Client (Proxy/Direct), Normalisasi Payload, Auth Server-First & Health Check
        ├── scanner.js                # Dual-Engine BarcodeDetector/ZXing + Tesseract OCR, Filter VIN MHK & Audio/Haptic
        ├── notification.js           # Notifikasi Native Android/Desktop, Standarisasi Foto & Anti-Miss 24 Jam
        ├── ui.js                     # Rendering SPA, Grafik Donat, Kanban Radar OKK, Ekspor jsPDF & ExcelJS
        └── app.js                    # Bootstrapper, Realtime Polling, Client Mutex & Strict Form Validator
```

> **Catatan:** Berkas kode Google Apps Script (`.gs`) dikelola langsung di dalam editor *Google Apps Script* yang terikat dengan Google Spreadsheet produksi (folder `backend/` lokal sengaja tidak disimpan di repositori publik demi keamanan).

### 2.2 Tabel Tanggung Jawab Setiap File

| File / Modul | Tanggung Jawab Teknis Utama |
| :--- | :--- |
| `index.html` | Kerangka SPA 4 tab utama (`viewDashboard`, `viewInventory`, `viewHistory`, `viewSettings`) + `viewModelDetail`, portal login (`enterpriseLoginPortal`), modal scanner & mutasi, modal konfirmasi kustom, registrasi Service Worker, dan logika *install prompt* PWA (`beforeinstallprompt`). |
| `assets/css/styles.css` | Definisi animasi `.desk-nav-btn` (*Circular-to-Pill* dengan `cubic-bezier(0.22, 1, 0.36, 1)`), animasi transisi tab GPU `.tab-view-enter` (`0.22s`), animasi `.pulseAura` tombol scanner mobile, *scroll reveal*, dan utilitas *safe-area* notch perangkat mobile. |
| `api/proxy.js` | Gerbang *Serverless Function* Vercel (`/api/proxy`) untuk injeksi `API_SECRET_TOKEN`, auto-deteksi multi-alias `APPSCRIPT_URL`, normalisasi alias action (`saveMutation` ➔ `recordMutation`), diagnostik `?action=health`, dan proxy gambar bebas CORS `?action=imageProxy`. |
| `assets/js/config.js` | Menyimpan daftar 5 cabang resmi (`BRANCH_LIST`), estimasi SLA default (`DEFAULT_TRANSIT_TIMES`), struktur dasar 6 akun `USER_ACCOUNTS`, helper `formatBranch()`, serta resolver endpoint aktif `getActiveEndpoint()` (mode `proxy` vs `direct`). |
| `assets/js/state.js` | Menyimpan seluruh state reaktif (`AppState`), katalog 13 model (`vehicleCatalog`), helper RBAC (`isAdmin()`, `getUserBranch()`, `getUserBranchCode()`), validasi siklus mutasi (`evaluateMutationAllowed()`), kalkulasi unit *In-Transit* (`getInTransitUnits()`), serta persistensi `localStorage`. |
| `assets/js/api.js` | Menangani seluruh request HTTP via `ApiService.request()`, sinkronisasi data komprehensif `fetchInitialData()` (termasuk deduplikasi dan normalisasi tanggal/dokumen), autentikasi server-first `login()`, `saveMutation()`, `updateProfile()`, `updateConfig()`, `updateBranchTargetEmail()`, `triggerEmailReport()`, dan `checkHealth()`. |
| `assets/js/scanner.js` | Kontrol kamera 720p/continuous-focus, *Tap-to-Focus*, zoom `1x/1.5x/2x`, pemindaian ganda (*Native Hardware `BarcodeDetector`* + *ZXing `MultiFormatReader`*), *lazy-load Tesseract.js OCR Worker*, serta umpan balik audio (`1760Hz` sukses / `440Hz` duplikat) & getaran haptik. |
| `assets/js/notification.js` | Manajemen izin `Notification API`, pengiriman notifikasi via `ServiceWorkerRegistration.showNotification()`, standarisasi foto (`resolveUnitPhoto()`), deteksi keterlambatan SLA transit tiap 30 detik (`checkDelaysAndNotify()`), dan pelacakan anti-miss laporan harian 24 jam (`checkNewReportLogsAndNotify()`). |
| `assets/js/ui.js` | Router SPA 60fps `switchTab()` (dengan *rAF deferral* & throttle sync 15 detik), Hero Carousel, Grafik Donat SVG interaktif, Katalog 13 Model, papan Kanban 3 kolom Radar OKK + Modal Validasi Luar Lampung, manajemen *anti brute-force lockout* 60 detik, custom *Bottom Sheet Picker*, serta generator ekspor **PDF (`jsPDF`)** dan **Excel (`.xlsx` via `ExcelJS`)** berfoto. |
| `assets/js/app.js` | Inisialisasi siklus hidup aplikasi (`App.init()`), timer polling sinkronisasi latar belakang (`startRealtimeSync()`), flag mutex `_isSavingMutation`, fungsi transaksi `saveMutationData()`, sinkronisasi otomatis data unit dari riwayat (`autoSyncUnitDataFromHistory()`), serta validator ketat 11–13 kolom wajib (`window.checkMutationFormCompleteness()`). |
| `manifest.json` | Metadata instalasi PWA lintas OS (`id: management-stockyard-dso-lampung-v3`, `display: standalone`, ikon rounded transparan `192×192` & `512×512`). |
| `sw.js` | Service Worker `stockyard-pwa-v1.9.11` yang mengatur *pre-cache App Shell*, *auto-cleanup* cache lama, strategi *Network-Only* API, *Network-First* HTML, *Stale-While-Revalidate* aset statis, serta listener `notificationclick` (meneruskan `tab` & `mode`), `push`, dan `periodicsync`. |
| `vercel.json` | Konfigurasi *cleanUrls*, rewrite path `/apple-touch-icon*.png` & `/favicon.ico` untuk kompatibilitas Safari iOS, header keamanan HTTP (`X-Frame-Options: DENY`, `nosniff`), dan aturan cache `no-store` khusus `sw.js`. |

---

## 3. Perancangan & Skema Database Lengkap (Google Spreadsheet Master)

Berdasarkan inspeksi terhadap `assets/js/api.js` (`fetchInitialData`, `saveMutation`, `updateProfile`, `updateConfig`, `updateBranchTargetEmail`) dan `assets/js/state.js`, sistem memanfaatkan **5 Sheet (Tab) utama** pada Google Spreadsheet Master:

### 3.1 Tab 1: `HistoryMutasi` (17 Kolom — Log Transaksi Audit Utama)

| Kolom | Nama Kolom (Header) | Tipe Data | Constraint / Rumus | Keterangan |
| :---: | :--- | :--- | :--- | :--- |
| **A** | `ID_Mutasi` | `String` | `PK`, Unik (`MUT-YYYYMMDD-HHMMSS`) | Identitas unik transaksi mutasi (digunakan juga untuk deduplikasi klien & server). |
| **B** | `Timestamp` | `ISO 8601 String` | `NOT NULL` | Waktu presisi transaksi (WIB/ISO) untuk pengurutan dan kalkulasi durasi transit. |
| **C** | `Tanggal` | `String` | `DD/MM/YYYY` | Tanggal kalender transaksi (diparsing oleh `fetchInitialData` & filter riwayat). |
| **D** | `Jam` | `String` | `HH:mm WIB` | Waktu jam serah terima di gerbang pool. |
| **E** | `Jenis_Mutasi` | `Enum String` | `Unit Masuk` \| `Unit Keluar` | Arah mutasi kendaraan; dasar evaluasi siklus *Last State* anti-duplikat. |
| **F** | `Model` | `String` | `FK` ke `Inventory.Model` (13 Model) | Nama model kendaraan resmi Daihatsu. |
| **G** | `Warna` | `String` | `NOT NULL` | Warna bodi kendaraan (Putih, Hitam, Silver, Two-Tone, dll.). |
| **H** | `VIN` | `String (17)` | `NOT NULL`, Uppercase ISO 3779 | Nomor Rangka kendaraan (umumnya berawalan `MHK...`). |
| **I** | `No_Mesin` | `String` | `NOT NULL`, Uppercase | Nomor Mesin kendaraan hasil scan/OCR/input. |
| **J** | `Cabang_Asal` | `String` | `D660`–`D664` (`Kode - Nama`) | Cabang lokasi pencatatan / asal unit (`noBa`). |
| **K** | `PIC_Cabang` | `String` | `NOT NULL` | Identitas pos security cabang pelapor. |
| **L** | `Nama_Petugas` | `String` | `NOT NULL` | Nama petugas lapangan yang bertugas saat shift (`officerName`). |
| **M** | `Jenis_Dokumen` | `Enum String` | `SPPDC` \| `BSTKB` \| `OKK` | Jenis dokumen legal serah terima fisik. |
| **N** | `Catatan` | `Text` | `NOT NULL` | Catatan kondisi unit dan metadata tambahan (misal status penerimaan). |
| **O** | `Foto_Unit_URL` | `URL String` | URL Google Drive | Tautan file foto fisik kendaraan di Google Drive (dikonversi ke thumbnail `sz=w600`). |
| **P** | `Foto_Dokumen_URL` | `URL String` | URL Google Drive | Tautan file foto dokumen fisik (`SPPDC`/`BSTKB`/`OKK`) di Google Drive. |
| **Q** | `Cabang_Tujuan` | `String` | `D660`–`D664` \| `Luar Lampung (...)` \| `-` | Tujuan pengiriman untuk `Unit Keluar` (`OKK` / `SPPDC` eksternal beserta tag `SLA`). |

### 3.2 Tab 2: `Inventory` (6 Kolom — Rekapitulasi Stok Matematis 13 Model)

| Kolom | Nama Kolom (Header) | Tipe Data | Constraint / Rumus | Keterangan |
| :---: | :--- | :--- | :--- | :--- |
| **A** | `Catalog_ID` | `String` | `PK` (`CAT-01` s/d `CAT-13`) | Kode referensi katalog 13 lini kendaraan Daihatsu. |
| **B** | `Model` | `String` | `UNIQUE`, `NOT NULL` | Nama model resmi kendaraan (sinkron dengan `AppState.vehicleCatalog`). |
| **C** | `Kategori` | `String` | `NOT NULL` | Kategori segmen (Smart Hybrid SUV, LCGC MPV, Komersial, dll.). |
| **D** | `Total_Masuk` | `Integer` | `>= 0` (Auto-increment / `COUNTIFS`) | Akumulasi total transaksi `Unit Masuk` untuk model terkait. |
| **E** | `Total_Keluar` | `Integer` | `>= 0` (Auto-increment / `COUNTIFS`) | Akumulasi total transaksi `Unit Keluar` untuk model terkait. |
| **F** | `Stock_Yard` | `Integer` | Rumus: `=MAX(0, D2-E2)` | Stok bersih fisik unit (*Net Stock*) yang tersedia di pool yard. |

### 3.3 Tab 3: `UserPIC` (10 Kolom — Akun Operasional, RBAC & Target Email Cabang)

| Kolom | Nama Kolom (Header) | Tipe Data | Constraint / Rumus | Keterangan |
| :---: | :--- | :--- | :--- | :--- |
| **A** | `ID_User` | `String` | `PK` (`USR-001` s/d `USR-006`) | ID unik akun petugas operasional. |
| **B** | `Username` | `String` | `UNIQUE` (`DSO LAMPUNG`, `D660`–`D664`) | Username login universal per cabang / sentra. |
| **C** | `Password` | `String` | `NOT NULL` (Server-Only Verify) | Kata sandi akun yang diverifikasi di sisi Google Apps Script (`action=login`). |
| **D** | `Nama_Lengkap` | `String` | `NOT NULL` | Nama tampilan petugas/unit kerja pada kartu profil & header. |
| **E** | `Cabang` | `String` | `NOT NULL` | Area penugasan resmi (`Sentra Lampung...` atau `D660 - Ahmad Yani` s/d `D664`). |
| **F** | `Jabatan` | `Enum String` | `ADMIN HEAD / BRANCH MANAGER` \| `SECURITY` | Menentukan hak akses RBAC (`Admin` vs `User` cabang). |
| **G** | `TARGET_EMAIL` | `Text (CSV)` | Multi-email dipisah koma | Daftar email penerima laporan harian eksklusif per cabang (diubah via `updateBranchTargetEmail`). |
| **H** | `URL_Foto_Profil` | `URL String` | URL Google Drive | Tautan foto profil petugas (foto lama otomatis di-trash saat ganti foto baru). |
| **I** | `Status_Akun` | `Enum String` | `Active` / `Aktif` | Status keaktifan akun operasional cabang. |
| **J** | `Terakhir_Login` | `String` | `dd/MM/yyyy HH:mm:ss WIB` | Timestamp login terakhir yang diperbarui otomatis setiap autentikasi berhasil. |

### 3.4 Tab 4: `SystemConfig` (3 Kolom Key-Value-Deskripsi — Parameter Otomatisasi & SLA)

| Key (`Kolom A`) | Tipe Nilai (`Kolom B`) | Default / Format | Keterangan |
| :--- | :--- | :--- | :--- |
| `TARGET_EMAIL` | `String (CSV)` | Daftar email DSO | Target email master penerima rekap harian DSO Lampung. |
| `AUTO_SCHEDULE_TEXT` | `String` | `Setiap Hari 08:00 WIB` | Teks jadwal pengiriman laporan otomatis. |
| `DAILY_REPORT_HOUR` | `Integer (0–23)` | `8` | Jam eksekusi *Time-Driven Trigger* laporan harian (WIB). |
| `AUTO_EMAIL_ENABLED` | `Boolean String` | `TRUE` \| `FALSE` | Sakelar aktif/nonaktif pengiriman laporan otomatis harian. |
| `REPORT_DOCUMENT_TYPE` | `String` | `Daily Digest PDF Rekap...` | Tipe dokumen lampiran laporan otomatis. |
| `TRANSIT_TIME_DEFAULT` | `Integer (Menit)` | `90` | SLA durasi perjalanan default apabila rute spesifik belum diatur. |
| `TRANSIT_TIME_D660` s/d `D664` | `Integer (Menit)` | `45, 30, 90, 150, 180` | Estimasi durasi SLA standar per cabang tujuan (`D660`–`D664`). |
| `TRANSIT_ROUTES_JSON` | `JSON Array String` | `[{"origin":"D661","dest":"D660","duration":45,...}]` | Matriks dinamis rute *point-to-point* antar-cabang yang dikelola Admin. |

### 3.5 Tab 5: `ReportLogs` (12 Kolom — Log Audit Pengiriman Laporan Email Harian)

| Kolom | Nama Kolom (Header) | Tipe Data | Constraint / Rumus | Keterangan |
| :---: | :--- | :--- | :--- | :--- |
| **A** | `ID Laporan` | `String` | `PK`, Unik (`REP-YYYYMMDD-HHmmss`) | ID log pengiriman (dilacak `NotificationService._seenReportIds` untuk anti-miss 24 jam). |
| **B** | `Timestamp ISO` | `ISO 8601 String` | `NOT NULL` | Waktu presisi eksekusi pengiriman email oleh server Apps Script. |
| **C** | `Waktu Kirim` | `String` | `dd/MM/yyyy HH:mm WIB` | Format tampilan waktu kirim lokal WIB. |
| **D** | `Periode Laporan` | `String` | `dd/MM/yyyy` (Strict H-1) | Tanggal periode operasional yang direkap oleh laporan harian. |
| **E** | `Target Email Penerima` | `String` | `NOT NULL` | Daftar alamat email tujuan pengiriman laporan. |
| **F** | `Total Unit` | `Integer` | `>= 0` | Total transaksi mutasi yang direkap dalam periode laporan. |
| **G** | `Unit Masuk` | `Integer` | `>= 0` | Jumlah mutasi `Unit Masuk` pada periode laporan. |
| **H** | `Unit Keluar` | `Integer` | `>= 0` | Jumlah mutasi `Unit Keluar` pada periode laporan. |
| **I** | `Lampiran Berkas` | `Integer` | `>= 0` | Jumlah file lampiran PDF/Excel yang dikirimkan bersama email. |
| **J** | `Status` | `Enum String` | `SUCCESS` \| `FAILED` | Status eksekusi Gmail API. |
| **K** | `Keterangan` | `Text` | Opsional | Ringkasan hasil pengiriman atau detail galat jika gagal. |
| **L** | `Cabang Terkait` | `String` | `ALL` \| `D660`–`D664` | Scope cabang laporan yang dikirim. |

---

## 4. Spesifikasi Backend & Kontrak API

Seluruh komunikasi frontend-backend melewati endpoint tunggal Vercel Serverless Reverse Proxy (`/api/proxy`) yang meneruskan permintaan ke Google Apps Script (`doGet` & `doPost`) dengan injeksi `token` rahasia di sisi server.

### 4.1 Daftar Lengkap Endpoint & Action (`doGet` & `doPost`)

| Method | Action / Parameter | Layer Eksekusi | Deskripsi Fungsional | Hak Akses |
| :---: | :--- | :--- | :--- | :---: |
| `GET` | `/api/proxy?action=health` | Vercel Proxy | Diagnostik status proxy, ketersediaan env `APPSCRIPT_URL` & `API_SECRET_TOKEN`. | Admin / Sistem |
| `GET` | `/api/proxy?action=imageProxy&fileId=<ID>` | Vercel Proxy | Mengunduh thumbnail Google Drive (`sz=w400`) bebas CORS dengan cache 24 jam untuk ekspor PDF/Excel. | Semua |
| `GET` | `action=ping` | Apps Script `doGet` | Tes konektivitas langsung Web App Google Apps Script. | Semua |
| `GET` | `action=getInitialData` | Apps Script `doGet` | Mengambil paket data lengkap: `inventory`, `history`, `users`, `config`, `branchEmails`, `reportLogs`. | Semua |
| `GET` | `action=getInventory` | Apps Script `doGet` | Mengambil daftar stok terbaru dari tab `Inventory`. | Semua |
| `GET` | `action=getHistory` | Apps Script `doGet` | Mengambil seluruh rekaman mutasi dari tab `HistoryMutasi`. | Semua |
| `GET` | `action=getConfig` | Apps Script `doGet` | Mengambil konfigurasi key-value terbaru dari tab `SystemConfig`. | Admin |
| `POST` | `action=login` | Apps Script `doPost` | Verifikasi `username` & `password` terhadap tab `UserPIC` di sisi server. | Publik |
| `POST` | `action=recordMutation` *(alias: `saveMutation`, `addMutation`)* | Apps Script `doPost` | Menyimpan transaksi mutasi 17 kolom, upload foto Base64 ke Drive, update stok `Inventory`, & kirim email realtime (dilindungi `LockService`). | Semua (Login) |
| `POST` | `action=updateProfile` | Apps Script `doPost` | Memperbarui profil petugas & mengunggah avatar baru (menghapus foto lama di Drive). | Semua (Login) |
| `POST` | `action=updateConfig` | Apps Script `doPost` | Menyimpan jadwal email, status Daily Digest, durasi SLA cabang, & `TRANSIT_ROUTES_JSON` ke `SystemConfig`. | Khusus Admin |
| `POST` | `action=updateBranchTargetEmail` | Apps Script `doPost` | Memperbarui daftar target email penerima per cabang pada tab `UserPIC` Kolom G. | Khusus Admin |
| `POST` | `action=triggerReportEmail` *(alias: `sendReportEmail`, `triggerManualReport`)* | Apps Script `doPost` | Memicu pengiriman laporan rekap PDF/Excel ke email target secara instan. | Khusus Admin |

> **[REMINDER SCREENSHOT KODE — PIC: TIM HARDCODE]**
> - **Nomor & Judul:** Gambar 4.1 Potongan Kode Vercel Serverless Reverse Proxy & Injeksi Secret Token
> - **File Target:** `api/proxy.js`
> - **Fungsi / Blok Kode yang Di-SS:** Cari fungsi `export default async function handler(req, res)` (khususnya bagian sekitar komentar `// Secret API Token Otentikasi` hingga blok `// Forward request ke Google Apps Script Web App` pada baris 61–195), lalu screenshot menggunakan CodeSnap di VS Code.
> - **Bagian yang Harus Terlihat:** Pastikan pembacaan `apiSecretToken` dari `process.env`, normalisasi alias `payload.action = 'recordMutation'`, penyisipan `payload.token = apiSecretToken`, dan `fetch(targetUrl, fetchOptions)` dengan `redirect: 'follow'` terlihat utuh.

### 4.2 Contoh Skema JSON Request, Response Sukses, & Kode Error

#### A. Contoh Request `POST /api/proxy` (`action: "recordMutation"`)
```json
{
  "action": "recordMutation",
  "timestamp": "2026-12-16T08:15:30.000Z",
  "data": {
    "id": "MUT-20261216-081530",
    "type": "Unit Keluar",
    "docType": "OKK",
    "model": "New Terios",
    "color": "Putih (White Solid)",
    "vin": "MHKE8FA3JPK012345",
    "engine": "2NRG123456",
    "noBa": "D661 - Soekarno Hatta",
    "destinationBranch": "D660 - Ahmad Yani",
    "officerName": "Rico Pratama",
    "notes": "Kondisi bodi mulus, kelengkapan ban serep & dongkrak lengkap.",
    "unitPhoto": "data:image/jpeg;base64,/9j/4AAQSkZJRg...",
    "docPhoto": "data:image/jpeg;base64,/9j/4AAQSkZJRg...",
    "slaHours": null
  }
}
```

#### B. Contoh Response Sukses (`HTTP 200 OK`)
```json
{
  "success": true,
  "transactionId": "MUT-20261216-081530",
  "message": "Mutasi berhasil dicatat ke HistoryMutasi & stok Inventory diperbarui.",
  "unitPhotoUrl": "https://drive.google.com/thumbnail?id=1AbCdEfGhIj&sz=w600",
  "docPhotoUrl": "https://drive.google.com/thumbnail?id=1XyZaBcDeFg&sz=w600",
  "mailStatus": {
    "success": true,
    "mode": "reply"
  }
}
```

#### C. Matriks Penanganan Error HTTP & Konflik Data

| Kode / Kondisi | Contoh Payload JSON Error | Penyebab & Penanganan Sistem |
| :---: | :--- | :--- |
| **`400 Bad Request`** | `"Missing url or fileId parameter"` | Request `imageProxy` tidak menyertakan `fileId`/`url`. |
| **`401 Unauthorized`** | `{"success": false, "code": "UNAUTHORIZED", "message": "Token API tidak valid atau kredensial login ditolak."}` | `API_SECRET_TOKEN` tidak cocok atau password login salah. Klien menerapkan *Zero-Bypass* (tidak mengizinkan fallback login). |
| **`403 Forbidden`** | `{"success": false, "code": "FORBIDDEN_ROLE", "message": "Akses ditolak: hanya Administrator DSO yang berwenang."}` | Akun `User` Security mencoba mengakses fungsi administratif (mengubah konfigurasi jadwal/email/SLA). |
| **`409 Conflict` (Duplikasi)** | `{"success": false, "code": "DUPLICATE_MUTATION", "message": "Unit MHKE8FA3JPK012345 masih berstatus Unit Masuk."}` | Pengiriman mutasi yang melanggar siklus *Last State*. Diblokir sejak di klien oleh `AppState.evaluateMutationAllowed()` dengan alarm 440Hz & tombol terkunci. |
| **`429 Too Many Requests` / Lockout** | Client Lockout (`daihatsu_login_locked_until`) | Terpicu otomatis di `UI.handleEnterpriseLogin()` setelah **3x gagal sandi berturut-turut** — tombol login dikunci selama **60 detik** dengan hitung mundur. |
| **`500 Internal Server Error`** | `{"success": false, "code": "ENV_APPSCRIPT_MISSING", "message": "Environment variable APPSCRIPT_URL belum aktif di Vercel."}` | Variabel lingkungan Vercel belum diatur atau belum dilakukan *Redeploy*. |
| **`502 Bad Gateway`** | `{"success": false, "message": "Proxy Gateway Error: Gagal menghubungi Google Apps Script"}` | Gangguan jaringan antara edge Vercel dan Google Apps Script / Drive. |
| **`503 Service Unavailable`** | `{"success": false, "error": "Offline: Tidak dapat terhubung ke server backend.", "isOffline": true}` | Dikembalikan oleh `sw.js` saat perangkat benar-benar *offline*; transaksi tetap disimpan sementara di cache lokal (*Optimistic UI*). |

### 4.3 Mekanisme Keamanan, Validasi RBAC, & Proteksi Konkurensi 5 Lapis

1. **Keamanan Autentikasi & Anti Brute-Force:**
   - Verifikasi kredensial dijalankan *server-first* via `ApiService.login()` ke Apps Script; jika server menolak, klien menolak mutlak (*Zero-Bypass*).
   - `verifyLocalCredentials()` di mode offline **tidak memiliki hardcoded password** dan hanya mengizinkan akses jika akun yang sama telah memiliki `AppState.authSession` terverifikasi sebelumnya.
   - 3x kegagalan login memicu penalti lockout 60 detik (`daihatsu_login_locked_until`) di `UI.startLoginLockoutCountdown()`.

> **[REMINDER SCREENSHOT KODE — PIC: TIM HARDCODE]**
> - **Nomor & Judul:** Gambar 4.2 Potongan Kode Autentikasi Server-First & Zero-Bypass Offline Guard
> - **File Target:** `assets/js/api.js`
> - **Fungsi / Blok Kode yang Di-SS:** Cari fungsi `async login(username, password)` hingga `verifyLocalCredentials(username, password)` (sekitar komentar `// Autentikasi kredensial login petugas ke database Google Sheets` pada baris 617–699), blok dari deklarasi fungsi hingga penutup kurung kurawalnya, lalu screenshot menggunakan CodeSnap di VS Code.
> - **Bagian yang Harus Terlihat:** Pastikan pengiriman `this.request('login', 'POST', payload)`, komentar `// hormati keputusan server (Zero-Bypass)`, dan validasi `savedSession` tanpa password statis terlihat utuh.

2. **Validasi RBAC Terpusat (`AppState.isAdmin()`):**
   - Akun berawalan `D660`–`D664` secara deterministik dikunci sebagai `User` (`isAdmin() === false`), sedangkan akun `DSO LAMPUNG` berstatus `Admin`.
   - Pada `UI.syncRoleBranchUI()`, Security cabang dikunci dropdown cabangnya (`inputNoBa.disabled = true`), disembunyikan tab *Radar OKK In-Transit*, kartu *Durasi Perjalanan SLA*, dan *Status Koneksi Cloud*, serta dikunci akses edit *Otomatisasi Laporan*.

3. **Proteksi Konkurensi & Anti-Duplikat 5 Lapis:**
   - **Lapis 1 (Client Mutex Lock):** Flag `App._isSavingMutation` di `assets/js/app.js` memblokir klik ganda (*double-tap / touch bounce*) saat transaksi sedang dikirim.
   - **Lapis 2 (Validasi Siklus Mutasi *Last State*):** `AppState.evaluateMutationAllowed()` di `assets/js/state.js` memvalidasi alur resmi `Masuk (SPPDC) ➔ Keluar (OKK) ➔ Masuk Cabang Tujuan (OKK) ➔ Keluar Customer (BSTKB)` dan menolak aksi berulang yang sama.
   - **Lapis 3 (Strict Form Completeness Guard):** `window.checkMutationFormCompleteness()` mengunci tombol submit hingga 11–13 kolom wajib + foto terisi lengkap dan cabang tujuan tidak sama dengan cabang asal.
   - **Lapis 4 (Deduplikasi Sinkronisasi):** `ApiService.fetchInitialData()` menyaring rekaman ganda berdasarkan `id:<ID>` dan kombinasi `combo:<VIN>|<TYPE>|<DATE>|<HH:MM>`.
   - **Lapis 5 (Server Atomic Lock):** Backend Google Apps Script (`kode.gs` aksi `recordMutation`) membungkus operasi baca-validasi-tulis dengan `LockService.getScriptLock().tryLock(15000)` dalam blok `try { ... } finally { lock.releaseLock(); }` + `SpreadsheetApp.flush()` agar simpan bersamaan antar-pos cabang tereksekusi atomik tanpa *race condition*.

> **[REMINDER SCREENSHOT KODE — PIC: TIM HARDCODE]**
> - **Nomor & Judul:** Gambar 4.3 Potongan Kode Evaluasi Siklus Mutasi & Deteksi Anti-Duplikat Antar-Cabang
> - **File Target:** `assets/js/state.js`
> - **Fungsi / Blok Kode yang Di-SS:** Cari fungsi `evaluateMutationAllowed(vin, engine, proposedType, proposedBranch)` (sekitar komentar `// Evaluasi siklus mutasi unit antar-cabang` pada baris 588–641), blok dari baris deklarasi fungsi hingga penutup kurung kurawal fungsinya, lalu screenshot menggunakan CodeSnap di VS Code.
> - **Bagian yang Harus Terlihat:** Pastikan pemanggilan `this.getUnitCurrentStatus(cleanVin, cleanEngine)`, pengecekan kondisi `if (lastType === 'Unit Masuk')` dan `if (lastType === 'Unit Keluar')` yang mengembalikan `{ allowed: false, isDuplicate: true, reason }` terlihat utuh.

> **[REMINDER SCREENSHOT KODE — PIC: TIM HARDCODE]**
> - **Nomor & Judul:** Gambar 4.4 Potongan Kode Penguncian Konkurensi Client Mutex & Simpan Mutasi Transaksional
> - **File Target:** `assets/js/app.js`
> - **Fungsi / Blok Kode yang Di-SS:** Cari properti `_isSavingMutation: false` dan fungsi `async saveMutationData()` (sekitar komentar `// 1. Guard anti-klik ganda` hingga `// 2. Kunci submit` pada baris 175–318), lalu screenshot menggunakan CodeSnap di VS Code.
> - **Bagian yang Harus Terlihat:** Pastikan guard `if (this._isSavingMutation) return;`, validasi `AppState.evaluateMutationAllowed(...)`, pemanggilan `ScannerService.playWarningBeep()`, dan penguncian tombol `this._isSavingMutation = true` terlihat utuh.

---

## 5. Arsitektur Frontend, State Management & Konfigurasi PWA

### 5.1 Pola SPA & Manajemen State (`AppState`)
- **Single Source of Truth:** Seluruh data (`historyData`, `inventoryData`, `vehicleCatalog`, `userProfile`, `branchEmails`, `transitTimes`, `transitRoutes`, `reportLogs`) dipusatkan pada objek global `AppState` (`assets/js/state.js`).
- **Instant Boot & Background Sync:** Saat aplikasi dibuka, `App.init()` langsung me-render UI dari `localStorage` (*zero blank screen*), lalu memanggil `App.syncBackendData()` dan menjalankan polling berkala (`startRealtimeSync()`, default tiap 15 detik) serta sinkronisasi ulang otomatis saat event `online`, `focus`, dan `visibilitychange`.
- **Dual-Engine Scanner (`assets/js/scanner.js`):** Memprioritaskan *Hardware-Accelerated `BarcodeDetector`* (zero-copy GPU pada Chrome Android) dengan fallback `ZXing.MultiFormatReader` (Code 128, Code 39, Code 93, QR) dan *lazy-loaded* `Tesseract.createWorker('eng')` khusus mode baca teks stiker OCR.
- **Standarisasi Notifikasi Native (`assets/js/notification.js`):** Fungsi `resolveUnitPhoto()` menjamin konsistensi thumbnail notifikasi (Prioritas 1: Foto dokumentasi fisik security `unitPhoto` ➔ Prioritas 2: Foto katalog model ➔ Fallback: `icon-192.png`), dilengkapi toleransi mutasi latar belakang 2 jam dan toleransi laporan harian 24 jam penuh (`_seenReportIds`).
- **Auto-Sync Data Unit dari Riwayat (`window.autoSyncUnitDataFromHistory`):** Ketika petugas memindai VIN/No. Mesin yang sudah pernah tercatat `Unit Masuk` lalu mengalihkan jenis mutasi ke `Unit Keluar` (atau sebaliknya untuk unit transit `OKK` yang akan diterima sebagai `Unit Masuk`), formulir secara otomatis mengisi **Model**, **Warna Mobil** (+ swatch warna), pasangan **VIN/No. Mesin**, serta **Cabang Asal** (khusus Admin) guna mencegah ketidakcocokan data.
- **UI/UX Adaptif, Transisi 60fps & Anti-Phantom-Gap:**
  - Floating Desktop Header (`index.html` baris 78–155) menyamakan 4 label navigasi dengan mobile bottom navbar (`Dashboard`, `Inventory`, `History`, `Settings`), mengisolasi `<nav>` pada kontainer `flex-1`, serta mengunci lebar teks kartu profil (`w-[112px] 2xl:w-[155px]`) agar perpindahan tab tidak pernah menggeser header.
  - Perpindahan menu (`UI.switchTab()` di `assets/js/ui.js` & `.tab-view-enter` di `styles.css`) menerapkan *same-tab guard*, visibilitas instan `.scroll-reveal`, penghapusan render off-screen berlebih, *1-frame `requestAnimationFrame` deferral*, dan *throttle* `App.syncBackendData(true)` maksimal 1x per 15 detik agar transisi berjalan halus 60fps.
  - Toolbar filter Riwayat (`viewHistory`) dan Detail Model (`viewModelDetail`) menggunakan proporsi grid `3 : 3 : 6` dengan 4 dropdown proporsional (`1fr : 1fr : 1fr : 1.35fr`) agar teks filter tidak terpotong, sementara judul halaman mobile otomatis menggunakan label ringkas (`Inventory`, `History`, `Settings`).
  - Seluruh view utama memakai `[&:not(.hidden)]:flex flex-col gap-*` untuk mencegah celah kosong tak terlihat akibat elemen anak `.hidden`.

### 5.2 Konfigurasi PWA (`manifest.json` & `sw.js`)
- **`manifest.json`:**
  - `"id": "management-stockyard-dso-lampung-v3"` — Rotasi ID memastikan Windows Desktop selalu membuat folder `.ico` baru tanpa tertimpa cache ikon lama.
  - `"display": "standalone"`, `"theme_color": "#00205B"`, `"background_color": "#F8FAFC"`.
  - `"icons"` memakai PNG murni bersudut melengkung transparan (`icon-rounded-192.png` & `icon-rounded-512.png`, `purpose: "any"`) agar shortcut Windows Desktop dan Android tampil rapi tanpa kotak putih, sementara `<link rel="apple-touch-icon">` di `index.html` & rewrite di `vercel.json` tetap memakai `icon-512.png` full-bleed opaque agar iOS Safari tidak mengisi sudut transparan dengan warna hitam.
- **`sw.js` (`CACHE_NAME = 'stockyard-pwa-v1.9.11'`):**
  - `install`: Pre-cache 17 aset inti App Shell menggunakan `Promise.allSettled()` + `self.skipWaiting()`.
  - `activate`: Menghapus seluruh cache versi usang dan langsung mengambil alih kontrol via `self.clients.claim()`.
  - `fetch`:
    - Host dinamis (`script.google.com`, `script.googleusercontent.com`, `drive.google.com`, `lh3.googleusercontent.com`) & seluruh request non-GET ➔ **Network-Only** (fallback JSON `503 Offline`).
    - Navigasi dokumen (`req.mode === 'navigate'`) ➔ **Network-First** dengan fallback cache `./index.html`.
    - Aset statis (CSS, JS, gambar) ➔ **Stale-While-Revalidate**.
  - `notificationclick`, `push`, & `periodicsync`: Menangani navigasi tab otomatis saat notifikasi diketuk (`postMessage({ action: 'SWITCH_TAB' })`) serta kesiapan integrasi Web Push / FCM.

> **[REMINDER SCREENSHOT KODE — PIC: TIM HARDCODE]**
> - **Nomor & Judul:** Gambar 5.1 Potongan Kode Strategi Caching Hybrid Service Worker (Network-Only API & Stale-While-Revalidate)
> - **File Target:** `sw.js`
> - **Fungsi / Blok Kode yang Di-SS:** Cari blok `self.addEventListener('fetch', (event) => { ... })` (sekitar komentar `// 3. LIFECYCLE: FETCH` pada baris 92–165), blok dari pembuka `addEventListener` hingga penutup kurung kurawal event listener, lalu screenshot menggunakan CodeSnap di VS Code.
> - **Bagian yang Harus Terlihat:** Pastikan pemisahan 3 jalur strategi caching (`isApiRequest` Network-Only + fallback 503, `req.mode === 'navigate'` Network-First, dan aset statis Stale-While-Revalidate) terlihat utuh.

---

## 6. Panduan Deployment & Environment Variables

### 6.1 Setup Google Workspace (Sheets, Drive & Apps Script)
1. Buat Google Spreadsheet Master dengan tepat **5 tab**: `HistoryMutasi`, `Inventory`, `UserPIC`, `SystemConfig`, dan `ReportLogs` sesuai spesifikasi Bab 3.
2. Siapkan 1 folder induk arsip di Google Drive (salin ID foldernya ke `DRIVE_FOLDER_ID` pada tab `SystemConfig`) dan atur berbagi ke **"Anyone with the link — Viewer"**. Backend `kode.gs` (`getOrCreateDriveSubFolder()` & `saveBase64ImageToDrive()`) akan **otomatis membuat 3 sub-folder** beserta penamaan berkas informatif saat unggahan pertama:
   - `Foto_Fisik_Unit/` ➔ `UNIT_<MASUK/KELUAR>_<KODE_BA>_<MODEL>_<VIN>_<YYYYMMDD_HHmmss>.jpg`
   - `Foto_Dokumen_Mutasi/` ➔ `DOC_<SPPDC/BSTKB/OKK>_<MASUK/KELUAR>_<KODE_BA>_<VIN>_<YYYYMMDD_HHmmss>.jpg`
   - `Foto_Profil_Petugas/` ➔ `AVATAR_<USERNAME>_<NAMA>_<YYYYMMDD_HHmmss>.jpg` *(avatar lama otomatis dipindahkan ke sampah via `setTrashed(true)`)*
3. Buka **Extensions ➔ Apps Script**, pasang kode backend (`doGet`, `doPost`, `LockService`, Gmail Daily Digest), lalu buka **Project Settings ➔ Script Properties** dan simpan `API_SECRET_TOKEN`.
4. Klik **Deploy ➔ New deployment ➔ Web app** (*Execute as: Me*, *Who has access: Anyone*), lalu salin **Web App URL** (`https://script.google.com/macros/s/.../exec`).
5. Buka menu **Triggers** di Apps Script ➔ tambahkan *Time-driven Day timer* pukul **07:00–08:00 WIB** untuk eksekusi pengiriman laporan harian otomatis.

### 6.2 Setup GitHub & Vercel Deployment
1. Push repositori lokal ke GitHub:
   ```powershell
   git add -A; git commit -m "release: Management StockYard v2.27 PRO"; git push origin main
   ```
2. Masuk ke **Vercel Dashboard** ➔ **Add New Project** ➔ pilih repositori `Management-StockYard` (Framework Preset: **Other**).
3. Buka **Settings ➔ Environment Variables**, tambahkan variabel berikut (centang **Production**, **Preview**, & **Development**):

| Environment Variable | Wajib | Alias yang Didukung `api/proxy.js` | Contoh / Keterangan |
| :--- | :---: | :--- | :--- |
| `APPSCRIPT_URL` | **Wajib** | `APP_SCRIPT_URL`, `GOOGLE_APPS_SCRIPT_URL`, `WEB_APP_URL`, `GAS_URL`, dll. *(atau auto-detect nilai yang mengandung `script.google.com/macros/s/`)* | `https://script.google.com/macros/s/AKfycb.../exec` |
| `API_SECRET_TOKEN` | **Wajib** | `API_TOKEN`, `SECRET_TOKEN`, `SECRET_KEY`, `TOKEN` | String acak rahasia minimal 32 karakter (harus identik dengan Script Properties di Google Apps Script). |

4. Klik **Deploy** (atau **Deployments ➔ `...` ➔ Redeploy** setelah mengubah Environment Variables).
5. Verifikasi kesehatan proxy dengan membuka `https://<domain-vercel-anda>/api/proxy?action=health` — pastikan respons menampilkan `"proxyStatus": "ACTIVE"`, `"hasAppScriptUrl": true`, dan `"hasSecretToken": true`.

---

## 7. Matriks Pengujian QA & Panduan Troubleshooting Teknis

### 7.1 Matriks Test Case QA (End-to-End Verification)

| ID | Modul | Skenario Pengujian | Input / Aksi | Ekspektasi Hasil |
| :---: | :--- | :--- | :--- | :--- |
| **QA-01** | Auth & Lockout | Login Admin, User Cabang, & Anti Brute-Force | Login `DSO LAMPUNG`, login `D660`, lalu coba 3x salah sandi | Admin akses penuh; `D660` terkunci cabang; 3x gagal mengunci form 60 detik (`daihatsu_login_locked_until`). |
| **QA-02** | RBAC Isolasi | Pembatasan fitur Security Cabang | Login `D661`, buka menu Inventory & Pengaturan | Tab *In-Transit Kanban*, kartu *Durasi Perjalanan*, & *Cloud Health* tersembunyi; *Otomatisasi* terkunci. |
| **QA-03** | Dual Scanner | Pemindaian stiker kaca multi-barcode & OCR | Scan barcode VIN `MHK...` & uji mode OCR | VIN & No. Mesin terisi otomatis, audio bip 1760Hz berbunyi. |
| **QA-04** | Anti-Duplikat | Pelanggaran siklus *Last State* | Scan `Unit Masuk` untuk VIN yang sudah berstatus `Unit Masuk` | `evaluateMutationAllowed()` menolak, alarm 440Hz + getar aktif, tombol submit terkunci merah. |
| **QA-05** | Concurrency | Simpan bersamaan 2 perangkat & klik ganda | Tekan simpan beruntun cepat & simpan serentak dari 2 HP | `_isSavingMutation` mencegah klik ganda; `LockService` mengantrekan 2 request tanpa data tertimpa. |
| **QA-06** | Radar OKK & Luar Lampung | Pengiriman antar-cabang & eksternal | Simpan `Unit Keluar` OKK `D661 ➔ D660` & SPPDC `Luar Lampung (Palembang)` SLA 2 Hari | Keduanya muncul di Kanban *Sedang Di Jalan* dengan timer live; unit Luar Lampung selesai via Modal Astra Daihatsu. |
| **QA-07** | Ekspor PDF & Excel | Generate laporan resmi berfoto | Klik Ekspor PDF & Excel di Riwayat Audit | File `.pdf` & `.xlsx` terunduh berkop Astra Daihatsu, 13 kolom, foto tersemat via `imageProxy`, & blok TTD. |
| **QA-08** | PWA & Responsivitas | Install Android, iOS, Windows & resize desktop | Uji lebar `360px`, `768px`, `1024px`, `1440px` + Install PWA | Header desktop adaptif tidak meluber; ikon Windows rounded transparan; ikon iOS full-bleed tanpa sudut hitam; judul mobile & dropdown filter tidak terpotong. |
| **QA-09** | Auto-Sync & 60fps Nav | Pindah `Unit Masuk` ➔ `Unit Keluar` & ganti tab cepat | Scan VIN existing lalu pindah ke `Unit Keluar`; klik berpindah antar 4 tab secara cepat | Model, warna, pasangan VIN/Mesin, & cabang asal (Admin) terisi otomatis; transisi tab mulus 60fps tanpa kedipan maupun pergeseran kartu profil. |

### 7.2 Panduan Troubleshooting Teknis

| Gejala / Masalah | Akar Masalah | Langkah Perbaikan |
| :--- | :--- | :--- |
| **`ENV_APPSCRIPT_MISSING` (HTTP 500)** | Variabel `APPSCRIPT_URL` belum diset atau belum di-redeploy di Vercel. | Tambah `APPSCRIPT_URL` di *Vercel Settings ➔ Environment Variables*, centang Production, lalu **Redeploy**. |
| **Ikon Desktop Windows masih menampilkan sudut putih / ikon lama** | Windows Explorer meng-cache file `.ico` lama berdasarkan `manifest.id` yang sama. | Pastikan `"id"` di `manifest.json` sudah dirotasi (`v3`), hapus aplikasi lama lewat `chrome://apps`, tekan `Ctrl + Shift + R`, lalu install ulang. |
| **Tombol "Pasang di Perangkat Ini" tidak memicu dialog install Chrome** | Ikon manifest bukan PNG murni (`image/png`) atau Service Worker belum aktif. | Pastikan `icon-rounded-192.png` & `icon-rounded-512.png` berformat PNG asli dengan dimensi tepat, serta `sw.js` berstatus *Activated*. |
| **Foto tidak muncul di hasil ekspor PDF/Excel** | Hambatan CORS browser saat mengambil gambar langsung dari `drive.google.com`. | Verifikasi `/api/proxy?action=imageProxy&fileId=<ID>` mengembalikan `200 OK` dan izin folder Drive disetel *Anyone with the link — Viewer*. |
| **Pembaruan UI/JS belum muncul di perangkat petugas** | Cache Service Worker lama masih aktif di browser klien. | Naikkan nilai `CACHE_NAME` di `sw.js` (misal `v1.9.11` ➔ `v1.9.12`) dan perbarui query `?v=` pada tag `<script>`/`<link>` di `index.html`. |

---

## Daftar Checklist Screenshot Blueprint

| No Gambar | Judul Gambar | PIC (Hardcode/UI) | Target File/Fungsi yang Di-SS |
| :---: | :--- | :---: | :--- |
| **Gambar 4.1** | Potongan Kode Vercel Serverless Reverse Proxy & Injeksi Secret Token | **Tim Hardcode** | `api/proxy.js` — `handler(req, res)` (baris 61–195: pembacaan `apiSecretToken`, normalisasi `recordMutation`, & `fetch` ke Apps Script) |
| **Gambar 4.2** | Potongan Kode Autentikasi Server-First & Zero-Bypass Offline Guard | **Tim Hardcode** | `assets/js/api.js` — `login()` & `verifyLocalCredentials()` (baris 617–699) |
| **Gambar 4.3** | Potongan Kode Evaluasi Siklus Mutasi & Deteksi Anti-Duplikat Antar-Cabang | **Tim Hardcode** | `assets/js/state.js` — `evaluateMutationAllowed()` (baris 588–641) |
| **Gambar 4.4** | Potongan Kode Penguncian Konkurensi Client Mutex & Simpan Mutasi Transaksional | **Tim Hardcode** | `assets/js/app.js` — `_isSavingMutation` & `saveMutationData()` (baris 175–318) |
| **Gambar 5.1** | Potongan Kode Strategi Caching Hybrid Service Worker (Network-Only API & Stale-While-Revalidate) | **Tim Hardcode** | `sw.js` — `self.addEventListener('fetch', ...)` (baris 92–165) |

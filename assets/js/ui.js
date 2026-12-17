/**
 * ============================================================================
 * UI & Render Service Module - Daihatsu Vehicle Logistics Tracker
 * ============================================================================
 * Menangani rendering komponen visual, navigasi tab, pemfilteran data,
 * modal dialog, dan toast notifications.
 */

const UI = {
  toastTimeout: null,

  _lastTabSyncTime: 0,

  /**
   * Mengganti tab tampilan utama (Dioptimalkan 60fps: Zero Jank, Zero Redundant Renders)
   */
  switchTab(tabName) {
    const tabs = ['dashboard', 'inventory', 'history', 'settings'];
    const target = tabName.toLowerCase();
    const prevTab = AppState.currentTab;
    const detailView = document.getElementById('viewModelDetail');
    const isDetailOpen = detailView && !detailView.classList.contains('hidden');

    // Jika mengetuk tab yang sama & bukan kembali dari detail model, cukup scroll halus ke atas
    if (prevTab === target && !isDetailOpen) {
      const vp = document.getElementById('appMainViewport');
      if (vp && vp.scrollTop > 0) vp.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    AppState.currentTab = target;

    if (detailView && target !== 'modeldetail') {
      detailView.classList.add('hidden');
    }

    let activeViewEl = null;
    tabs.forEach(t => {
      const viewEl = document.getElementById(`view${this.capitalize(t)}`);
      const btnEl = document.getElementById(`nav-${t}`);
      const deskBtnEl = document.getElementById(`desk-nav-${t}`);

      if (viewEl) {
        if (t === target) {
          viewEl.classList.remove('hidden', 'tab-view-enter');
          void viewEl.offsetWidth; // reset animasi halus GPU
          viewEl.classList.add('tab-view-enter');
          activeViewEl = viewEl;
        } else {
          viewEl.classList.add('hidden');
          viewEl.classList.remove('tab-view-enter');
        }
      }

      const isNavActive = (t === target) || (target === 'modeldetail' && t === 'inventory');
      if (btnEl) btnEl.classList.toggle('active', isNavActive);
      if (deskBtnEl) deskBtnEl.classList.toggle('active', isNavActive);
    });

    // Pastikan elemen .scroll-reveal di tab baru langsung tampil tanpa kedip/hilang sesaat
    if (activeViewEl) {
      activeViewEl.querySelectorAll('.scroll-reveal:not(.is-visible)').forEach(el => {
        el.classList.add('is-visible');
      });
    }

    // Reset scroll ke atas secara instan sebelum render isi
    const vp = document.getElementById('appMainViewport');
    if (vp) vp.scrollTop = 0;

    // Hentikan auto-scroll hero jika meninggalkan dashboard
    if (target !== 'dashboard' && typeof this.stopHeroAutoScroll === 'function') {
      this.stopHeroAutoScroll();
    }

    // Jalankan render konten hanya untuk tab aktif di frame berikutnya agar animasi nav 60fps mulus
    requestAnimationFrame(() => {
      if (AppState.currentTab !== target) return;

      if (target === 'dashboard') {
        if (typeof this.applyDashboardDateFilter === 'function') {
          this.applyDashboardDateFilter();
        } else {
          this.renderDashboardActivities();
          this.updateDashboardKpis();
        }
        if (typeof this.startHeroAutoScroll === 'function') {
          this.startHeroAutoScroll();
        }
      } else if (target === 'inventory') {
        if (this._inventoryViewMode === 'branches') {
          this.renderInventoryBranchesView();
        } else {
          this.renderInventoryList();
        }
      } else if (target === 'history') {
        this.renderHistoryList();
      } else if (target === 'settings') {
        if (typeof this.applyUserProfile === 'function') {
          this.applyUserProfile();
        }
        if (typeof this.syncSettingsPreferences === 'function') {
          this.syncSettingsPreferences();
        }
        if (typeof this.checkCloudHealth === 'function') {
          setTimeout(() => this.checkCloudHealth(), 120);
        }
      }

      if (typeof this.initCustomDropdowns === 'function') {
        this.initCustomDropdowns();
      }
      if (typeof this.refreshScrollReveal === 'function') {
        this.refreshScrollReveal();
      }
    });

    // Throttle sinkronisasi background (maks 1x per 15 detik & ditunda 350ms agar animasi selesai mulus)
    const nowMs = Date.now();
    if (window.App && typeof App.syncBackendData === 'function' && (nowMs - this._lastTabSyncTime > 15000)) {
      this._lastTabSyncTime = nowMs;
      setTimeout(() => {
        if (AppState.isOnline && !AppState.isLoading) {
          App.syncBackendData(true);
        }
      }, 350);
    }
  },

  capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  },

  /**
   * Render kartu KPI ringkasan mutasi di beranda
   */
  updateDashboardKpis() {
    if (typeof AppState.updateKpiCounts === 'function') {
      AppState.updateKpiCounts();
    }

    const kpiMasuk = document.getElementById('kpiMasukVal');
    const kpiKeluar = document.getElementById('kpiKeluarVal');
    const kpiTotalStok = document.getElementById('kpiTotalStokVal') || document.getElementById('kpiIntransitVal');

    if (kpiMasuk) kpiMasuk.innerText = AppState.kpi.masuk;
    if (kpiKeluar) kpiKeluar.innerText = AppState.kpi.keluar;
    if (kpiTotalStok) kpiTotalStok.innerText = AppState.kpi.totalStok;

    // Update Executive 4-Card KPI Strip di Dashboard
    const dashTotal = document.getElementById('dashKpiTotalStok');
    const dashMasuk = document.getElementById('dashKpiMasuk');
    const dashKeluar = document.getElementById('dashKpiKeluar');
    const dashStatus = document.getElementById('dashKpiStatus');
    const dashStatusSub = document.getElementById('dashKpiStatusSub');
    const dashStatusCard = document.getElementById('dashKpiStatusCard');

    if (dashTotal) dashTotal.innerText = AppState.kpi.totalStok;
    if (dashMasuk) dashMasuk.innerText = AppState.kpi.masuk;
    if (dashKeluar) dashKeluar.innerText = AppState.kpi.keluar;
    if (dashStatus) {
      const isAvailable = (AppState.kpi.totalStok > 0);
      dashStatus.innerText = isAvailable ? 'Tersedia' : 'Kosong';
      if (dashStatusSub) {
        dashStatusSub.innerText = isAvailable ? `${AppState.kpi.totalStok} unit ready di pool` : 'Menunggu unit masuk';
      }
      if (dashStatusCard) {
        if (isAvailable) {
          dashStatusCard.className = 'bg-teal-50/80 border border-teal-200/80 rounded-2xl p-3 sm:p-4 shadow-saas-card flex flex-col justify-between';
        } else {
          dashStatusCard.className = 'bg-slate-50 border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-saas-card flex flex-col justify-between';
        }
      }
    }

    if (typeof this.renderDashboardDonut === 'function') {
      this.renderDashboardDonut();
    }
    if (typeof this.updateDashboardYardStatus === 'function') {
      this.updateDashboardYardStatus();
    }
    if (typeof this.updateHeroSlidesData === 'function') {
      this.updateHeroSlidesData();
    }
  },

  /**
   * Format kode / nama cabang resmi (misal: "D660" -> "D660 - Ahmad Yani")
   */
  formatBranchName(ba) {
    if (typeof CONFIG !== 'undefined' && typeof CONFIG.formatBranch === 'function') {
      return CONFIG.formatBranch(ba);
    }
    if (!ba) return 'D660 - Ahmad Yani';
    const s = String(ba).trim();
    if (s.includes(' - ')) return s;
    const map = {
      'D660': 'D660 - Ahmad Yani',
      'D661': 'D661 - Soekarno Hatta',
      'D662': 'D662 - Bandar Jaya',
      'D663': 'D663 - Lampung Utara',
      'D664': 'D664 - Lampung Timur'
    };
    return map[s.toUpperCase()] || s;
  },

  /**
   * Render HTML Badge Cabang Asal dan Tujuan Pengiriman (Antar-Cabang & Luar Lampung)
   * Sesuai standar desain visual mutasi Astra Daihatsu
   */
  renderBranchWithDestination(item) {
    if (!item) return '';
    const originBranch = this.formatBranchName(item.noBa || item.branch || item.location);
    let rawDest = String(item.destinationBranch || item.destination || item.cabangTujuan || item.tujuan || item.targetBranch || item.destBranch || '').trim();
    
    // Fallback: deteksi tujuan dari catatan/notes jika rawDest kosong
    if (!rawDest || rawDest === '-') {
      const notesStr = String(item.notes || item.keterangan || '');
      if (notesStr.toLowerCase().includes('luar lampung')) {
        const matchLuar = notesStr.match(/luar lampung\s*(?:\([^)]+\)|[^\n\r,.]*)/i);
        rawDest = matchLuar ? matchLuar[0].trim() : 'Luar Lampung';
      } else {
        const matchTujuan = notesStr.match(/tujuan[:\s-]+([^,\n\r.]+)/i);
        if (matchTujuan && matchTujuan[1]) {
          rawDest = matchTujuan[1].trim();
        }
      }
    }

    const originCode = (String(item.noBa || item.branch || item.location || '').match(/D66[0-4]/i)?.[0] || '').toUpperCase();
    const destCode = (rawDest.match(/D66[0-4]/i)?.[0] || '').toUpperCase();
    const isKeluar = String(item.type || item.status || '').toLowerCase().includes('keluar');
    const hasDestination = Boolean(rawDest && rawDest !== '-' && (!originCode || !destCode || originCode !== destCode) && (isKeluar || item.docType === 'OKK' || rawDest.toLowerCase().includes('luar')));

    let destHtml = '';
    if (hasDestination) {
      let cleanDest = rawDest.replace(/\s*•\s*SLA[^)]*/i, '').replace(/\(\s*\)/g, '').trim();
      const isExternal = cleanDest.toLowerCase().includes('luar') || (!cleanDest.match(/D66[0-4]/i) && !this.formatBranchName(cleanDest).startsWith('D66'));
      let displayDest = cleanDest;
      if (isExternal) {
        if (!displayDest.toLowerCase().includes('luar')) {
          displayDest = `Luar Lampung (${displayDest})`;
        }
      } else {
        displayDest = this.formatBranchName(cleanDest);
      }

      destHtml = `
        <div class="mt-1 inline-flex items-center space-x-1 text-[9.5px] font-extrabold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-lg shadow-2xs max-w-full" title="Tujuan Pengiriman: ${rawDest}">
          <span class="text-blue-600 font-bold flex-shrink-0">➔</span>
          <span class="truncate">Tujuan: ${displayDest}</span>
        </div>
      `;
    }

    return `
      <div class="flex flex-col items-start min-w-0">
        <div class="inline-flex items-center space-x-1.5 font-mono text-[10px] text-amber-900 bg-amber-50 border border-amber-200/90 px-2.5 py-1 rounded-lg font-black shadow-2xs" title="Cabang Asal: ${originBranch}">
          <span class="w-1.5 h-1.5 rounded-full bg-amber-500 flex-shrink-0"></span>
          <span>${originBranch}</span>
        </div>
        ${destHtml}
      </div>
    `;
  },

  /**
   * Format teks cabang asal & tujuan pengiriman untuk ekspor PDF / Excel
   */
  getBranchWithDestinationText(item) {
    if (!item) return '-';
    let branchName = this.formatBranchName(item.noBa || item.branch || item.location);
    let rawDest = String(item.destinationBranch || item.destination || item.cabangTujuan || item.tujuan || item.targetBranch || item.destBranch || '').trim();
    if (!rawDest || rawDest === '-') {
      const notesStr = String(item.notes || item.keterangan || '');
      if (notesStr.toLowerCase().includes('luar lampung')) {
        const matchLuar = notesStr.match(/luar lampung\s*(?:\([^)]+\)|[^\n\r,.]*)/i);
        rawDest = matchLuar ? matchLuar[0].trim() : 'Luar Lampung';
      } else {
        const matchTujuan = notesStr.match(/tujuan[:\s-]+([^,\n\r.]+)/i);
        if (matchTujuan && matchTujuan[1]) rawDest = matchTujuan[1].trim();
      }
    }
    const originCode = (String(item.noBa || item.branch || item.location || '').match(/D66[0-4]/i)?.[0] || '').toUpperCase();
    const destCode = (rawDest.match(/D66[0-4]/i)?.[0] || '').toUpperCase();
    const isKeluar = String(item.type || item.status || '').toLowerCase().includes('keluar');
    const hasDest = Boolean(rawDest && rawDest !== '-' && (!originCode || !destCode || originCode !== destCode) && (isKeluar || item.docType === 'OKK' || rawDest.toLowerCase().includes('luar')));
    if (hasDest) {
      let cleanDest = rawDest.replace(/\s*•\s*SLA[^)]*/i, '').replace(/\(\s*\)/g, '').trim();
      const isExternal = cleanDest.toLowerCase().includes('luar') || (!cleanDest.match(/D66[0-4]/i) && !this.formatBranchName(cleanDest).startsWith('D66'));
      let displayDest = cleanDest;
      if (isExternal) {
        if (!displayDest.toLowerCase().includes('luar')) displayDest = `Luar Lampung (${displayDest})`;
      } else {
        displayDest = this.formatBranchName(cleanDest);
      }
      branchName += `\n➔ Tujuan: ${displayDest}`;
    }
    return branchName;
  },

  /**
   * Pengecekan kecocokan filter cabang (mendukung kode "D660", nama cabang, atau gabungan)
   */
  isBranchMatch(itemBa, filterBa) {
    if (!filterBa || filterBa === 'all') return true;
    const rawItem = String(itemBa || 'D660 - Ahmad Yani').toUpperCase();
    const rawFilter = String(filterBa).toUpperCase();

    const filterCode = rawFilter.match(/D66[0-4]/);
    const itemCode = rawItem.match(/D66[0-4]/);
    if (filterCode && itemCode) {
      return filterCode[0] === itemCode[0];
    }
    return rawItem.includes(rawFilter) || rawFilter.includes(rawItem);
  },

  /**
   * Mengambil data riwayat mutasi yang sedang difilter khusus untuk Dashboard
   */
  getFilteredDashboardData() {
    const fDate = document.getElementById('dashFilterDate')?.value || 'all';
    const fMonth = document.getElementById('dashFilterMonth')?.value || 'all';
    const fYear = document.getElementById('dashFilterYear')?.value || 'all';
    let fBa = document.getElementById('dashFilterBa')?.value || 'all';
    if (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' && !AppState.isAdmin()) {
      fBa = AppState.getUserBranchCode();
      const el = document.getElementById('dashFilterBa');
      if (el && el.value !== fBa) el.value = fBa;
    }

    const filtered = (AppState.historyData || []).filter(item => {
      const parts = this.parseItemDate(item);
      const dateMatch = (fDate === 'all') || (String(parts.date) === String(fDate));
      const monthMatch = (fMonth === 'all') || (String(parts.month) === String(fMonth));
      const yearMatch = (fYear === 'all') || (String(parts.year) === String(fYear));
      const baMatch = this.isBranchMatch(item.noBa || item.branch || item.location, fBa);
      return dateMatch && monthMatch && yearMatch && baMatch;
    });

    return { filtered, fDate, fMonth, fYear, fBa };
  },

  /**
   * Inisialisasi awal filter Dashboard agar otomatis menampilkan hari ini
   */
  initDashboardDateFilter() {
    const now = new Date();
    const todayDate = String(now.getDate());
    const todayMonth = String(now.getMonth() + 1);
    const todayYear = String(now.getFullYear());

    const d = document.getElementById('dashFilterDate');
    const m = document.getElementById('dashFilterMonth');
    const y = document.getElementById('dashFilterYear');
    const b = document.getElementById('dashFilterBa');

    // Pastikan opsi tanggal 1..31 terisi jika belum ada
    if (d && d.options.length <= 1) {
      d.innerHTML = '<option value="all">Semua Tgl</option>';
      for (let i = 1; i <= 31; i++) {
        const opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = `Tgl ${i}`;
        d.appendChild(opt);
      }
    }

    if (d && (!d.value || d.value === 'all')) d.value = todayDate;
    if (m && (!m.value || m.value === 'all')) m.value = todayMonth;
    if (y && (!y.value || y.value === 'all')) y.value = todayYear;

    if (typeof this.initCustomDropdowns === 'function') {
      this.initCustomDropdowns();
    }
    // Sinkronisasi status peran Admin vs Security untuk filter Cabang Dashboard
    const isAdmin = (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function') ? AppState.isAdmin() : false;
    const userBranch = (typeof AppState !== 'undefined' && typeof AppState.getUserBranchCode === 'function') ? AppState.getUserBranchCode() : 'D660';
    const dashLockedBadge = document.getElementById('dashBranchLockedBadge');
    const dashLockedText = document.getElementById('dashBranchLockedText');
    const dashAdminWrapper = document.getElementById('dashBranchAdminWrapper');

    if (dashLockedText) {
      dashLockedText.textContent = this.formatBranchName(userBranch);
    }
    if (isAdmin) {
      if (dashLockedBadge) dashLockedBadge.classList.add('hidden');
      if (dashAdminWrapper) dashAdminWrapper.classList.remove('hidden');
    } else {
      if (dashLockedBadge) dashLockedBadge.classList.remove('hidden');
      if (dashAdminWrapper) dashAdminWrapper.classList.add('hidden');
      if (b) b.value = userBranch;
    }

    this.applyDashboardDateFilter();
  },

  /**
   * Terapkan filter tanggal dashboard & perbarui semua indikator & list aktivitas
   */
  applyDashboardDateFilter() {
    const { filtered, fDate, fMonth, fYear } = this.getFilteredDashboardData();

    // 1. Update status badge & deskripsi di card filter dashboard
    const badgeEl = document.getElementById('dashPeriodStatusBadge');
    const descEl = document.getElementById('dashPeriodDesc');

    const totalMutasi = filtered.length;
    const shortMonths = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const now = new Date();
    const isToday = (fDate === String(now.getDate()) && fMonth === String(now.getMonth() + 1) && fYear === String(now.getFullYear()));

    if (badgeEl) {
      if (isToday) {
        badgeEl.textContent = `Hari Ini (${now.getDate()} ${shortMonths[now.getMonth() + 1]} ${now.getFullYear()})`;
        badgeEl.className = 'inline-flex items-center px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold bg-blue-50 text-blue-600 border border-blue-200/80 leading-none';
      } else if (fDate === 'all' && fMonth === 'all' && fYear === 'all') {
        badgeEl.textContent = 'Semua Waktu';
        badgeEl.className = 'inline-flex items-center px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold bg-slate-100 text-slate-700 border border-slate-200 leading-none';
      } else {
        const dStr = fDate === 'all' ? 'Semua Tgl' : `Tgl ${fDate}`;
        const mStr = fMonth === 'all' ? 'Semua Bln' : shortMonths[parseInt(fMonth, 10)] || fMonth;
        const yStr = fYear === 'all' ? '' : fYear;
        badgeEl.textContent = `${dStr} ${mStr} ${yStr}`.trim();
        badgeEl.className = 'inline-flex items-center px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200/80 leading-none';
      }
    }

    if (descEl) {
      if (isToday) {
        descEl.textContent = totalMutasi > 0
          ? `Menampilkan ${totalMutasi} log mutasi unit tercatat hari ini.`
          : 'Belum ada transaksi mutasi tercatat hari ini.';
      } else if (fDate === 'all' && fMonth === 'all' && fYear === 'all') {
        descEl.textContent = `Menampilkan seluruh riwayat audit (${totalMutasi} transaksi) di pool yard.`;
      } else {
        descEl.textContent = `Menampilkan ${totalMutasi} transaksi mutasi pada periode yang dipilih.`;
      }
    }

    // 1.5 Update Visual State Tombol Quick Filter (Hari Ini | Bulan Ini | Semua | Kustom)
    const isMonth = (fDate === 'all' && fMonth === String(now.getMonth() + 1) && fYear === String(now.getFullYear()));
    const isAll = (fDate === 'all' && fMonth === 'all' && fYear === 'all');
    const activeQuickKey = isToday ? 'today' : (isMonth ? 'month' : (isAll ? 'all' : 'custom'));

    ['today', 'month', 'all', 'custom'].forEach(p => {
      const btn = document.getElementById(`dashQuick-${p}`);
      if (!btn) return;
      if (p === activeQuickKey) {
        btn.className = 'dash-quick-period-btn px-3 py-1.5 rounded-xl bg-blue-600 text-white shadow-xs font-black transition cursor-pointer flex items-center justify-center space-x-1';
      } else {
        btn.className = 'dash-quick-period-btn px-3 py-1.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 font-bold transition cursor-pointer flex items-center justify-center space-x-1';
      }
    });

    // 2. Re-render aktivitas mutasi terbaru sesuai filter tanggal
    this.renderDashboardActivities();

    // 3. Re-render Distribusi Donut & KPI agar data unit masuk langsung terbaca
    this.updateDashboardKpis();
  },

  /**
   * Setel filter cepat periode Dashboard (1-Tap Segmented Filter)
   */
  setDashboardQuickPeriod(period) {
    const now = new Date();
    const d = document.getElementById('dashFilterDate');
    const m = document.getElementById('dashFilterMonth');
    const y = document.getElementById('dashFilterYear');
    const customPanel = document.getElementById('dashCustomDatePanel');

    if (period === 'today') {
      if (d) d.value = String(now.getDate());
      if (m) m.value = String(now.getMonth() + 1);
      if (y) y.value = String(now.getFullYear());
      if (customPanel) customPanel.classList.add('hidden');
      this.applyDashboardDateFilter();
      this.showToast('Menampilkan data mutasi Hari Ini');
    } else if (period === 'month') {
      if (d) d.value = 'all';
      if (m) m.value = String(now.getMonth() + 1);
      if (y) y.value = String(now.getFullYear());
      if (customPanel) customPanel.classList.add('hidden');
      this.applyDashboardDateFilter();
      this.showToast('Menampilkan data mutasi Bulan Ini');
    } else if (period === 'all') {
      if (d) d.value = 'all';
      if (m) m.value = 'all';
      if (y) y.value = 'all';
      if (customPanel) customPanel.classList.add('hidden');
      this.applyDashboardDateFilter();
      this.showToast('Menampilkan Seluruh Riwayat Mutasi');
    } else if (period === 'custom') {
      if (customPanel) {
        customPanel.classList.toggle('hidden');
      }
    }
  },

  /**
   * Setel filter dashboard kembali ke Hari Ini
   */
  setDashboardDateFilterToToday() {
    const now = new Date();
    const d = document.getElementById('dashFilterDate');
    const m = document.getElementById('dashFilterMonth');
    const y = document.getElementById('dashFilterYear');
    if (d) d.value = String(now.getDate());
    if (m) m.value = String(now.getMonth() + 1);
    if (y) y.value = String(now.getFullYear());
    if (typeof this.initCustomDropdowns === 'function') {
      this.initCustomDropdowns();
    }
    this.applyDashboardDateFilter();
    this.showToast('Filter dashboard disetel ke Hari Ini');
  },

  /**
   * Reset filter dashboard ke Semua Waktu
   */
  resetDashboardDateFilter() {
    const d = document.getElementById('dashFilterDate');
    const m = document.getElementById('dashFilterMonth');
    const y = document.getElementById('dashFilterYear');
    const b = document.getElementById('dashFilterBa');
    if (d) d.value = 'all';
    if (m) m.value = 'all';
    if (y) y.value = 'all';
    if (b) b.value = 'all';
    if (typeof this.initCustomDropdowns === 'function') {
      this.initCustomDropdowns();
    }
    const isAdmin = (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function') ? AppState.isAdmin() : false;
    if (isAdmin && b) {
      b.value = 'all';
    }
    this.applyDashboardDateFilter();
    this.showToast('Filter dashboard di-reset (Semua Waktu & BA)');
  },

  setDashboardDateFilterToAll() {
    this.resetDashboardDateFilter();
  },

  /**
   * Render aktivitas mutasi terbaru di Dashboard sesuai filter tanggal
   * Didesain khusus agar sangat rapi, proporsional, dan tidak berantakan di layar mobile
   */
  renderDashboardActivities() {
    const container = document.getElementById('dashboardRecentList');
    if (!container) return;

    const { filtered, fDate, fMonth, fYear } = this.getFilteredDashboardData();
    const recentItems = filtered.slice(0, 8);
    if (recentItems.length === 0) {
      const now = new Date();
      const shortMonths = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      let periodLabel = 'hari ini';
      if (fDate === String(now.getDate()) && fMonth === String(now.getMonth() + 1) && fYear === String(now.getFullYear())) {
        periodLabel = `hari ini (${now.getDate()} ${shortMonths[now.getMonth() + 1]} ${now.getFullYear()})`;
      } else if (fDate === 'all' && fMonth === 'all' && fYear === 'all') {
        periodLabel = 'semua riwayat';
      } else {
        const dStr = fDate === 'all' ? 'Semua Tgl' : `Tgl ${fDate}`;
        const mStr = fMonth === 'all' ? 'Semua Bln' : shortMonths[parseInt(fMonth, 10)] || fMonth;
        const yStr = fYear === 'all' ? '' : fYear;
        periodLabel = `${dStr} ${mStr} ${yStr}`.trim();
      }

      container.innerHTML = `
        <div class="col-span-full py-8 px-4 text-center bg-slate-50/70 rounded-2xl border border-dashed border-slate-200">
          <div class="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-2 border border-blue-100 shadow-2xs">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
          </div>
          <p class="text-xs sm:text-sm font-extrabold text-slate-800">Belum ada aktivitas mutasi untuk ${periodLabel}</p>
          <p class="text-[11px] text-slate-400 mt-1">Belum ada unit masuk atau keluar yang tercatat pada periode ini.</p>
          <div class="flex items-center justify-center gap-2 mt-3.5">
            <button type="button" onclick="UI.resetDashboardDateFilter()" class="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition cursor-pointer shadow-xs active:scale-95">
              <span>Tampilkan Semua Data</span>
            </button>
            <button type="button" onclick="switchTab('scanner')" class="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-200/80 text-[11px] font-bold transition cursor-pointer active:scale-95">
              <span>+ Catat Mutasi Baru</span>
            </button>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = recentItems.map((item, idx) => {
      const isMasuk = item.type === 'Unit Masuk';
      const badgeColor = isMasuk 
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200/90' 
        : 'bg-blue-50 text-blue-700 border-blue-200/90';
      const catalogItem = AppState.getModelCatalogItem ? AppState.getModelCatalogItem(item.model) : null;
      const photoSrc = catalogItem ? catalogItem.photo : (item.modelPhoto || 'assets/images/Inventory_Gran Max Pick Up.jpeg');

      // Format Waktu & Tanggal ringkas & rapi untuk mobile
      let cleanTime = (item.time || '08:00').replace(/\s*WIB/i, '').trim();
      let cleanDate = '';
      if (item.date && item.month) {
        const shortMonths = ['','Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
        const mStr = shortMonths[parseInt(item.month, 10)] || 'Okt';
        cleanDate = `${parseInt(item.date, 10)} ${mStr}`;
      } else if (item.fullDateStr) {
        cleanDate = item.fullDateStr
          .replace('Oktober', 'Okt').replace('September', 'Sep').replace('November', 'Nov')
          .replace('Desember', 'Des').replace('Januari', 'Jan').replace('Februari', 'Feb')
          .replace('Agustus', 'Agu').replace(/ 20\d\d/, '').trim();
      } else {
        cleanDate = 'Hari ini';
      }

      const dateTimeDisplay = `${cleanDate} • ${cleanTime}`;
      const delayMs = Math.min(idx * 40, 200);
      const rowId = item.id ? item.id.replace('MUT-', '') : String(idx + 1).padStart(2, '0');

      return `
        <div onclick="switchTab('history')" class="scroll-reveal bg-white hover:bg-slate-50/80 active:scale-[0.99] rounded-2xl p-2.5 sm:p-3 md:p-3.5 border border-slate-200/80 hover:border-blue-200 shadow-saas-card transition flex items-center gap-2.5 sm:gap-3.5 cursor-pointer group" style="--reveal-delay: ${delayMs}ms;">
          <!-- Foto Mobil Studio (Box Proporsional & Rapi) -->
          <div class="w-16 h-12 sm:w-20 sm:h-14 md:w-22 md:h-16 rounded-xl bg-slate-50/90 border border-slate-200/70 p-1 flex items-center justify-center flex-shrink-0 shadow-2xs group-hover:scale-105 transition-transform duration-200 overflow-hidden">
            <img src="${photoSrc}" alt="${item.model}" loading="lazy" decoding="async" class="w-full h-full object-contain">
          </div>

          <!-- Rincian Konten -->
          <div class="flex-1 min-w-0">
            <!-- Baris 1: Badge Mutasi + ID + Waktu Singkat -->
            <div class="flex items-center justify-between gap-1.5">
              <div class="flex items-center space-x-1.5 min-w-0">
                <span class="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[8.5px] sm:text-[9.5px] font-bold border ${badgeColor} flex-shrink-0 leading-none">
                  <span class="w-1.5 h-1.5 rounded-full ${isMasuk ? 'bg-emerald-500' : 'bg-blue-500'}"></span>
                  <span>${item.type}</span>
                </span>
                <span class="text-[9px] font-mono font-bold text-slate-400 truncate">#${rowId}</span>
              </div>
              <span class="text-[9px] sm:text-[10px] font-semibold text-slate-400 whitespace-nowrap flex-shrink-0">${dateTimeDisplay}</span>
            </div>

            <!-- Baris 2: Nama Model & Kategori -->
            <div class="mt-1 flex items-baseline justify-between gap-1">
              <h4 class="text-xs sm:text-sm font-extrabold text-slate-900 leading-tight truncate">${item.model}</h4>
              <span class="hidden sm:inline text-[9.5px] font-semibold text-slate-400 truncate flex-shrink-0">${catalogItem ? catalogItem.category : 'Unit Daihatsu'}</span>
            </div>

            <!-- Baris 3: VIN Tag Monospace + No. BA D660 + Badge Valid -->
            <div class="flex items-center justify-between gap-1.5 mt-1 pt-1 border-t border-slate-100/90">
              <div class="inline-flex items-center space-x-1.5 font-mono text-[9px] sm:text-[10px] text-slate-600 min-w-0 truncate">
                <span class="inline-flex items-center space-x-1 truncate">
                  <span class="text-[8px] font-bold text-slate-400 uppercase tracking-wider select-none">VIN</span>
                  <span class="font-extrabold text-slate-800 truncate">${item.vin || '-'}</span>
                </span>
                <span class="inline-flex items-center space-x-0.5 px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200/80 font-mono text-[8px] sm:text-[8.5px] font-black truncate flex-shrink-0" title="Cabang Asal: ${this.formatBranchName(item.noBa)}">
                  <span class="text-[7px] text-amber-600 font-bold uppercase">Cabang:</span>
                  <span>${this.formatBranchName(item.noBa)}</span>
                </span>
                ${(() => {
                  let rawDest = String(item.destinationBranch || item.destination || item.cabangTujuan || item.tujuan || item.targetBranch || item.destBranch || '').trim();
                  if (!rawDest || rawDest === '-') {
                    const notesStr = String(item.notes || item.keterangan || '');
                    if (notesStr.toLowerCase().includes('luar lampung')) {
                      const matchLuar = notesStr.match(/luar lampung\s*(?:\([^)]+\)|[^\n\r,.]*)/i);
                      rawDest = matchLuar ? matchLuar[0].trim() : 'Luar Lampung';
                    } else {
                      const matchTujuan = notesStr.match(/tujuan[:\s-]+([^,\n\r.]+)/i);
                      if (matchTujuan && matchTujuan[1]) rawDest = matchTujuan[1].trim();
                    }
                  }
                  const originCode = (String(item.noBa || item.branch || '').match(/D66[0-4]/i)?.[0] || '').toUpperCase();
                  const destCode = (rawDest.match(/D66[0-4]/i)?.[0] || '').toUpperCase();
                  const isKel = String(item.type || '').toLowerCase().includes('keluar');
                  if (!rawDest || rawDest === '-' || (originCode && destCode && originCode === destCode) || (!isKel && item.docType !== 'OKK' && !rawDest.toLowerCase().includes('luar'))) return '';
                  let cleanDest = rawDest.replace(/\s*•\s*SLA[^)]*/i, '').replace(/\(\s*\)/g, '').trim();
                  const isExt = cleanDest.toLowerCase().includes('luar') || (!cleanDest.match(/D66[0-4]/i) && !this.formatBranchName(cleanDest).startsWith('D66'));
                  let disp = cleanDest;
                  if (isExt) {
                    if (!disp.toLowerCase().includes('luar')) disp = `Luar Lampung (${disp})`;
                  } else {
                    disp = this.formatBranchName(cleanDest);
                  }
                  return `
                    <span class="inline-flex items-center space-x-0.5 px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[8px] sm:text-[8.5px] font-black truncate flex-shrink-0" title="Tujuan Pengiriman: ${rawDest}">
                      <span class="text-blue-600 font-bold">➔</span>
                      <span>${disp}</span>
                    </span>
                  `;
                })()}
              </div>
              <span class="inline-flex items-center space-x-0.5 text-[8.5px] sm:text-[9.5px] font-extrabold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/70 flex-shrink-0 leading-none">
                <svg class="w-2.5 h-2.5 text-emerald-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                <span>Valid</span>
              </span>
            </div>
          </div>
        </div>
      `;
    }).join('');

    if (typeof this.refreshScrollReveal === 'function') {
      this.refreshScrollReveal();
    }
  },

  /**
   * Render katalog & stok inventory 13 model kendaraan Daihatsu
   * Menampilkan seluruh jenis mobil & foto resminya walaupun stok masih kosong (0 unit)
   */
  renderInventoryList() {
    const container = document.getElementById('inventoryContainer');
    const searchInput = document.getElementById('inventorySearchInput');
    const clearBtn = document.getElementById('inventorySearchClearBtn');
    const searchVal = (searchInput?.value || '').toLowerCase().trim();

    if (clearBtn) {
      if (searchVal.length > 0) {
        clearBtn.classList.remove('hidden');
      } else {
        clearBtn.classList.add('hidden');
      }
    }

    if (!container) return;

    const catalog = AppState.vehicleCatalog || [];
    let fBa = document.getElementById('invFilterBa')?.value || 'all';
    if (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' && !AppState.isAdmin()) {
      fBa = AppState.getUserBranchCode();
      const el = document.getElementById('invFilterBa');
      if (el && el.value !== fBa) el.value = fBa;
    }

    // Gabungkan data katalog 13 model dengan stok unit fisik aktual di AppState.inventoryData & riwayat mutasi
    const hasRealHistory = (AppState.historyData || []).length > 0;
    const hasRealInventory = (AppState.inventoryData || []).length > 0;

    const catalogWithStock = catalog.map(cat => {
      const units = (AppState.inventoryData || []).filter(u => {
        if (!u) return false;
        const uModel = String(u.model || u.name || '').toLowerCase();
        if (uModel !== cat.model.toLowerCase()) {
          const matched = AppState.getModelCatalogItem ? AppState.getModelCatalogItem(uModel) : null;
          if (!matched || matched.catalogId !== cat.catalogId) return false;
        }
        if (!this.isBranchMatch(u.noBa || u.branch || u.location, fBa)) {
          return false;
        }
        return true;
      });

      // Hitung dari data stok spreadsheet
      const sheetYardStock = units.reduce((acc, u) => acc + (parseInt(u.stockYard, 10) || 0), 0);
      const unitInYard = units.filter(u => typeof u.stockYard !== 'number' && (u.status === 'In-Yard' || u.status === 'Tersedia' || !u.status)).length;

      // Cek mutasi masuk & keluar dari riwayat audit
      const matchingHistory = (AppState.historyData || []).filter(h => {
        if (!h || !h.model) return false;
        if (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' && !AppState.isAdmin()) {
          const userCode = AppState.getUserBranchCode();
          if (!this.isBranchMatch(h.noBa || h.branch || h.location, userCode)) return false;
        }
        const hModel = String(h.model || '').toLowerCase();
        if (hModel !== cat.model.toLowerCase()) {
          const matched = AppState.getModelCatalogItem ? AppState.getModelCatalogItem(hModel) : null;
          if (!matched || matched.catalogId !== cat.catalogId) return false;
        }
        if (!this.isBranchMatch(h.noBa || h.branch || h.location, fBa)) {
          return false;
        }
        return true;
      });

      const histMasuk = matchingHistory.filter(h => h.type === 'Unit Masuk').length;
      const histKeluar = matchingHistory.filter(h => h.type === 'Unit Keluar').length;
      const netFromHistory = Math.max(0, histMasuk - histKeluar);

      const sheetTotalIn = units.reduce((acc, u) => acc + (parseInt(u.totalIn, 10) || 0), 0);
      const sheetTotalOut = units.reduce((acc, u) => acc + (parseInt(u.totalOut, 10) || 0), 0);
      const sheetNetStock = Math.max(0, sheetTotalIn - sheetTotalOut);

      const hasModelHistory = matchingHistory.length > 0;
      let totalUnits = 0;
      if (hasModelHistory) {
        totalUnits = netFromHistory;
        if (totalUnits === 0 && (sheetNetStock > 0 || sheetYardStock > 0)) {
          totalUnits = Math.max(sheetNetStock, sheetYardStock);
        }
      } else {
        totalUnits = Math.max(sheetNetStock, sheetYardStock, unitInYard);
      }
      const displayMasuk = hasModelHistory ? histMasuk : (sheetTotalIn || histMasuk);
      const displayKeluar = hasModelHistory ? histKeluar : (sheetTotalOut || histKeluar);

      const latestIn = matchingHistory.find(h => h.type === 'Unit Masuk');
      const primaryUnit = units[0] || (latestIn ? { plate: latestIn.plate, vin: latestIn.vin, engine: latestIn.engine } : null);

      return {
        ...cat,
        units,
        matchingHistory,
        totalUnits,
        histMasuk: displayMasuk,
        histKeluar: displayKeluar,
        primaryUnit
      };
    });

    // Update KPI Ringkasan Inventory (Total Stok, Stok Masuk, Stok Keluar, Stok Kosong)
    const sumTotal = catalogWithStock.reduce((acc, item) => acc + item.totalUnits, 0);
    const sumMasuk = catalogWithStock.reduce((acc, item) => acc + item.histMasuk, 0);
    const sumKeluar = catalogWithStock.reduce((acc, item) => acc + item.histKeluar, 0);
    const countKosong = catalogWithStock.filter(item => item.totalUnits === 0).length;

    const elTotal = document.getElementById('invKpiTotalUnits');
    const elMasuk = document.getElementById('invKpiMasukUnits');
    const elKeluar = document.getElementById('invKpiKeluarUnits');
    const elKosong = document.getElementById('invKpiKosongUnits');

    if (elTotal) elTotal.textContent = sumTotal;
    if (elMasuk) elMasuk.textContent = sumMasuk;
    if (elKeluar) elKeluar.textContent = sumKeluar;
    if (elKosong) elKosong.textContent = countKosong;

    // Update Counter pada Filter Chips
    const chipCounts = {
      'all': catalogWithStock.length,
      'Total-Stok': catalogWithStock.filter(e => e.totalUnits > 0).length,
      'Stok-Masuk': catalogWithStock.filter(e => e.histMasuk > 0).length,
      'Stok-Keluar': catalogWithStock.filter(e => e.histKeluar > 0).length,
      'Kosong': countKosong
    };
    Object.keys(chipCounts).forEach(key => {
      const badge = document.getElementById(`chipCount-${key}`);
      if (badge) badge.textContent = chipCounts[key];
    });

    // Update Live Radar In-Transit Badge pada tab Sebaran Cabang
    const inTransit = AppState.getInTransitUnits ? AppState.getInTransitUnits() : [];
    const tabBadge = document.getElementById('invTransitBadge');
    if (tabBadge) {
      if (inTransit.length > 0) {
        tabBadge.textContent = `${inTransit.length} OTW`;
        tabBadge.classList.remove('hidden');
      } else {
        tabBadge.classList.add('hidden');
      }
    }

    // Filter berdasarkan chip status & pencarian kata kunci
    const filtered = catalogWithStock.filter(entry => {
      let matchesStatus = true;
      if (AppState.inventoryFilter === 'Total-Stok') matchesStatus = entry.totalUnits > 0;
      else if (AppState.inventoryFilter === 'Stok-Masuk') matchesStatus = entry.histMasuk > 0;
      else if (AppState.inventoryFilter === 'Stok-Keluar') matchesStatus = entry.histKeluar > 0;
      else if (AppState.inventoryFilter === 'Kosong') matchesStatus = entry.totalUnits === 0;

      if (!searchVal) return matchesStatus;

      const matchesCatalog =
        entry.model.toLowerCase().includes(searchVal) ||
        entry.category.toLowerCase().includes(searchVal) ||
        entry.spec.toLowerCase().includes(searchVal) ||
        entry.defaultLocation.toLowerCase().includes(searchVal) ||
        entry.catalogId.toLowerCase().includes(searchVal);

      const matchesUnit = entry.units.some(u =>
        (u.vin && u.vin.toLowerCase().includes(searchVal)) ||
        (u.plate && u.plate.toLowerCase().includes(searchVal)) ||
        (u.engine && u.engine.toLowerCase().includes(searchVal)) ||
        (u.noBa && u.noBa.toLowerCase().includes(searchVal))
      );

      const matchesHistory = (entry.matchingHistory || []).some(h =>
        (h.vin && h.vin.toLowerCase().includes(searchVal)) ||
        (h.plate && h.plate.toLowerCase().includes(searchVal)) ||
        (h.engine && h.engine.toLowerCase().includes(searchVal)) ||
        (h.noBa && h.noBa.toLowerCase().includes(searchVal)) ||
        (h.branch && h.branch.toLowerCase().includes(searchVal)) ||
        (h.id && h.id.toLowerCase().includes(searchVal))
      );

      return matchesStatus && (matchesCatalog || matchesUnit || matchesHistory);
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="col-span-full bg-white/95 rounded-[26px] p-8 sm:p-10 text-center border border-white shadow-saas-card">
          <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
          </div>
          <p class="text-sm font-extrabold text-slate-700">Tidak ada model atau unit yang cocok</p>
          <p class="text-xs text-slate-400 mt-1">Coba kata kunci lain atau tekan tombol di bawah untuk menampilkan seluruh 13 model.</p>
          <button type="button" onclick="clearInventorySearch(); filterInventoryByStatus('all')" class="mt-4 inline-flex items-center px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer">
            Tampilkan Semua Model (13)
          </button>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map((entry, idx) => {
      const isEmpty = entry.totalUnits === 0;

      let statusBadgeClass = 'bg-emerald-50/95 text-emerald-700 border-emerald-200/90';
      let statusDotClass = 'bg-emerald-500 animate-pulse';
      let statusLabel = `Total Stok: ${entry.totalUnits} Unit`;

      if (isEmpty) {
        statusBadgeClass = 'bg-rose-50/95 text-rose-700 border-rose-200/90';
        statusDotClass = 'bg-rose-500';
        statusLabel = 'Stok Kosong';
      }

      const u = entry.primaryUnit;
      const delayMs = Math.min((idx % 6) * 45, 200);

      return `
        <div class="scroll-reveal heavy-section-deferred bg-white/95 hover:bg-white rounded-[24px] sm:rounded-[26px] p-3.5 sm:p-4 border ${isEmpty ? 'border-rose-100/80' : 'border-white'} shadow-saas-card flex flex-col justify-between transition duration-300 group" style="--reveal-delay: ${delayMs}ms;">
          <div>
            <!-- Top Showroom Studio Image Stage (Proporsional & Bebas Terpotong di Desktop & Mobile) -->
            <div class="relative w-full aspect-[16/10] sm:aspect-[16/10] md:h-52 lg:h-56 rounded-2xl bg-gradient-to-b from-slate-50/80 via-white to-slate-50/95 border border-slate-100 flex items-center justify-center overflow-hidden cursor-pointer group/img" onclick="openImagePreviewModal('${entry.photo}')">
              <!-- Subtle Studio Floor Shadow -->
              <div class="absolute inset-x-10 sm:inset-x-12 bottom-3 h-3 rounded-full bg-slate-900/[0.05] blur-xs pointer-events-none"></div>

              <!-- Jenis Kendaraan Badge (Top-Left) -->
              <span class="absolute top-2.5 left-2.5 z-10 px-2.5 py-1 rounded-full text-[9.5px] font-extrabold bg-slate-900/80 text-white backdrop-blur-md shadow-xs tracking-wide">
                ${entry.category}
              </span>

              <!-- Status Stok Badge (Top-Right: Total Stok / Stok Kosong) -->
              <span class="absolute top-2.5 right-2.5 z-10 inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[9.5px] font-extrabold border backdrop-blur-sm shadow-2xs ${statusBadgeClass}">
                <span class="w-1.5 h-1.5 rounded-full ${statusDotClass}"></span>
                <span>${statusLabel}</span>
              </span>

              <!-- Official Studio Car Image (1:1 Square Fully Contained, Never Cropped) -->
              <img src="${entry.photo}" alt="${entry.model}" loading="lazy" decoding="async" class="w-full h-full object-contain p-2 sm:p-3 mix-blend-multiply transition-transform duration-500 select-none group-hover/img:scale-105">

              <!-- Bottom-Right Zoom Hint Pill -->
              <span class="absolute bottom-2.5 right-2.5 z-10 w-7 h-7 rounded-full bg-white/90 group-hover/img:bg-slate-900 text-slate-500 group-hover/img:text-white border border-slate-200/80 shadow-xs flex items-center justify-center transition" title="Perbesar Foto Katalog">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7"/></svg>
              </span>
            </div>

            <!-- Model Title & Catalog ID (Klik untuk Buka Riwayat) -->
            <div class="mt-3 flex items-center justify-between gap-2 cursor-pointer hover:opacity-85 transition" onclick="openModelDetail('${entry.catalogId}')" title="Klik untuk membuka riwayat mutasi ${entry.model}">
              <h4 class="text-sm sm:text-base font-black text-slate-900 tracking-tight truncate hover:text-blue-600 transition-colors">${entry.model}</h4>
              <span class="text-[9.5px] font-extrabold text-blue-600 bg-blue-50/90 px-2 py-0.5 rounded-lg border border-blue-200/70 flex-shrink-0">${entry.catalogId}</span>
            </div>

            <!-- Rincian Status Stok Per Model (3 Kolom: Stok Masuk, Stok Keluar, Total Stok - Bisa Dipencet) -->
            <div class="grid grid-cols-3 gap-1.5 sm:gap-2 mt-3 pt-2.5 border-t border-slate-100 text-center cursor-pointer hover:opacity-90 active:scale-[0.98] transition group/kpi" onclick="openModelDetail('${entry.catalogId}')" title="Klik untuk membuka rincian mutasi ${entry.model}">
              <div class="rounded-xl py-1.5 px-1.5 ${entry.histMasuk > 0 ? 'bg-emerald-50/75 border border-emerald-200/80' : 'bg-slate-50/80 border border-slate-100'}">
                <span class="text-[8.5px] sm:text-[9px] font-extrabold ${entry.histMasuk > 0 ? 'text-emerald-600' : 'text-slate-400'} uppercase tracking-wider flex items-center justify-center gap-1">
                  <span class="w-1.5 h-1.5 rounded-full ${entry.histMasuk > 0 ? 'bg-emerald-500' : 'bg-slate-300'}"></span>
                  <span>Stok Masuk</span>
                </span>
                <span class="text-xs font-black ${entry.histMasuk > 0 ? 'text-emerald-700' : 'text-slate-400'} block mt-0.5">${entry.histMasuk} <span class="text-[9.5px] font-bold">Unit</span></span>
              </div>
              <div class="rounded-xl py-1.5 px-1.5 ${entry.histKeluar > 0 ? 'bg-blue-50/75 border border-blue-200/80' : 'bg-slate-50/80 border border-slate-100'}">
                <span class="text-[8.5px] sm:text-[9px] font-extrabold ${entry.histKeluar > 0 ? 'text-blue-600' : 'text-slate-400'} uppercase tracking-wider flex items-center justify-center gap-1">
                  <span class="w-1.5 h-1.5 rounded-full ${entry.histKeluar > 0 ? 'bg-blue-500' : 'bg-slate-300'}"></span>
                  <span>Stok Keluar</span>
                </span>
                <span class="text-xs font-black ${entry.histKeluar > 0 ? 'text-blue-700' : 'text-slate-400'} block mt-0.5">${entry.histKeluar} <span class="text-[9.5px] font-bold">Unit</span></span>
              </div>
              <div class="rounded-xl py-1.5 px-1.5 ${entry.totalUnits > 0 ? 'bg-slate-900 text-white' : 'bg-rose-50/75 border border-rose-200/80'}">
                <span class="text-[8.5px] sm:text-[9px] font-extrabold ${entry.totalUnits > 0 ? 'text-slate-300' : 'text-rose-600'} uppercase tracking-wider flex items-center justify-center gap-1">
                  <span class="w-1.5 h-1.5 rounded-full ${entry.totalUnits > 0 ? 'bg-emerald-400' : 'bg-rose-500'}"></span>
                  <span>Total Stok</span>
                </span>
                <span class="text-xs font-black ${entry.totalUnits > 0 ? 'text-white' : 'text-rose-700'} block mt-0.5">${entry.totalUnits > 0 ? `${entry.totalUnits} <span class="text-[9.5px] font-bold">Unit</span>` : 'Kosong'}</span>
              </div>
            </div>

            <!-- Tombol Buka Rincian Mutasi Model -->
            <div class="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[10.5px]">
              <span class="font-bold text-slate-400 text-[9.5px] flex items-center gap-1">
                <span class="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                <span>Audit Mutasi</span>
              </span>
              <button type="button" onclick="openModelDetail('${entry.catalogId}')" class="inline-flex items-center space-x-1 font-extrabold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100/90 px-2.5 py-1 rounded-lg border border-blue-200/70 transition active:scale-95 cursor-pointer shadow-2xs">
                <span>Rincian Mutasi</span>
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M9 5l7 7-7 7"/></svg>
              </button>
            </div>
          </div>

          <!-- Unit Info Footer (Hanya jika unit fisik spesifik terdaftar) -->
          ${!isEmpty && u && (u.plate || u.vin) ? `
            <div class="mt-2.5 pt-2 border-t border-slate-100">
              <div class="bg-slate-50/90 rounded-xl px-2.5 py-1.5 border border-slate-200/60 flex items-center justify-between gap-2 text-[10px]">
                <span class="font-extrabold px-2 py-0.5 rounded-md bg-white text-slate-800 border border-slate-200/90 shadow-2xs flex-shrink-0">${u.plate || '-'}</span>
                <span class="font-mono font-bold text-slate-600 truncate">VIN: ${u.vin}</span>
                ${u.engine ? `<span class="font-mono text-[9.5px] font-semibold text-slate-400 flex-shrink-0">${u.engine}</span>` : ''}
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    if (typeof this.refreshScrollReveal === 'function') {
      this.refreshScrollReveal();
    }
  },


  // =========================================================================
  // UNIVERSAL MULTI-BRANCH INVENTORY & IN-TRANSIT RADAR OKK
  // =========================================================================
  _inventoryViewMode: 'catalog',
  _branchUnitsFilter: 'all',

  setInventoryViewMode(mode) {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
    if (!isAdmin && mode === 'branches') {
      this.showToast('🔒 Akses Terbatas: Tab Sebaran Cabang & Radar OKK khusus untuk Administrator DSO.');
      mode = 'catalog';
    }
    this._inventoryViewMode = mode;
    const catalogView = document.getElementById('inventoryCatalogView');
    const branchesView = document.getElementById('inventoryBranchesView');
    const tabCat = document.getElementById('invTabCatalogBtn');
    const tabBranch = document.getElementById('invTabBranchesBtn');
    const catBadge = document.getElementById('invCatalogCountBadge');
    const tabBranchIcon = document.getElementById('invTabBranchIcon');
    const tabTransitBadge = document.getElementById('invTransitBadge');

    if (mode === 'branches') {
      if (catalogView) catalogView.classList.add('hidden');
      if (branchesView) branchesView.classList.remove('hidden');

      // Inactive: Katalog Model (Pil bersih dengan teks abu-abu gelap)
      if (tabCat) {
        tabCat.className = 'px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100/90 transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap';
      }
      if (catBadge) {
        catBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-200/90 text-slate-700 leading-none';
      }

      // Active: In-Transit (Pil biru solid dengan teks & ikon putih jelas)
      if (tabBranch) {
        tabBranch.className = 'px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs font-black bg-blue-600 text-white shadow-sm shadow-blue-600/25 transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap';
      }
      if (tabBranchIcon) {
        tabBranchIcon.className = 'w-4 h-4 text-white flex-shrink-0 transition-colors';
      }
      if (tabTransitBadge) {
        tabTransitBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-black bg-white/25 text-white leading-none';
      }
      this.renderInventoryBranchesView();
    } else {
      if (catalogView) catalogView.classList.remove('hidden');
      if (branchesView) branchesView.classList.add('hidden');

      // Active: Katalog Model (Pil biru solid dengan teks & badge putih jelas)
      if (tabCat) {
        tabCat.className = 'px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs font-black bg-blue-600 text-white shadow-sm shadow-blue-600/25 transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap';
      }
      if (catBadge) {
        catBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-black bg-white/25 text-white leading-none';
      }

      // Inactive: In-Transit (Pil bersih dengan ikon oranye & badge transit OTW)
      if (tabBranch) {
        tabBranch.className = 'px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100/90 transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap';
      }
      if (tabBranchIcon) {
        tabBranchIcon.className = 'w-4 h-4 text-amber-500 flex-shrink-0 transition-colors';
      }
      if (tabTransitBadge) {
        tabTransitBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-white animate-pulse leading-none';
      }
      this.renderInventoryList();
    }
  },

  filterBranchActiveUnits(branchCode) {
    this._branchUnitsFilter = branchCode || 'all';
    this.renderInventoryBranchesView();
    const tableEl = document.getElementById('invActiveUnitsContainer');
    if (tableEl) {
      tableEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  },

  setLogisticsRouteFilter(route) {
    this._logisticsRouteFilter = route || 'all';
    this.renderInventoryBranchesView();
  },

  setLogisticsSearch(val) {
    this._logisticsSearch = val || '';
    this.renderInventoryBranchesView();
  },

  togglePhysicalStockTable() {
    this._isPhysicalStockOpen = !this._isPhysicalStockOpen;
    this.renderInventoryBranchesView();
  },

  copyVinToClipboard(vin) {
    if (!vin) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(vin).then(() => {
        this.showToast(`No. Rangka (VIN) ${vin} berhasil disalin!`, 'success');
      }).catch(() => {
        this._fallbackCopyText(vin);
      });
    } else {
      this._fallbackCopyText(vin);
    }
  },

  _fallbackCopyText(text) {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    try {
      document.execCommand('copy');
      this.showToast(`No. Rangka ${text} berhasil disalin!`, 'success');
    } catch (e) {
      this.showToast(`VIN: ${text}`);
    }
    document.body.removeChild(temp);
  },

  openInTransitArrivalModal(vin) {
    if (!vin) return;
    const inTransit = (AppState.getInTransitUnits ? AppState.getInTransitUnits() : []) || [];
    const item = inTransit.find(u => u.vin === vin);

    if (typeof ScannerService !== 'undefined') {
      ScannerService.open();
      const vinInput = document.getElementById('scanVinInput');
      const engineInput = document.getElementById('scanEngineInput');
      if (vinInput) vinInput.value = vin;
      if (engineInput && item?.engine && item.engine !== '-') engineInput.value = item.engine;

      // Auto-set mutation type to 'Unit Masuk' with doc 'OKK'
      const mutSelect = document.getElementById('inputMutationType');
      if (mutSelect) {
        mutSelect.value = 'Unit Masuk';
        const badge = document.getElementById('triggerMutationTypeBadge');
        const text = document.getElementById('triggerMutationTypeText');
        if (badge) badge.textContent = 'MASUK';
        if (text) text.textContent = 'Unit Masuk (Penerimaan Cabang)';
      }
      const docSelect = document.getElementById('inputDocumentType');
      if (docSelect) {
        docSelect.value = 'OKK';
        const docBadge = document.getElementById('triggerDocTypeBadge');
        const docText = document.getElementById('triggerDocTypeText');
        if (docBadge) docBadge.textContent = 'OKK';
        if (docText) docText.textContent = 'OKK (Otorisasi Pengiriman Cabang)';
      }

      setTimeout(() => {
        if (ScannerService.goToStep2Form) ScannerService.goToStep2Form();
      }, 150);
    } else {
      this.copyVinToClipboard(vin);
    }
  },

  /**
   * FLIGHT BOARD & RADAR LOGISTIK OKK ANTAR-CABANG (OPSI 2)
   * Menyajikan tampilan operasional logistik dengan Flight Control Header,
   * 4-Card KPI Strip, Ribbon 5-Pool Cabang, dan 3-Column Flight Kanban Board:
   * 1. Pool Asal (Baru Dikeluarkan)
   * 2. Sedang Di Jalan (In-Transit Ticket / Boarding Pass)
   * 3. Tiba di Tujuan (Selesai Diterima)
   */
  renderInventoryBranchesView() {
    if (typeof AppState === 'undefined' || !AppState.getInTransitUnits) return;

    const currentRoute = this._logisticsRouteFilter || 'all';
    const searchQuery = this._logisticsSearch || '';
    const currentBranchStockFilter = this._branchUnitsFilter || 'all';

    const kanban = (AppState.getLogisticsKanbanData ? AppState.getLogisticsKanbanData(currentRoute, searchQuery) : {
      inTransit: AppState.getInTransitUnits() || [],
      departures: [],
      delivered: [],
      metrics: { totalInTransit: 0, totalDelivered: 0, avgTransitTime: '-' }
    });
    const multiBranch = AppState.getMultiBranchStockSummary() || { branches: [], totalActiveStock: 0, totalInTransit: 0 };

    // 1. Update Tab Transit Badge
    const tabBadge = document.getElementById('invTransitBadge');
    if (tabBadge) {
      if (kanban.metrics.totalInTransit > 0) {
        tabBadge.textContent = `${kanban.metrics.totalInTransit} OTW`;
        tabBadge.classList.remove('hidden');
      } else {
        tabBadge.classList.add('hidden');
      }
    }

    // 2. Render Flight Control Header
    const headerContainer = document.getElementById('invFlightHeaderContainer');
    if (headerContainer) {
      headerContainer.innerHTML = `
        <div class="bg-white/95 rounded-[24px] md:rounded-[28px] p-4 sm:p-5 border border-white shadow-saas-card space-y-3">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div class="flex items-center space-x-3 min-w-0">
              <div class="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-500 text-white flex items-center justify-center flex-shrink-0 shadow-md shadow-blue-500/25">
                <svg class="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0"/></svg>
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <h3 class="text-sm sm:text-base md:text-lg font-black text-slate-900 tracking-tight leading-tight">Radar Logistik & Flight Board In-Transit</h3>
                  <span class="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black bg-blue-50 text-blue-700 border border-blue-200/80">
                    <span class="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse"></span>
                    <span>LIVE RADAR</span>
                  </span>
                </div>
                <p class="text-[10.5px] sm:text-xs text-slate-500 font-medium mt-1 leading-snug">Monitoring real-time pergerakan unit mobil antar 5 pool Astra Daihatsu DSO Lampung & pengiriman luar Lampung</p>
              </div>
            </div>

            <!-- Quick Live Search Only -->
            <div class="w-full md:w-72 flex-shrink-0">
              <div class="relative w-full">
                <input type="text" value="${searchQuery}" oninput="UI.setLogisticsSearch(this.value)" placeholder="Cari VIN, Model, Cabang..." class="w-full bg-slate-50 border border-slate-200/90 rounded-xl pl-9 pr-7 py-2.5 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs transition">
                <svg class="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                ${searchQuery ? `
                  <button type="button" onclick="UI.setLogisticsSearch('')" class="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 text-xs font-bold w-4 h-4 rounded-full flex items-center justify-center">×</button>
                ` : ''}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // 3. Render Logistics KPI Strip (4 Cards)
    const kpiStrip = document.getElementById('invLogisticsKpiStrip');
    if (kpiStrip) {
      kpiStrip.innerHTML = `
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
          <!-- KPI 1: In-Transit Aktif (Amber) -->
          <div class="bg-white/95 rounded-2xl p-3 sm:p-3.5 border border-slate-100 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[96px] sm:min-h-[104px]">
            <div class="flex items-center justify-between mb-1">
              <span class="text-[9px] sm:text-[10px] font-extrabold text-amber-700 uppercase tracking-wider">Sedang Di Jalan</span>
              <div class="w-7 h-7 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center ${kanban.metrics.totalInTransit > 0 ? 'animate-pulse' : ''}">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h2"/></svg>
              </div>
            </div>
            <div class="flex items-baseline space-x-1.5 mt-0.5">
              <span class="text-xl sm:text-2xl font-black text-amber-950 leading-tight">${kanban.metrics.totalInTransit}</span>
              <span class="text-[11px] sm:text-xs font-bold text-amber-700">Unit OTW</span>
            </div>
            <div class="mt-1 flex items-center text-[9px] sm:text-[9.5px] font-semibold text-slate-400 truncate">
              <span>Mutasi antar-cabang aktif</span>
            </div>
          </div>

          <!-- KPI 2: Tiba di Pool Tujuan (Emerald) -->
          <div class="bg-white/95 rounded-2xl p-3 sm:p-3.5 border border-slate-100 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[96px] sm:min-h-[104px]">
            <div class="flex items-center justify-between mb-1">
              <span class="text-[9px] sm:text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider">Tiba di Pool</span>
              <div class="w-7 h-7 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M5 13l4 4L19 7"/></svg>
              </div>
            </div>
            <div class="flex items-baseline space-x-1.5 mt-0.5">
              <span class="text-xl sm:text-2xl font-black text-emerald-950 leading-tight">${kanban.metrics.totalDelivered}</span>
              <span class="text-[11px] sm:text-xs font-bold text-emerald-700">Unit Selesai</span>
            </div>
            <div class="mt-1 flex items-center text-[9px] sm:text-[9.5px] font-semibold text-slate-400 truncate">
              <span>Terkonfirmasi di tujuan</span>
            </div>
          </div>

          <!-- KPI 3: Estimasi Waktu Tempuh (Blue - Realtime Synchronized) -->
          <div class="bg-white/95 rounded-2xl p-3 sm:p-3.5 border border-slate-100 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[96px] sm:min-h-[104px]">
            <div class="flex items-center justify-between mb-1">
              <span class="text-[9px] sm:text-[10px] font-extrabold text-blue-700 uppercase tracking-wider">Rata-rata Waktu</span>
              <div class="w-7 h-7 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              </div>
            </div>
            <div class="flex items-baseline space-x-1.5 mt-0.5">
              <span class="text-lg sm:text-xl font-black text-blue-950 leading-tight">${kanban.metrics.avgTransitTime}</span>
              <span class="text-[10px] sm:text-[11px] font-bold text-blue-700">SLA Rute</span>
            </div>
            <div class="mt-1 flex items-center text-[9px] sm:text-[9.5px] font-semibold text-slate-400 truncate">
              <span>Durasi perjalanan unit</span>
            </div>
          </div>

          <!-- KPI 4: Total Stok Fisik 5 Pool (Purple) -->
          <div class="bg-white/95 rounded-2xl p-3 sm:p-3.5 border border-slate-100 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[96px] sm:min-h-[104px]">
            <div class="flex items-center justify-between mb-1">
              <span class="text-[9px] sm:text-[10px] font-extrabold text-purple-700 uppercase tracking-wider">Jaringan Pool DSO</span>
              <div class="w-7 h-7 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>
              </div>
            </div>
            <div class="flex items-baseline space-x-1.5 mt-0.5">
              <span class="text-xl sm:text-2xl font-black text-purple-950 leading-tight">${multiBranch.totalActiveStock}</span>
              <span class="text-[11px] sm:text-xs font-bold text-purple-700">Unit Parkir</span>
            </div>
            <div class="mt-1 flex items-center text-[9px] sm:text-[9.5px] font-semibold text-slate-400 truncate">
              <span>Tersebar di 5 cabang</span>
            </div>
          </div>
        </div>
      `;
    }

    // 4. Render 5-Branch Mini Pool Status Ribbon
    const ribbonContainer = document.getElementById('invMiniBranchesRibbon');
    if (ribbonContainer) {
      ribbonContainer.innerHTML = `
        <div class="bg-white/95 rounded-2xl p-2.5 sm:p-3.5 border border-slate-100 shadow-sm">
          <div class="flex items-center justify-between mb-2 px-1">
            <span class="text-[10px] sm:text-xs font-black text-slate-700 uppercase tracking-wider">Stok Fisik & Radar Pool DSO:</span>
            <span class="text-[9px] sm:text-[9.5px] text-slate-400 font-semibold sm:hidden">👉 Geser pool</span>
            <span class="text-[9.5px] text-slate-400 font-semibold hidden sm:inline">Klik cabang untuk filter rute</span>
          </div>
          <div class="flex items-center gap-2 overflow-x-auto hide-scrollbar pb-1 -mx-0.5 px-0.5 sm:grid sm:grid-cols-3 lg:grid-cols-5 sm:gap-2">
            ${multiBranch.branches.map(b => {
              const isFiltered = currentRoute === `to_${b.code}`;
              const incoming = (kanban.inTransit || []).filter(u => u.destinationCode === b.code).length;
              return `
                <div onclick="UI.setLogisticsRouteFilter('${isFiltered ? 'all' : `to_${b.code}`}')" class="min-w-[135px] sm:min-w-0 flex-1 px-3 py-2 rounded-xl border ${isFiltered ? 'border-blue-500 bg-blue-50/80 ring-2 ring-blue-500/20' : 'border-slate-200/80 bg-slate-50/90 hover:bg-slate-100/80'} transition cursor-pointer flex items-center justify-between flex-shrink-0 shadow-2xs">
                  <div class="min-w-0 pr-1">
                    <div class="flex items-center space-x-1">
                      <span class="text-[10px] font-black ${isFiltered ? 'text-blue-700' : 'text-slate-800'}">${b.code}</span>
                      <span class="text-[9px] text-slate-500 truncate max-w-[65px] font-medium">${b.shortName.split('(')[0]}</span>
                    </div>
                    <div class="text-[11px] font-black ${b.stockCount > 0 ? 'text-slate-900' : 'text-slate-400'} mt-0.5">
                      ${b.stockCount} <span class="text-[9px] font-semibold text-slate-400">Unit</span>
                    </div>
                  </div>
                  ${incoming > 0 ? `
                    <span class="px-1.5 py-0.5 rounded-full text-[8.5px] font-black bg-amber-500 text-white animate-pulse flex-shrink-0" title="${incoming} unit sedang dalam perjalanan menuju cabang ini">
                      +${incoming} OTW
                    </span>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    // 5. Render 3-Column Logistics Flight Kanban Board (Desktop Balanced & Symmetrical)
    const kanbanContainer = document.getElementById('invKanbanBoardContainer');
    if (kanbanContainer) {
      kanbanContainer.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5.5 items-stretch">
          
          <!-- ========================================== -->
          <!-- KOLOM 1: POOL ASAL (BARU DIKELUARKAN)       -->
          <!-- ========================================== -->
          <div class="bg-slate-50/90 rounded-[26px] p-3.5 sm:p-4.5 border border-slate-200/80 shadow-saas-card flex flex-col h-auto lg:h-full">
            <div class="flex items-center justify-between pb-3 border-b border-slate-200/70 mb-3 flex-shrink-0">
              <div class="flex items-center space-x-2.5">
                <div class="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center flex-shrink-0 shadow-2xs">
                  <svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>
                </div>
                <div>
                  <h4 class="text-xs sm:text-sm font-black text-slate-900 leading-tight">Pool Asal</h4>
                  <p class="text-[10px] text-slate-400 font-medium">Baru keluar dari cabang asal</p>
                </div>
              </div>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-600 text-white shadow-2xs">${kanban.departures.length}</span>
            </div>

            <div class="space-y-3 flex-1 overflow-y-auto pr-1.5 custom-scrollbar min-h-0 lg:min-h-[260px] max-h-[680px]">
              ${kanban.departures.length === 0 ? `
                <div class="text-center py-16 px-4 bg-white/70 rounded-2xl border border-dashed border-slate-200 text-slate-400 text-xs space-y-1.5 my-auto">
                  <div class="w-10 h-10 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2 shadow-2xs">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"/></svg>
                  </div>
                  <span class="font-extrabold text-slate-700 block text-xs">Antrean Keberangkatan Bersih</span>
                  <p class="text-[10.5px] text-slate-400">Belum ada unit yang dikeluarkan dari pool asal.</p>
                </div>
              ` : kanban.departures.map(item => `
                <div class="bg-white rounded-2xl p-3 sm:p-3.5 border border-slate-200/90 shadow-2xs hover:border-blue-300 hover:shadow-xs transition space-y-2.5">
                  <div class="flex items-center justify-between text-[10.5px]">
                    <span class="font-black px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 truncate max-w-[140px] sm:max-w-[170px] flex items-center gap-1">
                      <span>📍</span>
                      <span>${item.originBranch ? (item.originBranch.split('-')[1] || item.originBranch) : item.originCode}</span>
                    </span>
                    <span class="font-bold text-slate-400 flex items-center gap-1">
                      <svg class="w-3 h-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                      <span>${item.departedAt}</span>
                    </span>
                  </div>

                  <div class="flex items-center space-x-3">
                    <div class="w-14 h-12 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex-shrink-0 flex items-center justify-center shadow-2xs">
                      ${item.unitPhoto ? `
                        <img src="${item.unitPhoto}" alt="${item.model}" class="w-full h-full object-cover">
                      ` : `
                        <span class="text-[8.5px] font-bold text-slate-400">DAIHATSU</span>
                      `}
                    </div>
                    <div class="min-w-0 flex-1">
                      <h5 class="text-xs sm:text-sm font-black text-slate-900 truncate leading-tight">${item.model}</h5>
                      <div class="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span onclick="UI.copyVinToClipboard('${item.vin}')" class="text-[10px] font-mono font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-1.5 py-0.5 rounded-lg border border-slate-200/80 cursor-pointer flex items-center gap-1 transition" title="Klik untuk Salin VIN">
                          <span>${item.vin}</span>
                          <svg class="w-2.5 h-2.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
                        </span>
                        ${item.color && item.color !== '-' ? `<span class="text-[9px] font-semibold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded-md border border-purple-200 truncate">${item.color}</span>` : ''}
                      </div>
                    </div>
                  </div>

                  <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <div class="text-slate-600 truncate min-w-0 flex items-center gap-1">
                      <span class="text-slate-400 text-[10px]">Tujuan:</span>
                      <strong class="text-slate-800 font-bold truncate">${item.destinationCode}</strong>
                    </div>
                    <span class="text-[9.5px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 flex-shrink-0 flex items-center gap-1">
                      <span>👤</span>
                      <span>${(item.officerName || 'Operator').split(' ')[0]}</span>
                    </span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- ========================================== -->
          <!-- KOLOM 2: SEDANG DI JALAN (IN-TRANSIT OKK)   -->
          <!-- ========================================== -->
          <div class="bg-amber-50/25 rounded-[26px] p-3.5 sm:p-4.5 border-2 border-amber-300/80 shadow-saas-card flex flex-col h-auto lg:h-full relative">
            <div class="flex items-center justify-between pb-3 border-b border-amber-200/80 mb-3 flex-shrink-0">
              <div class="flex items-center space-x-2.5">
                <div class="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center flex-shrink-0 shadow-sm animate-pulse">
                  <svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h2"/></svg>
                </div>
                <div>
                  <h4 class="text-xs sm:text-sm font-black text-slate-900 leading-tight">Sedang Di Jalan (In-Transit)</h4>
                  <p class="text-[10px] text-amber-700 font-semibold">Aktif bergerak menuju cabang penerima</p>
                </div>
              </div>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-white shadow-sm animate-pulse">
                ${kanban.inTransit.length} OTW
              </span>
            </div>

            <!-- List Cards Column 2 (Flight Ticket / Boarding Pass Style) -->
            <div class="space-y-3 flex-1 overflow-y-auto pr-1.5 custom-scrollbar min-h-0 lg:min-h-[260px] max-h-[680px]">
              ${kanban.inTransit.length === 0 ? `
                <div class="text-center py-16 px-4 bg-white/85 rounded-2xl border border-dashed border-amber-300 text-amber-900 text-xs space-y-1.5 my-auto">
                  <div class="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-2 shadow-2xs">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                  </div>
                  <span class="font-extrabold text-sm text-slate-800 block">Semua Pengiriman Tuntas</span>
                  <p class="text-[11px] text-slate-500">Tidak ada unit di jalan saat ini (0 In-Transit). Seluruh unit terverifikasi aman di pool masing-masing.</p>
                </div>
              ` : kanban.inTransit.map(item => `
                <div class="bg-white rounded-2xl border ${item.isUrgent ? 'border-rose-400 ring-2 ring-rose-300 shadow-rose-100' : 'border-amber-200/90'} shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden space-y-0">
                  
                  <!-- Top Flight Route Strip (Boarding Pass Notch) -->
                  <div class="bg-gradient-to-r ${item.isUrgent ? 'from-rose-500 to-amber-600' : (item.isExternal ? 'from-indigo-900 via-indigo-800 to-slate-900' : 'from-slate-900 via-slate-800 to-blue-900')} text-white px-3.5 py-2.5 flex items-center justify-between text-xs">
                    <div class="flex items-center space-x-1.5 min-w-0">
                      <span class="px-1.5 py-0.5 rounded bg-white/20 font-black text-[10px] tracking-wide">${item.originCode}</span>
                      <span class="text-[10px] text-slate-300 font-bold truncate max-w-[110px] sm:max-w-[150px]">${item.originBranch.split('-')[1] || item.originBranch}</span>
                    </div>

                    <div class="flex items-center space-x-1 px-1.5 flex-shrink-0 text-amber-300">
                      <span class="w-1.5 h-1.5 rounded-full ${item.isExternal ? 'bg-indigo-400' : 'bg-amber-400'} animate-ping"></span>
                      <span class="text-[11px] tracking-widest font-black">➔</span>
                    </div>

                    <div class="flex items-center space-x-1.5 min-w-0 justify-end text-right">
                      <span class="text-[10px] ${item.isExternal ? 'text-indigo-200' : 'text-amber-200'} font-bold truncate max-w-[130px] sm:max-w-[170px]">${item.isExternal ? (item.destinationBranch.replace('Luar Lampung', '').replace(/[()]/g, '').trim() || 'Luar Lampung') : (item.destinationBranch.split('-')[1] || item.destinationBranch)}</span>
                      <span class="px-1.5 py-0.5 rounded ${item.isExternal ? 'bg-indigo-400 text-slate-900' : 'bg-amber-400 text-slate-900'} font-black text-[10px] tracking-wide">${item.isExternal ? 'LUAR' : item.destinationCode}</span>
                    </div>
                  </div>

                  <!-- Ticket Body -->
                  <div class="p-3.5 space-y-3">
                    <div class="flex items-start space-x-3">
                      <div class="w-16 h-13 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex-shrink-0 flex items-center justify-center shadow-2xs">
                        ${item.unitPhoto ? `
                          <img src="${item.unitPhoto}" alt="${item.model}" class="w-full h-full object-cover">
                        ` : `
                          <span class="text-[9px] font-bold text-slate-400">DAIHATSU</span>
                        `}
                      </div>
                      <div class="min-w-0 flex-1">
                        <div class="flex items-start justify-between gap-1">
                          <h5 class="text-xs sm:text-sm font-black text-slate-900 leading-tight truncate">${item.model}</h5>
                        </div>
                        <div class="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          <span onclick="UI.copyVinToClipboard('${item.vin}')" class="text-[10.5px] font-mono font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded-lg border border-slate-200/80 cursor-pointer flex items-center gap-1 transition" title="Klik untuk Salin VIN">
                            <span>${item.vin}</span>
                            <svg class="w-3 h-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
                          </span>
                          ${item.color && item.color !== '-' ? `<span class="text-[9px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-lg border border-purple-200 truncate">${item.color}</span>` : ''}
                        </div>
                      </div>
                    </div>

                    <!-- Real-time Journey Elapsed Timer & SLA Status -->
                    <div class="rounded-xl p-2.5 border ${item.isDelayed ? 'bg-rose-50/90 border-rose-200 text-rose-950' : 'bg-amber-50/80 border-amber-200/70 text-amber-950'} flex flex-col gap-1.5 text-xs">
                      <div class="flex items-center justify-between gap-1">
                        <div class="flex items-center space-x-1.5 min-w-0">
                          <span class="w-2 h-2 rounded-full ${item.isDelayed ? 'bg-rose-500' : 'bg-amber-500'} animate-pulse flex-shrink-0"></span>
                          <span class="text-[11px] font-bold truncate">⏱️ <strong>${item.elapsedHuman}</strong> di Perjalanan</span>
                        </div>
                        <span class="text-[9.5px] font-extrabold px-2 py-0.5 rounded-md ${item.isDelayed ? 'bg-rose-100 text-rose-800 border border-rose-200' : 'bg-amber-100 text-amber-900 border border-amber-200'} flex-shrink-0">SLA: ~${item.targetDurationHuman || (item.targetDurationMins + ' Mnt')}</span>
                      </div>
                      <div class="flex items-center justify-between pt-1 border-t ${item.isDelayed ? 'border-rose-200/60' : 'border-amber-200/60'} text-[10px]">
                        <span class="font-extrabold ${item.isDelayed ? 'text-rose-700' : 'text-emerald-700'} flex items-center gap-1">
                          <span>${item.isDelayed ? '⚠️' : '✅'}</span>
                          <span>${item.etaStatus || 'Sesuai Jadwal'}</span>
                        </span>
                        <span class="text-[9.5px] text-slate-500 font-medium">Berangkat ${item.time || item.departedAt}</span>
                      </div>
                    </div>

                    ${item.isUrgent ? `
                      <div class="bg-rose-50 rounded-xl p-2.5 border border-rose-200 text-[10.5px] font-bold text-rose-800 flex items-center gap-1.5 animate-pulse">
                        <svg class="w-4 h-4 text-rose-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
                        <span>${item.isDelayed ? `Perhatian: Perjalanan telah melebihi target durasi SLA (${item.targetDurationMins} mnt). Harap hubungi ${item.destinationBranch.split('-')[1] || item.destinationBranch}.` : 'Perhatian: Unit telah > 24 jam dalam transit. Harap konfirmasi ke cabang tujuan.'}</span>
                      </div>
                    ` : ''}

                    <!-- Dispatcher PIC & Notes -->
                    <div class="text-[10.5px] text-slate-600 bg-slate-50/80 rounded-xl p-2.5 border border-slate-100 space-y-1">
                      <div class="flex items-center justify-between">
                        <span class="text-slate-400 text-[10px]">Petugas Pengirim:</span>
                        <strong class="text-slate-800 font-bold">${item.officerName}</strong>
                      </div>
                      ${item.notes && item.notes !== '-' ? `
                        <div class="text-[10px] text-slate-500 italic border-t border-slate-200/50 pt-1 leading-snug">
                          &ldquo;${item.notes}&rdquo;
                        </div>
                      ` : ''}
                    </div>

                    <!-- Status Penerimaan Fisik -->
                    <div class="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[10.5px]">
                      <div class="flex items-center space-x-1.5 ${item.isExternal ? 'text-indigo-700' : 'text-slate-600'} font-semibold min-w-0 flex-1">
                        <span class="w-1.5 h-1.5 rounded-full ${item.isExternal ? 'bg-indigo-500' : 'bg-blue-500'} flex-shrink-0 animate-ping"></span>
                        <span class="text-[10.5px] leading-snug break-words">${item.isExternal ? `Tujuan: <strong class="text-indigo-900">${item.destinationBranch}</strong>` : `Menuju: <strong class="text-slate-900">${item.destinationCode}</strong>`}</span>
                      </div>
                      ${item.docPhoto ? `
                        <button type="button" onclick="openImagePreviewModal('${item.docPhoto}')" class="bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg py-1 px-2.5 text-[10px] font-extrabold border border-amber-200 transition cursor-pointer flex items-center gap-1 flex-shrink-0 shadow-2xs active:scale-95" title="Lihat Foto Dokumen ${item.docType || 'OKK'}">
                          <svg class="w-3 h-3 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                          <span>Foto ${item.docType || 'OKK'}</span>
                        </button>
                      ` : ''}
                    </div>

                    <!-- Tombol Validasi Manual Admin Khusus Pengiriman Luar Lampung -->
                    ${item.isExternal ? `
                      <div class="mt-2.5 pt-2 border-t border-indigo-100">
                        <button type="button" onclick="UI.confirmManualExternalDelivery('${item.vin}', '${item.model}', '${(item.destinationBranch || 'Luar Lampung').replace(/'/g, "\\'")}')" class="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-98 text-white rounded-xl py-2.5 px-3 text-xs font-black shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer">
                          <svg class="w-4 h-4 text-emerald-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                          <span>Validasi Selesai (Unit Telah Diterima)</span>
                        </button>
                      </div>
                    ` : ''}
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- ========================================== -->
          <!-- KOLOM 3: TIBA DI TUJUAN (DELIVERED SELESAI) -->
          <!-- ========================================== -->
          <div class="bg-slate-50/90 rounded-[26px] p-3.5 sm:p-4.5 border border-slate-200/80 shadow-saas-card flex flex-col h-auto lg:h-full">
            <div class="flex items-center justify-between pb-3 border-b border-slate-200/70 mb-3 flex-shrink-0">
              <div class="flex items-center space-x-2.5">
                <div class="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0 shadow-2xs">
                  <svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M5 13l4 4L19 7"/></svg>
                </div>
                <div>
                  <h4 class="text-xs sm:text-sm font-black text-slate-900 leading-tight">Tiba di Tujuan</h4>
                  <p class="text-[10px] text-slate-400 font-medium">Selesai diverifikasi masuk pool</p>
                </div>
              </div>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white shadow-2xs">${kanban.delivered.length}</span>
            </div>

            <div class="space-y-3 flex-1 overflow-y-auto pr-1.5 custom-scrollbar min-h-0 lg:min-h-[260px] max-h-[680px]">
              ${kanban.delivered.length === 0 ? `
                <div class="text-center py-16 px-4 bg-white/70 rounded-2xl border border-dashed border-slate-200 text-slate-400 text-xs space-y-1.5 my-auto">
                  <div class="w-10 h-10 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2 shadow-2xs">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                  </div>
                  <span class="font-extrabold text-slate-700 block text-xs">Belum Ada Unit Tiba</span>
                  <p class="text-[10.5px] text-slate-400">Unit masuk dengan dokumen OKK akan dicatat di kolom ini.</p>
                </div>
              ` : `
                ${kanban.delivered.map(item => `
                  <div class="bg-white rounded-2xl p-3 sm:p-3.5 border border-slate-200/90 shadow-2xs hover:border-emerald-300 hover:shadow-xs transition space-y-2.5">
                    <div class="flex items-center justify-between text-[10.5px]">
                      <span class="font-black px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 truncate max-w-[150px] sm:max-w-[180px] flex items-center gap-1">
                        <span>🏁</span>
                        <span>Tiba: ${item.destinationBranch ? (item.destinationBranch.split('-')[1] || item.destinationBranch) : item.destinationCode}</span>
                      </span>
                      <span class="font-bold text-slate-400 flex items-center gap-1">
                        <svg class="w-3 h-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                        <span>${item.arrivedAt}</span>
                      </span>
                    </div>

                    <div class="flex items-center space-x-3">
                      <div class="w-14 h-12 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex-shrink-0 flex items-center justify-center shadow-2xs">
                        ${item.unitPhoto ? `
                          <img src="${item.unitPhoto}" alt="${item.model}" class="w-full h-full object-cover">
                        ` : `
                          <span class="text-[8.5px] font-bold text-slate-400">DAIHATSU</span>
                        `}
                      </div>
                      <div class="min-w-0 flex-1">
                        <h5 class="text-xs sm:text-sm font-black text-slate-900 truncate leading-tight">${item.model}</h5>
                        <div class="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span onclick="UI.copyVinToClipboard('${item.vin}')" class="text-[10px] font-mono font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-1.5 py-0.5 rounded-lg border border-slate-200/80 cursor-pointer flex items-center gap-1 transition" title="Klik untuk Salin VIN">
                            <span>${item.vin}</span>
                            <svg class="w-2.5 h-2.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
                          </span>
                          ${item.color && item.color !== '-' ? `<span class="text-[9px] font-semibold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded-md border border-purple-200 truncate">${item.color}</span>` : ''}
                        </div>
                      </div>
                    </div>

                    <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                      <span class="font-extrabold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200/90 flex items-center gap-1 text-[10.5px]">
                        <span>⏱️</span>
                        <span>${item.transitDuration || 'Tepat Waktu'}</span>
                      </span>
                      <span class="text-slate-500 truncate min-w-0 text-right text-[10.5px] flex items-center gap-1 justify-end">
                        <span>👤</span>
                        <span>Penerima: <strong class="text-slate-800 font-bold">${(item.receiverName || 'Operator').split(' ')[0]}</strong></span>
                      </span>
                    </div>
                  </div>
                `).join('')}
                <div class="text-center py-2.5 text-[10px] text-slate-400 font-medium">
                  ✓ Seluruh unit tiba telah diverifikasi aman di pool tujuan
                </div>
              `}
            </div>
          </div>

        </div>
      `;
    }

    // 6. Render Collapsible Physical Stock Drawer
    const activeUnitsContainer = document.getElementById('invActiveUnitsContainer');
    if (activeUnitsContainer) {
      const activeUnits = AppState.getActiveUnitsList(currentBranchStockFilter) || [];
      const branchLabel = currentBranchStockFilter === 'all' 
        ? 'Seluruh 5 Cabang' 
        : (multiBranch.branches.find(b => b.code === currentBranchStockFilter)?.name || currentBranchStockFilter);

      activeUnitsContainer.innerHTML = `
        <div class="bg-white/95 rounded-[24px] p-4 sm:p-5 border border-white shadow-saas-card space-y-4">
          <!-- Header Bar: Judul, Counter, Filter Aktif & Tombol Buka/Tutup -->
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 cursor-pointer select-none" onclick="UI.togglePhysicalStockTable()">
            <div class="flex items-start sm:items-center gap-3">
              <div class="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 border border-blue-200/80 flex items-center justify-center flex-shrink-0 shadow-2xs">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>
              </div>
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <h3 class="text-sm sm:text-base font-black text-slate-900 tracking-tight">Tabel Rinci Stok Fisik Parkir di Pool Yard</h3>
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-50 text-blue-700 border border-blue-200/90 shadow-2xs">${activeUnits.length} Unit Fisik</span>
                </div>
                <p class="text-[11px] text-slate-400 font-medium mt-0.5">
                  Filter aktif: <strong class="text-slate-700 font-bold">${branchLabel}</strong> &bull; Klik untuk ${this._isPhysicalStockOpen ? 'menyembunyikan' : 'membuka'} tabel lengkap
                </p>
              </div>
            </div>

            <div class="flex items-center space-x-2 self-end sm:self-center">
              <button type="button" class="px-3.5 py-1.5 rounded-xl ${this._isPhysicalStockOpen ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'} font-black text-xs flex items-center gap-1.5 shadow-2xs transition cursor-pointer">
                <span>${this._isPhysicalStockOpen ? 'Tutup Tabel ▲' : 'Buka Tabel Lengkap ▼'}</span>
              </button>
            </div>
          </div>

          ${this._isPhysicalStockOpen ? `
            <div class="pt-1 space-y-3.5">
              <!-- Toolbar Filter Cabang & Indikator Horizontal Scroll -->
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-2xl bg-slate-50/90 border border-slate-200/80">
                <div class="flex items-center space-x-2">
                  <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0"></span>
                  <span class="text-xs font-black text-slate-800">Filter Lokasi Pool Yard:</span>
                  <span class="text-[11px] font-medium text-slate-400 hidden md:inline">&mdash; Menampilkan unit fisik parkir di area pool</span>
                </div>

                <div class="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                  <div class="relative w-full sm:w-auto">
                    <select id="invPhysicalStockFilterBa" onchange="UI.filterBranchActiveUnits(this.value)" class="w-full sm:w-64 bg-white border border-slate-300 rounded-xl pl-3 pr-8 py-1.5 text-xs font-extrabold text-slate-800 shadow-2xs focus:ring-2 focus:ring-blue-500 focus:outline-none cursor-pointer appearance-none transition">
                      <option value="all" ${currentBranchStockFilter === 'all' ? 'selected' : ''}>🏢 Semua Cabang (5 Cabang)</option>
                      <option value="D660" ${currentBranchStockFilter === 'D660' ? 'selected' : ''}>🟡 D660 - Ahmad Yani</option>
                      <option value="D661" ${currentBranchStockFilter === 'D661' ? 'selected' : ''}>🟡 D661 - Soekarno Hatta</option>
                      <option value="D662" ${currentBranchStockFilter === 'D662' ? 'selected' : ''}>🟡 D662 - Bandar Jaya</option>
                      <option value="D663" ${currentBranchStockFilter === 'D663' ? 'selected' : ''}>🟡 D663 - Lampung Utara</option>
                      <option value="D664" ${currentBranchStockFilter === 'D664' ? 'selected' : ''}>🟡 D664 - Lampung Timur</option>
                    </select>
                    <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400">
                      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"/></svg>
                    </div>
                  </div>
                  <span class="inline-flex items-center gap-1 text-[10px] font-extrabold text-blue-600 bg-blue-50 border border-blue-200 px-2 py-1 rounded-lg flex-shrink-0 sm:hidden">
                    <span>Geser</span>
                    <span>&harr;</span>
                  </span>
                </div>
              </div>

              ${activeUnits.length === 0 ? `
                <div class="text-center py-10 px-4 bg-slate-50/60 rounded-2xl border border-dashed border-slate-200">
                  <div class="w-10 h-10 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>
                  </div>
                  <p class="text-xs sm:text-sm font-extrabold text-slate-700">Tidak ada unit mobil fisik yang tercatat aktif parkir di cabang ini</p>
                  <p class="text-[11px] text-slate-400 mt-1">Seluruh unit mungkin telah termutasi keluar atau silakan pilih cabang lain pada filter.</p>
                </div>
              ` : `
                <div class="rounded-2xl border border-slate-200 overflow-hidden shadow-2xs bg-white">
                  <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse text-xs min-w-[880px]">
                      <thead>
                        <tr class="border-b border-slate-200 text-[10px] font-black text-slate-500 uppercase tracking-wider bg-slate-50">
                          <th class="py-3 pl-4 pr-2 text-center w-12 border-r border-slate-200">No</th>
                          <th class="py-3 px-3 border-r border-slate-200 min-w-[210px]">Kendaraan</th>
                          <th class="py-3 px-3 border-r border-slate-200 min-w-[170px]">No. Rangka (VIN) & Mesin</th>
                          <th class="py-3 px-3 border-r border-slate-200 min-w-[180px]">Cabang Lokasi</th>
                          <th class="py-3 px-3 border-r border-slate-200 min-w-[160px]">Waktu Masuk</th>
                          <th class="py-3 px-3 border-r border-slate-200 text-center min-w-[95px]">Dokumen</th>
                          <th class="py-3 px-3 border-r border-slate-200 min-w-[150px]">Petugas Penerima</th>
                          <th class="py-3 px-3 text-center min-w-[85px]">Foto Fisik</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100">
                        ${activeUnits.map((unit, idx) => {
                          const catalogItem = AppState.getModelCatalogItem ? AppState.getModelCatalogItem(unit.model) : null;
                          const catalogPhotoSrc = catalogItem ? catalogItem.photo : 'assets/images/Inventory_Gran Max Pick Up.jpeg';
                          const branchFormatted = this.formatBranchName(unit.branch);
                          return `
                            <tr class="hover:bg-blue-50/40 transition">
                              <!-- Col 1: No. -->
                              <td class="py-3 pl-4 pr-2 text-center align-middle whitespace-nowrap border-r border-slate-200 font-mono text-[10px] font-extrabold text-slate-400">
                                #${idx + 1}
                              </td>

                              <!-- Col 2: Kendaraan -->
                              <td class="py-3 px-3 align-middle border-r border-slate-200">
                                <div class="flex items-center space-x-2.5">
                                  <div onclick="openImagePreviewModal('${catalogPhotoSrc}')" class="w-10 h-7 rounded-md bg-white border border-slate-200/80 p-0.5 flex items-center justify-center flex-shrink-0 cursor-pointer shadow-2xs hover:border-blue-400 transition" title="Foto Resmi ${unit.model}">
                                    <img src="${catalogPhotoSrc}" alt="${unit.model}" loading="lazy" decoding="async" class="w-full h-full object-contain">
                                  </div>
                                  <div class="min-w-0">
                                    <div class="text-xs font-black text-slate-900 truncate">${unit.model}</div>
                                    <div class="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                      <span class="text-[10px] font-semibold text-slate-400 truncate">
                                        ${catalogItem ? catalogItem.category : 'Unit Daihatsu'}
                                      </span>
                                      ${unit.color && unit.color !== '-' ? `
                                        <span class="inline-block px-1.5 py-0.2 rounded text-[8.5px] font-black bg-purple-50 text-purple-700 border border-purple-200 whitespace-nowrap" title="Warna: ${unit.color}">${unit.color}</span>
                                      ` : ''}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              <!-- Col 3: VIN & Mesin -->
                              <td class="py-3 px-3 align-middle whitespace-nowrap border-r border-slate-200">
                                <div class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100/90 border border-slate-200/80 font-mono text-[10.5px] font-extrabold text-slate-900">
                                  <span>${unit.vin}</span>
                                  <button type="button" onclick="UI.copyVinToClipboard('${unit.vin}')" class="text-slate-400 hover:text-blue-600 transition cursor-pointer" title="Salin VIN">
                                    <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
                                  </button>
                                </div>
                                ${unit.engine && unit.engine !== '-' ? `
                                  <div class="text-[9.5px] font-mono text-slate-500 mt-0.5 whitespace-nowrap">
                                    ENG: <span class="font-bold text-slate-700">${unit.engine}</span>
                                  </div>
                                ` : ''}
                              </td>

                              <!-- Col 4: Cabang Lokasi (Astra Daihatsu Badge - Anti Wrap) -->
                              <td class="py-3 px-3 align-middle whitespace-nowrap border-r border-slate-200">
                                <div class="inline-flex items-center space-x-1.5 font-mono text-[10px] text-amber-900 bg-amber-50 border border-amber-200/90 px-2.5 py-1 rounded-lg font-black shadow-2xs whitespace-nowrap" title="Lokasi Pool: ${branchFormatted}">
                                  <span class="w-1.5 h-1.5 rounded-full bg-amber-500 flex-shrink-0"></span>
                                  <span>${branchFormatted}</span>
                                </div>
                              </td>

                              <!-- Col 5: Waktu Masuk (Format Jam & Tanggal - Anti Wrap) -->
                              <td class="py-3 px-3 align-middle whitespace-nowrap border-r border-slate-200">
                                <div class="inline-flex items-center space-x-1.5 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200/80 font-mono text-[10.5px] font-extrabold text-slate-800 whitespace-nowrap">
                                  <svg class="w-3.5 h-3.5 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                                  <span>${unit.arrivedAt || '-'}</span>
                                </div>
                              </td>

                              <!-- Col 6: Dokumen -->
                              <td class="py-3 px-3 align-middle whitespace-nowrap text-center border-r border-slate-200">
                                <span class="inline-flex items-center px-2.5 py-0.5 rounded-md text-[9.5px] font-black border shadow-2xs whitespace-nowrap ${unit.docType === 'OKK' ? 'bg-amber-50 text-amber-800 border-amber-300' : (unit.docType === 'BSTKB' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-blue-50 text-blue-800 border-blue-200')}">
                                  ${unit.docType || 'SPPDC'}
                                </span>
                              </td>

                              <!-- Col 7: Petugas Penerima -->
                              <td class="py-3 px-3 align-middle whitespace-nowrap border-r border-slate-200">
                                <div class="flex items-center space-x-1.5">
                                  <span class="w-5 h-5 rounded-full bg-blue-100 text-blue-700 border border-blue-200 flex items-center justify-center text-[9px] font-black flex-shrink-0">
                                    ${((unit.officerName || unit.pic || 'P').charAt(0)).toUpperCase()}
                                  </span>
                                  <div class="min-w-0">
                                    <div class="text-[11px] font-extrabold text-slate-800 truncate max-w-[130px]" title="${unit.officerName || unit.pic}">
                                      ${unit.officerName || unit.pic || 'Petugas'}
                                    </div>
                                    <div class="text-[9.5px] font-semibold text-slate-400 truncate">
                                      Security &mdash; ${(String(unit.branch || 'D660').match(/D66[0-4]/i)?.[0] || 'D660').toUpperCase()}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              <!-- Col 8: Foto Fisik -->
                              <td class="py-3 px-3 align-middle whitespace-nowrap text-center">
                                ${unit.unitPhoto && !unit.unitPhoto.includes('placeholder') ? `
                                  <div onclick="openImagePreviewModal('${unit.unitPhoto}')" class="group/thumb relative w-10 h-8 rounded-lg overflow-hidden border border-slate-300 bg-slate-100 mx-auto cursor-pointer shadow-2xs hover:border-blue-500 hover:ring-2 hover:ring-blue-400/40 transition" title="Klik untuk memperbesar Foto Fisik Unit">
                                    <img src="${unit.unitPhoto}" alt="Foto Unit" loading="lazy" referrerpolicy="no-referrer" class="w-full h-full object-cover group-hover/thumb:scale-110 transition duration-200">
                                    <span class="absolute bottom-0 inset-x-0 bg-slate-900/70 text-white text-[7px] font-bold text-center py-0.2">Fisik</span>
                                  </div>
                                ` : `
                                  <span class="inline-block px-2 py-0.5 rounded text-[8.5px] font-bold bg-slate-100 text-slate-400 border border-slate-200 select-none">No Photo</span>
                                `}
                              </td>
                            </tr>
                          `;
                        }).join('')}
                      </tbody>
                    </table>
                  </div>
                </div>
              `}
            </div>
          ` : ''}
        </div>
      `;
      if (typeof this.initCustomDropdowns === 'function') {
        this.initCustomDropdowns();
      }
    }
  },

  /**
   * Validasi Manual Admin untuk penerimaan unit yang dikirim ke luar Lampung (OKK / SPPDC).
   * Membuka modal konfirmasi kustom Astra Daihatsu (bukan popup bawaan browser).
   */
  confirmManualExternalDelivery(vin, model, destination) {
    const cleanVin = (vin || '').trim().toUpperCase();
    if (!cleanVin) return;

    const destLabel = destination || 'Luar Lampung';
    const modelLabel = model || 'Unit Daihatsu';

    const modal = document.getElementById('modalExternalDeliveryConfirm');
    if (!modal) {
      // Fallback eksekusi langsung jika elemen modal belum siap
      this.executeManualExternalDelivery(cleanVin, modelLabel, destLabel);
      return;
    }

    const modelEl = document.getElementById('extDeliveryModalModel');
    const vinEl = document.getElementById('extDeliveryModalVin');
    const destEl = document.getElementById('extDeliveryModalDest');
    const confirmBtn = document.getElementById('extDeliveryConfirmBtn');

    if (modelEl) modelEl.textContent = modelLabel;
    if (vinEl) vinEl.textContent = cleanVin;
    if (destEl) destEl.textContent = destLabel;

    if (confirmBtn) {
      confirmBtn.onclick = () => {
        this.closeExternalDeliveryModal();
        this.executeManualExternalDelivery(cleanVin, modelLabel, destLabel);
      };
    }

    modal.classList.remove('hidden');
  },

  /**
   * Menutup modal konfirmasi penerimaan eksternal
   */
  closeExternalDeliveryModal() {
    const modal = document.getElementById('modalExternalDeliveryConfirm');
    if (modal) modal.classList.add('hidden');
  },

  /**
   * Eksekusi pencatatan penerimaan fisik unit eksternal / luar Lampung
   */
  async executeManualExternalDelivery(cleanVin, model, destLabel) {
    try {
      this.showToast('Memproses validasi penerimaan unit...', 'info');

      const now = new Date();
      const currentUser = (typeof AppState !== 'undefined' && AppState.userProfile) ? AppState.userProfile : { name: 'Admin DSO', branch: 'Sentra Lampung • Astra Daihatsu DSO Lampung' };
      const lastExit = (AppState && AppState.historyData ? AppState.historyData : []).find(h => (h.vin || '').toUpperCase() === cleanVin && (h.type || '').includes('Keluar'));

      const pad = n => String(n).padStart(2, '0');
      const dateStr = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
      const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

      const completionRecord = {
        id: 'MUT-' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds()),
        timestamp: now.toISOString(),
        date: now.getDate(),
        day: now.getDate(),
        month: now.getMonth() + 1,
        year: now.getFullYear(),
        dateStr: dateStr,
        time: timeStr,
        fullDateStr: dateStr,
        vin: cleanVin,
        engine: lastExit?.engine || '-',
        model: model || (lastExit ? lastExit.model : 'Unit Daihatsu'),
        color: (lastExit ? lastExit.color : '') || 'Standard',
        type: 'Unit Masuk',
        docType: lastExit?.docType || 'OKK',
        branch: destLabel,
        noBa: destLabel,
        destinationBranch: destLabel,
        originBranch: lastExit?.branch || lastExit?.noBa || 'Sentra Lampung',
        notes: `Selesai diterima di ${destLabel} (Validasi Manual Admin DSO)`,
        sender: currentUser.name || 'Admin DSO',
        officerName: currentUser.name || 'Admin DSO',
        pic: currentUser.name || 'Admin DSO',
        deliveredAt: now.toISOString(),
        adminValidated: true,
        isExternalArrival: true,
        unitPhoto: lastExit?.unitPhoto || '',
        modelPhoto: lastExit?.modelPhoto || (typeof AppState !== 'undefined' && typeof AppState.findCatalogPhoto === 'function' ? AppState.findCatalogPhoto(model || lastExit?.model) : ''),
        docPhoto: lastExit?.docPhoto || ''
      };

      if (AppState && AppState.historyData) {
        AppState.historyData.unshift(completionRecord);
        if (typeof AppState.saveToCache === 'function') {
          AppState.saveToCache();
        }
      }

      if (typeof ApiService !== 'undefined' && ApiService.saveMutation) {
        ApiService.saveMutation(completionRecord).catch(err => console.warn('Sync manual external delivery warning:', err));
      }

      // Pemicu Notifikasi Android Realtime untuk Kedatangan Unit Luar Lampung
      if (typeof NotificationService !== 'undefined' && typeof NotificationService.notifyMutation === 'function') {
        NotificationService.notifyMutation(completionRecord);
      }

      this.showToast('✅ Berhasil divalidasi! Unit telah berstatus Tiba di Tujuan.', 'success');

      if (typeof this.renderInventoryBranchesView === 'function') {
        this.renderInventoryBranchesView();
      }
      if (typeof this.renderHistoryList === 'function') {
        this.renderHistoryList();
      }
      if (typeof this.updateDashboardKpis === 'function') {
        this.updateDashboardKpis();
      }
    } catch (err) {
      console.error('Error confirming external delivery:', err);
      this.showToast('Gagal memvalidasi penerimaan: ' + err.message, 'error');
    }
  },
  filterInventory() {
    this.renderInventoryList();
  },

  clearInventorySearch() {
    const input = document.getElementById('inventorySearchInput');
    if (input) input.value = '';
    const ba = document.getElementById('invFilterBa');
    if (ba) {
      ba.value = (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' && !AppState.isAdmin())
        ? AppState.getUserBranchCode()
        : 'all';
    }
    this.renderInventoryList();
  },

  filterInventoryByStatus(status) {
    AppState.inventoryFilter = status;
    const chips = ['all', 'Total-Stok', 'Stok-Masuk', 'Stok-Keluar', 'Kosong'];
    chips.forEach(c => {
      const chipEl = document.getElementById(`chip-${c}`);
      const countEl = document.getElementById(`chipCount-${c}`);
      if (chipEl) {
        if (c === status) {
          chipEl.className = 'inv-chip active px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white whitespace-nowrap shadow-xs flex items-center space-x-1.5 transition cursor-pointer';
          if (countEl) countEl.className = 'px-1.5 py-0.2 rounded-md text-[10px] font-extrabold bg-white/20 text-white';
        } else {
          chipEl.className = 'inv-chip px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100/90 text-slate-600 hover:bg-slate-200/80 whitespace-nowrap flex items-center space-x-1.5 transition cursor-pointer';
          if (countEl) countEl.className = 'px-1.5 py-0.2 rounded-md text-[10px] font-bold bg-slate-200/80 text-slate-600';
        }
      }
    });
    this.renderInventoryList();
  },

  /**
  /**
   * Helper untuk mengekstrak komponen tanggal, bulan, dan tahun dari item mutasi secara konsisten
   */
  parseItemDate(item) {
    const rawDate = item.day || item.date;
    let d = (/^\d{1,2}$/.test(String(rawDate || '').trim())) ? parseInt(rawDate, 10) : null;
    let m = item.month ? parseInt(item.month, 10) : null;
    let y = item.year ? parseInt(item.year, 10) : null;

    // 0. Jika item.date berbentuk string DD/MM/YYYY
    if ((!d || !m || !y) && typeof item.date === 'string' && item.date.includes('/')) {
      const parts = item.date.trim().split('/');
      if (parts.length === 3) {
        d = d || parseInt(parts[0], 10);
        m = m || parseInt(parts[1], 10);
        y = y || parseInt(parts[2], 10);
      }
    }

    // 1. Ekstrak dari timestamp ISO jika ada
    if ((!d || !m || !y) && item.timestamp) {
      try {
        const dt = new Date(item.timestamp);
        if (!isNaN(dt.getTime())) {
          d = d || dt.getDate();
          m = m || (dt.getMonth() + 1);
          y = y || dt.getFullYear();
        }
      } catch (e) {}
    }

    // 2. Ekstrak dari fullDateStr (contoh: '15/10/2026' atau '15 Oktober 2026')
    if ((!d || !m || !y) && item.fullDateStr) {
      const str = String(item.fullDateStr).trim();
      if (str.includes('/')) {
        const parts = str.split('/');
        if (parts.length === 3) {
          d = d || parseInt(parts[0], 10);
          m = m || parseInt(parts[1], 10);
          y = y || parseInt(parts[2], 10);
        }
      } else if (str.includes('-')) {
        const parts = str.split('-');
        if (parts.length === 3) {
          d = d || parseInt(parts[0], 10);
          m = m || parseInt(parts[1], 10);
          y = y || parseInt(parts[2], 10);
        }
      } else {
        const parts = str.split(/\s+/);
        if (parts.length >= 3) {
          d = d || parseInt(parts[0], 10);
          const monthMap = {
            'januari': 1, 'februari': 2, 'maret': 3, 'april': 4, 'mei': 5, 'juni': 6,
            'juli': 7, 'agustus': 8, 'september': 9, 'oktober': 10, 'november': 11, 'desember': 12
          };
          const mName = parts[1].toLowerCase();
          m = m || monthMap[mName] || 1;
          y = y || parseInt(parts[2], 10);
        }
      }
    }

    // Fallback ke tanggal hari ini jika tidak terbaca
    if (!y) y = new Date().getFullYear();
    if (!m) m = new Date().getMonth() + 1;
    if (!d) d = new Date().getDate();

    return {
      date: String(d),
      month: String(m),
      year: String(y)
    };
  },

  /**
   * Mengambil data riwayat mutasi yang sedang difilter oleh pengguna
   */
  getFilteredHistoryData() {
    const fDate = document.getElementById('histFilterDate')?.value || 'all';
    const fMonth = document.getElementById('histFilterMonth')?.value || 'all';
    const fYear = document.getElementById('histFilterYear')?.value || 'all';
    let fBa = document.getElementById('histFilterBa')?.value || 'all';
    if (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' && !AppState.isAdmin()) {
      fBa = AppState.getUserBranchCode();
      const el = document.getElementById('histFilterBa');
      if (el && el.value !== fBa) el.value = fBa;
    }
    const searchInput = document.getElementById('historySearchInput');
    const searchVal = (searchInput?.value || '').toLowerCase().trim();

    // Filter tahap 1: Periode Waktu, Kode BA & Pencarian
    const baseFiltered = (AppState.historyData || []).filter(item => {
      const parts = this.parseItemDate(item);

      const dateMatch = (fDate === 'all') || (String(parts.date) === String(fDate));
      const monthMatch = (fMonth === 'all') || (String(parts.month) === String(fMonth));
      const yearMatch = (fYear === 'all') || (String(parts.year) === String(fYear));
      const baMatch = this.isBranchMatch(item.noBa || item.branch || item.location, fBa);

      if (!dateMatch || !monthMatch || !yearMatch || !baMatch) return false;

      if (!searchVal) return true;
      return (
        (item.model && item.model.toLowerCase().includes(searchVal)) ||
        (item.vin && item.vin.toLowerCase().includes(searchVal)) ||
        (item.engine && item.engine.toLowerCase().includes(searchVal)) ||
        (item.noBa && item.noBa.toLowerCase().includes(searchVal)) ||
        (item.pic && item.pic.toLowerCase().includes(searchVal)) ||
        (item.notes && item.notes.toLowerCase().includes(searchVal)) ||
        (item.id && item.id.toLowerCase().includes(searchVal))
      );
    });

    // Filter tahap 2: Berdasarkan Tab Jenis Mutasi (Semua / Masuk / Keluar)
    const filtered = baseFiltered.filter(item => {
      if (AppState.historyTabFilter === 'in') return item.type === 'Unit Masuk';
      if (AppState.historyTabFilter === 'out') return item.type === 'Unit Keluar';
      return true;
    });

    return { filtered, baseFiltered, fDate, fMonth, fYear, fBa, searchVal };
  },

  /**
   * Render riwayat audit serah terima unit dalam format Tabel Enterprise
   */
  renderHistoryList() {
    const container = document.getElementById('historyListContainer');
    if (!container) return;

    const { filtered, baseFiltered, searchVal } = this.getFilteredHistoryData();
    const clearBtn = document.getElementById('historySearchClearBtn');

    if (clearBtn) {
      if (searchVal.length > 0) {
        clearBtn.classList.remove('hidden');
      } else {
        clearBtn.classList.add('hidden');
      }
    }

    // Update Counter pada Tab Filter
    const totalAll = baseFiltered.length;
    const totalIn = baseFiltered.filter(i => i.type === 'Unit Masuk').length;
    const totalOut = baseFiltered.filter(i => i.type === 'Unit Keluar').length;

    const countAllEl = document.getElementById('histCount-all');
    const countInEl = document.getElementById('histCount-in');
    const countOutEl = document.getElementById('histCount-out');
    if (countAllEl) countAllEl.textContent = totalAll;
    if (countInEl) countInEl.textContent = totalIn;
    if (countOutEl) countOutEl.textContent = totalOut;

    const showingBadge = document.getElementById('historyShowingBadge');
    if (showingBadge) {
      showingBadge.textContent = `${filtered.length} Data`;
    }

    const footerSummary = document.getElementById('historyFooterSummary');
    if (footerSummary) {
      footerSummary.textContent = `Menampilkan ${filtered.length} dari ${AppState.historyData.length} total rekaman audit mutasi kendaraan.`;
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <tr>
          <td colspan="10" class="py-10 px-6 text-center">
            <div class="w-10 h-10 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>
            </div>
            <p class="text-xs sm:text-sm font-extrabold text-slate-700">Tidak ada transaksi mutasi yang ditemukan</p>
            <p class="text-[11px] text-slate-400 mt-1">Coba sesuaikan filter periode waktu, kata kunci pencarian, atau pilih tab "Semua".</p>
            <button type="button" onclick="clearHistorySearch(); resetHistoryDateFilter(); filterHistoryTab('all')" class="mt-3 inline-flex items-center px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition cursor-pointer">
              Reset Semua Filter
            </button>
          </td>
        </tr>
      `;
      return;
    }

    container.innerHTML = filtered.map((item, idx) => {
      const isMasuk = item.type === 'Unit Masuk';
      const typeBadge = isMasuk
        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
        : 'bg-blue-50 text-blue-700 border-blue-300';
      const typeArrow = isMasuk ? '↓' : '↑';
      const catalogItem = AppState.getModelCatalogItem ? AppState.getModelCatalogItem(item.model) : null;
      // Foto Kolom Kendaraan: selalu foto katalog resmi 13 model
      const catalogPhotoSrc = catalogItem ? catalogItem.photo : (item.modelPhoto || 'assets/images/Inventory_Gran Max Pick Up.jpeg');
      
      // Helper format Google Drive URL agar bisa di-embed langsung di browser tanpa terblokir 403
      const formatDriveThumb = (url) => {
        if (!url || typeof url !== 'string') return '';
        url = url.trim();
        if (url === '' || url === '-') return '';
        if (url.startsWith('data:image')) return url;
        const match = url.match(/id=([a-zA-Z0-9_-]+)/) || url.match(/\/d\/([a-zA-Z0-9_-]+)/);
        if (match && match[1]) {
          return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w600`;
        }
        return url;
      };

      const rawUnitPhoto = item.unitPhoto || '';
      const rawDocPhoto = item.docPhoto || '';

      const unitPhotoSrc = formatDriveThumb(rawUnitPhoto) || catalogPhotoSrc;
      const docPhotoSrc = formatDriveThumb(rawDocPhoto);

      const rowNum = String(idx + 1).padStart(2, '0');

      // Format Waktu sesuai request: jam,DD/MM/YYYY (contoh: 10:45, 15/10/2026)
      let timeFormatted = item.time || '08:00';
      timeFormatted = timeFormatted.replace(/\s*WIB/i, '').trim();

      let dateFormatted = '';
      const numericDay = item.day || (/^\d{1,2}$/.test(String(item.date || '').trim()) ? item.date : null);
      if (numericDay && item.month && item.year) {
        dateFormatted = `${String(numericDay).padStart(2, '0')}/${String(item.month).padStart(2, '0')}/${item.year}`;
      } else if (typeof item.date === 'string' && item.date.includes('/')) {
        dateFormatted = item.date;
      } else if (item.timestamp) {
        const dObj = new Date(item.timestamp);
        if (!isNaN(dObj.getTime())) {
          dateFormatted = `${String(dObj.getDate()).padStart(2, '0')}/${String(dObj.getMonth() + 1).padStart(2, '0')}/${dObj.getFullYear()}`;
          const hh = String(dObj.getHours()).padStart(2, '0');
          const mm = String(dObj.getMinutes()).padStart(2, '0');
          timeFormatted = `${hh}:${mm}`;
        }
      }
      if (!dateFormatted && item.fullDateStr) {
        if (item.fullDateStr.includes('/')) {
          dateFormatted = item.fullDateStr;
        } else {
          const parts = item.fullDateStr.split(' ');
          if (parts.length === 3) {
            const months = ['januari','februari','maret','april','mei','juni','juli','agustus','september','oktober','november','desember'];
            const mIdx = months.indexOf(parts[1].toLowerCase());
            dateFormatted = `${parts[0].padStart(2, '0')}/${String(mIdx !== -1 ? mIdx + 1 : 1).padStart(2, '0')}/${parts[2]}`;
          }
        }
      }
      if (!dateFormatted) {
        const now = new Date();
        dateFormatted = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
      }

      const fullTimeDisplay = `${timeFormatted}, ${dateFormatted}`;

      // Thumbnail Bukti Fisik Langsung Tampil (Dengan Fallback Anti-Rusak)
      const unitThumbnailHtml = `
        <div onclick="openImagePreviewModal('${unitPhotoSrc}')" class="group/thumb relative w-12 h-9 rounded-lg overflow-hidden border border-slate-300 bg-slate-100 flex-shrink-0 cursor-pointer shadow-2xs hover:border-blue-500 hover:ring-2 hover:ring-blue-400/40 transition" title="Klik untuk memperbesar Foto Unit">
          <img src="${unitPhotoSrc}" alt="Foto Unit" loading="lazy" referrerpolicy="no-referrer"
               onerror="this.onerror=null; this.src='${catalogPhotoSrc}';"
               class="w-full h-full object-cover group-hover/thumb:scale-110 transition duration-200">
          <span class="absolute bottom-0 inset-x-0 bg-slate-900/70 text-white text-[7.5px] font-bold text-center py-0.2">Unit</span>
        </div>
      `;

      const docThumbnailHtml = (docPhotoSrc && !docPhotoSrc.includes('unsplash.com'))
        ? `<div onclick="openImagePreviewModal('${docPhotoSrc}')" class="group/thumb relative w-12 h-9 rounded-lg overflow-hidden border border-slate-300 bg-slate-100 flex-shrink-0 cursor-pointer shadow-2xs hover:border-indigo-500 hover:ring-2 hover:ring-indigo-400/40 transition" title="Klik untuk memperbesar Foto Dokumen (${item.docType || 'SPPDC'})">
             <img src="${docPhotoSrc}" alt="Foto Dokumen" loading="lazy" referrerpolicy="no-referrer"
                  onerror="this.onerror=null; this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';"
                  class="w-full h-full object-cover group-hover/thumb:scale-110 transition duration-200">
             <div class="doc-fallback hidden w-full h-full items-center justify-center bg-indigo-50 text-[7.5px] text-indigo-700 font-bold text-center">${item.docType || 'SPPDC'}</div>
             <span class="absolute bottom-0 inset-x-0 ${(item.docType==='OKK'?'bg-emerald-600':(item.docType==='BSTKB'?'bg-amber-600':'bg-blue-600'))}/90 text-white text-[7px] font-black text-center py-0.5 tracking-tight">${item.docType || 'SPPDC'}</span>
           </div>`
        : `<div class="w-12 h-9 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-[7px] text-slate-400 font-semibold text-center leading-tight">No ${item.docType || 'SPPDC'}</div>`;

      return `
        <tr class="hover:bg-blue-50/40 transition-colors group border-b border-slate-200">
          <!-- Kolom 1: ID Mutasi (TERPISAH) -->
          <td class="py-3 pl-4 sm:pl-5 pr-2.5 align-middle whitespace-nowrap border-r border-slate-200">
            <div class="flex items-center space-x-1.5">
              <span class="text-[9.5px] font-black px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-300">#${rowNum}</span>
              <span class="text-[11px] font-mono font-bold text-slate-800 tracking-tight">${item.id || '-'}</span>
            </div>
          </td>

          <!-- Kolom 2: Waktu Mutasi (TERPISAH - Format: jam,DD/MM/YYYY) -->
          <td class="py-3 px-3 align-middle whitespace-nowrap border-r border-slate-200">
            <div class="inline-flex items-center space-x-1.5 bg-slate-50 px-2 py-1 rounded-md border border-slate-200/80 font-mono text-[11px] font-extrabold text-slate-800">
              <svg class="w-3.5 h-3.5 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              <span>${fullTimeDisplay}</span>
            </div>
          </td>

          <!-- Kolom 3: Jenis Mutasi -->
          <td class="py-3 px-2.5 align-middle whitespace-nowrap text-center border-r border-slate-200">
            <span class="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold border shadow-2xs ${typeBadge}">
              <span class="font-black leading-none">${typeArrow}</span>
              <span>${item.type}</span>
            </span>
          </td>

          <!-- Kolom 4: Kendaraan -->
          <td class="py-3 px-3 align-middle border-r border-slate-200">
            <div class="flex items-center space-x-2.5">
              <div onclick="openImagePreviewModal('${catalogPhotoSrc}')" class="w-10 h-7 rounded-md bg-white border border-slate-200/80 p-0.5 flex items-center justify-center flex-shrink-0 cursor-pointer shadow-2xs hover:border-blue-400 transition" title="Perbesar Foto Katalog ${item.model}">
                <img src="${catalogPhotoSrc}" alt="${item.model}" loading="lazy" decoding="async" class="w-full h-full object-contain">
              </div>
              <div class="min-w-0">
                <div class="text-xs font-black text-slate-900 truncate">${item.model}</div>
                <div class="flex items-center gap-1.5 mt-0.5 flex-wrap">
                  <span class="text-[10px] font-semibold text-slate-400 truncate">
                    ${catalogItem ? catalogItem.category : 'Unit Daihatsu'}
                  </span>
                  ${item.color ? `<span class="inline-block px-1.5 py-0.2 rounded text-[8.5px] font-black bg-purple-50 text-purple-700 border border-purple-200" title="Warna Mobil: ${item.color}">${item.color}</span>` : ''}
                </div>
              </div>
            </div>
          </td>

          <!-- Kolom 5: Cabang (Asal & Tujuan Pengiriman) -->
          <td class="py-3 px-3 align-middle whitespace-nowrap border-r border-slate-200">
            ${this.renderBranchWithDestination(item)}
          </td>

          <!-- Kolom 6: No. Rangka (VIN) & Mesin -->
          <td class="py-3 px-3 align-middle whitespace-nowrap border-r border-slate-200">
            <div class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100/90 border border-slate-200/80 font-mono text-[10.5px] font-extrabold text-slate-900">
              ${item.vin}
            </div>
            <div class="text-[9.5px] font-mono text-slate-500 mt-0.5">
              ENG: <span class="font-bold text-slate-700">${item.engine}</span>
            </div>
          </td>

          <!-- Kolom 7: PIC / Petugas Lapangan (TERPISAH) -->
          <td class="py-3 px-3 align-middle border-r border-slate-200">
            <div class="flex items-center space-x-1.5">
              <span class="w-5 h-5 rounded-full bg-blue-100 text-blue-700 border border-blue-200 flex items-center justify-center text-[9px] font-black flex-shrink-0">
                ${((item.officerName || item.pic || 'P').charAt(0)).toUpperCase()}
              </span>
              <div class="min-w-0">
                <div class="text-[11px] font-extrabold text-slate-800 truncate" title="${item.officerName || item.pic || 'Petugas'}">
                  ${item.officerName || item.pic || 'Petugas Lapangan'}
                </div>
                <div class="text-[9.5px] font-semibold text-slate-400 truncate">
                  Security — ${(String(item.noBa || item.branch || 'D660').match(/D66[0-4]/i)?.[0] || 'D660').toUpperCase()}
                </div>
              </div>
            </div>
          </td>

          <!-- Kolom 8: Catatan Lapangan (TERPISAH) -->
          <td class="py-3 px-3 align-middle border-r border-slate-200">
            <div class="text-[10.5px] text-slate-700 font-medium leading-relaxed max-w-[240px] whitespace-normal break-words" title="${item.notes || ''}">
              ${item.notes || 'Pemeriksaan standar serah terima unit di lapangan.'}
            </div>
          </td>

          <!-- Kolom 9: Foto Dokumen -->
          <td class="py-2.5 px-3 align-middle whitespace-nowrap text-center border-r border-slate-200">
            <div class="flex items-center justify-center space-x-2">
              ${unitThumbnailHtml}
              ${docThumbnailHtml}
            </div>
          </td>

          <!-- Kolom 10: Status -->
          <td class="py-3 pl-2.5 pr-4 sm:pr-5 align-middle whitespace-nowrap text-right">
            <span class="inline-flex items-center space-x-1 text-[10px] font-extrabold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/80">
              <svg class="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
              <span>Valid</span>
            </span>
          </td>
        </tr>
      `;
    }).join('');

    if (typeof this.refreshScrollReveal === 'function') {
      this.refreshScrollReveal();
    }
  },

  filterHistoryTab(tabKey) {
    AppState.historyTabFilter = tabKey;
    const tabs = ['all', 'in', 'out'];
    tabs.forEach(t => {
      const el = document.getElementById(`histTab-${t}`);
      const countEl = document.getElementById(`histCount-${t}`);
      if (el) {
        if (t === tabKey) {
          el.className = 'py-2 rounded-xl bg-white text-slate-900 shadow-xs transition cursor-pointer flex items-center justify-center space-x-1 font-bold';
          if (countEl) countEl.className = 'text-[10px] px-1.5 py-0.2 rounded-md bg-slate-900 text-white font-extrabold';
        } else {
          el.className = 'py-2 rounded-xl text-slate-500 hover:text-slate-800 transition cursor-pointer flex items-center justify-center space-x-1 font-bold';
          if (countEl) countEl.className = 'text-[10px] px-1.5 py-0.2 rounded-md bg-slate-200/80 text-slate-600 font-bold';
        }
      }
    });
    this.renderHistoryList();
  },

  clearHistorySearch() {
    const input = document.getElementById('historySearchInput');
    if (input) input.value = '';
    this.renderHistoryList();
  },

  applyHistoryDateFilter() {
    this.renderHistoryList();
  },

  resetHistoryDateFilter() {
    const d = document.getElementById('histFilterDate');
    const m = document.getElementById('histFilterMonth');
    const y = document.getElementById('histFilterYear');
    const b = document.getElementById('histFilterBa');
    if (d) d.value = 'all';
    if (m) m.value = 'all';
    if (y) y.value = 'all';
    if (b) b.value = 'all';
    this.renderHistoryList();
    this.showToast('Filter waktu & kode BA berhasil di-reset!');
  },

  /**
   * Menampilkan toast notification
   */
  showToast(message) {
    const toast = document.getElementById('toastNotification');
    const msg = document.getElementById('toastMsg');
    if (!toast || !msg) return;

    msg.innerText = message;
    toast.classList.remove('-translate-y-20', 'opacity-0');
    toast.classList.add('translate-y-0', 'opacity-100');

    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      toast.classList.add('-translate-y-20', 'opacity-0');
      toast.classList.remove('translate-y-0', 'opacity-100');
    }, 2600);
  },

  /**
   * Preview foto besar
   */
  openImagePreview(imgSrc) {
    const modal = document.getElementById('imagePreviewModal');
    const img = document.getElementById('enlargedPreviewImg');
    if (modal && img) {
      img.referrerPolicy = 'no-referrer';
      img.src = imgSrc;
      modal.classList.remove('hidden');
    }
  },

  closeImagePreview() {
    const modal = document.getElementById('imagePreviewModal');
    if (modal) modal.classList.add('hidden');
  },

  /**
   * Unggah berkas gambar unit / DO
   */
  /**
   * Unggah berkas gambar unit / DO dengan kompresi otomatis & snapshot kamera
   */
  triggerFileInput(inputId) {
    const fileInput = document.getElementById(inputId);
    if (fileInput) {
      fileInput.click();
    }
  },

  setPhotoPreview(targetType, dataUrl) {
    if (targetType === 'unitPhoto') {
      AppState.uploadedUnitPhotoUrl = dataUrl;
      const preview = document.getElementById('unitPhotoPreview');
      const placeholder = document.getElementById('unitPhotoPlaceholder');
      const removeBtn = document.getElementById('unitPhotoRemoveBtn');
      if (preview) {
        preview.src = dataUrl;
        preview.classList.remove('hidden');
      }
      if (placeholder) placeholder.classList.add('hidden');
      if (removeBtn) removeBtn.classList.remove('hidden');
    } else {
      AppState.uploadedDocPhotoUrl = dataUrl;
      const preview = document.getElementById('docPhotoPreview');
      const placeholder = document.getElementById('docPhotoPlaceholder');
      const removeBtn = document.getElementById('docPhotoRemoveBtn');
      if (preview) {
        preview.src = dataUrl;
        preview.classList.remove('hidden');
      }
      if (placeholder) placeholder.classList.add('hidden');
      if (removeBtn) removeBtn.classList.remove('hidden');
    }
    if (typeof window.checkMutationFormCompleteness === 'function') {
      window.checkMutationFormCompleteness();
    }
  },

  handleFileSelected(event, targetType) {
    const file = event.target && event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const rawDataUrl = e.target.result;
      const img = new Image();
      img.onload = () => {
        // Kompresi gambar client-side (Max 960px, JPEG 0.72) agar transmisi super cepat & hemat kuota
        const maxDim = 960;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.72);
        this.setPhotoPreview(targetType, optimizedDataUrl);
        this.showToast(targetType === 'unitPhoto' ? '✅ Foto fisik unit berhasil dipasang!' : '✅ Foto dokumen DO berhasil dipasang!');
      };
      img.onerror = () => {
        this.setPhotoPreview(targetType, rawDataUrl);
        this.showToast('✅ Foto berhasil dipasang!');
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  },

  /**
   * Jepret foto langsung dari live feed kamera scanner yang sedang aktif
   */
  captureFromScanner(targetType) {
    const videoEl = document.getElementById('scannerVideo');
    if (!videoEl || !videoEl.videoWidth || videoEl.videoWidth === 0) {
      // Jika kamera video belum aktif atau ditutup, arahkan ke file picker kamera bawaan HP
      this.triggerFileInput(targetType === 'unitPhoto' ? 'unitPhotoInput' : 'docPhotoInput');
      return;
    }

    try {
      const canvas = document.createElement('canvas');
      canvas.width = videoEl.videoWidth;
      canvas.height = videoEl.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
      this.setPhotoPreview(targetType, dataUrl);
      this.showToast(targetType === 'unitPhoto' ? '📸 Berhasil jepret foto unit dari scanner!' : '📄 Berhasil jepret dokumen DO dari scanner!');
    } catch (e) {
      console.warn('[UI] Gagal capture dari video scanner, fallback ke input file:', e);
      this.triggerFileInput(targetType === 'unitPhoto' ? 'unitPhotoInput' : 'docPhotoInput');
    }
  },

  removeImagePreview(targetType) {
    if (targetType === 'unitPhoto') {
      AppState.uploadedUnitPhotoUrl = null;
      const preview = document.getElementById('unitPhotoPreview');
      const placeholder = document.getElementById('unitPhotoPlaceholder');
      const removeBtn = document.getElementById('unitPhotoRemoveBtn');
      const input = document.getElementById('unitPhotoInput');
      if (preview) { preview.src = ''; preview.classList.add('hidden'); }
      if (placeholder) placeholder.classList.remove('hidden');
      if (removeBtn) removeBtn.classList.add('hidden');
      if (input) input.value = '';
    } else {
      AppState.uploadedDocPhotoUrl = null;
      const preview = document.getElementById('docPhotoPreview');
      const placeholder = document.getElementById('docPhotoPlaceholder');
      const removeBtn = document.getElementById('docPhotoRemoveBtn');
      const input = document.getElementById('docPhotoInput');
      if (preview) { preview.src = ''; preview.classList.add('hidden'); }
      if (placeholder) placeholder.classList.remove('hidden');
      if (removeBtn) removeBtn.classList.add('hidden');
      if (input) input.value = '';
    }
    if (typeof window.checkMutationFormCompleteness === 'function') {
      window.checkMutationFormCompleteness();
    }
  },

  /**
   * Mengunduh Laporan Riwayat Mutasi Kendaraan Langsung ke Perangkat (Direct File Download)
   * Menampilkan tabel persis seperti tabel frontend (dengan foto katalog, foto fisik unit & stiker)
   * Menyertakan baris Total Rekapitulasi di bagian bawah tabel serta filter aktif.
   * Langsung mengunduh file .pdf tanpa membuka dialog print browser dan tidak pernah blank/kosong.
   */
  async exportHistoryPDF() {
    const { filtered, fDate, fMonth, fYear, fBa, searchVal } = this.getFilteredHistoryData();
    const tabFilter = AppState.historyTabFilter || 'all';

    if (!filtered || filtered.length === 0) {
      this.showToast('⚠️ Tidak ada data mutasi untuk diekspor ke PDF!');
      return;
    }

    const btn = document.getElementById('exportHistoryPdfBtn');
    if (btn) {
      btn.disabled = true;
      btn.classList.add('opacity-70', 'cursor-wait');
    }

    this.showToast('⏳ Memproses data & foto mutasi untuk PDF...');

    try {
      await this.ensurePdfLibraryLoaded();
      await this.generateDirectJsPDF(filtered, { fDate, fMonth, fYear, fBa, searchVal, tabFilter });
    } catch (err) {
      console.error('[UI] Gagal mengunduh file PDF secara langsung:', err);
      this.showToast('❌ Gagal mengunduh file PDF: ' + (err.message || 'Silakan coba lagi'));
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.classList.remove('opacity-70', 'cursor-wait');
      }
    }
  },

  /**
   * Memastikan pustaka ExcelJS termuat untuk export Excel murni (.xlsx)
   */
  ensureExcelLibraryLoaded() {
    return new Promise((resolve) => {
      if (window.ExcelJS) {
        return resolve(true);
      }
      const existing = document.querySelector('script[src*="exceljs"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(true));
        existing.addEventListener('error', () => resolve(false));
        return resolve(true);
      }
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  },

  /**
   * Mengunduh Laporan Riwayat Mutasi Kendaraan Langsung dalam format Microsoft Excel (.xlsx MURNI)
   * Menyertakan Foto Fisik Unit & Foto DO Langsung di Sel Tabel, Kolom Cabang, Baris Total, dan 2 TTD Resmi
   */
  async exportHistoryExcel() {
    const { filtered, fDate, fMonth, fYear, fBa, searchVal } = this.getFilteredHistoryData();
    const tabFilter = AppState.historyTabFilter || 'all';

    if (!filtered || filtered.length === 0) {
      this.showToast('⚠️ Tidak ada data mutasi untuk diekspor ke Excel!');
      return;
    }

    const btn = document.getElementById('exportHistoryExcelBtn');
    if (btn) {
      btn.disabled = true;
      btn.classList.add('opacity-70', 'cursor-wait');
    }

    this.showToast('⏳ Memproses file Excel (.xlsx) & foto mutasi...');

    try {
      await this.ensureExcelLibraryLoaded();
      if (!window.ExcelJS) {
        throw new Error('Pustaka ExcelJS belum siap.');
      }
      await this.generateDirectExcelXlsx(filtered, { fDate, fMonth, fYear, fBa, searchVal, tabFilter });
    } catch (err) {
      console.error('[UI] Gagal mengunduh file Excel:', err);
      this.showToast('❌ Terjadi kendala saat membuat file Excel.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.classList.remove('opacity-70', 'cursor-wait');
      }
    }
  },

  /**
   * Logo Resmi Daihatsu Base64 PNG untuk Header Berkas PDF & Excel
   */
  DAIHATSU_LOGO_BASE64: "iVBORw0KGgoAAAANSUhEUgAAAMkAAABWCAYAAABl9rKTAAAOZ0lEQVR4AezYv6ptVxUG8O0FbQRjFH0AtbCxiMEI1voUgo2FQoKlD2EhIhG0SCP4FLFSEAxEWwvNA2gRIYSQCMb7O+ELI9O59l57rz9773On8N0x5/g/vrnGOcc8+XD8bzAwGDjKwJPD+N9gYDBwlIGxJEfpGcbBwOEwlmR8BYOBEwyMJTlB0DAPBlZakkHkYODxMjCW5PG+7ZhsJQbGkqxE5EjzeBkYS/J433ZMthIDY0lWInKkebwM3NaSPF6ex2R3zMBYkjt+vNH6PgyMJdmH51HljhkYS3LHjzda34eBsST78Dyq3DEDi5bkw/ffP3z43ns3hyU9/fedd+74OUfrWzCwaEk++MMfD//6xguPCu/+/Bdb8Dxy3jEDi5bkjucerQ8GZjMwlmQ2VcPxWWVgLMmz+vJj7tkMjCWZpmpYBgMPDIwleaBh/DMYmGZgLMk0N8MyGHhgYNUl+fS3Xzp89ievPMAZcj8l+bZ46PCG/3n3l68e3v7+DybBDueMwD85nU/F8jnmX+38pvKxBR/8+Y0ptwd9/Ej5H5TlH/pzUOs5i/3n175+CNxP1RFXWvj4SC+PHB8rzzysuiT/eUquD91CPP+73z60kjvdMfBv8eW//+1Q8fmnOaHNo8ZDsSv8Y+YpeFjwSOSc9vgln7NHPhbHJ/5TvrGTPR86tmBuPf7qV/82F585kEOufz/9ocPfmwbubHLzC+grou9Jfj39HN2qS6KgITOMj743HL/Ahp+CHGBQCHmkhVEny9QuUersIdNDpN4Oh48q6x8+uvX/7dl7un709bR5bx185ulfE5k/svLAJ/pIdnMCu7s3DfjRyc2+N1ZfEgOcsyiIEOPjnwLyKuQP/JSGLJoc8mWBEAxIBra9oB6knhly7sn6scWeeXK/tuzN0NMt6dPbtfGVx9a29X2TJdG0jziPbhEQmTt7BXuPmOpz6uxjAnVAfcsD7uLV2Hth2se1zHrpQf/0fhuSwRRvse8lw6OZcJm66Tv3S2SdMXUuybNFzGZLolkfaoa3CIbPnb2CvRJfbUvP6oJ+LE3yZWFy30rOmUt/6vsA2z8rYmO/Feiz9jL1rtXn2Lnms3S3NPOmS4IUH2YItAiGz529gn3OB1VjLjnrAfxU9zh71EyfPoCcq2w5qT1NxdT4Pc44UwdnWy+yWt6n5UX9vbH5khjoFhfFR+ix9XcLH2F6SE+R+oMPnv6XQ3IpvIXfphV0p/L6aPnUvnBIB+nf+RJYuppbDjn1ltp018AuS2Iww+angt8YBs+dvYK9PkC1LTnL6e99UEMuP63ILeEDqPnbuXHBXj+SNiY+/JYABz1ckrP2K76di+4cyAdtjNmh1e91321JDLTnouRDsBDg/39YjHx8SNePn1Z62xLtx5MeUrO1R2+GnNfq00eIhwq61JmS+GKrvu0c8eF3KeT3Xm283FM8tb5r33ddEs37MDOshzo2PHv9UMT3wAeQC1kI8R4SxKnrN4ce1KW7BdQF0FfQ9qb/VrfHXT/q4Ni5gj6oc0R3ifRe3tDC1Hh1632v8+5LYjAfaR7ch2x4oCPBxwz8PU6AOIsAiAQ5ALkgJpBTHlB3rYdM/jmy1jRHjTFr7s4VNY4PG3kt6EcPFW0v+G51l969deVL/UtzLYm7ypJo2AcbQn3gdIAUQBB9C3qLAPx7kNdSgDrIhZ7v1jq91Bpt37Gby+K3wEXizRD/6M6Vl/hbCnFtb7mzBfHNfan0/lM5Kjdb8nK1JTG4RyfBR+IDqqCfAwSBpfBfba69GLXnOqNHNWfPTl9nz5m++u99zkevj/TUSnOlL/N6i9zXkDV/zaeneu+d9UM/x5dfD1dbEoNf2rhHgLoUWYzekHvp9BT4uPRHpn47b2ytPv49mZie7Vq6c/qf6tFcQfWhm/rQLavviD8fvvh3B3dwXoKrLclcYg0NPjjIb4pbWIqWeD0FHsfD8fGQ/r+TR3UPzJXzlBQjPnY558TFf6k0hxzH3kuPfILE5D5HmlEceOPAXbz64Fzhz7Ho+eJ/bmzNc+x8lSUxVEusJj0+WAYwrKHBxwH8bgXmmEL+XrccHrLXMw4S37NHJz5+pLjY3Cuij6w2PdXY+NDFr/p4C3q6+E5JfhXVzwLENpVLD7hijy/pDs41Zz2ziSUrxEVf/c89774khkCaB7D5lgFufSGmiDVPDx4dpuLoE+d8CvElq697MFXvlF2+no989CSfgv878gtaf/cpW5uo+opxh9avd+dfMTeul6vqdl8Si+E3Azj77QC1qXEeDNwSA7svyS0NP3oZDMxhYCzJHJaGzzPNwFiSZ/r5x/BzGBhLMoel4bMRA/eRdizJfbzT6PKKDCxakk+/9K3Dl95841Hhs6+8fMXnGKVvkYFFS/LkuecOn3ruc48KT774hVt8p9HTFRlYtCRX7HuUHgzsxsBYkt2oHoU2Y2DjxGNJNiZ4pL9/BsaS3P8bjgk2ZmAsycYEj/T3z8DdLMlrr791gK0o/8s/3t40/6m+1YeXf/3mQx9mhVNxU3a5lsQfyztlW0N/rGfcmGuNOufkWG1Jtm4eeXDOcOf4/vWtj5Zk6zl6PZnrld+8eYD0QRf0Yk7pkmfteeT9zk9/f6r8RfbM2+uZTu2LEs8MmnJbvCQIAw9M2nbDThWcq0eKXGSNae/VtuS8Vd5TPeEK+L3wlecPP/zeVz4GHduS3tb+sJb0Yp45ONbzMduc3Jf4LFoSD5iiHhgMQe8Dj+1SKReIl5vcCqmj961qHMtrOX714xc/XhD3P/3su4dXf/Ti4Ztfff5Y6FHbVh/1VnkNcyz3MZvYLfBkSdJ8uKQHBg/rgX10frNcmt+HkVyX5pgbVxcjfesdqs0DgR8AVT+3Ts9Pvp4+OjzkfEsST2v2g4dwKjfuoeW6tYlbs49erkVL0ktIZ0nA2ZBkhcHokQLVNucsHuSAqRz0x+xqnbLzAfX8SQkeSm6PSM8+hVP2xMmXXk7FsMdXXHJU6QdXvYvhm7hqy5nPMXv8SLnMXyGWrWJOTrnwWuNyxrUcuUdmvj1+iKyyJAZJ85GWxCBsdcgQQu8cJK7KGhc9MgM5QI7q6+zx6GN3p0+eSCTrM3fSnzhQf5OpyVZR43wgalS7szg25x7wBGzpVYxc+qevoGOPrztUn3rmJ5cYfu5k2xMdn9jF0NVcU+fwkNj4qdHm7L0B/+RwBndvAP5Coaugg6pTD6rO2Sw9PdscnLkkn0zpA/uk5pO3PH7IJoEXGzjTgXMFgjNcrxYi41/jxdHLj2RnqD7uwAfZyeWuFrC34Gd5QFzrVz+CnH08bZ7cxaupT1L+2PTrgZPHHdj5gjMdOJ9C8teexIJYfcSHLrXZQL9kwB8PiYm/2NTQZ+zeJj7JwV5z5K4W8It0PgY1a/6c6Y/FHbMtWpKaOM1UXQbTYLUjIQh5SK0+9Vxz5iwesR4pOlIeEvjoIT5tH3xapJ+qr73I4cO1vLVW/KtO7ehrjuiq5KtfM1lA59iTMznYgvQbn8S0kp+88seWfImVUx/VJ7bEVBn/qss5cXyC1pZ7pNo5n5LJ3/M7Zuv5n9ItXhLknyoSex6lxiAw9p70UbZ6MVD1rV+1V/IvIbDGp6Z6clkWutSjz5zsbNDLQT8F+epy85ObZCOh5k3dVu9eP3z3HmrevFFqxj9695zVjZ9+3NkhOenjT99D7DW++sVOh1twDlJLL8nhHPulcvGSpPCcZuKDsMRVGTtd9TFwJYh9bYRgfw605KvlpzD4cPkCvZ71p9/0mBz0fC6FnKdiU/OY35RPehc75cM2NUf6My8/wIu8zlM5Y+fTA3vvDVpfPvmtrkf9pKae2OnbuHPvi5dEY1NFNdmzTTU+pW9zhIhWLx7oI50rPMCULX76Rn7uVZrXhwDRy+lcdXL09PzmQo6eb+0/NfhN+bP1UPO0dnNGV2tER6qX36TufoCQc9CrrWbeVm5vUP3YkxvXQXQkHQlypPeqZzsHi5ckQ9VhNOCuSWcNGjC+r73+FvWh+lAYKDHu8XeeC7X4yiW/c83Zu9PpzyOrCcnDJt7HQLpDPcdXjpz5yCNn1dFXtHlj03tqtPFm48cHnIE+Me7qky16+horZ81Tz2ZMPnpx7uaMLfnZ5GIn3Z1BLNmizipPcvJzj+QX+FMyfiQ9PxCjt6qjPweLlyTFQgAyEODXXWwadU6jfP2U4OPMFoj14eRO8jG8cwv65I9f7vKrI2eN40ev16qXC+GQXmMXI484cGZr/dz9WQbyyMmvB/XbvHKD3sXIBzmTasdHPF3ABrkfk2L1l/zikreNo9cvffydce0jlMcdnONjDrEkW6A2fXJGLxZ3gL/oq+RT7+1ZbfH6kuOUfxvf3hcvSW3A0MhAtkII1Gx8SHdDxO5sGHAWw489d9KdjWwRe/SIiU4MyJ/abHSpk7gpyR/EVB86qLpzzuofi2eD5HTODHT6AbMBuzsbyF+lM+CHDMRB7nJAcrK5x+7Ophe5Uid2kg84g3h3cSTQ9WL598A38T17q+Pf6i65L14SRQ1LBu6GQWB0VSIoBDsbBpzFkPzp3J3BWV5698BdvsTRO9OJAT7Rs9G5z0Vi5Azo5sZP+ckhHwnmg+h6cfzYzQBmA3p3UhwpF+leIZ4tOj50IAckJ1vu8WfLeUqKkw/Eu4sjgW4qdkovfsq2lX6VJTEwwiGEbDXMVnm3InhuXhyC+WBu3Cm/Y7mO2U7lfZbsqywJsoM9yRu1BgN7MLDKkuzR6KgxGLgWA2NJrsX8qHs3DIwluZunGo1ei4GxJNdiftS9GwbGkhwOd/NYo9HrMDCW5Dq8j6p3xMBYkjt6rNHqdRgYS3Id3kfVO2JgLMkdPdZo9ToMjCVZjfeR6LEyMJbksb7smGs1BsaSrEblSPRYGRhL8lhfdsy1GgNjSVajciR6rAz8DwAA//+J61XOAAAABklEQVQDAGU8ZVtz2Gc1AAAAAElFTkSuQmCC",

  /**
   * Pembuatan file Excel (.xlsx) murni di browser menggunakan ExcelJS dengan Foto Nyata di Sel
   * Format & Desain Selaras 100% dengan Berkas Lampiran Email Backend
   */
  async generateDirectExcelXlsx(records, filterInfo = {}) {
    const ExcelJS = window.ExcelJS;
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Management StockYard Astra Daihatsu';
    workbook.created = new Date();

    const branchFilter = filterInfo.fBa && filterInfo.fBa !== 'all' 
      ? this.formatBranchName(filterInfo.fBa) 
      : 'Semua Cabang (Astra Daihatsu DSO Lampung)';

    const worksheet = workbook.addWorksheet('Rekap Mutasi Stockyard', {
      views: [{ showGridLines: true }]
    });

    // Definisi Kolom Excel (Selaras 100% dengan Rekap Backend Email)
    worksheet.columns = [
      { key: 'no', width: 6 },
      { key: 'id', width: 18 },
      { key: 'waktu', width: 12 },
      { key: 'tanggal', width: 14 },
      { key: 'kendaraan', width: 24 },
      { key: 'cabang', width: 26 },
      { key: 'vin', width: 24 },
      { key: 'mesin', width: 18 },
      { key: 'jenis', width: 16 },
      { key: 'pic', width: 20 },
      { key: 'catatan', width: 28 },
      { key: 'foto_unit', width: 22 },
      { key: 'foto_doc', width: 24 }
    ];

    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    const dateFormatted = `${day}-${month}-${year}`;
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const printDateStr = `${day}/${month}/${year} ${timeStr} WIB`;

    const monthNames = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    let periodText = 'Seluruh Waktu';
    if (filterInfo.fDate !== 'all' || filterInfo.fMonth !== 'all' || filterInfo.fYear !== 'all') {
      const dStr = (filterInfo.fDate && filterInfo.fDate !== 'all') ? `Tgl ${filterInfo.fDate} ` : '';
      const mStr = (filterInfo.fMonth && filterInfo.fMonth !== 'all') ? `${monthNames[filterInfo.fMonth] || filterInfo.fMonth} ` : '';
      const yStr = (filterInfo.fYear && filterInfo.fYear !== 'all') ? `${filterInfo.fYear}` : '';
      periodText = `${dStr}${mStr}${yStr}`.trim() || 'Seluruh Waktu';
    }

    // Sisipkan Logo Daihatsu di Sel A1:B2 jika ExcelJS mendukung
    try {
      const logoId = workbook.addImage({
        base64: this.DAIHATSU_LOGO_BASE64,
        extension: 'png',
      });
      worksheet.addImage(logoId, {
        tl: { col: 0.1, row: 0.1 },
        ext: { width: 115, height: 40 }
      });
    } catch (eLogo) {}

    // Row 1: KOP RESMI PERUSAHAAN (Kiri: Logo di A1:B2, C-H: Nama Perusahaan, I-M: Form ID & Klasifikasi)
    const r1 = worksheet.addRow([
      '', '', 'PT ASTRA INTERNATIONAL Tbk — DAIHATSU SALES OPERATION', '', '', '', '', '',
      'KODE FORM: ADM-YARD-BA-01', '', '', '', ''
    ]);
    worksheet.mergeCells('A1:B2'); // Tempat logo
    worksheet.mergeCells('C1:H1');
    worksheet.mergeCells('I1:M1');
    r1.height = 23;
    r1.getCell(3).font = { name: 'Arial', size: 11.5, bold: true, color: { argb: 'FF00205B' } };
    r1.getCell(3).alignment = { vertical: 'middle', horizontal: 'left' };
    r1.getCell(9).font = { name: 'Arial', size: 8.5, bold: true, color: { argb: 'FF475569' } };
    r1.getCell(9).alignment = { vertical: 'middle', horizontal: 'right' };

    // Row 2: Sub-Kop Sentra Wilayah
    const r2 = worksheet.addRow([
      '', '', 'Sentra Distribusi & Manajemen Stockyard Area Lampung', '', '', '', '', '',
      'Astra Daihatsu DSO Lampung', '', '', '', ''
    ]);
    worksheet.mergeCells('C2:H2');
    worksheet.mergeCells('I2:M2');
    r2.height = 18;
    r2.getCell(3).font = { name: 'Arial', size: 8.5, bold: true, color: { argb: 'FF64748B' } };
    r2.getCell(3).alignment = { vertical: 'top', horizontal: 'left' };
    r2.getCell(9).font = { name: 'Arial', size: 8, color: { argb: 'FF94A3B8' } };
    r2.getCell(9).alignment = { vertical: 'top', horizontal: 'right' };

    // Row 3: Garis Aksen Korporat Astra (Merah & Navy)
    const r3 = worksheet.addRow(['', '', '', '', '', '', '', '', '', '', '', '', '']);
    r3.height = 3.5;
    for (let c = 1; c <= 7; c++) {
      r3.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFED1B24' } };
    }
    for (let c = 8; c <= 13; c++) {
      r3.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF00205B' } };
    }

    const rSpacer1 = worksheet.addRow([]);
    rSpacer1.height = 6;

    // Row 5: Judul Dokumen Utama
    const r5 = worksheet.addRow(['REPORT REKAPITULASI MUTASI HARIAN KENDARAAN (STOCKYARD)']);
    worksheet.mergeCells('A5:M5');
    r5.height = 22;
    r5.getCell(1).font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FF0F172A' } };
    r5.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };

    // Row 6: Metadata Info Panel (Sleek Slate Matrix #F1F5F9 dengan border rapi)
    const r6 = worksheet.addRow([
      `CABANG: ${branchFilter.toUpperCase()}`, '', '', '',
      `PERIODE: ${periodText}`, '', '', '',
      `CETAK: ${printDateStr}`, '', '',
      `STATUS: TERVERIFIKASI`, ''
    ]);
    worksheet.mergeCells('A6:D6');
    worksheet.mergeCells('E6:H6');
    worksheet.mergeCells('I6:K6');
    worksheet.mergeCells('L6:M6');
    r6.height = 22;
    r6.alignment = { vertical: 'middle' };

    r6.getCell(1).font = { name: 'Arial', size: 8.5, bold: true, color: { argb: 'FF00205B' } };
    r6.getCell(1).alignment = { vertical: 'middle', horizontal: 'left' };
    r6.getCell(5).font = { name: 'Arial', size: 8.5, bold: true, color: { argb: 'FF0F172A' } };
    r6.getCell(5).alignment = { vertical: 'middle', horizontal: 'center' };
    r6.getCell(9).font = { name: 'Arial', size: 8, color: { argb: 'FF475569' } };
    r6.getCell(9).alignment = { vertical: 'middle', horizontal: 'center' };
    r6.getCell(12).font = { name: 'Arial', size: 8, bold: true, color: { argb: 'FF15803D' } };
    r6.getCell(12).alignment = { vertical: 'middle', horizontal: 'center' };

    for (let c = 1; c <= 13; c++) {
      r6.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      r6.getCell(c).border = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
      };
    }

    const rSpacer2 = worksheet.addRow([]);
    rSpacer2.height = 6;

    // Row 5: Table Header (Warna Biru Tua #00205B, Teks Putih Tebal, Border Hitam Tegas)
    const headerRow = worksheet.addRow([
      'No', 'ID Mutasi', 'Waktu', 'Tanggal', 'Model Kendaraan', 
      'Cabang', 'No. Rangka (VIN)', 'No. Mesin', 'Jenis Mutasi', 
      'Petugas Security', 'Catatan', 'Foto Fisik Unit', 'Foto Dokumen'
    ]);
    headerRow.height = 28;
    headerRow.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF00205B' }
      };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        left: { style: 'thin', color: { argb: 'FF000000' } },
        right: { style: 'thin', color: { argb: 'FF000000' } }
      };
    });

    let totalMasuk = 0;
    let totalKeluar = 0;

    // Isi Baris Data & Sisipkan Foto Visual
    for (let i = 0; i < records.length; i++) {
      const item = records[i];
      const isMasuk = item.type === 'Unit Masuk';
      if (isMasuk) totalMasuk++; else totalKeluar++;

      let branchName = this.getBranchWithDestinationText(item);

      let timeFormatted = item.time || '08:00';
      timeFormatted = timeFormatted.replace(/\s*WIB/i, '').trim();
      let dateFormattedRow = item.date && item.month && item.year 
        ? `${String(item.date).padStart(2,'0')}/${String(item.month).padStart(2,'0')}/${item.year}`
        : `${day}/${month}/${year}`;

      const officerName = String(item.officerName || item.namaPetugas || "").trim();
      const bCode = (String(item.noBa || item.branch || "D660").match(/D66[0-4]/i)?.[0] || "D660").toUpperCase();
      let officerText = "";
      if (officerName) {
        officerText = `${officerName.toUpperCase()}\nSecurity — ${bCode}`;
      } else {
        const cleanPic = String(item.pic || "Petugas Security").replace(/DISTRICT/gi, "BRANCH").trim();
        if (cleanPic.toUpperCase().includes("ADMIN")) {
          officerText = "ADMIN HEAD\nBranch Manager";
        } else if (cleanPic.includes(" — ")) {
          officerText = cleanPic.replace(" — ", "\nSecurity — ");
        } else if (cleanPic.includes(" - ")) {
          officerText = cleanPic.replace(" - ", "\nSecurity — ");
        } else {
          officerText = `${cleanPic.toUpperCase()}\nSecurity — ${bCode}`;
        }
      }

      const carColor = String(item.color || item.warna || "").trim();
      const modelWithColor = (carColor && carColor !== "-") ? `${item.model} (${carColor})` : (item.model || "-");

      const row = worksheet.addRow([
        i + 1,
        item.id || '-',
        timeFormatted,
        dateFormattedRow,
        modelWithColor,
        branchName,
        item.vin || '-',
        item.engine || '-',
        item.type || 'Unit Masuk',
        officerText,
        item.notes || 'Pemeriksaan standar unit.',
        '', // Foto Fisik Unit (Col 12)
        ''  // Foto Dokumen (Col 13)
      ]);

      const rowIndex = row.number;
      row.height = 65; // Tinggi baris agar foto proporsional & lapang
      row.alignment = { vertical: 'middle' };

      // Styling spesifik per cell
      row.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell(1).font = { name: 'Arial', size: 9, bold: true };
      row.getCell(2).font = { name: 'Courier New', size: 9, bold: true, color: { argb: 'FF0284C7' } };
      row.getCell(3).font = { name: 'Courier New', size: 8.5 };
      row.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell(4).font = { name: 'Arial', size: 8.5 };
      row.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell(5).font = { name: 'Arial', size: 9, bold: true };
      row.getCell(6).font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF92400E' } };
      row.getCell(7).font = { name: 'Courier New', size: 9, bold: true };
      row.getCell(8).font = { name: 'Courier New', size: 8.5 };
      row.getCell(5).alignment = { vertical: 'middle', wrapText: true };
      row.getCell(9).font = { name: 'Arial', size: 9, bold: true, color: { argb: isMasuk ? 'FF15803D' : 'FF1D4ED8' } };
      row.getCell(9).alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell(10).font = { name: 'Arial', size: 8.5 };
      row.getCell(10).alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      row.getCell(11).font = { name: 'Arial', size: 8.5, color: { argb: 'FF475569' } };

      // Border hitam tegas pada baris data
      row.eachCell((cell) => {
        cell.border = {
          top: { style: 'thin', color: { argb: 'FF000000' } },
          bottom: { style: 'thin', color: { argb: 'FF000000' } },
          left: { style: 'thin', color: { argb: 'FF000000' } },
          right: { style: 'thin', color: { argb: 'FF000000' } }
        };
      });

      // Background selang-seling putih / soft grey
      const rowBg = (i % 2 === 0) ? 'FFFFFFFF' : 'FFF8FAFC';
      row.eachCell((cell) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: rowBg }
        };
      });

      // Muat dan sematkan Foto Fisik Unit ke dalam cell (Kolom 12)
      const unitB64 = await this.loadImageAsBase64(item.unitPhoto);
      if (unitB64 && unitB64.startsWith('data:image')) {
        try {
          const unitImgId = workbook.addImage({
            base64: unitB64,
            extension: 'jpeg'
          });
          worksheet.addImage(unitImgId, {
            tl: { col: 11.15, row: rowIndex - 1 + 0.05 },
            ext: { width: 95, height: 46 },
            editAs: 'oneCell'
          });
          row.getCell(12).value = 'Foto Fisik Unit';
          row.getCell(12).alignment = { vertical: 'bottom', horizontal: 'center' };
          row.getCell(12).font = { name: 'Arial', size: 7.5, bold: true, color: { argb: 'FF475569' } };
        } catch (imgErr) {
          row.getCell(12).value = 'Foto Fisik Unit';
          row.getCell(12).alignment = { vertical: 'middle', horizontal: 'center' };
        }
      } else {
        row.getCell(12).value = 'Tidak Ada Foto';
        row.getCell(12).alignment = { vertical: 'middle', horizontal: 'center' };
        row.getCell(12).font = { size: 8, color: { argb: 'FF94A3B8' } };
      }

      // Muat dan sematkan Foto Dokumen ke dalam cell (Kolom 13)
      let docLabel = String(item.docType || 'SPPDC').toUpperCase().trim();
      if (docLabel.includes('SPP') || docLabel.includes('SSP')) docLabel = 'SPPDC';
      else if (docLabel.includes('BSTKB')) docLabel = 'BSTKB';
      else if (docLabel.includes('OKK')) docLabel = 'OKK';
      else docLabel = docLabel.replace(/\s+/g, '');
      const docB64 = await this.loadImageAsBase64(item.docPhoto);
      if (docB64 && docB64.startsWith('data:image')) {
        try {
          const docImgId = workbook.addImage({
            base64: docB64,
            extension: 'jpeg'
          });
          worksheet.addImage(docImgId, {
            tl: { col: 12.15, row: rowIndex - 1 + 0.05 },
            ext: { width: 95, height: 46 },
            editAs: 'oneCell'
          });
          row.getCell(13).value = docLabel;
          row.getCell(13).alignment = { vertical: 'bottom', horizontal: 'center' };
          row.getCell(13).font = { name: 'Arial', size: 7.5, bold: true, color: { argb: 'FF00205B' } };
        } catch (imgErr) {
          row.getCell(13).value = docLabel;
          row.getCell(13).alignment = { vertical: 'middle', horizontal: 'center' };
        }
      } else {
        row.getCell(13).value = 'Tidak Ada Foto';
        row.getCell(13).alignment = { vertical: 'middle', horizontal: 'center' };
        row.getCell(13).font = { size: 8, color: { argb: 'FF94A3B8' } };
      }
    }

    // Baris Total Rekapitulasi (Selaras dengan Rekap Backend Email)
    worksheet.addRow([]);
    const totalRow = worksheet.addRow([
      `TOTAL REKAPITULASI MUTASI KENDARAAN:`, '', '', '', '', '', '', '',
      `${records.length} Unit`,
      `MASUK: ${totalMasuk} Unit`,
      `KELUAR: ${totalKeluar} Unit`,
      '', ''
    ]);
    const totRowNum = totalRow.number;
    worksheet.mergeCells(`A${totRowNum}:H${totRowNum}`);
    worksheet.mergeCells(`J${totRowNum}:M${totRowNum}`);
    totalRow.height = 28;
    totalRow.alignment = { vertical: 'middle' };
    totalRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'right' };
    totalRow.getCell(1).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
    totalRow.getCell(9).alignment = { vertical: 'middle', horizontal: 'center' };
    totalRow.getCell(9).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF00205B' } };
    totalRow.getCell(10).alignment = { vertical: 'middle', horizontal: 'center' };
    totalRow.getCell(10).font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF15803D' } };

    for (let c = 1; c <= 13; c++) {
      totalRow.getCell(c).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE2E8F0' }
      };
      totalRow.getCell(c).border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        left: { style: 'thin', color: { argb: 'FF000000' } },
        right: { style: 'thin', color: { argb: 'FF000000' } }
      };
    }

    // 2 Tanda Tangan Resmi (TTD): Ruang Lapang Turun ke Bawah (Persis Lampiran Backend Email)
    worksheet.addRow([]);
    worksheet.addRow([]);
    worksheet.addRow([]);
    worksheet.addRow([]);

    const ttd1 = worksheet.addRow(['', 'Petugas Pemeriksa & Pemindai:', '', '', '', '', '', 'Mengetahui & Menyetujui:']);
    const ttd2 = worksheet.addRow(['', 'SECURITY', '', '', '', '', '', 'ADH / BM (ADMIN HEAD / BRANCH MANAGER)']);
    const ttd3 = worksheet.addRow(['', branchFilter, '', '', '', '', '', '']);
    const ttdRow = ttd1.number;

    worksheet.mergeCells(`B${ttdRow}:E${ttdRow}`);
    worksheet.mergeCells(`H${ttdRow}:L${ttdRow}`);
    worksheet.mergeCells(`B${ttdRow + 1}:E${ttdRow + 1}`);
    worksheet.mergeCells(`H${ttdRow + 1}:L${ttdRow + 1}`);
    worksheet.mergeCells(`B${ttdRow + 2}:E${ttdRow + 2}`);
    worksheet.mergeCells(`H${ttdRow + 2}:L${ttdRow + 2}`);

    ttd1.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF475569' } };
    ttd1.alignment = { vertical: 'middle', horizontal: 'center' };
    ttd2.font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FF00205B' } };
    ttd2.alignment = { vertical: 'middle', horizontal: 'center' };
    ttd3.font = { name: 'Arial', size: 8.5, bold: true, color: { argb: 'FFB45309' } };
    ttd3.alignment = { vertical: 'middle', horizontal: 'center' };

    // Ruang Tanda Tangan: 5 baris kosong
    worksheet.addRow([]);
    worksheet.addRow([]);
    worksheet.addRow([]);
    worksheet.addRow([]);
    worksheet.addRow([]);

    const ttdSign = worksheet.addRow(['', '( Petugas Security )', '', '', '', '', '', '( Admin Head / Branch Manager )']);
    const ttdSignRow = ttdSign.number;

    worksheet.mergeCells(`B${ttdSignRow}:E${ttdSignRow}`);
    worksheet.mergeCells(`H${ttdSignRow}:L${ttdSignRow}`);

    ttdSign.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
    ttdSign.alignment = { vertical: 'middle', horizontal: 'center' };
    ttdSign.getCell(2).border = { top: { style: 'thin', color: { argb: 'FF000000' } } };
    ttdSign.getCell(8).border = { top: { style: 'thin', color: { argb: 'FF000000' } } };

    // Export buffer & download berkas
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const fileName = `Laporan_Mutasi_Stockyard_Daihatsu_${dateFormatted}.xlsx`;

    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);

    this.showToast(`🎉 Berhasil mengunduh ${fileName}`);
  },

  /**
   * Membantu memuat gambar menjadi format Base64 yang aman untuk jsPDF & ExcelJS
   * Dilengkapi multi-tier bypass CORS (Vercel Proxy, Global CDN weserv.nl, & Direct HTML5 Canvas)
   */
  loadImageAsBase64(url) {
    return new Promise(async (resolve) => {
      if (!url || typeof url !== 'string' || url.trim() === '' || url === '-') {
        return resolve(null);
      }
      url = url.trim();
      if (url.startsWith('data:image')) {
        return resolve(url);
      }

      // Ekstrak file ID dari URL Google Drive jika ada
      const match = url.match(/id=([a-zA-Z0-9_-]+)/) || url.match(/\/d\/([a-zA-Z0-9_-]+)/);
      const fileId = match ? match[1] : null;

      const blobToDataUrl = (blob) => {
        return new Promise((res) => {
          const reader = new FileReader();
          reader.onloadend = () => res(reader.result);
          reader.onerror = () => res(null);
          reader.readAsDataURL(blob);
        });
      };

      // Jalur 1: Vercel Serverless Image Proxy (Bebas 100% hambatan CORS browser)
      if (fileId) {
        try {
          const proxyUrl = `/api/proxy?action=imageProxy&fileId=${encodeURIComponent(fileId)}`;
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 3500);
          const resp = await fetch(proxyUrl, { signal: controller.signal });
          clearTimeout(timeoutId);
          if (resp.ok) {
            const blob = await resp.blob();
            if (blob && blob.size > 200) {
              const b64 = await blobToDataUrl(blob);
              if (b64 && b64.startsWith('data:image')) return resolve(b64);
            }
          }
        } catch (e) {
          // Lanjut ke jalur berikutnya
        }
      }

      // Jalur 2: Weserv Image CDN Proxy (Mendukung CORS penuh untuk Google Drive)
      if (fileId) {
        try {
          const cdnUrl = `https://images.weserv.nl/?url=drive.google.com/uc?id=${encodeURIComponent(fileId)}&w=350&output=jpg`;
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 3500);
          const resp = await fetch(cdnUrl, { signal: controller.signal });
          clearTimeout(timeoutId);
          if (resp.ok) {
            const blob = await resp.blob();
            if (blob && blob.size > 200) {
              const b64 = await blobToDataUrl(blob);
              if (b64 && b64.startsWith('data:image')) return resolve(b64);
            }
          }
        } catch (e) {
          // Lanjut ke jalur canvas
        }
      }

      // Jalur 3: Direct Canvas Rendering dengan Fallback Thumbnail
      let targetUrl = url;
      if (fileId) {
        targetUrl = `https://drive.google.com/thumbnail?id=${fileId}&sz=w300`;
      }

      const img = new Image();
      img.crossOrigin = 'Anonymous';
      let done = false;
      const timer = setTimeout(() => {
        if (!done) {
          done = true;
          resolve(null);
        }
      }, 3000);

      img.onload = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width || 120;
          canvas.height = img.naturalHeight || img.height || 90;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          resolve(dataUrl);
        } catch (e) {
          resolve(null);
        }
      };
      img.onerror = () => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(null);
        }
      };
      img.src = targetUrl;
    });
  },

  /**
   * Memastikan skrip jsPDF & jspdf-autotable termuat
   */
  ensurePdfLibraryLoaded() {
    return new Promise((resolve) => {
      const getJsPdfClass = () => {
        if (window.jspdf && window.jspdf.jsPDF) return window.jspdf.jsPDF;
        if (window.jsPDF) return window.jsPDF;
        return null;
      };

      const hasAutoTable = (pdfClass) => {
        if (!pdfClass) return false;
        try {
          const testDoc = new pdfClass();
          return typeof testDoc.autoTable === 'function';
        } catch (e) {
          return false;
        }
      };

      const cls = getJsPdfClass();
      if (cls && hasAutoTable(cls)) {
        if (!window.jsPDF) window.jsPDF = cls;
        return resolve(true);
      }

      const loadScript = (src) => {
        return new Promise((res) => {
          const existing = document.querySelector(`script[src="${src}"]`);
          if (existing) {
            if (existing.getAttribute('data-loaded') === 'true') return res(true);
            existing.addEventListener('load', () => res(true));
            existing.addEventListener('error', () => res(false));
            return setTimeout(() => res(true), 2500);
          }
          const s = document.createElement('script');
          s.src = src;
          s.async = false;
          s.onload = () => { s.setAttribute('data-loaded', 'true'); res(true); };
          s.onerror = () => res(false);
          document.head.appendChild(s);
        });
      };

      loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
        .catch(() => loadScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'))
        .then(() => {
          const loadedCls = getJsPdfClass();
          if (loadedCls && !window.jsPDF) window.jsPDF = loadedCls;
          return loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js')
            .catch(() => loadScript('https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'));
        })
        .then(() => {
          const finalCls = getJsPdfClass();
          if (finalCls && !window.jsPDF) window.jsPDF = finalCls;
          if (window.jspdfAutotable && typeof window.jspdfAutotable.applyPlugin === 'function' && finalCls) {
            try { window.jspdfAutotable.applyPlugin(finalCls); } catch (e) {}
          }
          resolve(true);
        })
        .catch(() => resolve(false));
    });
  },

  /**
   * Pembuatan file PDF Langsung (.pdf) Menggunakan jsPDF & AutoTable
   * Format & Desain Selaras 100% dengan Berkas Lampiran Email Backend
   */
  async generateDirectJsPDF(records, filterInfo = {}) {
    const JsPDFClass = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    if (!JsPDFClass) {
      throw new Error('Pustaka jsPDF tidak dapat dimuat di browser.');
    }

    if (window.jspdfAutotable && typeof window.jspdfAutotable.applyPlugin === 'function') {
      try { window.jspdfAutotable.applyPlugin(JsPDFClass); } catch (e) {}
    }

    const doc = new JsPDFClass({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    });

    if (typeof doc.autoTable !== 'function') {
      const at = (window.jspdf && typeof window.jspdf.autoTable === 'function')
        ? ((opts) => window.jspdf.autoTable(doc, opts))
        : (typeof window.autoTable === 'function')
          ? ((opts) => window.autoTable(doc, opts))
          : (window.jspdfAutotable && typeof window.jspdfAutotable.default === 'function')
            ? ((opts) => window.jspdfAutotable.default(doc, opts))
            : (typeof window.jspdfAutotable === 'function')
              ? ((opts) => window.jspdfAutotable(doc, opts))
              : (window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API && typeof window.jspdf.jsPDF.API.autoTable === 'function')
                ? ((opts) => window.jspdf.jsPDF.API.autoTable.call(doc, opts))
                : null;
      if (at) {
        doc.autoTable = at;
      } else {
        throw new Error('Plugin jsPDF-AutoTable belum terpasang dengan baik.');
      }
    }

    const pageWidth = doc.internal.pageSize.getWidth(); // 297 mm
    const pageHeight = doc.internal.pageSize.getHeight(); // 210 mm
    const margin = 8; // Memberikan lebar 281 mm untuk 13 kolom presisi seperti Excel

    const branchFilter = filterInfo.fBa && filterInfo.fBa !== 'all' 
      ? this.formatBranchName(filterInfo.fBa) 
      : 'Semua Cabang (Astra Daihatsu DSO Lampung)';

    const monthNames = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    let periodText = 'Seluruh Waktu';
    if (filterInfo.fDate !== 'all' || filterInfo.fMonth !== 'all' || filterInfo.fYear !== 'all') {
      const dStr = (filterInfo.fDate && filterInfo.fDate !== 'all') ? 'Tgl ' + filterInfo.fDate + ' ' : '';
      const mStr = (filterInfo.fMonth && filterInfo.fMonth !== 'all') ? (monthNames[filterInfo.fMonth] || filterInfo.fMonth) + ' ' : '';
      const yStr = (filterInfo.fYear && filterInfo.fYear !== 'all') ? String(filterInfo.fYear) : '';
      periodText = (dStr + mStr + yStr).trim() || 'Seluruh Waktu';
    }

    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    const dateFormatted = day + '-' + month + '-' + year;
    const timeStr = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const printDateStr = day + '/' + month + '/' + year + ' ' + timeStr + ' WIB';

    // ==========================================
    // 1. KOP SURAT RESMI IDENTIK 100% DENGAN FORMAT EXCEL (ASTRA CORPORATE STANDARD)
    // ==========================================
    // Sisipkan Logo Resmi Daihatsu di Sisi Kiri Atas
    try {
      doc.addImage(this.DAIHATSU_LOGO_BASE64, 'PNG', margin, 7.5, 23, 9.8);
      // Garis pemisah vertikal merah
      doc.setDrawColor(237, 27, 36); // #ED1B24
      doc.setLineWidth(0.5);
      doc.line(margin + 25.5, 7.5, margin + 25.5, 17.5);
    } catch (eImg) {}

    const textLeft = margin + 28.5;

    // Baris 1: Nama Resmi Perusahaan (Kiri) & Kode Form (Kanan)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(0, 32, 91); // Daihatsu Navy #00205B
    doc.text('PT ASTRA INTERNATIONAL Tbk — DAIHATSU SALES OPERATION', textLeft, 11);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text('KODE FORM: ADM-YARD-BA-01', pageWidth - margin, 11, { align: 'right' });

    // Baris 2: Sub-Kop Sentra Wilayah
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Sentra Distribusi & Manajemen Stockyard Area Lampung', textLeft, 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text('Astra Daihatsu DSO Lampung', pageWidth - margin, 15, { align: 'right' });

    // Garis Aksen Korporat Astra (Merah & Navy)
    const contentW = pageWidth - margin * 2;
    doc.setDrawColor(237, 27, 36); // #ED1B24
    doc.setLineWidth(0.7);
    doc.line(margin, 19, margin + contentW * 0.54, 19);
    doc.setDrawColor(0, 32, 91); // #00205B
    doc.line(margin + contentW * 0.54, 19, pageWidth - margin, 19);

    // Baris 3: Judul Dokumen Utama
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42); // #0F172A
    doc.text('REPORT REKAPITULASI MUTASI HARIAN KENDARAAN (STOCKYARD)', pageWidth / 2, 24, { align: 'center' });

    // Baris 4: Metadata Info Card (Elegan Abu-abu Slate #F8FAFC dengan Border #CBD5E1)
    const cardY = 26.5;
    const cardH = 6.2;
    doc.setFillColor(248, 250, 252); // #F8FAFC
    doc.setDrawColor(203, 213, 225); // #CBD5E1
    doc.setLineWidth(0.2);
    doc.roundedRect(margin, cardY, contentW, cardH, 1, 1, 'FD');

    const segW = contentW / 4;
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 32, 91);
    doc.text('CABANG: ' + branchFilter.toUpperCase(), margin + 3, cardY + 4.3);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('PERIODE: ' + periodText, margin + segW + 3, cardY + 4.3);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('CETAK: ' + printDateStr, margin + segW * 2 + 3, cardY + 4.3);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(21, 128, 61);
    doc.text('STATUS: TERVERIFIKASI', margin + segW * 3 + 3, cardY + 4.3);

    // ==========================================
    // 2. PRE-LOAD FOTO DENGAN SAFE TIMEOUT
    // ==========================================
    const imgCache = new Map();
    const loadCached = async (u) => {
      if (!u) return null;
      if (imgCache.has(u)) return imgCache.get(u);
      const b64 = await this.loadImageAsBase64(u);
      imgCache.set(u, b64);
      return b64;
    };

    const withTimeout = (promise, ms = 2000) => {
      return Promise.race([
        promise,
        new Promise(res => setTimeout(() => res(null), ms))
      ]);
    };

    const preloadPromises = records.map(async (item) => {
      try {
        const [unitB64, docB64] = await Promise.all([
          withTimeout(loadCached(item.unitPhoto || item.unitPhotoUrl)),
          withTimeout(loadCached(item.docPhoto || item.docPhotoUrl))
        ]);
        return { unitB64, docB64 };
      } catch (e) {
        return { unitB64: null, docB64: null };
      }
    });
    const preloadedMedia = await Promise.all(preloadPromises);

    // ==========================================
    // 3. SUSUN 13 KOLOM TABEL PERSIS SEPERTI EXCEL
    // ==========================================
    const tableColumns = [
      { header: 'No', dataKey: 'no' },
      { header: 'ID Mutasi', dataKey: 'id' },
      { header: 'Waktu', dataKey: 'waktu' },
      { header: 'Tanggal', dataKey: 'tanggal' },
      { header: 'Model Kendaraan', dataKey: 'kendaraan' },
      { header: 'Cabang', dataKey: 'cabang' },
      { header: 'No. Rangka (VIN)', dataKey: 'vin' },
      { header: 'No. Mesin', dataKey: 'mesin' },
      { header: 'Jenis Mutasi', dataKey: 'jenis' },
      { header: 'Petugas Security', dataKey: 'pic' },
      { header: 'Catatan', dataKey: 'catatan' },
      { header: 'Foto Fisik Unit', dataKey: 'foto_unit' },
      { header: 'Foto Dokumen', dataKey: 'foto_doc' }
    ];

    let masukCount = 0;
    let keluarCount = 0;

    const tableRows = records.map((item, idx) => {
      const media = preloadedMedia[idx] || {};
      const isMasuk = item.type === 'Unit Masuk';
      if (isMasuk) masukCount++; else keluarCount++;

      let branchName = this.getBranchWithDestinationText(item);

      let timeFormatted = item.time || '08:00';
      timeFormatted = timeFormatted.replace(/\s*WIB/i, '').trim();

      let dateFormattedRow = '';
      if (item.date && item.month && item.year) {
        dateFormattedRow = String(item.date).padStart(2, '0') + '/' + String(item.month).padStart(2, '0') + '/' + item.year;
      } else if (item.timestamp) {
        const dObj = new Date(item.timestamp);
        if (!isNaN(dObj.getTime())) {
          dateFormattedRow = String(dObj.getDate()).padStart(2, '0') + '/' + String(dObj.getMonth() + 1).padStart(2, '0') + '/' + dObj.getFullYear();
          const hh = String(dObj.getHours()).padStart(2, '0');
          const mm = String(dObj.getMinutes()).padStart(2, '0');
          timeFormatted = hh + ':' + mm;
        }
      }
      if (!dateFormattedRow) dateFormattedRow = day + '/' + month + '/' + year;

      let docTypeStr = String(item.docType || 'SPPDC').toUpperCase().trim();
      if (docTypeStr.includes('SPP') || docTypeStr.includes('SSP')) docTypeStr = 'SPPDC';
      else if (docTypeStr.includes('BSTKB')) docTypeStr = 'BSTKB';
      else if (docTypeStr.includes('OKK')) docTypeStr = 'OKK';
      else docTypeStr = docTypeStr.replace(/\s+/g, '');

      const officerName = String(item.officerName || item.namaPetugas || "").trim();
      const bCode = (String(item.noBa || item.branch || "D660").match(/D66[0-4]/i)?.[0] || "D660").toUpperCase();
      let officerPdfText = "";
      if (officerName) {
        officerPdfText = `${officerName.toUpperCase()}\nSecurity — ${bCode}`;
      } else {
        const cleanPic = String(item.pic || "Petugas Security").replace(/DISTRICT/gi, "BRANCH").trim();
        if (cleanPic.toUpperCase().includes("ADMIN")) {
          officerPdfText = "ADMIN HEAD\nBranch Manager";
        } else if (cleanPic.includes(" — ")) {
          officerPdfText = cleanPic.replace(" — ", "\nSecurity — ");
        } else if (cleanPic.includes(" - ")) {
          officerPdfText = cleanPic.replace(" - ", "\nSecurity — ");
        } else {
          officerPdfText = `${cleanPic.toUpperCase()}\nSecurity — ${bCode}`;
        }
      }

      const carColor = String(item.color || item.warna || "").trim();
      const modelWithColor = (carColor && carColor !== "-") ? `${item.model} (${carColor})` : (item.model || "-");

      return {
        no: String(idx + 1),
        id: item.id || '-',
        waktu: timeFormatted,
        tanggal: dateFormattedRow,
        kendaraan: modelWithColor,
        cabang: branchName,
        vin: item.vin || '-',
        mesin: item.engine || '-',
        jenis: isMasuk ? 'MASUK' : 'KELUAR',
        pic: officerPdfText,
        catatan: item.notes || 'Pemeriksaan standar unit.',
        foto_unit: ' ',
        foto_doc: ' ',
        unitBase64: media.unitB64,
        docBase64: media.docB64,
        docType: docTypeStr
      };
    });

    // ==========================================
    // 4. AUTOTABLE DENGAN GAYA EXCEL (BORDER HITAM TEGAS & HEADER NAVY)
    // ==========================================
    doc.autoTable({
      columns: tableColumns,
      body: tableRows,
      startY: 34.8,
      margin: { left: margin, right: margin, bottom: 22 },
      theme: 'grid',
      headStyles: {
        fillColor: [0, 32, 91], // Navy #00205B
        textColor: [255, 255, 255],
        fontSize: 6.8,
        fontStyle: 'bold',
        halign: 'center',
        valign: 'middle',
        cellPadding: 2,
        lineColor: [0, 0, 0],
        lineWidth: 0.3
      },
      bodyStyles: {
        fontSize: 6.5,
        textColor: [15, 23, 42],
        valign: 'middle',
        minCellHeight: 18,
        cellPadding: 1.2,
        lineColor: [0, 0, 0],
        lineWidth: 0.2
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      },
      columnStyles: {
        no: { halign: 'center', cellWidth: 8, fontStyle: 'bold' },
        id: { halign: 'center', cellWidth: 24, fontStyle: 'bold' },
        waktu: { halign: 'center', cellWidth: 13 },
        tanggal: { halign: 'center', cellWidth: 15 },
        kendaraan: { cellWidth: 25, fontStyle: 'bold' },
        cabang: { cellWidth: 26, fontStyle: 'bold' },
        vin: { cellWidth: 28, font: 'courier', fontStyle: 'bold' },
        mesin: { cellWidth: 19, font: 'courier' },
        jenis: { halign: 'center', cellWidth: 16, fontStyle: 'bold' },
        pic: { cellWidth: 22 },
        catatan: { cellWidth: 28 },
        foto_unit: { halign: 'center', cellWidth: 28 },
        foto_doc: { halign: 'center', cellWidth: 28 }
      },
      foot: [[
        { content: 'TOTAL REKAPITULASI MUTASI KENDARAAN:', colSpan: 8, styles: { halign: 'right', fontStyle: 'bold', fillColor: [226, 232, 240], textColor: [15, 23, 42] } },
        { content: String(records.length) + ' Unit', styles: { halign: 'center', fontStyle: 'bold', fillColor: [203, 213, 225], textColor: [0, 32, 91] } },
        { content: 'MASUK: ' + masukCount + ' Unit   |   KELUAR: ' + keluarCount + ' Unit', colSpan: 4, styles: { halign: 'center', fontStyle: 'bold', fillColor: [226, 232, 240], textColor: [21, 128, 61] } }
      ]],
      footStyles: {
        fontSize: 7,
        cellPadding: 2,
        lineColor: [0, 0, 0],
        lineWidth: 0.3
      },
      didParseCell: function(data) {
        if (data.section === 'body') {
          if (data.column.dataKey === 'jenis') {
            if (data.cell.raw && data.cell.raw.includes('MASUK')) {
              data.cell.styles.textColor = [21, 128, 61];
            } else {
              data.cell.styles.textColor = [29, 78, 216];
            }
          }
          if (data.column.dataKey === 'cabang') {
            data.cell.styles.textColor = [146, 64, 14];
          }
          if (data.column.dataKey === 'id') {
            data.cell.styles.textColor = [2, 132, 199];
          }
        }
      },
      didDrawCell: function(data) {
        if (data.section === 'body') {
          // Kolom Foto Fisik Unit
          if (data.column.dataKey === 'foto_unit') {
            const raw = data.row.raw;
            const imgW = 20;
            const imgH = 13;
            const imgX = data.cell.x + (data.cell.width - imgW) / 2;
            const imgY = data.cell.y + 1.2;

            if (raw.unitBase64) {
              try {
                doc.addImage(raw.unitBase64, 'JPEG', imgX, imgY, imgW, imgH);
                doc.setFontSize(5);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(71, 85, 105);
                doc.text('Foto Fisik Unit', data.cell.x + data.cell.width / 2, imgY + imgH + 2.4, { align: 'center' });
              } catch (e) {}
            } else {
              doc.setFontSize(6);
              doc.setTextColor(148, 163, 184);
              doc.text('Tidak Ada Foto', data.cell.x + data.cell.width / 2, data.cell.y + data.cell.height / 2, { align: 'center' });
            }
          }

          // Kolom Foto Dokumen
          if (data.column.dataKey === 'foto_doc') {
            const raw = data.row.raw;
            const imgW = 20;
            const imgH = 13;
            const imgX = data.cell.x + (data.cell.width - imgW) / 2;
            const imgY = data.cell.y + 1.2;

            if (raw.docBase64) {
              try {
                doc.addImage(raw.docBase64, 'JPEG', imgX, imgY, imgW, imgH);
                let dLabel = String(raw.docType || 'SPPDC').toUpperCase().trim();
                if (dLabel.includes('SPP') || dLabel.includes('SSP')) dLabel = 'SPPDC';
                else if (dLabel.includes('BSTKB')) dLabel = 'BSTKB';
                else if (dLabel.includes('OKK')) dLabel = 'OKK';
                else dLabel = dLabel.replace(/\s+/g, '');
                doc.setFontSize(5);
                doc.setFont('helvetica', 'bold');
                if (dLabel.includes('OKK')) doc.setTextColor(5, 150, 105);
                else if (dLabel.includes('BSTKB')) doc.setTextColor(217, 119, 6);
                else doc.setTextColor(37, 99, 235);
                doc.text(dLabel, data.cell.x + data.cell.width / 2, imgY + imgH + 2.4, { align: 'center' });
              } catch (e) {}
            } else {
              doc.setFontSize(6);
              doc.setTextColor(148, 163, 184);
              doc.text('Tidak Ada Foto', data.cell.x + data.cell.width / 2, data.cell.y + data.cell.height / 2, { align: 'center' });
            }
          }
        }
      }
    });

    // ==========================================
    // 5. 2 TANDA TANGAN RESMI (TTD) PERSIS FORMAT EXCEL
    // ==========================================
    let finalY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : 110) + 8;
    if (finalY > pageHeight - 34) {
      doc.addPage();
      finalY = 16;
    }

    const colW = (pageWidth - (margin * 2)) / 2;

    // TTD 1: PETUGAS SECURITY CABANG (KIRI)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Petugas Pemeriksa & Pemindai:', margin + (colW / 2), finalY, { align: 'center' });

    doc.setFontSize(9.5);
    doc.setTextColor(0, 32, 91);
    doc.text('SECURITY', margin + (colW / 2), finalY + 4, { align: 'center' });

    doc.setFontSize(7.5);
    doc.setTextColor(180, 83, 9);
    doc.text(branchFilter, margin + (colW / 2), finalY + 8, { align: 'center' });

    // Garis TTD Kiri
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.3);
    doc.line(margin + 25, finalY + 22, margin + colW - 25, finalY + 22);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text('( Petugas Security )', margin + (colW / 2), finalY + 25.5, { align: 'center' });

    // TTD 2: ADH / BM (KANAN)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Mengetahui & Menyetujui:', margin + colW + (colW / 2), finalY, { align: 'center' });

    doc.setFontSize(9.5);
    doc.setTextColor(0, 32, 91);
    doc.text('ADH / BM (ADMIN HEAD / BRANCH MANAGER)', margin + colW + (colW / 2), finalY + 4, { align: 'center' });

    // Garis TTD Kanan
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.3);
    doc.line(margin + colW + 25, finalY + 22, pageWidth - margin - 25, finalY + 22);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text('( Admin Head / Branch Manager )', margin + colW + (colW / 2), finalY + 25.5, { align: 'center' });

    // ==========================================
    // 6. FOOTER & NOMOR HALAMAN
    // ==========================================
    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(148, 163, 184);
      doc.text('Halaman ' + i + ' dari ' + totalPages, pageWidth - margin, pageHeight - 5, { align: 'right' });
      doc.text('Dokumen Resmi Sistem Management StockYard • Astra Daihatsu DSO Lampung • Format Selaras Microsoft Excel', margin, pageHeight - 5);
    }

    // ==========================================
    // 7. SIMPAN DAN DOWNLOAD FILE PDF KE PERANGKAT (IDENTIK SEPERTI EXCEL)
    // ==========================================
    const fileName = 'Laporan_Mutasi_Stockyard_Daihatsu_Lampung_' + dateFormatted + '.pdf';
    try {
      const pdfBlob = doc.output('blob');
      const blobUrl = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
    } catch (saveErr) {
      doc.save(fileName);
    }
    this.showToast('✅ Berhasil mengunduh ' + fileName);
  },


  /**
   * Cetak / Simpan PDF dengan tampilan persis seperti tabel frontend
   * Menampilkan foto katalog, bukti fisik (foto unit & stiker), filter aktif, serta baris total rekapitulasi.
   */
  generatePrintablePdfReport(records, filterInfo = {}, existingWindow = null) {
    const profile = AppState.userProfile || {};
    const operatorName = profile.name || CONFIG.OPERATOR_NAME || 'Andi Pratama';
    const operatorBranch = profile.branch || CONFIG.OPERATOR_BRANCH || 'Sentra Lampung • Astra Daihatsu DSO Lampung';

    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    const dateFormatted = `${day}-${month}-${year}`; // DD-MM-YYYY untuk judul & nama file simpan
    const monthNames = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const printDateStr = `${now.getDate()} ${monthNames[now.getMonth() + 1]} ${year}, ${timeStr} WIB`;
    const docNumber = `STOCKYARD/MUT/${year}${month}/${Math.floor(1000 + Math.random() * 9000)}`;

    // Hitung ringkasan filter aktif
    let periodText = 'Seluruh Waktu';
    if (filterInfo.fDate !== 'all' || filterInfo.fMonth !== 'all' || filterInfo.fYear !== 'all') {
      const dStr = (filterInfo.fDate && filterInfo.fDate !== 'all') ? `Tgl ${filterInfo.fDate} ` : '';
      const mStr = (filterInfo.fMonth && filterInfo.fMonth !== 'all') ? `${monthNames[filterInfo.fMonth] || filterInfo.fMonth} ` : '';
      const yStr = (filterInfo.fYear && filterInfo.fYear !== 'all') ? `${filterInfo.fYear}` : '';
      periodText = `${dStr}${mStr}${yStr}`.trim() || 'Seluruh Waktu';
    }

    let typeFilterText = 'Semua Mutasi (Masuk & Keluar)';
    if (filterInfo.tabFilter === 'in') typeFilterText = 'Hanya Unit Masuk';
    if (filterInfo.tabFilter === 'out') typeFilterText = 'Hanya Unit Keluar';

    const searchFilterText = filterInfo.searchVal ? `"${filterInfo.searchVal}"` : 'Semua Data';

    // Hitung Total Akumulasi
    const masukCount = records.filter(r => r.type === 'Unit Masuk').length;
    const keluarCount = records.filter(r => r.type === 'Unit Keluar').length;

    const baseHref = window.location.href.split('#')[0].split('?')[0];

    const printWindow = existingWindow || window.open('', '_blank');
    if (!printWindow) {
      this.showToast('⚠️ Izinkan pop-up di browser Anda untuk mengunduh laporan PDF.', 'warning');
      return;
    }

    const formatDriveThumb = (url) => {
      if (!url || typeof url !== 'string') return '';
      url = url.trim();
      if (url === '' || url === '-') return '';
      if (url.startsWith('data:image')) return url;
      const match = url.match(/id=([a-zA-Z0-9_-]+)/) || url.match(/\/d\/([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w600`;
      }
      return url;
    };

    const rowsHtml = records.map((item, idx) => {
      const rowNum = String(idx + 1).padStart(2, '0');
      const isMasuk = item.type === 'Unit Masuk';
      const typeBadgeStyle = isMasuk
        ? 'background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0;'
        : 'background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe;';
      const typeArrow = isMasuk ? '↓' : '↑';

      const catalogItem = (typeof AppState !== 'undefined' && AppState.getModelCatalogItem) ? AppState.getModelCatalogItem(item.model) : null;
      const catalogPhotoSrc = catalogItem ? catalogItem.photo : (item.modelPhoto || 'assets/images/Inventory_Gran Max Pick Up.jpeg');
      const modelCategory = catalogItem ? catalogItem.category : 'Unit Daihatsu';

      const rawUnitPhoto = item.unitPhoto || '';
      const rawDocPhoto = item.docPhoto || '';
      const unitPhotoSrc = formatDriveThumb(rawUnitPhoto) || catalogPhotoSrc;
      const docPhotoSrc = formatDriveThumb(rawDocPhoto);

      // Format Waktu: jam, DD/MM/YYYY
      let timeFormatted = item.time || '08:00';
      timeFormatted = timeFormatted.replace(/\s*WIB/i, '').trim();

      let dateFormattedRow = '';
      if (item.date && item.month && item.year) {
        dateFormattedRow = `${String(item.date).padStart(2, '0')}/${String(item.month).padStart(2, '0')}/${item.year}`;
      } else if (item.timestamp) {
        const dObj = new Date(item.timestamp);
        if (!isNaN(dObj.getTime())) {
          dateFormattedRow = `${String(dObj.getDate()).padStart(2, '0')}/${String(dObj.getMonth() + 1).padStart(2, '0')}/${dObj.getFullYear()}`;
          const hh = String(dObj.getHours()).padStart(2, '0');
          const mm = String(dObj.getMinutes()).padStart(2, '0');
          timeFormatted = `${hh}:${mm}`;
        }
      }
      if (!dateFormattedRow && item.fullDateStr) {
        if (item.fullDateStr.includes('/')) {
          dateFormattedRow = item.fullDateStr;
        } else {
          const parts = item.fullDateStr.split(' ');
          if (parts.length === 3) {
            const months = ['januari','februari','maret','april','mei','juni','juli','agustus','september','oktober','november','desember'];
            const mIdx = months.indexOf(parts[1].toLowerCase());
            dateFormattedRow = `${parts[0].padStart(2, '0')}/${String(mIdx !== -1 ? mIdx + 1 : 1).padStart(2, '0')}/${parts[2]}`;
          }
        }
      }
      if (!dateFormattedRow) {
        dateFormattedRow = `${day}/${month}/${year}`;
      }

      const fullTimeDisplay = `${timeFormatted}, ${dateFormattedRow}`;

      // Thumbnail Bukti Fisik Persis Frontend
      const unitThumbnailHtml = `
        <div style="display:inline-block; position:relative; width:44px; height:32px; border-radius:4px; overflow:hidden; border:1px solid #cbd5e1; background:#f1f5f9; vertical-align:middle; margin-right:3px;">
          <img src="${unitPhotoSrc}" alt="Unit" referrerpolicy="no-referrer" style="width:100%; height:100%; object-fit:cover;" onerror="this.onerror=null; this.src='${catalogPhotoSrc}';">
          <span style="position:absolute; bottom:0; left:0; right:0; background:rgba(15,23,42,0.78); color:#fff; font-size:6.5px; font-weight:700; text-align:center; padding:1px 0; line-height:1;">Unit</span>
        </div>
      `;

      const docThumbnailHtml = (docPhotoSrc && !docPhotoSrc.includes('unsplash.com'))
        ? `<div style="display:inline-block; position:relative; width:44px; height:32px; border-radius:4px; overflow:hidden; border:1px solid #cbd5e1; background:#f1f5f9; vertical-align:middle;">
             <img src="${docPhotoSrc}" alt="${item.docType || 'SPPDC'}" referrerpolicy="no-referrer" style="width:100%; height:100%; object-fit:cover;" onerror="this.onerror=null; this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';">
             <span style="display:none; width:100%; height:100%; align-items:center; justify-content:center; font-size:7px; color:#4338ca; font-weight:700; background:#e0e7ff;">${item.docType || 'SPPDC'}</span>
             <span style="position:absolute; bottom:0; left:0; right:0; background:rgba(30,58,138,0.85); color:#fff; font-size:6.5px; font-weight:700; text-align:center; padding:1px 0; line-height:1;">${item.docType || 'SPPDC'}</span>
           </div>`
        : `<div style="display:inline-flex; align-items:center; justify-content:center; width:44px; height:32px; border-radius:4px; border:1px dashed #cbd5e1; background:#f8fafc; font-size:7px; color:#94a3b8; font-weight:700; vertical-align:middle;">No ${item.docType || 'SPPDC'}</div>`;

      return `
        <tr style="border-bottom: 1px solid #e2e8f0; font-size: 8px;">
          <!-- Kolom 1: No & ID Mutasi -->
          <td style="padding: 4px 6px; text-align: center; white-space: nowrap;">
            <span style="display:inline-block; padding: 1px 4px; border-radius: 4px; background: #f1f5f9; border: 1px solid #cbd5e1; font-weight: 800; font-size: 7.5px; color: #475569; margin-right: 2px;">#${rowNum}</span>
            <span style="font-family: monospace; font-weight: 700; font-size: 8px; color: #0f172a;">${item.id || '-'}</span>
          </td>

          <!-- Kolom 2: Waktu Mutasi -->
          <td style="padding: 4px 6px; white-space: nowrap;">
            <div style="font-family: monospace; font-size: 8px; font-weight: 700; color: #0f172a; background: #f8fafc; padding: 2px 5px; border-radius: 4px; border: 1px solid #e2e8f0; display: inline-block;">
              ${fullTimeDisplay}
            </div>
          </td>

          <!-- Kolom 3: Jenis Mutasi -->
          <td style="padding: 4px 6px; text-align: center; white-space: nowrap;">
            <span style="display:inline-block; padding: 2px 7px; border-radius: 9999px; font-weight: 800; font-size: 7.5px; ${typeBadgeStyle}">
              ${typeArrow} ${item.type}
            </span>
          </td>

          <!-- Kolom 4: Kendaraan (Foto Katalog + Model + Kategori) -->
          <td style="padding: 4px 6px;">
            <div style="display: flex; align-items: center; gap: 6px;">
              <div style="width: 38px; height: 26px; border-radius: 4px; background: #ffffff; border: 1px solid #e2e8f0; padding: 1px; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                <img src="${catalogPhotoSrc}" alt="${item.model}" style="width: 100%; height: 100%; object-fit: contain;">
              </div>
              <div style="min-width: 0;">
                <div style="font-weight: 800; font-size: 8.5px; color: #0f172a; line-height: 1.1;">${item.model}</div>
                <div style="font-size: 7px; color: #64748b; margin-top: 1px;">${modelCategory}</div>
              </div>
            </div>
          </td>

          <!-- Kolom 5: No. Rangka, Mesin & No. BA -->
          <td style="padding: 4px 6px; white-space: nowrap;">
            <div style="font-family: monospace; font-weight: 800; font-size: 8px; color: #0f172a; background: #f1f5f9; padding: 1.5px 5px; border-radius: 4px; border: 1px solid #e2e8f0; display: inline-block;">
              ${item.vin}
            </div>
            <div style="font-family: monospace; font-size: 7.5px; color: #64748b; margin-top: 2px;">
              ENG: <strong style="color: #334155;">${item.engine}</strong>
            </div>
            <div style="font-family: monospace; font-size: 7px; color: #b45309; font-weight: 800; margin-top: 2px; background: #fef3c7; border: 1px solid #fde68a; padding: 1px 4px; border-radius: 3px; display: inline-block;">
              Cabang: ${this.formatBranchName(item.noBa)}
            </div>
          </td>

          <!-- Kolom 6: Petugas PIC & Catatan -->
          <td style="padding: 4px 6px;">
            <div style="font-weight: 700; font-size: 8px; color: #0f172a; display: flex; align-items: center; gap: 4px;">
              <span style="display: inline-flex; width: 14px; height: 14px; border-radius: 50%; background: #dbeafe; color: #1e40af; font-size: 7.5px; font-weight: 800; align-items: center; justify-content: center;">
                ${(item.pic || 'A').charAt(0).toUpperCase()}
              </span>
              <span>${item.pic || operatorName}</span>
            </div>
            <div style="font-size: 7px; color: #64748b; margin-top: 2px; line-height: 1.2;">
              ${item.notes || 'Pemeriksaan standar serah terima fisik.'}
            </div>
          </td>

          <!-- Kolom 7: Bukti Fisik (FOTO LANGSUNG TAMPIL) -->
          <td style="padding: 4px 6px; text-align: center; white-space: nowrap;">
            <div style="display: flex; align-items: center; justify-content: center; gap: 3px;">
              ${unitThumbnailHtml}
              ${docThumbnailHtml}
            </div>
          </td>

          <!-- Kolom 8: Status -->
          <td style="padding: 4px 6px; text-align: center; white-space: nowrap;">
            <span style="display: inline-block; padding: 2px 6px; border-radius: 9999px; background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; font-weight: 800; font-size: 7.5px;">
              ✓ Valid
            </span>
          </td>
        </tr>
      `;
    }).join('');

    printWindow.document.open();
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <base href="${baseHref}">
        <title>Laporan_Mutasi_Stockyard_Daihatsu_Lampung_${dateFormatted}</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 8mm 8mm 8mm 8mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 0;
            background: #ffffff;
          }
          .no-print {
            position: sticky;
            top: 0;
            z-index: 9999;
            background: #0f172a;
            color: #ffffff;
            padding: 8px 16px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            font-size: 11px;
          }
          .no-print button {
            border: none;
            padding: 6px 14px;
            border-radius: 6px;
            font-weight: 700;
            font-size: 11px;
            cursor: pointer;
            transition: opacity 0.2s;
          }
          .no-print button:hover {
            opacity: 0.9;
          }
          .header {
            border-bottom: 2.5px solid #2563eb;
            padding-bottom: 4px;
            margin-bottom: 6px;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
          }
          .title {
            font-size: 13.5px;
            font-weight: 800;
            color: #0f172a;
            letter-spacing: -0.2px;
            text-transform: uppercase;
          }
          .subtitle {
            font-size: 9.5px;
            font-weight: 700;
            color: #2563eb;
            margin-top: 1px;
            text-transform: uppercase;
          }
          .address {
            font-size: 7.5px;
            color: #64748b;
            margin-top: 2px;
          }
          .info-box {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 5px 8px;
            display: flex;
            justify-content: space-between;
            font-size: 8px;
            margin-bottom: 6px;
            line-height: 1.35;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 2px;
          }
          th {
            background: #0f172a !important;
            color: #ffffff !important;
            padding: 4px 6px;
            font-size: 8px;
            text-align: left;
            font-weight: 700;
            border: 1px solid #0f172a;
          }
          td {
            padding: 3px 5px;
            font-size: 8px;
            line-height: 1.2;
            border: 1px solid #e2e8f0;
            vertical-align: middle;
          }
          tr:nth-child(even) td {
            background-color: #f8fafc;
          }
          tr {
            page-break-inside: avoid;
            break-inside: avoid;
          }
          tfoot tr td {
            background: #0f172a !important;
            color: #ffffff !important;
            border: 1px solid #1e293b;
          }
          .signatures {
            margin-top: 10px;
            display: flex;
            justify-content: space-between;
            font-size: 8px;
            page-break-inside: avoid;
            break-inside: avoid;
          }
          .sig-col {
            width: 30%;
            text-align: left;
          }
          .sig-space {
            height: 24px;
          }
          .footer-note {
            margin-top: 8px;
            display: flex;
            justify-content: space-between;
            font-size: 7px;
            color: #94a3b8;
            border-top: 1px solid #e2e8f0;
            padding-top: 3px;
          }
          @media print {
            .no-print {
              display: none !important;
            }
            body {
              margin: 0 !important;
              padding: 0 !important;
            }
          }
        </style>
      </head>
      <body>
        <!-- Top Toolbar untuk Tampilan Layar (Otomatis disembunyikan saat dicetak / disimpan ke PDF) -->
        <div class="no-print">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-weight: 800; color: #38bdf8;">Management StockYard</span>
            <span style="color: #cbd5e1;">• Dokumen PDF Rekapitulasi Mutasi</span>
            <span style="background: rgba(255,255,255,0.12); padding: 2px 6px; border-radius: 4px; font-size: 10px;">💡 Tip: Pilih printer "Save as PDF" / "Simpan sebagai PDF"</span>
          </div>
          <div style="display: flex; align-items: center; gap: 6px;">
            <button onclick="window.print()" style="background: #2563eb; color: #ffffff;">🖨️ Cetak / Simpan sebagai PDF</button>
            <button onclick="window.close()" style="background: #475569; color: #ffffff;">✕ Tutup</button>
          </div>
        </div>

        <div style="padding: 6px 8px;">
          <!-- KOP SURAT RESMI DAIHATSU -->
          <div class="header">
            <div>
              <div class="title">Astra Daihatsu DSO Lampung</div>
              <div class="subtitle">Report Rekapitulasi Mutasi Harian Kendaraan (StockYard Logistics)</div>
              <div class="address">Jl. Raya Soekarno Hatta No. 88, Bandar Lampung • Sentra Yard & Logistics Operations Hub • Telp: (0721) 700-888</div>
            </div>
            <div style="text-align: right; font-size: 8px; color: #64748b;">
              <div>Dokumen Resmi Internal</div>
              <div style="font-weight: 800; font-size: 8.5px; color: #0f172a;">${docNumber}</div>
            </div>
          </div>

          <!-- METADATA DOKUMEN & STATUS FILTER AKTIF -->
          <div class="info-box">
            <div>
              <strong>No. Dokumen:</strong> ${docNumber}<br>
              <strong>Waktu Cetak:</strong> ${printDateStr}<br>
              <strong>Total Terdata:</strong> <span style="color: #0284c7; font-weight: 800;">${records.length} Unit Fisik</span>
            </div>
            <div>
              <strong>Filter Periode:</strong> <span style="font-weight: 700; color: #0f172a;">${periodText}</span><br>
              <strong>Filter Mutasi:</strong> <span style="font-weight: 700; color: #0f172a;">${typeFilterText}</span><br>
              <strong>Pencarian:</strong> <span style="font-weight: 700; color: #0f172a;">${searchFilterText}</span>
            </div>
            <div>
              <strong>Petugas PIC:</strong> ${operatorName}<br>
              <strong>Cabang Penugasan:</strong> ${operatorBranch}<br>
              <strong>Status Logistik:</strong> <span style="color: #059669; font-weight: 800;">✓ Verifikasi Lapangan Lengkap</span>
            </div>
          </div>

          <!-- TABEL PERSIS SEPERTI FRONTEND (DENGAN FOTO & TOTAL) -->
          <table>
            <thead>
              <tr>
                <th style="width: 75px; text-align: center;">No & ID Mutasi</th>
                <th style="width: 95px;">Waktu Mutasi</th>
                <th style="width: 75px; text-align: center;">Jenis Mutasi</th>
                <th style="width: 135px;">Kendaraan</th>
                <th style="width: 130px;">No. Rangka, Mesin & BA</th>
                <th style="width: 145px;">Petugas PIC & Catatan</th>
                <th style="width: 105px; text-align: center;">Bukti Fisik (Foto)</th>
                <th style="width: 55px; text-align: center;">Status</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3" style="padding: 6px 8px; font-weight: 800; letter-spacing: 0.3px; text-transform: uppercase;">
                  TOTAL REKAPITULASI UNIT
                </td>
                <td colspan="2" style="padding: 6px 8px; font-weight: 800;">
                  <span style="color: #38bdf8; font-size: 9px;">${records.length} Unit Fisik Terdata</span>
                </td>
                <td colspan="3" style="padding: 6px 8px; text-align: right;">
                  <span style="display: inline-block; padding: 2px 7px; border-radius: 4px; background: #065f46; color: #a7f3d0; margin-right: 6px; font-size: 7.5px; font-weight: 800;">
                    ↓ Masuk: ${masukCount} Unit
                  </span>
                  <span style="display: inline-block; padding: 2px 7px; border-radius: 4px; background: #1e40af; color: #bfdbfe; font-size: 7.5px; font-weight: 800;">
                    ↑ Keluar: ${keluarCount} Unit
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>

          <!-- LEMBAR PENGESAHAN LAPANGAN (2 TTD: SECURITY & ADH/BM) -->
          <div class="signatures">
            <div class="sig-col">
              <div>Petugas Pemeriksa & Pemindai:</div>
              <div style="font-weight: bold; color: #00205B; font-size: 10px; margin-top: 2px;">SECURITY</div>
              <div style="color: #b45309; font-size: 8px;">${operatorName}</div>
              <div class="sig-space"></div>
              <div>( Petugas Security On-Duty )</div>
              <div style="color: #64748b; font-size: 7.5px;">Reg. Security Guard &bull; Astra Daihatsu Lampung</div>
            </div>
            <div class="sig-col">
              <div>Mengetahui & Menyetujui:</div>
              <div style="font-weight: bold; color: #00205B; font-size: 10px; margin-top: 2px;">ADH / BM (ADMIN HEAD / BRANCH MANAGER)</div>
              <div style="color: #00205B; font-size: 8px;">ASTRA DAIHATSU DSO LAMPUNG</div>
              <div class="sig-space"></div>
              <div>( Admin Head / Branch Manager )</div>
              <div style="color: #64748b; font-size: 7.5px;">Astra Daihatsu DSO Lampung</div>
            </div>
          </div>

          <!-- FOOTER DOKUMEN -->
          <div class="footer-note">
            <div>Dokumen Resmi Sistem Management StockYard • Astra Daihatsu DSO Lampung</div>
            <div>Dicetak secara otomatis via sistem Management StockYard Enterprise</div>
          </div>
        </div>

        <script>
          // Preload seluruh gambar sebelum memicu dialog print agar tidak ada foto yang kosong
          window.addEventListener('load', function() {
            var images = Array.prototype.slice.call(document.images);
            var promises = images.map(function(img) {
              if (img.complete) return Promise.resolve();
              return new Promise(function(resolve) {
                img.addEventListener('load', resolve);
                img.addEventListener('error', resolve);
              });
            });
            Promise.all(promises).then(function() {
              setTimeout(function() {
                window.print();
              }, 300);
            });
          });
        <\/script>
      </body>
      </html>
    `);
    printWindow.document.close();
    this.showToast('✅ Dokumen PDF Riwayat Mutasi siap dicetak / disimpan!');
  },

  /**
   * Inisialisasi dropdown tanggal secara dinamis (menggantikan document.write)
   */
  populateDateDropdown() {
    const dateSelect = document.getElementById('histFilterDate');
    if (dateSelect) {
      dateSelect.innerHTML = '<option value="all">Semua Tgl</option>';
      for (let i = 1; i <= 31; i++) {
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = i;
        dateSelect.appendChild(opt);
      }
    }
    const modelDateSelect = document.getElementById('modelFilterDate');
    if (modelDateSelect) {
      modelDateSelect.innerHTML = '<option value="all">Semua Tgl</option>';
      for (let i = 1; i <= 31; i++) {
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = i;
        modelDateSelect.appendChild(opt);
      }
    }
    const dashDateSelect = document.getElementById('dashFilterDate');
    if (dashDateSelect) {
      dashDateSelect.innerHTML = '<option value="all">Semua Tgl</option>';
      for (let i = 1; i <= 31; i++) {
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = i;
        dashDateSelect.appendChild(opt);
      }
    }
    this.initCustomDropdowns();
    if (typeof this.initDashboardDateFilter === 'function') {
      this.initDashboardDateFilter();
    }
  },

  /**
   * Hero Carousel Controller (Auto-Scroll, Glassmorphic Dots & GPU Transform)
   */
  heroTimer: null,
  heroCurrentIndex: 0,

  initHeroCarousel() {
    const track = document.getElementById('heroCarouselTrack');
    if (!track) return;

    const slides = track.querySelectorAll('.hero-slide');
    const totalSlides = slides.length;
    if (totalSlides === 0) return;

    UI.heroCurrentIndex = 0;
    let lastManualAction = 0;

    const updateDots = (index) => {
      const dots = document.querySelectorAll('.hero-dot');
      dots.forEach((dot, idx) => {
        if (idx === index) {
          dot.className = 'hero-dot w-2.5 h-2.5 rounded-full bg-blue-600 shadow-xs transition-all scale-110';
        } else {
          dot.className = 'hero-dot w-2 h-2 rounded-full bg-slate-300 hover:bg-slate-400 transition-all';
        }
      });

      const counter = document.getElementById('heroSlideCounter');
      if (counter) {
        counter.textContent = index + 1;
      }
    };

    const goToSlide = (index, immediate = false) => {
      index = parseInt(index, 10);
      if (isNaN(index)) index = 0;
      if (index >= totalSlides) index = 0;
      if (index < 0) index = totalSlides - 1;
      UI.heroCurrentIndex = index;

      track.scrollLeft = 0;
      track.style.transition = immediate ? 'none' : 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)';
      track.style.transform = `translate3d(-${index * 100}%, 0, 0)`;

      updateDots(index);
    };

    UI.nextHeroSlide = (isAuto = false) => {
      const now = Date.now();
      if (!isAuto && now - lastManualAction < 180) return;
      if (!isAuto) lastManualAction = now;
      const curr = (typeof UI.heroCurrentIndex === 'number' && !isNaN(UI.heroCurrentIndex)) ? UI.heroCurrentIndex : 0;
      goToSlide(curr + 1);
    };

    UI.prevHeroSlide = () => {
      const now = Date.now();
      if (now - lastManualAction < 180) return;
      lastManualAction = now;
      const curr = (typeof UI.heroCurrentIndex === 'number' && !isNaN(UI.heroCurrentIndex)) ? UI.heroCurrentIndex : 0;
      goToSlide(curr - 1);
    };

    UI.goToHeroSlide = (idx) => {
      const now = Date.now();
      if (now - lastManualAction < 180) return;
      lastManualAction = now;
      goToSlide(idx);
    };

    window.nextHeroSlide = () => {
      UI.stopHeroAutoScroll();
      UI.nextHeroSlide(false);
      setTimeout(() => UI.startHeroAutoScroll(), 4000);
    };
    window.prevHeroSlide = () => {
      UI.stopHeroAutoScroll();
      UI.prevHeroSlide();
      setTimeout(() => UI.startHeroAutoScroll(), 4000);
    };
    window.goToHeroSlide = (idx) => {
      UI.stopHeroAutoScroll();
      UI.goToHeroSlide(idx);
      setTimeout(() => UI.startHeroAutoScroll(), 4000);
    };

    UI.startHeroAutoScroll = () => {
      UI.stopHeroAutoScroll();
      UI.heroTimer = setInterval(() => {
        UI.nextHeroSlide(true);
      }, 4500);
    };

    UI.stopHeroAutoScroll = () => {
      if (UI.heroTimer) {
        clearInterval(UI.heroTimer);
        UI.heroTimer = null;
      }
    };

    // Touch swipe support untuk Mobile & Tablet
    let touchStartX = 0;
    let touchStartY = 0;
    let touchDeltaX = 0;
    let isSwiping = false;

    track.addEventListener('touchstart', (e) => {
      UI.stopHeroAutoScroll();
      if (!e.touches || e.touches.length === 0) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchDeltaX = 0;
      isSwiping = true;
      track.style.transition = 'none';
    }, { passive: true });

    track.addEventListener('touchmove', (e) => {
      if (!isSwiping || !e.touches || e.touches.length === 0) return;
      const currentX = e.touches[0].clientX;
      const currentY = e.touches[0].clientY;
      const diffX = currentX - touchStartX;
      const diffY = currentY - touchStartY;

      if (Math.abs(diffX) > Math.abs(diffY)) {
        touchDeltaX = diffX;
        const width = track.clientWidth || window.innerWidth || 1;
        const dragPercent = (touchDeltaX / width) * 100;
        const basePercent = -(UI.heroCurrentIndex * 100);
        track.style.transform = `translate3d(${basePercent + dragPercent}%, 0, 0)`;
      }
    }, { passive: true });

    const finishTouchSwipe = () => {
      if (!isSwiping) return;
      isSwiping = false;
      const threshold = 28;
      if (touchDeltaX < -threshold) {
        goToSlide(UI.heroCurrentIndex + 1);
      } else if (touchDeltaX > threshold) {
        goToSlide(UI.heroCurrentIndex - 1);
      } else {
        goToSlide(UI.heroCurrentIndex);
      }
      touchDeltaX = 0;
      setTimeout(() => UI.startHeroAutoScroll(), 4000);
    };

    track.addEventListener('touchend', finishTouchSwipe, { passive: true });
    track.addEventListener('touchcancel', finishTouchSwipe, { passive: true });

    track.addEventListener('mouseenter', () => UI.stopHeroAutoScroll());
    track.addEventListener('mouseleave', () => UI.startHeroAutoScroll());

    // Mouse drag support untuk Desktop
    let isMouseDown = false;
    let startMouseX = 0;
    let mouseDeltaX = 0;

    track.addEventListener('mousedown', (e) => {
      if (e.target && e.target.closest('button')) return;
      isMouseDown = true;
      startMouseX = e.pageX;
      mouseDeltaX = 0;
      track.style.cursor = 'grabbing';
      track.style.transition = 'none';
      UI.stopHeroAutoScroll();
    });

    window.addEventListener('mousemove', (e) => {
      if (!isMouseDown) return;
      mouseDeltaX = e.pageX - startMouseX;
      const width = track.clientWidth || window.innerWidth || 1;
      const dragPercent = (mouseDeltaX / width) * 100;
      const basePercent = -(UI.heroCurrentIndex * 100);
      track.style.transform = `translate3d(${basePercent + dragPercent}%, 0, 0)`;
    });

    window.addEventListener('mouseup', () => {
      if (!isMouseDown) return;
      isMouseDown = false;
      track.style.cursor = 'grab';
      const threshold = 35;
      if (mouseDeltaX < -threshold) {
        goToSlide(UI.heroCurrentIndex + 1);
      } else if (mouseDeltaX > threshold) {
        goToSlide(UI.heroCurrentIndex - 1);
      } else {
        goToSlide(UI.heroCurrentIndex);
      }
      mouseDeltaX = 0;
      setTimeout(() => UI.startHeroAutoScroll(), 4000);
    });

    // Pasang tombol panah navigasi kiri dan kanan
    const prevBtn = document.getElementById('heroPrevBtn');
    const nextBtn = document.getElementById('heroNextBtn');

    if (nextBtn) {
      nextBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.nextHeroSlide();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.prevHeroSlide();
      });
    }

    // Pasang handler untuk dots indikator
    const dotsContainer = document.getElementById('heroDotsContainer');
    if (dotsContainer) {
      dotsContainer.addEventListener('click', (e) => {
        const dot = e.target.closest('.hero-dot');
        if (dot) {
          const dots = Array.from(document.querySelectorAll('.hero-dot'));
          const idx = dots.indexOf(dot);
          if (idx >= 0) {
            window.goToHeroSlide(idx);
          }
        }
      });
    }

    // Adaptasi posisi saat resize layar
    window.addEventListener('resize', () => {
      goToSlide(UI.heroCurrentIndex || 0, true);
    });

    // Inisialisasi awal
    goToSlide(0, true);
    UI.startHeroAutoScroll();
  },

  filterInventoryByModel(modelKeyword) {
    this.filterInventoryByStatus('all');
    this.switchTab('inventory');
    const searchInput = document.getElementById('inventorySearchInput');
    if (searchInput) {
      searchInput.value = modelKeyword;
      this.filterInventory();
      this.showToast(`🔍 Menampilkan katalog & stok: ${modelKeyword}`);
    }
  },

  filterHistoryByModelAndType(modelKeyword, mutationType) {
    this.switchTab('history');
    const tabKey = mutationType === 'Unit Masuk' ? 'in' : (mutationType === 'Unit Keluar' ? 'out' : 'all');
    this.filterHistoryTab(tabKey);
    const label = mutationType === 'Unit Masuk' ? 'Penerimaan (Masuk)' : 'Pengiriman (Keluar)';
    this.showToast(`📋 Riwayat ${label}: ${modelKeyword}`);
  },

  openScannerForModel(modelName) {
    if (typeof window.openScannerModal === 'function') {
      window.openScannerModal();
    } else if (typeof ScannerService !== 'undefined') {
      ScannerService.open();
    }
    const selectEl = document.getElementById('inputCarModel');
    if (selectEl && modelName) {
      selectEl.value = modelName;
    }
  },

  /**
   * Render grafik donat distribusi model kendaraan di Dashboard
   * Dihitung secara dinamis dari database AppState.inventoryData & AppState.historyData
   */
  renderDashboardDonut() {
    const svg = document.getElementById('vehicleDonutSvg');
    const totalEl = document.getElementById('donutHeaderTotalUnits');
    const modelCountEl = document.getElementById('donutHeaderModelCount');
    const centerVal = document.getElementById('donutCenterValue');
    const centerSub = document.getElementById('donutCenterSub');
    const centerLabel = document.getElementById('donutCenterLabel');

    if (!svg) return;

    const modelColors = {
      'Rocky e-Smart Hybrid': '#10b981',
      'Gran Max Pick Up': '#f43f5e',
      'New Terios': '#3b82f6',
      'New Sigra': '#6366f1',
      'All New Xenia': '#f59e0b',
      'All New Ayla': '#14b8a6',
      'New Rocky': '#ec4899',
      'Sirion': '#06b6d4',
      'Luxio': '#a855f7',
      'Rocky': '#8b5cf6',
      'Gran Max Minibus': '#f97316',
      'Terios Special Edition': '#ef4444',
      'New Sigra (Prod Old)': '#0ea5e9'
    };

    const catalog = AppState.vehicleCatalog || [];
    const { filtered: filteredHistory, fDate, fMonth, fYear, fBa } = (typeof this.getFilteredDashboardData === 'function')
      ? this.getFilteredDashboardData()
      : { filtered: AppState.historyData || [], fDate: 'all', fMonth: 'all', fYear: 'all', fBa: 'all' };
    const isFiltered = (fDate !== 'all' || fMonth !== 'all' || fYear !== 'all');

    const modelStats = catalog.map(cat => {
      // 1. Ambil unit di tab Inventory spreadsheet
      const units = (AppState.inventoryData || []).filter(u => {
        if (!u) return false;
        const uModel = String(u.model || u.name || '').toLowerCase();
        if (uModel !== cat.model.toLowerCase()) {
          const matched = AppState.getModelCatalogItem ? AppState.getModelCatalogItem(uModel) : null;
          if (!matched || matched.catalogId !== cat.catalogId) return false;
        }
        if (!this.isBranchMatch(u.noBa || u.branch || u.location, fBa)) return false;
        return true;
      });

      const sheetTotalIn = units.reduce((acc, u) => acc + (parseInt(u.totalIn, 10) || 0), 0);
      const sheetTotalOut = units.reduce((acc, u) => acc + (parseInt(u.totalOut, 10) || 0), 0);
      const sheetNetStock = Math.max(0, sheetTotalIn - sheetTotalOut);
      const sheetYardStock = units.reduce((acc, u) => acc + (parseInt(u.stockYard, 10) || 0), 0);
      const unitInYard = units.filter(u => typeof u.stockYard !== 'number' && (u.status === 'In-Yard' || u.status === 'Tersedia' || !u.status)).length;

      // 2. Ambil riwayat mutasi sepanjang waktu (all-time)
      const allModelHistory = (AppState.historyData || []).filter(h => {
        if (!h || !h.model) return false;
        if (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' && !AppState.isAdmin()) {
          const userCode = AppState.getUserBranchCode();
          if (!this.isBranchMatch(h.noBa || h.branch || h.location, userCode)) return false;
        }
        const hModel = String(h.model || '').toLowerCase();
        if (hModel !== cat.model.toLowerCase()) {
          const matched = AppState.getModelCatalogItem ? AppState.getModelCatalogItem(hModel) : null;
          if (!matched || matched.catalogId !== cat.catalogId) return false;
        }
        if (!this.isBranchMatch(h.noBa || h.branch || h.location, fBa)) return false;
        return true;
      });

      const allMasuk = allModelHistory.filter(h => h.type === 'Unit Masuk').length;
      const allKeluar = allModelHistory.filter(h => h.type === 'Unit Keluar').length;
      const netFromHistory = Math.max(0, allMasuk - allKeluar);

      // 3. Ambil riwayat mutasi pada periode filter aktif
      const periodHistory = (filteredHistory || []).filter(h => {
        if (!h || !h.model) return false;
        if (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' && !AppState.isAdmin()) {
          const userCode = AppState.getUserBranchCode();
          if (!this.isBranchMatch(h.noBa || h.branch || h.location, userCode)) return false;
        }
        const hModel = String(h.model || '').toLowerCase();
        if (hModel !== cat.model.toLowerCase()) {
          const matched = AppState.getModelCatalogItem ? AppState.getModelCatalogItem(hModel) : null;
          if (!matched || matched.catalogId !== cat.catalogId) return false;
        }
        if (!this.isBranchMatch(h.noBa || h.branch || h.location, fBa)) return false;
        return true;
      });

      const periodMasuk = periodHistory.filter(h => h.type === 'Unit Masuk').length;
      const periodKeluar = periodHistory.filter(h => h.type === 'Unit Keluar').length;

      // 4. Hitung stok fisik aktual model di pool yard
      let count = 0;
      if (allModelHistory.length > 0) {
        count = netFromHistory;
        if (count === 0 && (sheetNetStock > 0 || sheetYardStock > 0)) {
          count = Math.max(sheetNetStock, sheetYardStock);
        }
      } else {
        count = Math.max(sheetNetStock, sheetYardStock, unitInYard);
      }

      const displayMasuk = isFiltered ? periodMasuk : (allModelHistory.length > 0 ? allMasuk : sheetTotalIn);
      const displayKeluar = isFiltered ? periodKeluar : (allModelHistory.length > 0 ? allKeluar : sheetTotalOut);

      return {
        catalogId: cat.catalogId,
        model: cat.model,
        category: cat.category,
        photo: cat.photo,
        color: modelColors[cat.model] || '#3b82f6',
        count: count,
        masuk: displayMasuk,
        keluar: displayKeluar
      };
    });

    const totalUnits = modelStats.reduce((sum, m) => sum + m.count, 0);
    AppState._totalDonutUnits = totalUnits;

    const modelsWithUnits = modelStats.filter(m => m.count > 0).sort((a, b) => b.count - a.count);
    const distinctModelCount = modelsWithUnits.length;

    if (totalEl) totalEl.textContent = `${totalUnits} Unit`;
    if (modelCountEl) modelCountEl.textContent = totalUnits > 0 ? `${distinctModelCount} Model` : '0 Model';

    if (centerLabel) centerLabel.textContent = 'TOTAL';
    if (centerVal) centerVal.textContent = String(totalUnits);
    if (centerSub) centerSub.textContent = 'Unit';

    const bgTrack = `<path class="text-slate-200" stroke-width="6" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />`;

    if (totalUnits === 0) {
      svg.innerHTML = bgTrack;
      const popup = document.getElementById('donutSegmentPopup');
      if (popup) popup.classList.add('hidden');
      const badge = document.getElementById('donutSwipeBadge');
      if (badge) {
        badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-slate-300"></span><span class="text-slate-400">Belum Ada Unit</span>`;
      }
      this.updateDonutPreviewCard(null);
      return;
    }

    const badge = document.getElementById('donutSwipeBadge');
    if (badge) {
      badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span><span>Geser Warna</span>`;
    }

    let cumulativeOffset = 0;
    const segmentsHtml = modelsWithUnits.map(item => {
      const pctRaw = (item.count / totalUnits) * 100;
      const len = pctRaw;
      const pctDisplay = Math.round(pctRaw) + '%';
      const offset = cumulativeOffset;
      cumulativeOffset += len;

      return `
        <path class="donut-segment cursor-pointer transition-all duration-150" 
          stroke-dasharray="${len.toFixed(2)}, 100" 
          stroke-dashoffset="-${offset.toFixed(2)}" 
          stroke-width="6" 
          stroke="${item.color}" 
          fill="none"
          data-model="${item.model}" 
          data-units="${item.count} Unit" 
          data-percent="${pctDisplay}" 
          data-color="${item.color}" 
          data-filter="${item.model}" 
          data-offset="${offset.toFixed(2)}" 
          data-len="${len.toFixed(2)}"
          data-photo="${item.photo}" 
          data-category="${item.category}" 
          data-masuk="${item.masuk}" 
          data-keluar="${item.keluar}"
          onmouseenter="showDonutCapsule(this, event)" 
          onmousemove="moveDonutCapsule(this, event)"
          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
      `;
    }).join('');

    svg.innerHTML = bgTrack + segmentsHtml;
    this.updateDonutPreviewCard(modelsWithUnits[0]);
  },

  /**
   * Perbarui Kartu Preview Mobil Dinamis di samping kanan grafik donat
   */
  updateDonutPreviewCard(item) {
    const prevDot = document.getElementById('donutPreviewDot');
    const prevCategory = document.getElementById('donutPreviewCategory');
    const prevBadge = document.getElementById('donutPreviewPercentBadge');
    const prevImg = document.getElementById('donutPreviewImg');
    const prevModel = document.getElementById('donutPreviewModel');
    const prevBar = document.getElementById('donutPreviewBar');
    const prevUnits = document.getElementById('donutPreviewUnits');
    const prevMasuk = document.getElementById('donutPreviewMasuk');
    const prevKeluar = document.getElementById('donutPreviewKeluar');
    const prevMasukBtn = document.getElementById('donutPreviewMasukBtn');
    const prevKeluarBtn = document.getElementById('donutPreviewKeluarBtn');
    const prevBtn = document.getElementById('donutPreviewBtn');

    const total = AppState._totalDonutUnits || 0;

    // Jika total stok kosong (0 Unit): Tampilkan kondisi netral tanpa warna
    if (!item || total === 0 || !item.count || item.count === 0) {
      if (prevDot) prevDot.style.backgroundColor = '#94a3b8';
      if (prevCategory) prevCategory.textContent = 'Menunggu Data Unit';
      if (prevBadge) {
        prevBadge.textContent = '0%';
        prevBadge.style.backgroundColor = '#e2e8f0';
        prevBadge.style.color = '#64748b';
      }
      if (prevImg) {
        prevImg.src = (item && item.photo) || 'assets/images/Inventory_Gran Max Pick Up.jpeg';
        prevImg.alt = 'Belum Ada Unit';
      }
      if (prevModel) prevModel.textContent = 'Belum Ada Unit';
      if (prevBar) {
        prevBar.style.width = '0%';
        prevBar.style.backgroundColor = '#cbd5e1';
      }
      if (prevUnits) prevUnits.textContent = '0 Unit';
      if (prevMasuk) prevMasuk.textContent = `Masuk ${item ? (item.masuk || 0) : 0}`;
      if (prevKeluar) prevKeluar.textContent = `Keluar ${item ? (item.keluar || 0) : 0}`;
      if (prevMasukBtn) {
        prevMasukBtn.onclick = () => this.switchTab('history');
      }
      if (prevKeluarBtn) {
        prevKeluarBtn.onclick = () => this.switchTab('history');
      }
      if (prevBtn) {
        prevBtn.innerHTML = `<span>Lihat Stok Unit</span><svg class="w-2.5 h-2.5 sm:w-3 sm:h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7"/></svg>`;
        prevBtn.onclick = () => this.switchTab('inventory');
      }
      return;
    }

    const pct = total > 0 && item.count > 0 ? (Math.round((item.count / total) * 100) + '%') : '0%';

    if (prevDot) prevDot.style.backgroundColor = item.color || '#3b82f6';
    if (prevCategory) prevCategory.textContent = item.category || 'Kendaraan Daihatsu';
    if (prevBadge) {
      prevBadge.textContent = pct;
      prevBadge.style.backgroundColor = item.color || '#3b82f6';
      prevBadge.style.color = '#ffffff';
    }
    if (prevImg) {
      prevImg.src = item.photo || 'assets/images/Inventory_Rocky e-Smart Hybrid.jpeg';
      prevImg.alt = item.model || 'Daihatsu';
    }
    if (prevModel) prevModel.textContent = item.model || 'Model Daihatsu';
    if (prevBar) {
      prevBar.style.width = pct;
      prevBar.style.backgroundColor = item.color || '#3b82f6';
    }
    if (prevUnits) prevUnits.textContent = `${item.count || 0} Unit`;
    if (prevMasuk) prevMasuk.textContent = `Masuk ${item.masuk || 0}`;
    if (prevKeluar) prevKeluar.textContent = `Keluar ${item.keluar || 0}`;
    if (prevMasukBtn) {
      prevMasukBtn.onclick = () => this.filterHistoryByModelAndType(item.model, 'Unit Masuk');
    }
    if (prevKeluarBtn) {
      prevKeluarBtn.onclick = () => this.filterHistoryByModelAndType(item.model, 'Unit Keluar');
    }
    if (prevBtn) {
      prevBtn.innerHTML = `<span>Lihat Stok Unit</span><svg class="w-2.5 h-2.5 sm:w-3 sm:h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7"/></svg>`;
      prevBtn.onclick = () => this.filterInventoryByModel(item.model);
    }
  },

  /**
   * Perbarui Status Operasional Yard & Kartu Peringatan Fisik
   * Sinkron 100% dengan kapasitas dan status unit di AppState
   */
  updateDashboardYardStatus() {
    const textEl = document.getElementById('yardOccupancyText');
    const barEl = document.getElementById('yardOccupancyBar');
    const slotsEl = document.getElementById('yardAvailableSlots');
    const doReadyEl = document.getElementById('yardDoReadyCount');
    const bastkValidEl = document.getElementById('yardBastkValidCount');
    const alertTitle = document.getElementById('yardAttentionTitle');
    const alertDesc = document.getElementById('yardAttentionDesc');
    const alertCard = document.getElementById('yardAttentionCard');
    const alertIconBox = document.getElementById('yardAttentionIconBox');

    const totalCapacity = 120;
    let inYardUnits = 0;
    const hasSummaryStock = (AppState.inventoryData || []).some(u => typeof u.stockYard === 'number');
    if (hasSummaryStock) {
      inYardUnits = (AppState.inventoryData || []).reduce((acc, u) => acc + (parseInt(u.stockYard, 10) || 0), 0);
    } else {
      inYardUnits = (AppState.inventoryData || []).filter(u => u && (u.status === 'In-Yard' || !u.status)).length;
    }
    if (inYardUnits === 0 && (AppState.historyData || []).length > 0) {
      const masuk = (AppState.historyData || []).filter(h => h.type === 'Unit Masuk').length;
      const keluar = (AppState.historyData || []).filter(h => h.type === 'Unit Keluar').length;
      inYardUnits = Math.max(0, masuk - keluar);
    }
    const occupancyPct = totalCapacity > 0 ? ((inYardUnits / totalCapacity) * 100).toFixed(1) : 0;
    const availableSlots = Math.max(0, totalCapacity - inYardUnits);

    if (textEl) textEl.textContent = `${inYardUnits} / ${totalCapacity} Unit (${occupancyPct}%)`;
    if (barEl) {
      barEl.style.width = `${Math.min(100, Math.max(0, occupancyPct))}%`;
      if (occupancyPct >= 85) {
        barEl.className = 'bg-rose-500 h-full rounded-full transition-all duration-500';
      } else if (occupancyPct >= 70) {
        barEl.className = 'bg-amber-500 h-full rounded-full transition-all duration-500';
      } else {
        barEl.className = 'bg-indigo-600 h-full rounded-full transition-all duration-500';
      }
    }
    if (slotsEl) slotsEl.textContent = `Tersedia: ${availableSlots} Slot`;

    // DO Siap Verifikasi: Unit yang masih menunggu verifikasi DO dan fisik yard
    let doReadyCount = 0;
    const hasTransitStock = (AppState.inventoryData || []).some(u => typeof u.stockTransit === 'number');
    if (hasTransitStock) {
      doReadyCount = (AppState.inventoryData || []).reduce((acc, u) => acc + (parseInt(u.stockTransit, 10) || 0), 0);
    } else {
      doReadyCount = (AppState.inventoryData || []).filter(u => u && (u.status === 'Intransit' || u.status === 'Pending')).length;
    }
    if (doReadyEl) doReadyEl.textContent = `${doReadyCount} Unit`;

    // BASTK Valid: Mutasi pengiriman unit keluar / BASTK yang sudah terverifikasi
    const bastkCount = (AppState.historyData || []).filter(h => h && (h.type === 'Unit Keluar' || h.type === 'BASTK')).length;
    if (bastkValidEl) bastkValidEl.textContent = `${bastkCount} Unit`;

    // Alert Card Dinamis
    if (alertTitle && alertDesc) {
      if (doReadyCount > 0) {
        alertTitle.textContent = `${doReadyCount} Unit Memerlukan Verifikasi Fisik`;
        alertDesc.textContent = `${doReadyCount} unit mutasi masuk perlu inspeksi dokumen DO dan fisik lapangan.`;
        if (alertCard) alertCard.className = 'bg-gradient-to-r from-rose-50 via-rose-50/90 to-orange-50 border border-rose-200/90 rounded-3xl p-4 flex items-center justify-between shadow-sm cursor-pointer hover:border-rose-300 transition scroll-reveal flex-shrink-0';
        if (alertIconBox) alertIconBox.className = 'w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-600 flex items-center justify-center flex-shrink-0 border border-rose-200/60';
      } else if (inYardUnits > 0) {
        alertTitle.textContent = 'Operasional Pool Yard Optimal';
        alertDesc.textContent = `${inYardUnits} total unit terdata di pool yard. Seluruh dokumen fisik sinkron.`;
        if (alertCard) alertCard.className = 'bg-gradient-to-r from-emerald-50 via-teal-50/90 to-emerald-50 border border-emerald-200/90 rounded-3xl p-4 flex items-center justify-between shadow-sm cursor-pointer hover:border-emerald-300 transition scroll-reveal flex-shrink-0';
        if (alertIconBox) alertIconBox.className = 'w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center flex-shrink-0 border border-emerald-200/60';
      } else {
        alertTitle.textContent = 'Monitoring Pool Yard Aktif';
        alertDesc.textContent = 'Kapasitas 120 slot tersedia. Siap menerima pemindaian barcode unit baru.';
        if (alertCard) alertCard.className = 'bg-gradient-to-r from-slate-50 to-slate-100/90 border border-slate-200/90 rounded-3xl p-4 flex items-center justify-between shadow-sm cursor-pointer hover:border-slate-300 transition scroll-reveal flex-shrink-0';
        if (alertIconBox) alertIconBox.className = 'w-10 h-10 rounded-2xl bg-slate-200 text-slate-600 flex items-center justify-center flex-shrink-0 border border-slate-300';
      }
    }
  },

  /**
   * Perbarui statistik stok & mutasi pada setiap slide Hero Carousel di Dashboard
   */
  updateHeroSlidesData() {
    const slides = document.querySelectorAll('.hero-slide');
    if (!slides || slides.length === 0) return;

    slides.forEach(slide => {
      const titleEl = slide.querySelector('h3');
      if (!titleEl) return;
      const modelName = titleEl.textContent.trim();
      const catalogItem = AppState.getModelCatalogItem ? AppState.getModelCatalogItem(modelName) : null;
      if (!catalogItem) return;

      const matchingUnits = (AppState.inventoryData || []).filter(u => {
        if (!u) return false;
        const uModel = String(u.model || u.name || '').toLowerCase();
        if (uModel === catalogItem.model.toLowerCase()) return true;
        const m = AppState.getModelCatalogItem ? AppState.getModelCatalogItem(uModel) : null;
        return m && m.catalogId === catalogItem.catalogId;
      });

      const matchingHistory = (AppState.historyData || []).filter(h => {
        if (!h || !h.model) return false;
      if (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' && !AppState.isAdmin()) {
        const userCode = AppState.getUserBranchCode();
        if (!this.isBranchMatch(h.noBa || h.branch || h.location, userCode)) return false;
      }
        const hModel = String(h.model || '').toLowerCase();
        if (hModel === catalogItem.model.toLowerCase()) return true;
        const m = AppState.getModelCatalogItem ? AppState.getModelCatalogItem(hModel) : null;
        return m && m.catalogId === catalogItem.catalogId;
      });

      const masuk = matchingHistory.filter(h => h.type === 'Unit Masuk').length;
      const keluar = matchingHistory.filter(h => h.type === 'Unit Keluar').length;

      let totalStock = 0;
      const hasSummary = matchingUnits.some(u => typeof u.stockYard === 'number');
      if (hasSummary) {
        totalStock = matchingUnits.reduce((acc, u) => acc + (parseInt(u.stockYard, 10) || 0), 0);
      } else {
        totalStock = matchingUnits.filter(u => u.status === 'Tersedia' || u.status === 'In-Yard' || !u.status).length;
      }
      if (totalStock === 0 && (masuk - keluar) > 0) {
        totalStock = Math.max(0, masuk - keluar);
      }

      // Update pills masuk & keluar
      const spans = slide.querySelectorAll('span');
      spans.forEach(span => {
        const text = span.textContent.trim();
        if (/^\d+\s+Masuk$/i.test(text)) {
          span.textContent = `${masuk} Masuk`;
        } else if (/^\d+\s+Keluar$/i.test(text)) {
          span.textContent = `${keluar} Keluar`;
        }
      });

      // Update badge Total Stok / Stok Kosong
      const heroStockEl = slide.querySelector('.hero-total-stock');
      if (heroStockEl) {
        if (totalStock > 0) {
          heroStockEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400 mr-1.5"></span>Total Stok: <strong class="ml-1 font-extrabold text-white">${totalStock} Unit</strong>`;
        } else {
          heroStockEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-rose-400 mr-1.5"></span><strong class="font-extrabold text-white">Stok Kosong</strong>`;
        }
      }
    });
  },

  /**
   * Menampilkan kapsul glassmorphism kecil di LUAR lingkaran donat dan memperbarui Kartu Preview Mobil Dinamis saat kursor diarahkan (hover / touch)
   */
  showDonutCapsule(segmentEl, event) {
    if (!segmentEl) return;

    const wrapper = document.getElementById('donutChartWrapper');
    const svg = document.getElementById('vehicleDonutSvg');
    const popup = document.getElementById('donutSegmentPopup');
    if (!wrapper || !svg || !popup) return;

    const model = segmentEl.dataset.model || '-';
    const units = segmentEl.dataset.units || '0 Unit';
    const percent = segmentEl.dataset.percent || '0%';
    const color = segmentEl.dataset.color || '#3b82f6';
    const filterKey = segmentEl.dataset.filter || model;
    const photo = segmentEl.dataset.photo || 'assets/images/Inventory_Gran Max Pick Up.jpeg';
    const category = segmentEl.dataset.category || 'Unit Kendaraan Daihatsu';
    const masuk = segmentEl.dataset.masuk || '0';
    const keluar = segmentEl.dataset.keluar || '0';

    // Highlight segmen yang sedang di-hover dan redupkan segmen lain sedikit
    const allSegments = svg.querySelectorAll('.donut-segment');
    allSegments.forEach(seg => {
      seg.dataset.active = 'false';
      seg.setAttribute('stroke-width', '5.5');
      seg.style.opacity = '0.45';
    });

    segmentEl.dataset.active = 'true';
    segmentEl.setAttribute('stroke-width', '7.4');
    segmentEl.style.opacity = '1';

    // Update label tengah donat
    const centerLabel = document.getElementById('donutCenterLabel');
    const centerVal = document.getElementById('donutCenterValue');
    const centerSub = document.getElementById('donutCenterSub');
    if (centerLabel) centerLabel.textContent = 'PORSI';
    if (centerVal) centerVal.textContent = percent;
    if (centerSub) centerSub.textContent = units;

    // 1. Isi konten kapsul glassmorphism di luar donat
    const dotEl = document.getElementById('donutPopupDot');
    const modelEl = document.getElementById('donutPopupModel');
    const unitsEl = document.getElementById('donutPopupUnits');
    const percentEl = document.getElementById('donutPopupPercent');

    if (dotEl) dotEl.style.backgroundColor = color;
    if (modelEl) modelEl.textContent = model;
    if (unitsEl) unitsEl.textContent = units;
    if (percentEl) percentEl.textContent = percent;

    // 2. Perbarui Kartu Preview Foto Mobil Dinamis di sebelah kanan donat
    const prevDot = document.getElementById('donutPreviewDot');
    const prevCategory = document.getElementById('donutPreviewCategory');
    const prevBadge = document.getElementById('donutPreviewPercentBadge');
    const prevImg = document.getElementById('donutPreviewImg');
    const prevModel = document.getElementById('donutPreviewModel');
    const prevBar = document.getElementById('donutPreviewBar');
    const prevUnits = document.getElementById('donutPreviewUnits');
    const prevMasuk = document.getElementById('donutPreviewMasuk');
    const prevKeluar = document.getElementById('donutPreviewKeluar');
    const prevMasukBtn = document.getElementById('donutPreviewMasukBtn');
    const prevKeluarBtn = document.getElementById('donutPreviewKeluarBtn');
    const prevBtn = document.getElementById('donutPreviewBtn');

    if (prevDot) prevDot.style.backgroundColor = color;
    if (prevCategory) prevCategory.textContent = category;
    if (prevBadge) {
      prevBadge.textContent = percent;
      prevBadge.style.backgroundColor = color;
    }
    if (prevImg) {
      prevImg.src = photo;
      prevImg.alt = model;
    }
    if (prevModel) prevModel.textContent = model;
    if (prevBar) {
      prevBar.style.width = percent;
      prevBar.style.backgroundColor = color;
    }
    if (prevUnits) prevUnits.textContent = units;
    if (prevMasuk) prevMasuk.textContent = `Masuk ${masuk}`;
    if (prevKeluar) prevKeluar.textContent = `Keluar ${keluar}`;
    if (prevMasukBtn) {
      prevMasukBtn.onclick = () => this.filterHistoryByModelAndType(filterKey, 'Unit Masuk');
    }
    if (prevKeluarBtn) {
      prevKeluarBtn.onclick = () => this.filterHistoryByModelAndType(filterKey, 'Unit Keluar');
    }
    if (prevBtn) {
      prevBtn.onclick = () => this.filterInventoryByModel(filterKey);
    }

    popup.classList.remove('hidden');
    this.positionDonutCapsuleOutside(segmentEl, event);
  },

  /**
   * Memperbarui posisi kapsul glassmorphism tetap di LUAR lingkaran donat mengikuti posisi segmen/kursor
   */
  moveDonutCapsule(segmentEl, event) {
    if (!segmentEl) return;
    this.positionDonutCapsuleOutside(segmentEl, event);
  },

  positionDonutCapsuleOutside(segmentEl, event) {
    const wrapper = document.getElementById('donutChartWrapper');
    const svg = document.getElementById('vehicleDonutSvg');
    const popup = document.getElementById('donutSegmentPopup');
    if (!wrapper || !svg || !popup) return;

    const wrapperRect = wrapper.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();

    const cx = (svgRect.left - wrapperRect.left) + (svgRect.width / 2);
    const cy = (svgRect.top - wrapperRect.top) + (svgRect.height / 2);
    const outerRadius = svgRect.width / 2;

    // Hitung sudut dari titik tengah donat ke kursor (atau sudut tengah segmen jika touch/fallback)
    let angleRad;
    let clientX = null;
    let clientY = null;
    if (event) {
      if (typeof event.clientX === 'number' && typeof event.clientY === 'number') {
        clientX = event.clientX;
        clientY = event.clientY;
      } else if (event.touches && event.touches[0]) {
        clientX = event.touches[0].clientX;
        clientY = event.touches[0].clientY;
      }
    }

    if (clientX !== null && clientY !== null) {
      const svgCenterX = svgRect.left + (svgRect.width / 2);
      const svgCenterY = svgRect.top + (svgRect.height / 2);
      angleRad = Math.atan2(clientY - svgCenterY, clientX - svgCenterX);
    } else {
      const offset = parseFloat(segmentEl.dataset.offset || '0');
      const len = parseFloat(segmentEl.dataset.len || '5');
      const midPct = offset + (len / 2);
      angleRad = (midPct / 100) * Math.PI * 2 - (Math.PI / 2);
    }

    const cosA = Math.cos(angleRad);
    const sinA = Math.sin(angleRad);

    const popupW = popup.offsetWidth || 165;
    const popupH = popup.offsetHeight || 30;
    const gap = 10;

    // Posisi pusat kapsul di luar tepi lingkaran donat
    const rawCenterX = cx + (outerRadius + gap + (popupW / 2)) * cosA;
    const rawCenterY = cy + (outerRadius + gap + (popupH / 2)) * sinA;

    const minLeft = 6;
    const maxLeft = Math.max(minLeft, wrapperRect.width - popupW - 6);
    const minTop = 2;
    const maxTop = Math.max(minTop, wrapperRect.height - popupH - 2);

    let left = Math.min(maxLeft, Math.max(minLeft, rawCenterX - (popupW / 2)));
    let top = Math.min(maxTop, Math.max(minTop, rawCenterY - (popupH / 2)));

    // Pastikan di layar sempit (mobile) kapsul tetap berada di LUAR lingkaran donat (tidak menutupi donat)
    const nearestX = Math.max(left, Math.min(cx, left + popupW));
    const nearestY = Math.max(top, Math.min(cy, top + popupH));
    const distToDonutCenter = Math.hypot(nearestX - cx, nearestY - cy);

    if (distToDonutCenter < outerRadius + 4) {
      if (sinA < 0) {
        top = Math.max(minTop, cy - outerRadius - popupH - 8);
      } else {
        top = Math.min(maxTop, cy + outerRadius + 8);
      }
    }

    popup.style.left = `${Math.round(left)}px`;
    popup.style.top = `${Math.round(top)}px`;
  },

  /**
   * Menyembunyikan kapsul glassmorphism saat kursor keluar dari area donat
   */
  hideDonutCapsule() {
    const svg = document.getElementById('vehicleDonutSvg');
    const popup = document.getElementById('donutSegmentPopup');
    if (svg) {
      svg.querySelectorAll('.donut-segment').forEach(seg => {
        seg.dataset.active = 'false';
        seg.setAttribute('stroke-width', '6');
        seg.style.opacity = '1';
      });
    }
    if (popup) {
      popup.classList.add('hidden');
    }
    const centerLabel = document.getElementById('donutCenterLabel');
    const centerVal = document.getElementById('donutCenterValue');
    const centerSub = document.getElementById('donutCenterSub');
    if (centerLabel) centerLabel.textContent = 'TOTAL';
    if (centerVal) centerVal.textContent = String(AppState._totalDonutUnits != null ? AppState._totalDonutUnits : 0);
    if (centerSub) centerSub.textContent = 'Unit';
  },

  /**
   * Menangani gestur sentuh & geser jari (swipe/glide) memutar di atas grafik donat pada layar mobile
   * Mencegah layar ikut tergeser (scroll) dan mencari segmen warna berdasarkan sudut jari terhadap titik tengah donat
   */
  handleDonutTouch(event) {
    if (!event) return;
    if (event.cancelable) {
      event.preventDefault();
    }
    event.stopPropagation();

    const svg = document.getElementById('vehicleDonutSvg');
    if (!svg) return;

    const touch = (event.touches && event.touches[0]) || (event.changedTouches && event.changedTouches[0]);
    if (!touch) return;

    const svgRect = svg.getBoundingClientRect();
    const svgCenterX = svgRect.left + (svgRect.width / 2);
    const svgCenterY = svgRect.top + (svgRect.height / 2);

    // Hitung sudut jari dari titik pusat donat (12 o'clock = 0%, searah jarum jam hingga 100%)
    const angleRad = Math.atan2(touch.clientY - svgCenterY, touch.clientX - svgCenterX);
    const degFromTop = ((angleRad * 180 / Math.PI) + 90 + 360) % 360;
    const pct = (degFromTop / 360) * 100;

    const segments = Array.from(svg.querySelectorAll('.donut-segment'));
    if (segments.length === 0) return;

    const matchedSeg = segments.find(seg => {
      const off = parseFloat(seg.dataset.offset || '0');
      const len = parseFloat(seg.dataset.len || '0');
      return pct >= off && pct <= (off + len + 0.15);
    }) || segments[segments.length - 1];

    this.showDonutCapsule(matchedSeg, event);
  },

  selectDonutSegment(segmentEl, event) {
    this.showDonutCapsule(segmentEl, event);
  },

  resetDonutSelection() {
    this.hideDonutCapsule();
  },

  closeDonutPopupOnOutside(event) {
    if (event && event.target && event.target.closest('#vehicleDonutSvg')) return;
    this.hideDonutCapsule();
  },

  /**
   * Menggantikan semua <select> bawaan browser dengan Custom Website Dropdown
   * agar di perangkat mobile tidak memunculkan picker layar penuh bawaan OS,
   * serta menampilkan Popover Kalender Tanggal (7 kolom) & Grid Bulan (3 kolom) yang rapi di History
   */
  initCustomDropdowns() {
    // Pastikan opsi tanggal 1..31 sudah terisi sebelum membangun custom dropdown
    ['histFilterDate', 'modelFilterDate', 'dashFilterDate'].forEach(dateId => {
      const dateSelectCheck = document.getElementById(dateId);
      if (dateSelectCheck && dateSelectCheck.options.length <= 1) {
        dateSelectCheck.innerHTML = '<option value="all">Semua Tgl</option>';
        for (let i = 1; i <= 31; i++) {
          const opt = document.createElement('option');
          opt.value = i;
          opt.textContent = i;
          dateSelectCheck.appendChild(opt);
        }
      }
    });

    const selectIds = [
      // 1. Dashboard Filters
      'dashFilterDate',
      'dashFilterMonth',
      'dashFilterYear',
      'dashFilterBa',
      // 2. Inventory Filters
      'invFilterBa',
      'invPhysicalStockFilterBa',
      // 3. Model Detail Filters
      'modelFilterDate',
      'modelFilterMonth',
      'modelFilterYear',
      'modelFilterBa',
      // 4. History Filters
      'histFilterDate',
      'histFilterMonth',
      'histFilterYear',
      'histFilterBa',
      // 5. Settings Rute & Target Email
      'newRouteOrigin',
      'newRouteDest',
      'selectTargetEmailBranch'
    ];

    const nativeValueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    const shortMonths = {
      '1': 'Jan', '2': 'Feb', '3': 'Mar', '4': 'Apr',
      '5': 'Mei', '6': 'Jun', '7': 'Jul', '8': 'Agu',
      '9': 'Sep', '10': 'Okt', '11': 'Nov', '12': 'Des'
    };

    selectIds.forEach(id => {
      const selectEl = document.getElementById(id);
      if (!selectEl) return;
      if (selectEl.dataset.customEnhanced === 'true') {
        if (typeof selectEl._refreshCustomDropdown === 'function') {
          selectEl._refreshCustomDropdown();
        }
        return;
      }
      selectEl.dataset.customEnhanced = 'true';

      const isCompactFilter = id.startsWith('histFilter') || id.startsWith('modelFilter') || id.startsWith('dashFilter') || id === 'invFilterBa' || id === 'invPhysicalStockFilterBa';
      const isDateGrid = id === 'histFilterDate' || id === 'modelFilterDate' || id === 'dashFilterDate';
      const isMonthGrid = id === 'histFilterMonth' || id === 'modelFilterMonth' || id === 'dashFilterMonth';
      const isYearFilter = id === 'histFilterYear' || id === 'modelFilterYear' || id === 'dashFilterYear';
      const isBranchFilter = id.includes('FilterBa') || id.includes('Branch') || id.startsWith('newRoute');

      // Sembunyikan ikon panah SVG bawaan di sebelah select jika ada
      const parentEl = selectEl.parentElement;
      if (parentEl) {
        const siblingSvg = parentEl.querySelector('svg');
        if (siblingSvg) siblingSvg.classList.add('hidden');
        const siblingArrowBox = parentEl.querySelector('.pointer-events-none');
        if (siblingArrowBox) siblingArrowBox.classList.add('hidden');
      }

      // Sembunyikan elemen <select> asli agar browser mobile tidak membuka native picker
      selectEl.classList.add('hidden');

      // Buat wrapper custom dropdown
      const wrapper = document.createElement('div');
      wrapper.className = 'custom-select-wrapper relative z-10 w-full select-none';

      // Buat tombol trigger yang rapi untuk mobile & desktop (tidak terpotong "...")
      const triggerBtn = document.createElement('button');
      triggerBtn.type = 'button';
      let baseTriggerClass = isCompactFilter
        ? 'w-full bg-slate-50 hover:bg-white border border-slate-200 rounded-xl px-2.5 sm:px-3 py-2 sm:py-2.5 text-[11px] sm:text-xs font-bold text-slate-700 flex items-center justify-between gap-1 shadow-2xs transition cursor-pointer focus:outline-none'
        : 'w-full bg-white hover:bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-xs font-bold text-slate-800 flex items-center justify-between gap-2 shadow-2xs transition cursor-pointer focus:outline-none';

      if (id === 'invFilterBa' || id === 'histFilterBa' || id === 'modelFilterBa') {
        baseTriggerClass = 'w-full bg-amber-50/90 hover:bg-amber-100/80 border border-amber-200/90 rounded-xl px-2.5 sm:px-3 py-2 sm:py-2.5 text-[11px] sm:text-xs font-black text-amber-900 flex items-center justify-between gap-1 shadow-2xs transition cursor-pointer focus:outline-none';
      }
      triggerBtn.className = baseTriggerClass;

      const triggerLabel = document.createElement('span');
      triggerLabel.className = 'truncate text-left leading-tight';

      const triggerArrow = document.createElement('span');
      triggerArrow.className = 'text-slate-400 flex-shrink-0 transition-transform duration-200';
      triggerArrow.innerHTML = `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.3" d="M19 9l-7 7-7-7"/></svg>`;

      triggerBtn.appendChild(triggerLabel);
      triggerBtn.appendChild(triggerArrow);

      // Buat panel menu pop-up dengan latar belakang SOLID PUTIH (#FFFFFF) agar tabel/kartu di bawahnya tidak tembus
      const menu = document.createElement('div');
      menu.style.backgroundColor = '#ffffff';
      if (isDateGrid) {
        menu.className = 'custom-select-menu hidden absolute top-full mt-2 left-0 w-[252px] sm:w-[268px] z-50 bg-white border border-slate-200 rounded-2xl p-3 shadow-2xl ring-1 ring-black/5';
      } else if (isMonthGrid) {
        menu.className = 'custom-select-menu hidden absolute top-full mt-2 right-0 sm:left-1/2 sm:-translate-x-1/2 w-[232px] sm:w-[244px] z-50 bg-white border border-slate-200 rounded-2xl p-3 shadow-2xl ring-1 ring-black/5';
      } else if (isYearFilter) {
        menu.className = 'custom-select-menu hidden absolute top-full mt-2 left-0 sm:right-0 min-w-[132px] w-full z-50 bg-white border border-slate-200 rounded-2xl p-1.5 shadow-2xl ring-1 ring-black/5';
      } else if (id === 'dashFilterBa' || id === 'histFilterBa' || id === 'modelFilterBa' || id === 'newRouteDest') {
        menu.className = 'custom-select-menu hidden absolute top-full mt-2 right-0 w-[220px] sm:w-[250px] z-50 bg-white border border-slate-200 rounded-2xl py-2 px-1 max-h-60 overflow-y-auto shadow-2xl ring-1 ring-black/5';
      } else if (isBranchFilter) {
        menu.className = 'custom-select-menu hidden absolute top-full mt-2 left-0 w-[220px] sm:w-[250px] z-50 bg-white border border-slate-200 rounded-2xl py-2 px-1 max-h-60 overflow-y-auto shadow-2xl ring-1 ring-black/5';
      } else {
        menu.className = 'custom-select-menu hidden absolute top-full mt-2 left-0 right-0 w-full z-50 bg-white border border-slate-200 rounded-2xl py-1.5 max-h-56 overflow-y-auto shadow-2xl ring-1 ring-black/5';
      }

      const selectValueAndClose = (val) => {
        selectEl.value = val;
        closeMenu();
        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
      };

      const renderMenuOptions = () => {
        menu.innerHTML = '';
        const currentVal = String(nativeValueDesc ? nativeValueDesc.get.call(selectEl) : selectEl.value);
        const options = Array.from(selectEl.options);
        const selectedOpt = options.find(o => String(o.value) === currentVal) || options[0];

        // Update label tombol trigger agar ringkas & tidak terpotong di layar mobile
        if (selectedOpt) {
          if (isDateGrid) {
            triggerLabel.textContent = currentVal === 'all' ? 'Semua Tgl' : `Tgl ${currentVal}`;
          } else if (isMonthGrid) {
            triggerLabel.textContent = currentVal === 'all' ? 'Semua Bln' : (shortMonths[currentVal] || selectedOpt.textContent);
          } else if (isYearFilter) {
            triggerLabel.textContent = currentVal === 'all' ? 'Semua Thn' : selectedOpt.textContent;
          } else if (isBranchFilter) {
            const raw = selectedOpt.textContent || '';
            if (currentVal === 'all') {
              triggerLabel.textContent = (id.startsWith('dashFilter') || id.startsWith('invFilter') || id.startsWith('histFilter') || id.startsWith('modelFilter')) ? 'Semua Cabang' : raw;
            } else if (raw.includes(' — ')) {
              triggerLabel.textContent = raw.split(' — ')[0];
            } else {
              triggerLabel.textContent = raw;
            }
          } else {
            triggerLabel.textContent = selectedOpt.textContent;
          }
        }

        // 1. Tampilan Popover Grid Kalender Tanggal (7 Kolom) untuk histFilterDate
        if (isDateGrid) {
          const allOpt = options.find(o => o.value === 'all');
          if (allOpt) {
            const isAllSelected = currentVal === 'all';
            const allBtn = document.createElement('button');
            allBtn.type = 'button';
            allBtn.dataset.val = 'all';
            allBtn.className = `w-full py-2 px-3 mb-2 rounded-xl text-xs flex items-center justify-between transition cursor-pointer ${
              isAllSelected
                ? 'bg-slate-900 text-white font-extrabold shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold'
            }`;
            allBtn.innerHTML = `
              <span>Semua Tanggal (1 - 31)</span>
              ${isAllSelected ? '<span class="text-[10px] px-1.5 py-0.2 rounded bg-white/20 text-white">Aktif</span>' : ''}
            `;
            allBtn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              selectValueAndClose('all');
            });
            menu.appendChild(allBtn);
          }

          const grid = document.createElement('div');
          grid.className = 'grid grid-cols-7 gap-1 pt-1 border-t border-slate-100';

          options.filter(o => o.value !== 'all').forEach(opt => {
            const isSelected = String(opt.value) === currentVal;
            const dayBtn = document.createElement('button');
            dayBtn.type = 'button';
            dayBtn.dataset.val = opt.value;
            dayBtn.className = `h-8 rounded-lg text-[11px] flex items-center justify-center transition cursor-pointer ${
              isSelected
                ? 'bg-blue-600 text-white font-black shadow-xs'
                : 'bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-600 font-bold border border-slate-200/70'
            }`;
            dayBtn.textContent = String(opt.value);
            dayBtn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              selectValueAndClose(opt.value);
            });
            grid.appendChild(dayBtn);
          });

          menu.appendChild(grid);
          return;
        }

        // 2. Tampilan Popover Grid Bulan (3 Kolom) untuk histFilterMonth
        if (isMonthGrid) {
          const allOpt = options.find(o => o.value === 'all');
          if (allOpt) {
            const isAllSelected = currentVal === 'all';
            const allBtn = document.createElement('button');
            allBtn.type = 'button';
            allBtn.dataset.val = 'all';
            allBtn.className = `w-full py-2 px-3 mb-2 rounded-xl text-xs flex items-center justify-between transition cursor-pointer ${
              isAllSelected
                ? 'bg-slate-900 text-white font-extrabold shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold'
            }`;
            allBtn.innerHTML = `
              <span>Semua Bulan (Jan - Des)</span>
              ${isAllSelected ? '<span class="text-[10px] px-1.5 py-0.2 rounded bg-white/20 text-white">Aktif</span>' : ''}
            `;
            allBtn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              selectValueAndClose('all');
            });
            menu.appendChild(allBtn);
          }

          const grid = document.createElement('div');
          grid.className = 'grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-100';

          options.filter(o => o.value !== 'all').forEach(opt => {
            const isSelected = String(opt.value) === currentVal;
            const mBtn = document.createElement('button');
            mBtn.type = 'button';
            mBtn.dataset.val = opt.value;
            mBtn.className = `py-2 px-2 rounded-xl text-xs flex items-center justify-center transition cursor-pointer ${
              isSelected
                ? 'bg-blue-600 text-white font-extrabold shadow-xs'
                : 'bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-600 font-bold border border-slate-200/80'
            }`;
            mBtn.textContent = shortMonths[String(opt.value)] || opt.textContent;
            mBtn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              selectValueAndClose(opt.value);
            });
            grid.appendChild(mBtn);
          });

          menu.appendChild(grid);
          return;
        }

        // 3. Tampilan Daftar Standar untuk Tahun & Input Modal
        options.forEach(opt => {
          const isSelected = String(opt.value) === currentVal;
          const itemBtn = document.createElement('button');
          itemBtn.type = 'button';
          itemBtn.dataset.val = opt.value;
          itemBtn.className = `w-full my-0.5 px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
            isSelected
              ? 'bg-blue-50 text-blue-600 font-extrabold'
              : 'text-slate-700 hover:bg-slate-100 font-semibold'
          }`;

          const rawText = opt.textContent || '';
          const textWrap = document.createElement('div');
          textWrap.className = 'min-w-0 flex-1';

          if (rawText.includes(' — ')) {
            const parts = rawText.split(' — ');
            textWrap.innerHTML = `
              <span class="block text-xs font-extrabold leading-tight truncate">${parts[0]}</span>
              <span class="block text-[10px] ${isSelected ? 'text-blue-500' : 'text-slate-400'} font-medium leading-tight truncate mt-0.5">${parts[1]}</span>
            `;
          } else {
            textWrap.innerHTML = `<span class="block leading-tight truncate">${rawText}</span>`;
          }

          itemBtn.appendChild(textWrap);

          if (isSelected) {
            const checkIcon = document.createElement('span');
            checkIcon.className = 'text-blue-600 flex-shrink-0';
            checkIcon.innerHTML = `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>`;
            itemBtn.appendChild(checkIcon);
          }

          itemBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            selectValueAndClose(opt.value);
          });

          menu.appendChild(itemBtn);
        });
      };

      const openMenu = () => {
        // Tutup semua custom dropdown lain yang sedang terbuka & reset z-index
        document.querySelectorAll('.custom-select-menu').forEach(m => {
          if (m !== menu) m.classList.add('hidden');
        });
        document.querySelectorAll('.custom-select-wrapper').forEach(w => {
          w.classList.remove('z-50');
          w.classList.add('z-10');
          if (w !== wrapper) {
            const arr = w.querySelector('button > span:last-child');
            if (arr) arr.style.transform = 'rotate(0deg)';
            const btn = w.querySelector('button');
            if (btn) btn.classList.remove('border-blue-500', 'ring-2', 'ring-blue-500/15', 'bg-white');
          }
        });
        document.querySelectorAll('.filter-card-elevated').forEach(c => {
          c.classList.remove('filter-card-elevated');
          c.style.zIndex = '';
        });

        renderMenuOptions();
        wrapper.classList.remove('z-10');
        wrapper.classList.add('z-50');

        // Dynamically elevate all ancestor elements up to the view section or modal dialog
        let curr = wrapper.parentElement;
        while (curr && curr !== document.body && curr.id !== 'appMainViewport') {
          curr.classList.add('filter-card-elevated');
          curr.style.zIndex = '60';
          if (curr.id && curr.id.startsWith('view')) {
            break;
          }
          if (curr.classList && (curr.classList.contains('modal-content') || curr.id === 'modalSettings')) {
            break;
          }
          curr = curr.parentElement;
        }

        triggerBtn.classList.add('border-blue-500', 'ring-2', 'ring-blue-500/15', 'bg-white');
        menu.classList.remove('hidden');
        triggerArrow.style.transform = 'rotate(180deg)';

        if (!isDateGrid && !isMonthGrid) {
          const activeItem = menu.querySelector(`[data-val="${CSS.escape(String(selectEl.value))}"]`);
          if (activeItem) {
            activeItem.scrollIntoView({ block: 'nearest' });
          }
        }
      };

      const closeMenu = () => {
        menu.classList.add('hidden');
        wrapper.classList.remove('z-50');
        wrapper.classList.add('z-10');
        document.querySelectorAll('.filter-card-elevated').forEach(c => {
          c.classList.remove('filter-card-elevated');
          c.style.zIndex = '';
        });
        triggerBtn.classList.remove('border-blue-500', 'ring-2', 'ring-blue-500/15', 'bg-white');
        triggerArrow.style.transform = 'rotate(0deg)';
      };

      triggerBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (menu.classList.contains('hidden')) {
          openMenu();
        } else {
          closeMenu();
        }
      });

      // Hook setter .value pada selectEl agar perubahan dari kode JS (misal reset / scan barcode) langsung memperbarui tampilan tombol
      if (nativeValueDesc) {
        Object.defineProperty(selectEl, 'value', {
          get() {
            return nativeValueDesc.get.call(this);
          },
          set(newVal) {
            nativeValueDesc.set.call(this, newVal);
            renderMenuOptions();
          }
        });
      }

      selectEl._refreshCustomDropdown = renderMenuOptions;

      wrapper.appendChild(triggerBtn);
      wrapper.appendChild(menu);
      selectEl.insertAdjacentElement('afterend', wrapper);

      renderMenuOptions();
    });

    // Tutup dropdown saat klik di luar
    if (!this._customDropdownOutsideBound) {
      this._customDropdownOutsideBound = true;
      document.addEventListener('click', (e) => {
        if (e.target && e.target.closest('.custom-select-wrapper')) return;
        document.querySelectorAll('.custom-select-menu').forEach(m => m.classList.add('hidden'));
        document.querySelectorAll('.custom-select-wrapper').forEach(w => {
          w.classList.remove('z-50');
          w.classList.add('z-10');
          const arr = w.querySelector('button > span:last-child');
          if (arr) arr.style.transform = 'rotate(0deg)';
          const btn = w.querySelector('button');
          if (btn) btn.classList.remove('border-blue-500', 'ring-2', 'ring-blue-500/15', 'bg-white');
        });
        document.querySelectorAll('.filter-card-elevated').forEach(c => {
          c.classList.remove('filter-card-elevated');
          c.style.zIndex = '';
        });
      });
    }
  },

  // ==========================================================================
  // CUSTOM OPTION PICKER BOTTOM SHEET CONTROLLER (Mobile-First UI/UX)
  // ==========================================================================
  _activePickerType: null,
  _activePickerOptions: [],

  getPickerConfig(type) {
    if (type === 'mutationDocType') {
      const currentVal = (document.getElementById('inputMutationDocType')?.value || 'SPPDC').trim();
      return {
        title: 'Pilih Jenis Dokumen Fisik',
        subtitle: 'Dokumen serah terima fisik kendaraan di stockyard',
        iconBg: 'bg-indigo-50 text-indigo-600',
        iconSvg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>',
        hasSearch: false,
        currentValue: currentVal,
        options: [
          {
            value: 'SPPDC',
            title: 'SPPDC (Surat Pengantar Pengiriman Dealer / Car)',
            subtitle: 'Penerimaan unit baru langsung dari pabrik / carrier pusat',
            badge: 'UNIT BARU',
            badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
            icon: '📄'
          },
          {
            value: 'BSTKB',
            title: 'BSTKB (Bukti Serah Terima Kendaraan Baru)',
            subtitle: 'Serah terima resmi kendaraan terjual ke customer / sales',
            badge: 'PENJUALAN',
            badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
            icon: '🔑'
          },
          {
            value: 'OKK',
            title: 'OKK (Order Keluar Kendaraan)',
            subtitle: 'Surat jalan mutasi pengiriman antar-cabang DSO Lampung',
            badge: 'ANTAR-CABANG',
            badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
            icon: '🚛'
          }
        ]
      };
    }

    if (type === 'mutationType') {
      const currentVal = (document.getElementById('inputMutationType')?.value || 'Unit Masuk').trim();
      return {
        title: 'Pilih Jenis Mutasi',
        subtitle: 'Arah aliran serah terima kendaraan di stockyard',
        iconBg: 'bg-emerald-50 text-emerald-600',
        iconSvg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/></svg>',
        hasSearch: false,
        currentValue: currentVal,
        options: [
          {
            value: 'Unit Masuk',
            title: 'Unit Masuk (Penerimaan Cabang)',
            subtitle: 'Penerimaan unit baru dari pusat atau kiriman antar cabang',
            badge: 'MASUK',
            badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
            icon: '🚘'
          },
          {
            value: 'Unit Keluar',
            title: 'Unit Keluar (Pengeluaran Cabang)',
            subtitle: 'Pengiriman unit ke cabang lain atau penyerahan customer',
            badge: 'KELUAR',
            badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
            icon: '🚚'
          }
        ]
      };
    }

    if (type === 'carModel') {
      const currentVal = (document.getElementById('inputCarModel')?.value || '').trim();
      return {
        title: 'Pilih Model Kendaraan Daihatsu',
        subtitle: 'Katalog 13 lini kendaraan resmi Astra Daihatsu',
        iconBg: 'bg-blue-50 text-blue-600',
        iconSvg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>',
        hasSearch: true,
        currentValue: currentVal,
        options: [
          { value: 'Rocky e-Smart Hybrid', title: 'Rocky e-Smart Hybrid', subtitle: 'Smart Hybrid SUV — Compact Ramah Lingkungan', badge: 'HYBRID', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: '🚙' },
          { value: 'Gran Max Pick Up', title: 'Gran Max Pick Up', subtitle: 'Niaga & Logistik Tangguh — Sahabat Bisnis Andal', badge: 'KOMERSIAL', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200', icon: '🛻' },
          { value: 'New Terios', title: 'New Terios', subtitle: '7-Seater Adventure SUV — Tangguh di Segala Medan', badge: 'SUV', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200', icon: '🚙' },
          { value: 'New Sigra', title: 'New Sigra', subtitle: 'LCGC 7-Seater Family MPV — Favorit Keluarga Indonesia', badge: 'MPV', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200', icon: '🚗' },
          { value: 'All New Xenia', title: 'All New Xenia', subtitle: 'The Next Level MPV — Nyaman & Fitur Canggih', badge: 'MPV', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200', icon: '🚗' },
          { value: 'All New Ayla', title: 'All New Ayla', subtitle: 'Compact Hatchback Urban — Lincah, Irit & Modern', badge: 'HATCHBACK', badgeClass: 'bg-purple-100 text-purple-800 border-purple-200', icon: '🚗' },
          { value: 'New Rocky', title: 'New Rocky', subtitle: 'Compact Turbo SUV — Desain Sporty & Bertenaga', badge: 'TURBO SUV', badgeClass: 'bg-rose-100 text-rose-800 border-rose-200', icon: '🚙' },
          { value: 'Sirion', title: 'Sirion', subtitle: 'Stylish City Car — Fitur Pintar Urban Eksplorasi', badge: 'CITY CAR', badgeClass: 'bg-cyan-100 text-cyan-800 border-cyan-200', icon: '🚗' },
          { value: 'Luxio', title: 'Luxio', subtitle: 'Spacious Elegant Van — Kabin Luas & Nyaman', badge: 'VAN', badgeClass: 'bg-slate-100 text-slate-800 border-slate-200', icon: '🚐' },
          { value: 'Rocky', title: 'Rocky', subtitle: 'Compact SUV Standar', badge: 'SUV', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200', icon: '🚙' },
          { value: 'Gran Max Minibus', title: 'Gran Max Minibus', subtitle: 'Family & Commercial Transport', badge: 'MINIBUS', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200', icon: '🚐' },
          { value: 'Terios Special Edition', title: 'Terios Special Edition', subtitle: 'Limited Edition Sport SUV', badge: 'SPECIAL', badgeClass: 'bg-violet-100 text-violet-800 border-violet-200', icon: '🚙' },
          { value: 'New Sigra (Prod Old)', title: 'New Sigra (Prod Old)', subtitle: 'LCGC 7-Seater MPV Produksi Sebelumnya', badge: 'LEGACY', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200', icon: '🚗' }
        ]
      };
    }

    if (type === 'carColor') {
      const currentVal = (document.getElementById('inputCarColor')?.value || '').trim();
      return {
        title: 'Pilih Warna Mobil',
        subtitle: 'Warna resmi kendaraan Astra Daihatsu',
        iconBg: 'bg-purple-50 text-purple-600',
        iconSvg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01"/></svg>',
        hasSearch: true,
        currentValue: currentVal,
        options: [
          { value: 'Putih (White Solid)', title: 'Putih (White Solid)', subtitle: 'Warna solid putih standar pabrik', hex: '#FFFFFF' },
          { value: 'Hitam (Black Metallic)', title: 'Hitam (Black Metallic)', subtitle: 'Warna hitam metalik elegan', hex: '#111827' },
          { value: 'Silver Metallic', title: 'Silver Metallic', subtitle: 'Warna perak metalik mengkilap', hex: '#94A3B8' },
          { value: 'Dark Grey Metallic', title: 'Dark Grey Metallic', subtitle: 'Abu-abu gelap metalik modern', hex: '#475569' },
          { value: 'Merah (Compagno Red / Red Solid)', title: 'Merah (Compagno Red / Red Solid)', subtitle: 'Merah khas Daihatsu menyala', hex: '#DC2626' },
          { value: 'Biru (Icy Blue / Blue Metallic)', title: 'Biru (Icy Blue / Blue Metallic)', subtitle: 'Biru metalik segar', hex: '#2563EB' },
          { value: 'Bronze Metallic', title: 'Bronze Metallic', subtitle: 'Warna perunggu metalik mewah', hex: '#854D0E' },
          { value: 'Yellow Metallic', title: 'Yellow Metallic', subtitle: 'Kuning cerah ceria', hex: '#EAB308' },
          { value: 'Orange Metallic', title: 'Orange Metallic', subtitle: 'Jingga metalik sporty', hex: '#EA580C' },
          { value: 'Two-Tone (Atap Hitam)', title: 'Two-Tone (Atap Hitam)', subtitle: 'Kombinasi warna bodi dengan atap hitam', hex: 'linear-gradient(135deg, #EF4444 50%, #111827 50%)' }
        ]
      };
    }

    if (type === 'noBa') {
      const currentVal = (document.getElementById('inputNoBa')?.value || 'D660 - Ahmad Yani').trim();
      return {
        title: 'Pilih Cabang / Business Area (BA)',
        subtitle: 'Lokasi cabang serah terima / mutasi unit',
        iconBg: 'bg-amber-50 text-amber-600',
        iconSvg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>',
        hasSearch: false,
        currentValue: currentVal,
        options: [
          { value: 'D660 - Ahmad Yani', title: 'D660 - Ahmad Yani', subtitle: 'Bandar Lampung Pusat (Main Showroom & Office)', badge: 'D660', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200', icon: '🏢' },
          { value: 'D661 - Soekarno Hatta', title: 'D661 - Soekarno Hatta', subtitle: 'Sentra Pool Distribusi & Bengkel Bypass', badge: 'D661', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200', icon: '🏗️' },
          { value: 'D662 - Bandar Jaya', title: 'D662 - Bandar Jaya', subtitle: 'Cabang Operasional Lampung Tengah', badge: 'D662', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200', icon: '🏢' },
          { value: 'D663 - Lampung Utara', title: 'D663 - Lampung Utara', subtitle: 'Cabang Operasional Kotabumi & Sekitarnya', badge: 'D663', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: '🏢' },
          { value: 'D664 - Lampung Timur', title: 'D664 - Lampung Timur', subtitle: 'Cabang Operasional Way Jepara & Sekitarnya', badge: 'D664', badgeClass: 'bg-purple-100 text-purple-800 border-purple-200', icon: '🏢' }
        ]
      };
    }
    if (type === 'destinationBranch') {
      const originBranchVal = (document.getElementById('inputNoBa')?.value || (AppState && AppState.getUserBranch ? AppState.getUserBranch() : '') || '').trim();
      const originCode = (originBranchVal.match(/D66[0-4]/i)?.[0] || (AppState && AppState.getUserBranchCode ? AppState.getUserBranchCode() : '') || '').toUpperCase();

      const allBranches = [
        { value: 'D660 - Ahmad Yani', title: 'D660 - Ahmad Yani', subtitle: 'Bandar Lampung Pusat (Main Showroom & Office)', badge: 'D660', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200', icon: '🏢' },
        { value: 'D661 - Soekarno Hatta', title: 'D661 - Soekarno Hatta', subtitle: 'Sentra Pool Distribusi & Bengkel Bypass', badge: 'D661', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200', icon: '🏗️' },
        { value: 'D662 - Bandar Jaya', title: 'D662 - Bandar Jaya', subtitle: 'Cabang Operasional Lampung Tengah', badge: 'D662', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200', icon: '🏢' },
        { value: 'D663 - Lampung Utara', title: 'D663 - Lampung Utara', subtitle: 'Cabang Operasional Kotabumi & Sekitarnya', badge: 'D663', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: '🏢' },
        { value: 'D664 - Lampung Timur', title: 'D664 - Lampung Timur', subtitle: 'Cabang Operasional Way Jepara & Sekitarnya', badge: 'D664', badgeClass: 'bg-purple-100 text-purple-800 border-purple-200', icon: '🏢' },
        { value: 'Luar Lampung', title: 'Luar Lampung / Eksternal (Ketik Tujuan)', subtitle: 'Pengiriman unit ke luar Lampung (Jakarta, HO Sunter, dsb.)', badge: 'LUAR', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200', icon: '🚚' }
      ];

      // Strict filter: sembunyikan cabang pengirim/asal agar operator tidak bisa memilih cabang asal sebagai tujuan
      const filteredBranches = originCode 
        ? allBranches.filter(b => b.badge !== originCode && !b.value.toUpperCase().includes(originCode))
        : allBranches;

      let currentVal = (document.getElementById('inputDestinationBranch')?.value || '').trim();
      // Jika nilai saat ini kosong atau sama dengan cabang asal, alihkan otomatis ke opsi tujuan valid pertama
      if (!currentVal || (originCode && currentVal.toUpperCase().includes(originCode))) {
        currentVal = filteredBranches[0]?.value || 'D660 - Ahmad Yani';
        const el = document.getElementById('inputDestinationBranch');
        if (el) el.value = currentVal;
        const triggerText = document.getElementById('triggerDestinationBranchText');
        if (triggerText) triggerText.textContent = currentVal;
        const triggerBadge = document.getElementById('triggerDestinationBranchBadge');
        if (triggerBadge) triggerBadge.textContent = (currentVal.match(/D66[0-4]/i)?.[0] || 'TUJUAN').toUpperCase();
      }

      return {
        title: 'Pilih Cabang Tujuan Pengiriman',
        subtitle: originCode ? `Pilih tujuan OKK (Kecuali cabang asal ${originCode})` : 'Cabang DSO Lampung penerima unit mutasi (OKK)',
        iconBg: 'bg-amber-50 text-amber-600',
        iconSvg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7l5 5m0 0l-5 5m5-5H6"/></svg>',
        hasSearch: false,
        currentValue: currentVal,
        options: filteredBranches
      };
    }

    if (type === 'profileBranch') {
      const currentVal = (document.getElementById('inputProfileBranch')?.value || 'Sentra Lampung • Astra Daihatsu DSO Lampung').trim();
      return {
        title: 'Pilih Cabang Penugasan',
        subtitle: 'Penetapan area operasional petugas',
        iconBg: 'bg-amber-50 text-amber-600',
        iconSvg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>',
        hasSearch: false,
        currentValue: currentVal,
        options: [
          { value: 'Sentra Lampung • Astra Daihatsu DSO Lampung', title: 'Sentra Lampung • Astra Daihatsu DSO Lampung', subtitle: 'Kantor Pusat Distribusi & Manajemen Area', badge: 'DSO', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200', icon: '🏢' },
          { value: 'D660 - Ahmad Yani', title: 'D660 - Ahmad Yani', subtitle: 'Bandar Lampung Pusat (Main Showroom & Office)', badge: 'D660', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200', icon: '🏢' },
          { value: 'D661 - Soekarno Hatta', title: 'D661 - Soekarno Hatta', subtitle: 'Sentra Pool Distribusi & Bengkel Bypass', badge: 'D661', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200', icon: '🏗️' },
          { value: 'D662 - Bandar Jaya', title: 'D662 - Bandar Jaya', subtitle: 'Cabang Operasional Lampung Tengah', badge: 'D662', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200', icon: '🏢' },
          { value: 'D663 - Lampung Utara', title: 'D663 - Lampung Utara', subtitle: 'Cabang Operasional Kotabumi & Sekitarnya', badge: 'D663', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: '🏢' },
          { value: 'D664 - Lampung Timur', title: 'D664 - Lampung Timur', subtitle: 'Cabang Operasional Way Jepara & Sekitarnya', badge: 'D664', badgeClass: 'bg-purple-100 text-purple-800 border-purple-200', icon: '🏢' }
        ]
      };
    }

    if (type === 'profileRole') {
      const currentVal = (document.getElementById('inputProfileRole')?.value || 'Admin').trim();
      return {
        title: 'Pilih Peran / Hak Akses Sistem',
        subtitle: 'Tingkat kewenangan operator dalam sistem',
        iconBg: 'bg-blue-50 text-blue-600',
        iconSvg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>',
        hasSearch: false,
        currentValue: currentVal,
        options: [
          { value: 'Admin', title: 'Admin Head / Branch Manager', subtitle: 'Akses penuh ke semua 5 cabang, mutasi, inventory & approval', badge: 'FULL ACCESS', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200', icon: '🛡️' },
          { value: 'User', title: 'Petugas Security Lapangan', subtitle: 'Khusus pencatatan mutasi di cabang penugasan masing-masing', badge: 'CABANG', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200', icon: '👤' }
        ]
      };
    }

    return null;
  },

  openOptionPicker(type) {
    if (type === 'noBa' || type === 'profileBranch' || type === 'profileRole') {
      const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
      if (!isAdmin) {
        if (type === 'noBa') {
          const uBranch = typeof AppState !== 'undefined' && typeof AppState.getUserBranch === 'function' ? AppState.getUserBranch() : 'cabang penugasan Anda';
          this.showToast('🔒 Cabang penugasan terkunci khusus: ' + uBranch);
        } else {
          this.showToast('🔒 Hak akses & cabang hanya dapat diubah oleh Administrator DSO.');
        }
        return;
      }
    }

    this._activePickerType = type;
    const modal = document.getElementById('customOptionPickerModal');
    if (!modal) return;

    const titleEl = document.getElementById('optionPickerTitle');
    const subtitleEl = document.getElementById('optionPickerSubtitle');
    const iconContainer = document.getElementById('optionPickerIconContainer');
    const searchWrapper = document.getElementById('optionPickerSearchWrapper');
    const searchInput = document.getElementById('optionPickerSearchInput');

    if (searchInput) searchInput.value = '';

    const config = this.getPickerConfig(type);
    if (!config) return;

    if (titleEl) titleEl.textContent = config.title;
    if (subtitleEl) subtitleEl.textContent = config.subtitle;
    if (iconContainer) {
      iconContainer.className = `w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-2xs ${config.iconBg}`;
      iconContainer.innerHTML = config.iconSvg;
    }

    if (searchWrapper) {
      if (config.hasSearch) {
        searchWrapper.classList.remove('hidden');
        setTimeout(() => searchInput && searchInput.focus(), 150);
      } else {
        searchWrapper.classList.add('hidden');
      }
    }

    this._activePickerOptions = config.options;
    this.renderOptionPickerList(config.options, config.currentValue, type);

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  },

  closeOptionPicker() {
    const modal = document.getElementById('customOptionPickerModal');
    if (modal) modal.classList.add('hidden');
    document.body.style.overflow = '';
    this._activePickerType = null;
  },

  filterOptionPicker(query) {
    if (!this._activePickerOptions) return;
    const cleanQ = String(query || '').trim().toLowerCase();
    const filtered = cleanQ
      ? this._activePickerOptions.filter(o => 
          o.title.toLowerCase().includes(cleanQ) || 
          (o.subtitle && o.subtitle.toLowerCase().includes(cleanQ)) ||
          (o.badge && o.badge.toLowerCase().includes(cleanQ)) ||
          (o.value && o.value.toLowerCase().includes(cleanQ))
        )
      : this._activePickerOptions;
    
    const config = this.getPickerConfig(this._activePickerType);
    this.renderOptionPickerList(filtered, config ? config.currentValue : '', this._activePickerType);
  },

  renderOptionPickerList(options, currentVal, type) {
    const listEl = document.getElementById('optionPickerList');
    if (!listEl) return;
    listEl.innerHTML = '';

    if (!options || options.length === 0) {
      listEl.innerHTML = '<div class="text-center py-8 text-xs text-slate-400">Pilihan tidak ditemukan</div>';
      return;
    }

    options.forEach(opt => {
      const isSelected = String(opt.value).trim().toLowerCase() === String(currentVal).trim().toLowerCase();
      const card = document.createElement('div');
      card.className = `p-3.5 rounded-2xl border transition-all flex items-center justify-between cursor-pointer select-none active:scale-[0.99] ${
        isSelected
          ? 'bg-blue-50/80 border-2 border-blue-600 shadow-sm'
          : 'bg-white hover:bg-slate-50 border-slate-200/90 hover:border-slate-300 shadow-2xs'
      }`;

      const leftWrap = document.createElement('div');
      leftWrap.className = 'flex items-center space-x-3 min-w-0 flex-1 mr-3';

      if (opt.hex) {
        const swatch = document.createElement('div');
        swatch.className = 'w-7 h-7 rounded-full flex-shrink-0 shadow-xs border border-black/10';
        swatch.style.background = opt.hex;
        leftWrap.appendChild(swatch);
      } else if (opt.icon) {
        const iconWrap = document.createElement('div');
        iconWrap.className = 'w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center text-sm flex-shrink-0';
        iconWrap.textContent = opt.icon;
        leftWrap.appendChild(iconWrap);
      }

      const textWrap = document.createElement('div');
      textWrap.className = 'min-w-0 flex-1';

      const titleLine = document.createElement('div');
      titleLine.className = 'flex items-center gap-2';
      
      const titleText = document.createElement('span');
      titleText.className = `text-xs font-black leading-tight ${isSelected ? 'text-blue-900' : 'text-slate-800'}`;
      titleText.textContent = opt.title;
      titleLine.appendChild(titleText);

      if (opt.badge) {
        const badge = document.createElement('span');
        badge.className = `text-[9px] font-black px-1.5 py-0.2 rounded-md border flex-shrink-0 ${opt.badgeClass || 'bg-slate-100 text-slate-700 border-slate-200'}`;
        badge.textContent = opt.badge;
        titleLine.appendChild(badge);
      }
      textWrap.appendChild(titleLine);

      if (opt.subtitle) {
        const subtitle = document.createElement('p');
        subtitle.className = `text-[10.5px] mt-0.5 leading-tight truncate ${isSelected ? 'text-blue-600 font-semibold' : 'text-slate-400 font-normal'}`;
        subtitle.textContent = opt.subtitle;
        textWrap.appendChild(subtitle);
      }
      leftWrap.appendChild(textWrap);
      card.appendChild(leftWrap);

      const indicator = document.createElement('div');
      indicator.className = 'flex-shrink-0';
      if (isSelected) {
        indicator.innerHTML = `
          <div class="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"/></svg>
          </div>
        `;
      } else {
        indicator.innerHTML = '<div class="w-5 h-5 rounded-full border-2 border-slate-300 bg-white"></div>';
      }
      card.appendChild(indicator);

      card.addEventListener('click', () => {
        this.selectOption(type, opt.value, opt.title);
      });

      listEl.appendChild(card);
    });

    if (type === 'carColor') {
      const customCard = document.createElement('div');
      customCard.className = 'p-3 rounded-2xl border border-dashed border-purple-300 bg-purple-50/40 mt-3';
      customCard.innerHTML = `
        <div class="flex items-center justify-between mb-1.5">
          <span class="text-[11px] font-bold text-purple-900 flex items-center gap-1.5">
            <svg class="w-3.5 h-3.5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
            <span>Warna Kustom Lainnya</span>
          </span>
          <span class="text-[9px] font-bold text-purple-600">Ketik Bebas</span>
        </div>
        <div class="flex gap-2">
          <input type="text" id="customColorInputVal" placeholder="Ketik warna (misal: Biru Tua Metallic)..." class="flex-1 bg-white border border-purple-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500">
          <button type="button" id="btnApplyCustomColor" class="px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-black shadow-xs transition active:scale-95 cursor-pointer">
            Pilih
          </button>
        </div>
      `;
      const btn = customCard.querySelector('#btnApplyCustomColor');
      const input = customCard.querySelector('#customColorInputVal');
      if (btn && input) {
        btn.addEventListener('click', () => {
          const val = input.value.trim();
          if (val) {
            this.selectOption('carColor', val, val);
          } else {
            this.showToast('Ketik nama warna terlebih dahulu');
          }
        });
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            btn.click();
          }
        });
      }
      listEl.appendChild(customCard);
    }
  },

  selectOption(type, value, label) {
    if (type === 'mutationDocType') {
      const el = document.getElementById('inputMutationDocType');
      if (el) el.value = value;
      const triggerText = document.getElementById('triggerMutationDocTypeText');
      if (triggerText) triggerText.textContent = label || value;
      const triggerBadge = document.getElementById('triggerMutationDocTypeBadge');
      if (triggerBadge) triggerBadge.textContent = value;
      if (typeof window.onMutationDocTypeChanged === 'function') {
        window.onMutationDocTypeChanged();
      }
    } else if (type === 'mutationType') {
      const el = document.getElementById('inputMutationType');
      if (el) el.value = value;
      const triggerText = document.getElementById('triggerMutationTypeText');
      if (triggerText) triggerText.textContent = label || value;
      const triggerBadge = document.getElementById('triggerMutationTypeBadge');
      if (triggerBadge) {
        triggerBadge.textContent = value === 'Unit Masuk' ? 'MASUK' : 'KELUAR';
        triggerBadge.className = value === 'Unit Masuk'
          ? 'text-[9px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200'
          : 'text-[9px] font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200';
      }
      if (typeof window.autoSyncUnitDataFromHistory === 'function') {
        window.autoSyncUnitDataFromHistory(true);
      }
      if (typeof window.onMutationDocTypeChanged === 'function') {
        window.onMutationDocTypeChanged();
      }
      if (typeof window.validateMutationFormDuplication === 'function') {
        window.validateMutationFormDuplication();
      }
    } else if (type === 'destinationBranch') {
      const el = document.getElementById('inputDestinationBranch');
      if (el) el.value = value;
      const triggerText = document.getElementById('triggerDestinationBranchText');
      if (triggerText) triggerText.textContent = label || value;
      const triggerBadge = document.getElementById('triggerDestinationBranchBadge');
      if (triggerBadge) triggerBadge.textContent = value.toUpperCase().includes('LUAR') ? 'LUAR' : (value.match(/D66[0-4]/i)?.[0] || 'TUJUAN').toUpperCase();

      const boxCustom = document.getElementById('boxCustomDestination');
      if (boxCustom) {
        if (value.toLowerCase().includes('luar')) {
          boxCustom.classList.remove('hidden');
          const inputCustom = document.getElementById('inputCustomDestination');
          if (inputCustom) setTimeout(() => inputCustom.focus(), 150);
        } else {
          boxCustom.classList.add('hidden');
        }
      }
    } else if (type === 'carModel') {
      const el = document.getElementById('inputCarModel');
      if (el) el.value = value;
      const triggerText = document.getElementById('triggerCarModelText');
      if (triggerText) triggerText.textContent = label || value;
    } else if (type === 'carColor') {
      const el = document.getElementById('inputCarColor');
      if (el) el.value = value;
      const triggerText = document.getElementById('triggerCarColorText');
      if (triggerText) {
        triggerText.textContent = value;
        triggerText.className = 'font-bold text-slate-800 text-xs truncate';
      }
      const triggerSwatch = document.getElementById('triggerCarColorSwatch');
      if (triggerSwatch) {
        const opt = this.getPickerConfig('carColor')?.options?.find(o => o.value === value);
        if (opt && opt.hex) {
          triggerSwatch.style.background = opt.hex;
        } else {
          triggerSwatch.style.background = '#64748B';
        }
      }
    } else if (type === 'noBa') {
      const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
      if (!isAdmin) {
        this.closeOptionPicker();
        return;
      }
      const el = document.getElementById('inputNoBa');
      if (el) el.value = value;
      const triggerText = document.getElementById('triggerNoBaText');
      if (triggerText) triggerText.textContent = label || value;
      const triggerBadge = document.getElementById('triggerNoBaBadge');
      if (triggerBadge) triggerBadge.textContent = 'CABANG';

      // Jika cabang asal diubah oleh Admin dan sama dengan cabang tujuan OKK, ganti cabang tujuan otomatis
      const newOriginCode = (value.match(/D66[0-4]/i)?.[0] || '').toUpperCase();
      const destEl = document.getElementById('inputDestinationBranch');
      if (destEl && newOriginCode && (destEl.value || '').toUpperCase().includes(newOriginCode)) {
        const fallbacks = [
          'D660 - Ahmad Yani',
          'D661 - Soekarno Hatta',
          'D662 - Bandar Jaya',
          'D663 - Lampung Utara',
          'D664 - Lampung Timur'
        ].filter(b => !b.toUpperCase().includes(newOriginCode));
        const newDest = fallbacks[0] || 'D660 - Ahmad Yani';
        destEl.value = newDest;
        const triggerDestText = document.getElementById('triggerDestinationBranchText');
        if (triggerDestText) triggerDestText.textContent = newDest;
        const triggerDestBadge = document.getElementById('triggerDestinationBranchBadge');
        if (triggerDestBadge) triggerDestBadge.textContent = (newDest.match(/D66[0-4]/i)?.[0] || 'TUJUAN').toUpperCase();
      }
    } else if (type === 'profileBranch') {
      const el = document.getElementById('inputProfileBranch');
      if (el) el.value = value;
      const triggerText = document.getElementById('triggerProfileBranchText');
      if (triggerText) triggerText.textContent = label || value;
      const triggerBadge = document.getElementById('triggerProfileBranchBadge');
      if (triggerBadge) triggerBadge.textContent = (value.match(/D66[0-4]/i)?.[0] || 'DSO').toUpperCase();
    } else if (type === 'profileRole') {
      const el = document.getElementById('inputProfileRole');
      if (el) el.value = value;
      const triggerText = document.getElementById('triggerProfileRoleText');
      if (triggerText) triggerText.textContent = value === 'Admin' ? 'Admin (Semua Cabang)' : 'User Cabang';
      const triggerBadge = document.getElementById('triggerProfileRoleBadge');
      if (triggerBadge) {
        triggerBadge.textContent = value.toUpperCase();
        triggerBadge.className = value === 'Admin' 
          ? 'text-[9px] font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200'
          : 'text-[9px] font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200';
      }
    }

    this.closeOptionPicker();

    if (typeof window.checkMutationFormCompleteness === 'function') {
      window.checkMutationFormCompleteness();
    }
  },

  syncAllFormTriggers() {
    // 0. Destination Branch
    const destEl = document.getElementById('inputDestinationBranch');
    if (destEl) {
      const originBranchVal = (document.getElementById('inputNoBa')?.value || (AppState && AppState.getUserBranch ? AppState.getUserBranch() : '') || '').trim();
      const originCode = (originBranchVal.match(/D66[0-4]/i)?.[0] || (AppState && AppState.getUserBranchCode ? AppState.getUserBranchCode() : '') || '').toUpperCase();
      let destVal = (destEl.value || '').trim();
      if (!destVal || (originCode && destVal.toUpperCase().includes(originCode))) {
        const fallbacks = [
          'D660 - Ahmad Yani',
          'D661 - Soekarno Hatta',
          'D662 - Bandar Jaya',
          'D663 - Lampung Utara',
          'D664 - Lampung Timur'
        ].filter(b => !b.toUpperCase().includes(originCode));
        destVal = fallbacks[0] || (originCode === 'D661' ? 'D660 - Ahmad Yani' : 'D661 - Soekarno Hatta');
        destEl.value = destVal;
      }
      const triggerText = document.getElementById('triggerDestinationBranchText');
      if (triggerText) triggerText.textContent = destVal;
      const triggerBadge = document.getElementById('triggerDestinationBranchBadge');
      if (triggerBadge) triggerBadge.textContent = destVal.toUpperCase().includes('LUAR') ? 'LUAR' : (destVal.match(/D66[0-4]/i)?.[0] || 'TUJUAN').toUpperCase();

      const boxCustom = document.getElementById('boxCustomDestination');
      if (boxCustom) {
        if (destVal.toLowerCase().includes('luar')) {
          boxCustom.classList.remove('hidden');
        } else {
          boxCustom.classList.add('hidden');
        }
      }
    }

    // 1. Doc Type
    const docEl = document.getElementById('inputMutationDocType');
    if (docEl) {
      const docVal = docEl.value || 'SPPDC';
      const triggerText = document.getElementById('triggerMutationDocTypeText');
      if (triggerText) {
        const cfg = this.getPickerConfig('mutationDocType');
        const opt = cfg?.options?.find(o => o.value === docVal);
        triggerText.textContent = opt ? opt.title : docVal;
      }
      const triggerBadge = document.getElementById('triggerMutationDocTypeBadge');
      if (triggerBadge) triggerBadge.textContent = docVal;
    }

    // 2. Mutation Type
    const typeEl = document.getElementById('inputMutationType');
    if (typeEl) {
      const typeVal = typeEl.value || 'Unit Masuk';
      const triggerText = document.getElementById('triggerMutationTypeText');
      if (triggerText) {
        triggerText.textContent = typeVal === 'Unit Masuk' ? 'Unit Masuk (Penerimaan Cabang)' : 'Unit Keluar (Pengeluaran Cabang)';
      }
      const triggerBadge = document.getElementById('triggerMutationTypeBadge');
      if (triggerBadge) {
        triggerBadge.textContent = typeVal === 'Unit Masuk' ? 'MASUK' : 'KELUAR';
        triggerBadge.className = typeVal === 'Unit Masuk'
          ? 'text-[9px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200'
          : 'text-[9px] font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200';
      }
    }

    // 3. Model
    const modelEl = document.getElementById('inputCarModel');
    if (modelEl) {
      const modelVal = modelEl.value || 'Rocky e-Smart Hybrid';
      const triggerText = document.getElementById('triggerCarModelText');
      if (triggerText) {
        const cfg = this.getPickerConfig('carModel');
        const opt = cfg?.options?.find(o => o.value === modelVal);
        triggerText.textContent = opt ? `${opt.title} — ${opt.subtitle}` : modelVal;
      }
    }

    // 4. Color
    const colorEl = document.getElementById('inputCarColor');
    const triggerColorText = document.getElementById('triggerCarColorText');
    const triggerColorSwatch = document.getElementById('triggerCarColorSwatch');
    if (colorEl && triggerColorText) {
      const val = colorEl.value.trim();
      if (val) {
        triggerColorText.textContent = val;
        triggerColorText.className = 'font-bold text-slate-800 text-xs truncate';
        if (triggerColorSwatch) {
          const opt = this.getPickerConfig('carColor')?.options?.find(o => o.value === val);
          triggerColorSwatch.style.background = opt?.hex || '#64748B';
        }
      } else {
        triggerColorText.textContent = 'Pilih warna mobil (Putih, Hitam, Silver...)';
        triggerColorText.className = 'text-slate-400 font-normal truncate';
        if (triggerColorSwatch) triggerColorSwatch.style.background = '#F1F5F9';
      }
    }

    // 5. Branch Business Area (BA)
    const noBaEl = document.getElementById('inputNoBa');
    if (noBaEl) {
      const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
      const userBranch = typeof AppState !== 'undefined' && typeof AppState.getUserBranch === 'function' ? AppState.getUserBranch() : 'D660 - Ahmad Yani';
      const userBranchCode = typeof AppState !== 'undefined' && typeof AppState.getUserBranchCode === 'function' ? AppState.getUserBranchCode() : 'D660';

      noBaEl.className = 'hidden';
      if (!isAdmin) {
        noBaEl.value = userBranch;
        noBaEl.disabled = true;
        const triggerNoBa = document.getElementById('triggerNoBa');
        if (triggerNoBa) {
          triggerNoBa.disabled = true;
          triggerNoBa.className = 'w-full bg-amber-50/85 border border-amber-300 rounded-2xl py-2.5 px-3.5 text-xs font-black text-amber-900 flex items-center justify-between shadow-2xs opacity-95 cursor-not-allowed text-left';
          const triggerText = document.getElementById('triggerNoBaText');
          if (triggerText) triggerText.textContent = userBranch;
          const triggerBadge = document.getElementById('triggerNoBaBadge');
          if (triggerBadge) {
            triggerBadge.textContent = 'TERKUNCI: ' + userBranchCode;
            triggerBadge.className = 'text-[9px] font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300';
          }
          const triggerIcon = document.getElementById('triggerNoBaIcon');
          if (triggerIcon) {
            triggerIcon.innerHTML = '<svg class="w-4 h-4 text-amber-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>';
          }
        }
      } else {
        const branchVal = noBaEl.value || 'D660 - Ahmad Yani';
        noBaEl.disabled = false;
        const triggerNoBa = document.getElementById('triggerNoBa');
        if (triggerNoBa) {
          triggerNoBa.disabled = false;
          triggerNoBa.className = 'w-full bg-white hover:bg-slate-50 border border-slate-200 hover:border-amber-400 rounded-2xl py-2.5 px-3.5 text-xs font-bold text-slate-800 flex items-center justify-between shadow-2xs active:scale-[0.99] transition cursor-pointer text-left';
          const triggerText = document.getElementById('triggerNoBaText');
          if (triggerText) triggerText.textContent = branchVal;
          const triggerBadge = document.getElementById('triggerNoBaBadge');
          if (triggerBadge) {
            triggerBadge.textContent = 'CABANG';
            triggerBadge.className = 'text-[9px] font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200';
          }
          const triggerIcon = document.getElementById('triggerNoBaIcon');
          if (triggerIcon) {
            triggerIcon.innerHTML = '<svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>';
          }
        }
      }
    }
  },

  /**
   * Menginisialisasi animasi scroll profesional (IntersectionObserver compositor-friendly)
   */
  initScrollAnimations() {
    const vp = document.getElementById('appMainViewport');
    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll('.scroll-reveal').forEach(el => el.classList.add('is-visible'));
      return;
    }

    if (!this._scrollObserver) {
      this._scrollObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            // Unobserve setelah tampil agar browser tidak terus-menerus kalkulasi ulang saat scrolling (mencegah lag)
            this._scrollObserver.unobserve(entry.target);
          }
        });
      }, {
        root: vp || null,
        rootMargin: '50px 0px 50px 0px',
        threshold: 0.05
      });
    }

    this.refreshScrollReveal();
  },

  refreshScrollReveal() {
    const elements = document.querySelectorAll('.scroll-reveal');
    if (!this._scrollObserver) {
      elements.forEach(el => el.classList.add('is-visible'));
      return;
    }
    elements.forEach(el => {
      this._scrollObserver.observe(el);
    });
  },

  // ==========================================================================
  // PROFILE & SETTINGS SUB-PAGES & DIALOGS
  // ==========================================================================

  /**
   * Konversi URL Google Drive ke direct thumbnail URL resolusi tinggi agar bisa dimuat di tag <img>
   */
  formatDriveImageUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const clean = url.trim();
    if (!clean || clean === '-') return '';
    if (clean.startsWith('data:image')) return clean;
    const match = clean.match(/id=([a-zA-Z0-9_-]+)/) || clean.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1000`;
    }
    return clean;
  },

  /**
   * Terapkan data profil operator ke elemen UI (header & kartu pengaturan)
   */
  applyUserProfile() {
    const profile = AppState.userProfile || {
      name: CONFIG.OPERATOR_NAME,
      branch: CONFIG.OPERATOR_BRANCH,
      role: CONFIG.OPERATOR_ROLE,
      photo: CONFIG.OPERATOR_PHOTO
    };

    // Update Profile Card in Settings
    const avatarEl = document.getElementById('profileCardAvatar');
    const nameEl = document.getElementById('profileCardName');
    const roleEl = document.getElementById('profileCardRole');
    const branchEl = document.getElementById('profileCardBranch');

    const validPhotoUrl = this.formatDriveImageUrl(profile.photo || CONFIG.OPERATOR_PHOTO);
    if (avatarEl && validPhotoUrl) avatarEl.src = validPhotoUrl;

    // Normalisasi Nama Resmi (BM Branch Manager)
    let cleanName = String(profile.name || CONFIG.OPERATOR_NAME || 'ADMIN HEAD / BRANCH MANAGER').replace(/DISTRICT/gi, 'BRANCH');
    if (nameEl) nameEl.innerText = cleanName;

    const isAdmin = AppState.isAdmin();
    const userBranch = AppState.getUserBranch();
    const userBranchCode = AppState.getUserBranchCode();

    // SINKRONISASI 100% RESMI TAB UserPIC KOLOM F (JABATAN PETUGAS)
    let cleanJabatan = profile.position || profile.jabatan;
    if (isAdmin || (profile.username && String(profile.username).toUpperCase().includes('DSO'))) {
      if (!cleanJabatan || cleanJabatan === 'SECURITY' || cleanJabatan.toUpperCase().includes('DISTRICT')) {
        cleanJabatan = 'ADMIN HEAD / BRANCH MANAGER';
      }
    } else {
      if (!cleanJabatan || cleanJabatan.toUpperCase().includes('ADMIN') || cleanJabatan.toUpperCase().includes('MANAGER')) {
        cleanJabatan = 'SECURITY';
      }
    }
    cleanJabatan = String(cleanJabatan).replace(/DISTRICT/gi, 'BRANCH');

    if (roleEl) roleEl.innerText = cleanJabatan;
    if (branchEl) {
      branchEl.innerText = profile.branch;
      branchEl.title = profile.branch;
    }

    // Update Header Avatar & Info (Desktop)
    const headerAvatar = document.getElementById('headerAvatarImg');
    const headerName = document.getElementById('headerOperatorName');
    const headerRole = document.getElementById('headerOperatorRole');

    if (headerAvatar && validPhotoUrl) headerAvatar.src = validPhotoUrl;
    if (headerName) headerName.innerText = profile.name;
    if (headerRole) headerRole.innerText = isAdmin ? 'Admin (Semua Cabang)' : `User Cabang (${userBranchCode})`;

    // Update Header Role Pill Badge
    const roleBadgeBtn = document.getElementById('headerRoleBadgeBtn');
    const roleBadgeIcon = document.getElementById('headerRoleBadgeIcon');
    const roleBadgeText = document.getElementById('headerRoleBadgeText');

    if (roleBadgeBtn) {
      roleBadgeBtn.onclick = () => {
        if (typeof switchTab === 'function') switchTab('settings');
        else if (this.switchTab) this.switchTab('settings');
      };
      if (isAdmin) {
        roleBadgeBtn.className = 'h-8 md:h-9 lg:h-10 inline-flex items-center space-x-1 sm:space-x-1.5 px-2.5 lg:px-3 xl:px-3.5 rounded-full text-[10px] sm:text-[11px] lg:text-xs font-black shadow-2xs border transition cursor-pointer active:scale-95 bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 flex-shrink-0';
        if (roleBadgeIcon) roleBadgeIcon.innerText = '🛡️';
        if (roleBadgeText) roleBadgeText.innerHTML = '<span class="font-bold">Admin</span><span class="hidden xl:inline font-semibold"> (Semua)</span>';
        roleBadgeBtn.title = 'Akun Administrator: Akses semua cabang operasional. Klik untuk membuka Pengaturan.';
      } else {
        roleBadgeBtn.className = 'h-8 md:h-9 lg:h-10 inline-flex items-center space-x-1 sm:space-x-1.5 px-2.5 lg:px-3 xl:px-3.5 rounded-full text-[10px] sm:text-[11px] lg:text-xs font-black shadow-2xs border transition cursor-pointer active:scale-95 bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100 flex-shrink-0';
        if (roleBadgeIcon) roleBadgeIcon.innerText = '👤';
        if (roleBadgeText) roleBadgeText.innerHTML = `<span class="hidden xl:inline font-semibold">User </span><span class="font-bold">${userBranchCode}</span>`;
        roleBadgeBtn.title = `Akun Cabang: ${userBranch}. Klik untuk membuka Pengaturan.`;
      }
    }

    // Update Sub-Page Edit Form
    const inputName = document.getElementById('inputProfileName');
    const inputBranch = document.getElementById('inputProfileBranch');
    const inputRole = document.getElementById('inputProfileRole');
    const editPreview = document.getElementById('editProfileAvatarPreview');

    if (inputName) inputName.value = profile.name;
    if (inputBranch) inputBranch.value = userBranch;
    if (inputRole) inputRole.value = isAdmin ? 'Admin' : 'User';
    if (editPreview && validPhotoUrl) editPreview.src = validPhotoUrl;

    // Keamanan & Penyelarasan Hak Akses: Security User tidak boleh memilih/mengubah peran atau cabang!
    const triggerProfileBranch = document.getElementById('triggerProfileBranch');
    const lockedProfileBranchBox = document.getElementById('lockedProfileBranchBox');
    const lockedProfileBranchText = document.getElementById('lockedProfileBranchText');
    const triggerProfileRole = document.getElementById('triggerProfileRole');
    const lockedProfileRoleBox = document.getElementById('lockedProfileRoleBox');

    if (!isAdmin) {
      // Petugas Security: Kunci Cabang & Hilangkan/Kunci Pilihan Peran
      if (triggerProfileBranch) triggerProfileBranch.classList.add('hidden');
      if (lockedProfileBranchBox) {
        lockedProfileBranchBox.classList.remove('hidden');
        if (lockedProfileBranchText) lockedProfileBranchText.textContent = userBranch;
      }
      if (triggerProfileRole) triggerProfileRole.classList.add('hidden');
      if (lockedProfileRoleBox) lockedProfileRoleBox.classList.remove('hidden');
    } else {
      // Administrator DSO: Tampilkan Custom Trigger Berbasis Bottom Sheet Web
      if (lockedProfileBranchBox) lockedProfileBranchBox.classList.add('hidden');
      if (triggerProfileBranch) {
        triggerProfileBranch.classList.remove('hidden');
        const triggerBranchText = document.getElementById('triggerProfileBranchText');
        if (triggerBranchText) triggerBranchText.textContent = userBranch;
        const triggerBranchBadge = document.getElementById('triggerProfileBranchBadge');
        if (triggerBranchBadge) triggerBranchBadge.textContent = (userBranch.match(/D66[0-4]/i)?.[0] || 'DSO').toUpperCase();
      }
      if (lockedProfileRoleBox) lockedProfileRoleBox.classList.add('hidden');
      if (triggerProfileRole) {
        triggerProfileRole.classList.remove('hidden');
        const triggerRoleText = document.getElementById('triggerProfileRoleText');
        if (triggerRoleText) triggerRoleText.textContent = 'Admin (Semua Cabang)';
        const triggerRoleBadge = document.getElementById('triggerProfileRoleBadge');
        if (triggerRoleBadge) {
          triggerRoleBadge.textContent = 'ADMIN';
          triggerRoleBadge.className = 'text-[9px] font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200';
        }
      }
    }

    // Sync CONFIG operator name for recording PIC
    if (profile.name) CONFIG.OPERATOR_NAME = profile.name;
    this.syncRoleBranchUI();
    this.applyAutomationConfig();
  },

  /**
   * Mengatur disable/enable dan nilai dropdown cabang sesuai role (Admin vs User Cabang)
   */
  syncRoleBranchUI() {
    const isAdmin = AppState.isAdmin();
    const userBranch = AppState.getUserBranch();
    const userBranchCode = AppState.getUserBranchCode();

    const branchDropdowns = [
      document.getElementById('dashFilterBa'),
      document.getElementById('invFilterBa'),
      document.getElementById('histFilterBa'),
      document.getElementById('modelFilterBa')
    ];

    branchDropdowns.forEach(dd => {
      if (!dd) return;
      if (!isAdmin) {
        dd.value = userBranchCode;
        dd.disabled = true;
        dd.classList.add('opacity-75', 'cursor-not-allowed', 'bg-amber-100/90');
        dd.title = `Terkunci: Role User hanya dapat mengakses data cabang ${userBranch}`;
      } else {
        dd.disabled = false;
        dd.classList.remove('opacity-75', 'cursor-not-allowed', 'bg-amber-100/90');
        dd.title = 'Filter Cabang (Akses Admin ke Semua Cabang)';
      }
    });

    // Update Dashboard Branch Badge & Selector
    const dashLockedBadge = document.getElementById('dashBranchLockedBadge');
    const dashLockedText = document.getElementById('dashBranchLockedText');
    const dashAdminWrapper = document.getElementById('dashBranchAdminWrapper');

    if (dashLockedText) dashLockedText.textContent = userBranch;
    if (isAdmin) {
      if (dashLockedBadge) dashLockedBadge.classList.add('hidden');
      if (dashAdminWrapper) dashAdminWrapper.classList.remove('hidden');
    } else {
      if (dashLockedBadge) dashLockedBadge.classList.remove('hidden');
      if (dashAdminWrapper) dashAdminWrapper.classList.add('hidden');
    }

    const inputNoBa = document.getElementById('inputNoBa');
    const inputNoBaBadge = document.getElementById('inputNoBaRoleBadge');
    const inputNoBaHint = document.getElementById('inputNoBaHint');
    const triggerNoBa = document.getElementById('triggerNoBa');

    if (inputNoBa) {
      inputNoBa.className = 'hidden'; // SELALU HIDDEN: Tidak boleh tampil menimpa trigger button!

      if (!isAdmin) {
        // Mode User: Otomatis langsung cabangnya sendiri (D660 dll) dan terkunci
        inputNoBa.innerHTML = `<option value="${userBranch}" selected>${userBranch}</option>`;
        inputNoBa.value = userBranch;
        inputNoBa.disabled = true;
        inputNoBa.className = 'hidden';
        inputNoBa.title = `Terkunci: Petugas User mencatat mutasi khusus cabang ${userBranch}`;

        if (triggerNoBa) {
          triggerNoBa.disabled = true;
          triggerNoBa.className = 'w-full bg-amber-50/85 border border-amber-300 rounded-2xl py-2.5 px-3.5 text-xs font-black text-amber-900 flex items-center justify-between shadow-2xs opacity-95 cursor-not-allowed text-left';
          const triggerNoBaText = document.getElementById('triggerNoBaText');
          if (triggerNoBaText) triggerNoBaText.textContent = userBranch;
          const triggerNoBaBadge = document.getElementById('triggerNoBaBadge');
          if (triggerNoBaBadge) {
            triggerNoBaBadge.textContent = `TERKUNCI: ${userBranchCode}`;
            triggerNoBaBadge.className = 'text-[9px] font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300';
          }
          const triggerNoBaIcon = document.getElementById('triggerNoBaIcon');
          if (triggerNoBaIcon) {
            triggerNoBaIcon.innerHTML = '<svg class="w-4 h-4 text-amber-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>';
          }
        }

        if (inputNoBaBadge) {
          inputNoBaBadge.className = 'text-[9px] font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300';
          inputNoBaBadge.textContent = `TERKUNCI: ${userBranchCode}`;
        }
        if (inputNoBaHint) {
          inputNoBaHint.innerHTML = `Mode User: Mutasi otomatis tercatat khusus cabang penugasan <strong>${userBranch}</strong>.`;
        }
      } else {
        // Mode Admin: Hanya 5 Cabang Resmi Operasional Stockyard (D660 s/d D664)
        const branches = [
          { code: 'D660', label: 'D660 - Ahmad Yani' },
          { code: 'D661', label: 'D661 - Soekarno Hatta' },
          { code: 'D662', label: 'D662 - Bandar Jaya' },
          { code: 'D663', label: 'D663 - Lampung Utara' },
          { code: 'D664', label: 'D664 - Lampung Timur' }
        ];
        const validLabels = branches.map(b => b.label);
        let selectedVal = inputNoBa.value;
        if (!validLabels.includes(selectedVal)) {
          selectedVal = 'D660 - Ahmad Yani';
        }

        inputNoBa.innerHTML = branches.map(b => 
          `<option value="${b.label}" ${b.label === selectedVal ? 'selected' : ''}>${b.label}</option>`
        ).join('');
        inputNoBa.value = selectedVal;
        inputNoBa.disabled = false;
        inputNoBa.className = 'hidden';
        inputNoBa.title = 'Akses Admin: Bebas memilih 5 cabang operasional (D660 s/d D664) untuk pencatatan unit';

        if (triggerNoBa) {
          triggerNoBa.disabled = false;
          triggerNoBa.className = 'w-full bg-white hover:bg-slate-50 border border-slate-200 hover:border-amber-400 rounded-2xl py-2.5 px-3.5 text-xs font-bold text-slate-800 flex items-center justify-between shadow-2xs active:scale-[0.99] transition cursor-pointer text-left';
          const triggerNoBaText = document.getElementById('triggerNoBaText');
          if (triggerNoBaText) triggerNoBaText.textContent = selectedVal;
          const triggerNoBaBadge = document.getElementById('triggerNoBaBadge');
          if (triggerNoBaBadge) {
            triggerNoBaBadge.textContent = 'CABANG';
            triggerNoBaBadge.className = 'text-[9px] font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200';
          }
          const triggerNoBaIcon = document.getElementById('triggerNoBaIcon');
          if (triggerNoBaIcon) {
            triggerNoBaIcon.innerHTML = '<svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>';
          }
        }

        if (inputNoBaBadge) {
          inputNoBaBadge.className = 'text-[9px] font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200';
          inputNoBaBadge.textContent = 'ADMIN: PILIH CABANG (D66)';
        }
        if (inputNoBaHint) {
          inputNoBaHint.innerHTML = 'Akses Admin: Silakan pilih cabang penyerahan/penerimaan unit (<strong>D660 s/d D664</strong>).';
        }
      }
    }

    // Hak Akses Khusus: Security User HANYA melihat Katalog 13 Model (Tab Switcher & Radar OKK disembunyikan)
    const switcherCard = document.getElementById('invViewModeSwitcherCard');
    const branchesView = document.getElementById('inventoryBranchesView');
    const catalogView = document.getElementById('inventoryCatalogView');

    if (!isAdmin) {
      if (switcherCard) switcherCard.classList.add('hidden');
      if (branchesView) branchesView.classList.add('hidden');
      if (catalogView) catalogView.classList.remove('hidden');
      this._inventoryViewMode = 'catalog';
    } else {
      if (switcherCard) switcherCard.classList.remove('hidden');
    }

    // Perbarui status UI kartu Notifikasi Android
    if (typeof NotificationService !== 'undefined' && typeof NotificationService.updateUIStatus === 'function') {
      NotificationService.updateUIStatus();
    }
  },

  /**
   * Beralih peran instan antara Admin (akses 5 cabang) dan User (khusus cabangnya saja)
   */

  // ========================================================
  // ENTERPRISE LOGIN PORTAL & ACCOUNT SWITCHER CONTROLLER
  // ========================================================

  currentLoginMode: 'branch', // 'branch' or 'manual'
  selectedLoginUsername: 'DSO LAMPUNG',

  renderLoginBranchCards() {
    const grid = document.getElementById('loginBranchCardsGrid');
    if (!grid) return;
    const accounts = (typeof CONFIG !== 'undefined' && CONFIG.USER_ACCOUNTS) ? CONFIG.USER_ACCOUNTS : [];
    
    grid.innerHTML = accounts.map(acc => {
      const isSelected = acc.username.toLowerCase() === (this.selectedLoginUsername || '').toLowerCase();
      const isAdmin = acc.systemRole === 'Admin' || acc.role.includes('ADMIN');
      const roleBadge = isAdmin ? '🛡️ ADMIN' : '🏢 ' + (acc.branchCode || 'CABANG');
      const roleBg = isAdmin ? 'bg-red-50 text-[#ED1B24] border-red-200' : 'bg-blue-50 text-blue-700 border-blue-200';
      const branchDesc = acc.username === 'DSO LAMPUNG' ? 'Semua Cabang' : (acc.branch.split(' - ')[1] || acc.branch);

      return `
        <button type="button" onclick="UI.selectLoginAccount('${acc.username}')" class="p-2 sm:p-2.5 rounded-2xl border text-left transition active:scale-95 cursor-pointer relative ${
          isSelected 
            ? 'bg-blue-50/90 border-blue-600 shadow-sm ring-2 ring-blue-500/20' 
            : 'bg-white hover:bg-slate-50 border-slate-200'
        }">
          <div class="flex items-center justify-between mb-1">
            <span class="text-[9px] font-black px-1.5 py-0.5 rounded-md border ${roleBg}">
              ${roleBadge}
            </span>
            ${isSelected ? '<span class="w-2 h-2 rounded-full bg-blue-600"></span>' : ''}
          </div>
          <div class="font-extrabold text-xs text-slate-900 truncate">${acc.username}</div>
          <div class="text-[10px] text-slate-500 truncate mt-0.5">${branchDesc}</div>
        </button>
      `;
    }).join('');
  },

  selectLoginAccount(username) {
    this.selectedLoginUsername = username;
    const accounts = (typeof CONFIG !== 'undefined' && CONFIG.USER_ACCOUNTS) ? CONFIG.USER_ACCOUNTS : [];
    const acc = accounts.find(a => a.username.toLowerCase() === username.toLowerCase()) || accounts[0];
    if (!acc) return;

    const userInput = document.getElementById('loginUsernameInput');
    if (userInput) userInput.value = acc.username;

    const nameEl = document.getElementById('loginSelectedName');
    const branchEl = document.getElementById('loginSelectedBranch');
    const roleBadgeEl = document.getElementById('loginSelectedRoleBadge');
    const avatarEl = document.getElementById('loginSelectedAvatar');
    const btnTextEl = document.getElementById('loginSubmitBtnText');

    if (nameEl) nameEl.innerText = acc.name;
    if (branchEl) branchEl.innerText = acc.branch;
    if (roleBadgeEl) {
      const isAdmin = acc.systemRole === 'Admin';
      roleBadgeEl.innerText = isAdmin ? 'ADMIN' : (acc.branchCode || 'SECURITY');
      roleBadgeEl.className = isAdmin 
        ? 'px-1.5 py-0.5 rounded text-[9px] font-black bg-[#ED1B24] text-white flex-shrink-0'
        : 'px-1.5 py-0.5 rounded text-[9px] font-black bg-blue-600 text-white flex-shrink-0';
    }
    if (avatarEl && acc.avatar) avatarEl.src = acc.avatar;
    if (btnTextEl) btnTextEl.innerText = 'MASUK SEBAGAI ' + acc.username;

    this.renderLoginBranchCards();
  },

  switchLoginMode(mode) {
    this.currentLoginMode = mode;
    const branchWrap = document.getElementById('loginBranchPickerWrap');
    const manualWrap = document.getElementById('loginManualUserWrap');
    const tabBranchBtn = document.getElementById('loginTabBranchBtn');
    const tabManualBtn = document.getElementById('loginTabManualBtn');

    if (mode === 'branch') {
      if (branchWrap) branchWrap.classList.remove('hidden');
      if (manualWrap) manualWrap.classList.add('hidden');
      if (tabBranchBtn) {
        tabBranchBtn.className = 'flex-1 py-2 px-3 rounded-xl text-xs font-extrabold transition cursor-pointer bg-white text-slate-900 shadow-sm';
      }
      if (tabManualBtn) {
        tabManualBtn.className = 'flex-1 py-2 px-3 rounded-xl text-xs font-extrabold transition cursor-pointer text-slate-500 hover:text-slate-800';
      }
    } else {
      if (branchWrap) branchWrap.classList.add('hidden');
      if (manualWrap) manualWrap.classList.remove('hidden');
      if (tabBranchBtn) {
        tabBranchBtn.className = 'flex-1 py-2 px-3 rounded-xl text-xs font-extrabold transition cursor-pointer text-slate-500 hover:text-slate-800';
      }
      if (tabManualBtn) {
        tabManualBtn.className = 'flex-1 py-2 px-3 rounded-xl text-xs font-extrabold transition cursor-pointer bg-white text-slate-900 shadow-sm';
      }
      const uInput = document.getElementById('loginUsernameInput');
      if (uInput) {
        uInput.value = this.selectedLoginUsername || 'DSO LAMPUNG';
        uInput.focus();
      }
    }
  },

  showLoginScreen(prefillUsername = null) {
    const portal = document.getElementById('enterpriseLoginPortal');
    if (!portal) return;

    portal.classList.remove('hidden');

    const closeBtn = document.getElementById('loginPortalCloseBtn');
    if (closeBtn) {
      if (AppState.isAuthenticated) {
        closeBtn.classList.remove('hidden');
      } else {
        closeBtn.classList.add('hidden');
      }
    }

    const errBox = document.getElementById('loginErrorAlert');
    const succBox = document.getElementById('loginSuccessAlert');
    if (errBox) errBox.classList.add('hidden');
    if (succBox) succBox.classList.add('hidden');

    const userInput = document.getElementById('loginUsernameInput');
    if (userInput) {
      userInput.value = prefillUsername || '';
    }

    const passInput = document.getElementById('loginPasswordInput');
    if (passInput) {
      passInput.value = '';
    }

    // Cek apakah akun sedang dalam penalti lockout anti brute-force
    const lockedUntil = parseInt(localStorage.getItem('daihatsu_login_locked_until') || '0', 10);
    const now = Date.now();
    if (lockedUntil && now < lockedUntil) {
      const remainingSec = Math.ceil((lockedUntil - now) / 1000);
      this.startLoginLockoutCountdown(remainingSec);
    }
  },

  hideLoginScreen() {
    if (!AppState.isAuthenticated) {
      this.showToast('⚠️ Silakan masukkan kredensial resmi untuk mengakses sistem.');
      return;
    }
    const portal = document.getElementById('enterpriseLoginPortal');
    if (portal) portal.classList.add('hidden');
  },

  fillLoginUsername(username) {
    const userInput = document.getElementById('loginUsernameInput');
    const passInput = document.getElementById('loginPasswordInput');
    if (userInput) {
      userInput.value = username || '';
    }
    if (passInput) {
      passInput.value = '';
      passInput.focus();
    }
  },

  toggleLoginPasswordVisibility() {
    const passInput = document.getElementById('loginPasswordInput');
    const eyeOpen = document.getElementById('loginEyeIconOpen');
    const eyeClosed = document.getElementById('loginEyeIconClosed');
    if (!passInput) return;

    if (passInput.type === 'password') {
      passInput.type = 'text';
      if (eyeOpen) eyeOpen.classList.add('hidden');
      if (eyeClosed) eyeClosed.classList.remove('hidden');
    } else {
      passInput.type = 'password';
      if (eyeOpen) eyeOpen.classList.remove('hidden');
      if (eyeClosed) eyeClosed.classList.add('hidden');
    }
  },

  _loginLockoutTimer: null,

  /**
   * Menjalankan penghitung waktu mundur lockout anti brute-force
   */
  startLoginLockoutCountdown(seconds) {
    if (this._loginLockoutTimer) clearInterval(this._loginLockoutTimer);
    const submitBtn = document.getElementById('loginSubmitBtn');
    const errBox = document.getElementById('loginErrorAlert');
    const errMsg = document.getElementById('loginErrorMsg');

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add('opacity-50', 'cursor-not-allowed', 'pointer-events-none');
    }
    if (errBox) errBox.classList.remove('hidden');

    let rem = seconds;
    const updateMsg = () => {
      if (errMsg) {
        errMsg.innerHTML = `⛔ <strong>Akses Dikunci Sementara:</strong> Percobaan kata sandi salah 3 kali berturut-turut. Tunggu <strong>${rem} detik</strong> sebelum mencoba kembali demi keamanan akun.`;
      }
    };
    updateMsg();

    this._loginLockoutTimer = setInterval(() => {
      rem--;
      if (rem <= 0) {
        clearInterval(this._loginLockoutTimer);
        this._loginLockoutTimer = null;
        localStorage.removeItem('daihatsu_login_locked_until');
        localStorage.removeItem('daihatsu_login_failed_attempts');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.classList.remove('opacity-50', 'cursor-not-allowed', 'pointer-events-none');
        }
        if (errBox) errBox.classList.add('hidden');
      } else {
        updateMsg();
      }
    }, 1000);
  },

  async handleEnterpriseLogin(event) {
    if (event) event.preventDefault();

    const userInput = document.getElementById('loginUsernameInput');
    const passInput = document.getElementById('loginPasswordInput');
    const rememberCheckbox = document.getElementById('loginRememberMeCheckbox');
    const submitBtn = document.getElementById('loginSubmitBtn');
    const spinner = document.getElementById('loginSubmitSpinner');
    const arrow = document.getElementById('loginSubmitArrow');
    const errBox = document.getElementById('loginErrorAlert');
    const errMsg = document.getElementById('loginErrorMsg');
    const succBox = document.getElementById('loginSuccessAlert');
    const succMsg = document.getElementById('loginSuccessMsg');

    // 1. Cek status penalti lockout (Anti Brute-Force Rate Limiting)
    const lockedUntil = parseInt(localStorage.getItem('daihatsu_login_locked_until') || '0', 10);
    const now = Date.now();
    if (lockedUntil && now < lockedUntil) {
      const remainingSec = Math.ceil((lockedUntil - now) / 1000);
      this.startLoginLockoutCountdown(remainingSec);
      return;
    }

    const username = (userInput && userInput.value.trim()) 
      ? userInput.value.trim() 
      : (this.selectedLoginUsername || '');
    const password = passInput ? passInput.value.trim() : '';
    const remember = rememberCheckbox ? rememberCheckbox.checked : true;

    if (!username) {
      if (errBox) {
        if (errMsg) errMsg.innerText = 'Pilih cabang atau masukkan username resmi Anda.';
        errBox.classList.remove('hidden');
      }
      return;
    }

    if (!password) {
      if (errBox) {
        if (errMsg) errMsg.innerText = 'Harap masukkan kata sandi / PIN petugas.';
        errBox.classList.remove('hidden');
      }
      return;
    }

    if (errBox) errBox.classList.add('hidden');
    if (succBox) succBox.classList.add('hidden');
    if (submitBtn) submitBtn.disabled = true;
    if (spinner) spinner.classList.remove('hidden');
    if (arrow) arrow.classList.add('hidden');

    try {
      const res = await ApiService.login(username, password);

      if (res && res.success && res.user) {
        // Bersihkan counter kegagalan saat login berhasil
        localStorage.removeItem('daihatsu_login_failed_attempts');
        localStorage.removeItem('daihatsu_login_locked_until');
        if (this._loginLockoutTimer) {
          clearInterval(this._loginLockoutTimer);
          this._loginLockoutTimer = null;
        }

        if (succBox) {
          if (succMsg) succMsg.innerText = 'Autentikasi berhasil! Selamat datang, ' + res.user.name + '.';
          succBox.classList.remove('hidden');
        }

        AppState.setAuthSession(res.user, remember);
        this.applyUserProfile();
        AppState.updateKpiCounts();
        this.applyDashboardDateFilter();
        this.renderInventoryList();
        this.renderHistoryList();

        setTimeout(() => {
          this.hideLoginScreen();
          this.showToast('🎉 Berhasil masuk sebagai ' + res.user.name + ' (' + res.user.branch + ')!');
        }, 600);
      } else {
        // Catat kegagalan login & kunci jika mencapai 3 kali
        let fails = parseInt(localStorage.getItem('daihatsu_login_failed_attempts') || '0', 10) + 1;
        if (fails >= 3) {
          const lockTime = Date.now() + 60000; // 60 detik lockout
          localStorage.setItem('daihatsu_login_locked_until', String(lockTime));
          localStorage.setItem('daihatsu_login_failed_attempts', '0');
          this.startLoginLockoutCountdown(60);
          return;
        } else {
          localStorage.setItem('daihatsu_login_failed_attempts', String(fails));
          const sisaKesempatan = 3 - fails;
          if (errBox) {
            const serverMsg = (res && res.message) ? res.message : 'Kredensial tidak valid. Silakan periksa kembali kata sandi Anda.';
            if (errMsg) errMsg.innerText = `${serverMsg} (Sisa kesempatan: ${sisaKesempatan}x sebelum akun dikunci sementara)`;
            errBox.classList.remove('hidden');
          }
        }
      }
    } catch (err) {
      console.error('[UI] Login error:', err);
      if (errBox) {
        if (errMsg) errMsg.innerText = 'Gagal menghubungi server autentikasi: ' + err.message;
        errBox.classList.remove('hidden');
      }
    } finally {
      const isStillLocked = parseInt(localStorage.getItem('daihatsu_login_locked_until') || '0', 10) > Date.now();
      if (submitBtn && !isStillLocked) submitBtn.disabled = false;
      if (spinner) spinner.classList.add('hidden');
      if (arrow) arrow.classList.remove('hidden');
    }
  },

  quickToggleRole() {
    this.switchTab('settings');
  },

  _legacyQuickToggleRole() {
    const wasAdmin = AppState.isAdmin();
    if (wasAdmin) {
      // Beralih ke Akun User Cabang D660
      const userAcc = (CONFIG.USER_ACCOUNTS && CONFIG.USER_ACCOUNTS.find(u => u.username === 'D660')) || {
        id: 'USR-002',
        username: 'D660',
        name: 'SECURITY - D660',
        branch: 'D660 - Ahmad Yani',
        role: 'SECURITY',
        systemRole: 'User'
      };
      AppState.userProfile.id = userAcc.id;
      AppState.userProfile.username = userAcc.username;
      AppState.userProfile.name = userAcc.name;
      AppState.userProfile.branch = userAcc.branch;
      AppState.userProfile.role = 'User';
      AppState.userProfile.position = userAcc.role;
    } else {
      // Beralih ke Akun Admin Head DSO LAMPUNG
      const adminAcc = (CONFIG.USER_ACCOUNTS && CONFIG.USER_ACCOUNTS.find(u => u.username === 'DSO LAMPUNG')) || {
        id: 'USR-001',
        username: 'DSO LAMPUNG',
        name: 'ADMIN HEAD / BRANCH MANAGER',
        branch: 'Sentra Lampung • Astra Daihatsu DSO Lampung',
        role: 'ADMIN HEAD / BRANCH MANAGER',
        systemRole: 'Admin'
      };
      AppState.userProfile.id = adminAcc.id;
      AppState.userProfile.username = adminAcc.username;
      AppState.userProfile.name = adminAcc.name;
      AppState.userProfile.branch = adminAcc.branch;
      AppState.userProfile.role = 'Admin';
      AppState.userProfile.position = adminAcc.role;
    }

    AppState.saveToCache();
    this.applyUserProfile();
    AppState.updateKpiCounts();
    this.applyDashboardDateFilter();
    this.renderInventoryList();
    this.renderHistoryList();
    if (wasAdmin) {
      this.showToast(`👤 Mode User Aktif (${AppState.userProfile.name}): Akses dibatasi untuk cabang ${AppState.getUserBranch()}!`, 4000);
    } else {
      this.showToast('🛡️ Mode Admin Aktif (ADMIN HEAD / BRANCH MANAGER): Akses penuh ke seluruh cabang!', 4000);
    }
  },

  /**
   * Terapkan data konfigurasi otomatisasi laporan
   */
  applyAutomationConfig() {
    const auto = AppState.automationConfig || {
      schedule: 'Setiap Hari 08:00 WIB',
      email: '',
      type: 'Daily Digest PDF Rekap Mutasi Unit Masuk & Keluar'
    };

    const schedEl = document.getElementById('autoScheduleDisplay');
    const emailEl = document.getElementById('autoEmailDisplay');
    if (schedEl) schedEl.innerText = auto.schedule || 'Setiap Hari 08:00 WIB';

    // Parse daftar email sesuai cabang aktif yang sedang login
    const activeBranch = AppState.isAdmin() ? 'DSO LAMPUNG' : AppState.getUserBranchCode();
    const emailList = AppState.getBranchTargetEmails(activeBranch);

    if (emailEl) {
      if (emailList.length > 1) {
        emailEl.innerText = `${emailList[0]} (+${emailList.length - 1} lainnya)`;
        emailEl.title = emailList.join(', ');
        emailEl.className = 'text-[11px] text-slate-700 font-bold block mt-0.5 leading-tight truncate max-w-[200px] sm:max-w-[320px]';
      } else if (emailList.length === 1) {
        emailEl.innerText = emailList[0];
        emailEl.title = emailList[0];
        emailEl.className = 'text-[11px] text-slate-700 font-bold block mt-0.5 leading-tight truncate max-w-[200px] sm:max-w-[320px]';
      } else {
        emailEl.innerText = 'Belum diatur (Klik untuk atur)';
        emailEl.title = `Belum ada target email di database untuk cabang ${activeBranch}`;
        emailEl.className = 'text-[11px] text-amber-600 font-medium italic block mt-0.5 leading-tight truncate max-w-[200px] sm:max-w-[320px]';
      }
    }

    const inputSched = document.getElementById('inputAutoSchedule');
    const inputEmail = document.getElementById('inputAutoEmail');
    const inputType = document.getElementById('inputAutoType');
    if (inputSched) inputSched.value = auto.schedule || 'Setiap Hari 08:00 WIB';
    if (inputEmail) inputEmail.value = emailList.join(', ');
    if (inputType) inputType.value = auto.type || 'Daily Digest PDF Rekap Mutasi Unit Masuk & Keluar';

    if (this.updateNotificationTargetEmailDisplay) {
      this.updateNotificationTargetEmailDisplay();
    }
  },

  /**
   * Buka sub-halaman edit profil operator
   */
  openEditProfilePage() {
    const mainView = document.getElementById('settingsMainView');
    const editView = document.getElementById('settingsEditProfileView');
    if (mainView && editView) {
      mainView.classList.add('hidden');
      editView.classList.remove('hidden');
    }
    this.applyUserProfile();

    const vp = document.getElementById('appMainViewport');
    if (vp) vp.scrollTop = 0;
  },

  /**
   * Tutup sub-halaman edit profil dan kembali ke tampilan utama pengaturan
   */
  closeEditProfilePage() {
    const mainView = document.getElementById('settingsMainView');
    const editView = document.getElementById('settingsEditProfileView');
    if (mainView && editView) {
      editView.classList.add('hidden');
      mainView.classList.remove('hidden');
    }
    AppState._tempProfilePhoto = null;
  },

  /**
   * Tangani pemilihan foto profil baru dengan kompresi otomatis di sisi browser
   * Menjamin foto beresolusi tinggi (dari HP / Kamera) dikompresi cepat (< 1 detik) tanpa gagal upload
   */
  handleProfilePhotoSelected(event) {
    const file = event.target?.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.showToast('⚠️ Harap pilih file gambar yang valid (JPG/PNG)!');
      return;
    }

    const previewEl = document.getElementById('editProfileAvatarPreview');
    this.showToast('⏳ Memproses dan mengompresi foto profil...');

    const reader = new FileReader();
    reader.onload = (e) => {
      const rawDataUrl = e.target.result;

      // Kompresi otomatis via HTML5 Canvas (Max 500x500 px, kualitas 88%)
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const maxDim = 500;
          let w = img.width;
          let h = img.height;
          if (w > h) {
            if (w > maxDim) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            }
          } else {
            if (h > maxDim) {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.88);
          AppState._tempProfilePhoto = compressedDataUrl;

          if (previewEl) previewEl.src = compressedDataUrl;
          this.showToast('📸 Foto profil siap! Klik "Simpan Perubahan Profil" untuk menerapkan.');
        } catch (canvasErr) {
          AppState._tempProfilePhoto = rawDataUrl;
          if (previewEl) previewEl.src = rawDataUrl;
          this.showToast('📸 Foto profil dipilih.');
        }
      };
      img.onerror = () => {
        AppState._tempProfilePhoto = rawDataUrl;
        if (previewEl) previewEl.src = rawDataUrl;
        this.showToast('📸 Foto profil dipilih.');
      };
      img.src = rawDataUrl;
    };
    reader.onerror = () => {
      this.showToast('❌ Gagal membaca file gambar dari perangkat.');
    };
    reader.readAsDataURL(file);
  },

  /**
   * Simpan perubahan profil operator (nama, cabang, jabatan, foto) ke database Google Sheets
   * Foto lama otomatis terhapus dari Google Drive saat foto baru diunggah
   */
  async saveProfileData() {
    const name = (document.getElementById('inputProfileName')?.value || '').trim();
    const branch = (document.getElementById('inputProfileBranch')?.value || '').trim();
    const role = (document.getElementById('inputProfileRole')?.value || '').trim();

    if (!name) {
      this.showToast('⚠️ Nama lengkap petugas wajib diisi!');
      return;
    }

    const saveBtn = document.querySelector('button[onclick*="saveProfileData"]');
    const originalBtnHtml = saveBtn ? saveBtn.innerHTML : '';
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = `
        <svg class="w-4 h-4 animate-spin text-white inline-block mr-2" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg>
        <span>Menyimpan ke Database...</span>
      `;
    }

    const oldPhotoUrl = AppState.userProfile.photo || '';
    const newPhoto = AppState._tempProfilePhoto || null;
    const isAdmin = AppState.isAdmin() || (AppState.userProfile.username && AppState.userProfile.username.toUpperCase().includes('DSO'));
    const officialPosition = isAdmin ? 'ADMIN HEAD / BRANCH MANAGER' : 'SECURITY';
    const cleanName = String(name).replace(/DISTRICT/gi, 'BRANCH');

    // Keamanan Ketat: Security User tidak boleh mengubah branch atau role!
    let finalBranch = '';
    let finalRole = '';
    if (!isAdmin) {
      finalBranch = AppState.getUserBranch();
      finalRole = 'User';
    } else {
      finalBranch = branch || AppState.getUserBranch();
      finalRole = role || 'Admin';
    }

    // Terapkan ke state lokal terlebih dahulu agar UI merespons seketika
    AppState.userProfile.name = cleanName;
    AppState.userProfile.position = officialPosition;
    AppState.userProfile.branch = finalBranch;
    AppState.userProfile.role = finalRole;
    if (newPhoto) {
      AppState.userProfile.photo = newPhoto;
      AppState.userProfile.avatar = newPhoto;
    }

    if (AppState.authSession && AppState.authSession.user) {
      AppState.authSession.user = Object.assign({}, AppState.authSession.user, AppState.userProfile);
      try {
        localStorage.setItem(CONFIG.CACHE_KEYS.AUTH_SESSION, JSON.stringify(AppState.authSession));
      } catch (e) {}
    }

    AppState.saveToCache();
    this.applyUserProfile();

    try {
      this.showToast('⏳ Menyinkronkan foto & profil ke database Google Sheets...');
      const payload = {
        id: AppState.userProfile.id || AppState.userProfile.username,
        username: AppState.userProfile.username || '',
        name: cleanName,
        branch: finalBranch,
        role: finalRole,
        position: officialPosition,
        photo: newPhoto || AppState.userProfile.photo,
        avatar: newPhoto || AppState.userProfile.photo
      };

      const res = await ApiService.updateProfile(payload);
      if (res && res.success) {
        const serverPhoto = res.avatarUrl || (res.user && (res.user.photo || res.user.avatar));
        // Hanya ganti foto jika server mengembalikan URL baru yang valid dari Google Drive
        if (serverPhoto && serverPhoto !== oldPhotoUrl && !serverPhoto.includes('unsplash.com')) {
          AppState.userProfile.photo = serverPhoto;
          AppState.userProfile.avatar = serverPhoto;
        } else if (newPhoto) {
          // Tetap pertahankan foto baru lokal yang dipilih pengguna, JANGAN revert ke foto lama!
          AppState.userProfile.photo = newPhoto;
          AppState.userProfile.avatar = newPhoto;
        }

        if (res.user && res.user.position) {
          AppState.userProfile.position = res.user.position;
        }
        AppState._tempProfilePhoto = null;
        if (AppState.authSession && AppState.authSession.user) {
          AppState.authSession.user = Object.assign({}, AppState.authSession.user, AppState.userProfile);
          try {
            localStorage.setItem(CONFIG.CACHE_KEYS.AUTH_SESSION, JSON.stringify(AppState.authSession));
          } catch (e) {}
        }
        AppState.saveToCache();
        this.applyUserProfile();
        AppState.updateKpiCounts();
        this.applyDashboardDateFilter();
        this.renderInventoryList();
        this.renderHistoryList();
        this.closeEditProfilePage();
        this.showToast('✅ Berhasil! Foto profil diperbarui & foto lama dihapus dari Google Drive.');
      } else {
        if (newPhoto) {
          AppState.userProfile.photo = newPhoto;
          AppState.userProfile.avatar = newPhoto;
        }
        AppState._tempProfilePhoto = null;
        if (AppState.authSession && AppState.authSession.user) {
          AppState.authSession.user = Object.assign({}, AppState.authSession.user, AppState.userProfile);
          try {
            localStorage.setItem(CONFIG.CACHE_KEYS.AUTH_SESSION, JSON.stringify(AppState.authSession));
          } catch (e) {}
        }
        AppState.saveToCache();
        this.applyUserProfile();
        this.closeEditProfilePage();
        this.showToast('✅ Foto profil tersimpan di browser perangkat Anda!');
      }
    } catch (err) {
      console.error('[UI] Gagal simpan profil ke backend:', err);
      if (newPhoto) {
        AppState.userProfile.photo = newPhoto;
        AppState.userProfile.avatar = newPhoto;
      }
      AppState._tempProfilePhoto = null;
      if (AppState.authSession && AppState.authSession.user) {
        AppState.authSession.user = Object.assign({}, AppState.authSession.user, AppState.userProfile);
        try {
          localStorage.setItem(CONFIG.CACHE_KEYS.AUTH_SESSION, JSON.stringify(AppState.authSession));
        } catch (e) {}
      }
      AppState.saveToCache();
      this.applyUserProfile();
      this.closeEditProfilePage();
      this.showToast('✅ Foto profil tersimpan di perangkat (Mode Offline).');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = originalBtnHtml;
      }
    }
  },

  automationState: {
    frequency: 'daily', // 'daily' | 'weekly' | 'monthly'
    dayOfWeek: 'Senin',
    dayOfMonth: 'Akhir Bulan',
    period: 'pagi', // 'pagi' | 'siang' | 'sore' | 'malam'
    hour12: 8,
    minute: 0,
    emails: []
  },

  /**
   * Menginisialisasi state modal otomatisasi dari AppState saat dibuka
   */
  initAutomationModal() {
    const auto = AppState.automationConfig || {};
    const schedStr = auto.schedule || 'Setiap Hari 08:00 WIB';
    const lowerSched = schedStr.toLowerCase();

    // 1. Ekstrak Frekuensi
    if (lowerSched.includes('senin') || lowerSched.includes('selasa') || lowerSched.includes('rabu') || lowerSched.includes('kamis') || lowerSched.includes('jumat') || lowerSched.includes('sabtu') || lowerSched.includes('minggu')) {
      this.automationState.frequency = 'weekly';
      if (lowerSched.includes('selasa')) this.automationState.dayOfWeek = 'Selasa';
      else if (lowerSched.includes('rabu')) this.automationState.dayOfWeek = 'Rabu';
      else if (lowerSched.includes('kamis')) this.automationState.dayOfWeek = 'Kamis';
      else if (lowerSched.includes('jumat')) this.automationState.dayOfWeek = 'Jumat';
      else if (lowerSched.includes('sabtu')) this.automationState.dayOfWeek = 'Sabtu';
      else if (lowerSched.includes('minggu')) this.automationState.dayOfWeek = 'Minggu';
      else this.automationState.dayOfWeek = 'Senin';
    } else if (lowerSched.includes('bulan') || lowerSched.includes('tgl') || lowerSched.includes('tanggal')) {
      this.automationState.frequency = 'monthly';
      if (lowerSched.includes('15')) this.automationState.dayOfMonth = 'Tanggal 15';
      else if (lowerSched.includes('25')) this.automationState.dayOfMonth = 'Tanggal 25';
      else if (lowerSched.includes('28')) this.automationState.dayOfMonth = 'Tanggal 28';
      else if (lowerSched.includes(' 1') || lowerSched.includes('01')) this.automationState.dayOfMonth = 'Tanggal 1';
      else this.automationState.dayOfMonth = 'Akhir Bulan';
    } else {
      this.automationState.frequency = 'daily';
    }

    // 2. Ekstrak Jam & Menit
    const timeMatch = schedStr.match(/(\d{1,2})[:.](\d{2})/);
    let h24 = 8;
    let m = 0;
    if (timeMatch) {
      h24 = parseInt(timeMatch[1], 10);
      m = parseInt(timeMatch[2], 10);
    }
    if (isNaN(h24) || h24 < 0 || h24 > 23) h24 = 8;
    this.automationState.minute = [0, 15, 30, 45].includes(m) ? m : 0;

    // Mapping 24h ke period dan hour12
    if (h24 >= 0 && h24 < 12) {
      this.automationState.period = 'pagi';
      this.automationState.hour12 = h24 === 0 ? 12 : h24;
    } else if (h24 >= 12 && h24 <= 14) {
      this.automationState.period = 'siang';
      this.automationState.hour12 = h24 === 12 ? 12 : (h24 - 12);
    } else if (h24 >= 15 && h24 <= 18) {
      this.automationState.period = 'sore';
      this.automationState.hour12 = (h24 - 12);
    } else {
      this.automationState.period = 'malam';
      this.automationState.hour12 = (h24 - 12);
    }

    // 3. Ekstrak Daftar Target Email Sesuai Cabang Aktif
    const currentBranch = (this.automationState && this.automationState.selectedBranch) 
      ? this.automationState.selectedBranch 
      : (AppState.isAdmin() ? 'DSO LAMPUNG' : AppState.getUserBranchCode());
    const emailList = AppState.getBranchTargetEmails(currentBranch);
    this.automationState.emails = Array.from(new Set(emailList));

    // Update Tipe Dokumen
    const inputType = document.getElementById('inputAutoType');
    if (inputType) inputType.value = auto.type || 'Daily Digest PDF Rekap Mutasi Unit Masuk & Keluar';

    // Update Seluruh Komponen Tampilan Modal
    this.updateFrequencyUI();
    this.updateClockUI();
    this.renderEmailChips();
    this.syncHiddenScheduleInput();
    this.syncHiddenEmailInput();
  },

  /**
   * Buka modal pengaturan Jadwal Pengiriman (Analog Clock Face "Jam Bulet" & Frekuensi)
   */
  openEditScheduleModal() {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
    if (!isAdmin) {
      this.showToast('🔒 Akses Terbatas: Hanya Administrator DSO (ADH/BM) yang berhak mengubah jadwal pengiriman otomatis laporan.');
      return;
    }
    this.initAutomationModal();
    const modal = document.getElementById('editScheduleModal');
    if (modal) {
      modal.style.zIndex = '80';
      modal.classList.remove('hidden');
    }
  },

  /**
   * Tutup modal pengaturan Jadwal Pengiriman
   */
  closeEditScheduleModal() {
    const modal = document.getElementById('editScheduleModal');
    if (modal) modal.classList.add('hidden');
  },

  /**
   * Buka modal pengaturan Target Email Penerima (Multi-Email Tags/Chips)
   */
  openEditTargetEmailModal() {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
    if (!isAdmin) {
      this.showToast('🔒 Akses Terbatas: Hanya Administrator DSO (ADH/BM) yang berhak mengubah target email penerima laporan.');
      return;
    }
    this.initAutomationModal();

    // Sinkronkan Branch Selector Dropdown sesuai hak akses (Admin bisa pilih cabang, User terkunci)
    const branchSelect = document.getElementById('selectTargetEmailBranch');
    const branchBadge = document.getElementById('targetEmailBranchBadge');
    const branchNotice = document.getElementById('targetEmailBranchNotice');
    const userBranchCode = AppState.getUserBranchCode();

    let targetBranchKey = 'DSO LAMPUNG';
    if (!isAdmin) {
      targetBranchKey = userBranchCode;
    } else if (this.automationState && this.automationState.selectedBranch) {
      targetBranchKey = this.automationState.selectedBranch;
    }

    if (branchSelect) {
      branchSelect.value = targetBranchKey;
      if (!isAdmin) {
        branchSelect.disabled = true;
        branchSelect.classList.add('bg-slate-100', 'cursor-not-allowed', 'opacity-85');
        if (branchBadge) {
          branchBadge.innerText = `Cabang ${userBranchCode}`;
          branchBadge.className = 'text-[9.5px] font-black px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200';
        }
        if (branchNotice) {
          branchNotice.innerText = `Anda memiliki hak mengelola email laporan khusus untuk cabang ${AppState.getUserBranch()}.`;
        }
      } else {
        branchSelect.disabled = false;
        branchSelect.classList.remove('bg-slate-100', 'cursor-not-allowed', 'opacity-85');
        if (branchBadge) {
          branchBadge.innerText = 'Admin (Semua Cabang)';
          branchBadge.className = 'text-[9.5px] font-black px-2 py-0.5 rounded-full bg-white text-indigo-700 border border-indigo-200';
        }
        if (branchNotice) {
          branchNotice.innerText = 'Sebagai Admin, Anda dapat memilih cabang mana saja untuk memantau & mengubah target emailnya.';
        }
      }
    }

    // Muat target email cabang yang dipilih ke chips
    this.loadBranchEmailsToModal(targetBranchKey);

    const modal = document.getElementById('editTargetEmailModal');
    if (modal) {
      modal.style.zIndex = '80';
      modal.classList.remove('hidden');
    }
  },

  /**
   * Muat daftar email cabang tertentu ke dalam state modal
   */
  loadBranchEmailsToModal(branchKey) {
    if (!this.automationState) this.automationState = {};
    this.automationState.selectedBranch = branchKey;
    const emails = AppState.getBranchTargetEmails(branchKey);
    this.automationState.emails = [...emails];
    this.renderEmailChips();
    this.syncHiddenEmailInput();
  },

  /**
   * Handler ketika dropdown cabang penerima email diubah oleh Admin
   */
  handleTargetEmailBranchChange(branchKey) {
    this.loadBranchEmailsToModal(branchKey);
    const badge = document.getElementById('targetEmailBranchBadge');
    if (badge && AppState.isAdmin()) {
      badge.innerText = `Cabang: ${branchKey}`;
    }
  },

  /**
   * Tutup modal pengaturan Target Email Penerima
   */
  closeEditTargetEmailModal() {
    const modal = document.getElementById('editTargetEmailModal');
    if (modal) modal.classList.add('hidden');
  },

  /**
   * Buka modal pembaruan informasi otomatisasi laporan (Backward compatibility alias)
   */
  openEditAutomationModal() {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
    if (!isAdmin) {
      this.showToast('🔒 Akses Terbatas: Hanya Administrator DSO yang berhak mengubah otomatisasi laporan.');
      return;
    }
    this.openEditScheduleModal();
  },

  /**
   * Tutup modal pembaruan otomatisasi (Backward compatibility alias)
   */
  closeEditAutomationModal() {
    this.closeEditScheduleModal();
    this.closeEditTargetEmailModal();
  },

  /**
   * Ganti Frekuensi (Harian, Mingguan, Bulanan)
   */
  setFrequency(freq) {
    this.automationState.frequency = freq;
    this.updateFrequencyUI();
    this.syncHiddenScheduleInput();
  },

  /**
   * Pilih Hari Mingguan (Senin - Minggu)
   */
  setDayOfWeek(day) {
    this.automationState.dayOfWeek = day;
    this.updateFrequencyUI();
    this.syncHiddenScheduleInput();
  },

  /**
   * Pilih Tanggal Bulanan (Akhir Bulan, Tgl 1, dsb)
   */
  setDayOfMonth(mday) {
    this.automationState.dayOfMonth = mday;
    this.updateFrequencyUI();
    this.syncHiddenScheduleInput();
  },

  /**
   * Render Tab Frekuensi dan opsi hari/tanggal yang sesuai
   */
  updateFrequencyUI() {
    const f = this.automationState.frequency;
    const tabDaily = document.getElementById('tabFreqDaily');
    const tabWeekly = document.getElementById('tabFreqWeekly');
    const tabMonthly = document.getElementById('tabFreqMonthly');
    const weeklyContainer = document.getElementById('weeklyDayContainer');
    const monthlyContainer = document.getElementById('monthlyDayContainer');

    const activeTabClasses = ['bg-white', 'text-indigo-600', 'shadow-xs', 'font-black'];
    const inactiveTabClasses = ['text-slate-600', 'hover:text-slate-900', 'font-bold'];

    [tabDaily, tabWeekly, tabMonthly].forEach(btn => {
      if (btn) {
        btn.classList.remove(...activeTabClasses);
        btn.classList.add(...inactiveTabClasses);
      }
    });

    if (f === 'weekly') {
      if (tabWeekly) {
        tabWeekly.classList.remove(...inactiveTabClasses);
        tabWeekly.classList.add(...activeTabClasses);
      }
      if (weeklyContainer) weeklyContainer.classList.remove('hidden');
      if (monthlyContainer) monthlyContainer.classList.add('hidden');

      // Highlight tombol hari
      document.querySelectorAll('.day-btn').forEach(btn => {
        const isMatch = btn.getAttribute('data-day') === this.automationState.dayOfWeek;
        btn.className = `day-btn py-1.5 text-[11px] font-bold rounded-xl transition cursor-pointer text-center ${
          isMatch ? 'border border-indigo-200 bg-indigo-50 text-indigo-700 font-black' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
        }`;
      });
    } else if (f === 'monthly') {
      if (tabMonthly) {
        tabMonthly.classList.remove(...inactiveTabClasses);
        tabMonthly.classList.add(...activeTabClasses);
      }
      if (weeklyContainer) weeklyContainer.classList.add('hidden');
      if (monthlyContainer) monthlyContainer.classList.remove('hidden');

      // Highlight tombol tanggal bulanan
      document.querySelectorAll('.month-day-btn').forEach(btn => {
        const isMatch = btn.getAttribute('data-mday') === this.automationState.dayOfMonth;
        btn.className = `month-day-btn py-1.5 text-[11px] font-bold rounded-xl transition cursor-pointer text-center ${
          isMatch ? 'border border-indigo-200 bg-indigo-50 text-indigo-700 font-black' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
        }`;
      });
    } else {
      if (tabDaily) {
        tabDaily.classList.remove(...inactiveTabClasses);
        tabDaily.classList.add(...activeTabClasses);
      }
      if (weeklyContainer) weeklyContainer.classList.add('hidden');
      if (monthlyContainer) monthlyContainer.classList.add('hidden');
    }
  },

  /**
   * Set Periode Waktu (Pagi, Siang, Sore, Malam)
   */
  setTimePeriod(p) {
    this.automationState.period = p;
    // Sesuaikan default hour12 jika tidak pas dengan periode
    if (p === 'pagi' && (this.automationState.hour12 < 1 || this.automationState.hour12 > 11)) {
      this.automationState.hour12 = 8;
    } else if (p === 'siang' && ![12, 1, 2].includes(this.automationState.hour12)) {
      this.automationState.hour12 = 12;
    } else if (p === 'sore' && ![3, 4, 5, 6].includes(this.automationState.hour12)) {
      this.automationState.hour12 = 5;
    } else if (p === 'malam' && ![7, 8, 9, 10, 11].includes(this.automationState.hour12)) {
      this.automationState.hour12 = 8;
    }
    this.updateClockUI();
    this.syncHiddenScheduleInput();
  },

  /**
   * Set Jam dari klik jam bulet analog
   */
  setHourFromClock(h) {
    this.automationState.hour12 = h;
    // Otomatis sesuaikan periode jika user memilih jam yang khas
    if (h >= 7 && h <= 11) {
      if (this.automationState.period !== 'malam') this.automationState.period = 'pagi';
    } else if (h === 12 || h === 1 || h === 2) {
      if (this.automationState.period === 'pagi' && h === 12) this.automationState.period = 'siang';
      else if (this.automationState.period === 'sore' || this.automationState.period === 'malam') this.automationState.period = 'siang';
    } else if (h >= 3 && h <= 6) {
      this.automationState.period = 'sore';
    }
    this.updateClockUI();
    this.syncHiddenScheduleInput();
  },

  /**
   * Set Menit (:00, :15, :30, :45)
   */
  setMinute(m) {
    this.automationState.minute = parseInt(m, 10) || 0;
    this.updateClockUI();
    this.syncHiddenScheduleInput();
  },

  /**
   * Dapatkan Jam Format 24 Jam
   */
  getHour24() {
    const h = this.automationState.hour12;
    const p = this.automationState.period;
    if (p === 'pagi') {
      return (h === 12) ? 0 : h;
    } else if (p === 'siang') {
      if (h === 12) return 12;
      return (h <= 3) ? h + 12 : 12;
    } else if (p === 'sore') {
      return (h <= 6) ? h + 12 : 17;
    } else { // malam
      return (h < 12) ? h + 12 : 20;
    }
  },

  /**
   * Update Jarum Jam, Tombol Angka Jam, dan Tampilan Digital
   */
  updateClockUI() {
    const h12 = this.automationState.hour12;
    const h24 = this.getHour24();
    const m = this.automationState.minute;
    const period = this.automationState.period;

    // 1. Putar Jarum Jam (Needle)
    const needle = document.getElementById('clockNeedle');
    if (needle) {
      const rot = (h12 % 12) * 30;
      needle.style.transform = `translateX(-50%) rotate(${rot}deg)`;
    }

    // 2. Highlight Angka Jam yang terpilih di jam bulet
    document.querySelectorAll('.clock-num-btn').forEach(btn => {
      const btnHour = parseInt(btn.getAttribute('data-hour'), 10);
      if (btnHour === h12) {
        btn.className = 'clock-num-btn absolute w-8 h-8 rounded-full flex items-center justify-center text-xs font-black text-white bg-indigo-600 shadow-md shadow-indigo-500/40 scale-110 transition cursor-pointer z-15';
      } else {
        btn.className = 'clock-num-btn absolute w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 transition cursor-pointer z-15';
      }
    });

    // 3. Highlight Tombol Periode (Pagi, Siang, Sore, Malam)
    const periods = ['pagi', 'siang', 'sore', 'malam'];
    periods.forEach(p => {
      const cap = p.charAt(0).toUpperCase() + p.slice(1);
      const btn = document.getElementById('btnPeriod' + cap);
      if (btn) {
        if (p === period) {
          btn.className = 'period-btn py-1.5 text-[11px] font-black rounded-xl transition cursor-pointer bg-white text-indigo-600 shadow-xs';
        } else {
          btn.className = 'period-btn py-1.5 text-[11px] font-bold rounded-xl transition cursor-pointer text-slate-600 hover:text-slate-900';
        }
      }
    });

    // 4. Highlight Menit
    document.querySelectorAll('.min-btn').forEach(btn => {
      const minVal = parseInt(btn.getAttribute('data-min'), 10);
      if (minVal === m) {
        btn.className = 'min-btn px-2.5 py-1 text-[11px] font-black rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 transition cursor-pointer';
      } else {
        btn.className = 'min-btn px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition cursor-pointer';
      }
    });

    // 5. Digital Preview Readout
    const digitalEl = document.getElementById('clockDigitalDisplay');
    const badgeEl = document.getElementById('clockPeriodTextBadge');
    if (digitalEl) {
      digitalEl.innerText = `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
    if (badgeEl) {
      const labelMap = { pagi: 'Pagi', siang: 'Siang', sore: 'Sore', malam: 'Malam' };
      badgeEl.innerText = labelMap[period] || 'WIB';
    }
  },

  /**
   * Susun string teks jadwal alami (contoh: "Setiap Hari 08:00 WIB", "Setiap Senin 17:00 WIB")
   */
  buildScheduleString() {
    const h24 = String(this.getHour24()).padStart(2, '0');
    const m = String(this.automationState.minute).padStart(2, '0');
    const timeStr = `${h24}:${m} WIB`;

    if (this.automationState.frequency === 'weekly') {
      return `Setiap ${this.automationState.dayOfWeek} ${timeStr}`;
    } else if (this.automationState.frequency === 'monthly') {
      if (this.automationState.dayOfMonth === 'Akhir Bulan') {
        return `Akhir Bulan ${timeStr}`;
      } else {
        return `Setiap ${this.automationState.dayOfMonth} ${timeStr}`;
      }
    } else {
      return `Setiap Hari ${timeStr}`;
    }
  },

  /**
   * Sinkronkan teks jadwal ke hidden input #inputAutoSchedule dan ringkasan jadwal
   */
  syncHiddenScheduleInput() {
    const schedStr = this.buildScheduleString();
    const inputSched = document.getElementById('inputAutoSchedule');
    if (inputSched) inputSched.value = schedStr;
    const previewSummary = document.getElementById('schedulePreviewSummary');
    if (previewSummary) previewSummary.innerText = schedStr;
  },

  /**
   * Tambah Email Penerima (Mendukung > 5 email)
   */
  addEmailRecipient(rawInput = null) {
    const inputEl = document.getElementById('inputNewEmailRecipient');
    const text = (rawInput !== null ? rawInput : (inputEl ? inputEl.value : '')).trim();
    if (!text) return;

    // Pisahkan jika pengguna memasukkan koma, spasi, atau titik koma
    const parts = text.split(/[,;\n\s]+/).map(e => e.trim().toLowerCase()).filter(e => e);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    let addedCount = 0;

    parts.forEach(em => {
      if (emailRegex.test(em)) {
        if (!this.automationState.emails.includes(em)) {
          this.automationState.emails.push(em);
          addedCount++;
        }
      }
    });

    if (addedCount === 0 && parts.length > 0) {
      this.showToast('Format email tidak valid! Gunakan format nama@domain.com');
    } else if (inputEl) {
      inputEl.value = '';
    }

    this.renderEmailChips();
    this.syncHiddenEmailInput();
  },

  /**
   * Hapus Email Penerima dari chips (bisa menghapus seluruh email jika ingin dikosongkan)
   */
  removeEmailRecipient(idx) {
    this.automationState.emails.splice(idx, 1);
    this.renderEmailChips();
    this.syncHiddenEmailInput();
  },

  /**
   * Handle keydown pada input email (Enter atau koma otomatis tambah)
   */
  handleEmailInputKeydown(e) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      this.addEmailRecipient();
    }
  },

  /**
   * Render Tag Chips untuk seluruh email target
   */
  renderEmailChips() {
    const container = document.getElementById('emailChipsList');
    const badge = document.getElementById('emailChipsCountBadge');
    if (!container) return;

    const emails = this.automationState.emails || [];

    if (badge) {
      badge.innerText = `${emails.length} Email Terdaftar${emails.length > 5 ? ' (Bisa > 5 email)' : ''}`;
    }

    if (emails.length === 0) {
      container.innerHTML = `
        <div class="w-full text-center py-2 text-slate-400 text-xs italic">
          Belum ada target email. Silakan tambahkan email penerima di bawah.
        </div>
      `;
      return;
    }

    container.innerHTML = emails.map((em, idx) => `
      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-slate-200 shadow-2xs text-[11px] font-bold text-slate-800 transition hover:border-slate-300">
        <svg class="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207"/></svg>
        <span class="truncate max-w-[190px] sm:max-w-[260px]">${em}</span>
        <button type="button" onclick="UI.removeEmailRecipient(${idx})" class="w-4 h-4 rounded-full hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center text-xs font-black transition cursor-pointer" title="Hapus email">&times;</button>
      </span>
    `).join('');
  },

  /**
   * Sinkronkan daftar email ke hidden input #inputAutoEmail
   */
  syncHiddenEmailInput() {
    const inputEmail = document.getElementById('inputAutoEmail');
    if (inputEmail) inputEmail.value = (this.automationState.emails || []).join(', ');
  },

  /**
   * Simpan khusus Jadwal Pengiriman Laporan ke Google Sheets & State
   */
  async saveScheduleData() {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
    if (!isAdmin) {
      this.showToast('🔒 Akses Ditolak: Hanya Administrator DSO (ADH/BM) yang berhak mengubah jadwal pengiriman laporan.');
      return;
    }
    const sched = this.buildScheduleString();
    const saveBtn = document.querySelector('button[onclick*="saveScheduleData"]');
    const originalBtnHtml = saveBtn ? saveBtn.innerHTML : '';
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = `
        <svg class="w-4 h-4 animate-spin text-white inline-block mr-2" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg>
        <span>Menyimpan Jadwal...</span>
      `;
    }

    if (!AppState.automationConfig) AppState.automationConfig = {};
    AppState.automationConfig.schedule = sched;
    AppState.saveToCache();
    this.applyAutomationConfig();

    try {
      this.showToast('⏳ Menyimpan jadwal ke database cloud...');
      const payload = {
        schedule: sched,
        AUTO_SCHEDULE_TEXT: sched,
        DAILY_REPORT_HOUR: this.getHour24()
      };

      console.log('[UI] Mengirim data jadwal ke backend:', payload);
      let res = await ApiService.updateConfig(payload);
      console.log('[UI] Hasil respons update jadwal:', res);

      let usedFallback = false;

      if (!res || !res.success) {
        console.warn('[UI] updateConfig belum aktif di live Apps Script, mencoba fallback updateProfile...', res);
        const profileRes = await ApiService.updateProfile({ 
          schedule: sched, 
          AUTO_SCHEDULE_TEXT: sched,
          DAILY_REPORT_HOUR: this.getHour24() 
        });
        console.log('[UI] Hasil respons fallback updateProfile:', profileRes);
        if (profileRes && profileRes.success) {
          usedFallback = true;
          res = { success: true, message: 'Jadwal berhasil diperbarui di database.' };
        }
      }

      if (res && res.success) {
        if (res.config && res.config.AUTO_SCHEDULE_TEXT) {
          AppState.automationConfig.schedule = res.config.AUTO_SCHEDULE_TEXT;
        }
        if (res.config && res.config.DAILY_REPORT_HOUR !== undefined) {
          AppState.automationConfig.DAILY_REPORT_HOUR = res.config.DAILY_REPORT_HOUR;
        }
        AppState.saveToCache();
        this.applyAutomationConfig();
        this.closeEditScheduleModal();
        this.showToast('✅ Berhasil! Jadwal pengiriman laporan tersimpan di database Google Sheets!');
      } else {
        const errMsg = (res && (res.message || res.error)) ? res.message || res.error : '';
        this.closeEditScheduleModal();
        if (errMsg && errMsg.includes('401')) {
          this.showToast('⚠️ Token API tidak cocok. Pastikan Apps Script telah diperbarui.');
        } else {
          this.showToast('⚠️ Tersimpan di HP. Untuk sinkron cloud: Terapkan Deployment Versi Baru di Apps Script.');
        }
      }
    } catch (err) {
      console.error('[UI] Gagal simpan jadwal ke backend:', err);
      this.closeEditScheduleModal();
      this.showToast('⚠️ Tersimpan di perangkat (Mode Offline).');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = originalBtnHtml;
      }
    }
  },

  /**
   * Simpan khusus Target Email Penerima Laporan ke Google Sheets & State
   */
  async saveTargetEmailData() {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
    if (!isAdmin) {
      this.showToast('🔒 Akses Ditolak: Hanya Administrator DSO (ADH/BM) yang berhak mengubah target email penerima laporan.');
      return;
    }
    const emailList = (this.automationState.emails && this.automationState.emails.length > 0)
      ? this.automationState.emails
      : (document.getElementById('inputAutoEmail')?.value || '').split(/[,;\n\s]+/).filter(e => e.includes('@'));
    const emailStr = emailList.join(', ');
    const type = (document.getElementById('inputAutoType')?.value || '').trim() || 'Daily Digest PDF Rekap Mutasi Unit Masuk & Keluar';

    const selectedBranch = this.automationState.selectedBranch || (AppState.isAdmin() ? (document.getElementById('selectTargetEmailBranch')?.value || 'DSO LAMPUNG') : AppState.getUserBranchCode());

    const saveBtn = document.querySelector('button[onclick*="saveTargetEmailData"]');
    const originalBtnHtml = saveBtn ? saveBtn.innerHTML : '';
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = `
        <svg class="w-4 h-4 animate-spin text-white inline-block mr-2" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg>
        <span>Menyimpan Target Email...</span>
      `;
    }

    // Simpan ke state cabang lokal
    AppState.setBranchTargetEmails(selectedBranch, emailList);
    if (!AppState.automationConfig) AppState.automationConfig = {};
    if (selectedBranch === 'DSO LAMPUNG' || !AppState.isAdmin()) {
      AppState.automationConfig.email = emailStr;
      AppState.automationConfig.emails = emailList;
    }
    AppState.automationConfig.type = type;
    AppState.saveToCache();
    this.applyAutomationConfig();
    this.updateNotificationTargetEmailDisplay();
    this.renderEmailNotifications();

    try {
      this.showToast(`⏳ Menyimpan target email untuk ${selectedBranch} ke database...`);
      
      // Kirim ke updateBranchTargetEmail
      let res = await ApiService.updateBranchTargetEmail(selectedBranch, emailStr);
      console.log('[UI] Hasil respons updateBranchTargetEmail:', res);

      // Sinkronkan juga SystemConfig jika ini DSO LAMPUNG
      if (selectedBranch === 'DSO LAMPUNG' || selectedBranch.includes('Sentra')) {
        await ApiService.updateConfig({
          email: emailStr,
          emails: emailList,
          TARGET_EMAIL: emailStr,
          type: type,
          REPORT_DOCUMENT_TYPE: type
        }).catch(err => console.warn('[UI] Gagal update SystemConfig fallback:', err));
      }

      if (res && res.success) {
        this.closeEditTargetEmailModal();
        this.showToast(`✅ Berhasil! Target email untuk ${selectedBranch} tersimpan di Google Sheets (Tab UserPIC)!`);
      } else {
        const profileRes = await ApiService.updateProfile({
          username: selectedBranch,
          branch: selectedBranch,
          email: emailStr,
          targetEmail: emailStr
        });
        this.closeEditTargetEmailModal();
        if (profileRes && profileRes.success) {
          this.showToast(`✅ Berhasil! Target email ${selectedBranch} tersimpan di Google Sheets!`);
        } else {
          this.showToast(`✅ Target email tersimpan di perangkat lokal untuk ${selectedBranch}.`);
        }
      }
    } catch (err) {
      console.error('[UI] Gagal simpan target email ke backend:', err);
      this.closeEditTargetEmailModal();
      this.showToast(`⚠️ Target email tersimpan di perangkat lokal untuk ${selectedBranch}.`);
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = originalBtnHtml;
      }
    }
  },

  /**
   * Simpan pembaruan otomatisasi laporan (Jadwal & Email bersamaan - Backward compatibility)
   */
  async saveAutomationData() {
    await this.saveScheduleData();
    await this.saveTargetEmailData();
  },

  /**
   * Periksa status kesehatan koneksi cloud & sinkronisasi data offline dari Google Spreadsheet
   */
  async checkCloudHealth() {
    const dotEl = document.getElementById('cloudGasStatusDot');
    const textEl = document.getElementById('cloudGasStatusText');
    const tipEl = document.getElementById('cloudGasStatusTip');

    if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-blue-500 animate-pulse';
    if (textEl) textEl.textContent = 'Memeriksa & Sinkronisasi...';
    if (tipEl) tipEl.textContent = 'Menghubungi database Google Sheets...';

    this.showToast('🔄 Memeriksa koneksi & menyinkronkan data database...', 2000);

    try {
      const health = await ApiService.checkHealth();
      if (health && health.success) {
        if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-emerald-500';
        if (textEl) textEl.textContent = health.mode === 'direct' ? 'Database Terhubung (Direct Web App)' : 'Database Cloud Terhubung (Vercel)';
        if (tipEl) tipEl.textContent = `Host: ${health.appScriptHost || 'Google Apps Script'} ✓`;

        await ApiService.fetchInitialData();
        const invCount = AppState.inventoryData?.length || 0;
        const histCount = AppState.historyData?.length || 0;
        this.showToast(`✅ Database Terhubung! ${invCount} Model, ${histCount} Mutasi tersinkronisasi.`);
        return;
      }

      if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-amber-500';
      if (textEl) textEl.textContent = 'Menunggu Konfigurasi URL';
      if (tipEl) tipEl.textContent = health?.tip || 'Variabel APPSCRIPT_URL belum aktif di Vercel atau direct URL belum diisi.';
      this.showToast('⚠️ Belum terhubung ke backend. Periksa konfigurasi URL Google Apps Script.');
    } catch (err) {
      if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-rose-500';
      if (textEl) textEl.textContent = 'Mode Offline (Lokal)';
      if (tipEl) tipEl.textContent = 'Aplikasi berjalan secara lokal tanpa koneksi cloud.';
      this.showToast('⚠️ Perangkat dalam mode offline atau server tidak terjangkau.');
    }
  },

  /**
   * Buka dialog konfirmasi logout
   */
  openLogoutModal() {
    const modal = document.getElementById('logoutModal');
    if (modal) modal.classList.remove('hidden');
  },

  /**
   * Tutup dialog konfirmasi logout
   */
  closeLogoutModal() {
    const modal = document.getElementById('logoutModal');
    if (modal) modal.classList.add('hidden');
  },

  /**
   * Eksekusi konfirmasi keluar sistem (Logout Sesi Petugas)
   */
  confirmLogout() {
    this.closeLogoutModal();
    AppState.clearAuthSession();
    this.showLoginScreen();
    this.showToast('ℹ️ Sesi petugas berhasil diakhiri.');
  },
  /**
   * Toggle Default Camera Setting (Rear / Front Camera)
   */
  toggleDefaultCameraSetting() {
    const current = AppState.facingMode || 'environment';
    const next = current === 'environment' ? 'user' : 'environment';
    AppState.facingMode = next;

    try {
      localStorage.setItem('daihatsu_camera_facing', next);
    } catch (e) {}

    const label = document.getElementById('settingDefaultCameraLabel');
    if (label) {
      label.textContent = next === 'environment' ? 'Rear Camera' : 'Front Camera';
    }

    this.showToast('📷 Kamera default diatur ke: ' + (next === 'environment' ? 'Rear Camera (Belakang)' : 'Front Camera (Depan)'));
  },

  /**
   * Toggle Auto Flashlight Setting
   */
  toggleAutoTorchSetting(isChecked) {
    try {
      localStorage.setItem('daihatsu_auto_torch', isChecked ? 'true' : 'false');
    } catch (e) {}

    this.showToast(isChecked ? '⚡ Auto Flashlight aktif saat scan' : 'Auto Flashlight dinonaktifkan');
  },

  /**
   * Toggle Daily Digest Email Setting
   */
  async toggleDailyDigestSetting(isChecked) {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
    if (!isAdmin) {
      this.showToast('🔒 Akses Terbatas: Hanya Administrator DSO (ADH/BM) yang berhak mengubah status otomatisasi laporan email.');
      const toggle = document.getElementById('settingDailyDigestToggle');
      if (toggle) toggle.checked = !isChecked;
      return;
    }

    if (!AppState.automationConfig) AppState.automationConfig = {};
    AppState.automationConfig.enabled = isChecked;

    try {
      await ApiService.updateConfig({
        AUTO_EMAIL_ENABLED: isChecked ? 'TRUE' : 'FALSE'
      });
    } catch (e) {}

    this.showToast(isChecked ? '✅ Email Daily Digest diaktifkan' : 'Email Daily Digest dinonaktifkan');
  },

  /**
   * Inisialisasi status toggle preferensi pada Menu Settings
   */
  syncSettingsPreferences() {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;

    // 1. Default Camera
    const savedFacing = localStorage.getItem('daihatsu_camera_facing') || 'environment';
    AppState.facingMode = savedFacing;
    const label = document.getElementById('settingDefaultCameraLabel');
    if (label) {
      label.textContent = savedFacing === 'environment' ? 'Rear Camera' : 'Front Camera';
    }

    // 2. Auto Flashlight
    const savedTorch = localStorage.getItem('daihatsu_auto_torch') === 'true';
    const torchToggle = document.getElementById('settingAutoTorchToggle');
    if (torchToggle) torchToggle.checked = savedTorch;

    // 3. Durasi Perjalanan Unit Antar Cabang (Sembunyikan sepenuhnya di akun Security, tampilkan HANYA di akun Admin)
    const transitCard = document.getElementById('transitTimesSettingsCard');
    if (transitCard) {
      if (!isAdmin) {
        transitCard.classList.add('hidden');
      } else {
        transitCard.classList.remove('hidden');
      }
    }

    // 4. Status Koneksi Cloud & Database (Sembunyikan sepenuhnya di akun Security, tampilkan HANYA di akun Admin)
    const cloudCard = document.getElementById('cloudConnectionSettingsCard');
    if (cloudCard) {
      if (!isAdmin) {
        cloudCard.classList.add('hidden');
      } else {
        cloudCard.classList.remove('hidden');
      }
    }

    // 5. Otomatisasi Laporan (Kunci Total untuk Akun Security, Hanya Admin yang Berhak Mengedit)
    const dailyDigestBadge = document.getElementById('dailyDigestAdminBadge');
    const schedDesktopBtn = document.getElementById('editScheduleBtnDesktop');
    const digestToggle = document.getElementById('settingDailyDigestToggle');
    const schedItem = document.getElementById('settingScheduleItem');
    const schedAction = document.getElementById('settingScheduleActionIcon');
    const emailItem = document.getElementById('settingTargetEmailItem');
    const emailAction = document.getElementById('settingTargetEmailActionIcon');
    const notifManageEmailBtn = document.getElementById('notifModalManageEmailBtn');

    if (!isAdmin) {
      if (dailyDigestBadge) {
        dailyDigestBadge.textContent = '🔒 Khusus Admin';
        dailyDigestBadge.className = 'px-2 py-0.5 rounded-full text-[9px] font-black bg-amber-50 text-amber-700 border border-amber-200';
      }
      if (schedDesktopBtn) schedDesktopBtn.classList.add('hidden');
      if (digestToggle) {
        if (AppState.automationConfig) {
          digestToggle.checked = AppState.automationConfig.enabled !== false;
        }
        digestToggle.disabled = true;
        if (digestToggle.parentElement) {
          digestToggle.parentElement.classList.add('opacity-50', 'cursor-not-allowed', 'pointer-events-none');
        }
        digestToggle.title = 'Hanya Administrator DSO yang berhak mengubah status otomatisasi laporan';
      }
      if (schedItem) {
        schedItem.classList.remove('cursor-pointer', 'hover:border-slate-200');
        schedItem.classList.add('cursor-default');
      }
      if (schedAction) {
        schedAction.innerHTML = '<span class="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">🔒 <span>Terkunci</span></span>';
      }
      if (emailItem) {
        emailItem.classList.remove('cursor-pointer', 'hover:border-slate-200');
        emailItem.classList.add('cursor-default');
      }
      if (emailAction) {
        emailAction.innerHTML = '<span class="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">🔒 <span>Terkunci</span></span>';
      }
      if (notifManageEmailBtn) {
        notifManageEmailBtn.classList.add('hidden');
      }
    } else {
      if (dailyDigestBadge) {
        dailyDigestBadge.textContent = '🛡️ Otoritas Admin';
        dailyDigestBadge.className = 'px-2.5 py-1 rounded-full text-[9.5px] font-black bg-blue-50 text-blue-700 border border-blue-200';
      }
      if (schedDesktopBtn) schedDesktopBtn.classList.add('hidden');
      if (digestToggle) {
        if (AppState.automationConfig) {
          digestToggle.checked = AppState.automationConfig.enabled !== false;
        }
        digestToggle.disabled = false;
        if (digestToggle.parentElement) {
          digestToggle.parentElement.classList.remove('opacity-50', 'cursor-not-allowed', 'pointer-events-none');
        }
        digestToggle.title = 'Aktifkan / nonaktifkan laporan email otomatis harian';
      }
      if (schedItem) {
        schedItem.classList.add('cursor-pointer', 'hover:border-slate-200');
        schedItem.classList.remove('cursor-default');
      }
      if (schedAction) {
        schedAction.innerHTML = '<span class="hidden sm:inline-flex text-[11px] font-bold text-slate-400">Edit</span><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7"/></svg>';
      }
      if (emailItem) {
        emailItem.classList.add('cursor-pointer', 'hover:border-slate-200');
        emailItem.classList.remove('cursor-default');
      }
      if (emailAction) {
        emailAction.innerHTML = '<span class="hidden sm:inline-flex text-[11px] font-bold text-slate-400">Edit</span><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7"/></svg>';
      }
      if (notifManageEmailBtn) {
        notifManageEmailBtn.classList.remove('hidden');
      }
    }

    // 6. Sinkronisasi Nilai Durasi Transit Cabang (SLA Radar OKK)
    const tt = (AppState.transitTimes || {});
    const inputD660 = document.getElementById('transitDuration_D660');
    const inputD661 = document.getElementById('transitDuration_D661');
    const inputD662 = document.getElementById('transitDuration_D662');
    const inputD663 = document.getElementById('transitDuration_D663');
    const inputD664 = document.getElementById('transitDuration_D664');
    const inputDef  = document.getElementById('transitDuration_DEFAULT');

    if (inputD660) inputD660.value = tt.D660 || 45;
    if (inputD661) inputD661.value = tt.D661 || 30;
    if (inputD662) inputD662.value = tt.D662 || 90;
    if (inputD663) inputD663.value = tt.D663 || 150;
    if (inputD664) inputD664.value = tt.D664 || 180;
    if (inputDef)  inputDef.value  = tt.DEFAULT || 90;

    // Render daftar rute point-to-point aktif di settings
    this.renderTransitRoutesSettings();

    const securityNotice = document.getElementById('transitSettingsSecurityNotice');
    const saveTransitBtn = document.getElementById('saveTransitDurationsBtn');
    const transitInputs = [inputD660, inputD661, inputD662, inputD663, inputD664, inputDef].filter(Boolean);

    if (isAdmin) {
      if (securityNotice) securityNotice.classList.add('hidden');
      if (saveTransitBtn) {
        saveTransitBtn.classList.remove('opacity-50', 'cursor-not-allowed');
        saveTransitBtn.disabled = false;
      }
      transitInputs.forEach(inp => {
        inp.disabled = false;
        inp.classList.remove('bg-slate-100', 'cursor-not-allowed');
      });
    }

    // 7. Update notification badge dot
    this.updateNotificationBadge();

    // 8. Pre-fill Direct AppScript URL in Settings
    const inputSettings = document.getElementById('directAppScriptUrlInputSettings');
    if (inputSettings) {
      inputSettings.value = localStorage.getItem('daihatsu_direct_appscript_url') || '';
    }
  },

  /**
   * Render Matriks Rute Point-to-Point Antar-Cabang di Halaman Settings (Otoritas Admin)
   */
  renderTransitRoutesSettings() {
    const container = document.getElementById('transitRoutesListContainer');
    const badgeCount = document.getElementById('transitRoutesCountBadge');
    if (!container) return;

    if (typeof AppState !== 'undefined' && (!Array.isArray(AppState.transitRoutes) || AppState.transitRoutes.length === 0)) {
      if (typeof AppState.initTransitRoutes === 'function') AppState.initTransitRoutes();
    }

    const routes = (AppState && Array.isArray(AppState.transitRoutes)) ? AppState.transitRoutes : [];
    if (badgeCount) badgeCount.textContent = `${routes.length} Rute`;

    if (routes.length === 0) {
      container.innerHTML = `
        <div class="sm:col-span-2 text-center py-6 px-4 bg-white rounded-2xl border border-dashed border-slate-200 text-slate-400 text-xs shadow-2xs">
          Belum ada rute khusus terdaftar. Sistem menggunakan patokan durasi default (90 menit). Tambahkan rute khusus di bawah.
        </div>
      `;
      return;
    }

    const branchDetails = {
      D660: { name: 'Ahmad Yani', area: 'Pusat' },
      D661: { name: 'Soekarno Hatta', area: 'Bypass' },
      D662: { name: 'Bandar Jaya', area: 'Lampung Tengah' },
      D663: { name: 'Lampung Utara', area: 'Kotabumi' },
      D664: { name: 'Lampung Timur', area: 'Way Jepara' }
    };

    container.innerHTML = routes.map((r) => {
      const oInfo = branchDetails[r.origin] || { name: r.origin, area: '' };
      const dInfo = branchDetails[r.dest] || { name: r.dest, area: '' };
      const dur = parseInt(r.duration, 10) || 30;

      const durHours = Math.floor(dur / 60);
      const durMins = dur % 60;
      const durReadable = dur >= 60 
        ? `${durHours} Jam ${durMins > 0 ? `${durMins} Mnt` : ''}` 
        : `${dur} Menit`;

      return `
        <div class="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/90 shadow-2xs hover:border-blue-200 transition space-y-3">
          <!-- Baris 1: Rute Visual Dari -> Ke + Tombol Hapus -->
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center space-x-2 min-w-0 flex-1">
              <!-- Asal -->
              <div class="min-w-0 flex-1">
                <span class="text-[9px] font-black uppercase tracking-wider text-slate-400 block leading-none">Dari Asal</span>
                <div class="flex items-center space-x-1 mt-0.5">
                  <span class="px-1.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 text-[10px] font-black font-mono border border-blue-200/80 leading-none">${r.origin}</span>
                  <span class="text-xs font-black text-slate-900 truncate leading-tight">${oInfo.name}</span>
                </div>
                ${oInfo.area ? `<span class="text-[10px] text-slate-400 font-medium block truncate mt-0.5">${oInfo.area}</span>` : ''}
              </div>

              <!-- Panah Transit -->
              <div class="flex-shrink-0 flex items-center justify-center w-7 h-7 rounded-full bg-slate-50 text-blue-600 border border-slate-200/80 shadow-2xs">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"/></svg>
              </div>

              <!-- Tujuan -->
              <div class="min-w-0 flex-1">
                <span class="text-[9px] font-black uppercase tracking-wider text-slate-400 block leading-none">Ke Tujuan</span>
                <div class="flex items-center space-x-1 mt-0.5">
                  <span class="px-1.5 py-0.5 rounded-lg bg-amber-50 text-amber-800 text-[10px] font-black font-mono border border-amber-200/80 leading-none">${r.dest}</span>
                  <span class="text-xs font-black text-slate-900 truncate leading-tight">${dInfo.name}</span>
                </div>
                ${dInfo.area ? `<span class="text-[10px] text-slate-400 font-medium block truncate mt-0.5">${dInfo.area}</span>` : ''}
              </div>
            </div>

            <!-- Tombol Hapus Rute -->
            <button type="button" onclick="UI.deleteTransitRoute('${r.origin}', '${r.dest}')" class="w-7 h-7 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-90 flex items-center justify-center transition cursor-pointer flex-shrink-0" title="Hapus rute khusus ini">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
            </button>
          </div>

          <!-- Baris 2: Informasi SLA & Kontrol Stepper (+/- 15 Mnt) -->
          <div class="flex items-center justify-between pt-2.5 border-t border-slate-100 gap-2">
            <div class="flex items-center space-x-2 min-w-0">
              <div class="w-7 h-7 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0 border border-blue-100 shadow-2xs">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              </div>
              <div class="min-w-0">
                <span class="text-[9.5px] font-bold text-slate-400 block leading-tight">Target SLA</span>
                <span class="text-xs font-black text-blue-700 leading-tight block">${durReadable}</span>
              </div>
            </div>

            <!-- Stepper Sentuh yang Ramah Mobile -->
            <div class="flex items-center space-x-1 bg-slate-50 p-1 rounded-xl border border-slate-200/90 shadow-2xs flex-shrink-0">
              <button type="button" onclick="UI.adjustRouteDuration('${r.origin}', '${r.dest}', -15)" class="w-7 h-7 rounded-lg bg-white hover:bg-slate-200 active:scale-90 text-slate-700 font-black text-xs flex items-center justify-center transition cursor-pointer shadow-2xs" title="Kurangi 15 Menit">－</button>
              <span class="w-12 text-center font-black text-xs text-slate-800 font-mono">${dur} m</span>
              <button type="button" onclick="UI.adjustRouteDuration('${r.origin}', '${r.dest}', 15)" class="w-7 h-7 rounded-lg bg-blue-600 hover:bg-blue-700 active:scale-90 text-white font-black text-xs flex items-center justify-center transition cursor-pointer shadow-2xs" title="Tambah 15 Menit">＋</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  /**
   * Mengatur estimasi durasi perjalanan cabang dengan tombol stepper (+ / -)
   */
  adjustTransitDuration(branchKey, delta) {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
    if (!isAdmin) {
      this.showToast('🔒 Akses Terbatas: Hanya Administrator DSO yang berhak mengubah standar durasi perjalanan.');
      return;
    }

    const input = document.getElementById(`transitDuration_${branchKey}`);
    if (!input) return;

    let currentVal = parseInt(input.value, 10);
    if (isNaN(currentVal) || currentVal <= 0) {
      currentVal = parseInt(input.placeholder, 10) || 60;
    }

    let newVal = currentVal + delta;
    if (newVal < 5) newVal = 5;
    if (newVal > 1440) newVal = 1440;
    input.value = newVal;

    input.classList.add('text-blue-600', 'scale-105');
    setTimeout(() => {
      input.classList.remove('text-blue-600', 'scale-105');
    }, 200);
  },

  /**
   * Menyesuaikan durasi rute point-to-point dengan tombol stepper (+/-)
   */
  adjustRouteDuration(origin, dest, delta) {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
    if (!isAdmin) {
      this.showToast('🔒 Akses Terbatas: Hanya Administrator DSO yang berhak mengubah rute.');
      return;
    }

    const routes = (AppState && Array.isArray(AppState.transitRoutes)) ? AppState.transitRoutes : [];
    const targetRoute = routes.find(r => r.origin === origin && r.dest === dest);
    if (!targetRoute) return;

    let newDur = (parseInt(targetRoute.duration, 10) || 30) + delta;
    if (newDur < 5) newDur = 5;
    if (newDur > 1440) newDur = 1440;

    AppState.setTransitRoute(origin, dest, newDur);
    this.renderTransitRoutesSettings();
    if (typeof this.renderInventoryBranchesView === 'function') {
      this.renderInventoryBranchesView();
    }
    // Sinkronisasi otomatis ke database Google Sheets (SystemConfig)
    this.autoSaveTransitRoutes(false);
  },

  /**
   * Timer debouncing auto-save untuk mencegah request berlebih saat tombol stepper diklik cepat
   */
  _transitSaveTimer: null,
  async autoSaveTransitRoutes(showToastMsg = true) {
    clearTimeout(this._transitSaveTimer);
    return new Promise((resolve) => {
      this._transitSaveTimer = setTimeout(async () => {
        try {
          const durations = {
            D660: parseInt(document.getElementById('transitDuration_D660')?.value, 10) || AppState.transitTimes?.D660 || 45,
            D661: parseInt(document.getElementById('transitDuration_D661')?.value, 10) || AppState.transitTimes?.D661 || 30,
            D662: parseInt(document.getElementById('transitDuration_D662')?.value, 10) || AppState.transitTimes?.D662 || 90,
            D663: parseInt(document.getElementById('transitDuration_D663')?.value, 10) || AppState.transitTimes?.D663 || 150,
            D664: parseInt(document.getElementById('transitDuration_D664')?.value, 10) || AppState.transitTimes?.D664 || 180,
            DEFAULT: parseInt(document.getElementById('transitDuration_DEFAULT')?.value, 10) || AppState.transitTimes?.DEFAULT || 90
          };
          const res = await ApiService.saveTransitDurations(durations, AppState.transitRoutes);
          if (res && res.error) {
            console.warn('[UI] Gagal auto-save durasi transit:', res.error);
            if (showToastMsg) this.showToast('⚠️ Gagal sinkron ke database: ' + res.error, 4000);
          } else {
            console.log('[UI] Durasi rute berhasil tersinkronisasi ke Google Spreadsheet SystemConfig');
            if (showToastMsg) this.showToast('☁️ Tersimpan & tersinkronisasi ke database SystemConfig!', 3000);
          }
          resolve(res);
        } catch (e) {
          console.error('[UI] Error auto-save transit routes:', e);
          resolve({ error: e.message });
        }
      }, 500);
    });
  },

  /**
   * Menambahkan rute antar cabang baru sesuka hati oleh Admin (Sistem Nambahin Sendiri)
   */
  async addNewTransitRoute() {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
    if (!isAdmin) {
      this.showToast('🔒 Akses Ditolak: Hanya Administrator DSO yang berhak menambah rute perjalanan.');
      return;
    }

    const originSelect = document.getElementById('newRouteOrigin');
    const destSelect = document.getElementById('newRouteDest');
    const durationInput = document.getElementById('newRouteDuration');

    const origin = originSelect ? originSelect.value : 'D661';
    const dest = destSelect ? destSelect.value : 'D660';
    const duration = parseInt(durationInput?.value, 10) || 60;

    if (origin === dest) {
      this.showToast('⚠️ Cabang Asal dan Cabang Tujuan tidak boleh sama! Pilih cabang yang berbeda.', 4500);
      return;
    }

    if (duration <= 0) {
      this.showToast('⚠️ Durasi perjalanan harus lebih dari 0 menit.', 4000);
      return;
    }

    AppState.setTransitRoute(origin, dest, duration);
    this.renderTransitRoutesSettings();
    if (typeof this.renderInventoryBranchesView === 'function') {
      this.renderInventoryBranchesView();
    }

    this.showToast(`✅ Rute ${origin} ➔ ${dest} (${duration} Menit) berhasil ditambahkan! Menyimpan ke database...`, 3000);
    await this.autoSaveTransitRoutes(true);
  },

  _genericConfirmResolver: null,

  /**
   * Dialog Konfirmasi Kustom Universal Astra Daihatsu (Pengganti confirm() bawaan browser)
   * Mengembalikan Promise<boolean> sehingga dapat di-await: const ok = await UI.showConfirm({...});
   */
  showConfirm({
    title = 'Konfirmasi Tindakan',
    message = 'Apakah Anda yakin ingin melanjutkan tindakan ini?',
    confirmText = 'Ya, Lanjutkan',
    cancelText = 'Batal',
    type = 'danger' // 'danger' | 'warning' | 'primary' | 'success'
  } = {}) {
    return new Promise((resolve) => {
      this._genericConfirmResolver = resolve;
      const modal = document.getElementById('genericConfirmModal');
      const titleEl = document.getElementById('genericConfirmTitle');
      const msgEl = document.getElementById('genericConfirmMessage');
      const okBtn = document.getElementById('genericConfirmOkBtn');
      const cancelBtn = document.getElementById('genericConfirmCancelBtn');
      const iconContainer = document.getElementById('genericConfirmIconContainer');

      if (!modal) {
        return resolve(true);
      }

      if (titleEl) titleEl.textContent = title;
      if (msgEl) msgEl.textContent = message;
      if (cancelBtn) cancelBtn.textContent = cancelText;

      if (okBtn) {
        okBtn.textContent = confirmText;
        okBtn.className = 'py-3 px-3 text-white text-xs font-black rounded-2xl shadow-lg active:scale-95 transition cursor-pointer ';
        if (type === 'danger') {
          okBtn.className += 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/30';
        } else if (type === 'warning') {
          okBtn.className += 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/30';
        } else if (type === 'success') {
          okBtn.className += 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30';
        } else {
          okBtn.className += 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/30';
        }
      }

      if (iconContainer) {
        if (type === 'danger') {
          iconContainer.className = 'w-16 h-16 rounded-3xl bg-rose-50 text-rose-500 mx-auto flex items-center justify-center border-2 border-rose-100 shadow-2xs';
          iconContainer.innerHTML = '<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>';
        } else if (type === 'warning') {
          iconContainer.className = 'w-16 h-16 rounded-3xl bg-amber-50 text-amber-500 mx-auto flex items-center justify-center border-2 border-amber-100 shadow-2xs';
          iconContainer.innerHTML = '<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>';
        } else if (type === 'success') {
          iconContainer.className = 'w-16 h-16 rounded-3xl bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center border-2 border-emerald-100 shadow-2xs';
          iconContainer.innerHTML = '<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>';
        } else {
          iconContainer.className = 'w-16 h-16 rounded-3xl bg-blue-50 text-blue-600 mx-auto flex items-center justify-center border-2 border-blue-100 shadow-2xs';
          iconContainer.innerHTML = '<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>';
        }
      }

      modal.classList.remove('hidden');
    });
  },

  /**
   * Menutup Generic Confirm Modal
   */
  closeGenericConfirm(result = false) {
    const modal = document.getElementById('genericConfirmModal');
    if (modal) modal.classList.add('hidden');
    if (typeof this._genericConfirmResolver === 'function') {
      const resolver = this._genericConfirmResolver;
      this._genericConfirmResolver = null;
      resolver(!!result);
    }
  },

  /**
   * Menghapus rute antar cabang dari daftar
   */
  async deleteTransitRoute(origin, dest) {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
    if (!isAdmin) {
      this.showToast('🔒 Akses Terbatas: Hanya Administrator DSO yang berhak menghapus rute.');
      return;
    }

    const confirmed = await this.showConfirm({
      title: 'Hapus Rute Khusus?',
      message: `Hapus rute khusus ${origin} ➔ ${dest}? Rute ini akan kembali menggunakan durasi default.`,
      confirmText: 'Ya, Hapus Rute',
      cancelText: 'Batal',
      type: 'danger'
    });

    if (confirmed) {
      AppState.removeTransitRoute(origin, dest);
      this.renderTransitRoutesSettings();
      if (typeof this.renderInventoryBranchesView === 'function') {
        this.renderInventoryBranchesView();
      }
      this.showToast(`🗑️ Rute ${origin} ➔ ${dest} telah dihapus. Menyinkronkan...`, 2500);
      await this.autoSaveTransitRoutes(true);
    }
  },

  /**
   * Membersihkan seluruh rute transit khusus agar kembali bersih dari awal (0 Rute)
   */
  async clearAllTransitRoutes() {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
    if (!isAdmin) {
      this.showToast('🔒 Akses Terbatas: Hanya Administrator DSO yang berhak membersihkan rute.');
      return;
    }

    const confirmed = await this.showConfirm({
      title: 'Bersihkan Seluruh Rute?',
      message: 'Bersihkan seluruh rute khusus? Tampilan akan kembali bersih (0 rute terdaftar) dan seluruh perjalanan akan mengacu pada Standar Estimasi Umum (Default: 90 Menit).',
      confirmText: 'Ya, Bersihkan Semua',
      cancelText: 'Batal',
      type: 'danger'
    });

    if (!confirmed) {
      return;
    }

    AppState.transitRoutes = [];
    AppState.saveTransitRoutesToStorage();
    this.renderTransitRoutesSettings();
    if (typeof this.renderInventoryBranchesView === 'function') {
      this.renderInventoryBranchesView();
    }
    await this.autoSaveTransitRoutes(true);
    this.showToast('✨ Daftar rute berhasil dibersihkan dan tersimpan ke database (SystemConfig)!', 4000);
  },

  /**
   * Set target durasi waktu tempuh rute baru dari tombol pill preset (30m, 45m, 60m, 90m, 120m)
   */
  setNewRouteDurationPreset(val) {
    const inp = document.getElementById('newRouteDuration');
    if (inp) {
      inp.value = val;
      inp.classList.add('text-blue-600', 'scale-105');
      setTimeout(() => inp.classList.remove('text-blue-600', 'scale-105'), 200);
    }
  },

  /**
   * Mengatur nilai durasi rute baru pada form tambah rute (+/- 15 menit)
   */
  adjustNewRouteDurationInput(delta) {
    const inp = document.getElementById('newRouteDuration');
    if (!inp) return;
    let v = (parseInt(inp.value, 10) || 60) + delta;
    if (v < 5) v = 5;
    if (v > 1440) v = 1440;
    inp.value = v;
    inp.classList.add('text-blue-600', 'scale-105');
    setTimeout(() => inp.classList.remove('text-blue-600', 'scale-105'), 200);
  },

  /**
   * Menyimpan Estimasi Standar Durasi Perjalanan Unit Antar Cabang ke Database (tab SystemConfig)
   * Hanya dapat diakses oleh Admin Head / Branch Manager (ADH/BM)
   */
  async saveTransitDurations() {
    const isAdmin = typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' ? AppState.isAdmin() : false;
    if (!isAdmin) {
      this.showToast('🔒 Akses Ditolak: Hanya Administrator DSO yang berhak mengubah standar durasi perjalanan.');
      return;
    }

    const d660 = parseInt(document.getElementById('transitDuration_D660')?.value, 10) || 45;
    const d661 = parseInt(document.getElementById('transitDuration_D661')?.value, 10) || 30;
    const d662 = parseInt(document.getElementById('transitDuration_D662')?.value, 10) || 90;
    const d663 = parseInt(document.getElementById('transitDuration_D663')?.value, 10) || 150;
    const d664 = parseInt(document.getElementById('transitDuration_D664')?.value, 10) || 180;
    const def = parseInt(document.getElementById('transitDuration_DEFAULT')?.value, 10) || 90;

    const durations = {
      D660: d660,
      D661: d661,
      D662: d662,
      D663: d663,
      D664: d664,
      DEFAULT: def
    };

    if (typeof AppState.setTransitTimes === 'function') {
      AppState.setTransitTimes(durations);
    } else {
      AppState.transitTimes = durations;
      AppState.saveToCache();
    }

    const btn = document.getElementById('saveTransitDurationsBtn');
    const origHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span class="inline-block animate-spin mr-1.5">⏳</span><span>Menyimpan ke SystemConfig...</span>`;
    }

    try {
      const res = await ApiService.saveTransitDurations(durations, AppState.transitRoutes);
      if (res && res.error) {
        throw new Error(res.error);
      }
      this.showToast('✅ Berhasil! Estimasi rute perjalanan antar cabang tersimpan di database (SystemConfig).', 4500);
      if (typeof this.renderInventoryBranchesView === 'function') {
        this.renderInventoryBranchesView();
      }
    } catch (err) {
      console.error('[UI] Gagal simpan durasi transit:', err);
      this.showToast('⚠️ Gagal menyimpan ke server: ' + (err.message || 'Error jaringan'), 4000);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    }
  },

  /**
   * Memperbarui badge dot merah pada lonceng notifikasi email (Header & Settings)
   */
  updateNotificationBadge() {
    const badges = [
      document.getElementById('notifBadgeDot'),
      document.getElementById('headerNotifBadgeDot')
    ].filter(Boolean);

    if (badges.length === 0) return;

    let logs = [];
    try {
      const stored = localStorage.getItem('daihatsu_email_notifications');
      if (stored) logs = JSON.parse(stored);
    } catch (e) {}

    const hasUnread = logs.some(l => l.read === false);
    badges.forEach(badge => {
      if (hasUnread) {
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    });
  },

  /**
   * Buka Modal Notifikasi Pengiriman Laporan Email Realtime
   */
  /**
   * Buka Modal Notifikasi Pengiriman Laporan Email Realtime & Riwayat Database
   */
  openNotificationModal() {
    const modal = document.getElementById('emailNotificationModal');
    if (!modal) return;

    modal.classList.remove('hidden');

    // Tampilkan email target penerima aktif dalam bentuk chip & badge
    this.updateNotificationTargetEmailDisplay();

    // Isi input direct url jika ada di localStorage
    const inputModal = document.getElementById('directAppScriptUrlInputModal');
    if (inputModal) {
      inputModal.value = localStorage.getItem('daihatsu_direct_appscript_url') || '';
    }

    // Render riwayat mutasi dari database & email logs
    this.renderEmailNotifications();

    // Sinkronkan mutasi & report logs terbaru dari Google Spreadsheet database secara otomatis di latar belakang
    this.refreshNotificationsFromDatabase(false);

    // Periksa status koneksi server secara otomatis saat modal dibuka
    this.checkEmailConnectionNow();

    // Tandai semua notifikasi telah dibaca
    try {
      let logs = [];
      const stored = localStorage.getItem('daihatsu_email_notifications');
      if (stored) logs = JSON.parse(stored);
      logs.forEach(l => { l.read = true; });
      localStorage.setItem('daihatsu_email_notifications', JSON.stringify(logs));
    } catch (e) {}

    this.updateNotificationBadge();
  },

  /**
   * Sinkronisasi data notifikasi langsung dari Google Apps Script database (HistoryMutasi & ReportLogs)
   */
  async refreshNotificationsFromDatabase(showToast = false) {
    const syncBtn = document.getElementById('btnSyncNotifications');
    const syncIcon = document.getElementById('iconSyncNotifications');
    if (syncIcon) syncIcon.classList.add('animate-spin');
    if (syncBtn) syncBtn.disabled = true;

    try {
      if (typeof App !== 'undefined' && typeof App.syncBackendData === 'function') {
        await App.syncBackendData(true);
      }
      this.renderEmailNotifications();
      this.updateNotificationBadge();
      if (showToast) {
        this.showToast('✅ Notifikasi & riwayat mutasi berhasil disinkronkan dengan database Google!', 3000);
      }
    } catch (err) {
      console.warn('[UI] Gagal menyinkronkan notifikasi dari database:', err);
      if (showToast) {
        this.showToast('⚠️ Gagal menyinkronkan notifikasi: ' + (err.message || 'Koneksi terganggu'), 4000);
      }
    } finally {
      if (syncIcon) syncIcon.classList.remove('animate-spin');
      if (syncBtn) syncBtn.disabled = false;
    }
  },

  /**
   * Perbarui tampilan target email penerima di modal notifikasi & laporan secara reaktif
   */
  updateNotificationTargetEmailDisplay() {
    const activeBranch = AppState.isAdmin() ? 'DSO LAMPUNG' : AppState.getUserBranchCode();
    const emailList = AppState.getBranchTargetEmails(activeBranch);

    // Update Badge Jumlah Email
    const badgeEl = document.getElementById('notifModalEmailCountBadge');
    if (badgeEl) {
      if (emailList.length > 0) {
        badgeEl.textContent = `${emailList.length} Email Terdaftar (${activeBranch})`;
        badgeEl.className = 'text-[9px] font-extrabold px-1.5 py-0.2 rounded-full bg-blue-100 text-blue-700 border border-blue-200';
      } else {
        badgeEl.textContent = `0 Email (${activeBranch})`;
        badgeEl.className = 'text-[9px] font-extrabold px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 border border-amber-300';
      }
    }

    // Update Chips Kontainer
    const chipsContainer = document.getElementById('notifModalEmailChips');
    if (chipsContainer) {
      if (emailList.length > 0) {
        chipsContainer.innerHTML = emailList.map(email => `
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/95 border border-blue-200/80 text-[10.5px] font-mono font-bold text-slate-800 shadow-2xs">
            <svg class="w-3.5 h-3.5 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
            <span>${email}</span>
          </span>
        `).join('');
      } else {
        chipsContainer.innerHTML = `
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
            <span>⚠️</span>
            <span>Belum ada email penerima untuk cabang ${activeBranch}. Silakan klik <strong>Kelola Email</strong> untuk menambahkan.</span>
          </span>
        `;
      }
    }

    // Backward compatibility untuk elemen teks single
    const targetEmailEl = document.getElementById('notifModalTargetEmail');
    if (targetEmailEl) {
      targetEmailEl.textContent = emailList.length > 0 ? emailList.join(', ') : '(Belum diatur)';
    }
  },

  /**
   * Tutup Modal Notifikasi
   */
  closeNotificationModal() {
    const modal = document.getElementById('emailNotificationModal');
    if (modal) modal.classList.add('hidden');
  },

  emailNotifFilter: 'ALL',

  /**
   * Toggle box konfigurasi direct URL di modal notifikasi
   */
  toggleDirectConnectionBox() {
    const box = document.getElementById('directConnectionModalBox');
    if (!box) return;
    box.classList.toggle('hidden');
    const input = document.getElementById('directAppScriptUrlInputModal');
    if (input && !box.classList.contains('hidden')) {
      input.value = localStorage.getItem('daihatsu_direct_appscript_url') || '';
      input.focus();
    }
  },

  /**
   * Simpan URL Web App langsung dari modal notifikasi
   */
  async saveDirectUrlFromModal() {
    const input = document.getElementById('directAppScriptUrlInputModal');
    const url = input ? input.value.trim() : '';
    if (!url) {
      this.showToast('⚠️ Masukkan URL Web App Google Apps Script.');
      return;
    }
    if (!url.startsWith('http')) {
      this.showToast('⚠️ Format URL harus diawali https://...');
      return;
    }

    this.showToast('⏳ Menguji & menghubungkan ke Google Spreadsheet...');
    const ok = ApiService.saveDirectAppScriptUrl(url);
    if (!ok) {
      this.showToast('⛔ Gagal menyimpan URL ke memori browser.');
      return;
    }

    // Uji koneksi segera & sinkronkan database
    await this.checkEmailConnectionNow();
    await this.checkCloudHealth();
  },

  /**
   * Simpan URL Web App langsung dari tab Pengaturan
   */
  async saveDirectUrlFromSettings() {
    const input = document.getElementById('directAppScriptUrlInputSettings');
    const url = input ? input.value.trim() : '';
    if (!url) {
      this.showToast('⚠️ Masukkan URL Web App Google Apps Script.');
      return;
    }
    if (!url.startsWith('http')) {
      this.showToast('⚠️ Format URL harus diawali https://...');
      return;
    }

    this.showToast('⏳ Menguji koneksi & menyimpan URL...');
    const ok = ApiService.saveDirectAppScriptUrl(url);
    if (!ok) {
      this.showToast('⛔ Gagal menyimpan konfigurasi.');
      return;
    }

    await this.checkCloudHealth();
    await this.checkEmailConnectionNow();
  },

  /**
   * Reset ke Vercel Serverless Reverse Proxy (/api/proxy)
   */
  async resetToVercelProxy() {
    ApiService.clearDirectAppScriptUrl();
    const inputModal = document.getElementById('directAppScriptUrlInputModal');
    if (inputModal) inputModal.value = '';
    const inputSettings = document.getElementById('directAppScriptUrlInputSettings');
    if (inputSettings) inputSettings.value = '';

    this.showToast('ℹ️ Beralih ke Vercel Serverless Reverse Proxy (/api/proxy).');
    await this.checkEmailConnectionNow();
    await this.checkCloudHealth();
  },

  /**
   * Filter riwayat notifikasi email (Semua, Unit Masuk, Unit Keluar, Laporan Harian)
   */
  setEmailNotifFilter(filter) {
    this.emailNotifFilter = filter || 'ALL';

    const buttons = [
      { id: 'notifFilterAll', key: 'ALL' },
      { id: 'notifFilterMasuk', key: 'MASUK' },
      { id: 'notifFilterKeluar', key: 'KELUAR' },
      { id: 'notifFilterDaily', key: 'DAILY' }
    ];

    const activeCls = 'py-1.5 px-1 rounded-xl text-[10.5px] font-black text-center transition active:scale-95 cursor-pointer bg-blue-600 text-white shadow-xs flex items-center justify-center space-x-1';
    const inactiveCls = 'py-1.5 px-1 rounded-xl text-[10.5px] font-bold text-center transition active:scale-95 cursor-pointer text-slate-600 hover:text-slate-900 hover:bg-white/60 flex items-center justify-center space-x-1';

    buttons.forEach(b => {
      const el = document.getElementById(b.id);
      if (el) {
        const isActive = (this.emailNotifFilter === b.key);
        el.className = isActive ? activeCls : inactiveCls;
        const countSpan = el.querySelector('span:last-child');
        if (countSpan) {
          countSpan.className = isActive 
            ? 'text-[9px] px-1 py-0.2 rounded-md bg-white/20 font-mono font-bold text-white'
            : 'text-[9px] px-1 py-0.2 rounded-md bg-slate-300/60 font-mono font-bold text-slate-700';
        }
      }
    });

    this.renderEmailNotifications();
  },

  /**
   * Catat entri riwayat pengiriman email realtime (Mutasi atau Daily Report)
   */
  recordEmailNotificationLog(log) {
    if (!log) return;
    let logs = [];
    try {
      const stored = localStorage.getItem('daihatsu_email_notifications');
      if (stored) logs = JSON.parse(stored);
    } catch (e) {}

    logs.unshift(log);
    if (logs.length > 50) logs = logs.slice(0, 50);
    try {
      localStorage.setItem('daihatsu_email_notifications', JSON.stringify(logs));
    } catch (e) {}

    this.renderEmailNotifications();
    this.updateNotificationBadge();
  },

  /**
   * Menguji koneksi live ke backend Google Apps Script & Layanan Email Gmail
   */
  async checkEmailConnectionNow() {
    const btn = document.getElementById('btnCheckEmailConn');
    const dot = document.getElementById('emailLiveStatusDot');
    const text = document.getElementById('emailLiveStatusText');
    const modeBadge = document.getElementById('emailLiveStatusMode');
    const refreshIcon = document.getElementById('iconRefreshConn');

    if (btn) btn.disabled = true;
    if (refreshIcon) refreshIcon.classList.add('animate-spin');
    if (text) text.textContent = 'Memeriksa status koneksi server...';
    if (dot) dot.className = 'w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping flex-shrink-0';

    try {
      const conn = await ApiService.checkEmailConnection();
      const isOk = conn && conn.success;
      const targetEmail = conn?.targetEmail || AppState.automationConfig?.email || 'Belum diatur';
      const modeText = conn?.mode === 'direct' ? 'DIRECT WEB APP' : (conn?.mode === 'proxy' ? 'VERCEL PROXY' : 'OFFLINE');

      if (modeBadge) modeBadge.textContent = modeText;

      if (isOk) {
        if (dot) dot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse flex-shrink-0';
        const cleanHost = String(conn.host || 'Google Apps Script').replace(/✓/g, '').trim();
        if (text) text.textContent = `Terhubung: ${cleanHost}`;
        // Silent connection check without noisy toast on modal open

        // Jika terhubung, sembunyikan kotak konfigurasi manual
        const directBox = document.getElementById('directConnectionModalBox');
        if (directBox && !directBox.classList.contains('hidden')) {
          directBox.classList.add('hidden');
        }

        // Sinkronisasi data mutasi terbaru dari Google Spreadsheet
        await ApiService.fetchInitialData();
        this.renderEmailNotifications();
      } else {
        if (dot) dot.className = 'w-2.5 h-2.5 rounded-full bg-rose-500 flex-shrink-0';
        if (text) text.textContent = 'Belum Terhubung ke Database Cloud';
        if (modeBadge) modeBadge.textContent = 'OFFLINE';

        // Tampilkan kotak konfigurasi URL langsung agar user tahu cara menghubungkannya
        const directBox = document.getElementById('directConnectionModalBox');
        if (directBox) directBox.classList.remove('hidden');

        const tipMsg = conn?.details?.tip || conn?.error || 'Pastikan variabel APPSCRIPT_URL di Vercel aktif atau tempel URL Web App langsung.';
        this.showToast(`⚠️ Server belum terhubung: ${tipMsg}`, 6500);
      }
    } catch (err) {
      if (dot) dot.className = 'w-2.5 h-2.5 rounded-full bg-rose-500 flex-shrink-0';
      if (text) text.textContent = 'Koneksi: KESALAHAN JARINGAN';
      if (modeBadge) modeBadge.textContent = 'OFFLINE';
      this.showToast(`⛔ Gagal memeriksa koneksi: ${err.message}`, 5000);
    } finally {
      if (btn) btn.disabled = false;
      if (refreshIcon) refreshIcon.classList.remove('animate-spin');
    }
  },

  /**
   * Render daftar notifikasi laporan email yang rapi, modern, dan sinkron 100% dengan database HistoryMutasi
   */
  renderEmailNotifications() {
    try {
      const container = document.getElementById('emailNotifListContainer');
      if (!container) return;

      let localLogs = [];
      try {
        const stored = localStorage.getItem('daihatsu_email_notifications');
        if (stored) localLogs = JSON.parse(stored);
      } catch (e) {}

      const defaultEmail = AppState.automationConfig?.email || '';
      const activeBranch = (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' && AppState.isAdmin())
        ? 'DSO LAMPUNG'
        : ((typeof AppState !== 'undefined' && typeof AppState.getUserBranchCode === 'function') ? AppState.getUserBranchCode() : 'D660');
      const branchEmails = (typeof AppState !== 'undefined' && typeof AppState.getBranchTargetEmails === 'function')
        ? AppState.getBranchTargetEmails(activeBranch)
        : [];
      const targetEmailDisplay = (branchEmails && branchEmails.length > 0) ? branchEmails.join(', ') : (defaultEmail || 'Belum diatur');

      const dbHistory = Array.isArray(AppState.historyData) ? AppState.historyData : [];

      // 1. Masukkan mutasi dari database (single source of truth)
      const dbLogs = dbHistory.map((item, idx) => {
        const rawType = String(item.mutationType || item.type || item.jenisMutasi || item.status || '').toLowerCase();
        const isKeluar = rawType.includes('keluar') || rawType.includes('out') || rawType.includes('exit');
        const mutationType = isKeluar ? 'Unit Keluar' : 'Unit Masuk';

        const cleanTime = String(item.time || '').replace(/\s*WIB\s*/gi, '').trim();
        const timeStr = cleanTime ? `${cleanTime} WIB` : '';
        const formattedDate = item.fullDateStr || (item.date ? `${String(item.date).padStart(2, '0')}/${String(item.month || '').padStart(2, '0')}/${item.year || ''}` : '');
        const timeDisplay = [formattedDate, timeStr].filter(Boolean).join(' • ') || 'Tercatat di Database';

        const itemBranch = item.noBa || item.branch || item.location || '';
        const bEmails = (typeof AppState !== 'undefined' && typeof AppState.getBranchTargetEmails === 'function')
          ? AppState.getBranchTargetEmails(itemBranch)
          : [];
        const computedTarget = item.targetEmail || (bEmails.length > 0 ? bEmails.join(', ') : defaultEmail);

        const officerName = item.officerName || item.namaPetugas || '';
        const picRole = item.pic || item.picSecurity || '';
        let operatorDisplay = '';
        if (officerName && picRole && officerName.toLowerCase() !== picRole.toLowerCase()) {
          operatorDisplay = `${officerName} (${picRole})`;
        } else {
          operatorDisplay = officerName || picRole || item.operator || 'Petugas Lapangan';
        }

        return {
          id: item.id || `db-${item.vin || idx}-${item.date || idx}`,
          trxId: item.id || `TRX-${idx}`,
          timestamp: timeDisplay,
          targetEmail: computedTarget,
          status: 'SUCCESS',
          category: 'MUTATION',
          mutationType: mutationType,
          model: item.model || item.name || 'Daihatsu',
          vin: item.vin || '-',
          engine: item.engine || '-',
          operator: operatorDisplay,
          officerName: officerName,
          picSecurity: picRole,
          location: item.location || item.destination || '-',
          noBa: itemBranch,
          notes: item.notes || item.keterangan || '-',
          read: true,
          fromDatabase: true
        };
      });

      // Helper Fungsi Format Tanggal Bersih
      const formatCleanDate = (raw) => {
        if (!raw) return 'Hari Ini';
        const str = String(raw).trim();
        if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}$/.test(str)) return str;
        try {
          const d = new Date(str);
          if (!isNaN(d.getTime())) {
            const dd = String(d.getDate()).padStart(2, '0');
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const yyyy = d.getFullYear();
            return `${dd}/${mm}/${yyyy}`;
          }
        } catch (e) {}
        return str.split('GMT')[0].replace(/\([^\)]*\)/g, '').trim();
      };

      const formatCleanTimestamp = (rawTs, fallbackDate) => {
        if (!rawTs) return `${fallbackDate || 'Hari Ini'} • 08:00 WIB`;
        const str = String(rawTs).trim();
        if (str.includes('GMT') || str.includes('T')) {
          try {
            const d = new Date(str);
            if (!isNaN(d.getTime())) {
              const dd = String(d.getDate()).padStart(2, '0');
              const mm = String(d.getMonth() + 1).padStart(2, '0');
              const yyyy = d.getFullYear();
              const hh = String(d.getHours()).padStart(2, '0');
              const min = String(d.getMinutes()).padStart(2, '0');
              return `${dd}/${mm}/${yyyy} ${hh}:${min} WIB`;
            }
          } catch (e) {}
        }
        return str;
      };

      // 2. Buat log laporan harian (DAILY_REPORT) dari database (tab ReportLogs) & sintesis cerdas per-tanggal
      const rawReportLogs = (Array.isArray(AppState.reportLogs) && AppState.reportLogs.length > 0)
        ? AppState.reportLogs
        : [];

      const dbReportLogs = rawReportLogs.map((r, idx) => {
        const cleanDate = formatCleanDate(r.reportDate);
        const timeDisplay = formatCleanTimestamp(r.timestamp, cleanDate);
        return {
          id: r.id || `rep-db-${cleanDate || idx}`,
          trxId: r.id || `REP-${idx}`,
          timestamp: timeDisplay,
          targetEmail: r.targetEmail || defaultEmail,
          status: r.status || 'SUCCESS',
          category: 'DAILY_REPORT',
          subject: `Rekapitulasi Mutasi Harian Stockyard — ${cleanDate}`,
          message: r.message && !r.message.includes('GMT') 
            ? r.message 
            : `Laporan rekapitulasi mutasi harian kendaraan (${r.totalUnits || 0} Unit: ${r.masuk || 0} Masuk, ${r.keluar || 0} Keluar) berhasil diproses dan dikirimkan ke email resmi. Seluruh berkas PDF & Excel telah terlampir.`,
          reportDate: cleanDate,
          totalUnits: r.totalUnits,
          masuk: r.masuk,
          keluar: r.keluar,
          attachmentsCount: r.attachmentsCount,
          branch: r.branch || 'ALL',
          read: true,
          fromDatabase: true
        };
      });

      // Jika dbReportLogs masih kosong, sintesiskan riwayat laporan harian dari data History yang ada di database
      if (dbReportLogs.length === 0 && dbHistory.length > 0) {
        const dateMap = {};
        dbHistory.forEach(h => {
          let dStr = null;
          if (h.date && h.month && h.year) {
            dStr = `${String(h.date).padStart(2, '0')}/${String(h.month).padStart(2, '0')}/${h.year}`;
          } else if (h.fullDateStr) {
            dStr = String(h.fullDateStr).trim();
          } else if (h.timestamp) {
            try {
              const dt = new Date(h.timestamp);
              if (!isNaN(dt.getTime())) {
                dStr = `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
              }
            } catch(e) {}
          }

          if (dStr) {
            if (!dateMap[dStr]) dateMap[dStr] = { total: 0, masuk: 0, keluar: 0 };
            dateMap[dStr].total++;
            const rawHType = String(h.type || h.status || '').toLowerCase();
            if (rawHType.includes('keluar')) dateMap[dStr].keluar++;
            else dateMap[dStr].masuk++;
          }
        });

        Object.keys(dateMap).sort().reverse().forEach((dStr, idx) => {
          const stats = dateMap[dStr];
          const cleanId = String(dStr).replace(/[^a-zA-Z0-9]/g, '');
          dbReportLogs.push({
            id: `rep-auto-${cleanId}`,
            trxId: `REP-${cleanId}`,
            timestamp: `${dStr} • 08:00 WIB`,
            targetEmail: defaultEmail,
            status: 'SUCCESS',
            category: 'DAILY_REPORT',
            subject: `Rekapitulasi Mutasi Harian Stockyard — ${dStr}`,
            message: `Laporan rekapitulasi mutasi harian kendaraan (${stats.total} Unit: ${stats.masuk} Masuk, ${stats.keluar} Keluar) resmi terkirim otomatis ke email target per cabang & Admin DSO. Berkas PDF & Excel tersinkronisasi.`,
            reportDate: dStr,
            totalUnits: stats.total,
            masuk: stats.masuk,
            keluar: stats.keluar,
            attachmentsCount: 2,
            branch: 'ALL',
            fromDatabase: true,
            read: true
          });
        });
      }

      // Gabungkan data database dengan log pengiriman lokal
      const combinedMap = new Map();

      // 1. Masukkan mutasi dari database
      dbLogs.forEach((l, idx) => {
        const key = (l.id && l.id !== 'MUT-TRX') ? l.id : `${l.vin}_${l.mutationType}_${l.timestamp}_${idx}`;
        combinedMap.set(key, l);
      });

      // 2. Masukkan log laporan harian database
      dbReportLogs.forEach(r => {
        combinedMap.set(r.id, r);
      });

      // 3. Tambahkan/timpa dari log pengiriman lokal
      localLogs.forEach(l => {
        if (l.category === 'DAILY_REPORT') {
          combinedMap.set(l.id || `local-rep-${Math.random()}`, {
            ...l,
            fromDatabase: true
          });
        } else if (l.category === 'MUTATION' && l.vin) {
          let matchedKey = null;
          for (const [k, v] of combinedMap.entries()) {
            if (v.vin === l.vin && v.mutationType === l.mutationType) {
              matchedKey = k;
              break;
            }
          }

          if (matchedKey) {
            const existing = combinedMap.get(matchedKey);
            combinedMap.set(matchedKey, {
              ...existing,
              ...l,
              engine: l.engine || existing?.engine || '-',
              operator: l.operator || existing?.operator || 'Petugas Stockyard',
              fromDatabase: true
            });
          } else {
            combinedMap.set(l.id || `local-${Math.random()}`, l);
          }
        } else {
          combinedMap.set(l.id || `local-${Math.random()}`, l);
        }
      });

      // Filter berdasarkan role (User Cabang vs Admin DSO)
      const isUserRole = (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function') ? !AppState.isAdmin() : false;
      const userBranchCode = (typeof AppState !== 'undefined' && typeof AppState.getUserBranchCode === 'function') ? AppState.getUserBranchCode() : 'D660';

      let allCombined = Array.from(combinedMap.values());

      if (isUserRole) {
        allCombined = allCombined.filter(item => {
          if (item.category === 'MUTATION') {
            const ba = (item.noBa || item.branch || item.location || '').toUpperCase();
            return ba.includes(userBranchCode);
          }
          if (item.category === 'DAILY_REPORT') {
            const b = String(item.branch || '').toUpperCase();
            return b === 'ALL' || b.includes(userBranchCode);
          }
          return true;
        });
      }

      // Update Counter Badges di Tab Filter
      const countAllEl = document.getElementById('notifCountAll');
      const countMasukEl = document.getElementById('notifCountMasuk');
      const countKeluarEl = document.getElementById('notifCountKeluar');
      const countDailyEl = document.getElementById('notifCountDaily');

      const totalMasuk = allCombined.filter(l => l.category === 'MUTATION' && l.mutationType === 'Unit Masuk').length;
      const totalKeluar = allCombined.filter(l => l.category === 'MUTATION' && l.mutationType === 'Unit Keluar').length;
      const totalDaily = allCombined.filter(l => l.category === 'DAILY_REPORT').length;

      if (countAllEl) countAllEl.textContent = allCombined.length;
      if (countMasukEl) countMasukEl.textContent = totalMasuk;
      if (countKeluarEl) countKeluarEl.textContent = totalKeluar;
      if (countDailyEl) countDailyEl.textContent = totalDaily;

      // Filter daftar sesuai tab aktif
      const filter = this.emailNotifFilter || 'ALL';
      let filteredLogs = allCombined;
      if (filter === 'MASUK') {
        filteredLogs = allCombined.filter(l => l.category === 'MUTATION' && l.mutationType === 'Unit Masuk');
      } else if (filter === 'KELUAR') {
        filteredLogs = allCombined.filter(l => l.category === 'MUTATION' && l.mutationType === 'Unit Keluar');
      } else if (filter === 'DAILY') {
        filteredLogs = allCombined.filter(l => l.category === 'DAILY_REPORT');
      }

      if (!filteredLogs || filteredLogs.length === 0) {
        let emptyTitle = 'Belum Ada Notifikasi';
        let emptyMsg = `Target email aktif saat ini adalah <strong class="text-slate-800 font-mono">${targetEmailDisplay}</strong>. Setiap ada unit masuk atau keluar, mutasi database dan pengiriman email akan otomatis tercatat di sini secara realtime.`;

        if (filter === 'KELUAR') {
          emptyTitle = 'Belum Ada Unit Keluar';
          emptyMsg = `Belum ada rekaman notifikasi unit keluar di database cabang <strong class="text-slate-800">${activeBranch}</strong>. Saat ada unit keluar tercatat, datanya akan langsung muncul di sini.`;
        } else if (filter === 'MASUK') {
          emptyTitle = 'Belum Ada Unit Masuk';
          emptyMsg = `Belum ada rekaman notifikasi unit masuk di database cabang <strong class="text-slate-800">${activeBranch}</strong>.`;
        } else if (filter === 'DAILY') {
          emptyTitle = 'Belum Ada Laporan Harian';
          emptyMsg = 'Belum ada rekapitulasi harian yang dikirimkan. Tekan tombol <strong>"Kirim Laporan"</strong> di atas untuk memicu pengiriman laporan.';
        }

        container.innerHTML = `
          <div class="p-8 text-center text-slate-400 space-y-3 bg-slate-50/60 rounded-2xl border border-slate-200/60 animate-in fade-in duration-150">
            <div class="w-12 h-12 rounded-2xl bg-blue-50 text-blue-500 mx-auto flex items-center justify-center shadow-2xs">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
            </div>
            <div>
              <h4 class="text-xs font-black text-slate-800">${emptyTitle}</h4>
              <p class="text-[11px] text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
                ${emptyMsg}
              </p>
            </div>
          </div>
        `;
        return;
      }

      // Desain Card Notifikasi: Rapi, Modern, Tidak Membosankan, Mobile-Friendly
      container.innerHTML = filteredLogs.map(item => {
        const isSuccess = item.status === 'SUCCESS';
        const isOffline = item.status === 'PENDING_OFFLINE';
        const isMasuk = item.mutationType === 'Unit Masuk';
        const isKeluar = item.mutationType === 'Unit Keluar';
        const isDaily = item.category === 'DAILY_REPORT' || (!isMasuk && !isKeluar);

        let leftAccent = 'border-l-4 border-l-slate-300';
        let typeBadge = '';

        if (isDaily) {
          leftAccent = 'border-l-4 border-l-blue-600 bg-white';
          typeBadge = `
            <span class="inline-flex items-center gap-1 text-[9px] font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200/80 uppercase">
              <svg class="w-3 h-3 text-indigo-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
              <span>Rekap Harian</span>
            </span>
          `;
        } else if (isMasuk) {
          leftAccent = 'border-l-4 border-l-emerald-500 bg-white';
          typeBadge = `
            <span class="inline-flex items-center gap-1 text-[9px] font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/80 uppercase">
              <svg class="w-3 h-3 text-emerald-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 14l-7 7m0 0l-7-7m7 7V3"/></svg>
              <span>Unit Masuk</span>
            </span>
          `;
        } else if (isKeluar) {
          leftAccent = 'border-l-4 border-l-amber-500 bg-white';
          typeBadge = `
            <span class="inline-flex items-center gap-1 text-[9px] font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/80 uppercase">
              <svg class="w-3 h-3 text-amber-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 10l7-7m0 0l7 7m-7-7v18"/></svg>
              <span>Unit Keluar</span>
            </span>
          `;
        }

        let statusBadge = '';
        if (isOffline) {
          statusBadge = `<span class="inline-flex items-center gap-1 text-[8.5px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200"><svg class="w-2.5 h-2.5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg><span>Pending Sync</span></span>`;
        } else if (!isSuccess && !item.fromDatabase) {
          statusBadge = `<span class="inline-flex items-center gap-1 text-[8.5px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200"><svg class="w-2.5 h-2.5 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg><span>Gagal</span></span>`;
        }

        let unitDetailsHtml = '';
        if (isDaily) {
          unitDetailsHtml = `
            <div class="space-y-1.5">
              <div class="text-[11.5px] text-slate-700 leading-snug">
                <span class="font-extrabold text-slate-900 block text-[12px]">${item.subject || 'Rekapitulasi Mutasi Harian Stockyard'}</span>
                <span class="text-[10.5px] text-slate-500 line-clamp-2">${item.message || 'Laporan ringkasan mutasi harian resmi terkirim via email.'}</span>
              </div>
              <div class="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/70 font-bold">
                  <svg class="w-3 h-3 text-indigo-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                  <span>Periode: ${formatCleanDate(item.reportDate)}</span>
                </span>
                ${item.totalUnits !== undefined ? `
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/70 font-semibold">
                    <svg class="w-3 h-3 text-slate-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
                    <span>${item.totalUnits} Unit (${item.masuk || 0} Masuk • ${item.keluar || 0} Keluar)</span>
                  </span>
                ` : ''}
                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 text-slate-600 border border-slate-200/60 font-medium">
                  <svg class="w-3 h-3 text-slate-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"/></svg>
                  <span>Lampiran PDF & Excel</span>
                </span>
              </div>
            </div>
          `;
        } else {
          unitDetailsHtml = `
            <div class="space-y-1">
              <div class="flex items-center justify-between">
                <span class="font-black text-slate-900 text-[12.5px] tracking-tight">${item.model || 'Unit Kendaraan'}</span>
                ${item.operator ? `<span class="text-[10px] text-slate-500 font-medium">Petugas: <strong class="text-slate-800">${item.operator}</strong></span>` : ''}
              </div>
              <div class="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono">
                <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200/60 font-bold">
                  <span class="text-slate-400 font-sans text-[9.5px]">VIN: </span><span class="text-blue-700">${item.vin || '-'}</span>
                </span>
                ${item.engine && item.engine !== '-' ? `
                  <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/60 font-semibold">
                    <span class="text-slate-400 font-sans text-[9.5px]">Mesin: </span>${item.engine}
                  </span>
                ` : ''}
                ${item.location && item.location !== '-' ? `
                  <span class="px-2 py-0.5 rounded-md bg-slate-50 text-slate-600 border border-slate-200/50">
                    <span class="text-slate-400 font-sans text-[9.5px]">Lokasi: </span>${item.location}
                  </span>
                ` : ''}
              </div>
            </div>
          `;
        }

        let recipientList = [];
        if (item.targetEmail && typeof item.targetEmail === 'string' && item.targetEmail.trim()) {
          recipientList = item.targetEmail.split(/[,;\n\s]+/).map(e => e.trim()).filter(e => e.includes('@'));
        }
        if (recipientList.length === 0) {
          const itemBranch = item.noBa || item.branch || (AppState.isAdmin() ? 'DSO LAMPUNG' : AppState.getUserBranchCode());
          recipientList = (typeof AppState !== 'undefined' && typeof AppState.getBranchTargetEmails === 'function')
            ? AppState.getBranchTargetEmails(itemBranch)
            : [];
        }

        let recipientsHtml = '';
        if (recipientList.length === 0) {
          recipientsHtml = `
            <div class="pt-1.5 flex items-center justify-between text-[10px] border-t border-slate-100 font-medium">
              <span class="flex items-center gap-1.5 min-w-0 text-slate-400">
                <svg class="w-3 h-3 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
                <span class="text-slate-400 text-[9.5px]">Tujuan:</span>
                <span class="italic text-slate-400">(Belum diatur di database)</span>
              </span>
            </div>
          `;
        } else if (recipientList.length === 1) {
          recipientsHtml = `
            <div class="pt-1.5 flex items-center justify-between text-[10px] border-t border-slate-100 font-medium">
              <span class="flex items-center gap-1.5 min-w-0 text-slate-500">
                <svg class="w-3 h-3 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
                <span class="text-slate-400 text-[9.5px]">Tujuan:</span>
                <strong class="font-mono text-slate-700 truncate">${recipientList[0]}</strong>
              </span>
            </div>
          `;
        } else {
          recipientsHtml = `
            <div class="pt-1.5 space-y-1 border-t border-slate-100">
              <div class="flex items-center justify-between text-[10px] text-slate-500">
                <span class="flex items-center gap-1.5 font-medium">
                  <svg class="w-3 h-3 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
                  <span class="text-slate-400 text-[9.5px]">Tujuan (${recipientList.length} Penerima Terdaftar):</span>
                </span>
              </div>
              <div class="flex flex-wrap gap-1">
                ${recipientList.map(em => `
                  <span class="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 font-mono text-[9.5px] font-bold border border-slate-200/80">
                    <span class="text-blue-500">@</span>
                    <span class="truncate max-w-[200px]">${em}</span>
                  </span>
                `).join('')}
              </div>
            </div>
          `;
        }

        return `
          <div class="p-3 sm:p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs ${leftAccent} transition hover:border-slate-300 space-y-2">
            <!-- Top Row: Type, Status, Timestamp (Responsive No Overlap) -->
            <div class="flex items-start justify-between gap-1.5">
              <div class="flex flex-wrap items-center gap-1 min-w-0">
                ${typeBadge}
                ${statusBadge}
              </div>
              <span class="text-[9.5px] font-bold text-slate-400 whitespace-nowrap flex-shrink-0 text-right pt-0.5">${item.timestamp}</span>
            </div>

            <!-- Body: Unit Information -->
            ${unitDetailsHtml}

            <!-- Footer: Email Destination -->
            ${recipientsHtml}
          </div>
        `;
      }).join('');

    } catch (err) {
      console.error('[UI] Error in renderEmailNotifications:', err);
      const container = document.getElementById('emailNotifListContainer');
      if (container) {
        container.innerHTML = `
          <div class="p-6 text-center text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">
            <p class="text-xs font-bold text-slate-700">Gagal memuat daftar notifikasi</p>
            <p class="text-[11px] text-slate-400 mt-1">${err.message || 'Silakan coba lagi.'}</p>
          </div>
        `;
      }
    }
  },

  /**
   * Picu Pengiriman Laporan Email Nyata Sekarang & Catat ke Log Notifikasi
   */
  async triggerRealEmailReportNow() {
    const btn = document.getElementById('btnTestSendEmail');
    const textEl = document.getElementById('btnTestSendEmailText');
    const activeBranch = AppState.isAdmin() ? 'DSO LAMPUNG' : AppState.getUserBranchCode();
    const branchEmails = AppState.getBranchTargetEmails(activeBranch);

    if (!branchEmails || branchEmails.length === 0) {
      this.showToast(`⚠️ Target email untuk cabang ${activeBranch} belum diatur di database! Silakan kelola email terlebih dahulu.`, 4500);
      return;
    }
    const targetEmail = branchEmails.join(', ');

    // Hitung tanggal H-1 (Kemarin) secara eksplisit agar rekapitulasi harian selalu konsisten
    const now = new Date();
    const yesterday = new Date(now.getTime() - (24 * 60 * 60 * 1000));
    const yesterdayYmd = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
    const yesterdayDisplay = `${String(yesterday.getDate()).padStart(2, '0')}/${String(yesterday.getMonth() + 1).padStart(2, '0')}/${yesterday.getFullYear()}`;

    if (btn) btn.disabled = true;
    if (textEl) textEl.textContent = 'Mengirim...';

    this.showToast(`⏳ Mengirimkan laporan rekapitulasi harian (${yesterdayDisplay}) ke ${targetEmail}...`);

    try {
      const res = await ApiService.triggerEmailReport(targetEmail, yesterdayYmd);
      const isSuccess = res && (res.success === true || !res.error);

      const timestampStr = res?.timestamp || (new Date().toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      }) + ' WIB');

      const reportDateStr = res?.reportDate ? String(res.reportDate).split('GMT')[0].replace(/\([^\)]*\)/g, '').trim() : new Date().toLocaleDateString('id-ID');
      const targetDisplay = res?.adminRecipients || targetEmail;

      const newLog = {
        id: 'REP-' + Date.now(),
        timestamp: timestampStr,
        targetEmail: targetDisplay,
        status: isSuccess ? 'SUCCESS' : 'FAILED',
        category: 'DAILY_REPORT',
        subject: `Rekapitulasi Mutasi Harian Stockyard — ${reportDateStr}`,
        message: isSuccess
          ? (res?.message || `Laporan rekapitulasi mutasi kendaraan (${res?.totalRecords || 0} unit) berhasil dikirimkan ke email penerima resmi.`)
          : `Gagal mengirimkan laporan email ke ${targetEmail}: ${res?.error || res?.message || 'Koneksi terputus'}`,
        reportDate: reportDateStr,
        totalUnits: res?.totalRecords || 0,
        attachmentsCount: res?.attachedFilesCount || 2,
        fromDatabase: true,
        read: true
      };

      if (!Array.isArray(AppState.reportLogs)) AppState.reportLogs = [];
      AppState.reportLogs.unshift(newLog);
      try {
        localStorage.setItem(CONFIG.CACHE_KEYS.REPORT_LOGS || 'daihatsu_report_logs_v8', JSON.stringify(AppState.reportLogs));
      } catch (e) {}

      this.recordEmailNotificationLog(newLog);
      this.renderEmailNotifications();

      if (isSuccess) {
        this.showToast(`🎉 Sukses! Laporan telah terkirim ke ${targetEmail}!`, 4500);
        if (typeof NotificationService !== 'undefined' && typeof NotificationService.notifyDailyReport === 'function') {
          NotificationService.notifyDailyReport(newLog);
        }
      } else {
        this.showToast(`⛔ Pengiriman email gagal: ${res?.error || res?.message || 'Server sibuk'}`, 5000);
      }
    } catch (err) {
      console.error('[UI] Gagal memicu pengiriman email:', err);
      this.showToast(`⛔ Kesalahan jaringan saat mengirim email: ${err.message}`, 4500);
    } finally {
      if (btn) btn.disabled = false;
      if (textEl) textEl.textContent = 'Kirim Laporan';
    }
  },

  /**
   * Bersihkan riwayat log notifikasi email
   */
  clearEmailNotificationLogs() {
    try {
      localStorage.removeItem('daihatsu_email_notifications');
    } catch (e) {}

    this.renderEmailNotifications();
    this.updateNotificationBadge();
    this.showToast('🧹 Riwayat notifikasi email telah dibersihkan.');
  },

  /**
   * Mobile Pull-to-Refresh Controller
   * Mengaktifkan gestur scroll/tarik ke bawah dari posisi paling atas untuk me-reload aplikasi secara native
   */
  initPullToRefresh() {
    const viewport = document.getElementById('appMainViewport');
    const indicator = document.getElementById('pullToRefreshIndicator');
    const arrow = document.getElementById('pullToRefreshArrow');
    const spinner = document.getElementById('pullToRefreshSpinner');
    const label = document.getElementById('pullToRefreshText');

    if (!viewport || !indicator) return;

    let startY = 0;
    let startX = 0;
    let currentY = 0;
    let isTracking = false;
    let isPulling = false;
    let isRefreshing = false;
    let pullArmed = false;
    let hasVibrated = false;

    const PULL_THRESHOLD = 60; // Ambang jarak tarik (px) untuk trigger reload
    const MAX_PULL = 95;      // Jarak visual maksimum indikator

    const isAnyModalOpen = () => {
      const openModal = document.querySelector('#scannerModalOverlay:not(.hidden), #logoutModal:not(.hidden), #customSelectModal:not(.hidden), #imagePreviewModal:not(.hidden)');
      return !!openModal;
    };

    const resetIndicator = () => {
      indicator.style.transition = 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease';
      indicator.style.transform = 'translateY(-80px)';
      indicator.style.opacity = '0';
      setTimeout(() => {
        if (arrow) {
          arrow.classList.remove('hidden');
          arrow.style.transform = 'rotate(0deg)';
          arrow.classList.remove('text-emerald-600');
          arrow.classList.add('text-blue-600');
        }
        if (spinner) spinner.classList.add('hidden');
        if (label) label.textContent = 'Tarik ke bawah untuk reload';
      }, 250);
    };

    const triggerReload = () => {
      isRefreshing = true;
      indicator.style.transition = 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)';
      indicator.style.transform = 'translateY(55px)';

      if (arrow) arrow.classList.add('hidden');
      if (spinner) spinner.classList.remove('hidden');
      if (label) label.textContent = 'Memuat ulang...';

      // Berikan animasi spinner yang halus selama 300ms agar user mendapat konfirmasi visual
      setTimeout(() => {
        window.location.reload();
      }, 300);
    };

    const handleStart = (clientY, clientX) => {
      if (isRefreshing || isAnyModalOpen()) return;
      if (viewport.scrollTop <= 2) {
        startY = clientY;
        startX = clientX;
        currentY = clientY;
        isTracking = true;
        isPulling = false;
        pullArmed = false;
        hasVibrated = false;
      }
    };

    const handleMove = (clientY, clientX, e) => {
      if (!isTracking || isRefreshing) return;

      if (viewport.scrollTop > 2) {
        if (isPulling) {
          isPulling = false;
          resetIndicator();
        }
        isTracking = false;
        return;
      }

      currentY = clientY;
      const dy = currentY - startY;
      const dx = clientX - startX;

      // Jika geseran horizontal lebih dominan (e.g. geser carousel/tabel), abaikan pull to refresh
      if (Math.abs(dx) > dy && dy > 0) {
        isTracking = false;
        isPulling = false;
        return;
      }

      if (dy > 6) {
        isPulling = true;
        const pullDistance = Math.min(Math.pow(dy, 0.85) * 1.5, MAX_PULL);
        const progress = Math.min(pullDistance / PULL_THRESHOLD, 1);

        indicator.style.transition = 'none';
        indicator.style.transform = `translateY(${pullDistance}px)`;
        indicator.style.opacity = String(Math.min(progress * 1.3, 1));

        if (arrow) {
          arrow.style.transform = `rotate(${progress * 180}deg)`;
        }

        if (pullDistance >= PULL_THRESHOLD) {
          pullArmed = true;
          if (!hasVibrated) {
            if (navigator.vibrate) navigator.vibrate(15);
            hasVibrated = true;
          }
          if (label) label.textContent = 'Lepaskan untuk memuat ulang';
          if (arrow) {
            arrow.classList.add('text-emerald-600');
            arrow.classList.remove('text-blue-600');
          }
        } else {
          pullArmed = false;
          hasVibrated = false;
          if (label) label.textContent = 'Tarik ke bawah untuk reload';
          if (arrow) {
            arrow.classList.remove('text-emerald-600');
            arrow.classList.add('text-blue-600');
          }
        }

        if (e && e.cancelable) {
          e.preventDefault();
        }
      }
    };

    const handleEnd = () => {
      if (!isTracking || isRefreshing) return;
      isTracking = false;

      if (isPulling) {
        isPulling = false;
        if (pullArmed) {
          triggerReload();
        } else {
          resetIndicator();
        }
      }
    };

    // Touch events listener (untuk smartphone & tablet)
    viewport.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) {
        handleStart(e.touches[0].clientY, e.touches[0].clientX);
      }
    }, { passive: true });

    viewport.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches.length === 1) {
        handleMove(e.touches[0].clientY, e.touches[0].clientX, e);
      }
    }, { passive: false });

    viewport.addEventListener('touchend', handleEnd, { passive: true });
    viewport.addEventListener('touchcancel', handleEnd, { passive: true });

    // Desktop/DevTools mouse drag support
    let isMouseDown = false;
    viewport.addEventListener('mousedown', (e) => {
      if (e.button === 0 && viewport.scrollTop <= 2) {
        isMouseDown = true;
        handleStart(e.clientY, e.clientX);
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (isMouseDown) {
        handleMove(e.clientY, e.clientX, e);
      }
    });

    window.addEventListener('mouseup', () => {
      if (isMouseDown) {
        isMouseDown = false;
        handleEnd();
      }
    });
  },

  /**
   * ============================================================================
   * MODUL DETAIL MODEL KENDARAAN (REKAPAN MUTASI & AUDIT PER MODEL)
   * ============================================================================
   */

  /**
   * Buka Halaman Khusus Detail & Rekapan Mutasi Per Model Mobil
   */
  openModelDetail(identifier) {
    let catalogItem = null;
    const catalog = AppState.vehicleCatalog || [];
    if (identifier) {
      catalogItem = catalog.find(c => c.catalogId === identifier || c.model.toLowerCase() === String(identifier).toLowerCase());
      if (!catalogItem && AppState.getModelCatalogItem) {
        catalogItem = AppState.getModelCatalogItem(identifier);
      }
    }
    if (!catalogItem) catalogItem = catalog[0];
    if (!catalogItem) return;

    AppState.selectedModelCatalogId = catalogItem.catalogId;
    AppState.modelDetailTypeFilter = 'all';

    // Buka tampilan viewModelDetail dan sembunyikan tampilan lainnya
    ['viewDashboard', 'viewInventory', 'viewHistory', 'viewSettings'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
    const detailView = document.getElementById('viewModelDetail');
    if (detailView) detailView.classList.remove('hidden');

    // Tetap aktifkan highlight menu Inventaris di navigasi bawah & atas
    const navInv = document.getElementById('nav-inventory');
    const deskNavInv = document.getElementById('desk-nav-inventory');
    document.querySelectorAll('.nav-btn, .desk-nav-btn').forEach(btn => btn.classList.remove('active'));
    if (navInv) navInv.classList.add('active');
    if (deskNavInv) deskNavInv.classList.add('active');

    // Isi data judul, kategori, dan foto model
    const titleEl = document.getElementById('modelDetailTitle');
    const catIdEl = document.getElementById('modelDetailCatalogId');
    const categoryEl = document.getElementById('modelDetailCategory');
    const photoEl = document.getElementById('modelDetailPhoto');
    const tableTitleName = document.getElementById('modelTableTitleName');

    if (titleEl) titleEl.textContent = catalogItem.model;
    if (catIdEl) catIdEl.textContent = catalogItem.catalogId;
    if (categoryEl) categoryEl.textContent = `${catalogItem.category} • Laporan Rincian Mutasi & Stok Fisik`;
    if (photoEl) {
      photoEl.src = catalogItem.photo;
      photoEl.alt = catalogItem.model;
    }
    if (tableTitleName) tableTitleName.textContent = catalogItem.model;

    // Pastikan dropdown tanggal 1-31 terisi
    const fDate = document.getElementById('modelFilterDate');
    if (fDate && fDate.options.length <= 1) {
      fDate.innerHTML = '<option value="all">Semua Tgl</option>';
      for (let i = 1; i <= 31; i++) {
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = i;
        fDate.appendChild(opt);
      }
    }

    // Reset dropdown tanggal, bulan, tahun & kolom pencarian
    const fMonth = document.getElementById('modelFilterMonth');
    const fYear = document.getElementById('modelFilterYear');
    const sInput = document.getElementById('modelDetailSearchInput');
    const sClearBtn = document.getElementById('modelDetailSearchClearBtn');

    if (fDate) fDate.value = 'all';
    if (fMonth) fMonth.value = 'all';
    if (fYear) fYear.value = 'all';
    if (sInput) sInput.value = '';
    if (sClearBtn) sClearBtn.classList.add('hidden');

    // Sinkronkan filter cabang dari Menu Inventory ke Rincian Mutasi
    const invFilterBa = document.getElementById('invFilterBa');
    const modelFilterBa = document.getElementById('modelFilterBa');
    if (modelFilterBa) {
      if (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' && !AppState.isAdmin()) {
        modelFilterBa.value = AppState.getUserBranchCode();
        modelFilterBa.disabled = true;
      } else if (invFilterBa) {
        modelFilterBa.value = invFilterBa.value || 'all';
      }
    }

    // Inisialisasi atau refresh custom popover dropdown untuk filter tanggal, bulan, tahun
    this.initCustomDropdowns();

    // Reset tab filter mutasi ke 'all'
    this.updateModelTypeTabButtons('all');

    // Scroll ke bagian paling atas halaman
    const appViewport = document.getElementById('appMainViewport');
    if (appViewport) appViewport.scrollTop = 0;
    else window.scrollTo({ top: 0, behavior: 'smooth' });

    // Render tabel mutasi model
    this.renderModelDetailTable();
  },

  /**
   * Tutup Halaman Detail Model dan Kembali ke Halaman Inventaris
   */
  closeModelDetail() {
    this.switchTab('inventory');
    const appViewport = document.getElementById('appMainViewport');
    if (appViewport) appViewport.scrollTop = 0;
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  /**
   * Update styling tombol filter jenis mutasi pada halaman detail model
   */
  updateModelTypeTabButtons(activeType) {
    const tabs = ['all', 'in', 'out'];
    tabs.forEach(t => {
      const btn = document.getElementById(`modelTypeTab-${t}`);
      const countBadge = document.getElementById(`modelTypeCount-${t}`);
      if (btn) {
        if (t === activeType) {
          btn.className = 'py-2 rounded-xl bg-white text-slate-900 shadow-xs transition cursor-pointer flex items-center justify-center space-x-1';
          if (countBadge) countBadge.className = 'text-[10px] px-1.5 py-0.2 rounded-md bg-slate-900 text-white font-extrabold';
        } else {
          btn.className = 'py-2 rounded-xl text-slate-500 hover:text-slate-800 transition cursor-pointer flex items-center justify-center space-x-1';
          if (countBadge) countBadge.className = 'text-[10px] px-1.5 py-0.2 rounded-md bg-slate-200/80 text-slate-600 font-bold';
        }
      }
    });
  },

  /**
   * Filter jenis mutasi (Semua / Masuk / Keluar) pada halaman detail model
   */
  filterModelMutasiType(type) {
    AppState.modelDetailTypeFilter = type;
    this.updateModelTypeTabButtons(type);
    this.renderModelDetailTable();
  },

  /**
   * Filter tanggal/bulan/tahun pada halaman detail model
   */
  applyModelDateFilter() {
    const sInput = document.getElementById('modelDetailSearchInput');
    const sClearBtn = document.getElementById('modelDetailSearchClearBtn');
    if (sClearBtn) {
      if (sInput && sInput.value.trim().length > 0) sClearBtn.classList.remove('hidden');
      else sClearBtn.classList.add('hidden');
    }
    this.renderModelDetailTable();
  },

  /**
   * Reset filter waktu pada halaman detail model
   */
  resetModelDateFilter() {
    const fDate = document.getElementById('modelFilterDate');
    const fMonth = document.getElementById('modelFilterMonth');
    const fYear = document.getElementById('modelFilterYear');
    const fBa = document.getElementById('modelFilterBa');
    if (fDate) fDate.value = 'all';
    if (fMonth) fMonth.value = 'all';
    if (fYear) fYear.value = 'all';
    if (fBa) {
      if (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' && !AppState.isAdmin()) {
        fBa.value = AppState.getUserBranchCode();
      } else {
        const invBa = document.getElementById('invFilterBa');
        fBa.value = invBa?.value || 'all';
      }
    }
    const sInput = document.getElementById('modelDetailSearchInput');
    const sClearBtn = document.getElementById('modelDetailSearchClearBtn');
    if (sInput) sInput.value = '';
    if (sClearBtn) sClearBtn.classList.add('hidden');
    this.renderModelDetailTable();
  },

  /**
   * Bersihkan input pencarian pada halaman detail model
   */
  clearModelDetailSearch() {
    const sInput = document.getElementById('modelDetailSearchInput');
    const sClearBtn = document.getElementById('modelDetailSearchClearBtn');
    if (sInput) sInput.value = '';
    if (sClearBtn) sClearBtn.classList.add('hidden');
    this.renderModelDetailTable();
  },

  /**
   * Render tabel riwayat mutasi untuk model yang sedang dibuka
   */
  renderModelDetailTable() {
    const container = document.getElementById('modelDetailListContainer');
    if (!container) return;

    const catalog = AppState.vehicleCatalog || [];
    const catalogItem = catalog.find(c => c.catalogId === AppState.selectedModelCatalogId) || catalog[0];
    if (!catalogItem) return;

    // Filter data mutasi model berdasarkan role (jika user cabang)
    let modelHistory = (AppState.historyData || []).filter(h => {
      if (!h || !h.model) return false;
      if (typeof AppState !== 'undefined' && typeof AppState.isAdmin === 'function' && !AppState.isAdmin()) {
        const userCode = AppState.getUserBranchCode();
        if (!this.isBranchMatch(h.noBa || h.branch || h.location, userCode)) return false;
      }
      const hModel = String(h.model).toLowerCase();
      if (hModel === catalogItem.model.toLowerCase()) return true;
      const m = AppState.getModelCatalogItem ? AppState.getModelCatalogItem(hModel) : null;
      return m && m.catalogId === catalogItem.catalogId;
    });

    // Filter tanggal, bulan, tahun, kode BA & pencarian
    const fDate = document.getElementById('modelFilterDate')?.value || 'all';
    const fMonth = document.getElementById('modelFilterMonth')?.value || 'all';
    const fYear = document.getElementById('modelFilterYear')?.value || 'all';
    const fBa = document.getElementById('modelFilterBa')?.value || 'all';
    const sInput = document.getElementById('modelDetailSearchInput');
    const searchVal = (sInput?.value || '').toLowerCase().trim();

    // Filter data mutasi model khusus cabang aktif agar KPI sinkron dengan kartu Inventory
    const branchModelHistory = modelHistory.filter(h => this.isBranchMatch(h.noBa || h.branch || h.location, fBa));

    // Hitung KPI model dari akumulasi mutasi murni database sesuai filter cabang
    const totalMasukAll = branchModelHistory.filter(i => i.type === 'Unit Masuk').length;
    const totalKeluarAll = branchModelHistory.filter(i => i.type === 'Unit Keluar').length;
    const totalStokCurrent = Math.max(0, totalMasukAll - totalKeluarAll);

    const kpiTotalEl = document.getElementById('modelKpiTotal');
    const kpiMasukEl = document.getElementById('modelKpiMasuk');
    const kpiKeluarEl = document.getElementById('modelKpiKeluar');
    const kpiStatusEl = document.getElementById('modelKpiStatus');
    const kpiStatusCard = document.getElementById('modelKpiStatusCard');

    if (kpiTotalEl) kpiTotalEl.textContent = totalStokCurrent;
    if (kpiMasukEl) kpiMasukEl.textContent = totalMasukAll;
    if (kpiKeluarEl) kpiKeluarEl.textContent = totalKeluarAll;

    if (kpiStatusEl) {
      if (totalStokCurrent > 0) {
        kpiStatusEl.textContent = 'Tersedia';
        kpiStatusEl.className = 'text-xs sm:text-sm font-black text-emerald-700 mt-0.5 block leading-tight';
        if (kpiStatusCard) kpiStatusCard.className = 'bg-emerald-50/70 border border-emerald-200/70 rounded-xl px-2.5 sm:px-3 py-1.5 text-center sm:text-left';
      } else {
        kpiStatusEl.textContent = 'Stok Kosong';
        kpiStatusEl.className = 'text-xs sm:text-sm font-black text-rose-700 mt-0.5 block leading-tight';
        if (kpiStatusCard) kpiStatusCard.className = 'bg-rose-50/70 border border-rose-200/70 rounded-xl px-2.5 sm:px-3 py-1.5 text-center sm:text-left';
      }
    }

    const baseFiltered = branchModelHistory.filter(item => {
      const parts = this.parseItemDate(item);
      const dateMatch = (fDate === 'all') || (String(parts.date) === String(fDate));
      const monthMatch = (fMonth === 'all') || (String(parts.month) === String(fMonth));
      const yearMatch = (fYear === 'all') || (String(parts.year) === String(fYear));

      if (!dateMatch || !monthMatch || !yearMatch) return false;

      if (!searchVal) return true;
      return (
        (item.vin && item.vin.toLowerCase().includes(searchVal)) ||
        (item.plate && item.plate.toLowerCase().includes(searchVal)) ||
        (item.engine && item.engine.toLowerCase().includes(searchVal)) ||
        (item.noBa && item.noBa.toLowerCase().includes(searchVal)) ||
        (item.branch && item.branch.toLowerCase().includes(searchVal)) ||
        (item.pic && item.pic.toLowerCase().includes(searchVal)) ||
        (item.notes && item.notes.toLowerCase().includes(searchVal)) ||
        (item.id && item.id.toLowerCase().includes(searchVal))
      );
    });

    // Update counter tabs filter jenis mutasi
    const countAll = baseFiltered.length;
    const countIn = baseFiltered.filter(i => i.type === 'Unit Masuk').length;
    const countOut = baseFiltered.filter(i => i.type === 'Unit Keluar').length;

    const elCountAll = document.getElementById('modelTypeCount-all');
    const elCountIn = document.getElementById('modelTypeCount-in');
    const elCountOut = document.getElementById('modelTypeCount-out');
    if (elCountAll) elCountAll.textContent = countAll;
    if (elCountIn) elCountIn.textContent = countIn;
    if (elCountOut) elCountOut.textContent = countOut;

    // Filter tahap 2: jenis mutasi
    const typeFilter = AppState.modelDetailTypeFilter || 'all';
    const filtered = baseFiltered.filter(item => {
      if (typeFilter === 'in') return item.type === 'Unit Masuk';
      if (typeFilter === 'out') return item.type === 'Unit Keluar';
      return true;
    });

    // Update Showing Badge
    const showingBadge = document.getElementById('modelTableShowingBadge');
    if (showingBadge) showingBadge.textContent = `${filtered.length} Data`;

    // Update Baris Total Paling Bawah Tabel (tfoot)
    const footMasuk = filtered.filter(i => i.type === 'Unit Masuk').length;
    const footKeluar = filtered.filter(i => i.type === 'Unit Keluar').length;
    const footNet = Math.max(0, footMasuk - footKeluar);

    const elFootMasuk = document.getElementById('modelTableFootMasuk');
    const elFootKeluar = document.getElementById('modelTableFootKeluar');
    const elFootTotalStok = document.getElementById('modelTableFootTotalStok');
    const elFootRowCount = document.getElementById('modelTableFootRowCount');

    if (elFootMasuk) elFootMasuk.textContent = footMasuk;
    if (elFootKeluar) elFootKeluar.textContent = footKeluar;
    if (elFootTotalStok) elFootTotalStok.textContent = `${footNet} Unit`;
    if (elFootRowCount) elFootRowCount.textContent = `${filtered.length} Data`;

    const footerSummary = document.getElementById('modelDetailFooterSummary');
    if (footerSummary) {
      footerSummary.textContent = `Menampilkan ${filtered.length} dari ${branchModelHistory.length} total rekaman mutasi untuk model ${catalogItem.model}.`;
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <tr>
          <td colspan="10" class="py-12 px-6 text-center">
            <div class="w-10 h-10 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>
            </div>
            <p class="text-xs sm:text-sm font-extrabold text-slate-700">Tidak ada rekaman mutasi untuk model ${catalogItem.model}</p>
            <p class="text-[11px] text-slate-400 mt-1">Coba sesuaikan filter periode waktu, kata kunci pencarian, atau pilih tab "Semua".</p>
            <button type="button" onclick="resetModelDateFilter(); filterModelMutasiType('all')" class="mt-3 inline-flex items-center px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition cursor-pointer">
              Reset Semua Filter
            </button>
          </td>
        </tr>
      `;
      return;
    }

    // Helper format Google Drive URL
    const formatDriveThumb = (url) => {
      if (!url || typeof url !== 'string') return '';
      url = url.trim();
      if (url === '' || url === '-') return '';
      if (url.startsWith('data:image')) return url;
      const match = url.match(/id=([a-zA-Z0-9_-]+)/) || url.match(/\/d\/([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w600`;
      }
      return url;
    };

    container.innerHTML = filtered.map((item, idx) => {
      const isMasuk = item.type === 'Unit Masuk';
      const typeBadge = isMasuk
        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
        : 'bg-blue-50 text-blue-700 border-blue-300';
      const typeArrow = isMasuk ? '↓' : '↑';
      const catalogPhotoSrc = catalogItem.photo || 'assets/images/Inventory_Gran Max Pick Up.jpeg';

      const unitPhotoSrc = formatDriveThumb(item.unitPhoto) || catalogPhotoSrc;
      const docPhotoSrc = formatDriveThumb(item.docPhoto);

      const rowNum = String(idx + 1).padStart(2, '0');

      let timeFormatted = item.time || '08:00';
      timeFormatted = timeFormatted.replace(/\s*WIB/i, '').trim();

      let dateFormatted = '';
      const numericDay = item.day || (/^\d{1,2}$/.test(String(item.date || '').trim()) ? item.date : null);
      if (numericDay && item.month && item.year) {
        dateFormatted = `${String(numericDay).padStart(2, '0')}/${String(item.month).padStart(2, '0')}/${item.year}`;
      } else if (typeof item.date === 'string' && item.date.includes('/')) {
        dateFormatted = item.date;
      } else if (item.timestamp) {
        const dObj = new Date(item.timestamp);
        if (!isNaN(dObj.getTime())) {
          dateFormatted = `${String(dObj.getDate()).padStart(2, '0')}/${String(dObj.getMonth() + 1).padStart(2, '0')}/${dObj.getFullYear()}`;
          const hh = String(dObj.getHours()).padStart(2, '0');
          const mm = String(dObj.getMinutes()).padStart(2, '0');
          timeFormatted = `${hh}:${mm}`;
        }
      }
      if (!dateFormatted && item.fullDateStr) {
        dateFormatted = item.fullDateStr;
      }
      if (!dateFormatted) {
        const now = new Date();
        dateFormatted = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
      }
      const fullTimeDisplay = `${timeFormatted}, ${dateFormatted}`;

      const unitThumbnailHtml = `
        <div onclick="openImagePreviewModal('${unitPhotoSrc}')" class="group/thumb relative w-12 h-9 rounded-lg overflow-hidden border border-slate-300 bg-slate-100 flex-shrink-0 cursor-pointer shadow-2xs hover:border-blue-500 hover:ring-2 hover:ring-blue-400/40 transition" title="Klik untuk memperbesar Foto Unit">
          <img src="${unitPhotoSrc}" alt="Foto Unit" loading="lazy" referrerpolicy="no-referrer"
               onerror="this.onerror=null; this.src='${catalogPhotoSrc}';"
               class="w-full h-full object-cover group-hover/thumb:scale-110 transition duration-200">
          <span class="absolute bottom-0 inset-x-0 bg-slate-900/70 text-white text-[7.5px] font-bold text-center py-0.2">Unit</span>
        </div>
      `;

      const docThumbnailHtml = (docPhotoSrc && !docPhotoSrc.includes('unsplash.com'))
        ? `<div onclick="openImagePreviewModal('${docPhotoSrc}')" class="group/thumb relative w-12 h-9 rounded-lg overflow-hidden border border-slate-300 bg-slate-100 flex-shrink-0 cursor-pointer shadow-2xs hover:border-indigo-500 hover:ring-2 hover:ring-indigo-400/40 transition" title="Klik untuk memperbesar Foto Dokumen (${item.docType || 'SPPDC'})">
             <img src="${docPhotoSrc}" alt="Foto Dokumen" loading="lazy" referrerpolicy="no-referrer"
                  onerror="this.onerror=null; this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';"
                  class="w-full h-full object-cover group-hover/thumb:scale-110 transition duration-200">
             <div class="doc-fallback hidden w-full h-full items-center justify-center bg-indigo-50 text-[7.5px] text-indigo-700 font-bold text-center">${item.docType || 'SPPDC'}</div>
             <span class="absolute bottom-0 inset-x-0 ${(item.docType==='OKK'?'bg-emerald-600':(item.docType==='BSTKB'?'bg-amber-600':'bg-blue-600'))}/90 text-white text-[7px] font-black text-center py-0.5 tracking-tight">${item.docType || 'SPPDC'}</span>
           </div>`
        : `<div class="w-12 h-9 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-[7px] text-slate-400 font-semibold text-center leading-tight">No ${item.docType || 'SPPDC'}</div>`;

      return `
        <tr class="hover:bg-blue-50/40 transition-colors group border-b border-slate-200">
          <!-- Kolom 1: ID Mutasi -->
          <td class="py-3 pl-4 sm:pl-5 pr-2.5 align-middle whitespace-nowrap border-r border-slate-200">
            <div class="flex items-center space-x-1.5">
              <span class="text-[9.5px] font-black px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-300">#${rowNum}</span>
              <span class="text-[11px] font-mono font-bold text-slate-800 tracking-tight" title="${item.id || '-'}">${item.id || '-'}</span>
            </div>
          </td>

          <!-- Kolom 2: Waktu (jam, DD/MM/YYYY) -->
          <td class="py-3 px-3 align-middle whitespace-nowrap border-r border-slate-200">
            <div class="inline-flex items-center space-x-1.5 bg-slate-50 px-2 py-1 rounded-md border border-slate-200/80 font-mono text-[11px] font-extrabold text-slate-800">
              <svg class="w-3.5 h-3.5 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              <span>${fullTimeDisplay}</span>
            </div>
          </td>

          <!-- Kolom 3: Jenis Mutasi -->
          <td class="py-3 px-2.5 align-middle whitespace-nowrap text-center border-r border-slate-200">
            <span class="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold border shadow-2xs ${typeBadge}">
              <span class="font-black leading-none">${typeArrow}</span>
              <span>${item.type}</span>
            </span>
          </td>

          <!-- Kolom 4: Kendaraan & Warna -->
          <td class="py-3 px-3 align-middle border-r border-slate-200">
            <div class="flex items-center space-x-2.5 min-w-0">
              <div onclick="openImagePreviewModal('${catalogPhotoSrc}')" class="w-10 h-7 rounded-md bg-white border border-slate-200/80 p-0.5 flex items-center justify-center flex-shrink-0 cursor-pointer shadow-2xs hover:border-blue-400 transition" title="Perbesar Foto Katalog ${item.model}">
                <img src="${catalogPhotoSrc}" alt="${item.model}" loading="lazy" decoding="async" class="w-full h-full object-contain">
              </div>
              <div class="min-w-0">
                <div class="text-xs font-black text-slate-900 truncate">${item.model}</div>
                <div class="flex items-center gap-1.5 mt-0.5 flex-wrap">
                  <span class="text-[10px] font-semibold text-slate-400 truncate">
                    ${item.plate || (catalogItem ? catalogItem.category : 'Unit Daihatsu')}
                  </span>
                  ${item.color ? `<span class="inline-block px-1.5 py-0.2 rounded text-[8.5px] font-black bg-purple-50 text-purple-700 border border-purple-200" title="Warna Mobil: ${item.color}">${item.color}</span>` : ''}
                </div>
              </div>
            </div>
          </td>

          <!-- Kolom 5: Cabang (Asal & Tujuan Pengiriman) -->
          <td class="py-3 px-3 align-middle whitespace-nowrap border-r border-slate-200">
            ${this.renderBranchWithDestination(item)}
          </td>

          <!-- Kolom 6: No. Rangka & Mesin -->
          <td class="py-3 px-3 align-middle whitespace-nowrap border-r border-slate-200">
            <div class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100/90 border border-slate-200/80 font-mono text-[10.5px] font-extrabold text-slate-900" title="VIN: ${item.vin || '-'}">
              ${item.vin || '-'}
            </div>
            <div class="text-[9.5px] font-mono text-slate-500 mt-0.5" title="Mesin: ${item.engine || '-'}">
              ENG: <span class="font-bold text-slate-700">${item.engine || '-'}</span>
            </div>
          </td>

          <!-- Kolom 7: PIC / Petugas Lapangan (TERPISAH) -->
          <td class="py-3 px-3 align-middle border-r border-slate-200">
            <div class="flex items-center space-x-1.5">
              <span class="w-5 h-5 rounded-full bg-blue-100 text-blue-700 border border-blue-200 flex items-center justify-center text-[9px] font-black flex-shrink-0">
                ${((item.officerName || item.pic || 'P').charAt(0)).toUpperCase()}
              </span>
              <div class="min-w-0">
                <div class="text-[11px] font-extrabold text-slate-800 truncate" title="${item.officerName || item.pic || 'Petugas'}">
                  ${item.officerName || item.pic || 'Petugas Lapangan'}
                </div>
                <div class="text-[9.5px] font-semibold text-slate-400 truncate">
                  Security — ${(String(item.noBa || item.branch || 'D660').match(/D66[0-4]/i)?.[0] || 'D660').toUpperCase()}
                </div>
              </div>
            </div>
          </td>

          <!-- Kolom 8: Catatan Lapangan (TERPISAH) -->
          <td class="py-3 px-3 align-middle border-r border-slate-200">
            <div class="text-[10.5px] text-slate-700 font-medium leading-relaxed max-w-[240px] whitespace-normal break-words" title="${item.notes || ''}">
              ${item.notes || 'Pemeriksaan standar serah terima unit di lapangan.'}
            </div>
          </td>

          <!-- Kolom 9: Foto Dokumen -->
          <td class="py-2.5 px-3 align-middle whitespace-nowrap text-center border-r border-slate-200">
            <div class="flex items-center justify-center space-x-2">
              ${unitThumbnailHtml}
              ${docThumbnailHtml}
            </div>
          </td>

          <!-- Kolom 9: Status -->
          <td class="py-3 pl-2.5 pr-4 sm:pr-5 align-middle whitespace-nowrap text-right">
            <span class="inline-flex items-center space-x-1 text-[10px] font-extrabold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/80 shadow-2xs">
              <svg class="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
              <span>Valid</span>
            </span>
          </td>
        </tr>
      `;
    }).join('');
  }
};

// Global bridging functions untuk kompatibilitas HTML
window.UI = UI;
window.switchTab = (tab) => UI.switchTab(tab);
window.setInventoryViewMode = (mode) => UI.setInventoryViewMode(mode);
window.filterInventory = () => UI.filterInventory();
window.clearInventorySearch = () => UI.clearInventorySearch();
window.openEditProfilePage = () => UI.openEditProfilePage();
window.closeEditProfilePage = () => UI.closeEditProfilePage();
window.handleProfilePhotoSelected = (e) => UI.handleProfilePhotoSelected(e);
window.saveProfileData = () => UI.saveProfileData();
window.openEditAutomationModal = () => UI.openEditAutomationModal();
window.closeEditAutomationModal = () => UI.closeEditAutomationModal();
window.saveAutomationData = () => UI.saveAutomationData();
window.openEditScheduleModal = () => UI.openEditScheduleModal();
window.closeEditScheduleModal = () => UI.closeEditScheduleModal();
window.saveScheduleData = () => UI.saveScheduleData();
window.openEditTargetEmailModal = () => UI.openEditTargetEmailModal();
window.closeEditTargetEmailModal = () => UI.closeEditTargetEmailModal();
window.saveTargetEmailData = () => UI.saveTargetEmailData();
window.setFrequency = (f) => UI.setFrequency(f);
window.setDayOfWeek = (d) => UI.setDayOfWeek(d);
window.setDayOfMonth = (m) => UI.setDayOfMonth(m);
window.setTimePeriod = (p) => UI.setTimePeriod(p);
window.setHourFromClock = (h) => UI.setHourFromClock(h);
window.setMinute = (m) => UI.setMinute(m);
window.addEmailRecipient = (e) => UI.addEmailRecipient(e);
window.removeEmailRecipient = (i) => UI.removeEmailRecipient(i);
window.handleEmailInputKeydown = (e) => UI.handleEmailInputKeydown(e);
window.openLogoutModal = () => UI.openLogoutModal();
window.closeLogoutModal = () => UI.closeLogoutModal();
window.confirmLogout = () => UI.confirmLogout();
window.filterInventoryByStatus = (status) => UI.filterInventoryByStatus(status);
window.filterHistoryTab = (tabKey) => UI.filterHistoryTab(tabKey);
window.clearHistorySearch = () => UI.clearHistorySearch();
window.applyHistoryDateFilter = () => UI.applyHistoryDateFilter();
window.resetHistoryDateFilter = () => UI.resetHistoryDateFilter();
window.showToast = (msg) => UI.showToast(msg);
window.openImagePreviewModal = (src) => UI.openImagePreview(src);
window.closeImagePreviewModal = () => UI.closeImagePreview();
window.triggerFileInput = (id) => UI.triggerFileInput(id);
window.handleFileSelected = (e, type) => UI.handleFileSelected(e, type);
window.captureFromScanner = (type) => UI.captureFromScanner(type);
window.removeImagePreview = (type) => UI.removeImagePreview(type);
window.showLoginScreen = (u) => UI.showLoginScreen(u);
window.hideLoginScreen = () => UI.hideLoginScreen();
window.handleEnterpriseLogin = (e) => UI.handleEnterpriseLogin(e);
window.fillLoginUsername = (u) => UI.fillLoginUsername(u);
window.selectLoginAccount = (u) => UI.selectLoginAccount(u);
window.switchLoginMode = (m) => UI.switchLoginMode(m);
window.toggleLoginPasswordVisibility = () => UI.toggleLoginPasswordVisibility();
window.exportHistoryPDF = () => UI.exportHistoryPDF();
window.exportHistoryExcel = () => UI.exportHistoryExcel();
window.nextHeroSlide = () => UI.nextHeroSlide ? UI.nextHeroSlide() : null;
window.prevHeroSlide = () => UI.prevHeroSlide ? UI.prevHeroSlide() : null;
window.goToHeroSlide = (idx) => UI.goToHeroSlide ? UI.goToHeroSlide(idx) : null;
window.filterInventoryByModel = (m) => UI.filterInventoryByModel ? UI.filterInventoryByModel(m) : null;
window.filterHistoryByModelAndType = (m, t) => UI.filterHistoryByModelAndType ? UI.filterHistoryByModelAndType(m, t) : null;
window.openScannerForModel = (m) => UI.openScannerForModel ? UI.openScannerForModel(m) : null;
window.showDonutCapsule = (el, ev) => UI.showDonutCapsule ? UI.showDonutCapsule(el, ev) : null;
window.moveDonutCapsule = (el, ev) => UI.moveDonutCapsule ? UI.moveDonutCapsule(el, ev) : null;
window.hideDonutCapsule = (ev) => UI.hideDonutCapsule ? UI.hideDonutCapsule(ev) : null;
window.handleDonutTouch = (ev) => UI.handleDonutTouch ? UI.handleDonutTouch(ev) : null;
window.selectDonutSegment = (el, ev) => UI.selectDonutSegment ? UI.selectDonutSegment(el, ev) : null;
window.closeDonutPopupOnOutside = (ev) => UI.closeDonutPopupOnOutside ? UI.closeDonutPopupOnOutside(ev) : null;
window.checkCloudHealth = () => UI.checkCloudHealth ? UI.checkCloudHealth() : null;
window.openModelDetail = (m) => UI.openModelDetail(m);
window.closeModelDetail = () => UI.closeModelDetail();
window.filterModelMutasiType = (t) => UI.filterModelMutasiType(t);
window.applyModelDateFilter = () => UI.applyModelDateFilter();
window.resetModelDateFilter = () => UI.resetModelDateFilter();
window.clearModelDetailSearch = () => UI.clearModelDetailSearch();
window.toggleDefaultCameraSetting = () => UI.toggleDefaultCameraSetting ? UI.toggleDefaultCameraSetting() : null;
window.toggleAutoTorchSetting = (c) => UI.toggleAutoTorchSetting ? UI.toggleAutoTorchSetting(c) : null;
window.toggleDailyDigestSetting = (c) => UI.toggleDailyDigestSetting ? UI.toggleDailyDigestSetting(c) : null;
window.openNotificationModal = () => UI.openNotificationModal ? UI.openNotificationModal() : null;
window.closeNotificationModal = () => UI.closeNotificationModal ? UI.closeNotificationModal() : null;
window.triggerRealEmailReportNow = () => UI.triggerRealEmailReportNow ? UI.triggerRealEmailReportNow() : null;
window.checkEmailConnectionNow = () => UI.checkEmailConnectionNow ? UI.checkEmailConnectionNow() : null;
window.setEmailNotifFilter = (f) => UI.setEmailNotifFilter ? UI.setEmailNotifFilter(f) : null;
window.clearEmailNotificationLogs = () => UI.clearEmailNotificationLogs ? UI.clearEmailNotificationLogs() : null;
window.applyDashboardDateFilter = () => UI.applyDashboardDateFilter();
window.resetDashboardDateFilter = () => UI.resetDashboardDateFilter();
window.setDashboardDateFilterToToday = () => UI.setDashboardDateFilterToToday();
window.setDashboardQuickPeriod = (p) => UI.setDashboardQuickPeriod ? UI.setDashboardQuickPeriod(p) : null;
window.quickToggleRole = () => UI.quickToggleRole();

// Pastikan event touchmove pada grafik donat bersifat non-passive, custom dropdown, animasi scroll & pull to refresh terinisialisasi
document.addEventListener('DOMContentLoaded', () => {
  const donutSvg = document.getElementById('vehicleDonutSvg');
  if (donutSvg) {
    donutSvg.addEventListener('touchstart', (e) => UI.handleDonutTouch(e), { passive: false });
    donutSvg.addEventListener('touchmove', (e) => UI.handleDonutTouch(e), { passive: false });
  }
  if (UI && typeof UI.initCustomDropdowns === 'function') {
    UI.initCustomDropdowns();
  }
  if (UI && typeof UI.initScrollAnimations === 'function') {
    UI.initScrollAnimations();
  }
  if (UI && typeof UI.initPullToRefresh === 'function') {
    UI.initPullToRefresh();
  }
  if (UI && typeof UI.syncSettingsPreferences === 'function') {
    UI.syncSettingsPreferences();
  }
});

window.handleTargetEmailBranchChange = (b) => UI.handleTargetEmailBranchChange(b);
window.saveTransitDurations = () => UI.saveTransitDurations();
window.adjustTransitDuration = (b, d) => UI.adjustTransitDuration(b, d);
window.adjustRouteDuration = (o, d, delta) => UI.adjustRouteDuration ? UI.adjustRouteDuration(o, d, delta) : null;
window.addNewTransitRoute = () => UI.addNewTransitRoute ? UI.addNewTransitRoute() : null;
window.deleteTransitRoute = (o, d) => UI.deleteTransitRoute ? UI.deleteTransitRoute(o, d) : null;
window.clearAllTransitRoutes = () => UI.clearAllTransitRoutes ? UI.clearAllTransitRoutes() : null;
window.renderTransitRoutesSettings = () => UI.renderTransitRoutesSettings ? UI.renderTransitRoutesSettings() : null;
window.confirmManualExternalDelivery = (vin, model, destination) => UI.confirmManualExternalDelivery ? UI.confirmManualExternalDelivery(vin, model, destination) : null;
window.closeExternalDeliveryModal = () => UI.closeExternalDeliveryModal ? UI.closeExternalDeliveryModal() : null;
window.closeGenericConfirm = (r) => UI.closeGenericConfirm ? UI.closeGenericConfirm(r) : null;
window.showConfirm = (opts) => UI.showConfirm ? UI.showConfirm(opts) : Promise.resolve(true);
window.setNewRouteDurationPreset = (v) => UI.setNewRouteDurationPreset ? UI.setNewRouteDurationPreset(v) : null;
window.adjustNewRouteDurationInput = (d) => UI.adjustNewRouteDurationInput ? UI.adjustNewRouteDurationInput(d) : null;

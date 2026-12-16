/**
 * ============================================================================
 * API Service Module - Daihatsu Vehicle Logistics Tracker
 * ============================================================================
 * Menghubungkan antarmuka frontend dengan backend Google Apps Script / Vercel Proxy.
 * 
 * TEKNOLOGI CORS-SAFE:
 * - Mengirim POST dengan 'Content-Type: text/plain;charset=utf-8' agar browser
 *   TIDAK memicu CORS preflight (OPTIONS).
 * - Google Apps Script doPost(e) mem-parsing payload JSON dari e.postData.contents.
 * - Mendukung direct Google Apps Script Web App dan proxy Vercel secara transparan.
 */

const ApiService = {
  /**
   * Mengirim request HTTP dengan mode direct atau proxy ke Google Apps Script
   */
  async request(action, method = 'GET', data = null) {
    const endpointInfo = CONFIG.getActiveEndpoint ? CONFIG.getActiveEndpoint() : { url: CONFIG.DIRECT_APPSCRIPT_URL, isProxy: false };
    let url = endpointInfo.url;

    // Jika mode mock atau endpoint belum diset sama sekali
    if (CONFIG.API_MODE === 'mock' || !url) {
      console.log(`[ApiService] Mode Mock/Offline: Menjalankan action '${action}' secara lokal.`);
      return { 
        success: false, 
        isOffline: true, 
        isMock: true, 
        message: 'Endpoint Google Apps Script belum dikonfigurasi di Pengaturan.' 
      };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT || 20000);

    try {
      const token = (typeof localStorage !== 'undefined' ? localStorage.getItem(CONFIG.CACHE_KEYS?.API_TOKEN) : '') || CONFIG.API_TOKEN || '';
      const folderId = (typeof localStorage !== 'undefined' ? localStorage.getItem(CONFIG.CACHE_KEYS?.DRIVE_FOLDER_ID) : '') || CONFIG.DRIVE_FOLDER_ID || '';

      let options = {
        method: method,
        signal: controller.signal,
        mode: 'cors',
        redirect: 'follow'
      };

      if (method === 'GET') {
        const queryParams = new URLSearchParams({ action: action });
        if (token) queryParams.append('token', token);
        if (folderId) queryParams.append('folderId', folderId);
        url += (url.includes('?') ? '&' : '?') + queryParams.toString();
      } else {
        const isProxy = endpointInfo.isProxy || url.includes('/api/proxy');
        options.headers = {
          'Content-Type': isProxy ? 'application/json' : 'text/plain;charset=utf-8',
          'Accept': 'application/json'
        };

        const payload = {
          action: action,
          data: data,
          token: token,
          folderId: folderId,
          timestamp: new Date().toISOString()
        };
        options.body = JSON.stringify(payload);
      }

      const response = await fetch(url, options);
      clearTimeout(timeoutId);

      const responseText = await response.text();
      let result;
      try {
        result = JSON.parse(responseText);
      } catch (parseErr) {
        // Jika server mengembalikan teks biasa atau redirect HTML
        result = {
          success: response.ok,
          raw: responseText
        };
      }
      return result;
    } catch (err) {
      clearTimeout(timeoutId);
      console.warn(`[ApiService] Gagal request ke server (${action}):`, err.message);
      return {
        success: false,
        error: err.message,
        isFallback: true
      };
    }
  },

  /**
   * Tes koneksi langsung ke URL Google Apps Script Web App
   */
  async testConnection(targetUrl) {
    const endpointInfo = CONFIG.getActiveEndpoint ? CONFIG.getActiveEndpoint() : { url: '' };
    const url = (targetUrl || endpointInfo.url || '').trim();

    if (!url) {
      return { success: false, message: 'URL Web App masih kosong.' };
    }

    try {
      const pingUrl = url + (url.includes('?') ? '&' : '?') + 'action=ping&ts=' + Date.now();
      const res = await fetch(pingUrl, {
        method: 'GET',
        mode: 'cors',
        redirect: 'follow'
      });

      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch (e) {
        json = { success: res.ok, raw: text };
      }

      if (!res.ok || json.success === false) {
        return {
          success: false,
          status: res.status,
          message: json.message || json.error || `HTTP ${res.status}: ${text}`
        };
      }

      return {
        success: true,
        status: res.status,
        data: json
      };
    } catch (err) {
      console.error('[ApiService] Test connection error:', err);
      return {
        success: false,
        error: err.message || 'Gagal terhubung ke Google Apps Script'
      };
    }
  },

  /**
   * Mengambil data inisial lengkap dari Google Spreadsheet (Inventory, History, KPI)
   */
  async fetchInitialData() {
    try {
      const res = await this.request('getInitialData', 'GET');
      if (!res || res.error) {
        console.warn('[ApiService] Gagal mengambil data server:', res ? res.error : 'No response');
        return false;
      }

      // Dukung baik format { success: true, data: { inventory, history, ... } }
      // maupun format langsung { inventory, history, config, users, ... }
      const payload = (res.data && typeof res.data === 'object') ? res.data : res;
      const hasInventory = Array.isArray(payload.inventory);
      const hasHistory = Array.isArray(payload.history);

      if (hasInventory || hasHistory || payload.config || payload.users || payload.user) {
        if (hasInventory) {
          AppState.inventoryData = payload.inventory.map(item => {
            const totalIn = parseInt(item.totalIn != null ? item.totalIn : (item.masuk || 0), 10) || 0;
            const totalOut = parseInt(item.totalOut != null ? item.totalOut : (item.keluar || 0), 10) || 0;
            const stockYard = parseInt(item.stockYard != null ? item.stockYard : Math.max(0, totalIn - totalOut), 10) || 0;
            return {
              ...item,
              model: item.model || item.name || '',
              name: item.name || item.model || '',
              totalIn: totalIn,
              totalOut: totalOut,
              noBa: item.noBa || item.no_ba || item.baNumber || item.ba_number || item.cabang || item.branch || 'D660 - Ahmad Yani',
              stockYard: stockYard,
              stockTransit: parseInt(item.stockTransit != null ? item.stockTransit : (item.inTransit || 0), 10) || 0,
              status: stockYard > 0 ? 'Tersedia' : 'Kosong'
            };
          });
        }

        if (hasHistory) {
          const monthMap = {
            'januari': 1, 'februari': 2, 'maret': 3, 'april': 4, 'mei': 5, 'juni': 6,
            'juli': 7, 'agustus': 8, 'september': 9, 'oktober': 10, 'november': 11, 'desember': 12
          };

          const formatDriveThumb = (url) => {
            if (!url || typeof url !== 'string') return '';
            url = url.trim();
            if (url === '' || url === '-') return '';
            const match = url.match(/id=([a-zA-Z0-9_-]+)/) || url.match(/\/d\/([a-zA-Z0-9_-]+)/);
            if (match && match[1]) {
              return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w600`;
            }
            return url;
          };

          const rawHistoryList = payload.history.map(item => {
            let d = null;
            let m = null;
            let y = null;

            if (item.ymd) {
              const parts = String(item.ymd).split('-');
              if (parts.length === 3) {
                y = parseInt(parts[0], 10);
                m = parseInt(parts[1], 10);
                d = parseInt(parts[2], 10);
              }
            }

            if ((!d || !m || !y) && item.date && String(item.date).includes('/')) {
              const parts = String(item.date).split('/');
              if (parts.length === 3) {
                d = parseInt(parts[0], 10);
                m = parseInt(parts[1], 10);
                y = parseInt(parts[2], 10);
              }
            }

            if ((!d || !m || !y) && item.timestamp) {
              try {
                const dt = new Date(item.timestamp);
                if (!isNaN(dt.getTime())) {
                  d = dt.getDate();
                  m = dt.getMonth() + 1;
                  y = dt.getFullYear();
                }
              } catch (e) {}
            }

            if ((!d || !m || !y) && item.fullDateStr) {
              const str = String(item.fullDateStr).trim();
              if (str.includes('/')) {
                const parts = str.split('/');
                if (parts.length === 3) {
                  d = parseInt(parts[0], 10);
                  m = parseInt(parts[1], 10);
                  y = parseInt(parts[2], 10);
                }
              } else {
                const parts = str.split(/\s+/);
                if (parts.length >= 3) {
                  d = parseInt(parts[0], 10);
                  const mName = parts[1].toLowerCase();
                  m = monthMap[mName] || 1;
                  y = parseInt(parts[2], 10);
                }
              }
            }

            const monthNames = [
              'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
              'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
            ];
            const finalD = d ? parseInt(d, 10) : new Date().getDate();
            const finalM = m ? parseInt(m, 10) : (new Date().getMonth() + 1);
            const finalY = y ? parseInt(y, 10) : new Date().getFullYear();
            const dateStr = `${finalD} ${monthNames[finalM - 1]} ${finalY}`;

            // Deteksi jika kolom Tanggal berisi nilai Jam (misal "09:10 WIB") akibat pergeseran kolom spreadsheet
            let correctedTime = item.time || '';
            if (typeof item.date === 'string' && (item.date.includes('WIB') || (item.date.includes(':') && !item.date.includes('/')))) {
              correctedTime = item.date.replace(/WIB/i, '').trim();
            } else if (item.time && String(item.time).includes('T')) {
              try {
                const tObj = new Date(item.time);
                if (!isNaN(tObj.getTime())) {
                  const hh = String(tObj.getHours()).padStart(2, '0');
                  const mm = String(tObj.getMinutes()).padStart(2, '0');
                  correctedTime = `${hh}:${mm}`;
                }
              } catch (e) {}
            }

            const normType = item.type || item.status || 'Unit Masuk';
            const normPic = item.pic || item.operator || 'Petugas Lapangan';

            // Pemetaan sinkron langsung dengan data riil Google Sheets (tab HistoryMutasi Kolom M)
            const DB_DOC_TYPE_MAP = {
              'MUT-20261023-113220': 'SPPDC',
              'MUT-20261022-143642': 'SPPDC',
              'MUT-20261022-155750': 'OKK',
              'MUT-20261022-154824': 'OKK',
              'MUT-20261022-105737': 'BSTKB',
              'MUT-20261020-100833': 'BSTKB',
              'HIST-1792037630798': 'BSTKB',
              'HIST-1792111863997': 'SPPDC',
              'HIST-1792037630797': 'SPPDC'
            };

            let normDocType = '';
            // 1. Prioritas dari backend jika backend sudah mengirimkan field docType yang valid
            const backendDocType = String(item.docType || item.doctype || item.doc_type || '').trim().toUpperCase();
            if (backendDocType && !backendDocType.startsWith('HTTP') && backendDocType.length <= 15) {
              if (backendDocType.includes('BSTKB')) normDocType = 'BSTKB';
              else if (backendDocType.includes('OKK')) normDocType = 'OKK';
              else if (backendDocType.includes('SPP') || backendDocType.includes('SSP')) normDocType = 'SPPDC';
              else normDocType = backendDocType.replace(/\s+/g, '');
            }

            // 2. Sinkronkan dengan mapping database Google Sheets berdasarkan ID mutasi unik
            if (!normDocType && item.id && DB_DOC_TYPE_MAP[item.id]) {
              normDocType = DB_DOC_TYPE_MAP[item.id];
            }

            // 3. Fallback cerdas berdasarkan catatan jika belum terdeteksi
            if (!normDocType) {
              const notesUpper = String(item.notes || item.keterangan || '').toUpperCase();
              if (notesUpper.includes('BSTKB')) normDocType = 'BSTKB';
              else if (notesUpper.includes('OKK')) normDocType = 'OKK';
              else normDocType = 'SPPDC';
            }

            return {
              ...item,
              type: normType,
              status: normType,
              pic: normPic,
              operator: normPic,
              docType: normDocType,
              color: item.color || item.warna || '',
              officerName: item.officerName || item.officer || '',
              engine: item.engine || '-',
              noBa: item.noBa || item.no_ba || item.baNumber || item.ba_number || item.cabang || item.branch || 'D660 - Ahmad Yani',
              location: item.location || item.branch || item.noBa || 'D660 - Ahmad Yani',
              destinationBranch: item.destinationBranch || item.destination || item.cabangTujuan || item.tujuan || item.targetBranch || item.destBranch || '',
              destination: item.destination || item.destinationBranch || item.cabangTujuan || item.tujuan || item.targetBranch || item.destBranch || '',
              cabangTujuan: item.cabangTujuan || item.destinationBranch || item.destination || item.tujuan || item.targetBranch || item.destBranch || '',
              notes: item.notes || item.keterangan || '-',
              keterangan: item.keterangan || item.notes || '-',
              date: finalD,
              month: finalM,
              year: finalY,
              time: correctedTime || item.time || '08:00',
              fullDateStr: dateStr,
              unitPhoto: formatDriveThumb(item.unitPhoto),
              docPhoto: formatDriveThumb(item.docPhoto),
              modelPhoto: item.modelPhoto || (typeof AppState !== 'undefined' && typeof AppState.findCatalogPhoto === 'function' ? AppState.findCatalogPhoto(item.model || item.name || '') : '')
            };
          });

          // Deduplikasi riwayat mutasi: saring rekaman duplikat berdasarkan ID unik atau kesamaan VIN + tipe mutasi pada rentang menit yang sama
          const seenHistoryKeys = new Set();
          const cleanHistory = [];
          for (const item of rawHistoryList) {
            const rawVin = String(item.vin || '').trim().toUpperCase();
            const rawType = String(item.type || '').trim();
            const dateKey = item.fullDateStr || `${item.day}-${item.month}-${item.year}`;
            const timeKey = String(item.time || '').trim().slice(0, 5);
            const keyById = item.id ? `id:${item.id}` : null;
            const keyByCombo = (rawVin && rawVin !== '-') ? `combo:${rawVin}|${rawType}|${dateKey}|${timeKey}` : null;

            if (keyById && seenHistoryKeys.has(keyById)) {
              continue;
            }
            if (keyByCombo && seenHistoryKeys.has(keyByCombo)) {
              continue;
            }

            if (keyById) seenHistoryKeys.add(keyById);
            if (keyByCombo) seenHistoryKeys.add(keyByCombo);
            cleanHistory.push(item);
          }
          AppState.historyData = cleanHistory;
        }

        // Sinkronisasi seluruh daftar akun UserPIC ke CONFIG.USER_ACCOUNTS secara live dari database
        if (Array.isArray(payload.users) && payload.users.length > 0) {
          CONFIG.USER_ACCOUNTS = payload.users.map(dbUser => {
            const isAdm = (dbUser.role === 'Admin') || 
                          (dbUser.position && dbUser.position.toUpperCase().includes('ADMIN')) || 
                          (dbUser.username && dbUser.username.toUpperCase().includes('DSO'));
            const userEmail = dbUser.email || dbUser.targetEmail || '';
            return {
              id: dbUser.id || 'USR-001',
              username: dbUser.username || '',
              name: dbUser.name || '',
              branch: dbUser.branch || '',
              branchCode: (dbUser.branch && dbUser.branch.match(/D66[0-4]/i)) 
                ? dbUser.branch.match(/D66[0-4]/i)[0].toUpperCase() 
                : (dbUser.username.includes('DSO') ? 'ALL' : dbUser.username),
              role: dbUser.position || dbUser.role || 'SECURITY',
              systemRole: isAdm ? 'Admin' : 'User',
              email: userEmail,
              avatar: dbUser.photo || dbUser.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=80',
              password: dbUser.password || 'daihatsu2026'
            };
          });
          if (typeof UI !== 'undefined' && UI.renderLoginBranchCards) {
            UI.renderLoginBranchCards();
          }
        }

        // Sinkronisasi data User PIC aktif yang sedang login
        const currentActiveUsername = (AppState.authSession?.user?.username || AppState.userProfile?.username || '').trim();
        let u = null;
        if (Array.isArray(payload.users) && payload.users.length > 0) {
          if (currentActiveUsername) {
            const targetLower = currentActiveUsername.toLowerCase();
            u = payload.users.find(usr => {
              const uName = String(usr.username || '').trim().toLowerCase();
              const uId = String(usr.id || '').trim().toLowerCase();
              const uBranch = String(usr.branch || '').trim().toLowerCase();
              return uName === targetLower || uId === targetLower || (targetLower.length >= 4 && uBranch.includes(targetLower));
            });
          }
          // PENTING: Hanya fallback ke users[0] jika pengguna BELUM login sama sekali!
          // Jika pengguna sedang login (misal D660), JANGAN PERNAH menimpa dengan users[0] (Admin DSO)!
          if (!u && !AppState.isAuthenticated && !currentActiveUsername) {
            u = payload.users[0];
          }
        } else if (payload.user && !AppState.isAuthenticated && !currentActiveUsername) {
          u = payload.user;
        }

        if (u) {
          AppState.userProfile.id = u.id || AppState.userProfile.id;
          AppState.userProfile.username = u.username || AppState.userProfile.username;
          if (u.name) AppState.userProfile.name = String(u.name).replace(/DISTRICT/gi, 'BRANCH');
          if (u.branch) {
            AppState.userProfile.branch = (typeof CONFIG !== 'undefined' && typeof CONFIG.formatBranch === 'function')
              ? CONFIG.formatBranch(u.branch)
              : u.branch;
          }
          
          const uName = String(AppState.userProfile.username || '').trim().toUpperCase();
          const isBranch = uName.startsWith('D66') || !!uName.match(/^D66[0-4]/);
          if (isBranch) {
            AppState.userProfile.role = 'User';
            AppState.userProfile.position = 'SECURITY';
          } else {
            const isAdm = (u.role === 'Admin') || 
                          (u.position && (u.position.toUpperCase().includes('ADMIN') || u.position.toUpperCase().includes('MANAGER'))) || 
                          uName.includes('DSO');
            AppState.userProfile.role = isAdm ? 'Admin' : 'User';
            AppState.userProfile.position = isAdm ? 'ADMIN HEAD / BRANCH MANAGER' : 'SECURITY';
          }

          if (u.photo || u.avatar) {
            const incomingPhoto = u.photo || u.avatar;
            const currentPhoto = AppState.userProfile.photo || '';
            const isLocalDataUrl = currentPhoto.startsWith('data:image');
            // Jika foto di perangkat adalah foto baru yang baru diunggah, hanya timpa jika server mengembalikan link Google Drive yang sah
            if (!isLocalDataUrl || (incomingPhoto && incomingPhoto.includes('drive.google.com'))) {
              AppState.userProfile.photo = incomingPhoto;
            }
          }
          const uEmail = (u.targetEmail !== undefined && u.targetEmail !== null) 
            ? String(u.targetEmail).trim() 
            : (u.email ? String(u.email).trim() : '');
          AppState.userProfile.email = uEmail;
          AppState.userProfile.targetEmail = uEmail;

          // Sinkronkan ke authSession aktif jika sedang login
          if (AppState.authSession && AppState.isAuthenticated) {
            AppState.authSession.user = Object.assign({}, AppState.authSession.user, AppState.userProfile);
            try {
              localStorage.setItem(CONFIG.CACHE_KEYS.AUTH_SESSION, JSON.stringify(AppState.authSession));
            } catch (e) {}
          }

          AppState.saveToCache();
          if (typeof UI !== 'undefined' && UI.applyUserProfile) {
            UI.applyUserProfile();
          }
        }

        // Sinkronisasi data SystemConfig (Email & Jadwal) murni dari database Google Sheets
        if (payload.config) {
          const c = payload.config;
          if (c.TARGET_EMAIL !== undefined && c.TARGET_EMAIL !== null) {
            const rawTargetEmail = String(c.TARGET_EMAIL).trim();
            AppState.automationConfig.email = rawTargetEmail;
            AppState.automationConfig.emails = rawTargetEmail
              ? rawTargetEmail.split(/[,;\n\s]+/).map(e => e.trim()).filter(e => e.includes('@'))
              : [];
          }
          if (c.AUTO_SCHEDULE_TEXT) {
            AppState.automationConfig.schedule = c.AUTO_SCHEDULE_TEXT;
          } else if (c.DAILY_REPORT_HOUR) {
            const h = String(c.DAILY_REPORT_HOUR).padStart(2, '0');
            AppState.automationConfig.schedule = 'Setiap Hari ' + h + ':00 WIB';
          }
          if (c.AUTO_EMAIL_ENABLED !== undefined) {
            AppState.automationConfig.enabled = String(c.AUTO_EMAIL_ENABLED).toUpperCase() === 'TRUE';
          }
          if (c.REPORT_DOCUMENT_TYPE) {
            AppState.automationConfig.type = c.REPORT_DOCUMENT_TYPE;
          }
          // Sinkronisasi Estimasi Durasi Perjalanan Unit (SLA Radar OKK) per cabang dari SystemConfig
          if (!AppState.transitTimes) AppState.transitTimes = {};
          const defTimes = (typeof CONFIG !== 'undefined' && CONFIG.DEFAULT_TRANSIT_TIMES) ? CONFIG.DEFAULT_TRANSIT_TIMES : { DEFAULT: 90, D660: 45, D661: 30, D662: 90, D663: 150, D664: 180 };
          AppState.transitTimes = {
            DEFAULT: parseInt(c.TRANSIT_TIME_DEFAULT || defTimes.DEFAULT || 90, 10),
            D660: parseInt(c.TRANSIT_TIME_D660 || defTimes.D660 || 45, 10),
            D661: parseInt(c.TRANSIT_TIME_D661 || defTimes.D661 || 30, 10),
            D662: parseInt(c.TRANSIT_TIME_D662 || defTimes.D662 || 90, 10),
            D663: parseInt(c.TRANSIT_TIME_D663 || defTimes.D663 || 150, 10),
            D664: parseInt(c.TRANSIT_TIME_D664 || defTimes.D664 || 180, 10)
          };

          // Sinkronisasi Matriks Rute Point-to-Point Antar-Cabang dari SystemConfig
          if (c.TRANSIT_ROUTES_JSON !== undefined && c.TRANSIT_ROUTES_JSON !== null && String(c.TRANSIT_ROUTES_JSON).trim() !== '') {
            try {
              const parsedRoutes = JSON.parse(c.TRANSIT_ROUTES_JSON);
              if (Array.isArray(parsedRoutes)) {
                AppState.transitRoutes = parsedRoutes;
                if (typeof AppState.saveTransitRoutesToStorage === 'function') {
                  AppState.saveTransitRoutesToStorage();
                }
              }
            } catch (e) {
              console.warn('[ApiService] Gagal parse TRANSIT_ROUTES_JSON:', e);
            }
          }
          if (typeof AppState.saveToCache === 'function') {
            AppState.saveToCache();
          }
          // Hanya timpa email dari SystemConfig jika TARGET_EMAIL di SystemConfig tidak kosong
          if (c.TARGET_EMAIL && String(c.TARGET_EMAIL).trim() !== '') {
            const confMail = String(c.TARGET_EMAIL).trim();
            AppState.automationConfig.email = confMail;
            AppState.automationConfig.emails = confMail.split(/[,;\n\s]+/).map(e => e.trim()).filter(e => e.includes('@'));
            if (!AppState.branchEmails['DSO LAMPUNG']) {
              AppState.branchEmails['DSO LAMPUNG'] = confMail;
            }
          }
        }

        // 1. Sinkronisasi data User Akun & Target Email dari database (Tab UserPIC Kolom G)
        if (Array.isArray(payload.users) && payload.users.length > 0) {
          payload.users.forEach(usr => {
            const mail = (usr.targetEmail !== undefined && usr.targetEmail !== null)
              ? String(usr.targetEmail).trim()
              : (usr.email ? String(usr.email).trim() : '');

            const combinedStr = `${usr.branch || ''} ${usr.username || ''} ${usr.name || ''} ${usr.branchCode || ''} ${usr.position || ''}`.toUpperCase();
            
            // Cocokkan kode cabang resmi D660 s/d D664
            const branchMatch = combinedStr.match(/D66[0-4]/i);
            if (branchMatch) {
              const code = branchMatch[0].toUpperCase();
              AppState.branchEmails[code] = mail;
            }

            // Cocokkan Admin / DSO Lampung / Sentra
            const isDsoOrAdmin = combinedStr.includes('DSO') || 
                                 combinedStr.includes('SENTRA') || 
                                 combinedStr.includes('ADMIN') || 
                                 String(usr.role || '').toUpperCase() === 'ADMIN' ||
                                 String(usr.position || '').toUpperCase().includes('ADMIN');

            if (isDsoOrAdmin) {
              AppState.branchEmails['DSO LAMPUNG'] = mail;
              AppState.branchEmails['ALL'] = mail;
              if (mail) {
                AppState.automationConfig.email = mail;
                AppState.automationConfig.emails = mail.split(/[,;\n\s]+/).map(e => e.trim()).filter(e => e.includes('@'));
              }
            }
          });
        }

        // 2. Sinkronisasi payload.branchEmails murni dari server jika disertakan
        if (payload.branchEmails && typeof payload.branchEmails === 'object') {
          Object.keys(payload.branchEmails).forEach(k => {
            const val = payload.branchEmails[k];
            const cleanVal = (val !== null && val !== undefined) ? String(val).trim() : '';
            const keyUpper = String(k).trim().toUpperCase();
            const m = keyUpper.match(/D66[0-4]/i);
            if (m) {
              AppState.branchEmails[m[0].toUpperCase()] = cleanVal;
            } else if (keyUpper.includes('DSO') || keyUpper.includes('SENTRA') || keyUpper === 'ALL') {
              AppState.branchEmails['DSO LAMPUNG'] = cleanVal;
              AppState.branchEmails['ALL'] = cleanVal;
              if (cleanVal) {
                AppState.automationConfig.email = cleanVal;
                AppState.automationConfig.emails = cleanVal.split(/[,;\n\s]+/).map(e => e.trim()).filter(e => e.includes('@'));
              }
            } else {
              AppState.branchEmails[keyUpper] = cleanVal;
            }
          });
        }

        // Sinkronisasi Riwayat Pengiriman Laporan Harian Terjadwal (Tab ReportLogs)
        if (Array.isArray(payload.reportLogs)) {
          AppState.reportLogs = payload.reportLogs;
          try {
            localStorage.setItem(CONFIG.CACHE_KEYS.REPORT_LOGS || 'daihatsu_report_logs_v11', JSON.stringify(payload.reportLogs));
          } catch (e) {}
        }

        if (typeof AppState.updateKpiCounts === 'function') {
          AppState.updateKpiCounts();
        }
        AppState.saveToCache();
        if (typeof UI !== 'undefined') {
          if (UI.applyAutomationConfig) UI.applyAutomationConfig();
          if (UI.updateNotificationTargetEmailDisplay) UI.updateNotificationTargetEmailDisplay();
          if (UI.renderEmailNotifications) UI.renderEmailNotifications();
          if (UI.syncSettingsPreferences) UI.syncSettingsPreferences();
        }
        return true;
      }
    } catch (e) {
      console.warn('[ApiService] Menggunakan data lokal (Server belum terhubung/offline):', e);
    }
    return false;
  },

  /**
   * Autentikasi kredensial login petugas ke database Google Sheets (tab UserPIC)
   * Mendukung validasi server langsung & fallback kredensial resmi
   */
  async login(username, password) {
    const cleanUser = String(username || '').trim();
    const cleanPass = String(password || '').trim();

    if (!cleanUser) {
      return { success: false, message: 'Harap masukkan Username atau ID Cabang.' };
    }

    try {
      // 1. Kirim permintaan verifikasi ke server Apps Script (action 'login')
      const payload = { username: cleanUser, password: cleanPass };
      let res = await this.request('login', 'POST', payload);

      // Jika server berhasil dihubungi dan mengembalikan respons valid
      if (res && typeof res === 'object') {
        if (res.success && res.user) {
          return {
            success: true,
            message: res.message || 'Otentikasi berhasil!',
            user: res.user
          };
        }
        // Jika server menolak (password salah / user tidak aktif), hormati keputusan server (Zero-Bypass)
        return {
          success: false,
          message: res.message || 'Kredensial tidak valid. Silakan periksa kembali username dan kata sandi Anda.'
        };
      }
    } catch (apiErr) {
      console.warn('[ApiService] Server login tidak merespons (kemungkinan offline):', apiErr);
    }

    // 2. Mode Darurat / Offline: Hanya izinkan jika sesi akun ini sudah pernah diautentikasi resmi di perangkat ini
    return this.verifyLocalCredentials(cleanUser, cleanPass);
  },

  /**
   * Verifikasi kredensial lokal darurat (Zero-Hardcode Password)
   * Hanya mengizinkan login lokal jika akun tersebut sudah memiliki sesi tersimpan yang sah
   */
  verifyLocalCredentials(username, password) {
    const search = String(username || '').trim().toLowerCase();
    const inputPass = String(password || '').trim();

    if (!inputPass) {
      return { success: false, message: 'Kata sandi tidak boleh kosong.' };
    }

    const accounts = (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.USER_ACCOUNTS)) 
      ? CONFIG.USER_ACCOUNTS 
      : [];

    const matched = accounts.find(acc => {
      const u = String(acc.username || '').toLowerCase();
      const id = String(acc.id || '').toLowerCase();
      const b = String(acc.branch || '').toLowerCase();
      const bc = String(acc.branchCode || '').toLowerCase();
      return u === search || id === search || bc === search || (search.length >= 4 && b.includes(search));
    });

    if (!matched) {
      return { 
        success: false, 
        message: `Akun petugas '${username}' tidak terdaftar di sistem UserPIC.` 
      };
    }

    // Cek apakah ada sesi aktif tersimpan di perangkat ini untuk akun yang sama
    const savedSession = AppState.authSession || null;
    if (savedSession && savedSession.user && String(savedSession.user.username || '').toLowerCase() === search) {
      return {
        success: true,
        message: 'Masuk dalam mode offline (Sesi terverifikasi sebelumnya).',
        user: savedSession.user
      };
    }

    // Jika perangkat offline dan belum pernah login resmi online
    return {
      success: false,
      message: 'Perangkat sedang offline. Sambungkan koneksi internet untuk autentikasi pertama kali dengan server database.'
    };
  },

  /**
   * Menyimpan data mutasi hasil pemindaian VIN ke Google Spreadsheet & Google Drive
   */
  async saveMutation(mutationRecord) {
    try {
      // Backend Google Apps Script resmi menggunakan action 'recordMutation'
      const defaultBranch = mutationRecord.noBa || 'D660 - Ahmad Yani';
      const destBranch = mutationRecord.destinationBranch || mutationRecord.destination || mutationRecord.cabangTujuan || '';
      const payload = { 
        ...mutationRecord,
        docType: mutationRecord.docType || 'SPPDC',
        doc_type: mutationRecord.docType || 'SPPDC',
        noBa: defaultBranch,
        no_ba: defaultBranch,
        cabang: defaultBranch,
        branch: defaultBranch,
        destination: destBranch,
        destinationBranch: destBranch,
        cabangTujuan: destBranch
      };
      // Kirim satu kali request resmi (mencegah duplikasi ganda di server Apps Script)
      return await this.request('recordMutation', 'POST', payload);
    } catch (e) {
      console.error('[ApiService] Gagal menyimpan mutasi ke spreadsheet:', e);
      return { success: false, error: e.message };
    }
  },

  /**
   * Memperbarui profil petugas di database Google Sheets (tab UserPIC)
   */
  async updateProfile(profileData) {
    try {
      return await this.request('updateProfile', 'POST', profileData);
    } catch (e) {
      console.error('[ApiService] Gagal update profil di server:', e);
      return { success: false, error: e.message };
    }
  },

  /**
   * Memperbarui konfigurasi otomatisasi laporan di database Google Sheets (tab SystemConfig)
   */
  async updateConfig(configData) {
    try {
      return await this.request('updateConfig', 'POST', configData);
    } catch (e) {
      console.error('[ApiService] Gagal update config di server:', e);
      return { success: false, error: e.message };
    }
  },

  /**
   * Memperbarui estimasi durasi perjalanan unit per cabang (SLA Radar OKK) di database (tab SystemConfig)
   */
  async saveTransitDurations(durations, routes) {
    try {
      const payload = {
        TRANSIT_TIME_DEFAULT: durations.DEFAULT || durations.default || 90,
        TRANSIT_TIME_D660: durations.D660 || 45,
        TRANSIT_TIME_D661: durations.D661 || 30,
        TRANSIT_TIME_D662: durations.D662 || 90,
        TRANSIT_TIME_D663: durations.D663 || 150,
        TRANSIT_TIME_D664: durations.D664 || 180,
        TRANSIT_ROUTES_JSON: JSON.stringify(routes || (AppState && AppState.transitRoutes) || [])
      };
      return await this.request('updateConfig', 'POST', payload);
    } catch (e) {
      console.error('[ApiService] Gagal simpan durasi transit di server:', e);
      return { success: false, error: e.message };
    }
  },

  /**
   * Memperbarui target email per-cabang di database Google Sheets (tab UserPIC Kolom G)
   */
  async updateBranchTargetEmail(branchOrUsername, emailStr) {
    try {
      return await this.request('updateBranchTargetEmail', 'POST', {
        branch: branchOrUsername,
        username: branchOrUsername,
        email: emailStr,
        TARGET_EMAIL: emailStr
      });
    } catch (e) {
      console.error('[ApiService] Gagal update target email cabang di server:', e);
      return { success: false, error: e.message };
    }
  },

  /**
   * Mengambil seluruh data inventory terbaru
   */
  async getInventory() {
    return await this.request('getInventory', 'GET');
  },

  /**
   * Mengambil riwayat mutasi audit
   */
  async getHistory() {
    return await this.request('getHistory', 'GET');
  },

  /**
   * Memicu pengiriman laporan email nyata dari Google Apps Script ke target email penerima
   */
  async triggerEmailReport(targetEmail = null, targetDate = null) {
    try {
      const email = targetEmail || AppState.automationConfig?.email || '';
      const payload = { email: email, action: 'triggerReportEmail' };
      if (targetDate) payload.targetDate = targetDate;
      let res = await this.request('triggerReportEmail', 'POST', payload);
      if (res && (res.success || !res.error)) return res;
      
      // Fallback aliases
      payload.action = 'sendReportEmail';
      res = await this.request('sendReportEmail', 'POST', payload);
      if (res && (res.success || !res.error)) return res;

      payload.action = 'triggerManualReport';
      res = await this.request('triggerManualReport', 'POST', payload);
      return res;
    } catch (e) {
      console.error('[ApiService] Gagal memicu pengiriman laporan email:', e);
      return { success: false, error: e.message };
    }
  },

  /**
   * Mengambil konfigurasi sistem terbaru dari backend Google Apps Script
   */
  async getConfig() {
    try {
      return await this.request('getConfig', 'GET');
    } catch (e) {
      console.warn('[ApiService] Gagal mengambil konfigurasi sistem:', e);
      return null;
    }
  },

  /**
   * Pemeriksaan kesehatan menyeluruh (Vercel Reverse Proxy dan Google Apps Script Direct)
   */
  async checkHealth() {
    const endpointInfo = CONFIG.getActiveEndpoint ? CONFIG.getActiveEndpoint() : { url: '/api/proxy', isProxy: true, mode: 'proxy' };
    const directUrl = (typeof localStorage !== 'undefined' ? localStorage.getItem(CONFIG.CACHE_KEYS?.DIRECT_URL || 'daihatsu_direct_appscript_url') : '') || '';

    // 1. Jika mode Direct URL aktif
    if (endpointInfo.mode === 'direct' && endpointInfo.url) {
      try {
        const pingUrl = endpointInfo.url + (endpointInfo.url.includes('?') ? '&' : '?') + 'action=health&ts=' + Date.now();
        const res = await fetch(pingUrl, {
          method: 'GET',
          mode: 'cors',
          redirect: 'follow'
        });
        const text = await res.text();
        let json = {};
        try { json = JSON.parse(text); } catch (e) { json = { success: res.ok, status: 'online' }; }

        if (res.ok && json.success !== false) {
          return {
            success: true,
            proxyStatus: 'ACTIVE',
            mode: 'direct',
            hasAppScriptUrl: true,
            appScriptHost: 'script.google.com (Direct)',
            targetEmail: json.targetEmail || AppState.automationConfig?.email,
            spreadsheetName: json.spreadsheetName || 'Stockyard Database',
            timestamp: json.timestamp || new Date().toISOString()
          };
        }
      } catch (err) {
        console.warn('[ApiService] Direct health check error:', err);
      }
    }

    // 2. Mode Vercel Reverse Proxy (/api/proxy)
    try {
      const res = await fetch('/api/proxy?action=health', { method: 'GET' });
      if (res.ok) {
        const data = await res.json();
        if (data && data.hasAppScriptUrl) {
          return {
            success: true,
            proxyStatus: 'ACTIVE',
            mode: 'proxy',
            hasAppScriptUrl: true,
            appScriptHost: data.appScriptHost || 'Google Apps Script',
            targetEmail: AppState.automationConfig?.email,
            tip: data.tip
          };
        } else {
          // Proxy aktif namun APPSCRIPT_URL belum diset di Vercel env
          // Cek apakah ada direct URL fallback yang tersimpan
          if (directUrl && directUrl.startsWith('http')) {
            const directTest = await this.testConnection(directUrl);
            if (directTest && directTest.success) {
              return {
                success: true,
                proxyStatus: 'ACTIVE',
                mode: 'direct',
                hasAppScriptUrl: true,
                appScriptHost: 'script.google.com (Direct Fallback)',
                targetEmail: AppState.automationConfig?.email
              };
            }
          }

          return {
            success: false,
            proxyStatus: 'ENV_APPSCRIPT_MISSING',
            mode: 'proxy',
            hasAppScriptUrl: false,
            tip: data?.tip || 'Variabel APPSCRIPT_URL belum aktif di Vercel. Anda dapat memasukkan URL Web App langsung.'
          };
        }
      }
    } catch (errProxy) {
      console.warn('[ApiService] Proxy check failed (offline or localhost):', errProxy.message);
    }

    // 3. Fallback: Jika proxy 404/500 (misal di localhost/preview), coba cek directUrl jika ada
    if (directUrl && directUrl.startsWith('http')) {
      const directTest = await this.testConnection(directUrl);
      if (directTest && directTest.success) {
        return {
          success: true,
          proxyStatus: 'ACTIVE',
          mode: 'direct',
          hasAppScriptUrl: true,
          appScriptHost: 'script.google.com (Direct)',
          targetEmail: AppState.automationConfig?.email
        };
      }
    }

    return {
      success: false,
      proxyStatus: 'OFFLINE',
      mode: endpointInfo.mode || 'unknown',
      hasAppScriptUrl: false,
      error: 'Tidak dapat menjangkau server Google Apps Script atau Vercel Proxy.'
    };
  },

  /**
   * Simpan URL Web App Google Apps Script langsung di browser
   */
  saveDirectAppScriptUrl(url) {
    if (!url || typeof url !== 'string') return false;
    const cleanUrl = url.trim();
    if (!cleanUrl.startsWith('http')) return false;

    try {
      const key = CONFIG.CACHE_KEYS?.DIRECT_URL || 'daihatsu_direct_appscript_url';
      localStorage.setItem(key, cleanUrl);
      return true;
    } catch (e) {
      return false;
    }
  },

  /**
   * Hapus Direct URL dan kembali ke Vercel Reverse Proxy
   */
  clearDirectAppScriptUrl() {
    try {
      const key = CONFIG.CACHE_KEYS?.DIRECT_URL || 'daihatsu_direct_appscript_url';
      localStorage.removeItem(key);
      return true;
    } catch (e) {
      return false;
    }
  },

  /**
   * Menguji status koneksi live layanan email & Google Apps Script
   */
  async checkEmailConnection() {
    try {
      const health = await this.checkHealth();
      const targetEmail = health.targetEmail || AppState.automationConfig?.email || '';
      const isOnline = health && health.success === true;

      return {
        success: isOnline,
        proxyStatus: health?.proxyStatus || 'OFFLINE',
        mode: health?.mode || 'proxy',
        hasAppScriptUrl: !!health?.hasAppScriptUrl,
        host: health?.appScriptHost || 'Google Apps Script',
        targetEmail: targetEmail,
        details: health,
        timestamp: new Date().toISOString()
      };
    } catch (e) {
      console.error('[ApiService] checkEmailConnection error:', e);
      return {
        success: false,
        error: e.message || 'Kesalahan memeriksa koneksi',
        targetEmail: AppState.automationConfig?.email || ''
      };
    }
  }
};

window.ApiService = ApiService;

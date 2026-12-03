(() => {
  const KEY = 'jammasjid.digital.v2.settings';
  const baseNames = ['Subuh', 'Syuruq', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];

  const defaults = {
    displayMode: 'background',
    infoSlideDuration: 12,
    mosque: 'Masjid Nurul Himmah',
    location: 'Surabaya, Jawa Timur',
    scheduleMode: 'auto',
    latitude: -7.2575,
    longitude: 112.7521,
    timezone: 7,
    hijriOffset: 0,
    fridayMode: 'auto',
    times: ['03:40', '05:03', '11:21', '14:47', '17:36', '18:52'],
    iq: ['15', '0', '10', '10', '5', '10'],
    offsets: ['2', '0', '2', '2', '2', '2'],
    kasAwal: 12500000,
    kasMasuk: 2350000,
    kasKeluar: 850000,
    kasNote: 'Infaq Jumat & Kotak Amal Masjid',
    jumatKhatib: 'Ustadz H. Ahmad Fauzi, Lc.',
    jumatImam: 'Ustadz Muhammad Ridwan',
    jumatMuadzin: 'Bapak Sutrisno',
    jumatTema: 'Memakmurkan Masjid sebagai Pusat Peradaban Umat',
    announcement: "1. Kajian Rutin Ahad Ba'da Subuh bersama Ustadz Ahmad.\n2. Mari jaga kebersihan dan ketertiban lingkungan masjid.",
    report: 'Program Santunan Anak Yatim & Dhuafa akan dilaksanakan pada hari Ahad pekan depan pukul 09.00 WIB.',
    message: 'Selamat datang di masjid kami • Harap matikan atau senyapkan nada dering ponsel saat memasuki area salat • Luruskan dan rapatkan shaf.',
    youtube: '',
    backgroundUrl: '',
    slideDuration: 15,
    photoDataUrls: []
  };

  const el = (id) => document.getElementById(id);
  const safeGet = (k) => {
    try { return window.localStorage ? localStorage.getItem(k) : null; } catch (e) { return null; }
  };
  const safeSet = (k, v) => {
    try { if (window.localStorage) localStorage.setItem(k, v); } catch (e) {}
  };

  const loadCfg = () => {
    try {
      return { ...defaults, ...JSON.parse(safeGet(KEY) || '{}') };
    } catch (e) {
      return { ...defaults };
    }
  };

  let cfg = loadCfg();
  let bgIndex = 0;
  let bgTimer = null;
  let infoIndex = 0;
  let infoTimer = null;
  let iqomahTimer = null;
  let lastRemoteTs = 0;

  const parseNum = (v, fb) => {
    if (v === undefined || v === null) return fb;
    const n = parseFloat(String(v).replace(',', '.').trim());
    return Number.isNaN(n) ? fb : n;
  };

  const computeAutoTimes = (c) => {
    const lat = parseNum(c.latitude, -7.2575);
    const lng = parseNum(c.longitude, 112.7521);
    const tz = parseNum(c.timezone, 7);
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now - start) / 86400000);
    const decl = 23.44 * Math.sin((2 * Math.PI / 365) * (dayOfYear - 81)) * Math.PI / 180;
    const latRad = lat * Math.PI / 180;
    const eqTime = 4 * (180 / Math.PI) * (0.000075 + 0.001868 * Math.cos(dayOfYear * 0.0172) - 0.032077 * Math.sin(dayOfYear * 0.0172));
    const solarNoonMin = 720 - 4 * lng - eqTime + tz * 60;

    const fmtMin = (m, idx) => {
      const off = parseInt((c.offsets && c.offsets[idx]) || 0, 10) || 0;
      let total = Math.round(m + off);
      total = ((total % 1440) + 1440) % 1440;
      const hh = String(Math.floor(total / 60)).padStart(2, '0');
      const mm = String(total % 60).padStart(2, '0');
      return `${hh}:${mm}`;
    };

    const ha = (angDeg) => {
      const cosH = (Math.cos(angDeg * Math.PI / 180) - Math.sin(latRad) * Math.sin(decl)) / (Math.cos(latRad) * Math.cos(decl));
      const clamped = Math.max(-1, Math.min(1, cosH));
      return (Math.acos(clamped) * 180 / Math.PI) * 4;
    };

    const fajrM = solarNoonMin - ha(-20);
    const sunriseM = solarNoonMin - ha(-0.833);
    const dhuhrM = solarNoonMin + 2;
    const asrAngle = Math.atan(1 / (1 + Math.tan(Math.abs(latRad - decl)))) * 180 / Math.PI;
    const asrM = solarNoonMin + ha(asrAngle);
    const maghribM = solarNoonMin + ha(-0.833);
    const ishaM = solarNoonMin + ha(-18);

    return [
      fmtMin(fajrM, 0),
      fmtMin(sunriseM, 1),
      fmtMin(dhuhrM, 2),
      fmtMin(asrM, 3),
      fmtMin(maghribM, 4),
      fmtMin(ishaM, 5)
    ];
  };

  const getActiveTimes = () => {
    if (cfg.scheduleMode === 'manual' && Array.isArray(cfg.times) && cfg.times.length === 6) {
      return cfg.times;
    }
    return computeAutoTimes(cfg);
  };

  const buildAnalogDial = () => {
    const dial = el('clockDial');
    const clockEl = el('analogClock');
    if (!dial || !clockEl) return;
    const size = clockEl.clientWidth || 150;
    clockEl.style.setProperty('--clock-size', `${size}px`);
    dial.innerHTML = '';

    for (let i = 0; i < 60; i++) {
      const tick = document.createElement('div');
      tick.className = 'dial-tick' + (i % 5 === 0 ? ' major' : '');
      tick.style.transform = `translateX(-50%) rotate(${i * 6}deg)`;
      dial.appendChild(tick);
    }

    const radius = size * 0.31;
    const center = size / 2;
    for (let h = 1; h <= 12; h++) {
      const rad = ((h * 30) - 90) * Math.PI / 180;
      const num = document.createElement('div');
      num.className = 'dial-num';
      num.style.left = `${center + radius * Math.cos(rad)}px`;
      num.style.top = `${center + radius * Math.sin(rad)}px`;
      num.textContent = h;
      dial.appendChild(num);
    }
  };

  const updateAnalogHands = (now) => {
    const sec = now.getSeconds();
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;
    if (el('hourHand')) el('hourHand').style.transform = `rotate(${hr * 30}deg)`;
    if (el('minuteHand')) el('minuteHand').style.transform = `rotate(${min * 6}deg)`;
    if (el('secondHand')) el('secondHand').style.transform = `rotate(${sec * 6}deg)`;
  };

  const extractYoutubeId = (url) => {
    if (!url) return '';
    const m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    return m && m[1] ? m[1] : '';
  };

  const restartBackgrounds = () => {
    if (bgTimer) clearInterval(bgTimer);
    const list = [];
    if (Array.isArray(cfg.photoDataUrls) && cfg.photoDataUrls.length) {
      list.push(...cfg.photoDataUrls);
    } else if (cfg.backgroundUrl && cfg.backgroundUrl.trim()) {
      list.push(cfg.backgroundUrl.trim());
    } else {
      list.push('wallpaper/15822524510.jpg', 'wallpaper/15822524511.jpg', 'wallpaper/15822524740.jpg');
    }
    const showBg = () => {
      if (el('background')) {
        el('background').style.backgroundImage = `url("${list[bgIndex % list.length]}")`;
      }
      bgIndex++;
    };
    showBg();
    const dur = Math.max(5, Number(cfg.slideDuration) || 15) * 1000;
    bgTimer = setInterval(showBg, dur);
  };

  const restartInfoSlides = () => {
    if (infoTimer) clearInterval(infoTimer);
    const mode = cfg.displayMode || 'background';
    const ytId = extractYoutubeId(cfg.youtube);

    if (mode === 'youtube' && ytId) {
      if (el('youtubeStage')) el('youtubeStage').hidden = false;
      if (el('infoStage')) el('infoStage').hidden = true;
      const src = `https://www.youtube.com/embed/${ytId}?autoplay=1&mute=1&rel=0`;
      if (el('youtube') && el('youtube').src !== src) el('youtube').src = src;
      return;
    } else {
      if (el('youtubeStage')) el('youtubeStage').hidden = true;
      if (el('youtube')) el('youtube').src = '';
    }

    if (mode !== 'info') {
      if (el('infoStage')) el('infoStage').hidden = true;
      return;
    }

    const slides = [];
    if (cfg.announcement) slides.push({ badge: 'PENGUMUMAN MASJID', text: cfg.announcement });
    if (cfg.report) slides.push({ badge: 'LAPORAN KEGIATAN', text: cfg.report });
    if (cfg.jumatKhatib || cfg.jumatImam || cfg.jumatTema) {
      slides.push({
        badge: "PETUGAS SHOLAT JUM'AT",
        text: `Khatib: ${cfg.jumatKhatib || '-'} • Imam: ${cfg.jumatImam || '-'} • Muadzin: ${cfg.jumatMuadzin || '-'} • Tema: ${cfg.jumatTema || '-'}`
      });
    }
    if (!slides.length) {
      if (el('infoStage')) el('infoStage').hidden = true;
      return;
    }

    if (el('infoStage')) el('infoStage').hidden = false;
    const renderSlide = () => {
      const item = slides[infoIndex % slides.length];
      if (el('slideBadge')) el('slideBadge').textContent = item.badge;
      if (el('slideContent')) el('slideContent').innerHTML = String(item.text).replace(/\n/g, '<br>');
      if (el('slideDots')) {
        el('slideDots').innerHTML = slides.map((_, i) => `<span class="slide-dot ${i === (infoIndex % slides.length) ? 'active' : ''}"></span>`).join('');
      }
      infoIndex++;
    };
    renderSlide();
    infoTimer = setInterval(renderSlide, Math.max(4, Number(cfg.infoSlideDuration) || 12) * 1000);
  };

  const playBeep = () => {
    try {
      const a = new Audio('img/beep.mp3');
      a.play().catch(() => {});
    } catch (e) {}
  };

  const triggerIqomahDemo = (seconds = 8) => {
    if (iqomahTimer) clearInterval(iqomahTimer);
    let rem = seconds;
    if (el('iqomahOverlay')) el('iqomahOverlay').hidden = false;
    const step = () => {
      if (rem <= 5 && rem > 0) playBeep();
      const mm = String(Math.floor(rem / 60)).padStart(2, '0');
      const ss = String(rem % 60).padStart(2, '0');
      if (el('iqomahTimer')) el('iqomahTimer').textContent = `${mm}:${ss}`;
      if (rem <= 0) {
        clearInterval(iqomahTimer);
        if (el('iqomahOverlay')) el('iqomahOverlay').hidden = true;
      }
      rem--;
    };
    step();
    iqomahTimer = setInterval(step, 1000);
  };

  const renderPrayerBar = (times, now) => {
    const row = el('prayerRow');
    if (!row) return;
    const isFriday = now.getDay() === 5;
    const labels = baseNames.map((n, i) => {
      if (i === 2) {
        if (cfg.fridayMode === 'jumat' || (cfg.fridayMode === 'auto' && isFriday)) return "Jumu'ah";
        return 'Dzuhur';
      }
      return n;
    });

    const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const checkIndices = [0, 2, 3, 4, 5];
    let activeIdx = 4;
    let nextObj = null;

    for (const idx of checkIndices) {
      const parts = String(times[idx] || '00:00').split(':');
      const pSec = (parseInt(parts[0], 10) || 0) * 3600 + (parseInt(parts[1], 10) || 0) * 60;
      if (nowSec < pSec && !nextObj) {
        nextObj = { label: labels[idx], diff: pSec - nowSec };
      }
      if (nowSec >= pSec) {
        activeIdx = idx;
      }
    }

    if (!nextObj) {
      const fParts = String(times[0] || '04:00').split(':');
      const fSec = (parseInt(fParts[0], 10) || 0) * 3600 + (parseInt(fParts[1], 10) || 0) * 60;
      nextObj = { label: labels[0], diff: (86400 - nowSec) + fSec };
    }

    row.innerHTML = labels.map((lbl, i) => `
      <div class="prayer-slot ${i === activeIdx ? 'active' : ''}">
        <div class="name">${lbl}</div>
        <div class="time">${times[i] || '--:--'}</div>
      </div>
    `).join('');

    const d = Math.max(0, nextObj.diff);
    const hh = String(Math.floor(d / 3600)).padStart(2, '0');
    const mm = String(Math.floor((d % 3600) / 60)).padStart(2, '0');
    const ss = String(d % 60).padStart(2, '0');
    if (el('nextLabel')) el('nextLabel').textContent = nextObj.label;
    if (el('count')) el('count').textContent = `-${hh}:${mm}:${ss}`;
  };

  const updateHijriAndDate = (now) => {
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
    const greg = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
    let hijri = '1448 H';
    try {
      const adj = parseInt(cfg.hijriOffset || 0, 10) || 0;
      const target = new Date(now.getTime() + adj * 86400000);
      hijri = new Intl.DateTimeFormat('id-ID-u-ca-islamic', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(target);
    } catch (e) {}
    if (el('dateBar')) el('dateBar').textContent = `${greg} / ${hijri}`;
  };

  const applyConfigToScreen = () => {
    if (el('mosque')) el('mosque').textContent = cfg.mosque || 'Masjid Nurul Himmah';
    if (el('locationText')) el('locationText').textContent = cfg.location || 'Surabaya, Jawa Timur';
    if (el('runningText')) el('runningText').textContent = cfg.message || '';
    restartBackgrounds();
    restartInfoSlides();
  };

  const populateForm = () => {
    const times = getActiveTimes();
    if (el('displayMode')) el('displayMode').value = cfg.displayMode || 'background';
    if (el('infoSlideDuration')) el('infoSlideDuration').value = cfg.infoSlideDuration || 12;
    if (el('mosqueInput')) el('mosqueInput').value = cfg.mosque || '';
    if (el('locationInput')) el('locationInput').value = cfg.location || '';
    if (el('scheduleMode')) el('scheduleMode').value = cfg.scheduleMode || 'auto';
    if (el('latInput')) el('latInput').value = String(cfg.latitude ?? -7.2575).replace('.', ',');
    if (el('lngInput')) el('lngInput').value = String(cfg.longitude ?? 112.7521).replace('.', ',');
    if (el('tzInput')) el('tzInput').value = String(cfg.timezone ?? 7);
    if (el('hijriOffsetInput')) el('hijriOffsetInput').value = cfg.hijriOffset ?? 0;
    if (el('fridayModeInput')) el('fridayModeInput').value = cfg.fridayMode || 'auto';
    if (el('bgInput')) el('bgInput').value = cfg.backgroundUrl || '';
    if (el('slideDuration')) el('slideDuration').value = cfg.slideDuration || 15;
    if (el('ytInput')) el('ytInput').value = cfg.youtube || '';
    if (el('kasAwal')) el('kasAwal').value = cfg.kasAwal ?? 0;
    if (el('kasMasuk')) el('kasMasuk').value = cfg.kasMasuk ?? 0;
    if (el('kasKeluar')) el('kasKeluar').value = cfg.kasKeluar ?? 0;
    if (el('kasNote')) el('kasNote').value = cfg.kasNote || '';
    if (el('jumatKhatib')) el('jumatKhatib').value = cfg.jumatKhatib || '';
    if (el('jumatImam')) el('jumatImam').value = cfg.jumatImam || '';
    if (el('jumatMuadzin')) el('jumatMuadzin').value = cfg.jumatMuadzin || '';
    if (el('jumatTema')) el('jumatTema').value = cfg.jumatTema || '';
    if (el('announcementInput')) el('announcementInput').value = cfg.announcement || '';
    if (el('reportInput')) el('reportInput').value = cfg.report || '';
    if (el('message')) el('message').value = cfg.message || '';

    if (el('timesBox')) {
      el('timesBox').innerHTML = baseNames.map((n, i) => `
        <div><label>${n}</label><input id="time${i}" type="text" value="${times[i] || '00:00'}"></div>
      `).join('');
    }
    if (el('iqBox')) {
      el('iqBox').innerHTML = baseNames.map((n, i) => `
        <div><label>${n}</label><input id="iq${i}" type="number" value="${(cfg.iq && cfg.iq[i]) ?? 0}"></div>
      `).join('');
    }
    if (el('offsetsBox')) {
      el('offsetsBox').innerHTML = baseNames.map((n, i) => `
        <div><label>${n}</label><input id="off${i}" type="number" value="${(cfg.offsets && cfg.offsets[i]) ?? 0}"></div>
      `).join('');
    }

    const pCount = (cfg.photoDataUrls && cfg.photoDataUrls.length) || 0;
    if (el('photoInfo')) {
      el('photoInfo').textContent = pCount ? `${pCount} foto lokal tersimpan.` : 'Belum ada foto lokal tersimpan.';
    }

    const host = window.location.hostname || '127.0.0.1';
    const remoteUrl = `http://${host}:8081/remote.html`;
    if (el('remoteUrlText')) {
      el('remoteUrlText').textContent = `Buka di HP lain pada jaringan Wi-Fi / hotspot yang sama: ${remoteUrl}`;
    }
  };

  const syncToLocalServer = async (payload) => {
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (e) {}
  };

  const pollLocalServer = async () => {
    try {
      const res = await fetch('/api/settings', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && typeof data === 'object' && Object.keys(data).length > 0) {
        const ts = Number(data._updatedAt || 0);
        if (ts > lastRemoteTs) {
          lastRemoteTs = ts;
          cfg = { ...defaults, ...cfg, ...data };
          safeSet(KEY, JSON.stringify(cfg));
          applyConfigToScreen();
          if (el('admin') && !el('admin').hidden) populateForm();
        }
      }
    } catch (e) {}
  };

  const bindEvents = () => {
    if (el('openAdminBtn')) {
      el('openAdminBtn').addEventListener('click', () => {
        populateForm();
        if (el('admin')) el('admin').hidden = false;
      });
    }

    if (el('closeAdmin')) {
      el('closeAdmin').addEventListener('click', () => {
        if (el('admin')) el('admin').hidden = true;
      });
    }

    if (el('copyRemoteBtn')) {
      el('copyRemoteBtn').addEventListener('click', () => {
        const host = window.location.hostname || '127.0.0.1';
        const txt = `http://${host}:8081/remote.html`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).catch(() => {});
        }
        alert(`Alamat remote: ${txt}`);
      });
    }

    if (el('testBeepBtn')) {
      el('testBeepBtn').addEventListener('click', playBeep);
    }

    if (el('testIqomahBtn')) {
      el('testIqomahBtn').addEventListener('click', () => {
        if (el('admin')) el('admin').hidden = true;
        triggerIqomahDemo(8);
      });
    }

    if (el('quickCitySelect')) {
      el('quickCitySelect').addEventListener('change', () => {
        const val = el('quickCitySelect').value;
        if (!val) return;
        const p = val.split('|');
        if (el('latInput')) el('latInput').value = p[0].replace('.', ',');
        if (el('lngInput')) el('lngInput').value = p[1].replace('.', ',');
        if (el('tzInput')) el('tzInput').value = p[2];
        if (p[3] && el('locationInput')) el('locationInput').value = p[3];
        const preview = computeAutoTimes({
          latitude: parseNum(p[0], -7.2575),
          longitude: parseNum(p[1], 112.7521),
          timezone: parseNum(p[2], 7),
          offsets: baseNames.map((_, i) => el(`off${i}`) ? el(`off${i}`).value : 0)
        });
        baseNames.forEach((_, i) => {
          if (el(`time${i}`)) el(`time${i}`).value = preview[i];
        });
      });
    }

    if (el('gpsBtn')) {
      el('gpsBtn').addEventListener('click', () => {
        if (!navigator.geolocation) {
          alert('GPS tidak tersedia di perangkat ini.');
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (el('latInput')) el('latInput').value = pos.coords.latitude.toFixed(4).replace('.', ',');
            if (el('lngInput')) el('lngInput').value = pos.coords.longitude.toFixed(4).replace('.', ',');
            alert('Koordinat GPS berhasil diambil!');
          },
          () => alert('Gagal mengambil lokasi GPS.')
        );
      });
    }

    if (el('photoInput')) {
      el('photoInput').addEventListener('change', (ev) => {
        const files = Array.from(ev.target.files || []);
        if (!files.length) return;
        const arr = Array.isArray(cfg.photoDataUrls) ? cfg.photoDataUrls.slice() : [];
        files.forEach((file) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            arr.push(e.target.result);
            cfg.photoDataUrls = arr;
            safeSet(KEY, JSON.stringify(cfg));
            populateForm();
            restartBackgrounds();
          };
          reader.readAsDataURL(file);
        });
      });
    }

    if (el('clearPhotosBtn')) {
      el('clearPhotosBtn').addEventListener('click', () => {
        cfg.photoDataUrls = [];
        safeSet(KEY, JSON.stringify(cfg));
        populateForm();
        restartBackgrounds();
      });
    }

    if (el('save')) {
      el('save').addEventListener('click', async () => {
        const updated = {
          ...cfg,
          displayMode: el('displayMode') ? el('displayMode').value : 'background',
          infoSlideDuration: Math.max(4, Number(el('infoSlideDuration') ? el('infoSlideDuration').value : 12) || 12),
          mosque: el('mosqueInput') ? el('mosqueInput').value.trim() : cfg.mosque,
          location: el('locationInput') ? el('locationInput').value.trim() : cfg.location,
          scheduleMode: el('scheduleMode') ? el('scheduleMode').value : 'auto',
          latitude: parseNum(el('latInput') ? el('latInput').value : cfg.latitude, -7.2575),
          longitude: parseNum(el('lngInput') ? el('lngInput').value : cfg.longitude, 112.7521),
          timezone: parseNum(el('tzInput') ? el('tzInput').value : cfg.timezone, 7),
          hijriOffset: parseInt(el('hijriOffsetInput') ? el('hijriOffsetInput').value : 0, 10) || 0,
          fridayMode: el('fridayModeInput') ? el('fridayModeInput').value : 'auto',
          backgroundUrl: el('bgInput') ? el('bgInput').value.trim() : '',
          slideDuration: Math.max(5, Number(el('slideDuration') ? el('slideDuration').value : 15) || 15),
          youtube: el('ytInput') ? el('ytInput').value.trim() : '',
          kasAwal: Number(el('kasAwal') ? el('kasAwal').value : 0) || 0,
          kasMasuk: Number(el('kasMasuk') ? el('kasMasuk').value : 0) || 0,
          kasKeluar: Number(el('kasKeluar') ? el('kasKeluar').value : 0) || 0,
          kasNote: el('kasNote') ? el('kasNote').value.trim() : '',
          jumatKhatib: el('jumatKhatib') ? el('jumatKhatib').value.trim() : '',
          jumatImam: el('jumatImam') ? el('jumatImam').value.trim() : '',
          jumatMuadzin: el('jumatMuadzin') ? el('jumatMuadzin').value.trim() : '',
          jumatTema: el('jumatTema') ? el('jumatTema').value.trim() : '',
          announcement: el('announcementInput') ? el('announcementInput').value : '',
          report: el('reportInput') ? el('reportInput').value : '',
          message: el('message') ? el('message').value : '',
          times: baseNames.map((_, i) => (el(`time${i}`) ? el(`time${i}`).value.trim() : '00:00')),
          iq: baseNames.map((_, i) => (el(`iq${i}`) ? el(`iq${i}`).value : '0')),
          offsets: baseNames.map((_, i) => (el(`off${i}`) ? el(`off${i}`).value : '0')),
          _updatedAt: Date.now()
        };

        cfg = updated;
        lastRemoteTs = updated._updatedAt;
        safeSet(KEY, JSON.stringify(cfg));
        await syncToLocalServer(cfg);
        applyConfigToScreen();
        if (el('saved')) {
          el('saved').textContent = 'Pengaturan berhasil disimpan dan diterapkan!';
          setTimeout(() => { if (el('saved')) el('saved').textContent = ''; }, 3500);
        }
      });
    }
  };

  const tick = () => {
    const now = new Date();
    updateHijriAndDate(now);
    updateAnalogHands(now);
    renderPrayerBar(getActiveTimes(), now);
  };

  const init = () => {
    buildAnalogDial();
    bindEvents();
    applyConfigToScreen();
    populateForm();
    tick();
    setInterval(tick, 1000);
    setInterval(pollLocalServer, 2000);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

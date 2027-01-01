// Smart Farming GPS — Single-URL HTTPS Live Web App (Leaflet + OpenStreetMap + Real HTML5 GPS)
(function () {
  const DB_KEY = 'smartfarm_live_db_v1';
  const SESSION_KEY = 'smartfarm_live_session_v1';
  const GEO = window.SF_GEO;

  const SOIL_TYPES = ['Alluvial', 'Black Cotton', 'Red Loamy', 'Clay', 'Sandy Loam', 'Laterite', 'Mixed'];
  const WATER_TYPES = ['Borewell', 'Canal Irrigation', 'Drip Irrigation', 'Rain-fed', 'River / Stream', 'Farm Pond', 'Mixed'];

  let state = {
    view: 'dashboard', // login | register | dashboard | fields | tractors | search | profile | admin
    adminTab: 'overview',
    tileMode: 'satellite',
    mapMode: 'pick', // view | pick | draw
    boundary: [],
    editingFieldId: null,
    pickedCoord: null,
    selectedFieldId: null,
    currentGps: null,
    gpsError: '',
    gpsMsg: '',
    gpsLoading: false,
    searchQuery: '',
    searchSoil: 'All',
    searchWater: 'All',
    sidebarOpen: false,
    watchId: null,
    watchingTractorId: null,
  };

  let mapInstance = null;
  let mapLayers = { street: null, satellite: null, markers: null, draw: null, gps: null };

  function loadDb() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    const seeded = JSON.parse(JSON.stringify(window.SF_SEED));
    localStorage.setItem(DB_KEY, JSON.stringify(seeded));
    return seeded;
  }

  function saveDb(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  function getCurrentUser(db) {
    const id = localStorage.getItem(SESSION_KEY);
    if (!id) return null;
    return db.users.find((u) => u.id === id && u.status === 'active') || null;
  }

  function toast(msg, type = 'success') {
    const box = document.getElementById('toastBox');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.style.background =
      type === 'error' ? '#dc2626' : type === 'info' ? '#0284c7' : '#277a24';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 900 + 100)}`;
  }

  function downloadCsv(filename, rows) {
    const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = rows.map((r) => r.map(escCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    toast(`Downloaded ${filename}`);
  }

  function destroyMap() {
    if (mapInstance) {
      mapInstance.remove();
      mapInstance = null;
      mapLayers = { street: null, satellite: null, markers: null, draw: null, gps: null };
    }
  }

  function fieldPinIcon(selected) {
    const sz = selected ? 34 : 28;
    return L.divIcon({
      className: '',
      html: `<div style="width:${sz}px;height:${sz}px;border-radius:999px 999px 999px 0;transform:rotate(-45deg);background:${selected ? '#b58134' : '#277a24'};border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;background:#fff;border-radius:50%;transform:rotate(45deg);"></div></div>`,
      iconSize: [sz, sz],
      iconAnchor: [sz / 2, sz],
      popupAnchor: [0, -sz],
    });
  }

  function tractorIcon(live) {
    return L.divIcon({
      className: '',
      html: `<div style="width:36px;height:36px;border-radius:12px;background:${live ? '#d97706' : '#7b4f23'};border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:17px;">🚜</div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });
  }

  function initMap(containerId, opts = {}) {
    const el = document.getElementById(containerId);
    if (!el) return;
    destroyMap();

    const db = loadDb();
    const map = L.map(el, { center: [12.5842, 77.0439], zoom: 11 });
    const street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' });
    const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Tiles &copy; Esri' });
    (state.tileMode === 'satellite' ? satellite : street).addTo(map);

    mapLayers = {
      street, satellite,
      markers: L.layerGroup().addTo(map),
      draw: L.layerGroup().addTo(map),
      gps: L.layerGroup().addTo(map),
    };
    mapInstance = map;

    const fieldsToShow = opts.fields || db.fields;
    const tractorsToShow = opts.tractors || [];
    const boundsPts = [];

    fieldsToShow.forEach((f) => {
      if (f.latitude == null || f.longitude == null) return;
      const isSel = String(f.id) === String(state.selectedFieldId);
      boundsPts.push([f.latitude, f.longitude]);
      if (Array.isArray(f.boundaryPoints) && f.boundaryPoints.length >= 3) {
        L.polygon(f.boundaryPoints.map((p) => [p.lat, p.lng]), {
          color: isSel ? '#b58134' : '#16a34a',
          weight: isSel ? 3 : 2,
          fillColor: isSel ? '#f59e0b' : '#22c55e',
          fillOpacity: isSel ? 0.35 : 0.22,
        }).addTo(mapLayers.markers);
      }
      const nav = GEO.navUrl(f.latitude, f.longitude, state.currentGps?.latitude, state.currentGps?.longitude);
      const marker = L.marker([f.latitude, f.longitude], { icon: fieldPinIcon(isSel) });
      marker.bindPopup(`
        <div style="min-width:205px;">
          <div style="font-size:11px;font-weight:800;color:#277a24;">${GEO.esc(f.fieldId)}</div>
          <div style="font-size:15px;font-weight:800;margin:2px 0;">${GEO.esc(f.fieldName)}</div>
          <div style="font-size:12px;color:#475569;margin-bottom:6px;">
            Farmer: <b>${GEO.esc(f.farmerName)}</b><br/>
            ${GEO.esc(f.village)}, ${GEO.esc(f.district)}<br/>
            Crop: <b>${GEO.esc(f.cropType)}</b> · ${GEO.esc(f.areaAcres)} ac<br/>
            Soil: ${GEO.esc(f.soilType)} · ${GEO.esc(f.waterAvailability)}<br/>
            GPS: <code>${GEO.fmt(f.latitude, 5)}, ${GEO.fmt(f.longitude, 5)}</code>
          </div>
          <a href="${nav}" target="_blank" rel="noopener" style="display:inline-block;background:#277a24;color:#fff;padding:5px 11px;border-radius:8px;font-size:12px;font-weight:700;text-decoration:none;">Navigate to Field ↗</a>
        </div>
      `);
      if (opts.onSelectField) marker.on('click', () => opts.onSelectField(f));
      marker.addTo(mapLayers.markers);
    });

    tractorsToShow.forEach((t) => {
      const loc = t.currentLocation;
      if (!loc || loc.latitude == null) return;
      boundsPts.push([loc.latitude, loc.longitude]);
      const dest = db.fields.find((f) => f.id === t.assignedFieldId);
      const dist = dest ? GEO.haversineKm(loc.latitude, loc.longitude, dest.latitude, dest.longitude) : null;
      const nav = dest ? GEO.navUrl(dest.latitude, dest.longitude, loc.latitude, loc.longitude) : null;
      L.marker([loc.latitude, loc.longitude], { icon: tractorIcon(t.trackingEnabled) })
        .bindPopup(`
          <div style="min-width:195px;">
            <div style="font-size:11px;font-weight:800;color:#996628;">${GEO.esc(t.status)} ${t.trackingEnabled ? '· LIVE GPS' : ''}</div>
            <div style="font-size:15px;font-weight:800;">${GEO.esc(t.tractorNumber)}</div>
            <div style="font-size:12px;color:#475569;">
              ${GEO.esc(t.brandModel)} (${GEO.esc(t.horsepower)} HP)<br/>
              Operator: <b>${GEO.esc(t.operatorName)}</b><br/>
              ${dest ? `Field: <b>${GEO.esc(dest.fieldName)}</b>` : 'Unassigned'}
              ${dist != null ? `<br/>Distance: <b>${dist} km</b>` : ''}
            </div>
            ${nav ? `<a href="${nav}" target="_blank" rel="noopener" style="display:inline-block;margin-top:6px;background:#996628;color:#fff;padding:5px 10px;border-radius:8px;font-size:12px;font-weight:700;text-decoration:none;">Open Route ↗</a>` : ''}
          </div>
        `).addTo(mapLayers.markers);

      if (dest) {
        L.polyline([[loc.latitude, loc.longitude], [dest.latitude, dest.longitude]], {
          color: '#d97706', weight: 3, dashArray: '8,8',
        }).addTo(mapLayers.markers);
      }
    });

    if (state.currentGps?.latitude != null) {
      if (state.currentGps.accuracy) {
        L.circle([state.currentGps.latitude, state.currentGps.longitude], {
          radius: Math.min(state.currentGps.accuracy, 500),
          color: '#2563eb', fillColor: '#3b82f6', fillOpacity: 0.14, weight: 1.5,
        }).addTo(mapLayers.gps);
      }
      L.marker([state.currentGps.latitude, state.currentGps.longitude], {
        icon: L.divIcon({ className: '', html: '<div class="gps-pulse-marker"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
      }).bindPopup(`<b>Your Current GPS</b><br/>${GEO.fmt(state.currentGps.latitude, 6)}, ${GEO.fmt(state.currentGps.longitude, 6)}<br/>±${state.currentGps.accuracy || '?'} m`).addTo(mapLayers.gps);
    }

    if (opts.interactive) {
      el.style.cursor = 'crosshair';
      map.on('click', (e) => {
        const pt = { lat: Math.round(e.latlng.lat * 1000000) / 1000000, lng: Math.round(e.latlng.lng * 1000000) / 1000000 };
        if (state.mapMode === 'pick') {
          state.pickedCoord = pt;
          const latInput = document.getElementById('fLat'), lngInput = document.getElementById('fLng');
          if (latInput && lngInput) { latInput.value = pt.lat; lngInput.value = pt.lng; }
          toast(`Pinned GPS: ${GEO.fmt(pt.lat, 5)}, ${GEO.fmt(pt.lng, 5)}`, 'info');
        } else if (state.mapMode === 'draw') {
          state.boundary.push(pt);
          const c = GEO.centroid(state.boundary);
          const a = GEO.polygonAreaAcres(state.boundary);
          const areaEl = document.getElementById('fArea');
          if (a > 0 && areaEl) areaEl.value = a;
          if (c && !state.pickedCoord) {
            state.pickedCoord = c;
            const latInput = document.getElementById('fLat'), lngInput = document.getElementById('fLng');
            if (latInput && lngInput) { latInput.value = c.lat; lngInput.value = c.lng; }
          }
          const badge = document.getElementById('boundaryBadge');
          if (badge) badge.textContent = state.boundary.length >= 3
            ? `Drawn: ${state.boundary.length} corners · ~${a} acres (${Math.round(GEO.polygonAreaSqM(state.boundary)).toLocaleString()} sq.m)`
            : `Boundary points: ${state.boundary.length} (need 3+)`;
        }
        drawActiveOverlay();
      });
      drawActiveOverlay();
    }

    if (opts.focus) {
      map.setView([opts.focus.lat, opts.focus.lng], opts.focus.zoom || 17);
    } else if (boundsPts.length > 0) {
      map.fitBounds(L.latLngBounds(boundsPts), { padding: [40, 40], maxZoom: 16 });
    }
    setTimeout(() => map.invalidateSize(), 120);
  }

  function drawActiveOverlay() {
    if (!mapLayers.draw) return;
    mapLayers.draw.clearLayers();
    if (state.pickedCoord) {
      L.marker([state.pickedCoord.lat, state.pickedCoord.lng], { icon: fieldPinIcon(true) })
        .bindPopup('Selected Field Pin').addTo(mapLayers.draw);
    }
    if (state.boundary.length > 0) {
      state.boundary.forEach((p, idx) => {
        L.circleMarker([p.lat, p.lng], {
          radius: 7, color: '#fff', weight: 2, fillColor: '#d97706', fillOpacity: 1,
        }).bindTooltip(`Corner ${idx + 1}`, { direction: 'top' }).addTo(mapLayers.draw);
      });
      if (state.boundary.length >= 3) {
        L.polygon(state.boundary.map((p) => [p.lat, p.lng]), { color: '#f59e0b', weight: 3, fillColor: '#fbbf24', fillOpacity: 0.3 }).addTo(mapLayers.draw);
      } else if (state.boundary.length === 2) {
        L.polyline(state.boundary.map((p) => [p.lat, p.lng]), { color: '#f59e0b', weight: 3, dashArray: '6,6' }).addTo(mapLayers.draw);
      }
    }
  }

  function toggleTileLayer() {
    state.tileMode = state.tileMode === 'satellite' ? 'street' : 'satellite';
    if (!mapInstance) return;
    if (state.tileMode === 'satellite') {
      mapInstance.removeLayer(mapLayers.street);
      mapLayers.satellite.addTo(mapInstance);
    } else {
      mapInstance.removeLayer(mapLayers.satellite);
      mapLayers.street.addTo(mapInstance);
    }
    const btn = document.getElementById('tileToggleBtn');
    if (btn) btn.textContent = state.tileMode === 'satellite' ? 'Street View' : 'Satellite View';
  }

  async function captureDeviceGps(fillForm = false) {
    state.gpsLoading = true;
    state.gpsError = '';
    state.gpsMsg = '';
    render();
    try {
      const pos = await GEO.getDeviceGPS();
      state.currentGps = pos;
      const db = loadDb();
      const user = getCurrentUser(db);
      if (user) {
        const u = db.users.find((x) => x.id === user.id);
        if (u) { u.latestGps = pos; saveDb(db); }
      }
      if (fillForm) {
        state.pickedCoord = { lat: pos.latitude, lng: pos.longitude };
      }
      state.gpsMsg = `GPS locked: ${GEO.fmt(pos.latitude, 6)}, ${GEO.fmt(pos.longitude, 6)} (±${pos.accuracy} m)`;
      toast(state.gpsMsg, 'success');
    } catch (err) {
      state.gpsError = err.message;
      toast(err.message, 'error');
    } finally {
      state.gpsLoading = false;
      render();
    }
  }

  function userFields(db, user) {
    if (user.role === 'admin') return db.fields;
    return db.fields.filter((f) => f.farmer === user.id);
  }

  function userTractors(db, user) {
    if (user.role === 'admin') return db.tractors;
    return db.tractors.filter((t) => t.owner === user.id || db.fields.find((f) => f.id === t.assignedFieldId)?.farmer === user.id);
  }

  // ---------------- VIEWS ----------------
  function renderAuth(root, isRegister) {
    root.innerHTML = `
      <div class="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-farm-900 via-farm-800 to-earth-800">
        <div class="w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden grid md:grid-cols-12">
          <div class="hidden md:flex md:col-span-5 flex-col justify-between p-8 text-white bg-gradient-to-br from-farm-800 to-farm-950">
            <div>
              <div class="flex items-center gap-3 mb-6">
                <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-farm-400 to-earth-400 flex items-center justify-center text-2xl">🌱</div>
                <div>
                  <h1 class="text-xl font-extrabold leading-tight">Smart Farming</h1>
                  <p class="text-xs font-semibold text-farm-200">GPS Field &amp; Tractor System</p>
                </div>
              </div>
              <h2 class="text-2xl font-extrabold leading-snug mb-3">Map Your Fields. Guide Your Tractors With Precision.</h2>
              <p class="text-sm text-farm-100/90">Live HTTPS hardware GPS, Satellite boundary drawing, automatic acres calculator, and one-tap tractor navigation.</p>
            </div>
            <div class="bg-white/10 rounded-2xl p-4 text-xs space-y-1.5">
              <div class="font-bold text-earth-300">Instant Demo Logins</div>
              <div><b>Farmer:</b> ramesh@smartfarm.in / password</div>
              <div><b>Admin:</b> admin@smartfarm.in / password</div>
              <div class="pt-1 text-farm-200 text-[11px]">Runs live on HTTPS with real Device GPS. Full Node/Express/MongoDB code is in <code>/backend</code>.</div>
            </div>
          </div>
          <div class="p-6 sm:p-10 md:col-span-7">
            <h3 class="text-2xl font-extrabold text-slate-900">${isRegister ? 'Farmer Registration' : 'Farmer & Admin Login'}</h3>
            <p class="text-sm text-slate-500 mt-1 mb-6">${isRegister ? 'Create your account to save multiple fields & tractors.' : 'Sign in to access your GPS fields and tractor dispatch.'}</p>
            <div id="authErr" class="hidden mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold"></div>
            ${isRegister ? `
              <form id="regForm" class="grid sm:grid-cols-2 gap-3">
                <div class="sm:col-span-2"><label class="block text-xs font-bold mb-1">Full Name *</label><input id="rName" class="input-farm" required placeholder="e.g. Ramesh Gowda"/></div>
                <div><label class="block text-xs font-bold mb-1">Mobile *</label><input id="rMobile" class="input-farm" required placeholder="+91 98450 00000"/></div>
                <div><label class="block text-xs font-bold mb-1">Email *</label><input id="rEmail" type="email" class="input-farm" required placeholder="farmer@example.com"/></div>
                <div><label class="block text-xs font-bold mb-1">Village</label><input id="rVillage" class="input-farm" placeholder="Maddur"/></div>
                <div><label class="block text-xs font-bold mb-1">District</label><input id="rDistrict" class="input-farm" placeholder="Mandya"/></div>
                <div class="sm:col-span-2"><label class="block text-xs font-bold mb-1">Password *</label><input id="rPass" type="password" class="input-farm" minlength="6" required placeholder="Min 6 characters"/></div>
                <div class="sm:col-span-2 mt-2"><button type="submit" class="btn-farm w-full py-3 text-base">Create Farmer Account</button></div>
              </form>
              <p class="text-center text-sm text-slate-600 mt-5">Already registered? <button id="goLogin" class="font-bold text-farm-700 hover:underline">Sign In</button></p>
            ` : `
              <form id="loginForm" class="space-y-4">
                <div><label class="block text-xs font-bold mb-1">Email Address</label><input id="lEmail" type="email" class="input-farm" required value="ramesh@smartfarm.in"/></div>
                <div><label class="block text-xs font-bold mb-1">Password</label><input id="lPass" type="password" class="input-farm" required value="password"/></div>
                <button type="submit" class="btn-farm w-full py-3.5 text-base">Sign In to Portal</button>
              </form>
              <div class="flex gap-2 mt-3">
                <button type="button" id="fillFarmer" class="flex-1 rounded-xl border border-farm-200 bg-farm-50 py-2 text-xs font-bold text-farm-800 hover:bg-farm-100">Use Demo Farmer</button>
                <button type="button" id="fillAdmin" class="flex-1 rounded-xl border border-earth-200 bg-earth-50 py-2 text-xs font-bold text-earth-800 hover:bg-earth-100">Use Demo Admin</button>
              </div>
              <p class="text-center text-sm text-slate-600 mt-5">New farmer? <button id="goReg" class="font-bold text-farm-700 hover:underline">Register free account</button></p>
            `}
          </div>
        </div>
      </div>`;

    if (isRegister) {
      document.getElementById('goLogin').onclick = () => { state.view = 'login'; render(); };
      document.getElementById('regForm').onsubmit = (e) => {
        e.preventDefault();
        const db = loadDb();
        const email = document.getElementById('rEmail').value.trim().toLowerCase();
        const err = document.getElementById('authErr');
        if (db.users.some((u) => u.email === email)) {
          err.textContent = 'An account with this email already exists.';
          err.classList.remove('hidden'); return;
        }
        const user = {
          id: uid('u'), name: document.getElementById('rName').value.trim(),
          mobile: document.getElementById('rMobile').value.trim(), email,
          password: document.getElementById('rPass').value, role: 'farmer',
          village: document.getElementById('rVillage').value.trim(),
          district: document.getElementById('rDistrict').value.trim(),
          state: 'Karnataka', status: 'active', latestGps: null,
        };
        db.users.push(user); saveDb(db);
        localStorage.setItem(SESSION_KEY, user.id);
        toast('Farmer account created! Welcome.');
        state.view = 'dashboard'; render();
      };
    } else {
      document.getElementById('goReg').onclick = () => { state.view = 'register'; render(); };
      document.getElementById('fillFarmer').onclick = () => {
        document.getElementById('lEmail').value = 'ramesh@smartfarm.in';
        document.getElementById('lPass').value = 'password';
      };
      document.getElementById('fillAdmin').onclick = () => {
        document.getElementById('lEmail').value = 'admin@smartfarm.in';
        document.getElementById('lPass').value = 'password';
      };
      document.getElementById('loginForm').onsubmit = (e) => {
        e.preventDefault();
        const db = loadDb();
        const email = document.getElementById('lEmail').value.trim().toLowerCase();
        const pass = document.getElementById('lPass').value;
        const user = db.users.find((u) => u.email === email && u.password === pass);
        const err = document.getElementById('authErr');
        if (!user) { err.textContent = 'Invalid email or password.'; err.classList.remove('hidden'); return; }
        if (user.status !== 'active') { err.textContent = 'Account is blocked by admin.'; err.classList.remove('hidden'); return; }
        localStorage.setItem(SESSION_KEY, user.id);
        state.currentGps = user.latestGps || null;
        state.view = user.role === 'admin' ? 'admin' : 'dashboard';
        toast(`Welcome back, ${user.name}!`);
        render();
      };
    }
  }

  function mapControlsHtml() {
    return `
      <div class="flex gap-2">
        <button id="tileToggleBtn" type="button" class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-farm-50">
          ${state.tileMode === 'satellite' ? 'Street View' : 'Satellite View'}
        </button>
      </div>`;
  }

  function renderApp() {
    const root = document.getElementById('appRoot');
    const db = loadDb();
    const user = getCurrentUser(db);

    if (!user) {
      renderAuth(root, state.view === 'register');
      return;
    }

    if (!state.currentGps && user.latestGps) state.currentGps = user.latestGps;

    const myFields = userFields(db, user);
    const myTractors = userTractors(db, user);
    const totalAcres = myFields.reduce((s, f) => s + Number(f.areaAcres || 0), 0);

    const nav = [
      { id: 'dashboard', label: 'Dashboard', icon: '🏡' },
      { id: 'fields', label: 'My Fields & GPS', icon: '📍' },
      { id: 'tractors', label: 'Tractors & Tracking', icon: '🚜' },
      { id: 'search', label: 'Find Field', icon: '🔍' },
      { id: 'profile', label: 'My Profile', icon: '👤' },
    ];
    if (user.role === 'admin') nav.push({ id: 'admin', label: 'Admin Panel', icon: '🛡️' });

    let bodyHtml = '';

    // DASHBOARD
    if (state.view === 'dashboard') {
      bodyHtml = `
        <div class="space-y-6">
          <section class="rounded-3xl bg-gradient-to-r from-farm-900 via-farm-700 to-earth-700 p-6 sm:p-8 text-white shadow-lg">
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div class="text-xs font-bold uppercase tracking-widest text-farm-200">Farmer Dashboard</div>
                <h1 class="text-2xl sm:text-3xl font-extrabold mt-1">Welcome, ${GEO.esc(user.name)}!</h1>
                <p class="text-sm text-farm-100 mt-1 max-w-2xl">Capture live device GPS, draw land boundaries in acres, and send exact navigation routes to tractor operators.</p>
              </div>
              <div class="flex flex-col sm:flex-row gap-2.5">
                <button id="heroGpsBtn" class="bg-white text-farm-900 font-extrabold px-6 py-4 rounded-2xl shadow-lg hover:bg-earth-100 transition text-sm sm:text-base">
                  ${state.gpsLoading ? '⏳ Getting GPS...' : '📡 Get My Field Location'}
                </button>
                <button data-nav="fields" class="border-2 border-white/40 bg-white/10 text-white font-bold px-5 py-4 rounded-2xl hover:bg-white/20 transition text-sm">
                  + Save Field
                </button>
              </div>
            </div>
          </section>

          ${state.gpsError ? `<div class="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800">⚠️ ${GEO.esc(state.gpsError)}</div>` : ''}
          ${state.gpsMsg ? `<div class="rounded-2xl border border-farm-300 bg-farm-100 p-4 text-sm font-bold text-farm-900 flex flex-wrap justify-between items-center gap-2"><span>✅ ${GEO.esc(state.gpsMsg)}</span><button data-nav="fields" class="btn-farm py-1.5 text-xs">Save as Field →</button></div>` : ''}

          <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="card-farm p-5"><div class="text-xs font-bold uppercase text-slate-500">Registered Fields</div><div class="text-3xl font-extrabold text-farm-800 mt-1">${myFields.length}</div></div>
            <div class="card-farm p-5"><div class="text-xs font-bold uppercase text-slate-500">Total Land Area</div><div class="text-3xl font-extrabold text-earth-700 mt-1">${totalAcres.toFixed(1)} <span class="text-sm">ac</span></div></div>
            <div class="card-farm p-5"><div class="text-xs font-bold uppercase text-slate-500">Tractors</div><div class="text-3xl font-extrabold text-slate-900 mt-1">${myTractors.length}</div></div>
            <div class="card-farm p-5"><div class="text-xs font-bold uppercase text-slate-500">Latest GPS</div><div class="font-mono text-xs font-extrabold text-blue-700 mt-2">${state.currentGps ? `${GEO.fmt(state.currentGps.latitude, 5)}, ${GEO.fmt(state.currentGps.longitude, 5)}` : 'Tap Get GPS'}</div></div>
          </div>

          <section class="card-farm p-4">
            <div class="flex justify-between items-center mb-3 flex-wrap gap-2">
              <h2 class="font-extrabold text-lg">Interactive GPS Map (Fields &amp; Tractors)</h2>
              ${mapControlsHtml()}
            </div>
            <div id="dashMap" class="rounded-2xl overflow-hidden border border-farm-200" style="height:430px;"></div>
          </section>

          <section class="card-farm p-5 overflow-x-auto">
            <h2 class="font-extrabold text-lg mb-3">Saved Field Locations (${myFields.length})</h2>
            <table class="w-full min-w-[650px] text-left text-sm">
              <thead><tr class="border-b text-xs uppercase text-slate-500"><th class="pb-2">Field</th><th class="pb-2">Village</th><th class="pb-2">Crop / Soil</th><th class="pb-2">Area</th><th class="pb-2">GPS</th><th class="pb-2 text-right">Navigate</th></tr></thead>
              <tbody class="divide-y">
                ${myFields.map((f) => `
                  <tr>
                    <td class="py-2.5"><div class="text-[11px] font-extrabold text-farm-700">${GEO.esc(f.fieldId)}</div><b>${GEO.esc(f.fieldName)}</b></td>
                    <td class="py-2.5">${GEO.esc(f.village)}, ${GEO.esc(f.district)}</td>
                    <td class="py-2.5"><span class="rounded-full bg-farm-100 text-farm-800 px-2 py-0.5 text-xs font-bold">${GEO.esc(f.cropType)}</span><div class="text-xs text-slate-500">${GEO.esc(f.soilType)}</div></td>
                    <td class="py-2.5 font-bold text-earth-700">${f.areaAcres} ac</td>
                    <td class="py-2.5 font-mono text-xs text-blue-700">${GEO.fmt(f.latitude, 5)}, ${GEO.fmt(f.longitude, 5)}</td>
                    <td class="py-2.5 text-right"><a href="${GEO.navUrl(f.latitude, f.longitude, state.currentGps?.latitude, state.currentGps?.longitude)}" target="_blank" rel="noopener" class="btn-earth py-1.5 px-3 text-xs">Navigate ↗</a></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </section>
        </div>`;
    }

    // FIELDS & BOUNDARY DRAWING
    else if (state.view === 'fields') {
      const editField = state.editingFieldId ? db.fields.find((x) => x.id === state.editingFieldId) : null;
      const latVal = state.pickedCoord?.lat ?? editField?.latitude ?? state.currentGps?.latitude ?? '';
      const lngVal = state.pickedCoord?.lng ?? editField?.longitude ?? state.currentGps?.longitude ?? '';
      const bAcres = GEO.polygonAreaAcres(state.boundary);
      bodyHtml = `
        <div class="space-y-6">
          <div class="flex flex-wrap justify-between items-center gap-3">
            <div><h1 class="text-2xl font-extrabold">Agricultural Field Management &amp; GPS</h1><p class="text-sm text-slate-500">Capture GPS, draw boundaries in acres, and save field plots.</p></div>
            <button id="fieldGpsBtn" class="btn-farm py-3 px-5">${state.gpsLoading ? '⏳ Locating...' : '📡 Get My Field Location'}</button>
          </div>
          ${state.gpsError ? `<div class="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">⚠️ ${GEO.esc(state.gpsError)}</div>` : ''}
          <div class="grid xl:grid-cols-12 gap-6">
            <form id="fieldForm" class="card-farm p-5 space-y-3 xl:col-span-5">
              <div class="flex justify-between items-center"><h2 class="font-extrabold text-lg">${editField ? 'Edit Field' : 'Register New Field'}</h2>${editField ? '<button type="button" id="cancelEditBtn" class="text-xs font-bold text-red-600">Cancel</button>' : ''}</div>
              <div class="grid sm:grid-cols-2 gap-3">
                <div><label class="text-xs font-bold">Farmer Name *</label><input id="fFarmer" class="input-farm" required value="${GEO.esc(editField?.farmerName || user.name)}"/></div>
                <div><label class="text-xs font-bold">Field ID</label><input id="fCode" class="input-farm uppercase" placeholder="FLD-101" value="${GEO.esc(editField?.fieldId || '')}"/></div>
                <div class="sm:col-span-2"><label class="text-xs font-bold">Field Name *</label><input id="fName" class="input-farm" required placeholder="East Canal Plot" value="${GEO.esc(editField?.fieldName || '')}"/></div>
                <div><label class="text-xs font-bold">Village *</label><input id="fVillage" class="input-farm" required value="${GEO.esc(editField?.village || user.village || '')}"/></div>
                <div><label class="text-xs font-bold">District *</label><input id="fDistrict" class="input-farm" required value="${GEO.esc(editField?.district || user.district || '')}"/></div>
                <div><label class="text-xs font-bold">Crop Type *</label><input id="fCrop" class="input-farm" required placeholder="Sugarcane, Paddy..." value="${GEO.esc(editField?.cropType || '')}"/></div>
                <div><label class="text-xs font-bold">Land Area (Acres) *</label><input id="fArea" type="number" step="0.01" min="0.01" class="input-farm" required value="${editField?.areaAcres || bAcres || ''}"/></div>
                <div><label class="text-xs font-bold">Soil Type</label><select id="fSoil" class="input-farm">${SOIL_TYPES.map((s) => `<option ${editField?.soilType === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
                <div><label class="text-xs font-bold">Water Availability</label><select id="fWater" class="input-farm">${WATER_TYPES.map((w) => `<option ${editField?.waterAvailability === w ? 'selected' : ''}>${w}</option>`).join('')}</select></div>
                <div><label class="text-xs font-bold">Latitude *</label><input id="fLat" type="number" step="0.000001" class="input-farm font-mono" required value="${latVal}"/></div>
                <div><label class="text-xs font-bold">Longitude *</label><input id="fLng" type="number" step="0.000001" class="input-farm font-mono" required value="${lngVal}"/></div>
                <div class="sm:col-span-2"><label class="text-xs font-bold">Access Notes</label><textarea id="fNotes" rows="2" class="input-farm">${GEO.esc(editField?.notes || '')}</textarea></div>
              </div>
              <div id="boundaryBadge" class="rounded-xl bg-earth-50 border border-earth-200 px-3 py-2 text-xs font-bold text-earth-800">
                ${state.boundary.length >= 3 ? `Drawn: ${state.boundary.length} corners · ~${bAcres} acres` : `Boundary points: ${state.boundary.length} (switch to Draw Boundary mode)`}
              </div>
              <button type="submit" class="btn-farm w-full py-3">💾 ${editField ? 'Update Field' : 'Confirm & Save Field'}</button>
            </form>

            <div class="card-farm p-4 xl:col-span-7 space-y-3">
              <div class="flex flex-wrap justify-between gap-2 items-center">
                <div class="flex flex-wrap gap-2">
                  <button type="button" id="modePick" class="px-3 py-1.5 rounded-lg text-xs font-bold ${state.mapMode === 'pick' ? 'bg-farm-600 text-white' : 'border bg-white'}">📍 Set Pin</button>
                  <button type="button" id="modeDraw" class="px-3 py-1.5 rounded-lg text-xs font-bold ${state.mapMode === 'draw' ? 'bg-earth-600 text-white' : 'border bg-white'}">⬠ Draw Boundary</button>
                  <button type="button" id="addGpsCorner" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">+ GPS Corner</button>
                  <button type="button" id="clearBoundary" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 text-red-700 border border-red-200">Clear</button>
                </div>
                ${mapControlsHtml()}
              </div>
              <div id="fieldsMap" class="rounded-2xl overflow-hidden border border-farm-200" style="height:490px;"></div>
            </div>
          </div>

          <div class="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            ${myFields.map((f) => `
              <div class="card-farm p-5 flex flex-col justify-between">
                <div>
                  <div class="flex justify-between items-start"><span class="rounded-full bg-farm-100 text-farm-800 px-2.5 py-0.5 text-[11px] font-extrabold">${GEO.esc(f.fieldId)}</span><span class="rounded-lg bg-earth-100 text-earth-800 px-2 py-0.5 text-xs font-bold">${f.areaAcres} ac</span></div>
                  <h3 class="font-extrabold text-lg mt-1.5">${GEO.esc(f.fieldName)}</h3>
                  <p class="text-xs text-slate-600">${GEO.esc(f.village)}, ${GEO.esc(f.district)} · ${GEO.esc(f.cropType)} · ${GEO.esc(f.soilType)}</p>
                  <div class="font-mono text-xs text-blue-700 mt-2">${GEO.fmt(f.latitude, 6)}, ${GEO.fmt(f.longitude, 6)}</div>
                </div>
                <div class="flex gap-2 mt-4 pt-3 border-t">
                  <a href="${GEO.navUrl(f.latitude, f.longitude, state.currentGps?.latitude, state.currentGps?.longitude)}" target="_blank" rel="noopener" class="btn-farm flex-1 py-1.5 text-xs">Navigate ↗</a>
                  <button data-edit-field="${f.id}" class="btn-outline py-1.5 px-3 text-xs">Edit</button>
                  <button data-del-field="${f.id}" class="rounded-xl border border-red-200 bg-red-50 text-red-700 px-3 py-1.5 text-xs font-bold">Del</button>
                </div>
              </div>`).join('')}
          </div>
        </div>`;
    }

    // TRACTORS
    else if (state.view === 'tractors') {
      bodyHtml = `
        <div class="space-y-6">
          <div><h1 class="text-2xl font-extrabold">Tractor Management &amp; Live GPS Tracking</h1><p class="text-sm text-slate-500">Assign tractors to fields, navigate operators, and broadcast live GPS positions.</p></div>
          <div class="card-farm p-4">
            <div class="flex justify-between items-center mb-2"><span class="font-bold text-sm">Fleet &amp; Field Destination Map</span>${mapControlsHtml()}</div>
            <div id="tractorsMap" class="rounded-2xl overflow-hidden border border-farm-200" style="height:390px;"></div>
          </div>
          <div class="grid xl:grid-cols-12 gap-6">
            <form id="tractorForm" class="card-farm p-5 space-y-3 h-fit xl:col-span-4">
              <h2 class="font-extrabold text-lg">+ Register Tractor</h2>
              <input id="tNum" class="input-farm uppercase" placeholder="Tractor No (KA-11-TR-9988)" required />
              <div class="grid grid-cols-3 gap-2">
                <input id="tModel" class="input-farm col-span-2" placeholder="Mahindra 575 DI" required />
                <input id="tHp" type="number" class="input-farm" value="45" />
              </div>
              <input id="tOp" class="input-farm" placeholder="Operator Name" required />
              <input id="tPhone" class="input-farm" placeholder="Operator Phone" required />
              <select id="tField" class="input-farm"><option value="">— Unassigned —</option>${db.fields.map((f) => `<option value="${f.id}">${GEO.esc(f.fieldId)} · ${GEO.esc(f.fieldName)}</option>`).join('')}</select>
              <button type="submit" class="btn-farm w-full">Register Tractor</button>
            </form>
            <div class="space-y-4 xl:col-span-8">
              ${myTractors.map((t) => {
                const dest = db.fields.find((f) => f.id === t.assignedFieldId);
                const dist = dest && t.currentLocation ? GEO.haversineKm(t.currentLocation.latitude, t.currentLocation.longitude, dest.latitude, dest.longitude) : null;
                return `
                <div class="card-farm p-5">
                  <div class="flex flex-wrap justify-between gap-2 items-start">
                    <div>
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-xl">🚜</span>
                        <h3 class="font-extrabold text-lg">${GEO.esc(t.tractorNumber)}</h3>
                        <span class="rounded-full bg-earth-100 text-earth-800 px-2.5 py-0.5 text-xs font-bold">${GEO.esc(t.status)}</span>
                        ${t.trackingEnabled ? '<span class="rounded-full bg-red-100 text-red-700 px-2 py-0.5 text-[11px] font-extrabold">● LIVE GPS</span>' : ''}
                      </div>
                      <p class="text-xs text-slate-600">${GEO.esc(t.brandModel)} (${t.horsepower} HP) · Operator: <b>${GEO.esc(t.operatorName)}</b> (${GEO.esc(t.operatorPhone)})</p>
                    </div>
                    <button data-del-tractor="${t.id}" class="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-bold text-red-600">Delete</button>
                  </div>
                  <div class="grid sm:grid-cols-2 gap-3 mt-3 p-3 rounded-xl bg-farm-50">
                    <div>
                      <label class="text-[11px] font-bold text-slate-600 block mb-1">Assign Field Destination</label>
                      <select data-assign-tractor="${t.id}" class="input-farm py-1.5 text-xs">
                        <option value="">Unassigned (Available)</option>
                        ${db.fields.map((f) => `<option value="${f.id}" ${t.assignedFieldId === f.id ? 'selected' : ''}>${GEO.esc(f.fieldId)} · ${GEO.esc(f.fieldName)}</option>`).join('')}
                      </select>
                    </div>
                    <div class="text-xs">
                      <div class="font-bold text-slate-600">Target GPS</div>
                      ${dest ? `<div class="font-mono text-farm-800 font-bold mt-1">${GEO.fmt(dest.latitude, 5)}, ${GEO.fmt(dest.longitude, 5)}</div><div class="text-slate-500">${dist != null ? `${dist} km away · ` : ''}${dest.village}</div>` : '<div class="text-slate-400 mt-1">None assigned</div>'}
                    </div>
                  </div>
                  <div class="flex flex-wrap gap-2 mt-3">
                    ${state.watchingTractorId === t.id || t.trackingEnabled
                      ? `<button data-stop-track="${t.id}" class="rounded-xl bg-red-600 text-white px-4 py-2 text-xs font-bold">⏹ Stop Live GPS</button>`
                      : `<button data-start-track="${t.id}" class="rounded-xl bg-blue-600 text-white px-4 py-2 text-xs font-bold">📡 Enable Live GPS</button>`}
                    ${dest ? `<a href="${GEO.navUrl(dest.latitude, dest.longitude, t.currentLocation?.latitude, t.currentLocation?.longitude)}" target="_blank" rel="noopener" class="btn-earth py-2 text-xs">🧭 Navigate to Field ↗</a>` : ''}
                  </div>
                </div>`;
              }).join('')}
            </div>
          </div>
        </div>`;
    }

    // SEARCH
    else if (state.view === 'search') {
      const q = state.searchQuery.trim().toLowerCase();
      const filtered = db.fields.filter((f) => {
        const matchQ = !q || [f.farmerName, f.village, f.district, f.fieldId, f.fieldName, f.cropType].join(' ').toLowerCase().includes(q);
        const matchS = state.searchSoil === 'All' || f.soilType === state.searchSoil;
        const matchW = state.searchWater === 'All' || f.waterAvailability === state.searchWater;
        return matchQ && matchS && matchW;
      });
      bodyHtml = `
        <div class="space-y-6">
          <div><h1 class="text-2xl font-extrabold">Find Agricultural Field</h1><p class="text-sm text-slate-500">Search by farmer name, village, district, crop, or Field ID.</p></div>
          <div class="card-farm p-4 grid md:grid-cols-12 gap-3">
            <input id="sQuery" class="input-farm md:col-span-6" placeholder="Search farmer, village, or Field ID (e.g. FLD-MND-101)..." value="${GEO.esc(state.searchQuery)}" />
            <select id="sSoil" class="input-farm md:col-span-3"><option value="All">All Soil Types</option>${SOIL_TYPES.map((s) => `<option ${state.searchSoil === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
            <select id="sWater" class="input-farm md:col-span-3"><option value="All">All Water Sources</option>${WATER_TYPES.map((w) => `<option ${state.searchWater === w ? 'selected' : ''}>${w}</option>`).join('')}</select>
          </div>
          <div class="grid xl:grid-cols-12 gap-6">
            <div class="space-y-2.5 xl:col-span-5 max-h-[520px] overflow-y-auto">
              ${filtered.length ? filtered.map((f) => `
                <div data-pick-search="${f.id}" class="cursor-pointer card-farm p-4 ${state.selectedFieldId === f.id ? 'border-farm-600 bg-farm-50' : ''}">
                  <div class="flex justify-between"><div><div class="text-[11px] font-extrabold text-farm-700">${GEO.esc(f.fieldId)}</div><div class="font-extrabold">${GEO.esc(f.fieldName)}</div><div class="text-xs text-slate-600">${GEO.esc(f.farmerName)} · ${GEO.esc(f.village)}, ${GEO.esc(f.district)}</div></div><span class="text-xs font-bold bg-earth-100 text-earth-800 px-2 py-0.5 rounded-lg h-fit">${f.areaAcres} ac</span></div>
                  <div class="flex justify-between items-center mt-2 text-xs">
                    <span class="font-mono text-blue-700">${GEO.fmt(f.latitude, 5)}, ${GEO.fmt(f.longitude, 5)}</span>
                    <a href="${GEO.navUrl(f.latitude, f.longitude)}" target="_blank" rel="noopener" class="font-bold text-farm-700 hover:underline">Navigate ↗</a>
                  </div>
                </div>`).join('') : '<div class="card-farm p-8 text-center text-sm text-slate-500">No matching fields.</div>'}
            </div>
            <div class="xl:col-span-7 card-farm p-4">
              <div class="flex justify-between items-center mb-2"><span class="text-sm font-bold">${filtered.length} field(s) found</span>${mapControlsHtml()}</div>
              <div id="searchMap" class="rounded-2xl overflow-hidden border border-farm-200" style="height:460px;"></div>
            </div>
          </div>
        </div>`;
    }

    // PROFILE
    else if (state.view === 'profile') {
      bodyHtml = `
        <div class="max-w-2xl mx-auto card-farm p-6 sm:p-8">
          <h1 class="text-2xl font-extrabold mb-1">Farmer Profile</h1>
          <p class="text-sm text-slate-500 mb-5">${GEO.esc(user.email)} · <b class="uppercase text-farm-700">${GEO.esc(user.role)}</b></p>
          <form id="profForm" class="grid sm:grid-cols-2 gap-4">
            <div class="sm:col-span-2"><label class="text-xs font-bold">Full Name</label><input id="pName" class="input-farm" required value="${GEO.esc(user.name)}"/></div>
            <div><label class="text-xs font-bold">Mobile</label><input id="pMobile" class="input-farm" required value="${GEO.esc(user.mobile)}"/></div>
            <div><label class="text-xs font-bold">Village</label><input id="pVillage" class="input-farm" value="${GEO.esc(user.village || '')}"/></div>
            <div><label class="text-xs font-bold">District</label><input id="pDistrict" class="input-farm" value="${GEO.esc(user.district || '')}"/></div>
            <div><label class="text-xs font-bold">State</label><input id="pState" class="input-farm" value="${GEO.esc(user.state || 'Karnataka')}"/></div>
            <div class="sm:col-span-2"><button type="submit" class="btn-farm w-full">Save Profile Changes</button></div>
          </form>
        </div>`;
    }

    // ADMIN
    else if (state.view === 'admin' && user.role === 'admin') {
      const farmers = db.users.filter((u) => u.role === 'farmer');
      const allAcres = db.fields.reduce((s, f) => s + Number(f.areaAcres || 0), 0);
      bodyHtml = `
        <div class="space-y-6">
          <div><h1 class="text-2xl font-extrabold">🛡️ Administrator Dashboard</h1><p class="text-sm text-slate-500">Manage farmers, fields, tractors &amp; export CSV reports.</p></div>
          <div class="flex flex-wrap gap-2">
            ${['overview', 'farmers', 'fields', 'tractors', 'reports'].map((t) => `<button data-admtab="${t}" class="px-4 py-2 rounded-xl text-sm font-bold capitalize ${state.adminTab === t ? 'bg-farm-700 text-white' : 'border bg-white text-slate-700'}">${t}</button>`).join('')}
          </div>
          ${state.adminTab === 'overview' ? `
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div class="card-farm p-5"><div class="text-xs font-bold uppercase text-slate-500">Farmers</div><div class="text-3xl font-extrabold text-farm-800">${farmers.length}</div></div>
              <div class="card-farm p-5"><div class="text-xs font-bold uppercase text-slate-500">Fields</div><div class="text-3xl font-extrabold">${db.fields.length}</div></div>
              <div class="card-farm p-5"><div class="text-xs font-bold uppercase text-slate-500">Mapped Acres</div><div class="text-3xl font-extrabold text-earth-700">${allAcres.toFixed(1)}</div></div>
              <div class="card-farm p-5"><div class="text-xs font-bold uppercase text-slate-500">Tractors</div><div class="text-3xl font-extrabold text-amber-700">${db.tractors.length}</div></div>
            </div>
            <div class="card-farm p-4"><div class="flex justify-between items-center mb-2"><span class="font-bold text-sm">All Registered Fields &amp; Tractors</span>${mapControlsHtml()}</div><div id="adminMap" class="rounded-2xl overflow-hidden border border-farm-200" style="height:420px;"></div></div>
          ` : state.adminTab === 'farmers' ? `
            <div class="card-farm p-5 overflow-x-auto"><table class="w-full min-w-[600px] text-left text-sm"><thead><tr class="border-b text-xs uppercase text-slate-500"><th class="pb-2">Name</th><th class="pb-2">Email / Phone</th><th class="pb-2">Location</th><th class="pb-2">Status</th><th class="pb-2 text-right">Action</th></tr></thead><tbody class="divide-y">${db.users.map((u) => `<tr><td class="py-2.5 font-bold">${GEO.esc(u.name)} <span class="text-[10px] uppercase text-farm-700">(${u.role})</span></td><td class="py-2.5 text-xs">${GEO.esc(u.email)}<br/>${GEO.esc(u.mobile)}</td><td class="py-2.5">${GEO.esc(u.village)}, ${GEO.esc(u.district)}</td><td class="py-2.5"><span class="px-2 py-0.5 rounded-full text-xs font-bold ${u.status === 'active' ? 'bg-farm-100 text-farm-800' : 'bg-red-100 text-red-700'}">${u.status}</span></td><td class="py-2.5 text-right">${u.id !== user.id ? `<button data-toggle-user="${u.id}" class="btn-outline py-1 px-2.5 text-xs">${u.status === 'active' ? 'Block' : 'Activate'}</button>` : '—'}</td></tr>`).join('')}</tbody></table></div>
          ` : state.adminTab === 'fields' ? `
            <div class="card-farm p-5 overflow-x-auto"><table class="w-full min-w-[650px] text-left text-sm"><thead><tr class="border-b text-xs uppercase text-slate-500"><th class="pb-2">Field</th><th class="pb-2">Farmer</th><th class="pb-2">Crop / Acres</th><th class="pb-2">GPS</th><th class="pb-2 text-right">Action</th></tr></thead><tbody class="divide-y">${db.fields.map((f) => `<tr><td class="py-2.5"><b>${GEO.esc(f.fieldId)}</b><br/>${GEO.esc(f.fieldName)}</td><td class="py-2.5">${GEO.esc(f.farmerName)}</td><td class="py-2.5">${GEO.esc(f.cropType)} · ${f.areaAcres} ac</td><td class="py-2.5 font-mono text-xs text-blue-700">${GEO.fmt(f.latitude, 5)}, ${GEO.fmt(f.longitude, 5)}</td><td class="py-2.5 text-right"><button data-del-field="${f.id}" class="text-xs font-bold text-red-600 border border-red-200 px-2.5 py-1 rounded-lg">Delete</button></td></tr>`).join('')}</tbody></table></div>
          ` : state.adminTab === 'tractors' ? `
            <div class="card-farm p-5 overflow-x-auto"><table class="w-full min-w-[600px] text-left text-sm"><thead><tr class="border-b text-xs uppercase text-slate-500"><th class="pb-2">Tractor</th><th class="pb-2">Operator</th><th class="pb-2">Status</th><th class="pb-2 text-right">Action</th></tr></thead><tbody class="divide-y">${db.tractors.map((t) => `<tr><td class="py-2.5"><b>${GEO.esc(t.tractorNumber)}</b><br/><span class="text-xs text-slate-500">${GEO.esc(t.brandModel)}</span></td><td class="py-2.5 text-xs">${GEO.esc(t.operatorName)} · ${GEO.esc(t.operatorPhone)}</td><td class="py-2.5"><span class="rounded-full bg-earth-100 text-earth-800 px-2.5 py-0.5 text-xs font-bold">${GEO.esc(t.status)}</span></td><td class="py-2.5 text-right"><button data-del-tractor="${t.id}" class="text-xs font-bold text-red-600 border border-red-200 px-2.5 py-1 rounded-lg">Delete</button></td></tr>`).join('')}</tbody></table></div>
          ` : `
            <div class="grid md:grid-cols-3 gap-4">
              <div class="card-farm p-6"><h3 class="font-extrabold text-lg">Fields CSV Report</h3><p class="text-xs text-slate-600 mt-1 mb-4">All field IDs, farmers, acres, soil, crop &amp; GPS coordinates.</p><button id="expFields" class="btn-farm w-full">⬇ Download Fields CSV</button></div>
              <div class="card-farm p-6"><h3 class="font-extrabold text-lg">Tractors CSV Report</h3><p class="text-xs text-slate-600 mt-1 mb-4">Tractor numbers, operators, status &amp; assigned field GPS.</p><button id="expTractors" class="btn-farm w-full">⬇ Download Tractors CSV</button></div>
              <div class="card-farm p-6"><h3 class="font-extrabold text-lg">Farmers CSV Report</h3><p class="text-xs text-slate-600 mt-1 mb-4">Farmer accounts, contacts, village &amp; latest GPS.</p><button id="expFarmers" class="btn-farm w-full">⬇ Download Farmers CSV</button></div>
            </div>
          `}
        </div>`;
    }

    root.innerHTML = `
      <div class="flex min-h-screen">
        ${state.sidebarOpen ? '<div id="mobBackdrop" class="fixed inset-0 bg-black/40 z-30 lg:hidden"></div>' : ''}
        <aside class="fixed inset-y-0 left-0 z-40 w-72 flex flex-col bg-gradient-to-b from-farm-900 via-farm-800 to-farm-900 text-white shadow-xl transition-transform lg:static lg:translate-x-0 ${state.sidebarOpen ? 'translate-x-0' : '-translate-x-full'}">
          <div class="p-5 border-b border-white/15 flex items-center gap-3">
            <div class="w-11 h-11 rounded-2xl bg-gradient-to-br from-farm-400 to-earth-400 flex items-center justify-center text-xl">🌱</div>
            <div><div class="font-extrabold text-lg leading-tight">Smart Farming</div><div class="text-[11px] font-bold uppercase text-farm-200">GPS Field &amp; Tractor</div></div>
          </div>
          <nav class="flex-1 p-3 space-y-1.5">
            ${nav.map((n) => `<button data-nav="${n.id}" class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-left transition ${state.view === n.id ? 'bg-white text-farm-900 shadow' : 'text-farm-100 hover:bg-white/10'}"><span>${n.icon}</span><span>${n.label}</span></button>`).join('')}
          </nav>
          <div class="p-4 border-t border-white/15 space-y-2">
            <div class="bg-white/10 rounded-xl p-3 text-xs"><div class="font-bold">${GEO.esc(user.name)}</div><div class="text-farm-200 capitalize">${user.role} · ${GEO.esc(user.village || 'Farm')}</div></div>
            <button id="logoutBtn" class="w-full rounded-xl bg-white/10 hover:bg-red-600 py-2.5 text-sm font-bold transition">Sign Out</button>
          </div>
        </aside>
        <div class="flex-1 flex flex-col min-w-0">
          <header class="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-farm-200 px-4 lg:px-8 py-3 flex justify-between items-center">
            <div class="flex items-center gap-3">
              <button id="menuBtn" class="lg:hidden rounded-xl border px-3 py-1.5 font-bold text-farm-800">☰</button>
              <span class="hidden sm:inline text-sm font-bold text-farm-800">GPS-Based Field Location &amp; Tractor Dispatch Portal</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="hidden md:inline-block rounded-full bg-farm-100 text-farm-800 text-xs font-bold px-3 py-1">Live HTTPS GPS App · Source: /backend + /frontend</span>
              <button data-nav="fields" class="btn-farm py-2 px-3 text-xs">+ Add Field</button>
            </div>
          </header>
          <main class="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">${bodyHtml}</main>
          <footer class="border-t border-farm-200 bg-white px-4 py-3 text-center text-xs text-slate-500">
            Smart Farming — GPS-Based Field Location &amp; Tractor Management System · Leaflet + OpenStreetMap + Real HTML5 Geolocation API
          </footer>
        </div>
      </div>`;

    bindEvents(db, user);
  }

  function bindEvents(db, user) {
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.onclick = () => {
        state.view = el.dataset.nav;
        state.sidebarOpen = false;
        state.gpsError = '';
        render();
      };
    });
    const menuBtn = document.getElementById('menuBtn');
    if (menuBtn) menuBtn.onclick = () => { state.sidebarOpen = true; render(); };
    const mobBackdrop = document.getElementById('mobBackdrop');
    if (mobBackdrop) mobBackdrop.onclick = () => { state.sidebarOpen = false; render(); };
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) logoutBtn.onclick = () => {
      if (state.watchId != null && navigator.geolocation) navigator.geolocation.clearWatch(state.watchId);
      localStorage.removeItem(SESSION_KEY);
      state.view = 'login';
      render();
    };
    const tileBtn = document.getElementById('tileToggleBtn');
    if (tileBtn) tileBtn.onclick = toggleTileLayer;

    // Dashboard GPS
    const heroGpsBtn = document.getElementById('heroGpsBtn');
    if (heroGpsBtn) heroGpsBtn.onclick = () => captureDeviceGps(false);
    if (state.view === 'dashboard') {
      initMap('dashMap', { fields: userFields(db, user), tractors: userTractors(db, user) });
    }

    // Fields view
    if (state.view === 'fields') {
      const fGps = document.getElementById('fieldGpsBtn');
      if (fGps) fGps.onclick = () => captureDeviceGps(true);
      document.getElementById('modePick').onclick = () => { state.mapMode = 'pick'; render(); };
      document.getElementById('modeDraw').onclick = () => { state.mapMode = 'draw'; render(); };
      document.getElementById('clearBoundary').onclick = () => { state.boundary = []; render(); };
      document.getElementById('addGpsCorner').onclick = async () => {
        try {
          const pos = await GEO.getDeviceGPS();
          state.currentGps = pos;
          state.boundary.push({ lat: pos.latitude, lng: pos.longitude });
          toast(`Added GPS corner #${state.boundary.length}`);
          render();
        } catch (err) { toast(err.message, 'error'); }
      };
      const cancelBtn = document.getElementById('cancelEditBtn');
      if (cancelBtn) cancelBtn.onclick = () => { state.editingFieldId = null; state.boundary = []; state.pickedCoord = null; render(); };

      document.getElementById('fieldForm').onsubmit = (e) => {
        e.preventDefault();
        const lat = Number(document.getElementById('fLat').value);
        const lng = Number(document.getElementById('fLng').value);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) { toast('Capture GPS or tap map first.', 'error'); return; }
        const code = (document.getElementById('fCode').value.trim().toUpperCase()) || `FLD-${Math.floor(100 + Math.random() * 900)}`;
        const rec = {
          id: state.editingFieldId || uid('f'),
          farmer: user.id,
          farmerName: document.getElementById('fFarmer').value.trim(),
          fieldId: code,
          fieldName: document.getElementById('fName').value.trim(),
          village: document.getElementById('fVillage').value.trim(),
          district: document.getElementById('fDistrict').value.trim(),
          cropType: document.getElementById('fCrop').value.trim(),
          areaAcres: Number(document.getElementById('fArea').value || 0),
          calculatedAreaAcres: GEO.polygonAreaAcres(state.boundary),
          soilType: document.getElementById('fSoil').value,
          waterAvailability: document.getElementById('fWater').value,
          latitude: lat, longitude: lng,
          boundaryPoints: [...state.boundary],
          notes: document.getElementById('fNotes').value.trim(),
        };
        if (state.editingFieldId) {
          const idx = db.fields.findIndex((x) => x.id === state.editingFieldId);
          if (idx >= 0) db.fields[idx] = rec;
          toast('Field updated successfully!');
        } else {
          db.fields.unshift(rec);
          toast(`Saved field ${rec.fieldName} (${rec.fieldId})!`);
        }
        saveDb(db);
        state.editingFieldId = null; state.boundary = []; state.pickedCoord = null;
        render();
      };

      initMap('fieldsMap', {
        fields: userFields(db, user),
        interactive: true,
        focus: state.pickedCoord ? { lat: state.pickedCoord.lat, lng: state.pickedCoord.lng, zoom: 17 } : null,
      });
    }

    // Edit/Delete fields (fields & admin)
    document.querySelectorAll('[data-edit-field]').forEach((btn) => {
      btn.onclick = () => {
        const f = db.fields.find((x) => x.id === btn.dataset.editField);
        if (!f) return;
        state.editingFieldId = f.id;
        state.pickedCoord = { lat: f.latitude, lng: f.longitude };
        state.boundary = f.boundaryPoints ? [...f.boundaryPoints] : [];
        state.view = 'fields';
        render();
      };
    });
    document.querySelectorAll('[data-del-field]').forEach((btn) => {
      btn.onclick = () => {
        if (!confirm('Delete this field record?')) return;
        db.fields = db.fields.filter((x) => x.id !== btn.dataset.delField);
        saveDb(db); toast('Field deleted.', 'info'); render();
      };
    });

    // Tractors
    if (state.view === 'tractors') {
      document.getElementById('tractorForm').onsubmit = (e) => {
        e.preventDefault();
        const assignedFieldId = document.getElementById('tField').value || null;
        db.tractors.unshift({
          id: uid('t'), owner: user.id,
          tractorNumber: document.getElementById('tNum').value.trim().toUpperCase(),
          brandModel: document.getElementById('tModel').value.trim(),
          horsepower: Number(document.getElementById('tHp').value || 45),
          operatorName: document.getElementById('tOp').value.trim(),
          operatorPhone: document.getElementById('tPhone').value.trim(),
          status: assignedFieldId ? 'Assigned' : 'Available',
          assignedFieldId, trackingEnabled: false, currentLocation: null,
        });
        saveDb(db); toast('Tractor registered!'); render();
      };
      document.querySelectorAll('[data-assign-tractor]').forEach((sel) => {
        sel.onchange = () => {
          const t = db.tractors.find((x) => x.id === sel.dataset.assignTractor);
          if (!t) return;
          t.assignedFieldId = sel.value || null;
          t.status = sel.value ? 'Assigned' : 'Available';
          saveDb(db); toast('Tractor assignment updated.'); render();
        };
      });
      document.querySelectorAll('[data-start-track]').forEach((btn) => {
        btn.onclick = () => {
          if (!('geolocation' in navigator)) { toast('GPS unavailable in this browser.', 'error'); return; }
          const t = db.tractors.find((x) => x.id === btn.dataset.startTrack);
          if (!t) return;
          state.watchingTractorId = t.id;
          t.trackingEnabled = true; t.status = 'En Route'; saveDb(db);
          state.watchId = navigator.geolocation.watchPosition(
            (pos) => {
              const fresh = loadDb();
              const tr = fresh.tractors.find((x) => x.id === t.id);
              if (tr) {
                tr.currentLocation = {
                  latitude: Math.round(pos.coords.latitude * 1000000) / 1000000,
                  longitude: Math.round(pos.coords.longitude * 1000000) / 1000000,
                  speedKmh: pos.coords.speed ? Math.round(pos.coords.speed * 3.6 * 10) / 10 : 0,
                  accuracyMeters: Math.round(pos.coords.accuracy * 10) / 10,
                  updatedAt: new Date().toISOString(),
                };
                saveDb(fresh);
                render();
              }
            },
            () => { toast('GPS tracking permission denied or unavailable.', 'error'); },
            { enableHighAccuracy: true, timeout: 15000 }
          );
          toast(`Live GPS tracking started for ${t.tractorNumber}.`, 'info');
          render();
        };
      });
      document.querySelectorAll('[data-stop-track]').forEach((btn) => {
        btn.onclick = () => {
          if (state.watchId != null && navigator.geolocation) navigator.geolocation.clearWatch(state.watchId);
          state.watchId = null; state.watchingTractorId = null;
          const t = db.tractors.find((x) => x.id === btn.dataset.stopTrack);
          if (t) { t.trackingEnabled = false; saveDb(db); }
          toast('Live GPS tracking stopped.', 'info'); render();
        };
      });
      initMap('tractorsMap', { fields: db.fields, tractors: userTractors(db, user) });
    }
    document.querySelectorAll('[data-del-tractor]').forEach((btn) => {
      btn.onclick = () => {
        if (!confirm('Delete this tractor?')) return;
        db.tractors = db.tractors.filter((x) => x.id !== btn.dataset.delTractor);
        saveDb(db); toast('Tractor deleted.', 'info'); render();
      };
    });

    // Search
    if (state.view === 'search') {
      const sq = document.getElementById('sQuery');
      sq.oninput = () => { state.searchQuery = sq.value; render(); };
      document.getElementById('sSoil').onchange = (e) => { state.searchSoil = e.target.value; render(); };
      document.getElementById('sWater').onchange = (e) => { state.searchWater = e.target.value; render(); };
      document.querySelectorAll('[data-pick-search]').forEach((card) => {
        card.onclick = () => { state.selectedFieldId = card.dataset.pickSearch; render(); };
      });
      const q = state.searchQuery.trim().toLowerCase();
      const filtered = db.fields.filter((f) =>
        (!q || [f.farmerName, f.village, f.district, f.fieldId, f.fieldName, f.cropType].join(' ').toLowerCase().includes(q)) &&
        (state.searchSoil === 'All' || f.soilType === state.searchSoil) &&
        (state.searchWater === 'All' || f.waterAvailability === state.searchWater)
      );
      const sel = filtered.find((f) => f.id === state.selectedFieldId);
      initMap('searchMap', {
        fields: filtered,
        focus: sel ? { lat: sel.latitude, lng: sel.longitude, zoom: 17 } : null,
      });
      sq.focus();
      sq.setSelectionRange(sq.value.length, sq.value.length);
    }

    // Profile
    if (state.view === 'profile') {
      document.getElementById('profForm').onsubmit = (e) => {
        e.preventDefault();
        const u = db.users.find((x) => x.id === user.id);
        u.name = document.getElementById('pName').value.trim();
        u.mobile = document.getElementById('pMobile').value.trim();
        u.village = document.getElementById('pVillage').value.trim();
        u.district = document.getElementById('pDistrict').value.trim();
        u.state = document.getElementById('pState').value.trim();
        saveDb(db); toast('Profile updated!'); render();
      };
    }

    // Admin
    if (state.view === 'admin' && user.role === 'admin') {
      document.querySelectorAll('[data-admtab]').forEach((b) => {
        b.onclick = () => { state.adminTab = b.dataset.admtab; render(); };
      });
      document.querySelectorAll('[data-toggle-user]').forEach((b) => {
        b.onclick = () => {
          const u = db.users.find((x) => x.id === b.dataset.toggleUser);
          if (u) { u.status = u.status === 'active' ? 'blocked' : 'active'; saveDb(db); toast('User updated.', 'info'); render(); }
        };
      });
      if (state.adminTab === 'overview') initMap('adminMap', { fields: db.fields, tractors: db.tractors });
      const ef = document.getElementById('expFields');
      if (ef) ef.onclick = () => downloadCsv('smart-farming-fields.csv', [
        ['Field ID', 'Field Name', 'Farmer', 'Village', 'District', 'Acres', 'Soil', 'Crop', 'Water', 'Latitude', 'Longitude'],
        ...db.fields.map((f) => [f.fieldId, f.fieldName, f.farmerName, f.village, f.district, f.areaAcres, f.soilType, f.cropType, f.waterAvailability, f.latitude, f.longitude]),
      ]);
      const et = document.getElementById('expTractors');
      if (et) et.onclick = () => downloadCsv('smart-farming-tractors.csv', [
        ['Tractor Number', 'Model', 'HP', 'Operator', 'Phone', 'Status', 'Live GPS'],
        ...db.tractors.map((t) => [t.tractorNumber, t.brandModel, t.horsepower, t.operatorName, t.operatorPhone, t.status, t.trackingEnabled ? 'Yes' : 'No']),
      ]);
      const eu = document.getElementById('expFarmers');
      if (eu) eu.onclick = () => downloadCsv('smart-farming-farmers.csv', [
        ['Name', 'Mobile', 'Email', 'Village', 'District', 'Status'],
        ...db.users.map((u) => [u.name, u.mobile, u.email, u.village, u.district, u.status]),
      ]);
    }
  }

  function render() {
    renderApp();
  }

  // Initial load
  const db = loadDb();
  if (!getCurrentUser(db)) state.view = 'login';
  render();
})();

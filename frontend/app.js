/* ================================================================
   HEALTHCARE — UNIFIED CLIENT app.js
   Covers: SPA Router · Full MongoDB & Express API Integration ·
           Browser Geolocation API · Geospatial Nearby Hospital Search ·
           Patient Appointments · Owner Hospital Management
================================================================ */

'use strict';

/* ================================================================
   CONFIG & API HELPERS
================================================================ */
var API_BASE = '/api';

// Cached user location [lat, lng]
var userLocation = null;
var mapInstance = null;
var mapMarkers = [];

// Fallback sample data in case server is completely offline
var FALLBACK_HOSPITALS = [
  {
    _id: 'sample-1',
    name: 'City Care Multi-Speciality Hospital',
    address: '12/A Park Circus Connector, Kolkata',
    city: 'Kolkata',
    distanceKm: 1.2,
    location: { coordinates: [88.3697, 22.5412] },
    facilities: ['pharmacy', 'xray', 'ot', 'bloodBank', 'ambulance', 'emergency', 'laboratory'],
    beds: { total: 180, available: 45, icu: 15, emergency: 10 },
    doctors: [
      { _id: 'd1', name: 'Dr. Rahul Sharma', specialization: 'General Physician', fee: 500, startTime: '10:00 AM', endTime: '01:00 PM', visitingDays: ['Mon', 'Wed', 'Fri'] },
      { _id: 'd2', name: 'Dr. Priya Das', specialization: 'Cardiologist', fee: 800, startTime: '05:00 PM', endTime: '08:00 PM', visitingDays: ['Tue', 'Thu', 'Sat'] }
    ]
  },
  {
    _id: 'sample-2',
    name: 'Medicare Super Speciality',
    address: 'Block IB, Sector III, Salt Lake, Kolkata',
    city: 'Kolkata',
    distanceKm: 3.4,
    location: { coordinates: [88.4125, 22.5804] },
    facilities: ['pharmacy', 'xray', 'ot', 'bloodBank', 'ambulance', 'emergency', 'ctScan'],
    beds: { total: 250, available: 60, icu: 25, emergency: 12 },
    doctors: [
      { _id: 'd3', name: 'Dr. Amit Roy', specialization: 'Neurologist', fee: 1000, startTime: '11:00 AM', endTime: '02:00 PM', visitingDays: ['Mon', 'Thu'] },
      { _id: 'd4', name: 'Dr. Sneha Sen', specialization: 'Dermatologist', fee: 600, startTime: '04:00 PM', endTime: '07:00 PM', visitingDays: ['Tue', 'Fri'] }
    ]
  },
  {
    _id: 'sample-3',
    name: 'LifeLine Medical Center',
    address: '45 Grand Trunk Road, Howrah',
    city: 'Howrah',
    distanceKm: 5.8,
    location: { coordinates: [88.3247, 22.5958] },
    facilities: ['pharmacy', 'laboratory', 'ambulance', 'emergency', 'xray'],
    beds: { total: 90, available: 30, icu: 8, emergency: 6 },
    doctors: [
      { _id: 'd5', name: 'Dr. Arjun Ghosh', specialization: 'Orthopedic', fee: 700, startTime: '09:00 AM', endTime: '12:00 PM', visitingDays: ['Mon', 'Wed'] }
    ]
  }
];

var FACILITY_LABELS = {
  pharmacy: '💊 Pharmacy',
  xray: '🩻 X-Ray',
  ot: '🏥 OT',
  bloodBank: '🩸 Blood Bank',
  ambulance: '🚑 Ambulance',
  emergency: '🚨 Emergency',
  laboratory: '🧪 Laboratory',
  mri: '🧠 MRI',
  ctScan: '🖥️ CT Scan'
};

var FACILITY_LIST = [
  { key: 'pharmacy', icon: '💊', name: 'Pharmacy', desc: 'Medicine and pharmacy services.' },
  { key: 'xray', icon: '🩻', name: 'X-Ray', desc: 'X-Ray diagnostic service.' },
  { key: 'ot', icon: '🏥', name: 'Operation Theatre', desc: 'Surgical and operation facilities.' },
  { key: 'emergency', icon: '🚨', name: 'Emergency Service', desc: '24/7 emergency medical service.' },
  { key: 'bloodBank', icon: '🩸', name: 'Blood Bank', desc: 'Blood storage and transfusion.' },
  { key: 'laboratory', icon: '🔬', name: 'Laboratory', desc: 'Diagnostic laboratory services.' },
  { key: 'mri', icon: '🧠', name: 'MRI', desc: 'Magnetic resonance imaging.' },
  { key: 'ctScan', icon: '🖥️', name: 'CT Scan', desc: 'CT scan diagnostic service.' }
];

// Helper: Make API calls
async function apiCall(endpoint, method, data) {
  method = method || 'GET';
  var token = localStorage.getItem('healthCareToken');
  var headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = 'Bearer ' + token;
  }

  var options = { method: method, headers: headers };
  if (data && (method === 'POST' || method === 'PUT')) {
    options.body = JSON.stringify(data);
  }

  try {
    var res = await fetch(API_BASE + endpoint, options);
    var result = await res.json();
    return { ok: res.ok, status: res.status, data: result };
  } catch (err) {
    console.warn('Network or API Error on ' + endpoint + ':', err.message);
    return { ok: false, status: 0, data: { message: err.message } };
  }
}

/* ================================================================
   UI NOTIFICATIONS & TOAST
================================================================ */
function showToast(msg, type) {
  type = type || 'success';
  var t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.className = 'show ' + type;
  clearTimeout(t._timer);
  t._timer = setTimeout(function () {
    t.className = '';
  }, 4000);
}

function showMsg(id, msg, type) {
  var el = document.getElementById(id);
  if (!el) return;
  el.textContent = (type === 'error' ? '⚠ ' : '✅ ') + msg;
  el.className = 'msg-box ' + type;
}

function clearMsg(id) {
  var el = document.getElementById(id);
  if (el) {
    el.textContent = '';
    el.className = 'msg-box';
  }
}

function setBtnLoad(btnId, spinnerId, textId, loading) {
  var btn = document.getElementById(btnId);
  var sp = document.getElementById(spinnerId);
  var tx = document.getElementById(textId);
  if (btn) btn.disabled = loading;
  if (sp) sp.style.display = loading ? 'block' : 'none';
  if (tx) tx.style.display = loading ? 'none' : 'inline';
}

function toggleEye(inputId, eyeId) {
  var inp = document.getElementById(inputId);
  var eye = typeof eyeId === 'string' ? document.getElementById(eyeId) : eyeId;
  if (!inp || !eye) return;
  if (inp.type === 'password') {
    inp.type = 'text';
    eye.textContent = '🙈';
  } else {
    inp.type = 'password';
    eye.textContent = '👁';
  }
}

/* ================================================================
   MOBILE NAV & SIDEBAR DRAWER HELPERS
================================================================ */
function toggleMobileNav() {
  var nav = document.getElementById('landingNavbar');
  var btn = document.getElementById('navToggle');
  if (!nav) return;
  var isOpen = nav.classList.toggle('nav-open');
  if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
}

function closeMobileNav() {
  var nav = document.getElementById('landingNavbar');
  var btn = document.getElementById('navToggle');
  if (nav) nav.classList.remove('nav-open');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function toggleDashSidebar(viewId) {
  var view = document.getElementById(viewId);
  if (!view) return;
  view.classList.toggle('sidebar-open');
}

function closeDashSidebar() {
  document.querySelectorAll('.dash-view.sidebar-open').forEach(function (v) {
    v.classList.remove('sidebar-open');
  });
}

window.addEventListener('resize', debounce(function () {
  if (window.innerWidth > 768) closeMobileNav();
  if (window.innerWidth > 900) closeDashSidebar();
  if (mapInstance && typeof mapInstance.invalidateSize === 'function') {
    mapInstance.invalidateSize();
  }
}, 150));

/* ================================================================
   SPA ROUTER
================================================================ */
function showView(name) {
  closeMobileNav();
  closeDashSidebar();
  document.querySelectorAll('.view').forEach(function (v) {
    v.classList.remove('active');
  });
  var target = document.getElementById('view-' + name);
  if (target) {
    target.classList.add('active');
    window.scrollTo(0, 0);
  }

  // Update dynamic page title matching the provided screenshot
  if (name === 'patient') {
    document.title = 'Patient Dashboard | Health Care';
    initPatientDashboard();
  } else if (name === 'owner') {
    document.title = 'Owner Dashboard | Health Care';
    initOwnerDashboard();
  } else if (name === 'login') {
    document.title = 'Login | Health Care';
  } else if (name === 'register') {
    document.title = 'Register | Health Care';
  } else {
    document.title = 'HealthCare — Smart Healthcare Platform';
  }
}

/* ================================================================
   GEOLOCATION (Browser Geolocation API)
================================================================ */
// Landing page hero geolocation
function getLocation() {
  var status = document.getElementById('heroLocationStatus');
  var btn = document.getElementById('hero-location-btn');
  if (!navigator.geolocation) {
    status.textContent = '⚠ Geolocation is not supported by your browser.';
    return;
  }

  btn.textContent = '⏳ Requesting Permission…';
  btn.disabled = true;

  navigator.geolocation.getCurrentPosition(
    function (pos) {
      userLocation = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude
      };
      localStorage.setItem('userCoordinates', JSON.stringify(userLocation));
      status.innerHTML =
        '✅ Permission granted! Location: <strong>' +
        pos.coords.latitude.toFixed(4) +
        ', ' +
        pos.coords.longitude.toFixed(4) +
        '</strong>';
      btn.textContent = '📍 View Nearby Hospitals';
      btn.disabled = false;
      showToast('📍 Location detected successfully!', 'success');

      // If user clicks again, take them to patient dashboard or register
      btn.onclick = function () {
        var user = JSON.parse(localStorage.getItem('healthCareUser') || 'null');
        if (user && user.role === 'patient') {
          showView('patient');
        } else {
          showView('login');
        }
      };
    },
    function (err) {
      btn.textContent = '📍 Use My Current Location';
      btn.disabled = false;
      if (err.code === err.PERMISSION_DENIED) {
        status.textContent =
          '⚠ Location permission was denied. You can manually enter your city or address in the search box.';
      } else {
        status.textContent = '⚠ Location unavailable (' + err.message + '). Please search manually.';
      }
      showToast('Location access was denied or unavailable.', 'error');
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
}

// Patient dashboard geolocation
function patGetLocation() {
  var status = document.getElementById('patLocationStatus');
  var btn = document.getElementById('patLocBtn');
  if (!navigator.geolocation) {
    status.textContent = '⚠ Geolocation is not supported by your browser.';
    return;
  }

  btn.textContent = '⏳ Locating…';
  btn.disabled = true;

  navigator.geolocation.getCurrentPosition(
    function (pos) {
      userLocation = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude
      };
      localStorage.setItem('userCoordinates', JSON.stringify(userLocation));
      status.innerHTML =
        '📍 Active Location: <strong>' +
        pos.coords.latitude.toFixed(4) +
        ', ' +
        pos.coords.longitude.toFixed(4) +
        '</strong> (Searching nearby via MongoDB $near)';
      btn.textContent = '📍 Location Updated';
      btn.disabled = false;
      showToast('📍 Showing hospitals near your current location', 'success');

      // Trigger nearby hospital search
      fetchNearbyHospitals();
    },
    function (err) {
      btn.textContent = '📍 Use My Current Location';
      btn.disabled = false;
      if (err.code === err.PERMISSION_DENIED) {
        status.textContent =
          '⚠ Location access was denied. You can type your city or address in the search box above.';
      } else {
        status.textContent = '⚠ Location unavailable. Search by hospital name or city above.';
      }
      showToast('Location permission denied. Using manual search.', 'error');
      fetchAllHospitals();
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
}

/* ================================================================
   LEAFLET MAP INTEGRATION
================================================================ */
function initOrUpdateMap(hospitals, centerLat, centerLng) {
  var mapEl = document.getElementById('hospitalMap');
  if (!mapEl || !window.L) return;

  mapEl.style.display = 'block';

  try {
    if (!mapInstance) {
      mapInstance = L.map('hospitalMap').setView([centerLat, centerLng], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 18
      }).addTo(mapInstance);
    } else {
      mapInstance.setView([centerLat, centerLng], 12);
      // Clear old markers
      mapMarkers.forEach(function (m) {
        mapInstance.removeLayer(m);
      });
      mapMarkers = [];
    }

    // Add User Marker (Pulse pin)
    var userMarker = L.circleMarker([centerLat, centerLng], {
      radius: 9,
      fillColor: '#0dd9d9',
      color: '#ffffff',
      weight: 2,
      opacity: 1,
      fillOpacity: 0.9
    }).addTo(mapInstance);
    userMarker.bindPopup('<b>📍 You Are Here</b><br>Coordinates: ' + centerLat.toFixed(4) + ', ' + centerLng.toFixed(4));
    mapMarkers.push(userMarker);

    // Add Hospital Markers
    hospitals.forEach(function (h) {
      var coords = h.location && h.location.coordinates;
      if (coords && coords.length === 2) {
        var hLng = coords[0];
        var hLat = coords[1];
        var dist = h.distanceKm !== undefined ? h.distanceKm + ' km away' : '';
        var marker = L.marker([hLat, hLng]).addTo(mapInstance);
        marker.bindPopup(
          '<strong>🏥 ' +
          h.name +
          '</strong><br>' +
          h.address +
          '<br><span style="color:#09a3a3;font-weight:bold;">' +
          dist +
          '</span>'
        );
        mapMarkers.push(marker);
      }
    });

    // Invalidate size to ensure full container rendering
    setTimeout(function () {
      if (mapInstance) mapInstance.invalidateSize();
    }, 200);
  } catch (mapErr) {
    console.warn('Map initialization note:', mapErr.message);
  }
}

/* ================================================================
   AUTHENTICATION: LOGIN & REGISTER (Connected to MongoDB Express API)
================================================================ */
// LOGIN
(function () {
  var form = document.getElementById('loginForm');
  if (!form) return;
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    clearMsg('loginMsg');
    var email = document.getElementById('loginEmail').value.trim().toLowerCase();
    var pass = document.getElementById('loginPassword').value;

    if (!email || !pass) {
      showMsg('loginMsg', 'Please enter email and password.', 'error');
      return;
    }

    setBtnLoad('loginBtn', 'loginSpinner', 'loginBtnText', true);

    var res = await apiCall('/auth/login', 'POST', { email: email, password: pass });

    if (res.ok && res.data.success) {
      var user = res.data.user;
      var token = res.data.token;
      localStorage.setItem('healthCareToken', token);
      localStorage.setItem('healthCareUser', JSON.stringify(user));
      localStorage.setItem('isLoggedIn', 'true');

      if (res.data.hospital) {
        localStorage.setItem('ownerHospital', JSON.stringify(res.data.hospital));
      }

      showMsg('loginMsg', 'Login successful! Redirecting…', 'success');
      showToast('✅ Welcome back, ' + user.name + '!', 'success');

      setTimeout(function () {
        setBtnLoad('loginBtn', 'loginSpinner', 'loginBtnText', false);
        if (user.role === 'owner') showView('owner');
        else showView('patient');
      }, 700);
    } else {
      setBtnLoad('loginBtn', 'loginSpinner', 'loginBtnText', false);
      var errMsg = res.data.message || 'Login failed. Please check your credentials or database connection.';
      showMsg('loginMsg', errMsg, 'error');
      showToast(errMsg, 'error');
    }
  });
})();

// REGISTER
(function () {
  document.querySelectorAll('input[name="role"]').forEach(function (r) {
    r.addEventListener('change', function () {
      var ob = document.getElementById('ownerBlock');
      if (ob) ob.classList.toggle('show', this.value === 'owner');
    });
  });

  var form = document.getElementById('registerForm');
  if (!form) return;
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    clearMsg('regMsg');

    var roleEl = document.querySelector('input[name="role"]:checked');
    var role = roleEl ? roleEl.value : null;
    var name = document.getElementById('fullName').value.trim();
    var phone = document.getElementById('phone').value.trim();
    var email = document.getElementById('regEmail').value.trim().toLowerCase();
    var dob = document.getElementById('dob').value;
    var gender = document.getElementById('gender').value;
    var city = document.getElementById('city').value.trim();
    var pass = document.getElementById('regPassword').value;
    var conf = document.getElementById('confirmPassword').value;
    var terms = document.getElementById('terms').checked;

    if (!role) {
      showMsg('regMsg', 'Select Patient or Hospital Owner.', 'error');
      return;
    }
    if (!name) {
      showMsg('regMsg', 'Enter your full name.', 'error');
      return;
    }
    if (!/^[0-9]{10}$/.test(phone)) {
      showMsg('regMsg', 'Enter a valid 10-digit phone number.', 'error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showMsg('regMsg', 'Enter a valid email address.', 'error');
      return;
    }
    if (pass.length < 6) {
      showMsg('regMsg', 'Password must be at least 6 characters.', 'error');
      return;
    }
    if (pass !== conf) {
      showMsg('regMsg', 'Passwords do not match.', 'error');
      return;
    }
    if (!terms) {
      showMsg('regMsg', 'Please accept the Terms & Conditions.', 'error');
      return;
    }

    var hospitalData = null;
    if (role === 'owner') {
      var hName = document.getElementById('hospitalName').value.trim();
      var hAddr = document.getElementById('hospitalAddress').value.trim();
      var hState = document.getElementById('state').value.trim();
      var hPin = document.getElementById('pincode').value.trim();
      if (!hName) {
        showMsg('regMsg', 'Enter the hospital name.', 'error');
        return;
      }
      if (!hAddr) {
        showMsg('regMsg', 'Enter the hospital address.', 'error');
        return;
      }
      if (!hState) {
        showMsg('regMsg', 'Enter the state.', 'error');
        return;
      }
      if (!/^[0-9]{6}$/.test(hPin)) {
        showMsg('regMsg', 'Enter a valid 6-digit PIN code.', 'error');
        return;
      }
      hospitalData = {
        hospitalName: hName,
        hospitalAddress: hAddr,
        city: city || 'Kolkata',
        state: hState,
        pincode: hPin,
        registrationNo: document.getElementById('hospitalRegNo').value.trim(),
        contactPhone: document.getElementById('hospitalPhone').value.trim()
      };
    }

    // Attach coordinates if user previously approved location
    var coords = userLocation ? [userLocation.lng, userLocation.lat] : [88.3639, 22.5726];

    setBtnLoad('regBtn', 'regSpinner', 'regBtnText', true);

    var res = await apiCall('/auth/register', 'POST', {
      name: name,
      email: email,
      phone: phone,
      password: pass,
      role: role,
      dob: dob,
      gender: gender,
      city: city,
      longitude: coords[0],
      latitude: coords[1],
      hospitalData: hospitalData
    });

    if (res.ok && res.data.success) {
      var user = res.data.user;
      var token = res.data.token;
      localStorage.setItem('healthCareToken', token);
      localStorage.setItem('healthCareUser', JSON.stringify(user));
      localStorage.setItem('isLoggedIn', 'true');

      if (res.data.hospital) {
        localStorage.setItem('ownerHospital', JSON.stringify(res.data.hospital));
      }

      showMsg('regMsg', 'Account created successfully in MongoDB! Redirecting…', 'success');
      showToast('🎉 Welcome to HealthCare, ' + user.name + '!', 'success');

      setTimeout(function () {
        setBtnLoad('regBtn', 'regSpinner', 'regBtnText', false);
        if (role === 'owner') showView('owner');
        else showView('patient');
      }, 700);
    } else {
      setBtnLoad('regBtn', 'regSpinner', 'regBtnText', false);
      var errMsg = res.data.message || 'Registration failed. Check server or MongoDB connection.';
      showMsg('regMsg', errMsg, 'error');
      showToast(errMsg, 'error');
    }
  });
})();

// LOGOUT
function logout() {
  localStorage.removeItem('isLoggedIn');
  localStorage.removeItem('healthCareToken');
  localStorage.removeItem('healthCareUser');
  showToast('👋 Logged out successfully.', 'success');
  showView('home');
}

var patLogout = document.getElementById('patLogoutBtn');
if (patLogout) patLogout.addEventListener('click', logout);

var ownerLogout = document.getElementById('ownerLogoutBtn');
if (ownerLogout) ownerLogout.addEventListener('click', logout);

/* ================================================================
   ──────────────  PATIENT DASHBOARD  ──────────────
================================================================ */
var currentHospitals = [];
var selectedHospital = null;
var selectedDoctor = null;

function patSection(name, el) {
  closeDashSidebar();
  ['overview', 'appointments', 'emergency', 'profile'].forEach(function (s) {
    var sec = document.getElementById('pat-sec-' + s);
    if (sec) sec.style.display = 'none';
  });
  var target = document.getElementById('pat-sec-' + name);
  if (target) target.style.display = 'block';

  document.querySelectorAll('#view-patient .sidebar-nav a').forEach(function (a) {
    a.classList.remove('active');
  });
  if (el) el.classList.add('active');

  if (name === 'appointments') renderAppointments();
  if (name === 'profile') renderPatientProfile();
  if (name === 'emergency') renderEmergencyHospitals();
  if (name === 'overview' || name === 'hospitals') {
    if (userLocation) fetchNearbyHospitals();
    else fetchAllHospitals();
  }
}

function initPatientDashboard() {
  var user = JSON.parse(localStorage.getItem('healthCareUser') || 'null');
  if (!user || user.role !== 'patient') {
    showView('login');
    return;
  }

  var n = user.name || 'Patient';
  var nameEl = document.getElementById('patientName');
  if (nameEl) nameEl.textContent = n;
  var topName = document.getElementById('patTopName');
  if (topName) topName.textContent = n;

  // Retrieve cached location
  var cachedCoords = localStorage.getItem('userCoordinates');
  if (cachedCoords) {
    try {
      userLocation = JSON.parse(cachedCoords);
    } catch (e) { }
  }

  if (userLocation) {
    var st = document.getElementById('patLocationStatus');
    if (st) {
      st.innerHTML =
        '📍 Active Location: <strong>' +
        userLocation.lat.toFixed(4) +
        ', ' +
        userLocation.lng.toFixed(4) +
        '</strong>';
    }
    fetchNearbyHospitals();
  } else {
    fetchAllHospitals();
  }

  patSection('overview', document.getElementById('pat-nav-overview'));

  // Attach search listeners
  var sInput = document.getElementById('hospitalSearch');
  if (sInput) sInput.addEventListener('input', debounce(handleHospitalFilter, 300));

  var fFilter = document.getElementById('facilityFilter');
  if (fFilter) fFilter.addEventListener('change', handleHospitalFilter);

  var rFilter = document.getElementById('radiusFilter');
  if (rFilter) rFilter.addEventListener('change', handleHospitalFilter);
}

function debounce(func, wait) {
  var timeout;
  return function () {
    var context = this,
      args = arguments;
    clearTimeout(timeout);
    timeout = setTimeout(function () {
      func.apply(context, args);
    }, wait);
  };
}

// Fetch nearby hospitals using MongoDB geospatial query: GET /api/hospitals/nearby
async function fetchNearbyHospitals() {
  if (!userLocation) {
    fetchAllHospitals();
    return;
  }

  var radiusEl = document.getElementById('radiusFilter');
  var radius = radiusEl ? radiusEl.value : 25;
  var facEl = document.getElementById('facilityFilter');
  var fac = facEl && facEl.value !== 'all' ? facEl.value : '';

  var url = '/hospitals/nearby?lat=' + userLocation.lat + '&lng=' + userLocation.lng + '&radius=' + radius;
  if (fac) url += '&facility=' + encodeURIComponent(fac);

  var res = await apiCall(url, 'GET');

  if (res.ok && res.data.success && res.data.data.length > 0) {
    currentHospitals = res.data.data;
    renderHospitals(currentHospitals);
    initOrUpdateMap(currentHospitals, userLocation.lat, userLocation.lng);
  } else {
    // If no nearby results or database fresh, try general query or fallback
    fetchAllHospitals();
  }
}

// Fetch all hospitals with search filters: GET /api/hospitals
async function fetchAllHospitals() {
  var sInput = document.getElementById('hospitalSearch');
  var q = sInput ? sInput.value.trim() : '';
  var facEl = document.getElementById('facilityFilter');
  var fac = facEl && facEl.value !== 'all' ? facEl.value : '';

  var url = '/hospitals?query=' + encodeURIComponent(q);
  if (fac) url += '&facility=' + encodeURIComponent(fac);

  var res = await apiCall(url, 'GET');

  if (res.ok && res.data.success) {
    currentHospitals = res.data.data;
    if (currentHospitals.length === 0 && !q && !fac) {
      currentHospitals = FALLBACK_HOSPITALS;
    }
  } else {
    currentHospitals = FALLBACK_HOSPITALS;
  }

  renderHospitals(currentHospitals);

  var centerLat = userLocation ? userLocation.lat : 22.5726;
  var centerLng = userLocation ? userLocation.lng : 88.3639;
  initOrUpdateMap(currentHospitals, centerLat, centerLng);
}

function handleHospitalFilter() {
  if (userLocation) {
    fetchNearbyHospitals();
  } else {
    fetchAllHospitals();
  }
}

function renderHospitals(data) {
  var grid = document.getElementById('hospitalGrid');
  var empty = document.getElementById('noHospital');
  var countEl = document.getElementById('hospitalCount');
  if (!grid) return;
  grid.innerHTML = '';

  if (countEl) countEl.textContent = data.length + ' Hospital' + (data.length !== 1 ? 's' : '');

  if (data.length === 0) {
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  data.forEach(function (h) {
    var facilities = h.facilities || [];
    var tags = facilities
      .slice(0, 3)
      .map(function (f) {
        return '<span class="hosp-tag">' + (FACILITY_LABELS[f] || f) + '</span>';
      })
      .join('');

    var distanceDisplay =
      h.distanceKm !== undefined
        ? '<span>📏 ' + h.distanceKm + ' km away</span>'
        : '<span>📍 ' + (h.city || 'Kolkata') + '</span>';

    var docCount = (h.doctors || []).length;
    var bedCount = h.beds ? h.beds.total || h.beds.available || 50 : 50;

    var card = document.createElement('article');
    card.className = 'hosp-card';
    card.innerHTML =
      '<div class="hosp-img">🏥</div>' +
      '<div class="hosp-status">● Open 24/7</div>' +
      '<h3>' +
      h.name +
      '</h3>' +
      '<p class="hosp-addr">📍 ' +
      h.address +
      '</p>' +
      '<div class="hosp-meta"><span>👨‍⚕️ ' +
      docCount +
      ' Doctors</span><span>🛏️ ' +
      bedCount +
      ' Beds</span>' +
      distanceDisplay +
      '</div>' +
      '<div class="hosp-tags">' +
      tags +
      '</div>' +
      '<button class="hosp-view-btn" data-id="' +
      (h._id || h.id) +
      '">View Hospital & Book</button>';

    card.querySelector('.hosp-view-btn').addEventListener('click', function () {
      openHospitalModal(h._id || h.id);
    });

    grid.appendChild(card);
  });
}

function renderEmergencyHospitals() {
  var emgGrid = document.getElementById('emergencyHospitalGrid');
  if (!emgGrid) return;
  var emgH = currentHospitals.filter(function (h) {
    return (h.facilities || []).includes('emergency') || h.emergencySupport;
  });
  emgGrid.innerHTML = '';
  emgH.forEach(function (h) {
    var card = document.createElement('article');
    card.className = 'hosp-card';
    card.innerHTML =
      '<div class="hosp-img" style="color:var(--red);">🚨</div>' +
      '<div class="hosp-status" style="color:var(--red);border-color:rgba(255,92,92,0.3);background:rgba(255,92,92,0.08);">● 24/7 Emergency Active</div>' +
      '<h3>' +
      h.name +
      '</h3>' +
      '<p class="hosp-addr">📍 ' +
      h.address +
      '</p>' +
      '<p style="font-size:12px;color:var(--teal);margin-bottom:12px;">📞 ' +
      (h.contactPhone || '108 / 112') +
      '</p>' +
      '<button class="hosp-view-btn" data-id="' +
      (h._id || h.id) +
      '">Emergency Details</button>';
    card.querySelector('.hosp-view-btn').addEventListener('click', function () {
      openHospitalModal(h._id || h.id);
    });
    emgGrid.appendChild(card);
  });
}

// HOSPITAL DETAIL MODAL
function openHospitalModal(id) {
  selectedHospital = currentHospitals.find(function (h) {
    return String(h._id || h.id) === String(id);
  });
  if (!selectedHospital) return;

  var nameEl = document.getElementById('modalHospName');
  if (nameEl) nameEl.textContent = selectedHospital.name;

  var addrEl = document.getElementById('modalHospAddress');
  if (addrEl) addrEl.textContent = '📍 ' + selectedHospital.address;

  var metaEl = document.getElementById('modalHospMeta');
  if (metaEl) {
    var distStr = selectedHospital.distanceKm !== undefined ? '📏 ' + selectedHospital.distanceKm + ' km away' : '';
    metaEl.textContent =
      '📞 ' + (selectedHospital.contactPhone || 'Contact hospital') + (distStr ? ' • ' + distStr : '');
  }

  // Facilities list
  var facWrap = document.getElementById('modalFacilities');
  if (facWrap) {
    facWrap.innerHTML = '';
    (selectedHospital.facilities || []).forEach(function (f) {
      var item = document.createElement('div');
      item.className = 'service-item';
      item.textContent = FACILITY_LABELS[f] || f;
      facWrap.appendChild(item);
    });
  }

  // Doctors list inside hospital modal
  var docWrap = document.getElementById('modalDoctorList');
  if (docWrap) {
    docWrap.innerHTML = '';
    var doctors = selectedHospital.doctors || [];
    if (doctors.length === 0) {
      docWrap.innerHTML =
        '<p style="font-size:12px;color:var(--text-3);padding:10px 0;">No doctors listed at this time.</p>';
    } else {
      doctors.forEach(function (d) {
        var card = document.createElement('div');
        card.className = 'modal-doctor-card';
        card.innerHTML =
          '<h4>' +
          d.name +
          '</h4>' +
          '<div class="spec">' +
          d.specialization +
          (d.qualification ? ' • ' + d.qualification : '') +
          '</div>' +
          '<div class="meta">💰 Consultation Fee: ₹' +
          d.fee +
          '</div>' +
          '<div class="meta">⏰ Visiting Hours: ' +
          (d.startTime || '10:00 AM') +
          ' – ' +
          (d.endTime || '01:00 PM') +
          '</div>' +
          '<button class="book-btn" data-doc="' +
          (d._id || d.name) +
          '">📅 Book Appointment</button>';

        card.querySelector('.book-btn').addEventListener('click', function () {
          openAppointmentModal(d);
        });
        docWrap.appendChild(card);
      });
    }
  }

  var modal = document.getElementById('hospitalModal');
  if (modal) modal.classList.add('show');
}

function closeHospitalModal() {
  var modal = document.getElementById('hospitalModal');
  if (modal) modal.classList.remove('show');
}

var closeHospBtn = document.getElementById('closeHospitalModal');
if (closeHospBtn) closeHospBtn.addEventListener('click', closeHospitalModal);

// APPOINTMENT BOOKING MODAL
function openAppointmentModal(doc) {
  selectedDoctor = doc;
  var user = JSON.parse(localStorage.getItem('healthCareUser') || '{}');

  var docNameEl = document.getElementById('apptDocName');
  if (docNameEl) docNameEl.textContent = doc.name;

  var docSpecEl = document.getElementById('apptDocSpec');
  if (docSpecEl) docSpecEl.textContent = doc.specialization + ' • ' + (selectedHospital ? selectedHospital.name : '');

  var feeEl = document.getElementById('apptFee');
  if (feeEl) feeEl.textContent = 'Fee: ₹' + doc.fee;

  var pName = document.getElementById('patientFormName');
  if (pName) pName.value = user.name || '';

  var pPhone = document.getElementById('patientFormPhone');
  if (pPhone) pPhone.value = user.phone || '';

  // Set min date to today
  var dInput = document.getElementById('apptDate');
  if (dInput) {
    var today = new Date().toISOString().split('T')[0];
    dInput.min = today;
    dInput.value = today;
  }

  clearMsg('apptMsg');
  var modal = document.getElementById('appointmentModal');
  if (modal) modal.classList.add('show');
}

function closeAppointmentModal() {
  var modal = document.getElementById('appointmentModal');
  if (modal) modal.classList.remove('show');
}

var closeApptBtn = document.getElementById('closeApptModal');
if (closeApptBtn) closeApptBtn.addEventListener('click', closeAppointmentModal);

// Confirm appointment booking via POST /api/appointments
var confirmApptBtn = document.getElementById('confirmApptBtn');
if (confirmApptBtn) {
  confirmApptBtn.addEventListener('click', async function () {
    clearMsg('apptMsg');
    var pName = document.getElementById('patientFormName').value.trim();
    var pPhone = document.getElementById('patientFormPhone').value.trim();
    var aDate = document.getElementById('apptDate').value;
    var aTime = document.getElementById('apptTime').value;
    var aReason = document.getElementById('apptReason') ? document.getElementById('apptReason').value.trim() : '';

    if (!pName) {
      showMsg('apptMsg', 'Please enter patient name.', 'error');
      return;
    }
    if (!/^[0-9]{10}$/.test(pPhone)) {
      showMsg('apptMsg', 'Enter a valid 10-digit phone number.', 'error');
      return;
    }
    if (!aDate) {
      showMsg('apptMsg', 'Select appointment date.', 'error');
      return;
    }
    if (!aTime) {
      showMsg('apptMsg', 'Select preferred time slot.', 'error');
      return;
    }

    confirmApptBtn.disabled = true;
    confirmApptBtn.textContent = 'Booking in MongoDB…';

    var res = await apiCall('/appointments', 'POST', {
      hospitalId: selectedHospital ? selectedHospital._id || selectedHospital.id : '',
      doctorId: selectedDoctor ? selectedDoctor._id || selectedDoctor.name : '',
      doctorName: selectedDoctor ? selectedDoctor.name : 'Doctor',
      doctorSpecialization: selectedDoctor ? selectedDoctor.specialization : '',
      consultationFee: selectedDoctor ? selectedDoctor.fee : 500,
      appointmentDate: aDate,
      timeSlot: aTime,
      patientName: pName,
      patientPhone: pPhone,
      reason: aReason
    });

    confirmApptBtn.disabled = false;
    confirmApptBtn.textContent = 'Confirm Appointment';

    if (res.ok && res.data.success) {
      showToast('🎉 Appointment booked successfully with ' + selectedDoctor.name + '!', 'success');
      closeAppointmentModal();
      closeHospitalModal();
      patSection('appointments', document.getElementById('pat-nav-appointments'));
    } else {
      showMsg('apptMsg', res.data.message || 'Error booking appointment.', 'error');
    }
  });
}

// Render appointments for patient: GET /api/appointments/my
async function renderAppointments() {
  var list = document.getElementById('appointmentList');
  var empty = document.getElementById('noAppt');
  if (!list) return;

  list.innerHTML = '<div style="color:var(--text-3);padding:14px;">Loading your appointments from MongoDB…</div>';

  var res = await apiCall('/appointments/my', 'GET');

  list.innerHTML = '';
  var appts = res.ok && res.data.success ? res.data.data : [];

  if (appts.length === 0) {
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  appts.forEach(function (a) {
    var card = document.createElement('div');
    card.className = 'appt-card';
    var isCancelled = a.status === 'cancelled';
    var statusClass = isCancelled ? 'done' : 'upcoming';
    var statusText = isCancelled ? 'Cancelled' : a.status === 'completed' ? 'Completed' : 'Confirmed';

    card.innerHTML =
      '<div class="appt-card-icon">📅</div>' +
      '<div class="appt-info">' +
      '<h4>' +
      a.doctorName +
      ' (' +
      (a.doctorSpecialization || 'Specialist') +
      ')</h4>' +
      '<p>🏥 ' +
      a.hospitalName +
      ' • 📅 ' +
      a.appointmentDate +
      ' at ' +
      a.timeSlot +
      '</p>' +
      '<p style="font-size:11px;color:var(--text-3);">Patient: ' +
      a.patientName +
      ' • Fee: ₹' +
      a.consultationFee +
      '</p>' +
      '</div>' +
      '<div class="appt-status ' +
      statusClass +
      '">' +
      statusText +
      '</div>' +
      (!isCancelled
        ? '<button class="sec-btn cancel-btn" data-id="' +
        a._id +
        '" style="margin-left:12px;color:var(--red);border-color:rgba(255,92,92,0.3);">Cancel</button>'
        : '');

    var cancelBtn = card.querySelector('.cancel-btn');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', async function () {
        if (!confirm('Cancel this appointment?')) return;
        var cancelRes = await apiCall('/appointments/' + a._id + '/status', 'PUT', { status: 'cancelled' });
        if (cancelRes.ok) {
          showToast('Appointment cancelled.', 'success');
          renderAppointments();
        } else {
          showToast('Could not cancel appointment.', 'error');
        }
      });
    }

    list.appendChild(card);
  });
}

function renderPatientProfile() {
  var user = JSON.parse(localStorage.getItem('healthCareUser') || '{}');
  var n = document.getElementById('profName');
  if (n) n.value = user.name || '';
  var e = document.getElementById('profEmail');
  if (e) e.value = user.email || '';
  var p = document.getElementById('profPhone');
  if (p) p.value = user.phone || '';
  var c = document.getElementById('profCity');
  if (c) c.value = user.city || '';
}

/* ================================================================
   ──────────────  OWNER DASHBOARD (Connected to MongoDB)  ─────────
================================================================ */
var ownerHospitalData = null;
var editDoctorId = null;

function ownSection(name, el) {
  closeDashSidebar();
  ['dashboard', 'doctors', 'beds', 'ambulance', 'facilities', 'blood'].forEach(function (s) {
    var sec = document.getElementById('own-sec-' + s);
    if (sec) sec.style.display = 'none';
  });
  var target = document.getElementById('own-sec-' + name);
  if (target) target.style.display = 'block';

  document.querySelectorAll('#view-owner .sidebar-nav a').forEach(function (a) {
    a.classList.remove('active');
  });
  if (el) el.classList.add('active');

  if (name === 'doctors') renderOwnerDoctors();
  if (name === 'ambulance') renderOwnerAmbulances();
  if (name === 'beds') loadOwnerBeds();
  if (name === 'facilities') renderOwnerFacilities();
  if (name === 'blood') loadOwnerBloodBank();
}

async function initOwnerDashboard() {
  var user = JSON.parse(localStorage.getItem('healthCareUser') || 'null');
  if (!user || user.role !== 'owner') {
    showView('login');
    return;
  }

  var topName = document.getElementById('ownerTopName');
  if (topName) topName.textContent = user.name || 'Owner';

  // Fetch hospital data from MongoDB: GET /api/hospitals/my/hospital
  var res = await apiCall('/hospitals/my/hospital', 'GET');
  if (res.ok && res.data.success) {
    ownerHospitalData = res.data.data;
    localStorage.setItem('ownerHospital', JSON.stringify(ownerHospitalData));
  } else {
    ownerHospitalData = JSON.parse(localStorage.getItem('ownerHospital') || '{}');
  }

  updateOwnerHeader();
  updateOwnerStats();
  ownSection('dashboard', document.getElementById('own-nav-dashboard'));

  // Bind owner buttons
  var addDocBtn = document.getElementById('addDoctorBtn');
  if (addDocBtn) addDocBtn.onclick = function () { openDoctorModal(); };
  var closeDocBtn = document.getElementById('closeDoctorModal');
  if (closeDocBtn) closeDocBtn.onclick = closeDoctorModal;
  var saveDocBtn = document.getElementById('saveDoctorBtn');
  if (saveDocBtn) saveDocBtn.onclick = saveOwnerDoctor;

  var addAmbBtn = document.getElementById('addAmbulanceBtn');
  if (addAmbBtn) addAmbBtn.onclick = function () { openAmbModal(); };
  var closeAmbBtn = document.getElementById('closeAmbulanceModal');
  if (closeAmbBtn) closeAmbBtn.onclick = closeAmbModal;
  var saveAmbBtn = document.getElementById('saveAmbulanceBtn');
  if (saveAmbBtn) saveAmbBtn.onclick = saveOwnerAmbulance;

  var saveBedBtn = document.getElementById('saveBedBtn');
  if (saveBedBtn) saveBedBtn.onclick = saveOwnerBeds;

  var saveFacBtn = document.getElementById('saveFacilitiesBtn');
  if (saveFacBtn) saveFacBtn.onclick = saveOwnerFacilities;

  var bbToggle = document.getElementById('bloodBankToggle');
  if (bbToggle) bbToggle.onchange = toggleOwnerBloodBank;
}

function updateOwnerHeader() {
  if (!ownerHospitalData) return;
  var hName = document.getElementById('ownerHospitalName');
  if (hName) hName.textContent = ownerHospitalData.name || 'My Hospital';
  var hAddr = document.getElementById('ownerHospitalAddress');
  if (hAddr) hAddr.textContent = '📍 ' + (ownerHospitalData.address || 'Kolkata, West Bengal');
}

function updateOwnerStats() {
  if (!ownerHospitalData) return;
  var docs = ownerHospitalData.doctors || [];
  var beds = ownerHospitalData.beds || { total: 0 };
  var ambs = ownerHospitalData.ambulances || [];
  var bb = ownerHospitalData.bloodBank && ownerHospitalData.bloodBank.available;

  var sDoc = document.getElementById('statDoctors');
  if (sDoc) sDoc.textContent = docs.length;
  var sBed = document.getElementById('statBeds');
  if (sBed) sBed.textContent = beds.total || 0;
  var sAmb = document.getElementById('statAmbulance');
  if (sAmb) sAmb.textContent = ambs.length;
  var sBb = document.getElementById('statBlood');
  if (sBb) sBb.textContent = bb ? 'Yes' : 'No';
}

/* ── OWNER DOCTORS CRUD (POST & DELETE /api/hospitals/my/doctors) ─ */
function openDoctorModal(id) {
  editDoctorId = id || null;
  clearDoctorForm();
  var modal = document.getElementById('doctorModal');
  if (modal) modal.classList.add('show');
}

function closeDoctorModal() {
  var modal = document.getElementById('doctorModal');
  if (modal) modal.classList.remove('show');
  clearDoctorForm();
  editDoctorId = null;
}

function clearDoctorForm() {
  ['docName', 'docSpec', 'docQual', 'docExp', 'docFee', 'docStart', 'docEnd'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.querySelectorAll('.day').forEach(function (cb) {
    cb.checked = false;
  });
}

async function saveOwnerDoctor() {
  var name = document.getElementById('docName').value.trim();
  var spec = document.getElementById('docSpec').value.trim();
  var fee = document.getElementById('docFee').value;
  var start = document.getElementById('docStart').value;
  var end = document.getElementById('docEnd').value;
  var days = [];
  document.querySelectorAll('.day:checked').forEach(function (cb) {
    days.push(cb.value);
  });

  if (!name) {
    showToast('⚠ Enter doctor name.', 'error');
    return;
  }
  if (!spec) {
    showToast('⚠ Enter specialization.', 'error');
    return;
  }
  if (!fee) {
    showToast('⚠ Enter consultation fee.', 'error');
    return;
  }
  if (days.length === 0) {
    showToast('⚠ Select at least one visiting day.', 'error');
    return;
  }

  var res = await apiCall('/hospitals/my/doctors', 'POST', {
    name: name,
    specialization: spec,
    qualification: document.getElementById('docQual').value.trim(),
    experience: Number(document.getElementById('docExp').value) || 0,
    fee: Number(fee),
    visitingDays: days,
    startTime: start || '10:00 AM',
    endTime: end || '01:00 PM'
  });

  if (res.ok && res.data.success) {
    ownerHospitalData.doctors = res.data.doctors;
    showToast('✅ Doctor added to MongoDB!', 'success');
    closeDoctorModal();
    renderOwnerDoctors();
    updateOwnerStats();
  } else {
    showToast(res.data.message || 'Error saving doctor.', 'error');
  }
}

function renderOwnerDoctors() {
  var list = document.getElementById('doctorList');
  var empty = document.getElementById('doctorEmpty');
  if (!list) return;
  list.innerHTML = '';
  var docs = (ownerHospitalData && ownerHospitalData.doctors) || [];

  if (docs.length === 0) {
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  docs.forEach(function (d) {
    var tags = ['₹' + d.fee, (d.experience || 0) + ' yrs exp', (d.visitingDays || []).join(', ')]
      .map(function (t) {
        return '<span class="doctor-tag">' + t + '</span>';
      })
      .join('');

    var card = document.createElement('div');
    card.className = 'doctor-card';
    card.innerHTML =
      '<div class="doctor-avatar">👨‍⚕️</div>' +
      '<div class="doctor-info">' +
      '<h3>' +
      d.name +
      '</h3>' +
      '<p>' +
      d.specialization +
      (d.qualification ? ' • ' + d.qualification : '') +
      '</p>' +
      '<div class="doctor-tags">' +
      tags +
      '</div>' +
      '</div>' +
      '<div class="doctor-actions">' +
      '<button class="doc-del-btn" data-id="' +
      d._id +
      '">Delete</button>' +
      '</div>';

    card.querySelector('.doc-del-btn').addEventListener('click', async function () {
      if (!confirm('Remove ' + d.name + '?')) return;
      var delRes = await apiCall('/hospitals/my/doctors/' + d._id, 'DELETE');
      if (delRes.ok && delRes.data.success) {
        ownerHospitalData.doctors = delRes.data.doctors;
        showToast('Doctor removed.', 'success');
        renderOwnerDoctors();
        updateOwnerStats();
      }
    });

    list.appendChild(card);
  });
}

/* ── OWNER BEDS (PUT /api/hospitals/my/beds) ─────────────────── */
function loadOwnerBeds() {
  var beds = (ownerHospitalData && ownerHospitalData.beds) || {};
  document.getElementById('totalBeds').value = beds.total || 0;
  document.getElementById('availableBeds').value = beds.available || 0;
  document.getElementById('icuBeds').value = beds.icu || 0;
  document.getElementById('emergencyBeds').value = beds.emergency || 0;
  updateBedSummary(beds);
}

async function saveOwnerBeds() {
  var beds = {
    total: Number(document.getElementById('totalBeds').value) || 0,
    available: Number(document.getElementById('availableBeds').value) || 0,
    icu: Number(document.getElementById('icuBeds').value) || 0,
    emergency: Number(document.getElementById('emergencyBeds').value) || 0
  };

  var res = await apiCall('/hospitals/my/beds', 'PUT', beds);
  if (res.ok && res.data.success) {
    ownerHospitalData.beds = res.data.beds;
    updateBedSummary(beds);
    updateOwnerStats();
    showToast('✅ Bed inventory updated in MongoDB.', 'success');
  } else {
    showToast('Error updating beds.', 'error');
  }
}

function updateBedSummary(beds) {
  var sTot = document.getElementById('sumTotal');
  if (sTot) sTot.textContent = beds.total || 0;
  var sAv = document.getElementById('sumAvail');
  if (sAv) sAv.textContent = beds.available || 0;
  var sIcu = document.getElementById('sumICU');
  if (sIcu) sIcu.textContent = beds.icu || 0;
  var sEm = document.getElementById('sumEmg');
  if (sEm) sEm.textContent = beds.emergency || 0;
}

/* ── OWNER AMBULANCES (POST & DELETE /api/hospitals/my/ambulances) */
function openAmbModal() {
  var modal = document.getElementById('ambulanceModal');
  if (modal) modal.classList.add('show');
}
function closeAmbModal() {
  var modal = document.getElementById('ambulanceModal');
  if (modal) modal.classList.remove('show');
}

async function saveOwnerAmbulance() {
  var num = document.getElementById('ambNumber').value.trim();
  var type = document.getElementById('ambType').value;
  var dName = document.getElementById('driverName').value.trim();
  var dPhone = document.getElementById('driverPhone').value.trim();
  var isEm = document.getElementById('ambEmergency').value === 'Yes';
  var avail = document.getElementById('ambAvail').value;

  if (!num) {
    showToast('⚠ Enter vehicle number.', 'error');
    return;
  }

  var res = await apiCall('/hospitals/my/ambulances', 'POST', {
    vehicleNumber: num,
    type: type,
    driverName: dName,
    driverPhone: dPhone,
    isEmergency: isEm,
    availability: avail
  });

  if (res.ok && res.data.success) {
    ownerHospitalData.ambulances = res.data.ambulances;
    showToast('✅ Ambulance added to MongoDB.', 'success');
    closeAmbModal();
    renderOwnerAmbulances();
    updateOwnerStats();
  } else {
    showToast('Error saving ambulance.', 'error');
  }
}

function renderOwnerAmbulances() {
  var list = document.getElementById('ambulanceList');
  var empty = document.getElementById('ambEmpty');
  if (!list) return;
  list.innerHTML = '';
  var ambs = (ownerHospitalData && ownerHospitalData.ambulances) || [];

  if (ambs.length === 0) {
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  ambs.forEach(function (a) {
    var card = document.createElement('div');
    card.className = 'ambulance-card';
    card.innerHTML =
      '<div class="amb-icon">🚑</div>' +
      '<div class="amb-info">' +
      '<h3>' +
      a.vehicleNumber +
      ' (' +
      a.type +
      ')</h3>' +
      '<p>Driver: ' +
      (a.driverName || 'N/A') +
      ' • 📞 ' +
      (a.driverPhone || 'N/A') +
      '</p>' +
      '</div>' +
      '<span class="amb-badge avail">' +
      a.availability +
      '</span>' +
      '<button class="sec-btn amb-del-btn" data-id="' +
      a._id +
      '" style="margin-left:10px;color:var(--red);">Delete</button>';

    card.querySelector('.amb-del-btn').addEventListener('click', async function () {
      if (!confirm('Remove this ambulance?')) return;
      var delRes = await apiCall('/hospitals/my/ambulances/' + a._id, 'DELETE');
      if (delRes.ok && delRes.data.success) {
        ownerHospitalData.ambulances = delRes.data.ambulances;
        showToast('Ambulance removed.', 'success');
        renderOwnerAmbulances();
        updateOwnerStats();
      }
    });

    list.appendChild(card);
  });
}

/* ── OWNER FACILITIES (PUT /api/hospitals/my/facilities) ──────── */
function renderOwnerFacilities() {
  var grid = document.getElementById('facilityGrid');
  if (!grid) return;
  grid.innerHTML = '';
  var currentFacs = (ownerHospitalData && ownerHospitalData.facilities) || [];

  FACILITY_LIST.forEach(function (f) {
    var isChecked = currentFacs.includes(f.key);
    var card = document.createElement('div');
    card.className = 'facility-card';
    card.innerHTML =
      '<div class="facility-icon">' +
      f.icon +
      '</div>' +
      '<div class="facility-name">' +
      f.name +
      '</div>' +
      '<div class="facility-desc">' +
      f.desc +
      '</div>' +
      '<label class="toggle-switch">' +
      '<input type="checkbox" class="facility-toggle" data-key="' +
      f.key +
      '"' +
      (isChecked ? ' checked' : '') +
      '>' +
      '<span class="toggle-slider"></span>' +
      '</label>';
    grid.appendChild(card);
  });
}

async function saveOwnerFacilities() {
  var selected = [];
  document.querySelectorAll('.facility-toggle:checked').forEach(function (cb) {
    selected.push(cb.dataset.key);
  });

  var res = await apiCall('/hospitals/my/facilities', 'PUT', { facilities: selected });
  if (res.ok && res.data.success) {
    ownerHospitalData.facilities = res.data.facilities;
    showToast('✅ Facilities updated in MongoDB.', 'success');
  } else {
    showToast('Error updating facilities.', 'error');
  }
}

/* ── OWNER BLOOD BANK (PUT /api/hospitals/my/blood-bank) ──────── */
function loadOwnerBloodBank() {
  var bb = ownerHospitalData && ownerHospitalData.bloodBank;
  var toggle = document.getElementById('bloodBankToggle');
  if (toggle) toggle.checked = Boolean(bb && bb.available);
}

async function toggleOwnerBloodBank() {
  var val = this.checked;
  var res = await apiCall('/hospitals/my/blood-bank', 'PUT', { available: val });
  if (res.ok && res.data.success) {
    if (ownerHospitalData && ownerHospitalData.bloodBank) {
      ownerHospitalData.bloodBank.available = val;
    }
    updateOwnerStats();
    showToast(val ? '✅ Blood bank enabled in MongoDB.' : 'Blood bank disabled.', 'success');
  }
}

/* ================================================================
   SMOOTH SCROLL (Landing anchors)
================================================================ */
document.querySelectorAll('a[href^="#"]').forEach(function (a) {
  a.addEventListener('click', function (e) {
    var href = this.getAttribute('href');
    if (href === '#') return;
    var target = document.querySelector(href);
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth' });
    }
  });
});

/* ================================================================
   AUTO-SESSION CHECK ON STARTUP
================================================================ */
(async function () {
  var token = localStorage.getItem('healthCareToken');
  var user = JSON.parse(localStorage.getItem('healthCareUser') || 'null');

  if (token && user) {
    // Validate session with backend
    var meRes = await apiCall('/auth/me', 'GET');
    if (meRes.ok && meRes.data.success) {
      localStorage.setItem('healthCareUser', JSON.stringify(meRes.data.user));
      if (meRes.data.hospital) {
        localStorage.setItem('ownerHospital', JSON.stringify(meRes.data.hospital));
      }
      if (user.role === 'owner') showView('owner');
      else if (user.role === 'patient') showView('patient');
    }
  }
})();

// LG6 Vehicle Service Center — Frontend Application
const API_BASE = '/api';

const state = {
  token: localStorage.getItem('lg6_token') || null,
  user: JSON.parse(localStorage.getItem('lg6_user') || 'null'),
  vehicles: [],
  jobs: [],
  mechanics: []
};

const NEXT_STATUS = {
  pending: 'in_progress',
  in_progress: 'completed',
  completed: 'closed'
};

// Elements
const authView = document.getElementById('authView');
const dashboardView = document.getElementById('dashboardView');
const navUser = document.getElementById('navUser');
const userBadge = document.getElementById('userBadge');
const toastContainer = document.getElementById('toastContainer');

function showToast(message, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

async function apiRequest(endpoint, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
  const data = await res.json();

  if (!res.ok) {
    if (res.status === 401 && state.token && !endpoint.startsWith('/auth/')) {
      logout();
    }
    throw new Error(`[${res.status}] ${data.error || 'Request failed'}`);
  }
  return data;
}

function setSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem('lg6_token', token);
  localStorage.setItem('lg6_user', JSON.stringify(user));
  renderApp();
}

function logout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem('lg6_token');
  localStorage.removeItem('lg6_user');
  renderApp();
}

function activateWorkspaceSection(sectionId) {
  document.querySelectorAll('.ws-tab').forEach((b) => {
    b.classList.toggle('active', b.dataset.section === sectionId);
  });
  ['jobsSection', 'vehiclesSection', 'mechanicsSection'].forEach((id) => {
    document.getElementById(id).hidden = id !== sectionId;
  });
}

function renderApp() {
  const mechanicsTabBtn = document.getElementById('mechanicsTabBtn');
  if (state.token && state.user) {
    const isAdmin = state.user.role === 'admin';
    authView.hidden = true;
    dashboardView.hidden = false;
    navUser.hidden = false;
    userBadge.textContent = `${state.user.name} (${state.user.role})`;
    mechanicsTabBtn.hidden = !isAdmin;
    if (!isAdmin && !document.getElementById('mechanicsSection').hidden) {
      activateWorkspaceSection('jobsSection');
    }
    loadDashboardData();
  } else {
    authView.hidden = false;
    dashboardView.hidden = true;
    navUser.hidden = true;
    mechanicsTabBtn.hidden = true;
    state.mechanics = [];
  }
}

async function loadDashboardData() {
  try {
    const tasks = [fetchVehicles(), fetchJobs()];
    if (state.user?.role === 'admin') {
      tasks.push(fetchMechanicsSummary());
    }
    await Promise.all(tasks);
    updateKPIs();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function fetchVehicles(search = '') {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  const res = await apiRequest(`/vehicles${query}`);
  state.vehicles = res.data || [];
  renderVehiclesTable();
  populateVehicleDropdown();
}

async function fetchJobs() {
  const status = document.getElementById('jobStatusFilter').value;
  const myOnly = document.getElementById('myJobsOnly').checked;
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (myOnly && state.user) params.set('mechanicId', state.user.id);

  const query = params.toString() ? `?${params.toString()}` : '';
  const res = await apiRequest(`/jobs${query}`);
  state.jobs = res.data || [];
  renderJobsList();
}

async function fetchMechanicsSummary() {
  const res = await apiRequest('/jobs/mechanics-summary');
  state.mechanics = res.data || [];
  renderMechanicsTable();
}

async function refreshJobsAndSummary() {
  await fetchJobs();
  updateKPIs();
  if (state.user?.role === 'admin') {
    await fetchMechanicsSummary();
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderMechanicsTable() {
  const tbody = document.getElementById('mechanicsTableBody');
  if (!state.mechanics.length) {
    tbody.innerHTML = '<tr><td colspan="6">No mechanics registered yet.</td></tr>';
    return;
  }

  tbody.innerHTML = state.mechanics
    .map((m) => {
      const isAvailable = m.availability === 'Available';
      const badgeClass = isAvailable ? 'availability-available' : 'availability-busy';
      return `
      <tr>
        <td><strong>${escapeHtml(m.name)}</strong></td>
        <td>${escapeHtml(m.email)}</td>
        <td><span class="status-badge ${badgeClass}">${escapeHtml(m.availability)}</span></td>
        <td>${Number(m.activeJobs) || 0}</td>
        <td>${Number(m.completedJobs) || 0}</td>
        <td>${Number(m.totalJobs) || 0}</td>
      </tr>`;
    })
    .join('');
}

function updateKPIs() {
  document.getElementById('kpiVehicles').textContent = state.vehicles.length;
  const active = state.jobs.filter((j) => j.status === 'pending' || j.status === 'in_progress').length;
  const closed = state.jobs.filter((j) => j.status === 'closed').length;
  const mine = state.jobs.filter((j) => {
    const mId = typeof j.mechanicId === 'object' ? j.mechanicId?._id : j.mechanicId;
    return mId === state.user?.id;
  }).length;

  document.getElementById('kpiActiveJobs').textContent = active;
  document.getElementById('kpiMyJobs').textContent = mine;
  document.getElementById('kpiClosedJobs').textContent = closed;
}

function populateVehicleDropdown() {
  const select = document.getElementById('jobVehicleId');
  select.innerHTML = '<option value="">-- Choose Registered Vehicle --</option>';
  state.vehicles.forEach((v) => {
    const opt = document.createElement('option');
    opt.value = v._id;
    opt.textContent = `${v.registrationNumber} — ${v.make} ${v.model} (${v.ownerName})`;
    select.appendChild(opt);
  });
}

function renderVehiclesTable() {
  const tbody = document.getElementById('vehiclesTableBody');
  if (!state.vehicles.length) {
    tbody.innerHTML = '<tr><td colspan="5">No vehicles registered yet.</td></tr>';
    return;
  }

  tbody.innerHTML = state.vehicles
    .map(
      (v) => `
    <tr>
      <td><strong>${v.registrationNumber}</strong></td>
      <td>${v.make} ${v.model}</td>
      <td>${v.ownerName}</td>
      <td>${v.ownerPhone}</td>
      <td>
        ${
          state.user?.role === 'admin'
            ? `<button class="btn btn-danger btn-sm" onclick="deleteVehicle('${v._id}')">Delete</button>`
            : '<span class="subtitle">Protected</span>'
        }
      </td>
    </tr>`
    )
    .join('');
}

function renderJobsList() {
  const container = document.getElementById('jobsList');
  if (!state.jobs.length) {
    container.innerHTML = '<p class="subtitle">No service jobs match the current filter.</p>';
    return;
  }

  container.innerHTML = state.jobs
    .map((job) => {
      const veh = job.vehicleId || {};
      const mech = job.mechanicId || {};
      const next = NEXT_STATUS[job.status];
      const isClosed = job.status === 'closed';

      return `
      <div class="job-item">
        <div>
          <strong>${job.description}</strong>
          <span class="status-badge status-${job.status}">${job.status.replace('_', ' ')}</span>
          <div class="job-meta">
            Vehicle: <strong>${veh.registrationNumber || 'N/A'}</strong> (${veh.make || ''} ${veh.model || ''})
            · Mechanic: <strong>${mech.name || 'Assigned'}</strong>
            · Cost: ₹${job.cost ?? 0}
          </div>
        </div>
        <div class="job-actions">
          ${
            next
              ? `<button class="btn btn-primary btn-sm" onclick="advanceJobStatus('${job._id}', '${next}')">
                   Move to ${next.replace('_', ' ')}
                 </button>`
              : '<span class="rule-tag">Locked (Closed)</span>'
          }
          ${
            state.user?.role === 'admin' && !isClosed
              ? `<button class="btn btn-danger btn-sm" onclick="deleteJob('${job._id}')">Delete</button>`
              : ''
          }
        </div>
      </div>`;
    })
    .join('');
}

window.advanceJobStatus = async (jobId, nextStatus) => {
  try {
    await apiRequest(`/jobs/${jobId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus })
    });
    showToast(`Job moved to ${nextStatus} (200 OK)`);
    await refreshJobsAndSummary();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.deleteVehicle = async (id) => {
  try {
    await apiRequest(`/vehicles/${id}`, { method: 'DELETE' });
    showToast('Vehicle deleted (200 OK)');
    await fetchVehicles();
    updateKPIs();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.deleteJob = async (id) => {
  try {
    await apiRequest(`/jobs/${id}`, { method: 'DELETE' });
    showToast('Service job deleted (200 OK)');
    await refreshJobsAndSummary();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

// Event Listeners
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const isLogin = btn.dataset.tab === 'login';
    document.getElementById('loginForm').hidden = !isLogin;
    document.getElementById('registerForm').hidden = isLogin;
  });
});

document.querySelectorAll('.ws-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    activateWorkspaceSection(btn.dataset.section);
  });
});

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: document.getElementById('loginEmail').value,
        password: document.getElementById('loginPassword').value
      })
    });
    showToast('Logged in! JWT Bearer token stored.');
    setSession(res.token, res.user);
  } catch (err) {
    showToast(err.message, 'error');
  }
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('regName').value,
        email: document.getElementById('regEmail').value,
        password: document.getElementById('regPassword').value,
        role: document.getElementById('regRole').value
      })
    });
    showToast('Account registered & logged in (201 Created)');
    setSession(res.token, res.user);
  } catch (err) {
    showToast(err.message, 'error');
  }
});

document.getElementById('createVehicleForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await apiRequest('/vehicles', {
      method: 'POST',
      body: JSON.stringify({
        registrationNumber: document.getElementById('vehReg').value,
        make: document.getElementById('vehMake').value,
        model: document.getElementById('vehModel').value,
        ownerName: document.getElementById('vehOwner').value,
        ownerPhone: document.getElementById('vehPhone').value
      })
    });
    e.target.reset();
    showToast('Vehicle registered (201 Created)');
    await fetchVehicles();
    updateKPIs();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

document.getElementById('createJobForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await apiRequest('/jobs', {
      method: 'POST',
      body: JSON.stringify({
        vehicleId: document.getElementById('jobVehicleId').value,
        description: document.getElementById('jobDescription').value,
        cost: Number(document.getElementById('jobCost').value)
      })
    });
    e.target.reset();
    showToast('Service job created (201 Created)');
    await refreshJobsAndSummary();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

document.getElementById('logoutBtn').addEventListener('click', logout);
document.getElementById('jobStatusFilter').addEventListener('change', fetchJobs);
document.getElementById('myJobsOnly').addEventListener('change', fetchJobs);
document.getElementById('refreshJobsBtn').addEventListener('click', async () => {
  try {
    await refreshJobsAndSummary();
  } catch (err) {
    showToast(err.message, 'error');
  }
});
document.getElementById('refreshMechanicsBtn').addEventListener('click', async () => {
  try {
    await fetchMechanicsSummary();
  } catch (err) {
    showToast(err.message, 'error');
  }
});
document.getElementById('searchVehiclesBtn').addEventListener('click', () => {
  fetchVehicles(document.getElementById('vehicleSearchInput').value);
});

// Boot
renderApp();

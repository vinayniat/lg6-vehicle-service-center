// LG6 Vehicle Service Center — Frontend Application
const API_BASE = '/api';

const state = {
  token: localStorage.getItem('lg6_token') || null,
  user: JSON.parse(localStorage.getItem('lg6_user') || 'null'),
  vehicles: [],
  jobs: [],
  mechanics: [],
  users: [],
  editingJobId: null
};

const NEXT_STATUS = {
  pending: 'in_progress',
  in_progress: 'completed',
  completed: 'closed'
};

const VEHICLE_THUMBNAILS = [
  'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=240&q=80'
];

const VEHICLE_FALLBACK_THUMB =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 56' fill='none'%3E%3Crect width='80' height='56' rx='8' fill='%23e2e8f0'/%3E%3Cpath d='M21 36h38v-5l-4-8H25l-4 8v5Z' stroke='%23475569' stroke-width='2.5' stroke-linejoin='round'/%3E%3Ccircle cx='28' cy='38' r='3.5' fill='%23334155'/%3E%3Ccircle cx='52' cy='38' r='3.5' fill='%23334155'/%3E%3C/svg%3E";

function getVehicleThumbnail(vehicle) {
  const key = `${vehicle?.registrationNumber || ''}${vehicle?.make || ''}`;
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return VEHICLE_THUMBNAILS[hash % VEHICLE_THUMBNAILS.length];
}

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
  const assignMechanicGroup = document.getElementById('assignMechanicGroup');
  const jobMechanicSelect = document.getElementById('jobMechanicId');
  if (state.token && state.user) {
    const isAdmin = state.user.role === 'admin';
    authView.hidden = true;
    dashboardView.hidden = false;
    navUser.hidden = false;
    userBadge.textContent = `${state.user.name} (${state.user.role})`;
    const welcomeTitle = document.getElementById('welcomeTitle');
    const welcomeUserMeta = document.getElementById('welcomeUserMeta');
    if (welcomeTitle) {
      welcomeTitle.textContent = `Welcome back, ${state.user.name}`;
    }
    if (welcomeUserMeta) {
      welcomeUserMeta.textContent = `${state.user.name} · ${state.user.role.toUpperCase()}`;
    }
    mechanicsTabBtn.hidden = !isAdmin;
    assignMechanicGroup.hidden = !isAdmin;
    jobMechanicSelect.required = isAdmin;
    if (!isAdmin && !document.getElementById('mechanicsSection').hidden) {
      activateWorkspaceSection('jobsSection');
    }
    loadDashboardData();
  } else {
    authView.hidden = false;
    dashboardView.hidden = true;
    navUser.hidden = true;
    mechanicsTabBtn.hidden = true;
    assignMechanicGroup.hidden = true;
    jobMechanicSelect.required = false;
    state.mechanics = [];
    state.users = [];
    state.editingJobId = null;
  }
}

async function loadDashboardData() {
  try {
    if (state.user?.role === 'admin') {
      await Promise.all([fetchMechanicsSummary(), fetchStaffUsers()]);
    }
    await Promise.all([fetchVehicles(), fetchJobs()]);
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
  const params = new URLSearchParams();
  if (status) params.set('status', status);

  const query = params.toString() ? `?${params.toString()}` : '';
  const res = await apiRequest(`/jobs${query}`);
  state.jobs = res.data || [];
  renderJobsList();
}

async function fetchMechanicsSummary() {
  const res = await apiRequest('/jobs/mechanics-summary');
  state.mechanics = res.data || [];
  renderMechanicsTable();
  populateMechanicDropdown();
}

async function fetchStaffUsers() {
  const res = await apiRequest('/auth/users');
  state.users = res.data || [];
  renderStaffRolesTable();
}

async function refreshJobsAndSummary() {
  if (state.user?.role === 'admin') {
    await fetchMechanicsSummary();
  }
  await fetchJobs();
  updateKPIs();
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

function renderStaffRolesTable() {
  const tbody = document.getElementById('staffRolesTableBody');
  if (!tbody) return;
  if (!state.users.length) {
    tbody.innerHTML = '<tr><td colspan="5">No staff accounts found.</td></tr>';
    return;
  }

  const isLoggedInMainAdmin = state.users.some(
    (user) => user.isMainAdmin && String(user._id) === String(state.user?.id)
  );

  tbody.innerHTML = state.users
    .map((u) => {
      const uid = escapeHtml(u._id);
      const isSelf = String(u._id) === String(state.user?.id);
      const canRemove =
        !u.isMainAdmin && !isSelf && (u.role !== 'admin' || isLoggedInMainAdmin);
      let controlsHtml = '';

      if (u.isMainAdmin) {
        controlsHtml = `<td colspan="2"><span class="rule-tag">Main Admin (Locked)</span></td>`;
      } else if (u.role === 'admin' && !isLoggedInMainAdmin) {
        controlsHtml = `<td colspan="2"><span class="subtitle">Admin</span></td>`;
      } else {
        controlsHtml = `
        <td>
          <select id="roleSelect-${uid}" class="role-select">
            <option value="mechanic" ${u.role === 'mechanic' ? 'selected' : ''}>Mechanic</option>
            <option value="advisor" ${u.role === 'advisor' ? 'selected' : ''}>Service Advisor</option>
            <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option>
          </select>
        </td>
        <td>
          <div class="job-actions">
            <button type="button" class="btn btn-primary btn-sm" onclick="updateStaffRole('${uid}')">Save Role</button>
            ${
              canRemove
                ? `<button type="button" class="btn btn-danger btn-sm" onclick="removeStaffUser('${uid}')">Remove</button>`
                : ''
            }
          </div>
        </td>`;
      }

      return `
      <tr>
        <td><strong>${escapeHtml(u.name)}</strong></td>
        <td>${escapeHtml(u.email)}</td>
        <td><span class="status-badge role-badge">${escapeHtml(u.role)}</span></td>
        ${controlsHtml}
      </tr>`;
    })
    .join('');
}

window.removeStaffUser = async (userId) => {
  const user = state.users.find((u) => String(u._id) === String(userId));
  const staffName = user ? user.name : 'this user';
  if (!confirm(`Remove ${staffName} from workshop staff?`)) {
    return;
  }

  try {
    const res = await apiRequest(`/auth/users/${userId}`, { method: 'DELETE' });
    showToast(res.message || 'Staff member removed successfully');
    await Promise.all([fetchStaffUsers(), fetchMechanicsSummary(), fetchJobs()]);
    updateKPIs();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.updateStaffRole = async (userId) => {
  try {
    const roleSelect = document.getElementById(`roleSelect-${userId}`);
    if (!roleSelect) return;
    const role = roleSelect.value;
    await apiRequest(`/auth/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role })
    });
    showToast('Staff role updated (200 OK)');
    await Promise.all([fetchStaffUsers(), fetchMechanicsSummary()]);
    renderJobsList();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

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

function populateMechanicDropdown() {
  const select = document.getElementById('jobMechanicId');
  if (!select) return;
  const currentValue = select.value;
  const options = state.mechanics
    .map(
      (m) =>
        `<option value="${escapeHtml(m._id || m.id)}">${escapeHtml(m.name)} (${escapeHtml(m.availability)})</option>`
    )
    .join('');
  select.innerHTML = `<option value="">-- Assign to Mechanic --</option>${options}`;
  if (currentValue) {
    select.value = currentValue;
  }
}

function renderVehiclesTable() {
  const tbody = document.getElementById('vehiclesTableBody');
  if (!state.vehicles.length) {
    tbody.innerHTML = '<tr><td colspan="5">No vehicles registered yet.</td></tr>';
    return;
  }

  tbody.innerHTML = state.vehicles
    .map((v) => {
      const thumb = getVehicleThumbnail(v);
      return `
    <tr>
      <td><strong>${escapeHtml(v.registrationNumber)}</strong></td>
      <td>
        <div class="vehicle-cell">
          <img
            class="vehicle-thumb"
            src="${thumb}"
            alt="${escapeHtml(v.make)} ${escapeHtml(v.model)}"
            loading="lazy"
            onerror="this.onerror=null;this.src='${VEHICLE_FALLBACK_THUMB}'"
          />
          <span>${escapeHtml(v.make)} ${escapeHtml(v.model)}</span>
        </div>
      </td>
      <td>${escapeHtml(v.ownerName)}</td>
      <td>${escapeHtml(v.ownerPhone)}</td>
      <td>
        ${
          state.user?.role === 'admin'
            ? `<button class="btn btn-danger btn-sm" onclick="deleteVehicle('${escapeHtml(v._id)}')">Delete</button>`
            : '<span class="subtitle">Protected</span>'
        }
      </td>
    </tr>`;
    })
    .join('');
}

function renderJobsList() {
  const container = document.getElementById('jobsList');
  if (!state.jobs.length) {
    container.innerHTML = '<p class="subtitle">No service jobs match the current filter.</p>';
    return;
  }

  const isAdmin = state.user?.role === 'admin';

  container.innerHTML = state.jobs
    .map((job) => {
      const veh = job.vehicleId || {};
      const mech = job.mechanicId || {};
      const currentMechId = typeof job.mechanicId === 'object' ? job.mechanicId?._id : job.mechanicId;
      const otherMechanics = state.mechanics.filter(
        (m) => String(m._id || m.id) !== String(currentMechId || '')
      );
      const next = NEXT_STATUS[job.status];
      const isClosed = job.status === 'closed';
      const isEditing = state.editingJobId === job._id && !isClosed;

      const mechanicOptions = isAdmin
        ? otherMechanics
            .map((m) => {
              const mechanicIdValue = m._id || m.id;
              return `<option value="${escapeHtml(mechanicIdValue)}">${escapeHtml(m.name)} (${escapeHtml(m.availability)})</option>`;
            })
            .join('')
        : '';

      return `
      <div class="job-item">
        <div class="job-main">
          <img
            class="vehicle-thumb vehicle-thumb-lg"
            src="${getVehicleThumbnail(veh)}"
            alt="${escapeHtml(veh.make || 'Vehicle')} ${escapeHtml(veh.model || '')}"
            loading="lazy"
            onerror="this.onerror=null;this.src='${VEHICLE_FALLBACK_THUMB}'"
          />
          <div>
            <strong>${escapeHtml(job.description)}</strong>
            <span class="status-badge status-${escapeHtml(job.status)}">${escapeHtml(job.status.replace('_', ' '))}</span>
            <div class="job-meta">
              Vehicle: <strong>${escapeHtml(veh.registrationNumber || 'N/A')}</strong> (${escapeHtml(veh.make || '')} ${escapeHtml(veh.model || '')})
              · Mechanic: <strong>${escapeHtml(mech.name || 'Assigned')}</strong>
              · Cost: ₹${Number(job.cost) || 0}
            </div>
          </div>
        </div>
        <div class="job-actions">
          ${
            !isClosed
              ? `<button class="btn btn-outline btn-sm" onclick="startEditJob('${escapeHtml(job._id)}')">Edit</button>`
              : ''
          }
          ${
            next
              ? `<button class="btn btn-primary btn-sm" onclick="advanceJobStatus('${escapeHtml(job._id)}', '${escapeHtml(next)}')">
                   Move to ${escapeHtml(next.replace('_', ' '))}
                 </button>`
              : '<span class="rule-tag">Locked (Closed)</span>'
          }
          ${
            isAdmin && !isClosed
              ? `<button class="btn btn-danger btn-sm" onclick="deleteJob('${escapeHtml(job._id)}')">Delete</button>`
              : ''
          }
        </div>
        ${
          isEditing
            ? `<form class="job-edit-form" onsubmit="saveEditJob(event, '${escapeHtml(job._id)}')">
                 <div class="form-group">
                   <label for="editDesc-${escapeHtml(job._id)}">Description</label>
                   <input type="text" id="editDesc-${escapeHtml(job._id)}" value="${escapeHtml(job.description)}" required />
                 </div>
                 <div class="form-group">
                   <label for="editCost-${escapeHtml(job._id)}">Cost (INR)</label>
                   <input type="number" id="editCost-${escapeHtml(job._id)}" min="0" value="${Number(job.cost) || 0}" required />
                 </div>
                 ${
                   isAdmin
                     ? `<div class="form-group">
                          <label for="editMech-${escapeHtml(job._id)}">Assign Mechanic</label>
                          <select id="editMech-${escapeHtml(job._id)}">
                            <option value="">-- Keep Current --</option>
                            ${mechanicOptions}
                          </select>
                        </div>`
                     : ''
                 }
                 <div class="job-edit-actions">
                   <button type="submit" class="btn btn-primary btn-sm">Save</button>
                   <button type="button" class="btn btn-outline btn-sm" onclick="cancelEditJob()">Cancel</button>
                 </div>
               </form>`
            : ''
        }
      </div>`;
    })
    .join('');
}

window.startEditJob = (jobId) => {
  state.editingJobId = jobId;
  renderJobsList();
};

window.cancelEditJob = () => {
  state.editingJobId = null;
  renderJobsList();
};

window.saveEditJob = async (event, jobId) => {
  event.preventDefault();
  try {
    const payload = {
      description: document.getElementById(`editDesc-${jobId}`).value,
      cost: Number(document.getElementById(`editCost-${jobId}`).value)
    };
    const mechSelect = document.getElementById(`editMech-${jobId}`);
    if (state.user?.role === 'admin' && mechSelect && mechSelect.value) {
      payload.mechanicId = mechSelect.value;
    }

    await apiRequest(`/jobs/${jobId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
    state.editingJobId = null;
    showToast('Service job updated (200 OK)');
    await refreshJobsAndSummary();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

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
        role: 'mechanic'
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
    const payload = {
      vehicleId: document.getElementById('jobVehicleId').value,
      description: document.getElementById('jobDescription').value,
      cost: Number(document.getElementById('jobCost').value)
    };
    const mechanicSelect = document.getElementById('jobMechanicId');
    if (state.user?.role === 'admin') {
      if (!mechanicSelect || !mechanicSelect.value) {
        showToast('Please assign a mechanic before creating the job.', 'error');
        return;
      }
      payload.mechanicId = mechanicSelect.value;
    }

    await apiRequest('/jobs', {
      method: 'POST',
      body: JSON.stringify(payload)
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
document.getElementById('refreshJobsBtn').addEventListener('click', async () => {
  try {
    await refreshJobsAndSummary();
  } catch (err) {
    showToast(err.message, 'error');
  }
});
document.getElementById('refreshMechanicsBtn').addEventListener('click', async () => {
  try {
    await Promise.all([fetchMechanicsSummary(), fetchStaffUsers()]);
  } catch (err) {
    showToast(err.message, 'error');
  }
});
document.getElementById('searchVehiclesBtn').addEventListener('click', () => {
  fetchVehicles(document.getElementById('vehicleSearchInput').value);
});

// Boot
renderApp();

/* ========================================
   TASKLY — script.js
   Full CRUD + LocalStorage + Search/Filter
   ======================================== */

'use strict';

// ── STATE ─────────────────────────────────
let tasks = [];
let currentFilter = 'all';
let searchQuery = '';
let pendingDeleteId = null;
let pendingEditId = null;

// ── DOM REFS ──────────────────────────────
const taskInput     = document.getElementById('taskInput');
const addTaskBtn    = document.getElementById('addTaskBtn');
const addError      = document.getElementById('addError');
const addCharCounter = document.getElementById('addCharCounter');
const taskList      = document.getElementById('taskList');
const emptyState    = document.getElementById('emptyState');
const emptySubtext  = document.getElementById('emptySubtext');
const searchInput   = document.getElementById('searchInput');
const searchClear   = document.getElementById('searchClear');
const clearAllBtn   = document.getElementById('clearAllBtn');
const filterBtns    = document.querySelectorAll('.filter-btn');

const countTotal     = document.getElementById('countTotal');
const countPending   = document.getElementById('countPending');
const countCompleted = document.getElementById('countCompleted');
const progressFill   = document.getElementById('progressFill');
const progressLabel  = document.getElementById('progressLabel');

const editTaskInput   = document.getElementById('editTaskInput');
const editCharCounter = document.getElementById('editCharCounter');
const editError       = document.getElementById('editError');
const saveEditBtn     = document.getElementById('saveEditBtn');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const confirmClearBtn  = document.getElementById('confirmClearBtn');

const toastEl      = document.getElementById('liveToast');
const toastMessage = document.getElementById('toastMessage');
const headerDate   = document.getElementById('headerDate');

// Bootstrap modal instances
const deleteModal  = new bootstrap.Modal(document.getElementById('deleteModal'));
const clearAllModal = new bootstrap.Modal(document.getElementById('clearAllModal'));
const editModal    = new bootstrap.Modal(document.getElementById('editModal'));

// ── INIT ──────────────────────────────────
function init() {
  setHeaderDate();
  loadFromStorage();
  render();
  bindEvents();
}

function setHeaderDate() {
  const now = new Date();
  const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  headerDate.textContent = now.toLocaleDateString('en-US', opts);
}

// ── STORAGE ───────────────────────────────
function loadFromStorage() {
  try {
    const stored = localStorage.getItem('taskly_tasks');
    tasks = stored ? JSON.parse(stored) : [];
    if (!Array.isArray(tasks)) tasks = [];
  } catch {
    tasks = [];
  }
}

function saveToStorage() {
  localStorage.setItem('taskly_tasks', JSON.stringify(tasks));
}

// ── CRUD ──────────────────────────────────
function addTask(title) {
  const task = {
    id: Date.now().toString(),
    title: title.trim(),
    completed: false,
    createdAt: new Date().toISOString(),
  };
  tasks.unshift(task);
  saveToStorage();
  render();
  showToast('Task added successfully!', 'success');
}

function deleteTask(id) {
  const item = document.querySelector(`.task-item[data-id="${id}"]`);
  if (item) {
    item.classList.add('removing');
    setTimeout(() => {
      tasks = tasks.filter(t => t.id !== id);
      saveToStorage();
      render();
    }, 290);
  } else {
    tasks = tasks.filter(t => t.id !== id);
    saveToStorage();
    render();
  }
  showToast('Task deleted.', 'info');
}

function updateTask(id, newTitle) {
  const task = tasks.find(t => t.id === id);
  if (task) {
    task.title = newTitle.trim();
    task.updatedAt = new Date().toISOString();
    saveToStorage();
    render();
    showToast('Task updated!', 'success');
  }
}

function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (task) {
    task.completed = !task.completed;
    saveToStorage();
    updateStats();
    const el = document.querySelector(`.task-item[data-id="${id}"]`);
    if (el) {
      el.classList.toggle('completed', task.completed);
      el.querySelector('.task-title').classList.toggle('text-decoration-none');
      const badge = el.querySelector('.task-badge');
      if (task.completed) {
        badge.className = 'task-badge done';
        badge.innerHTML = '<i class="bi bi-check2"></i> Done';
      } else {
        badge.className = 'task-badge pending';
        badge.innerHTML = '<i class="bi bi-clock"></i> Pending';
      }
    }
    if (currentFilter !== 'all') render(); // re-filter
  }
}

function clearAll() {
  tasks = [];
  saveToStorage();
  render();
  showToast('All tasks cleared.', 'info');
}

// ── RENDER ────────────────────────────────
function getFilteredTasks() {
  return tasks.filter(t => {
    const matchFilter =
      currentFilter === 'all' ||
      (currentFilter === 'completed' && t.completed) ||
      (currentFilter === 'pending' && !t.completed);
    const matchSearch = !searchQuery || t.title.toLowerCase().includes(searchQuery.toLowerCase());
    return matchFilter && matchSearch;
  });
}

function render() {
  const filtered = getFilteredTasks();
  taskList.innerHTML = '';

  if (filtered.length === 0) {
    emptyState.style.display = 'block';
    if (searchQuery) {
      emptySubtext.textContent = `No tasks match "${searchQuery}".`;
    } else if (currentFilter !== 'all') {
      emptySubtext.textContent = `No ${currentFilter} tasks yet.`;
    } else {
      emptySubtext.textContent = 'No tasks yet. Add one above to get started.';
    }
  } else {
    emptyState.style.display = 'none';
    filtered.forEach((task, index) => {
      const el = createTaskEl(task, index);
      taskList.appendChild(el);
    });
  }

  updateStats();
}

function createTaskEl(task, index) {
  const div = document.createElement('div');
  div.className = `task-item${task.completed ? ' completed' : ''}`;
  div.dataset.id = task.id;
  div.style.animationDelay = `${Math.min(index * 40, 300)}ms`;

  const date = new Date(task.createdAt);
  const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const timeStr = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  div.innerHTML = `
    <div class="task-check-wrap">
      <input type="checkbox" class="task-check" ${task.completed ? 'checked' : ''} aria-label="Mark as completed" />
    </div>
    <div class="task-content">
      <div class="task-title">${escapeHtml(task.title)}</div>
      <div class="task-meta">
        Added ${dateStr} at ${timeStr}
        <span class="task-badge ${task.completed ? 'done' : 'pending'}">
          <i class="bi bi-${task.completed ? 'check2' : 'clock'}"></i>
          ${task.completed ? 'Done' : 'Pending'}
        </span>
      </div>
    </div>
    <div class="task-actions">
      <button class="task-btn edit" title="Edit task" aria-label="Edit task">
        <i class="bi bi-pencil"></i>
      </button>
      <button class="task-btn delete" title="Delete task" aria-label="Delete task">
        <i class="bi bi-trash3"></i>
      </button>
    </div>
  `;

  // Events
  div.querySelector('.task-check').addEventListener('change', () => toggleTask(task.id));
  div.querySelector('.task-btn.edit').addEventListener('click', () => openEdit(task.id));
  div.querySelector('.task-btn.delete').addEventListener('click', () => openDelete(task.id));

  return div;
}

function updateStats() {
  const total = tasks.length;
  const completed = tasks.filter(t => t.completed).length;
  const pending = total - completed;
  const pct = total === 0 ? 0 : Math.round((completed / total) * 100);

  countTotal.textContent = total;
  countPending.textContent = pending;
  countCompleted.textContent = completed;
  progressFill.style.width = pct + '%';
  progressLabel.textContent = pct + '% done';
}

// ── MODALS ────────────────────────────────
function openDelete(id) {
  pendingDeleteId = id;
  deleteModal.show();
}

function openEdit(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  pendingEditId = id;
  editTaskInput.value = task.title;
  updateCharCounter(editTaskInput, editCharCounter);
  editError.classList.remove('visible');
  editModal.show();
  setTimeout(() => editTaskInput.focus(), 300);
}

// ── EVENTS ────────────────────────────────
function bindEvents() {
  // Add task
  addTaskBtn.addEventListener('click', handleAdd);
  taskInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') handleAdd();
  });
  taskInput.addEventListener('input', () => {
    updateCharCounter(taskInput, addCharCounter);
    if (taskInput.value.trim()) addError.classList.remove('visible');
  });

  // Edit modal
  editTaskInput.addEventListener('input', () => {
    updateCharCounter(editTaskInput, editCharCounter);
    if (editTaskInput.value.trim()) editError.classList.remove('visible');
  });
  editTaskInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') handleSaveEdit();
  });
  saveEditBtn.addEventListener('click', handleSaveEdit);

  // Delete confirm
  confirmDeleteBtn.addEventListener('click', () => {
    deleteModal.hide();
    if (pendingDeleteId) deleteTask(pendingDeleteId);
    pendingDeleteId = null;
  });

  // Clear all confirm
  confirmClearBtn.addEventListener('click', () => {
    clearAllModal.hide();
    clearAll();
  });

  clearAllBtn.addEventListener('click', () => {
    if (tasks.length === 0) { showToast('No tasks to clear.', 'info'); return; }
    clearAllModal.show();
  });

  // Search
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    searchClear.style.display = searchQuery ? 'block' : 'none';
    render();
  });

  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    searchClear.style.display = 'none';
    render();
    searchInput.focus();
  });

  // Filter
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      render();
    });
  });
}

function handleAdd() {
  const val = taskInput.value.trim();
  if (!val) {
    addError.classList.add('visible');
    taskInput.focus();
    shakeInput(taskInput);
    return;
  }
  addTask(val);
  taskInput.value = '';
  addCharCounter.textContent = '0 / 120';
  addError.classList.remove('visible');
  taskInput.focus();
}

function handleSaveEdit() {
  const val = editTaskInput.value.trim();
  if (!val) {
    editError.classList.add('visible');
    editTaskInput.focus();
    shakeInput(editTaskInput);
    return;
  }
  editModal.hide();
  updateTask(pendingEditId, val);
  pendingEditId = null;
}

// ── HELPERS ───────────────────────────────
function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

function updateCharCounter(input, counter) {
  const len = input.value.length;
  const max = parseInt(input.getAttribute('maxlength')) || 120;
  counter.textContent = `${len} / ${max}`;
  if (len >= max * 0.9) counter.classList.add('warn');
  else counter.classList.remove('warn');
}

function showToast(msg, type = 'info') {
  toastMessage.textContent = msg;
  toastEl.className = `toast align-items-center border-0 ${type}`;
  const bsToast = bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 2800 });
  bsToast.show();
}

function shakeInput(input) {
  input.style.animation = 'none';
  input.style.transform = 'translateX(-6px)';
  setTimeout(() => { input.style.transform = 'translateX(6px)'; }, 80);
  setTimeout(() => { input.style.transform = 'translateX(-4px)'; }, 160);
  setTimeout(() => { input.style.transform = 'translateX(0)'; }, 240);
}

// ── START ─────────────────────────────────
init();

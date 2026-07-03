/* ==========================================================================
   FLOWLIST — APPLICATION LOGIC
   Vanilla JS (ES6). Organized by: state, storage, rendering, events, utils.
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------
     1. CONSTANTS & STATE
     ------------------------------------------------------------------ */
  const STORAGE_KEY = 'flowlist_tasks';
  const THEME_KEY = 'flowlist_theme';
  const MAX_CHARS = 120;
  const UNDO_WINDOW_MS = 5000;

  const PRIORITY_WEIGHT = { high: 0, medium: 1, low: 2 };

  /** @type {{id:number, task:string, completed:boolean, priority:string, createdAt:string}[]} */
  let tasks = [];

  let currentFilter = 'all';      // 'all' | 'pending' | 'completed'
  let currentSort = 'newest';     // 'newest' | 'oldest' | 'priority' | 'az'
  let searchTerm = '';

  let pendingDeleteUndo = null;   // holds { task, timeoutId } for single-delete undo

  /* ------------------------------------------------------------------
     2. DOM REFERENCES
     ------------------------------------------------------------------ */
  const $ = (sel) => document.querySelector(sel);

  const loader = $('#loader');
  const toastContainer = $('#toast-container');

  const themeToggle = $('#theme-toggle');

  const statTotal = $('#stat-total');
  const statCompleted = $('#stat-completed');
  const statPending = $('#stat-pending');
  const statPercent = $('#stat-percent');
  const progressRingFill = $('#progress-ring-fill');

  const taskForm = $('#task-form');
  const taskInput = $('#task-input');
  const charCounter = $('#char-counter');
  const prioritySelect = $('#priority-select');
  const inputHint = $('#input-hint');

  const searchInput = $('#search-input');
  const filterTabs = document.querySelectorAll('.filter-tab');
  const sortSelect = $('#sort-select');

  const taskListEl = $('#task-list');
  const emptyState = $('#empty-state');
  const emptyTitle = $('#empty-title');
  const emptySubtitle = $('#empty-subtitle');

  const clearCompletedBtn = $('#clear-completed-btn');
  const deleteAllBtn = $('#delete-all-btn');

  const modalOverlay = $('#modal-overlay');
  const modalCancel = $('#modal-cancel');
  const modalConfirm = $('#modal-confirm');

  /* ------------------------------------------------------------------
     3. STORAGE HELPERS
     ------------------------------------------------------------------ */
  function loadTasksFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      tasks = raw ? JSON.parse(raw) : [];
    } catch (err) {
      console.error('Flowlist: could not read saved tasks.', err);
      tasks = [];
    }
  }

  function saveTasksToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (err) {
      console.error('Flowlist: could not save tasks.', err);
      showToast('Could not save — storage may be full.', 'warning');
    }
  }

  function loadThemeFromStorage() {
    const saved = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = saved || (prefersDark ? 'dark' : 'light');
    applyTheme(theme);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    themeToggle.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    themeToggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    localStorage.setItem(THEME_KEY, theme);
  }

  /* ------------------------------------------------------------------
     4. UTILITIES
     ------------------------------------------------------------------ */
  function generateId() {
    return Date.now() + Math.floor(Math.random() * 1000);
  }

  function todayISO() {
    return new Date().toISOString().split('T')[0];
  }

  function formatDate(isoString) {
    const date = new Date(isoString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  /** Escapes HTML to prevent injection when rendering user-typed text. */
  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function normalize(str) {
    return str.trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function debounce(fn, delay) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  /* ------------------------------------------------------------------
     5. TOAST NOTIFICATIONS
     ------------------------------------------------------------------ */
  function showToast(message, type = 'default', undoCallback = null) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');

    const icons = {
      success: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
      warning: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4M12 17h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/></svg>',
      default: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>',
    };

    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.default}</span>
      <span class="toast-message">${escapeHTML(message)}</span>
    `;

    if (undoCallback) {
      const undoBtn = document.createElement('button');
      undoBtn.className = 'toast-undo';
      undoBtn.type = 'button';
      undoBtn.textContent = 'Undo';
      undoBtn.addEventListener('click', () => {
        undoCallback();
        dismissToast(toast);
      });
      toast.appendChild(undoBtn);
    }

    toastContainer.appendChild(toast);
    const autoDismiss = setTimeout(() => dismissToast(toast), UNDO_WINDOW_MS);
    toast.dataset.timeoutId = autoDismiss;
  }

  function dismissToast(toast) {
    if (!toast.isConnected) return;
    clearTimeout(toast.dataset.timeoutId);
    toast.classList.add('is-leaving');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  }

  /* ------------------------------------------------------------------
     6. TASK OPERATIONS (CRUD)
     ------------------------------------------------------------------ */
  function addTask(text, priority) {
    const trimmed = text.trim();

    if (!trimmed) {
      showInputHint('Type something before adding a task.');
      return false;
    }
    const isDuplicate = tasks.some((t) => normalize(t.task) === normalize(trimmed));
    if (isDuplicate) {
      showInputHint('That task already exists.');
      return false;
    }

    const newTask = {
      id: generateId(),
      task: trimmed,
      completed: false,
      priority: priority || 'medium',
      createdAt: todayISO(),
    };

    tasks.unshift(newTask);
    saveTasksToStorage();
    renderTasks();
    showToast('Task added.', 'success');
    return true;
  }

  function deleteTask(id) {
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) return;

    const [removedTask] = tasks.splice(index, 1);
    saveTasksToStorage();
    animateTaskRemoval(id, () => renderTasks());

    showToast('Task deleted.', 'default', () => {
      tasks.splice(index, 0, removedTask);
      saveTasksToStorage();
      renderTasks();
    });
  }

  function toggleTaskCompleted(id) {
    const t = tasks.find((t) => t.id === id);
    if (!t) return;
    t.completed = !t.completed;
    saveTasksToStorage();
    renderTasks();
  }

  function editTask(id, newText) {
    const trimmed = newText.trim();
    if (!trimmed) {
      showToast('Task cannot be empty.', 'warning');
      renderTasks();
      return;
    }
    const isDuplicate = tasks.some((t) => t.id !== id && normalize(t.task) === normalize(trimmed));
    if (isDuplicate) {
      showToast('Another task already has this text.', 'warning');
      renderTasks();
      return;
    }
    const t = tasks.find((t) => t.id === id);
    if (!t) return;
    t.task = trimmed;
    saveTasksToStorage();
    renderTasks();
    showToast('Task updated.', 'success');
  }

  function clearCompleted() {
    const removed = tasks.filter((t) => t.completed);
    if (removed.length === 0) {
      showToast('No completed tasks to clear.', 'default');
      return;
    }
    tasks = tasks.filter((t) => !t.completed);
    saveTasksToStorage();
    renderTasks();
    showToast(`${removed.length} completed task${removed.length > 1 ? 's' : ''} cleared.`, 'success', () => {
      tasks = [...tasks, ...removed];
      saveTasksToStorage();
      renderTasks();
    });
  }

  function deleteAllTasks() {
    tasks = [];
    saveTasksToStorage();
    renderTasks();
    showToast('All tasks deleted.', 'default');
  }

  /* ------------------------------------------------------------------
     7. FILTER / SEARCH / SORT PIPELINE
     ------------------------------------------------------------------ */
  function getVisibleTasks() {
    let list = [...tasks];

    // Filter
    if (currentFilter === 'pending') list = list.filter((t) => !t.completed);
    if (currentFilter === 'completed') list = list.filter((t) => t.completed);

    // Search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      list = list.filter((t) => t.task.toLowerCase().includes(term));
    }

    // Sort
    switch (currentSort) {
      case 'oldest':
        list.sort((a, b) => a.id - b.id);
        break;
      case 'priority':
        list.sort((a, b) => PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]);
        break;
      case 'az':
        list.sort((a, b) => a.task.localeCompare(b.task));
        break;
      case 'newest':
      default:
        list.sort((a, b) => b.id - a.id);
    }

    return list;
  }

  /* ------------------------------------------------------------------
     8. RENDERING
     ------------------------------------------------------------------ */
  function renderTasks() {
    const visible = getVisibleTasks();

    taskListEl.innerHTML = '';

    if (visible.length === 0) {
      emptyState.hidden = false;
      setEmptyStateMessage();
    } else {
      emptyState.hidden = true;
      const fragment = document.createDocumentFragment();
      visible.forEach((t) => fragment.appendChild(buildTaskElement(t)));
      taskListEl.appendChild(fragment);
    }

    updateStats();
  }

  function setEmptyStateMessage() {
    if (searchTerm) {
      emptyTitle.textContent = 'No matching tasks';
      emptySubtitle.textContent = `Nothing found for "${searchTerm}". Try a different search.`;
    } else if (currentFilter === 'completed') {
      emptyTitle.textContent = 'Nothing completed yet';
      emptySubtitle.textContent = 'Tasks you finish will show up here.';
    } else if (currentFilter === 'pending') {
      emptyTitle.textContent = 'All caught up!';
      emptySubtitle.textContent = 'You have no pending tasks. Enjoy the calm.';
    } else {
      emptyTitle.textContent = 'No tasks yet';
      emptySubtitle.textContent = 'Add your first task above and start your day with a plan.';
    }
  }

  function buildTaskElement(t) {
    const li = document.createElement('li');
    li.className = `task-item${t.completed ? ' is-completed' : ''}`;
    li.dataset.id = t.id;
    li.dataset.priority = t.priority;

    li.innerHTML = `
      <label class="task-checkbox">
        <input type="checkbox" ${t.completed ? 'checked' : ''} aria-label="Mark ${escapeHTML(t.task)} as ${t.completed ? 'pending' : 'completed'}" />
        <span class="checkbox-visual">
          <svg viewBox="0 0 24 24"><path d="M5 12l5 5L19 7"/></svg>
        </span>
      </label>

      <div class="task-body">
        <p class="task-text">${escapeHTML(t.task)}</p>
        <div class="task-meta">
          <span class="priority-badge priority-badge--${t.priority}">${t.priority}</span>
          <span class="task-date">${formatDate(t.createdAt)}</span>
        </div>
      </div>

      <div class="task-actions">
        <button class="task-action-btn edit-btn" type="button" aria-label="Edit task">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
        </button>
        <button class="task-action-btn delete-btn" type="button" aria-label="Delete task">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
        </button>
      </div>
    `;

    // Wire up events for this task
    li.querySelector('.task-checkbox input').addEventListener('change', () => toggleTaskCompleted(t.id));
    li.querySelector('.delete-btn').addEventListener('click', () => deleteTask(t.id));
    li.querySelector('.edit-btn').addEventListener('click', () => enterEditMode(li, t));

    return li;
  }

  function animateTaskRemoval(id, onComplete) {
    const el = taskListEl.querySelector(`[data-id="${id}"]`);
    if (!el) { onComplete(); return; }
    el.classList.add('is-leaving');
    el.addEventListener('animationend', onComplete, { once: true });
  }

  function enterEditMode(li, t) {
    const body = li.querySelector('.task-body');
    body.innerHTML = `<input type="text" class="task-edit-input" value="${escapeHTML(t.task)}" maxlength="${MAX_CHARS}" aria-label="Edit task text" />`;
    const input = body.querySelector('.task-edit-input');
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);

    const commit = () => editTask(t.id, input.value);
    input.addEventListener('blur', commit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
      if (e.key === 'Escape') { e.preventDefault(); renderTasks(); }
    });
  }

  /* ------------------------------------------------------------------
     9. STATS
     ------------------------------------------------------------------ */
  function updateStats() {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const pending = total - completed;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

    statTotal.textContent = total;
    statCompleted.textContent = completed;
    statPending.textContent = pending;
    statPercent.textContent = `${percent}%`;

    const circumference = 119.4; // 2 * PI * r(19)
    const offset = circumference - (percent / 100) * circumference;
    progressRingFill.style.strokeDashoffset = offset;
  }

  /* ------------------------------------------------------------------
     10. INPUT HINT (validation message)
     ------------------------------------------------------------------ */
  let hintTimeout;
  function showInputHint(message) {
    inputHint.textContent = message;
    inputHint.classList.add('is-visible');
    taskInput.classList.add('is-visible');
    clearTimeout(hintTimeout);
    hintTimeout = setTimeout(() => inputHint.classList.remove('is-visible'), 2400);
  }

  /* ------------------------------------------------------------------
     11. MODAL (delete-all confirmation)
     ------------------------------------------------------------------ */
  function openModal() {
    modalOverlay.hidden = false;
    modalConfirm.focus();
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    modalOverlay.hidden = true;
    document.body.style.overflow = '';
    deleteAllBtn.focus();
  }

  /* ------------------------------------------------------------------
     12. EVENT LISTENERS
     ------------------------------------------------------------------ */
  function bindEvents() {
    // Add task
    taskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const added = addTask(taskInput.value, prioritySelect.value);
      if (added) {
        taskInput.value = '';
        updateCharCounter();
        taskInput.focus();
      }
    });

    // Character counter
    taskInput.addEventListener('input', updateCharCounter);
    function updateCharCounter() {
      const len = taskInput.value.length;
      charCounter.textContent = `${len}/${MAX_CHARS}`;
      charCounter.classList.toggle('is-near-limit', len >= MAX_CHARS * 0.85 && len < MAX_CHARS);
      charCounter.classList.toggle('is-at-limit', len >= MAX_CHARS);
    }

    // Search (debounced)
    searchInput.addEventListener('input', debounce((e) => {
      searchTerm = e.target.value.trim();
      renderTasks();
    }, 200));

    // Filter tabs
    filterTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        filterTabs.forEach((t) => { t.classList.remove('is-active'); t.setAttribute('aria-selected', 'false'); });
        tab.classList.add('is-active');
        tab.setAttribute('aria-selected', 'true');
        currentFilter = tab.dataset.filter;
        renderTasks();
      });
    });

    // Sort
    sortSelect.addEventListener('change', (e) => {
      currentSort = e.target.value;
      renderTasks();
    });

    // Bulk actions
    clearCompletedBtn.addEventListener('click', clearCompleted);
    deleteAllBtn.addEventListener('click', () => {
      if (tasks.length === 0) {
        showToast('There are no tasks to delete.', 'default');
        return;
      }
      openModal();
    });

    modalCancel.addEventListener('click', closeModal);
    modalConfirm.addEventListener('click', () => {
      deleteAllTasks();
      closeModal();
    });
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modalOverlay.hidden) closeModal();
    });

    // Theme toggle
    themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });
  }

  /* ------------------------------------------------------------------
     13. INIT
     ------------------------------------------------------------------ */
  function init() {
    loadThemeFromStorage();
    loadTasksFromStorage();
    bindEvents();
    renderTasks();

    // Startup loader: brief, deliberate delay so the loading state is visible
    window.setTimeout(() => loader.classList.add('is-hidden'), 550);
  }

  document.addEventListener('DOMContentLoaded', init);
})();

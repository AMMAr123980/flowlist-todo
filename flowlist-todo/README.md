# Flowlist — Modern To-Do List Web App

A clean, responsive, production-quality to-do list application built with plain HTML, CSS, and JavaScript — no frameworks, no build tools. Designed as a productivity-dashboard-style task manager in the spirit of Todoist, Microsoft To Do, and Linear.

![Flowlist status](https://img.shields.io/badge/status-complete-1fb676) ![No frameworks](https://img.shields.io/badge/frameworks-none-ee4d70)

---

## ✨ Features

### Core
- Add, edit, delete, and complete tasks
- Data persists in **Local Storage** — survives page refresh
- Filter tasks: **All / Pending / Completed**
- Live counts for total, completed, and pending tasks
- **Clear completed** and **Delete all tasks** (with confirmation modal)
- Blocks empty submissions and duplicate task text
- Add tasks by pressing **Enter** or clicking **Add task**

### Extra
- 🌗 **Light / dark mode**, saved to Local Storage and defaulting to system preference
- 🚦 **Task priority** (High / Medium / Low) with color-coded badges and card accents
- 🔍 **Live search** across all tasks
- ↕️ **Sort** by newest, oldest, priority, or alphabetically
- 🔔 **Toast notifications** for every action, several with an **Undo** option
- ⚠️ **Confirmation modal** before destructive bulk deletes
- 🔡 **Character counter** while typing (120-character limit)
- 🖼️ **Illustrated empty state** that adapts its message to the active filter/search
- ⏳ **Startup loading animation**
- 📅 Automatic task creation date
- ♻️ Animated checkbox, task enter/exit transitions, hover and button micro-interactions
- 📱 Fully responsive: desktop, tablet, and mobile layouts

---

## 🛠 Technologies used

- **HTML5** — semantic structure, ARIA attributes
- **CSS3** — custom properties (design tokens), Flexbox, CSS Grid, keyframe animations, no framework
- **Vanilla JavaScript (ES6+)** — modules-by-convention (IIFE), `localStorage` API, no external libraries

---

## 📁 Folder structure

```
flowlist-todo/
├── index.html            # App markup
├── css/
│   └── style.css         # Design tokens, layout, components, animations, responsive rules
├── js/
│   └── script.js         # App state, storage, rendering, and event handling
├── assets/
│   ├── icons/             # (reserved — icons are currently inline SVG)
│   └── images/            # (reserved for future use)
└── README.md
```

---

## 🚀 Installation

No build step or dependencies required.

1. Download or clone this folder.
2. Open `index.html` directly in any modern browser, **or**
3. Serve it locally for the best experience:
   ```bash
   cd flowlist-todo
   python3 -m http.server 8000
   ```
   Then visit `http://localhost:8000`.

---

## 📖 Usage

1. Type a task into the input field, choose a priority, and press **Enter** or click **Add task**.
2. Click a task's checkbox to mark it complete — click again to undo.
3. Use the pencil icon to edit a task inline; press **Enter** to save or **Esc** to cancel.
4. Use the trash icon to delete a single task (a toast lets you **Undo** for a few seconds).
5. Use the **search bar** to filter by text, the **All / Pending / Completed** tabs to filter by status, and the **sort dropdown** to reorder the list.
6. Use **Clear completed** to remove finished tasks, or **Delete all tasks** to reset the list (both are recoverable/confirmed before they run).
7. Toggle the sun/moon icon in the header to switch between light and dark mode — your choice is remembered.

---

## 🗃 Data model

Tasks are stored in Local Storage under the key `flowlist_tasks` as an array of objects:

```json
[
  {
    "id": 1735891200123,
    "task": "Complete internship project",
    "completed": false,
    "priority": "high",
    "createdAt": "2026-07-03"
  }
]
```

---

## 📸 Screenshots

_Add screenshots or a screen recording of the app here before submitting, e.g.:_

| Light mode | Dark mode |
|---|---|
| `screenshots/light.png` | `screenshots/dark.png` |

| Empty state | Delete-all confirmation |
|---|---|
| `screenshots/empty-state.png` | `screenshots/confirm-modal.png` |

---

## 🔭 Future improvements

- Drag-and-drop task reordering
- Due dates and reminder notifications
- Sub-tasks / checklists within a task
- Tags and custom categories in addition to priority
- Export / import tasks as JSON or CSV
- Multi-device sync via a backend (currently local-only by design)
- Recurring tasks

---

## 👤 Author

Built as an internship portfolio project to demonstrate responsive design, accessible markup, and clean vanilla-JavaScript application structure.

**Stack:** HTML5 · CSS3 · JavaScript (ES6) — zero external frameworks or libraries.

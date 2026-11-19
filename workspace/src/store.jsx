import { createContext, useContext, useEffect, useReducer } from 'react';
import { addDays, startOfWeek, toDateKey } from './date.js';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
export const newBlock = (type = 'p', text = '') => ({ id: uid(), type, text, checked: false });

const STORAGE_KEY = 'workspace-app-v1';

export const CAL_COLORS = ['#2f80ed', '#eb5757', '#27ae60', '#f2994a', '#9b51e0', '#56ccf2', '#e0609c', '#828282'];

function seed() {
  const week = startOfWeek(new Date());
  const at = (dayOffset, h, m = 0) => {
    const d = addDays(week, dayOffset);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const welcome = uid();
  const tasks = uid();
  const notes = uid();
  const statusProp = 'status';
  const dateProp = 'date';
  const tagsProp = 'tags';
  const rows = [
    ['Design landing page', 'In progress', 1, 'Design'],
    ['Write API docs', 'To do', 3, 'Dev'],
    ['Weekly review', 'Done', 0, 'Admin'],
    ['Ship v1.0', 'To do', 5, 'Dev'],
  ].map(([title, status, day, tag]) => ({
    id: uid(),
    type: 'doc',
    title,
    icon: '📄',
    parentId: tasks,
    favorite: false,
    blocks: [newBlock('p', '')],
    props: { [statusProp]: status, [dateProp]: toDateKey(addDays(week, day)), [tagsProp]: tag },
    createdAt: Date.now(),
  }));

  const pages = {
    [welcome]: {
      id: welcome,
      type: 'doc',
      title: 'Welcome',
      icon: '👋',
      parentId: null,
      favorite: true,
      createdAt: Date.now(),
      blocks: [
        newBlock('h1', 'Getting started'),
        newBlock('p', 'This workspace combines block-based pages and a calendar. Everything is saved in your browser.'),
        newBlock('h2', 'Editor tips'),
        { ...newBlock('todo', 'Type "/" for the block menu'), checked: true },
        newBlock('todo', 'Markdown shortcuts: "# ", "## ", "- ", "1. ", "[] ", "> ", "```", "---"'),
        newBlock('todo', 'Drag the ⋮⋮ handle to reorder blocks'),
        newBlock('todo', 'Press Ctrl/⌘ + K to search everything'),
        newBlock('h2', 'Calendar tips'),
        newBlock('ul', 'Drag on the week grid to create an event'),
        newBlock('ul', 'Drag events to move them, drag the bottom edge to resize'),
        newBlock('ul', 'Keyboard: T = today, D/W/M = view, J/K or ←/→ = navigate, C = create'),
        newBlock('ul', 'Database rows with a date show up on the calendar'),
        { ...newBlock('callout', 'Attach notes to any event — they become pages here.') },
      ],
    },
    [tasks]: {
      id: tasks,
      type: 'database',
      title: 'Tasks',
      icon: '✅',
      parentId: null,
      favorite: true,
      createdAt: Date.now(),
      view: 'table',
      blocks: [],
      schema: [
        { id: statusProp, name: 'Status', type: 'select', options: ['To do', 'In progress', 'Done'] },
        { id: dateProp, name: 'Date', type: 'date' },
        { id: tagsProp, name: 'Tag', type: 'text' },
      ],
    },
    [notes]: {
      id: notes,
      type: 'doc',
      title: 'Meeting notes',
      icon: '📝',
      parentId: null,
      favorite: false,
      createdAt: Date.now(),
      blocks: [newBlock('p', 'Notes attached to calendar events will appear under this page.')],
    },
  };
  rows.forEach((r) => (pages[r.id] = r));

  const calendars = [
    { id: 'personal', name: 'Personal', color: CAL_COLORS[0], visible: true },
    { id: 'work', name: 'Work', color: CAL_COLORS[2], visible: true },
  ];
  const evs = [
    ['Team standup', 1, 9, 0, 9, 30, 'work'],
    ['Design review', 2, 13, 0, 14, 30, 'work'],
    ['Lunch with Mai', 3, 12, 0, 13, 0, 'personal'],
    ['Gym', 4, 18, 0, 19, 0, 'personal'],
    ['Sprint planning', 1, 10, 0, 11, 30, 'work'],
  ];
  const events = {};
  evs.forEach(([title, d, sh, sm, eh, em, cal]) => {
    const id = uid();
    events[id] = {
      id,
      title,
      start: at(d, sh, sm),
      end: at(d, eh, em),
      allDay: false,
      calendarId: cal,
      location: '',
      description: '',
      pageId: null,
    };
  });

  return {
    pages,
    calendars,
    events,
    notesParentId: notes,
    ui: { mode: 'page', pageId: welcome, sidebarOpen: true },
  };
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore */
  }
  return seed();
}

const setPage = (state, id, patch) => ({
  ...state,
  pages: { ...state.pages, [id]: { ...state.pages[id], ...patch } },
});

const descendants = (pages, id) => {
  const out = [id];
  Object.values(pages).forEach((p) => {
    if (p.parentId === id) out.push(...descendants(pages, p.id));
  });
  return out;
};

function reducer(state, a) {
  switch (a.type) {
    case 'reset':
      return seed();
    case 'ui':
      return { ...state, ui: { ...state.ui, ...a.patch } };

    // ---------- pages ----------
    case 'page/add': {
      const page = {
        id: a.id || uid(),
        type: a.pageType || 'doc',
        title: a.title || '',
        icon: a.icon || (a.pageType === 'database' ? '🗂️' : '📄'),
        parentId: a.parentId ?? null,
        favorite: false,
        createdAt: Date.now(),
        blocks: a.pageType === 'database' ? [] : [newBlock()],
        props: a.props || {},
        ...(a.pageType === 'database'
          ? {
              view: 'table',
              schema: [
                { id: uid(), name: 'Status', type: 'select', options: ['To do', 'In progress', 'Done'] },
                { id: uid(), name: 'Date', type: 'date' },
              ],
            }
          : {}),
      };
      return { ...state, pages: { ...state.pages, [page.id]: page } };
    }
    case 'page/update':
      return setPage(state, a.id, a.patch);
    case 'page/props': {
      const p = state.pages[a.id];
      return setPage(state, a.id, { props: { ...(p.props || {}), ...a.patch } });
    }
    case 'page/delete': {
      const ids = new Set(descendants(state.pages, a.id));
      const pages = {};
      Object.values(state.pages).forEach((p) => {
        if (!ids.has(p.id)) pages[p.id] = p;
      });
      const events = {};
      Object.values(state.events).forEach((e) => {
        events[e.id] = ids.has(e.pageId) ? { ...e, pageId: null } : e;
      });
      const ui = ids.has(state.ui.pageId)
        ? { ...state.ui, pageId: Object.keys(pages)[0] || null }
        : state.ui;
      return { ...state, pages, events, ui };
    }

    // ---------- blocks ----------
    case 'blocks/set':
      return setPage(state, a.pageId, { blocks: a.blocks });
    case 'block/update': {
      const p = state.pages[a.pageId];
      return setPage(state, a.pageId, {
        blocks: p.blocks.map((b) => (b.id === a.blockId ? { ...b, ...a.patch } : b)),
      });
    }

    // ---------- database schema ----------
    case 'schema/add': {
      const p = state.pages[a.pageId];
      return setPage(state, a.pageId, {
        schema: [...p.schema, { id: uid(), name: a.name || 'Property', type: a.propType || 'text', options: [] }],
      });
    }
    case 'schema/update': {
      const p = state.pages[a.pageId];
      return setPage(state, a.pageId, {
        schema: p.schema.map((s) => (s.id === a.propId ? { ...s, ...a.patch } : s)),
      });
    }
    case 'schema/remove': {
      const p = state.pages[a.pageId];
      return setPage(state, a.pageId, { schema: p.schema.filter((s) => s.id !== a.propId) });
    }

    // ---------- calendar ----------
    case 'event/add': {
      const ev = { id: a.event.id || uid(), location: '', description: '', pageId: null, ...a.event };
      return { ...state, events: { ...state.events, [ev.id]: ev } };
    }
    case 'event/update':
      return {
        ...state,
        events: { ...state.events, [a.id]: { ...state.events[a.id], ...a.patch } },
      };
    case 'event/delete': {
      const events = { ...state.events };
      delete events[a.id];
      return { ...state, events };
    }
    case 'calendar/add':
      return {
        ...state,
        calendars: [
          ...state.calendars,
          { id: uid(), name: a.name, color: CAL_COLORS[state.calendars.length % CAL_COLORS.length], visible: true },
        ],
      };
    case 'calendar/update':
      return {
        ...state,
        calendars: state.calendars.map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)),
      };
    case 'calendar/delete': {
      if (state.calendars.length <= 1) return state;
      const calendars = state.calendars.filter((c) => c.id !== a.id);
      const events = {};
      Object.values(state.events).forEach((e) => {
        if (e.calendarId !== a.id) events[e.id] = e;
      });
      return { ...state, calendars, events };
    }
    default:
      return state;
  }
}

const Ctx = createContext(null);

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        /* storage full or blocked */
      }
    }, 250);
    return () => clearTimeout(t);
  }, [state]);
  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);

// Breadcrumb path for a page
export const pagePath = (pages, id) => {
  const out = [];
  let cur = pages[id];
  while (cur) {
    out.unshift(cur);
    cur = cur.parentId ? pages[cur.parentId] : null;
  }
  return out;
};

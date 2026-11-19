import { useState } from 'react';
import { uid, useStore } from '../store.jsx';

function PageNode({ page, depth }) {
  const { state, dispatch } = useStore();
  const [open, setOpen] = useState(false);
  const children = Object.values(state.pages)
    .filter((p) => p.parentId === page.id && page.type !== 'database')
    .sort((a, b) => a.createdAt - b.createdAt);
  const active = state.ui.mode === 'page' && state.ui.pageId === page.id;
  const addChild = (e) => {
    e.stopPropagation();
    const id = uid();
    dispatch({ type: 'page/add', id, parentId: page.id });
    setOpen(true);
    dispatch({ type: 'ui', patch: { mode: 'page', pageId: id } });
  };
  return (
    <>
      <div
        className={`nav-item ${active ? 'active' : ''}`}
        style={{ paddingLeft: 8 + depth * 14 }}
        onClick={() => dispatch({ type: 'ui', patch: { mode: 'page', pageId: page.id } })}
      >
        <button
          className="caret"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((o) => !o);
          }}
          style={{ visibility: page.type === 'database' ? 'hidden' : 'visible' }}
        >
          {open ? '▾' : '▸'}
        </button>
        <span className="nav-icon">{page.icon}</span>
        <span className="nav-title">{page.title || 'Untitled'}</span>
        {page.type !== 'database' && (
          <button className="icon-btn hover-only" title="Add sub-page" onClick={addChild}>
            +
          </button>
        )}
      </div>
      {open &&
        (children.length ? (
          children.map((c) => <PageNode key={c.id} page={c} depth={depth + 1} />)
        ) : (
          <div className="nav-empty muted small" style={{ paddingLeft: 30 + depth * 14 }}>
            No pages inside
          </div>
        ))}
    </>
  );
}

export default function Sidebar({ onSearch }) {
  const { state, dispatch } = useStore();
  const roots = Object.values(state.pages)
    .filter((p) => !p.parentId)
    .sort((a, b) => a.createdAt - b.createdAt);
  const favorites = Object.values(state.pages).filter((p) => p.favorite);
  const add = (pageType) => {
    const id = uid();
    dispatch({ type: 'page/add', id, pageType, title: pageType === 'database' ? 'New database' : '' });
    dispatch({ type: 'ui', patch: { mode: 'page', pageId: id } });
  };

  return (
    <aside className="sidebar">
      <div className="ws-name">
        <span className="ws-badge">W</span> My Workspace
      </div>
      <div className="nav-item" onClick={onSearch}>
        <span className="nav-icon">🔍</span>
        <span className="nav-title">Search</span>
        <span className="kbd">⌘K</span>
      </div>
      <div
        className={`nav-item ${state.ui.mode === 'calendar' ? 'active' : ''}`}
        onClick={() => dispatch({ type: 'ui', patch: { mode: 'calendar' } })}
      >
        <span className="nav-icon">📅</span>
        <span className="nav-title">Calendar</span>
      </div>

      {favorites.length > 0 && (
        <>
          <div className="nav-section">Favorites</div>
          {favorites.map((p) => (
            <PageNode key={'f' + p.id} page={p} depth={0} />
          ))}
        </>
      )}

      <div className="nav-section">
        Pages
        <button className="icon-btn" title="New page" onClick={() => add('doc')}>
          +
        </button>
      </div>
      {roots.map((p) => (
        <PageNode key={p.id} page={p} depth={0} />
      ))}

      <div className="sidebar-foot">
        <div className="nav-item" onClick={() => add('doc')}>
          <span className="nav-icon">＋</span>
          <span className="nav-title">New page</span>
        </div>
        <div className="nav-item" onClick={() => add('database')}>
          <span className="nav-icon">🗂️</span>
          <span className="nav-title">New database</span>
        </div>
        <div
          className="nav-item"
          onClick={() => {
            if (confirm('Reset everything to the demo data?')) dispatch({ type: 'reset' });
          }}
        >
          <span className="nav-icon">↺</span>
          <span className="nav-title muted">Reset demo</span>
        </div>
      </div>
    </aside>
  );
}

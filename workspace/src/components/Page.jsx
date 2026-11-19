import { useState } from 'react';
import { pagePath, useStore } from '../store.jsx';
import Editor from './Editor.jsx';
import Database, { Cell } from './Database.jsx';
import { fmtTime } from '../date.js';

const EMOJIS = ['📄', '📝', '📚', '✅', '🗂️', '💡', '🚀', '🎯', '📅', '🧠', '🏠', '💼', '🎨', '🔥', '⭐', '🌱', '📌', '🧪', '🍀', '👋'];

export default function Page({ page }) {
  const { state, dispatch } = useStore();
  const [emojiOpen, setEmojiOpen] = useState(false);
  const path = pagePath(state.pages, page.id);
  const parent = page.parentId ? state.pages[page.parentId] : null;
  const parentDb = parent && parent.type === 'database' ? parent : null;
  const linkedEvents = Object.values(state.events).filter((e) => e.pageId === page.id);
  const go = (id) => dispatch({ type: 'ui', patch: { mode: 'page', pageId: id } });

  return (
    <div className="page">
      <div className="topbar">
        <div className="crumbs">
          {path.map((p, i) => (
            <span key={p.id}>
              {i > 0 && <span className="muted"> / </span>}
              <button className="crumb" onClick={() => go(p.id)}>
                {p.icon} {p.title || 'Untitled'}
              </button>
            </span>
          ))}
        </div>
        <div className="row gap">
          <button
            className="btn ghost"
            title="Favorite"
            onClick={() => dispatch({ type: 'page/update', id: page.id, patch: { favorite: !page.favorite } })}
          >
            {page.favorite ? '★' : '☆'}
          </button>
          <button
            className="btn ghost"
            onClick={() => {
              if (confirm(`Delete “${page.title || 'Untitled'}” and its sub-pages?`)) dispatch({ type: 'page/delete', id: page.id });
            }}
          >
            Delete
          </button>
        </div>
      </div>

      <div className={`page-content ${page.type === 'database' ? 'wide' : ''}`}>
        <div className="page-icon-wrap">
          <button className="page-icon" onClick={() => setEmojiOpen((o) => !o)}>
            {page.icon}
          </button>
          {emojiOpen && (
            <div className="menu emoji-menu">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  className="emoji"
                  onClick={() => {
                    dispatch({ type: 'page/update', id: page.id, patch: { icon: e } });
                    setEmojiOpen(false);
                  }}
                >
                  {e}
                </button>
              ))}
            </div>
          )}
        </div>
        <input
          className="page-title"
          value={page.title}
          placeholder="Untitled"
          onChange={(e) => dispatch({ type: 'page/update', id: page.id, patch: { title: e.target.value } })}
        />

        {parentDb && (
          <div className="props">
            {parentDb.schema.map((p) => (
              <div className="prop-row" key={p.id}>
                <span className="prop-name muted">{p.name}</span>
                <Cell prop={p} value={page.props?.[p.id]} onChange={(v) => dispatch({ type: 'page/props', id: page.id, patch: { [p.id]: v } })} />
              </div>
            ))}
          </div>
        )}

        {linkedEvents.length > 0 && (
          <div className="props">
            {linkedEvents.map((ev) => (
              <div className="prop-row" key={ev.id}>
                <span className="prop-name muted">📅 Event</span>
                <button className="link" onClick={() => dispatch({ type: 'ui', patch: { mode: 'calendar', calDate: ev.start, openEventId: ev.id } })}>
                  {ev.title || 'Untitled'} — {new Date(ev.start).toLocaleDateString()} {ev.allDay ? '' : fmtTime(new Date(ev.start))}
                </button>
              </div>
            ))}
          </div>
        )}

        {page.type === 'database' ? <Database db={page} /> : <Editor key={page.id} page={page} />}
      </div>
    </div>
  );
}

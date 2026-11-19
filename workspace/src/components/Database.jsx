import { useMemo, useState } from 'react';
import { uid, useStore } from '../store.jsx';

const PROP_TYPES = [
  ['text', 'Text'],
  ['select', 'Select'],
  ['date', 'Date'],
  ['checkbox', 'Checkbox'],
  ['number', 'Number'],
];

const SELECT_COLORS = ['#e3e2e0', '#fadec9', '#fdecc8', '#dbeddb', '#d3e5ef', '#e8deee', '#f5e0e9', '#ffe2dd'];
export const optionColor = (prop, value) => {
  const i = (prop.options || []).indexOf(value);
  return SELECT_COLORS[(i < 0 ? 0 : i) % SELECT_COLORS.length];
};

function Cell({ prop, value, onChange }) {
  if (prop.type === 'checkbox')
    return <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />;
  if (prop.type === 'date')
    return <input className="cell-input" type="date" value={value || ''} onChange={(e) => onChange(e.target.value)} />;
  if (prop.type === 'number')
    return (
      <input className="cell-input" type="number" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
    );
  if (prop.type === 'select')
    return (
      <select
        className="cell-input tag-select"
        style={{ background: value ? optionColor(prop, value) : 'transparent' }}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">—</option>
        {(prop.options || []).map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  return <input className="cell-input" value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="Empty" />;
}

function PropHeader({ db, prop }) {
  const { dispatch } = useStore();
  const [open, setOpen] = useState(false);
  const [optText, setOptText] = useState('');
  const upd = (patch) => dispatch({ type: 'schema/update', pageId: db.id, propId: prop.id, patch });
  return (
    <th>
      <div className="th-inner" onClick={() => setOpen((o) => !o)}>
        <span className="muted">{{ text: '≡', select: '◉', date: '📅', checkbox: '☑', number: '#' }[prop.type]}</span> {prop.name}
      </div>
      {open && (
        <div className="menu prop-menu" onClick={(e) => e.stopPropagation()}>
          <input className="input" value={prop.name} onChange={(e) => upd({ name: e.target.value })} autoFocus />
          <label className="muted small">Type</label>
          <select className="input" value={prop.type} onChange={(e) => upd({ type: e.target.value })}>
            {PROP_TYPES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          {prop.type === 'select' && (
            <>
              <label className="muted small">Options</label>
              {(prop.options || []).map((o) => (
                <div key={o} className="opt-row">
                  <span className="tag" style={{ background: optionColor(prop, o) }}>
                    {o}
                  </span>
                  <button className="icon-btn" onClick={() => upd({ options: prop.options.filter((x) => x !== o) })}>
                    ×
                  </button>
                </div>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (optText.trim() && !(prop.options || []).includes(optText.trim()))
                    upd({ options: [...(prop.options || []), optText.trim()] });
                  setOptText('');
                }}
              >
                <input className="input" placeholder="Add option + Enter" value={optText} onChange={(e) => setOptText(e.target.value)} />
              </form>
            </>
          )}
          <div className="menu-row">
            <button className="btn danger" onClick={() => dispatch({ type: 'schema/remove', pageId: db.id, propId: prop.id })}>
              Delete property
            </button>
            <button className="btn" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </div>
      )}
    </th>
  );
}

export default function Database({ db }) {
  const { state, dispatch } = useStore();
  const [sort, setSort] = useState(null); // {propId, dir}
  const [query, setQuery] = useState('');
  const [dragRow, setDragRow] = useState(null);

  const rows = useMemo(() => {
    let r = Object.values(state.pages).filter((p) => p.parentId === db.id);
    if (query) r = r.filter((p) => p.title.toLowerCase().includes(query.toLowerCase()));
    r.sort((a, b) => a.createdAt - b.createdAt);
    if (sort) {
      r.sort((a, b) => {
        const va = sort.propId === 'title' ? a.title : a.props?.[sort.propId] ?? '';
        const vb = sort.propId === 'title' ? b.title : b.props?.[sort.propId] ?? '';
        return (va > vb ? 1 : va < vb ? -1 : 0) * sort.dir;
      });
    }
    return r;
  }, [state.pages, db.id, sort, query]);

  const addRow = (props = {}) => {
    dispatch({ type: 'page/add', id: uid(), parentId: db.id, title: '', props });
  };
  const open = (id) => dispatch({ type: 'ui', patch: { mode: 'page', pageId: id } });
  const setProp = (row, propId, v) => dispatch({ type: 'page/props', id: row.id, patch: { [propId]: v } });
  const view = db.view || 'table';
  const groupProp = db.schema.find((s) => s.type === 'select');

  return (
    <div className="database">
      <div className="db-toolbar">
        <div className="tabs">
          {['table', 'board', 'list'].map((v) => (
            <button key={v} className={`tab ${view === v ? 'active' : ''}`} onClick={() => dispatch({ type: 'page/update', id: db.id, patch: { view: v } })}>
              {{ table: '▦ Table', board: '▥ Board', list: '☰ List' }[v]}
            </button>
          ))}
        </div>
        <div className="row gap">
          <input className="input search-mini" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select
            className="input"
            value={sort ? `${sort.propId}:${sort.dir}` : ''}
            onChange={(e) => {
              if (!e.target.value) return setSort(null);
              const [propId, dir] = e.target.value.split(':');
              setSort({ propId, dir: Number(dir) });
            }}
          >
            <option value="">Sort: none</option>
            {[{ id: 'title', name: 'Name' }, ...db.schema].flatMap((p) => [
              <option key={p.id + '1'} value={`${p.id}:1`}>
                {p.name} ↑
              </option>,
              <option key={p.id + '-1'} value={`${p.id}:-1`}>
                {p.name} ↓
              </option>,
            ])}
          </select>
          <button className="btn primary" onClick={() => addRow()}>
            New
          </button>
        </div>
      </div>

      {view === 'table' && (
        <div className="table-wrap">
          <table className="db-table">
            <thead>
              <tr>
                <th>
                  <div className="th-inner">
                    <span className="muted">Aa</span> Name
                  </div>
                </th>
                {db.schema.map((p) => (
                  <PropHeader key={p.id} db={db} prop={p} />
                ))}
                <th className="add-col">
                  <button className="icon-btn" title="Add property" onClick={() => dispatch({ type: 'schema/add', pageId: db.id, name: 'Property' })}>
                    +
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="title-cell">
                    <input
                      className="cell-input strong"
                      value={row.title}
                      placeholder="Untitled"
                      onChange={(e) => dispatch({ type: 'page/update', id: row.id, patch: { title: e.target.value } })}
                    />
                    <button className="open-btn" onClick={() => open(row.id)}>
                      Open
                    </button>
                  </td>
                  {db.schema.map((p) => (
                    <td key={p.id}>
                      <Cell prop={p} value={row.props?.[p.id]} onChange={(v) => setProp(row, p.id, v)} />
                    </td>
                  ))}
                  <td>
                    <button className="icon-btn" title="Delete row" onClick={() => dispatch({ type: 'page/delete', id: row.id })}>
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="add-row" onClick={() => addRow()}>
            + New
          </div>
        </div>
      )}

      {view === 'board' &&
        (groupProp ? (
          <div className="board">
            {[...(groupProp.options || []), ''].map((opt) => {
              const items = rows.filter((r) => (r.props?.[groupProp.id] || '') === opt);
              return (
                <div
                  key={opt || '__none'}
                  className="board-col"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragRow) dispatch({ type: 'page/props', id: dragRow, patch: { [groupProp.id]: opt } });
                    setDragRow(null);
                  }}
                >
                  <div className="board-col-head">
                    <span className="tag" style={{ background: opt ? optionColor(groupProp, opt) : '#eee' }}>
                      {opt || `No ${groupProp.name}`}
                    </span>
                    <span className="muted">{items.length}</span>
                  </div>
                  {items.map((r) => (
                    <div key={r.id} className="card" draggable onDragStart={() => setDragRow(r.id)} onClick={() => open(r.id)}>
                      <div className="strong">
                        {r.icon} {r.title || 'Untitled'}
                      </div>
                      {db.schema
                        .filter((p) => p.id !== groupProp.id && r.props?.[p.id])
                        .map((p) => (
                          <div key={p.id} className="muted small">
                            {p.type === 'checkbox' ? `${p.name} ✓` : String(r.props[p.id])}
                          </div>
                        ))}
                    </div>
                  ))}
                  <div className="add-row" onClick={() => addRow(opt ? { [groupProp.id]: opt } : {})}>
                    + New
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="muted">Add a “Select” property to group cards into a board.</p>
        ))}

      {view === 'list' && (
        <div className="list-view">
          {rows.map((r) => (
            <div key={r.id} className="list-row" onClick={() => open(r.id)}>
              <span>
                {r.icon} {r.title || 'Untitled'}
              </span>
              <span className="muted small">
                {db.schema
                  .map((p) => r.props?.[p.id])
                  .filter((v) => v !== undefined && v !== '' && v !== false)
                  .join(' · ')}
              </span>
            </div>
          ))}
          <div className="add-row" onClick={() => addRow()}>
            + New
          </div>
        </div>
      )}
    </div>
  );
}

export { Cell };

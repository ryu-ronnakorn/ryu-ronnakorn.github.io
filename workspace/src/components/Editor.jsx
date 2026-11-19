import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { newBlock, useStore } from '../store.jsx';

export const BLOCK_TYPES = [
  { type: 'p', label: 'Text', hint: 'Plain paragraph', icon: 'Aa' },
  { type: 'h1', label: 'Heading 1', hint: 'Big section heading', icon: 'H1' },
  { type: 'h2', label: 'Heading 2', hint: 'Medium heading', icon: 'H2' },
  { type: 'h3', label: 'Heading 3', hint: 'Small heading', icon: 'H3' },
  { type: 'todo', label: 'To-do list', hint: 'Track tasks', icon: '☑' },
  { type: 'ul', label: 'Bulleted list', hint: 'Simple list', icon: '•' },
  { type: 'ol', label: 'Numbered list', hint: 'Ordered list', icon: '1.' },
  { type: 'quote', label: 'Quote', hint: 'Capture a quote', icon: '❝' },
  { type: 'callout', label: 'Callout', hint: 'Make text stand out', icon: '💡' },
  { type: 'code', label: 'Code', hint: 'Code snippet', icon: '</>' },
  { type: 'divider', label: 'Divider', hint: 'Separate sections', icon: '—' },
  { type: 'page', label: 'Sub-page', hint: 'Embed a page inside', icon: '📄' },
];

const SHORTCUTS = [
  ['### ', 'h3'],
  ['## ', 'h2'],
  ['# ', 'h1'],
  ['[] ', 'todo'],
  ['- ', 'ul'],
  ['* ', 'ul'],
  ['1. ', 'ol'],
  ['> ', 'quote'],
  ['```', 'code'],
];

const PLACEHOLDER = {
  p: "Type '/' for commands",
  h1: 'Heading 1',
  h2: 'Heading 2',
  h3: 'Heading 3',
  todo: 'To-do',
  ul: 'List',
  ol: 'List',
  quote: 'Quote',
  callout: 'Callout',
  code: 'Code',
};

function getCaret(el) {
  const sel = window.getSelection();
  if (!sel.rangeCount || !el.contains(sel.anchorNode)) return 0;
  const r = sel.getRangeAt(0);
  const pre = r.cloneRange();
  pre.selectNodeContents(el);
  pre.setEnd(r.endContainer, r.endOffset);
  return pre.toString().length;
}

function setCaret(el, pos) {
  el.focus();
  const sel = window.getSelection();
  const range = document.createRange();
  let remaining = pos;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (remaining <= node.length) {
      range.setStart(node, remaining);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      return;
    }
    remaining -= node.length;
  }
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

// contentEditable that stays uncontrolled while focused
function Editable({ value, onChange, onKeyDown, className, placeholder, innerRef, onFocus, onBlur }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (ref.current && ref.current.innerText !== value && document.activeElement !== ref.current) {
      ref.current.innerText = value;
    }
  }, [value]);
  useLayoutEffect(() => {
    if (ref.current) ref.current.innerText = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={(el) => {
        ref.current = el;
        if (innerRef) innerRef(el);
      }}
      className={`editable ${className || ''}`}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      data-placeholder={placeholder}
      onInput={(e) => onChange(e.currentTarget.innerText.replace(/\n$/, ''))}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={onBlur}
      spellCheck
    />
  );
}

function SlashMenu({ query, pos, onPick, onClose }) {
  const items = BLOCK_TYPES.filter(
    (b) => b.label.toLowerCase().includes(query.toLowerCase()) || b.type.startsWith(query.toLowerCase()),
  );
  const [active, setActive] = useState(0);
  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    const h = (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setActive((i) => Math.min(items.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setActive((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (items[active]) onPick(items[active].type);
        else onClose();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [items, active, onPick, onClose]);
  if (!items.length) return null;
  return (
    <div className="menu slash-menu" style={{ top: pos.top, left: pos.left }} onMouseDown={(e) => e.preventDefault()}>
      <div className="menu-label">Basic blocks</div>
      {items.map((b, i) => (
        <div
          key={b.type}
          className={`menu-item ${i === active ? 'active' : ''}`}
          onMouseEnter={() => setActive(i)}
          onClick={() => onPick(b.type)}
        >
          <span className="menu-icon">{b.icon}</span>
          <span>
            <div>{b.label}</div>
            <div className="muted small">{b.hint}</div>
          </span>
        </div>
      ))}
    </div>
  );
}

export default function Editor({ page }) {
  const { state, dispatch } = useStore();
  const blocks = page.blocks;
  const refs = useRef({});
  const [focus, setFocus] = useState(null); // {id, pos}
  const [slash, setSlash] = useState(null); // {blockId, query, pos}
  const [dragId, setDragId] = useState(null);
  const [dropIdx, setDropIdx] = useState(null);

  useLayoutEffect(() => {
    if (!focus) return;
    const el = refs.current[focus.id];
    if (el) setCaret(el, focus.pos === 'end' ? el.innerText.length : focus.pos);
    setFocus(null);
  }, [focus, blocks]);

  const setBlocks = (next) => dispatch({ type: 'blocks/set', pageId: page.id, blocks: next });
  const update = (id, patch) => dispatch({ type: 'block/update', pageId: page.id, blockId: id, patch });

  const insertAfter = (idx, block) => {
    const next = [...blocks];
    next.splice(idx + 1, 0, block);
    setBlocks(next);
    setFocus({ id: block.id, pos: 0 });
  };

  const changeType = (block, type) => {
    setSlash(null);
    const idx = blocks.findIndex((b) => b.id === block.id);
    if (type === 'divider') {
      const nb = newBlock();
      const next = [...blocks];
      next.splice(idx, 1, { ...block, type: 'divider', text: '' }, nb);
      setBlocks(next);
      setFocus({ id: nb.id, pos: 0 });
      return;
    }
    if (type === 'page') {
      const id = Math.random().toString(36).slice(2, 10);
      dispatch({ type: 'page/add', id, parentId: page.id, title: '' });
      update(block.id, { type: 'page', text: '', pageId: id });
      dispatch({ type: 'ui', patch: { mode: 'page', pageId: id } });
      return;
    }
    const el = refs.current[block.id];
    if (el) el.innerText = '';
    update(block.id, { type, text: '' });
    setFocus({ id: block.id, pos: 0 });
  };

  const onChange = (block, text) => {
    for (const [prefix, type] of SHORTCUTS) {
      if (block.type !== 'code' && text.startsWith(prefix) && block.type !== type) {
        const rest = text.slice(prefix.length);
        const el = refs.current[block.id];
        if (el) el.innerText = rest;
        update(block.id, { type, text: rest });
        setFocus({ id: block.id, pos: 0 });
        return;
      }
    }
    if (text === '---' && block.type !== 'code') {
      changeType(block, 'divider');
      return;
    }
    update(block.id, { text });
    const slashAt = text.lastIndexOf('/');
    if (slashAt !== -1 && block.type !== 'code' && (slashAt === 0 || text[slashAt - 1] === ' ')) {
      const el = refs.current[block.id];
      const rect = el.getBoundingClientRect();
      setSlash({ blockId: block.id, query: text.slice(slashAt + 1), slashAt, pos: { top: rect.bottom + 4, left: rect.left } });
    } else if (slash) setSlash(null);
  };

  const pickSlash = (type) => {
    const block = blocks.find((b) => b.id === slash.blockId);
    if (!block) return;
    const before = block.text.slice(0, slash.slashAt).trimEnd();
    if (before) {
      // keep existing text and add a new block of the chosen type below
      const el = refs.current[block.id];
      if (el) el.innerText = before;
      const idx = blocks.findIndex((b) => b.id === block.id);
      const nb = newBlock(type === 'divider' || type === 'page' ? 'p' : type);
      const next = [...blocks];
      next[idx] = { ...block, text: before };
      next.splice(idx + 1, 0, nb);
      setBlocks(next);
      setSlash(null);
      if (type === 'divider' || type === 'page') setTimeout(() => changeType(nb, type));
      else setFocus({ id: nb.id, pos: 0 });
      return;
    }
    changeType(block, type);
  };

  const onKeyDown = (e, block, idx) => {
    if (slash) return; // slash menu handles keys
    const el = e.currentTarget;
    const caret = getCaret(el);
    if (e.key === 'Enter' && !e.shiftKey && block.type !== 'code') {
      e.preventDefault();
      const text = el.innerText;
      // Empty list item → turn into paragraph (exit list)
      if (!text && ['ul', 'ol', 'todo', 'quote', 'callout'].includes(block.type)) {
        update(block.id, { type: 'p' });
        return;
      }
      const before = text.slice(0, caret);
      const after = text.slice(caret);
      el.innerText = before;
      const keepType = ['ul', 'ol', 'todo'].includes(block.type) ? block.type : 'p';
      const nb = newBlock(keepType, after);
      const next = [...blocks];
      next[idx] = { ...block, text: before };
      next.splice(idx + 1, 0, nb);
      setBlocks(next);
      setFocus({ id: nb.id, pos: 0 });
    } else if (e.key === 'Backspace' && caret === 0 && !window.getSelection().toString()) {
      if (block.type !== 'p') {
        e.preventDefault();
        update(block.id, { type: 'p' });
        return;
      }
      if (idx === 0) return;
      e.preventDefault();
      // merge with previous text block
      let prevIdx = idx - 1;
      while (prevIdx >= 0 && ['divider', 'page'].includes(blocks[prevIdx].type)) prevIdx--;
      const next = [...blocks];
      if (prevIdx < 0) {
        next.splice(idx - 1, 1); // remove the divider above
        setBlocks(next);
        return;
      }
      const prev = blocks[prevIdx];
      const merged = prev.text + el.innerText;
      const prevEl = refs.current[prev.id];
      if (prevEl) prevEl.innerText = merged;
      next[prevIdx] = { ...prev, text: merged };
      next.splice(idx, 1);
      setBlocks(next);
      setFocus({ id: prev.id, pos: prev.text.length });
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const text = el.innerText;
      const atEdge = e.key === 'ArrowUp' ? !text.slice(0, caret).includes('\n') : !text.slice(caret).includes('\n');
      if (!atEdge) return;
      const dir = e.key === 'ArrowUp' ? -1 : 1;
      let j = idx + dir;
      while (blocks[j] && !refs.current[blocks[j].id]) j += dir;
      if (blocks[j]) {
        e.preventDefault();
        setFocus({ id: blocks[j].id, pos: dir < 0 ? 'end' : Math.min(caret, blocks[j].text.length) });
      }
    } else if (e.key === 'Tab' && block.type === 'code') {
      e.preventDefault();
      document.execCommand('insertText', false, '  ');
    }
  };

  const onDrop = () => {
    if (dragId == null || dropIdx == null) return;
    const from = blocks.findIndex((b) => b.id === dragId);
    const next = [...blocks];
    const [moved] = next.splice(from, 1);
    next.splice(dropIdx > from ? dropIdx - 1 : dropIdx, 0, moved);
    setBlocks(next);
    setDragId(null);
    setDropIdx(null);
  };

  let olCounter = 0;

  return (
    <div className="editor" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
      {blocks.map((block, idx) => {
        olCounter = block.type === 'ol' ? olCounter + 1 : 0;
        const num = olCounter;
        const common = {
          value: block.text,
          innerRef: (el) => (refs.current[block.id] = el),
          onChange: (t) => onChange(block, t),
          onKeyDown: (e) => onKeyDown(e, block, idx),
          placeholder: PLACEHOLDER[block.type],
          onBlur: () => setTimeout(() => setSlash((s) => (s && s.blockId === block.id ? null : s)), 150),
        };
        let body;
        if (block.type === 'divider') {
          refs.current[block.id] = null;
          body = <hr className="divider" />;
        } else if (block.type === 'page') {
          refs.current[block.id] = null;
          const sub = state.pages[block.pageId];
          body = sub ? (
            <div className="subpage-link" onClick={() => dispatch({ type: 'ui', patch: { mode: 'page', pageId: sub.id } })}>
              <span>{sub.icon}</span> <u>{sub.title || 'Untitled'}</u>
            </div>
          ) : (
            <div className="muted">Deleted page</div>
          );
        } else if (block.type === 'todo') {
          body = (
            <div className={`todo ${block.checked ? 'done' : ''}`}>
              <input type="checkbox" checked={!!block.checked} onChange={(e) => update(block.id, { checked: e.target.checked })} />
              <Editable {...common} />
            </div>
          );
        } else if (block.type === 'ul' || block.type === 'ol') {
          body = (
            <div className="list-item">
              <span className="bullet">{block.type === 'ul' ? '•' : `${num}.`}</span>
              <Editable {...common} />
            </div>
          );
        } else if (block.type === 'callout') {
          body = (
            <div className="callout">
              <span>💡</span>
              <Editable {...common} />
            </div>
          );
        } else {
          body = <Editable {...common} className={`b-${block.type}`} />;
        }
        return (
          <div
            key={block.id}
            className={`block ${dropIdx === idx ? 'drop-before' : ''} ${dropIdx === idx + 1 && idx === blocks.length - 1 ? 'drop-after' : ''}`}
            onDragOver={(e) => {
              if (dragId == null) return;
              const r = e.currentTarget.getBoundingClientRect();
              setDropIdx(e.clientY < r.top + r.height / 2 ? idx : idx + 1);
            }}
          >
            <div className="block-tools">
              <button
                className="icon-btn"
                title="Add block below"
                onClick={() => insertAfter(idx, newBlock())}
              >
                +
              </button>
              <span
                className="drag-handle"
                draggable
                title="Drag to move"
                onDragStart={(e) => {
                  setDragId(block.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', block.id);
                }}
                onDragEnd={() => {
                  setDragId(null);
                  setDropIdx(null);
                }}
              >
                ⋮⋮
              </span>
              <button
                className="icon-btn"
                title="Delete block"
                onClick={() => {
                  const next = blocks.filter((b) => b.id !== block.id);
                  setBlocks(next.length ? next : [newBlock()]);
                }}
              >
                ×
              </button>
            </div>
            <div className="block-body">{body}</div>
          </div>
        );
      })}
      <div className="editor-tail" onClick={() => {
        const last = blocks[blocks.length - 1];
        if (last && last.type === 'p' && !last.text) setFocus({ id: last.id, pos: 0 });
        else insertAfter(blocks.length - 1, newBlock());
      }} />
      {slash && <SlashMenu query={slash.query} pos={slash.pos} onPick={pickSlash} onClose={() => setSlash(null)} />}
    </div>
  );
}

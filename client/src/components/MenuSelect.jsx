import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

export default function MenuSelect({ id, label, buttonLabel = label, value, options, onChange, children, className = '', align = 'left', disabled = false }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState(null);
  const boxRef = useRef(null);
  const listRef = useRef(null);
  const listId = useId();

  const selected = Math.max(0, options.findIndex(o => o.value === value));
  const shown = children ?? options[selected]?.label;

  // Safari does not focus a button when it is clicked, so focus it here or the keys never reach the list
  const openList = () => { setActive(selected); setOpen(true); boxRef.current?.querySelector('button').focus(); };
  const pick = (option) => { setOpen(false); boxRef.current?.querySelector('button').focus(); onChange(option.value); };

  // the list is fixed to the screen, so a table or card around the button cannot cut it off
  useLayoutEffect(() => {
    if (!open) return undefined;
    const reposition = () => {
      const rect = boxRef.current.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - 16;
      const above = rect.top - 16;
      const up = below < 200 && above > below;
      setPlace({
        minWidth: rect.width,
        maxHeight: Math.min(320, Math.max(up ? above : below, 120)),
        ...(up ? { bottom: window.innerHeight - rect.top + 8 } : { top: rect.bottom + 8 }),
        ...(align === 'right' ? { right: window.innerWidth - rect.right } : { left: rect.left }),
      });
    };
    reposition();
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    return () => {
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    };
  }, [open, align]);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  useEffect(() => {
    const item = listRef.current?.children[active];
    const list = listRef.current;
    if (!item || !list) return;
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }, [active, place]);

  const onKeyDown = (e) => {
    if (e.key === 'Escape' || e.key === 'Tab') { setOpen(false); return; }
    const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (move) {
      e.preventDefault();
      if (!open) { openList(); return; }
      setActive(i => (i + move + options.length) % options.length);
    } else if (e.key === 'Home' && open) { e.preventDefault(); setActive(0); }
    else if (e.key === 'End' && open) { e.preventDefault(); setActive(options.length - 1); }
    else if ((e.key === 'Enter' || e.key === ' ') && open) { e.preventDefault(); pick(options[active]); }
  };

  return (
    <div className={`menu-select ${className}`} ref={boxRef} onKeyDown={onKeyDown}>
      <button
        type="button" id={id} className="menu-button" disabled={disabled}
        aria-label={buttonLabel} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
        onClick={() => (open ? setOpen(false) : openList())}
      >
        {shown}
      </button>
      {open && (
        <ul className="menu-list" id={listId} ref={listRef} style={place || { visibility: 'hidden' }} role="listbox" aria-label={label} aria-activedescendant={`${listId}-${active}`}>
          {options.map((o, i) => (
            <li
              key={o.value} id={`${listId}-${i}`} role="option" aria-selected={o.value === value}
              className={`menu-option${i === active ? ' is-active' : ''}${o.value === value ? ' is-selected' : ''}`}
              onMouseEnter={() => setActive(i)} onClick={() => pick(o)}
            >
              {o.icon}<span>{o.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

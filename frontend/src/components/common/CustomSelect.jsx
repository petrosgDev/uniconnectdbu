import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';

/**
 * Accessible custom dropdown styled with EventHub CSS classes (.eh-select-*),
 * replacing the DOM MutationObserver pattern in vanilla JS.
 */
export default function CustomSelect({
  id,
  value,
  onChange,
  options = [],
  ariaLabel,
  className = '',
  style,
  isNavLocation = false,
}) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState({});
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const normalizedOptions = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );
  const selected =
    normalizedOptions.find((o) => String(o.value) === String(value)) || normalizedOptions[0];

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const minW = isNavLocation ? 250 : 200;
    const width = Math.max(rect.width, minW);
    const maxW = Math.min(width, vw - 16);

    let left = rect.left;
    if (left + maxW > vw - 8) left = Math.max(8, vw - maxW - 8);

    const estHeight = Math.min(normalizedOptions.length * 40 + 16, 272);
    const spaceBelow = vh - rect.bottom - 10;
    const spaceAbove = rect.top - 10;

    if (spaceBelow >= estHeight || spaceBelow >= spaceAbove) {
      setMenuStyle({
        width: `${maxW}px`,
        left: `${left}px`,
        top: `${rect.bottom + 4}px`,
        maxHeight: `${Math.max(120, Math.min(272, spaceBelow))}px`,
      });
    } else {
      const h = Math.max(120, Math.min(272, spaceAbove));
      setMenuStyle({
        width: `${maxW}px`,
        left: `${left}px`,
        top: `${Math.max(8, rect.top - Math.min(estHeight, h) - 4)}px`,
        maxHeight: `${h}px`,
      });
    }
  }, [isNavLocation, normalizedOptions.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      if (
        menuRef.current?.contains(e.target) ||
        triggerRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleScroll = (e) => {
      if (menuRef.current && e.target !== menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', () => setOpen(false));
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [open]);

  const wrapClass = [
    'eh-select-wrap',
    isNavLocation ? 'nav-location-select-wrap' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={wrapClass} style={style}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className="eh-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen(true);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      >
        <span className="eh-select-value">{selected ? selected.label : 'Select option'}</span>
        <span className="eh-select-chevron" aria-hidden="true">
          <Icon name="ChevronDown" size={16} />
        </span>
      </button>

      {open &&
        createPortal(
          <div ref={menuRef} className="eh-select-menu" role="listbox" style={menuStyle}>
            {normalizedOptions.map((opt) => {
              const isSelected = String(opt.value) === String(value);
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`eh-select-option ${isSelected ? 'is-selected' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                    triggerRef.current?.focus();
                    if (onChange) onChange(opt.value);
                  }}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <span className="eh-select-check">
                      <Icon name="Check" size={15} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}


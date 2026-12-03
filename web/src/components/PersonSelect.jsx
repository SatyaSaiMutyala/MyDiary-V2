import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, ButtonBase, ClickAwayListener, Popper } from '@mui/material';
import { tokens, fonts } from '../theme/tokens';
import { initials } from '../utils/people';

/** "Information Technology" and "IT & Digital" are the same place to a person; this is how we tell. */
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const inDept = (p, dept) => {
  const a = norm(p.department); const b = norm(dept);
  return Boolean(a) && Boolean(b) && (a === b || a.startsWith(b) || b.startsWith(a));
};

/**
 * One person, chosen from the staff list.
 *
 * A plain `<select>` hands this to the operating system, which draws an unstyled list in whatever
 * font it likes and offers no way to search it. With a few hundred people on the roster that is a
 * scroll through every name in the company to find one — which is what this replaces.
 *
 * It searches as you type, over name, role and department, and puts one department's people at the
 * top when the caller names one: picking the in-charge of Logistics should start with Logistics.
 *
 * @param {object} props
 * @param {string} props.value the chosen person's name, or ''
 * @param {(name: string) => void} props.onChange
 * @param {{ id: string, name: string, role?: string, department?: string }[]} props.people
 * @param {string} [props.preferDept] a department whose people are listed first
 * @param {string} [props.placeholder] what the closed field says when nothing is chosen
 * @param {boolean} [props.disabled]
 * @param {boolean} [props.loading]
 * @param {boolean} [props.invalid] draws the red border a missed required field gets
 */
export default function PersonSelect({ value, onChange, people = [], preferDept = '', placeholder = 'Choose a person', disabled = false, loading = false, invalid = false }) {
  const [anchor, setAnchor] = useState(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const boxRef = useRef(null);
  const listRef = useRef(null);

  const { groups, flat } = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const hit = (p) => !needle || [p.name, p.role, p.department].some((f) => (f ?? '').toLowerCase().includes(needle));
    const matches = people.filter(hit);
    const own = preferDept ? matches.filter((p) => inDept(p, preferDept)) : [];
    const rest = matches.filter((p) => !own.includes(p));
    const out = [];
    if (own.length) out.push({ label: preferDept, people: own });
    if (rest.length) out.push({ label: own.length ? 'Other departments' : 'All staff', people: rest });
    return { groups: out, flat: [...own, ...rest] };
  }, [people, q, preferDept]);

  const chosen = people.find((p) => p.name === value) ?? (value ? { name: value, department: '' } : null);

  const close = () => { setOpen(false); setQ(''); setActive(0); };
  const choose = (name) => { onChange(name); close(); };

  // The cursor goes into the search box, so somebody can open it and start typing.
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => boxRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [open]);

  // Keep the highlighted row on screen while arrowing through a long list.
  useEffect(() => {
    const el = listRef.current?.querySelector('[data-active="true"]');
    el?.scrollIntoView({ block: 'nearest' });
  }, [active, q]);

  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, flat.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (flat[active]) choose(flat[active].name); }
    else if (e.key === 'Escape') { e.preventDefault(); if (q) setQ(''); else close(); }
  };

  const border = invalid ? tokens.bad ?? tokens.red : open ? tokens.teal : tokens.line;

  return (
    <ClickAwayListener onClickAway={close}>
      <Box sx={{ position: 'relative', width: '100%' }}>
        <Box component={ButtonBase} ref={setAnchor} type="button" disabled={disabled}
          aria-haspopup="listbox" aria-expanded={open}
          onClick={() => (open ? close() : setOpen(true))}
          sx={{
            width: '100%', minHeight: 38, p: '0 10px', gap: '9px', border: `1px solid ${border}`,
            borderRadius: '6px', bgcolor: disabled ? tokens.sunk ?? tokens.cream : tokens.card,
            fontFamily: 'inherit', fontSize: 13, color: tokens.ink, display: 'flex', alignItems: 'center',
            justifyContent: 'flex-start', textAlign: 'left', cursor: disabled ? 'not-allowed' : 'pointer',
            boxSizing: 'border-box', transition: 'border-color .12s ease, box-shadow .12s ease',
            '&:hover': disabled ? {} : { borderColor: tokens.teal },
            '&:focus-visible': { borderColor: tokens.teal, boxShadow: `0 0 0 3px ${tokens.tealSoft}` },
          }}>
          {chosen ? (
            <>
              <Avatar name={chosen.name} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{chosen.name}</Box>
              </Box>
              {chosen.department ? <Box sx={{ fontSize: 11, color: tokens.slate, flexShrink: 0, display: { xs: 'none', sm: 'block' }, maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{chosen.department}</Box> : null}
            </>
          ) : (
            <Box sx={{ flex: 1, color: tokens.slateSoft }}>{placeholder}</Box>
          )}
          <Box component="span" sx={{ fontSize: 10, color: tokens.faint ?? tokens.slateSoft, flexShrink: 0 }}>▼</Box>
        </Box>

        <Popper open={open} anchorEl={anchor} placement="bottom-start" style={{ zIndex: 1500 }}>
          <Box sx={{ width: anchor?.offsetWidth ?? 320, mt: '6px', bgcolor: tokens.card, border: `1px solid ${tokens.line}`, borderRadius: '10px', boxShadow: tokens.shadowLg, overflow: 'hidden' }}>
            <Box sx={{ p: '8px', borderBottom: `1px solid ${tokens.line}` }}>
              <Box component="input" ref={boxRef} value={q} onKeyDown={onKey}
                onChange={(e) => { setQ(e.target.value); setActive(0); }}
                placeholder="Search by name, role or department"
                sx={{ width: '100%', height: 32, p: '0 10px', fontSize: 12.5, fontFamily: 'inherit', border: `1px solid ${tokens.line}`, borderRadius: '6px', bgcolor: tokens.cream, color: tokens.ink, boxSizing: 'border-box', '&:focus': { outline: 'none', borderColor: tokens.teal, bgcolor: tokens.card } }} />
            </Box>

            <Box ref={listRef} sx={{ maxHeight: 290, overflowY: 'auto', p: '5px' }}>
              {loading && <Note>Loading people…</Note>}
              {!loading && people.length === 0 && <Note>No staff accounts yet.</Note>}
              {!loading && people.length > 0 && flat.length === 0 && <Note>Nobody matches “{q.trim()}”.</Note>}

              {groups.map((g) => (
                <Box key={g.label}>
                  <Box sx={{ fontFamily: fonts.mono, fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', color: tokens.faint ?? tokens.slateSoft, p: '10px 9px 4px', fontWeight: 700 }}>
                    {g.label} · {g.people.length}
                  </Box>
                  {g.people.map((p) => {
                    const i = flat.indexOf(p);
                    return (
                      <Row key={p.id ?? p.name} person={p} selected={value === p.name} active={i === active}
                        onMouseEnter={() => setActive(i)} onClick={() => choose(p.name)} />
                    );
                  })}
                </Box>
              ))}
            </Box>

            {value ? (
              <Box sx={{ p: '7px 10px', borderTop: `1px solid ${tokens.line}`, bgcolor: tokens.cream, display: 'flex', justifyContent: 'flex-end' }}>
                <Box component={ButtonBase} type="button" onClick={() => choose('')}
                  sx={{ fontFamily: 'inherit', fontSize: 12, fontWeight: 700, color: tokens.slate, p: '4px 8px', borderRadius: '5px', '&:hover': { bgcolor: tokens.creamWarm, color: tokens.red } }}>Clear</Box>
              </Box>
            ) : null}
          </Box>
        </Popper>
      </Box>
    </ClickAwayListener>
  );
}

/** One person in the list. */
function Row({ person, selected, active, onMouseEnter, onClick }) {
  return (
    <Box component={ButtonBase} type="button" onClick={onClick} onMouseEnter={onMouseEnter} data-active={active}
      sx={{ width: '100%', p: '7px 9px', gap: '9px', borderRadius: '7px', textAlign: 'left', display: 'flex', alignItems: 'center', justifyContent: 'flex-start', fontFamily: 'inherit', bgcolor: selected ? tokens.tealSoft : active ? tokens.cream : 'transparent' }}>
      <Avatar name={person.name} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ fontSize: 12.5, fontWeight: 600, color: tokens.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{person.name}</Box>
        <Box sx={{ fontSize: 11, color: tokens.faint ?? tokens.slateSoft, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {[person.role, person.department].filter(Boolean).join(' · ') || 'No title'}
        </Box>
      </Box>
      {selected && <Box component="span" sx={{ color: tokens.tealDark, fontSize: 13, flexShrink: 0, fontWeight: 700 }}>✓</Box>}
    </Box>
  );
}

function Avatar({ name }) {
  return (
    <Box sx={{ width: 26, height: 26, flexShrink: 0, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.mono, fontSize: 9.5, fontWeight: 700, bgcolor: tokens.tealSoft, color: tokens.tealDark }}>
      {initials(name)}
    </Box>
  );
}

const Note = ({ children }) => <Box sx={{ p: '14px 10px', fontSize: 12, color: tokens.faint ?? tokens.slateSoft, textAlign: 'center' }}>{children}</Box>;

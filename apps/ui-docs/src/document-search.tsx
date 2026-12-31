import type { UiCodeApiManifest, UiCodeComponentReference } from '@sambl/token-contract/ui-code';
import { Box, Input, Typography } from '@sambl/ui';
import { useHydrated } from '@tanstack/react-router';
import { type KeyboardEvent as ReactKey, useEffect, useRef, useState } from 'react';
import { type Destination, documentIndex, searchIndex } from './document-index';

function Highlight({ text, query }: { text: string; query: string }) {
  const start = text.toLowerCase().indexOf(query.toLowerCase().trim());
  const end = start + query.trim().length;
  return start < 0 ? (
    text
  ) : (
    <>
      {text.slice(0, start)}
      <mark>{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}

export function DocumentSearch({
  components,
  api,
  onSelect,
}: {
  components: UiCodeComponentReference[];
  api?: UiCodeApiManifest;
  onSelect: (page: Destination, anchor: string) => void;
}) {
  const hydrated = useHydrated();
  const field = useRef<HTMLInputElement>(null);
  const previous = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const visible = open && Boolean(query.trim());
  const results = visible ? searchIndex(documentIndex(components, api), query) : [];
  const index = Math.min(active, Math.max(0, results.length - 1));
  const selected = results[index];
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (
          document.activeElement instanceof HTMLElement &&
          document.activeElement !== field.current
        )
          previous.current = document.activeElement;
        field.current?.focus();
        field.current?.select();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!visible || !viewport) return;
    const resize = () =>
      document.documentElement.style.setProperty('--search-height', `${viewport.height}px`);
    resize();
    viewport.addEventListener('resize', resize);
    return () => viewport.removeEventListener('resize', resize);
  }, [visible]);
  const activeId = selected ? `doc-result-${index}` : undefined;
  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);
  const visit = (item: typeof selected) => {
    if (!item) return;
    setQuery('');
    setOpen(false);
    previous.current = null;
    onSelect(item.target, item.anchor);
  };
  function onKeyDown(event: ReactKey<HTMLElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      setQuery('');
      (previous.current ?? field.current)?.focus();
      previous.current = null;
    } else if (selected && event.key === 'Enter') {
      event.preventDefault();
      visit(selected);
    } else if (selected && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      setActive((index + results.length + (event.key === 'ArrowUp' ? -1 : 1)) % results.length);
    }
  }
  return (
    <Box
      className="ui-doc-search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
          previous.current = null;
        }
      }}
    >
      <Input.Root
        size="400"
        ref={field}
        disabled={!hydrated}
        role="combobox"
        aria-label="Search documentation"
        placeholder="Search documentation"
        aria-expanded={visible}
        aria-autocomplete="list"
        aria-controls={visible ? 'doc-results' : undefined}
        aria-activedescendant={activeId}
        autoComplete="off"
        value={query}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
        onChange={(e) => {
          setQuery(e.currentTarget.value);
          setActive(0);
          setOpen(true);
        }}
      >
        {!query && (
          <Input.AddonEnd>
            <Typography preset="compact.200.default" className="ui-shortcut">
              ⌘K / Ctrl+K
            </Typography>
          </Input.AddonEnd>
        )}
      </Input.Root>
      {visible && (
        <Box
          className="ui-search-results"
          role="region"
          aria-label="Search matches"
          tabIndex={0}
          onKeyDown={onKeyDown}
        >
          {!selected && <output>No matching documentation.</output>}
          <Box id="doc-results" role="listbox" aria-label="Documentation results">
            {results.map((r, i) => (
              <Box key={`${r.owner}-${r.anchor}`} role="presentation">
                {results[i - 1]?.owner !== r.owner && (
                  <Typography as="p" preset="compact.200.accent" className="ui-result-group">
                    {r.owner}
                  </Typography>
                )}
                <Box
                  id={`doc-result-${i}`}
                  role="option"
                  aria-label={`${r.owner} · ${r.title}`}
                  aria-selected={i === index}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => visit(r)}
                >
                  <Typography as="p" preset="compact.300.accent">
                    <Highlight text={r.title} query={query} />
                  </Typography>
                  <Typography as="p" preset="text.200.default">
                    <Highlight text={r.excerpt} query={query} />
                  </Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
}

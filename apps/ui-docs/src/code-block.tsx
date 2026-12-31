import { Box, Button, Flex, Typography } from '@sambl/ui';
import { useHydrated } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { formatSnippet } from './format-snippet';
import {
  isShellCommand,
  managerCommand,
  packageManagers,
  selectPackageManager,
  usePackageManager,
} from './package-manager-commands';

const lexemes =
  /("[^"\n]*"|'[^'\n]*'|<\/?[A-Z][\w.]*|<\/?[a-z][\w-]*|--[\w-]+|\b(?:import|export|return|from|const|function|true|false|default|pnpm|exec|sambl-ui-gen|sambl-icons)\b|\b[\w-]+(?==)|\b\d+\b)/g;
function tone(token: string) {
  if (token.startsWith('<')) return 'component';
  if (/^['"]/.test(token)) return 'string';
  if (
    /^(?:--|import$|export$|from$|return$|function$|const$|true$|false$|default$|pnpm$|exec$|sambl-)/.test(
      token,
    )
  )
    return 'keyword';
  return 'property';
}
function highlighted(text: string) {
  const parts = [];
  let offset = 0;
  for (const match of text.matchAll(lexemes)) {
    const token = match[0];
    parts.push(
      text.slice(offset, match.index),
      <span key={match.index} data-syntax={tone(token)}>
        {token}
      </span>,
    );
    offset = (match.index ?? 0) + token.length;
  }
  return [...parts, text.slice(offset)];
}
export function CodeBlock({
  title,
  source,
  language = 'tsx',
  defer = false,
  format = false,
}: {
  title: string;
  source: string;
  language?: 'tsx' | 'json';
  defer?: boolean;
  format?: boolean;
}) {
  const pre = useRef<HTMLPreElement>(null);
  const packageManager = usePackageManager();
  const shell = isShellCommand(source);
  const displayedSource = shell ? managerCommand(source, packageManager) : source;
  const [ready, setReady] = useState(!defer);
  const [result, setResult] = useState<{ source: string; text: string }>();
  const needsFormatter = !shell && (format || defer);
  const formatted = !needsFormatter
    ? displayedSource
    : result?.source === source
      ? result.text
      : undefined;
  useEffect(() => {
    if (ready || !pre.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setReady(true);
    });
    observer.observe(pre.current);
    return () => observer.disconnect();
  }, [ready]);
  useEffect(() => {
    if (!ready || !needsFormatter) return;
    let current = true;
    setStatus('');
    void formatSnippet(source, language)
      .then((text) => {
        if (current) setResult({ source, text });
      })
      .catch(() => {
        if (current) {
          setResult({ source, text: source });
          setStatus('Formatting unavailable');
        }
      });
    return () => {
      current = false;
    };
  }, [ready, source, language, needsFormatter]);
  const hydrated = useHydrated();
  const [status, setStatus] = useState('');
  async function copy() {
    if (!formatted) return;
    try {
      await navigator.clipboard.writeText(formatted);
      setStatus('Copied');
    } catch {
      setStatus('Select the text to copy');
    }
  }
  return (
    <Box className="ui-snippet">
      <Flex
        className="ui-snippet-header"
        justifyContent="space-between"
        alignItems="center"
        gap="10px"
      >
        <Typography preset="compact.250.accent">{title}</Typography>
        <Flex gap="6px" alignItems="center">
          <output>{status}</output>
          <Button.Root
            size="300"
            intent="brand"
            variant="secondary"
            type="button"
            aria-label={`Copy ${title}`}
            disabled={!hydrated || !formatted}
            onClick={() => void copy()}
          >
            <Button.Label>Copy</Button.Label>
          </Button.Root>
        </Flex>
      </Flex>
      {shell && (
        <fieldset
          disabled={!hydrated}
          className="ui-package-managers"
          aria-label={`${title} package manager`}
        >
          {packageManagers.map((manager) => (
            <button
              key={manager}
              type="button"
              aria-pressed={packageManager === manager}
              onClick={() => {
                selectPackageManager(manager);
                setStatus('');
              }}
            >
              {manager}
            </button>
          ))}
        </fieldset>
      )}
      <Box as="pre" ref={pre} className="ui-code" tabIndex={0} aria-label={title}>
        {format && !formatted ? 'Formatting…' : <code>{highlighted(formatted ?? source)}</code>}
      </Box>
    </Box>
  );
}

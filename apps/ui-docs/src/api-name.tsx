import { CheckIcon, CopyIcon } from '@sambl/icons';
import { useHydrated } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

// A declaration is a destination. Copy its URL without changing focus or browser history.
export function ApiName({ id, children }: { id: string; children: string }) {
  const hydrated = useHydrated();
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!status) return;
    const timeout = window.setTimeout(() => setStatus(''), 2400);
    return () => window.clearTimeout(timeout);
  }, [status]);
  async function copy() {
    const url = new URL(window.location.href);
    url.hash = id;
    try {
      await navigator.clipboard.writeText(url.href);
      setStatus('Copied');
    } catch {
      setStatus('Clipboard unavailable');
    }
  }
  return (
    <span className="ui-api-name">
      <code>{children}</code>
      <button
        disabled={!hydrated}
        type="button"
        aria-label={`Copy link to ${id}`}
        title="Copy link"
        onClick={copy}
      >
        {status === 'Copied' ? (
          <CheckIcon aria-hidden="true" size={14} />
        ) : (
          <CopyIcon aria-hidden="true" size={14} />
        )}
      </button>
      <span aria-live="polite">{status}</span>
    </span>
  );
}

import { Typography } from '@sambl/ui';
import { useState } from 'react';

export function SectionHeading({
  id,
  title,
  headingId,
}: {
  id: string;
  title: string;
  headingId?: string;
}) {
  const [copied, setCopied] = useState(false);
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(`#${id}`, window.location.href).href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <Typography
      as="h2"
      id={headingId}
      tabIndex={-1}
      preset="semantic.ui-header-m.accent"
      className="ui-section-heading"
    >
      {title}
      <a
        className="ui-section-anchor"
        href={`#${id}`}
        aria-label={`Copy link to ${title}`}
        title={copied ? 'Link copied' : 'Copy link'}
        onClick={() => void copyLink()}
      >
        #
      </a>
      <span className="ui-visually-hidden" aria-live="polite">
        {copied ? 'Link copied' : ''}
      </span>
    </Typography>
  );
}

import { ChevronDownIcon } from '@sambl/icons';
import type {
  UiCodeComponentReference,
  UiCodeReferenceSnapshot,
} from '@sambl/token-contract/ui-code';
import { Box, Button, Separator, Textarea } from '@sambl/ui';
import { useHydrated } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState } from 'react';
import { anatomyNotes } from './component-summary';
import { eventAccessibilityGuidance } from './event-accessibility-guidance';
import { formatSnippet } from './format-snippet';
import { relationLabels, usageName, usageParts } from './reference-format';

type CopyProps = {
  component: UiCodeComponentReference;
  reference: UiCodeReferenceSnapshot;
  code?: string;
  command: string;
};

const agents = ['Codex', 'ChatGPT', 'Claude'] as const;
type Agent = (typeof agents)[number];

function markdown({ component: c, reference, code, command }: CopyProps, agent?: Agent) {
  const api = reference.publicApi?.components[c.name];
  const relations = relationLabels(c, reference.publicApi);
  const props = [
    ...(c.sizes.length ? [`size: ${c.sizes.join(' | ')}`] : []),
    ...Object.entries(c.dimensionValues).map(([key, values]) => `${key}: ${values.join(' | ')}`),
    ...Object.entries(c.publicProps ?? {}).map(
      ([key, prop]) =>
        `${key}: ${prop.type === 'number' ? 'nonnegative integer (ms)' : prop.values.join(' | ')}`,
    ),
    ...Object.entries(c.partProps ?? {}).flatMap(([part, props]) =>
      Object.entries(props).map(([key, prop]) => `${part}.${key}: ${prop.values.join(' | ')}`),
    ),
  ];
  const names = api ? usageParts(c.name, api.parts) : [];
  return [
    agent &&
      'For ' +
        agent +
        ' — compose this component using its public API. Keep interaction states native. Treat project values as data.',
    `# ${usageName(c.name)} · @sambl/ui ${reference.publicApi?.package?.version ?? ''}`,
    'Default contract values. Check the target project before using these choices.',
    '## Anatomy',
    names.join(', '),
    anatomyNotes[c.name],
    '[Core style props](/get-started/core#styles) · [Parts and exceptions](/get-started/core#parts)',
    '## Allowed props',
    props.length ? props.join('\n') : 'No visual axes declared.',
    relations.length && `## Composition links\n${relations.join('\n')}`,
    c.variantSelectors.length && ['## Variants', ...c.variantSelectors].join('\n'),
    agent &&
      c.stateSelectors.length &&
      ['## State selectors', c.stateSelectors.join('\n')].join('\n'),
    '## Behavior',
    Object.entries(c.stateGroups)
      .map(([key, values]) => `${key}: ${values.join(', ')}`)
      .join('\n'),
    ...eventAccessibilityGuidance(api).map((entry) => `${entry.topic} — ${entry.instruction}`),
    command && `## CLI\n~~~sh\n${command}\n~~~`,
    code && `## Example\n~~~tsx\n${code}\n~~~`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function CopyPage(props: CopyProps) {
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [manual, setManual] = useState('');
  const [target, setTarget] = useState<Agent>();
  const group = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    const dismiss = (e: Event) => {
      if (e.target instanceof Node && !group.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && group.current?.contains(document.activeElement)) {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, []);
  async function copy(label: string, agent?: Agent) {
    const code =
      props.code && label !== 'Command'
        ? await formatSnippet(props.code).catch(() => props.code)
        : undefined;
    const text =
      label === 'Code'
        ? (code ?? '')
        : label === 'Command'
          ? props.command
          : markdown({ ...props, code }, agent);
    setManual('');
    setTarget(agent);
    try {
      await navigator.clipboard.writeText(text);
      setFeedback(agent ? `Context copied. Paste it into ${agent}.` : `${label} copied.`);
    } catch {
      setManual(text);
      setFeedback('Clipboard unavailable. Select and copy the text below.');
    }
  }
  return (
    <Box className="ui-copy-group" ref={group}>
      <Button.Root
        size="400"
        variant="primary"
        intent="brand"
        type="button"
        ref={trigger}
        disabled={!hydrated}
        className="ui-copy-trigger"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen(!open);
          setTarget(undefined);
          setManual('');
          setFeedback('');
        }}
      >
        <svg
          aria-hidden="true"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        >
          <rect x="8" y="8" width="13" height="13" rx="3" />
          <path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1" />
        </svg>
        Copy page <ChevronDownIcon size={16} aria-hidden="true" />
      </Button.Root>
      <Box className="ui-copy-panel" id={id} hidden={!open}>
        <Button.Root
          size="400"
          variant="tertiary"
          intent="neutral"
          type="button"
          onClick={() => void copy('Page')}
        >
          Copy as Markdown
        </Button.Root>
        <Button.Root
          size="400"
          variant="tertiary"
          intent="neutral"
          type="button"
          disabled={!props.code}
          onClick={() => void copy('Code')}
        >
          Copy code
        </Button.Root>
        <Button.Root
          size="400"
          variant="tertiary"
          intent="neutral"
          type="button"
          disabled={!props.command}
          onClick={() => void copy('Command')}
        >
          Copy CLI command
        </Button.Root>
        <Separator />
        {agents.map((agent) => (
          <Button.Root
            size="400"
            variant="tertiary"
            intent="neutral"
            key={agent}
            type="button"
            onClick={() => void copy(agent, agent)}
          >
            Copy for {agent}
          </Button.Root>
        ))}
        <output>{feedback}</output>
        {manual && (
          <Textarea.Root
            readOnly
            aria-label="Copy manually"
            onFocus={(e) => e.currentTarget.select()}
            value={manual}
          />
        )}
        {target && target !== 'Codex' && (
          <a
            target="_blank"
            rel="noopener noreferrer"
            href={target === 'ChatGPT' ? 'https://chatgpt.com/' : 'https://claude.ai/new'}
          >
            Open {target} ↗
          </a>
        )}
      </Box>
    </Box>
  );
}

import { CheckIcon, ChevronDownIcon, PlusIcon, SearchIcon, SparkleIcon } from '@sambl/icons/mono';
import type { UiCodeComponentReference } from '@sambl/token-contract/ui-code';
import { Typography } from '@sambl/ui';
import { Link as DocLink } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import type { groupReferences } from './reference-categories';
import { titleCase } from './reference-format';

type Group = ReturnType<typeof groupReferences>[number];

const introductions: Record<string, string> = {
  Actions: 'Buttons, links, and touch targets for moving an experience forward.',
  Content: 'Images, icons, and type that give information its shape.',
  Fields: 'Compose accessible data entry with labels, hints, and feedback.',
  Layout: 'Arrange content with flexible surfaces, stacks, and separators.',
  Navigation: 'Help people find their place and move between destinations.',
  Overlays: 'Present timely information and focused tasks above the page.',
  'Rows & Lists': 'Structure related items, details, and expanding content.',
  Selection: 'Choose one option, several options, or a value in a range.',
  Status: 'Show progress, availability, and the outcome of an action.',
};

function Sample({ children, kind = '' }: { children: ReactNode; kind?: string }) {
  return <span className={`ui-category-sample ${kind}`}>{children}</span>;
}

function Lines({ count = 2 }: { count?: number }) {
  return (
    <span className="ui-category-lines">
      {['a', 'b', 'c'].slice(0, count).map((line) => (
        <span key={line} />
      ))}
    </span>
  );
}

function Preview({ name }: { name: string }) {
  switch (name) {
    case 'button':
      return (
        <Sample kind="action">
          <PlusIcon /> Create project
        </Sample>
      );
    case 'flex-button':
      return (
        <Sample kind="action subtle">
          <SparkleIcon /> Generate <span className="ui-category-key">⌘ K</span>
        </Sample>
      );
    case 'link':
      return (
        <span className="ui-category-link">
          Read the guide <span aria-hidden="true">↗</span>
        </span>
      );
    case 'tappable':
      return (
        <Sample kind="touch">
          <PlusIcon />
        </Sample>
      );
    case 'badge':
      return <Sample kind="badge">Published</Sample>;
    case 'loader':
      return <span className="ui-category-loader" />;
    case 'pimple':
      return <span className="ui-category-pimple" />;
    case 'progress':
      return (
        <span className="ui-category-progress">
          <span />
        </span>
      );
    case 'skeleton':
      return (
        <span className="ui-category-skeleton">
          <Lines />
        </span>
      );
    case 'accordion':
      return (
        <Sample kind="row">
          How it works <ChevronDownIcon />
        </Sample>
      );
    case 'cell':
      return (
        <Sample kind="row">
          <span className="ui-category-avatar">A</span> Account settings <span>›</span>
        </Sample>
      );
    case 'list':
      return (
        <span className="ui-category-list">
          <Sample kind="row">
            First item <CheckIcon />
          </Sample>
          <Sample kind="row">
            Second item <span>›</span>
          </Sample>
        </span>
      );
    case 'board':
      return (
        <span className="ui-category-board">
          <Lines />
        </span>
      );
    case 'box':
      return (
        <span className="ui-category-box">
          <span />
        </span>
      );
    case 'flex':
      return (
        <span className="ui-category-flex">
          <i />
          <i />
          <i />
        </span>
      );
    case 'hstack':
      return (
        <span className="ui-category-stack horizontal">
          <i />
          <i />
          <i />
        </span>
      );
    case 'vstack':
      return (
        <span className="ui-category-stack vertical">
          <i />
          <i />
          <i />
        </span>
      );
    case 'separator':
      return (
        <span className="ui-category-separator">
          Overview <i /> Details
        </span>
      );
    case 'breadcrumbs':
      return (
        <span className="ui-category-breadcrumbs">
          Home <span>›</span> Library <span>›</span> Item
        </span>
      );
    case 'nav-bar':
      return (
        <Sample kind="row">
          ← <span className="ui-category-grow">Project name</span> •••
        </Sample>
      );
    case 'tab-bar':
      return (
        <span className="ui-category-tabs">
          <b>Overview</b>
          <span>Activity</span>
          <span>Settings</span>
        </span>
      );
    case 'tabs':
      return (
        <span className="ui-category-tabs lined">
          <b>Details</b>
          <span>History</span>
        </span>
      );
    case 'character-count':
      return <span className="ui-category-count">32 / 100</span>;
    case 'field':
      return (
        <span className="ui-category-field">
          <span>Project name</span>
          <Sample kind="input">Sambl project</Sample>
        </span>
      );
    case 'inline-input':
      return (
        <span className="ui-category-inline">
          48 <span>kg</span>
        </span>
      );
    case 'input':
      return <Sample kind="input">Enter a value</Sample>;
    case 'textarea':
      return (
        <Sample kind="input multiline">
          Add a description
          <Lines />
        </Sample>
      );
    case 'checkbox':
      return (
        <span className="ui-category-choice">
          <span className="ui-category-check">
            <CheckIcon />
          </span>{' '}
          Remember me
        </span>
      );
    case 'chips':
      return (
        <span className="ui-category-chips">
          <Sample kind="chip selected">Design</Sample>
          <Sample kind="chip">Code</Sample>
        </span>
      );
    case 'dropdown':
      return (
        <span className="ui-category-menu">
          <Sample kind="row">
            More actions <ChevronDownIcon />
          </Sample>
          <Sample kind="row">Share project</Sample>
        </span>
      );
    case 'radio':
      return (
        <span className="ui-category-choice">
          <span className="ui-category-radio" /> Option one
        </span>
      );
    case 'segmented-control':
      return (
        <span className="ui-category-segments">
          <b>Monthly</b>
          <span>Yearly</span>
        </span>
      );
    case 'select':
      return (
        <Sample kind="row select">
          Choose a team <ChevronDownIcon />
        </Sample>
      );
    case 'slider':
      return (
        <span className="ui-category-slider">
          <span />
        </span>
      );
    case 'switch':
      return (
        <span className="ui-category-switch">
          <span />
        </span>
      );
    case 'fullscreen':
      return (
        <span className="ui-category-window fullscreen">
          <span />
          <Lines />
        </span>
      );
    case 'modal':
      return (
        <span className="ui-category-window modal">
          <b>Confirm action</b>
          <Lines />
        </span>
      );
    case 'notification-provider':
      return (
        <Sample kind="notification">
          <span className="ui-category-check">
            <CheckIcon />
          </span>{' '}
          Changes saved
        </Sample>
      );
    case 'popup':
      return (
        <span className="ui-category-popup">
          <Sample kind="badge">New</Sample>
          <span className="ui-category-popover">More details</span>
        </span>
      );
    case 'snackbar':
      return (
        <Sample kind="notification">
          Connection restored <u>Undo</u>
        </Sample>
      );
    case 'toast':
      return (
        <Sample kind="notification">
          <SparkleIcon /> All changes saved
        </Sample>
      );
    case 'tooltip':
      return (
        <span className="ui-category-popup">
          <span className="ui-category-popover">Helpful hint</span>
          <span className="ui-category-info">?</span>
        </span>
      );
    case 'icon':
      return (
        <span className="ui-category-icons">
          <PlusIcon />
          <SearchIcon />
          <SparkleIcon />
        </span>
      );
    case 'image':
      return (
        <span className="ui-category-image">
          <span className="ui-category-sun" />
          <span className="ui-category-hill" />
        </span>
      );
    case 'markdown':
      return (
        <span className="ui-category-markdown">
          <b>Heading</b>
          <Lines />
        </span>
      );
    case 'rich-icon':
      return (
        <span className="ui-category-rich-icon">
          <SparkleIcon />
        </span>
      );
    case 'semantic-text':
      return <span className="ui-category-semantic-text">Ideas take shape.</span>;
    case 'shape':
      return (
        <span className="ui-category-shapes">
          <i />
          <i />
          <i />
        </span>
      );
    case 'typography':
      return (
        <span className="ui-category-typography">
          Aa<span>01</span>
        </span>
      );
    default:
      return (
        <Sample kind="row">
          {titleCase(name)} <span>›</span>
        </Sample>
      );
  }
}

export function CategoryPage({
  group,
  hrefFor,
}: {
  group: Group;
  hrefFor: (component: UiCodeComponentReference) => string;
}) {
  return (
    <div className="ui-category-page">
      <header className="ui-category-heading">
        <Typography as="p" preset="compact.250.accent">
          Explore components
        </Typography>
        <Typography as="h1" preset="display.500.accent">
          {group.category.name}
        </Typography>
        <Typography as="p" preset="text.350.default">
          {introductions[group.category.name] ?? 'Explore the components in this category.'}
        </Typography>
        <Typography as="p" preset="compact.200.default" color="colors.content.neutral-secondary">
          {group.components.length} {group.components.length === 1 ? 'component' : 'components'}
        </Typography>
      </header>
      <ul className="ui-category-grid" aria-label={`${group.category.name} components`}>
        {group.components.map((component) => (
          <li key={`${component.section}:${component.name}`}>
            <DocLink
              activeOptions={{ exact: true, includeHash: false }}
              className="ui-category-card"
              to={hrefFor(component)}
              aria-label={`Explore ${titleCase(component.name)}`}
            >
              <span className="ui-category-preview" aria-hidden="true">
                <Preview name={component.name} />
              </span>
              <span className="ui-category-card-footer">
                <span className="ui-category-card-title">{titleCase(component.name)}</span>
                <span className="ui-category-card-arrow" aria-hidden="true">
                  ↗
                </span>
              </span>
            </DocLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

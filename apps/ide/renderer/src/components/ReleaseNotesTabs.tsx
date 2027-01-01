import { useEffect, type ReactElement, type ReactNode } from 'react';
import type { ReleaseNotes } from '../../../shared/release-notes-contract';
import { Icon } from './Icon';
import './release-notes.css';

const entities: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&#64;': '@',
  '&#35;': '#',
};

function text(value: string): string {
  return value
    .replace(/&(amp|lt|gt|#64|#35);/g, (entity) => entities[entity] ?? entity)
    .replace(/\\([\\`*_[\]~])/g, '$1');
}

function inline(value: string, openLink: (url: string) => void): ReactNode {
  const parts: ReactNode[] = [];
  let start = 0;
  for (const match of value.matchAll(/\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)|`([^`\n]+)`/g)) {
    parts.push(text(value.slice(start, match.index)));
    if (match[1] && match[2]) {
      const url = match[2];
      parts.push(
        <a
          key={match.index}
          href={url}
          onClick={(event) => {
            event.preventDefault();
            openLink(url);
          }}
        >
          {text(match[1])}
        </a>,
      );
    } else if (match[3]) parts.push(<code key={match.index}>{text(match[3])}</code>);
    start = match.index + match[0].length;
  }
  parts.push(text(value.slice(start)));
  return parts;
}

function NotesContent({
  notes,
  openLink,
}: {
  readonly notes: ReleaseNotes;
  readonly openLink: (url: string) => void;
}): ReactElement {
  const blocks = notes.markdown.trim().split(/\r?\n\s*\r?\n/);
  return (
    <article className="wr-release-notes-article">
      {blocks.map((block, index) => {
        if (block.startsWith('### '))
          return <h3 key={index}>{inline(block.slice(4), openLink)}</h3>;
        if (block.startsWith('## ')) return <h2 key={index}>{inline(block.slice(3), openLink)}</h2>;
        if (block.startsWith('# ')) return <h1 key={index}>{inline(block.slice(2), openLink)}</h1>;
        if (block.startsWith('- ')) {
          return (
            <ul key={index}>
              {block
                .slice(2)
                .split(/\r?\n- /)
                .map((item, itemIndex) => (
                  <li key={itemIndex}>{inline(item, openLink)}</li>
                ))}
            </ul>
          );
        }
        return <p key={index}>{inline(block.replace(/\r?\n/g, ' '), openLink)}</p>;
      })}
      <p>
        <a
          href={notes.releaseUrl}
          onClick={(event) => {
            event.preventDefault();
            openLink(notes.releaseUrl);
          }}
        >
          View this release on GitHub
        </a>
      </p>
    </article>
  );
}

interface ReleaseNotesTabsProps {
  readonly tab: ReleaseNotes | null;
  readonly active: boolean;
  readonly close: () => void;
  readonly selectNotes: () => void;
  readonly selectProject: () => void;
  readonly markShown: () => void;
  readonly openLink: (url: string) => void;
  readonly children: ReactNode;
}

export function ReleaseNotesTabs({
  tab,
  active,
  close,
  selectNotes,
  selectProject,
  markShown,
  openLink,
  children,
}: ReleaseNotesTabsProps): ReactElement {
  const notesActive = tab !== null && active;
  useEffect(() => {
    if (notesActive) markShown();
  }, [markShown, notesActive]);

  return (
    <div className="wr-release-workspace" data-has-notes={tab !== null}>
      {tab && (
        <div className="wr-release-tab-strip">
          <div
            role="tablist"
            aria-label="Workspace tabs"
            onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const activateNotes = event.key === 'End' || (event.key !== 'Home' && !active);
              if (activateNotes) selectNotes();
              else selectProject();
              const tabs = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
              tabs[activateNotes ? 1 : 0]?.focus();
            }}
          >
            <button
              id="wr-release-project-tab"
              type="button"
              role="tab"
              aria-selected={!notesActive}
              aria-controls="wr-release-project-panel"
              tabIndex={notesActive ? -1 : 0}
              onClick={selectProject}
            >
              Workspace
            </button>
            <button
              id="wr-release-notes-tab"
              type="button"
              role="tab"
              aria-selected={notesActive}
              aria-controls="wr-release-notes-panel"
              tabIndex={notesActive ? 0 : -1}
              onClick={selectNotes}
            >
              Release Notes
            </button>
          </div>
          <button
            type="button"
            aria-label="Close Release Notes"
            title="Close Release Notes"
            onClick={close}
          >
            <Icon name="close" />
          </button>
        </div>
      )}
      <div
        id="wr-release-project-panel"
        className="wr-release-project-panel"
        hidden={notesActive}
        role={tab ? 'tabpanel' : undefined}
        aria-labelledby={tab ? 'wr-release-project-tab' : undefined}
      >
        {children}
      </div>
      {tab && (
        <div
          id="wr-release-notes-panel"
          className="wr-release-notes-panel"
          role="tabpanel"
          aria-labelledby="wr-release-notes-tab"
          hidden={!notesActive}
          tabIndex={0}
        >
          <NotesContent notes={tab} openLink={openLink} />
        </div>
      )}
    </div>
  );
}

import { useState, type ReactElement } from 'react';
import type {
  ExtensionTemplate,
  GitHubRepository,
} from '../../../shared/extension-authoring-contracts';
import { Icon } from './Icon';

export function ExtensionAuthoringTemplate({
  busy,
  create,
  open,
  active,
  repository,
  login,
  onLink,
  onUnlink,
}: {
  readonly active: boolean;
  readonly repository?: GitHubRepository;
  readonly login?: string;
  readonly onLink: () => void;
  readonly onUnlink: () => void;
  readonly busy: boolean;
  readonly create: (template: ExtensionTemplate) => void;
  readonly open: () => void;
}): ReactElement {
  const [visual, setVisual] = useState(true);
  const [type, setType] = useState('');
  const [name, setName] = useState<string | null>(null);
  const suggested = type.replace(/([a-z0-9])([A-Z])/gu, '$1-$2').toLowerCase();
  const [author, setAuthor] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [description, setDescription] = useState('');
  const publisher = repository && login ? '@' + login : undefined;
  return (
    <form
      hidden={!active}
      onSubmit={(event) => {
        event.preventDefault();
        create({
          visual,
          type,
          name: name ?? suggested,
          version,
          author: publisher ?? author,
          description,
        });
      }}
    >
      <div className="wr-extension-templates" role="group" aria-label="Component type">
        {[true, false].map((option) => (
          <button
            key={String(option)}
            type="button"
            disabled={busy}
            data-extension-kind={option ? 'visual' : 'nonvisual'}
            aria-pressed={option === visual}
            onClick={() => setVisual(option)}
          >
            <Icon name={option ? 'panels-top-left' : 'workflow'} />
            <span>
              <strong>{option ? 'Visual Component' : 'Nonvisual Component'}</strong>
              {option ? 'A control on the canvas' : 'A service with methods and events'}
            </span>
            {option === visual && <Icon name="check" />}
          </button>
        ))}
      </div>
      <div className="wr-extension-fields">
        <label>
          Component class
          <input
            required
            data-extension-type
            disabled={busy}
            autoComplete="off"
            maxLength={58}
            pattern="(?!Web)[A-Z][A-Za-z0-9]{1,57}"
            title="Use PascalCase with 2 to 58 letters or digits. Web is reserved."
            placeholder="AcmeCounter"
            value={type}
            onChange={(event) => setType(event.currentTarget.value)}
          />
        </label>
        <label>
          npm package
          <input
            required
            data-extension-package
            disabled={busy}
            autoComplete="off"
            maxLength={214}
            placeholder="@acme/counter"
            value={name ?? suggested}
            onChange={(event) => setName(event.currentTarget.value)}
          />
        </label>
        <label>
          Author
          <input
            required
            data-extension-author
            disabled={busy}
            readOnly={!!publisher}
            maxLength={100}
            placeholder="Name or organization"
            value={publisher ?? author}
            onChange={(event) => setAuthor(event.currentTarget.value)}
          />
        </label>
        <label>
          Version
          <input
            required
            data-extension-version
            disabled={busy}
            maxLength={64}
            placeholder="1.0.0"
            pattern="(0|[1-9][0-9]*)[.](0|[1-9][0-9]*)[.](0|[1-9][0-9]*)"
            title="Enter a stable version such as 1.0.0."
            value={version}
            onChange={(event) => setVersion(event.currentTarget.value)}
          />
        </label>
        <label>
          Description
          <input
            disabled={busy}
            maxLength={500}
            placeholder="What does this extension add?"
            value={description}
            onChange={(event) => setDescription(event.currentTarget.value)}
          />
        </label>
      </div>
      <div className="wr-extension-binding">
        <Icon name={repository ? 'git-branch' : 'folder'} />
        <span>
          {repository
            ? repository.fullName + ' · Author locked to ' + publisher
            : 'Local extension'}
        </span>
        <button
          type="button"
          className="wr-extension-link"
          data-extension-link
          disabled={busy}
          onClick={repository ? onUnlink : onLink}
        >
          {repository ? 'Remove link' : 'Link GitHub repository…'}
        </button>
      </div>
      <p className="wr-modal-description">
        Choose a parent folder to create{' '}
        {type ? <code>webrad-{type}</code> : 'a new extension folder'} with a TypeScript runtime,
        manifest and preview.
      </p>
      <footer className="wr-modal-actions">
        <button
          type="button"
          data-extension-open={active || undefined}
          disabled={busy}
          onClick={open}
        >
          <Icon name="folder-open" /> Open Extension…
        </button>
        <button type="submit" className="primary" data-extension-create disabled={busy}>
          Create Extension…
        </button>
      </footer>
    </form>
  );
}

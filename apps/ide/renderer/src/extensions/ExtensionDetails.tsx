import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import type {
  ExtensionComponent,
  ExtensionRelease,
  LocalExtension,
} from '../../../shared/package-contracts';
import { Icon } from '../components/Icon';
import { samePublisher, type StoreEntry } from './project-extensions';

const publisherLabels = {
  community: {
    label: 'Community',
    detail: 'WebRAD has no verified publisher record for this release.',
  },
  declared: {
    label: 'GitHub linked (declared)',
    detail:
      'The package declares a GitHub account and repository. WebRAD has not verified this link.',
  },
  verified: {
    label: 'Verified Publisher',
    detail: 'WebRAD reviewed this npm scope, package, GitHub owner and repository.',
  },
  official: {
    label: 'Official',
    detail: 'WebRAD reviewed this publisher and recognizes the package as an official extension.',
  },
};

function publisherStatus(release: ExtensionRelease): keyof typeof publisherLabels {
  if (!release.publisher) return 'community';
  if (!release.verified) return 'declared';
  return release.official ? 'official' : 'verified';
}

function extensionKind(release: ExtensionRelease): string {
  if (!release.components.length) return 'Components';
  const visual = release.components.some((component) => component.visual);
  const service = release.components.some((component) => !component.visual);
  if (visual && service) return 'Visual & nonvisual';
  return visual ? 'Visual' : 'Nonvisual';
}

export function ExtensionIdentity({
  name,
  release,
}: Pick<StoreEntry, 'name' | 'release'>): ReactElement {
  const kind = extensionKind(release);
  const title = release.components.length === 1 ? release.components[0]?.displayName : name;
  const status = publisherStatus(release);
  const publisher = publisherLabels[status];
  return (
    <>
      <span className="wr-extension-icon" data-kind={kind}>
        <Icon
          name={
            kind === 'Visual' ? 'panels-top-left' : kind === 'Nonvisual' ? 'workflow' : 'blocks'
          }
        />
      </span>
      <span className="wr-extension-identity">
        <span>
          <strong>{title}</strong> <span>v{release.version}</span>
        </span>
        {title !== name && <span>{name}</span>}
        <span className="wr-extension-byline">
          {release.author && <span>{release.author}</span>}
          {status === 'verified' || status === 'official' ? (
            <span
              data-extension-publisher={status}
              title={publisher.detail}
              aria-label={publisher.label}
              role="img"
            >
              <Icon name="badge-check" /> {publisher.label}
            </span>
          ) : (
            <span data-extension-publisher={status} title={publisher.detail}>
              {publisher.label}
            </span>
          )}
          <span>{kind}</span>
        </span>
      </span>
    </>
  );
}

function ComponentDetails({ component }: { readonly component: ExtensionComponent }): ReactElement {
  const { displayName, type, visual, properties, events } = component;
  const heading = (
    <span className="wr-extension-component">
      <Icon name={visual ? 'panels-top-left' : 'workflow'} />
      <strong>{displayName}</strong>
      {type !== displayName && <code>{type}</code>}
      <span>{visual ? 'Visual' : 'Nonvisual'}</span>
    </span>
  );
  if (!properties.length && !events.length) return heading;
  return (
    <details className="wr-extension-api">
      <summary>{heading}</summary>
      {properties.length > 0 && (
        <section>
          <h4>Properties</h4>
          {properties.map((property) => (
            <div key={property.name}>
              <code>{property.name}</code> <span>{property.type}</span>
              {property.description && <p>{property.description}</p>}
            </div>
          ))}
        </section>
      )}
      {events.length > 0 && (
        <section>
          <h4>Events</h4>
          {events.map((event) => (
            <div key={event.name}>
              <code>{event.name}</code>
              {event.description && <p>{event.description}</p>}
            </div>
          ))}
        </section>
      )}
    </details>
  );
}

export interface ExtensionSelection extends StoreEntry {
  readonly local?: LocalExtension;
}

interface ExtensionDetailsProps {
  readonly entry: ExtensionSelection;
  readonly disabled: boolean;
  readonly projectName?: string;
  readonly onBack: () => void;
  readonly onRestore: () => void;
  readonly onInstall: (version: string) => void;
  readonly onRemove: () => void;
}

export function ExtensionDetails({
  entry,
  disabled,
  projectName,
  onBack,
  onRestore,
  onInstall,
  onRemove,
}: ExtensionDetailsProps): ReactElement {
  const { installed, catalog, local, name } = entry;
  const back = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => back.current?.focus(), []);
  const [version, setVersion] = useState(entry.release.version);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const releases = new Map(catalog?.releases.map((item) => [item.version, item]));
  if (!local && installed) releases.set(installed.saved.version, installed.saved);
  const release = releases.get(version) ?? entry.release;
  const current = installed?.saved.version === version;
  const update =
    installed?.dependency?.extensionUpdate && installed.dependency.extension?.version === version;
  const origin = local || (current && installed?.dependency?.local) ? 'Local archive' : 'npm';
  const pinned = installed?.saved.publisher;
  const publisherMismatch = !!pinned && !samePublisher(pinned, release.publisher);
  const wrongSource = !!local && !!pinned && !installed?.dependency?.local;
  return (
    <article className="wr-extension-details" data-extension-details={name}>
      <button ref={back} type="button" onClick={onBack} className="wr-extension-back">
        <Icon name="arrow-left" /> Back to extensions
      </button>
      <div className="wr-extension-heading">
        <ExtensionIdentity name={name} release={release} />
      </div>
      {release.description && <p>{release.description}</p>}
      <div className="wr-extension-actions">
        <label>
          Version
          <select
            aria-label="Extension version"
            value={version}
            disabled={releases.size < 2}
            onChange={(event) => setVersion(event.currentTarget.value)}
          >
            {[...releases.keys()].map((key) => (
              <option key={key} value={key}>
                {key}
                {installed?.saved.version === key ? ' (project)' : ''}
              </option>
            ))}
          </select>
        </label>
        {installed?.dependency?.extensionRequiresUpdate && current && !local ? (
          <span className="wr-extension-warning">Requires update</span>
        ) : installed?.issue && current && !local ? (
          <button type="button" className="primary" disabled={disabled} onClick={onRestore}>
            <Icon name="download" /> Restore project dependencies
          </button>
        ) : current && !local ? (
          <span className="wr-extension-installed">
            <Icon name="check" /> Installed
          </span>
        ) : (
          <button
            type="button"
            data-extension-install
            className="primary"
            disabled={
              disabled ||
              !projectName ||
              (!local && installed?.dependency?.local) ||
              publisherMismatch ||
              wrongSource
            }
            onClick={() => onInstall(version)}
          >
            <Icon name="download" />
            {local && installed
              ? 'Replace from file'
              : update
                ? 'Update'
                : installed
                  ? 'Change version'
                  : 'Install in project'}
          </button>
        )}
        {installed && !local && (
          <button
            type="button"
            disabled={disabled || installed.usage.length > 0}
            onClick={() => setConfirmRemove(true)}
          >
            <Icon name="trash" /> Uninstall
          </button>
        )}
      </div>
      {confirmRemove && (
        <div className="wr-extension-notice" role="alert">
          <span>
            Remove {name} from {projectName}?
          </span>
          <button type="button" disabled={disabled} onClick={() => setConfirmRemove(false)}>
            Cancel
          </button>
          <button type="button" disabled={disabled} onClick={onRemove}>
            Confirm removal
          </button>
        </div>
      )}
      {installed?.issue && <p className="wr-extension-warning">{installed.issue}</p>}
      {!local && catalog?.partialHistory && (
        <p>
          Only part of the npm version history is shown. To find a specific release, search for{' '}
          <code>{name}@1.2.3</code> using the version you need.
        </p>
      )}
      {publisherMismatch && (
        <p className="wr-extension-warning">
          This version changes the GitHub publisher or repository saved in the project.
        </p>
      )}
      {wrongSource && (
        <p className="wr-extension-warning">Update this GitHub-linked extension from npm.</p>
      )}
      {!local && installed?.dependency?.extensionUpdateError && (
        <p className="wr-extension-warning">{installed.dependency.extensionUpdateError}</p>
      )}
      {installed?.dependency?.local && !local && (
        <p>To update this local extension, choose a new archive with Install from File.</p>
      )}
      <dl>
        <div>
          <dt>Source</dt>
          <dd>{origin}</dd>
        </div>
        <div>
          <dt>Publisher</dt>
          <dd data-extension-publisher-detail>
            {publisherLabels[publisherStatus(release)].detail}
          </dd>
        </div>
        {release.publisher && (
          <div>
            <dt>{release.verified ? 'GitHub repository' : 'Declared GitHub repository'}</dt>
            <dd>
              {release.publisher.login}/{release.publisher.repository}
            </dd>
          </div>
        )}
        <div>
          <dt>WebRAD API</dt>
          <dd>v{release.apiVersion}</dd>
        </div>
        {release.license && (
          <div>
            <dt>License</dt>
            <dd>{release.license}</dd>
          </div>
        )}
        {installed && (
          <div>
            <dt>Project version</dt>
            <dd>{installed.saved.version}</dd>
          </div>
        )}
      </dl>
      <h3>Components</h3>
      {release.components.length === 0 && (
        <p>This package lists its components after installation.</p>
      )}
      {release.components.map((component) => (
        <ComponentDetails key={component.type} component={component} />
      ))}
      {installed && installed.usage.length > 0 && (
        <p>Remove these instances before uninstalling: {installed.usage.join(', ')}.</p>
      )}
      {projectName && (!current || local) && (
        <p>
          Installing saves {projectName}. Extension code runs in Preview and in your published
          application.
        </p>
      )}
    </article>
  );
}

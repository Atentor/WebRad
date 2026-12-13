import { useEffect, useState } from 'react';
import type { CodexLiveEntry, CodexProgress } from '../../../shared/codex-contracts';
import { Icon } from './Icon';

export function CodexLiveTranscript({
  entries,
  streaming = false,
}: {
  readonly entries: readonly CodexLiveEntry[];
  readonly streaming?: boolean;
}) {
  return (
    <div className="wr-codex-live-transcript">
      {entries.map(({ id, kind, text }, index) => (
        <div className="wr-codex-live-entry" data-kind={kind} key={id}>
          {kind === 'reasoning' && entries[index - 1]?.kind !== 'reasoning' && (
            <span className="wr-codex-live-label">Reasoning summary</span>
          )}
          <p>
            {text}
            {streaming && index === entries.length - 1 && (
              <span className="wr-codex-live-cursor" aria-hidden="true" />
            )}
          </p>
        </div>
      ))}
    </div>
  );
}

/** Activity reflects host/provider events; elapsed time is not an estimated completion percentage. */
export function CodexActivity({
  progress,
  stopping,
}: {
  readonly progress: CodexProgress | null;
  readonly stopping: boolean;
}) {
  const [started] = useState(Date.now);
  const [now, setNow] = useState(Date.now);
  const [activity, setActivity] = useState(() => ({ progress, lastEvent: Date.now() }));
  if (activity.progress !== progress) {
    setActivity({ progress, lastEvent: now });
  }
  const { lastEvent } = activity;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now - started) / 1000));
  return (
    <div className="wr-codex-activity" aria-label="Codex activity">
      <div className="wr-codex-activity-heading">
        <Icon name="loader-circle" />
        <strong>{stopping ? 'Stopping…' : 'Codex'}</strong>
        <time aria-label="Elapsed time">
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </time>
      </div>
      {progress?.entries?.length ? (
        <CodexLiveTranscript
          entries={progress.entries}
          streaming={!stopping && progress.phase === 'designing'}
        />
      ) : null}
      <p className="wr-codex-live-status" role="status">
        {progress?.message ?? 'Connecting to Codex…'}
      </p>
      {!stopping && now - lastEvent > 30_000 && (
        <small>
          No new activity received for {Math.floor((now - lastEvent) / 1000)}s. Codex may still be
          reasoning; you can stop this request below.
        </small>
      )}
    </div>
  );
}

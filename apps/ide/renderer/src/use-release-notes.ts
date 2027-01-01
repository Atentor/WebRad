import { useCallback, useEffect, useState } from 'react';
import type { ReleaseNotes } from '../../shared/release-notes-contract';

export function useReleaseNotes() {
  const [tab, setTab] = useState<ReleaseNotes | null>(null);
  const [active, setActive] = useState(false);
  const bridge = window.webrad?.releaseNotes;

  useEffect(() => {
    if (!bridge) return;
    let disposed = false;
    void bridge
      .load()
      .then((notes) => {
        if (!disposed && notes.showOnStartup) {
          setTab(notes);
          setActive(true);
        }
      })
      .catch((error: unknown) => console.warn('[IDE] Could not load release notes.', error));
    return () => {
      disposed = true;
    };
  }, [bridge]);

  const open = useCallback((): void => {
    if (!bridge) return;
    void bridge
      .load()
      .then((notes) => {
        setTab(notes);
        setActive(true);
      })
      .catch((error: unknown) => console.warn('[IDE] Could not open release notes.', error));
  }, [bridge]);

  const close = useCallback((): void => {
    setTab(null);
    setActive(false);
  }, []);
  const selectNotes = useCallback((): void => setActive(true), []);
  const selectProject = useCallback((): void => setActive(false), []);
  const markShown = useCallback((): void => {
    void bridge?.markShown().catch((error: unknown) => {
      console.warn('[IDE] Could not mark release notes as shown.', error);
    });
  }, [bridge]);
  const openLink = useCallback(
    (url: string): void => {
      void bridge?.openLink(url).catch((error: unknown) => {
        console.warn('[IDE] Could not open the release notes link.', error);
      });
    },
    [bridge],
  );

  return { tab, active, open, close, selectNotes, selectProject, markShown, openLink };
}

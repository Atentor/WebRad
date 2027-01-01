export interface ReleaseNotes {
  readonly version: string;
  readonly markdown: string;
  readonly releaseUrl: string;
  readonly showOnStartup: boolean;
}

export interface ReleaseNotesBridge {
  load(): Promise<ReleaseNotes>;
  markShown(): Promise<void>;
  openLink(url: string): Promise<void>;
}

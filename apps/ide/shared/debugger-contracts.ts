import type { BuildRequest, BuildResponse } from './contracts';

export interface DebugBreakpoint {
  readonly path: string;
  readonly line: number;
  readonly column?: number;
  readonly enabled: boolean;
  readonly condition?: string;
}

export interface ResolvedDebugBreakpoint extends DebugBreakpoint {
  readonly verified: boolean;
  readonly actualLine?: number;
  readonly message?: string;
}

export interface DebugLocation {
  readonly path: string;
  readonly line: number;
  readonly column: number;
}

export interface DebugValue {
  readonly type: string;
  readonly description: string;
  readonly objectId?: string;
}

export interface DebugVariable {
  readonly name: string;
  readonly value: DebugValue;
}

export interface DebugScope {
  readonly type: string;
  readonly name?: string;
  readonly objectId: string;
}

export interface DebugFrame {
  readonly id: string;
  readonly name: string;
  readonly location?: DebugLocation;
  readonly scopes: readonly DebugScope[];
  readonly thisValue: DebugValue;
}

export type DebugExceptionMode = 'none' | 'uncaught' | 'all';
export type DebugAction =
  'pause' | 'resume' | 'stepOver' | 'stepInto' | 'stepOut' | 'stop' | 'restart';

export type DebugPauseCause =
  | Extract<DebugAction, 'pause' | 'stepOver' | 'stepInto' | 'stepOut'>
  | 'breakpoint'
  | 'step'
  | 'exception'
  | 'promiseRejection';

export interface DebugState {
  readonly previewPath?: string;
  /** Older Electron processes only understand horizontal clipping. */
  readonly previewBoundsVersion?: 2;
  readonly sessionId: string | null;
  readonly status: 'idle' | 'starting' | 'running' | 'paused' | 'stopped' | 'error';
  readonly frames: readonly DebugFrame[];
  readonly breakpoints: readonly ResolvedDebugBreakpoint[];
  /** Raw protocol reason for diagnostics, even if it is just "other". */
  readonly reason?: string;
  /** Session-confirmed cause. Breakpoint identifiers remain in the main process. */
  readonly pauseCause?: DebugPauseCause;
  readonly message?: string;
  readonly exception?: DebugValue;
}

export type DebugEvent =
  | { readonly type: 'state'; readonly state: DebugState }
  | { readonly type: 'console'; readonly level: string; readonly values: readonly DebugValue[] };

export interface DebugStartRequest extends BuildRequest {
  readonly breakpoints: readonly DebugBreakpoint[];
  readonly pauseOnExceptions: DebugExceptionMode;
}

export interface DebugStartResponse {
  readonly build: BuildResponse;
  readonly state: DebugState;
}

export interface DebugEvaluation {
  readonly value: DebugValue;
  readonly error?: string;
}

/** Original viewport protocol. The visible height is the application height. */
export interface DebugPreviewBoundsV1 {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly scrollLeft: number;
  readonly viewportWidth: number;
}

/** Visible portion of the application and its offset within the full viewport, in CSS pixels. */
export interface DebugPreviewBounds extends DebugPreviewBoundsV1 {
  readonly scrollTop: number;
  readonly viewportHeight: number;
}

export type PreviewEvent =
  | { readonly sessionId: string; readonly path: string }
  | { readonly sessionId: string; readonly error: string };

export interface DebugBridge {
  subscribePreview(listener: (event: PreviewEvent) => void): () => void;
  setPreviewBounds(
    sessionId: string,
    bounds: DebugPreviewBoundsV1 | DebugPreviewBounds | null,
    release?: boolean,
  ): Promise<void>;
  start(request: DebugStartRequest): Promise<DebugStartResponse>;
  command(action: DebugAction): Promise<DebugState>;
  getState(): Promise<DebugState>;
  setBreakpoints(breakpoints: readonly DebugBreakpoint[]): Promise<DebugState>;
  setPauseOnExceptions(mode: DebugExceptionMode): Promise<void>;
  evaluate(request: {
    sessionId: string;
    frameId: string;
    expression: string;
    /** Automatic inspection must reject evaluations with side effects. */
    throwOnSideEffect?: boolean;
  }): Promise<DebugEvaluation>;
  properties(request: { sessionId: string; objectId: string }): Promise<readonly DebugVariable[]>;
  subscribe(listener: (event: DebugEvent) => void): () => void;
}

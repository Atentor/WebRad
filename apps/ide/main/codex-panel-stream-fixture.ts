import { EventEmitter, once } from 'node:events';
import type { CodexLiveEntry, CodexPlan, CodexStatus } from '../shared/codex-contracts';
import { CodexLiveOutput, readCodexDraftSummary } from './codex-live-output';

export const codexPanelStreamSmokeStatus: CodexStatus = {
  available: true,
  executablePath: null,
  account: { label: 'Electron smoke fixture', plan: null },
  models: [
    {
      id: 'gpt-6.1-terra',
      name: 'GPT-6.1 Terra',
      description: '',
      defaultEffort: 'medium',
      efforts: [{ id: 'medium', description: '' }],
    },
  ],
  preferences: { executablePath: null, model: 'gpt-6.1-terra', effort: 'medium' },
};

interface CodexPanelStreamFixture {
  generate(
    signal: AbortSignal,
    emit: (entries: readonly CodexLiveEntry[]) => void,
  ): Promise<CodexPlan>;
}

// Armed only by the Electron smoke for its own WebContents.
export const codexPanelStreamFixtures = new Map<number, CodexPanelStreamFixture>();

export function armCodexPanelStreamFixture(webContentsId: number) {
  const gates = new EventEmitter();
  const controller = new AbortController();
  const fixture: CodexPanelStreamFixture = {
    async generate(signal, emit) {
      const active = AbortSignal.any([signal, controller.signal]);
      const output = new CodexLiveOutput(emit);
      output.append('smoke:reasoning', 'reasoning', 'Inspecting the project');
      await once(gates, 'extend', { signal: active });
      output.append('smoke:reasoning', 'reasoning', ' and existing styles.');
      output.replace('smoke:commentary', 'commentary', 'I found a compatible style.');
      output.replace(
        'smoke:draft',
        'draft',
        readCodexDraftSummary('{"summary":"The proposal is ready.'),
      );
      await once(gates, 'finish', { signal: active });
      return {
        summary: 'The proposal is ready.',
        operations: [
          {
            kind: 'add',
            componentType: 'WebLabel',
            name: 'CodexPreviewSmokeLabel',
            parent: '$root',
            x: 24,
            y: 24,
            width: 220,
            height: 32,
          },
          {
            kind: 'property',
            component: 'CodexPreviewSmokeLabel',
            property: 'caption',
            valueJson: 'Codex preview smoke label',
          },
        ],
        styles: [],
        methods: [],
      };
    },
  };
  codexPanelStreamFixtures.set(webContentsId, fixture);
  return {
    extend: () => gates.emit('extend'),
    finish: () => gates.emit('finish'),
    dispose: () => {
      controller.abort();
      codexPanelStreamFixtures.delete(webContentsId);
    },
  };
}

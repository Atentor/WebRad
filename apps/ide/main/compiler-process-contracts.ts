import type {
  CompileProjectOptions,
  CompileProjectPhase,
  CompileProjectResult,
  CheckProjectTypesOptions,
} from '@webrad/compiler';
import type {
  ComponentPackageManifest,
  ComponentStyleModel,
  WebRadProject,
} from '@webrad/project-model';
import type { ExtensionSources } from '../shared/extension-authoring-contracts';

export type CompilerProcessOptions = Omit<CompileProjectOptions, 'registry' | 'onProgress'>;
export interface CompilerProcessMetrics {
  readonly pid: number;
  readonly cpu: NodeJS.CpuUsage;
  readonly memory: NodeJS.MemoryUsage;
}
export type CompilerOperation =
  | {
      readonly kind: 'extension';
      readonly files: ExtensionSources;
      readonly manifest: ComponentPackageManifest;
      readonly preview: boolean;
    }
  | {
      readonly kind: 'project';
      readonly project: WebRadProject;
      readonly options: CompilerProcessOptions;
    }
  | {
      readonly kind: 'check';
      readonly project: WebRadProject;
      readonly options: CheckProjectTypesOptions;
    }
  | { readonly kind: 'styles'; readonly styles: readonly ComponentStyleModel[] };
export type CompilerProcessRequest = CompilerOperation & { readonly id: number };
export type CompilerProcessResponse =
  | {
      readonly kind: 'progress';
      readonly id: number;
      readonly phase: CompileProjectPhase;
      readonly metrics: CompilerProcessMetrics;
    }
  | { readonly kind: 'result'; readonly id: number; readonly value: CompileProjectResult | string }
  | {
      readonly kind: 'error';
      readonly id: number;
      readonly message: string;
      readonly stack?: string;
    };

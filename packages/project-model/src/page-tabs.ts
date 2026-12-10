import { z } from 'zod';

/** Only the stable page reference, caption and flags are saved for each static tab. */
export const PAGE_TABS_CONFIGURATION_VERSION = 1 as const;

export interface PageTabItem {
  /** Stable key used by the runtime API (`activate`, `close`) and the address bar. */
  readonly key: string;
  /** Stable Project Model page ID, so renaming a page keeps the tab. */
  readonly pageId: string;
  readonly caption: string;
  readonly closable: boolean;
  /** Hidden tabs have no header and cannot be selected; omitted means visible. */
  readonly visible?: boolean;
}

export interface PageTabsConfiguration {
  readonly schemaVersion: typeof PAGE_TABS_CONFIGURATION_VERSION;
  readonly tabs: readonly PageTabItem[];
  /** Key of the tab shown first; null selects the first tab. */
  readonly activeKey: string | null;
  readonly layout?: PageTabsLayout;
}

export const PageTabsPositionSchema = z.enum(['top', 'bottom', 'left', 'right']);
export const PageTabsAlignmentSchema = z.enum(['start', 'center', 'end', 'stretch']);
export const PageTabsDensitySchema = z.enum(['comfortable', 'compact']);

const PageTabsLayoutSchema = z
  .object({
    position: PageTabsPositionSchema,
    alignment: PageTabsAlignmentSchema,
    density: PageTabsDensitySchema,
  })
  .strict();

export type PageTabsLayout = z.infer<typeof PageTabsLayoutSchema>;
export const DEFAULT_PAGE_TABS_LAYOUT: Readonly<PageTabsLayout> = {
  position: 'top',
  alignment: 'start',
  density: 'comfortable',
};

const keySchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/u, 'A tab key may use letters, digits, "_" and "-".');

export const PageTabItemSchema: z.ZodType<PageTabItem> = z
  .object({
    key: keySchema,
    pageId: z.string().trim().min(1).max(200),
    caption: z.string().trim().min(1).max(200),
    closable: z.boolean(),
    visible: z.boolean().optional(),
  })
  .strict();

export const PageTabsConfigurationSchema: z.ZodType<PageTabsConfiguration> = z
  .object({
    schemaVersion: z.literal(PAGE_TABS_CONFIGURATION_VERSION),
    tabs: z.array(PageTabItemSchema).max(50),
    activeKey: keySchema.nullable(),
    layout: PageTabsLayoutSchema.optional(),
  })
  .strict()
  .superRefine((value, context) => {
    const keys = new Set<string>();
    value.tabs.forEach((tab, index) => {
      if (keys.has(tab.key))
        context.addIssue({
          code: 'custom',
          path: ['tabs', index, 'key'],
          message: `Tab key "${tab.key}" is used more than once.`,
        });
      keys.add(tab.key);
    });
    if (value.activeKey !== null && !keys.has(value.activeKey))
      context.addIssue({
        code: 'custom',
        path: ['activeKey'],
        message: 'The active tab must be one of the configured tabs.',
      });
  });

export function createDefaultPageTabsConfiguration(): PageTabsConfiguration {
  return { schemaVersion: PAGE_TABS_CONFIGURATION_VERSION, tabs: [], activeKey: null };
}

/** Invalid or missing saved values project to no static tabs without rewriting the model. */
export function normalizePageTabsConfiguration(value: unknown): PageTabsConfiguration {
  const parsed = PageTabsConfigurationSchema.safeParse(value);
  return parsed.success ? parsed.data : createDefaultPageTabsConfiguration();
}

/** A unique key derived from the page name for a newly added tab. */
export function suggestPageTabKey(pageName: string, existing: Iterable<string>): string {
  const taken = new Set(existing);
  const base = pageName.replace(/[^A-Za-z0-9_-]+/gu, '-').replace(/^-+|-+$/gu, '') || 'tab';
  let candidate = base.slice(0, 60);
  for (let index = 2; taken.has(candidate); index += 1) candidate = `${base.slice(0, 56)}-${index}`;
  return candidate;
}

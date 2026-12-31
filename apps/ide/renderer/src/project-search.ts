import type { SearchDocument } from './project-documents';

export const searchFields = ['Components', 'Code', 'Text', 'Events', 'Files'] as const;
export type SearchField = (typeof searchFields)[number];
export interface SearchOptions {
  readonly query: string;
  readonly scope: 'project' | 'open' | 'current';
  readonly fields: readonly SearchField[];
  readonly caseSensitive: boolean;
  readonly wholeWord: boolean;
  readonly regex: boolean;
}

export interface SearchRequest {
  readonly documents: readonly SearchDocument[];
  readonly options: SearchOptions;
}

export interface SearchMatch {
  readonly documentId: string;
  readonly path: string;
  readonly field: SearchField;
  readonly componentId?: string;
  readonly member?: string;
  readonly label: string;
  readonly line: number;
  readonly column: number;
  readonly length: number;
  readonly before: string;
  readonly match: string;
  readonly after: string;
}

export interface SearchResponse {
  readonly matches: readonly SearchMatch[];
  readonly truncated?: boolean;
  readonly error?: string;
}

const limit = 500;

function pattern(options: SearchOptions): RegExp {
  const term = options.regex ? options.query : options.query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Treat accented letters and identifier characters as part of a word.
  const word = '[\\p{L}\\p{M}\\p{N}_$]';
  return new RegExp(
    options.wholeWord ? `(?<!${word})(?:${term})(?!${word})` : term,
    options.caseSensitive ? 'gu' : 'giu',
  );
}

export function searchProject({ documents, options }: SearchRequest): SearchResponse {
  let expression: RegExp;
  try {
    expression = pattern(options);
  } catch {
    return { matches: [], error: 'Invalid regular expression. Check your search pattern.' };
  }
  const matches: SearchMatch[] = [];
  const fields = new Set(options.fields);
  for (const { id, path, components, source, template } of documents) {
    const boilerplate = new Set(
      template?.map((line) => line.trim()).filter((line) => line.length > 1),
    );
    function scan(
      field: SearchField,
      label: string,
      text: string,
      componentId?: string,
      member?: string,
    ): void {
      if (matches.length > limit) return;
      let line = 0;
      for (const value of text.split(/\r\n?|\n/)) {
        line++;
        if (field === 'Code' && boilerplate.has(value.trim())) continue;
        for (const hit of value.matchAll(expression)) {
          if (!hit[0]) continue;
          const start = hit.index;
          const end = start + hit[0].length;
          matches.push({
            documentId: id,
            path,
            field,
            label,
            componentId,
            member,
            line,
            column: start + 1,
            length: hit[0].length,
            before: (start > 40 ? '…' : '') + value.slice(Math.max(0, start - 40), start),
            match: hit[0].length > 100 ? hit[0].slice(0, 100) + '…' : hit[0],
            after: value.slice(end, end + 72) + (value.length > end + 72 ? '…' : ''),
          });
          if (matches.length > limit) return;
        }
      }
    }

    if (fields.has('Files')) scan('Files', 'File', path.slice(path.lastIndexOf('/') + 1));
    for (const node of components ?? []) {
      if (matches.length > limit) break;
      if (fields.has('Components')) scan('Components', 'Component', node.name, node.id);
      if (fields.has('Text')) {
        for (const { member, value } of node.texts) scan('Text', node.name, value, node.id, member);
      }
      if (fields.has('Events')) {
        for (const [event, handler] of Object.entries(node.events)) {
          if (!handler) continue;
          scan('Events', node.name, handler, node.id, event);
          if (matches.length > limit) break;
        }
      }
    }
    if (matches.length <= limit && fields.has('Code') && source) scan('Code', 'TypeScript', source);
    if (matches.length > limit) return { matches: matches.slice(0, limit), truncated: true };
  }
  return { matches };
}

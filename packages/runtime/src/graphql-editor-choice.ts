import type { WebGraphQLParameter } from './graphql.js';

const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu;

/** Converts a choice key using the wire type of the mutation input. */
export function coerceGraphQLEditorChoiceValue(
  parameter: Pick<WebGraphQLParameter, 'kind' | 'type' | 'enumValues'>,
  raw: string | number,
): string | number | undefined {
  const type = parameter.type.replace(/!$/u, '');
  if (type.startsWith('[') || (typeof raw === 'number' && !Number.isFinite(raw))) return undefined;
  const text = String(raw);
  if (text.trim().length === 0) return undefined;
  if (parameter.enumValues.length > 0)
    return typeof raw === 'string' && parameter.enumValues.includes(text) ? text : undefined;
  if (type === 'BigInt') {
    if (typeof raw === 'number' && !Number.isSafeInteger(raw)) return undefined;
    return /^[+-]?\d+$/u.test(text) ? BigInt(text).toString() : undefined;
  }
  if (type === 'BigFloat') return decimal.test(text) ? text : undefined;
  if (parameter.kind === 'string') {
    if (typeof raw === 'number' && Number.isInteger(raw) && !Number.isSafeInteger(raw))
      return undefined;
    return text;
  }
  if (parameter.kind === 'integer') {
    if (!/^[+-]?\d+$/u.test(text)) return undefined;
    const value = Number(text);
    const inRange = type !== 'Int' || (value >= -2_147_483_648 && value <= 2_147_483_647);
    return Number.isSafeInteger(value) && inRange ? value : undefined;
  }
  if (parameter.kind === 'number' && decimal.test(text)) {
    const value = Number(text);
    return Number.isFinite(value) ? value : undefined;
  }
  return undefined;
}

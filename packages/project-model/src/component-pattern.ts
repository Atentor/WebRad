/**
 * Patterns come from third-party manifests. Compile a sequence of character
 * predicates, never an executable RegExp. Quantifiers store bounds rather than
 * expanding repetitions or exploring alternative matches recursively.
 */
type Predicate = (character: string) => boolean;
type Character = string | Predicate;
interface Atom {
  readonly matches: Predicate;
  readonly min: number;
  readonly max: number;
}

const maximumLength = 100_000;

function invalid(): never {
  throw new Error(
    'Unsupported component pattern. Use literals, character classes and quantifiers.',
  );
}

function predicate(value: Character): Predicate {
  return typeof value === 'string' ? (character) => character === value : value;
}

function parse(source: string): { atoms: Atom[]; start: boolean; end: boolean } {
  if (source.length > 200) invalid();
  const tokens = Array.from(source);
  let cursor = 0;
  const peek = (): string | undefined => tokens[cursor];
  const take = (): string => tokens[cursor++] ?? invalid();
  const eat = (token: string): boolean => {
    if (peek() !== token) return false;
    cursor++;
    return true;
  };
  const character = (inClass: boolean): Character => {
    if (!eat('\\')) return take();
    const escape = take();
    switch (escape) {
      case 'd':
        return (c) => /[0-9]/u.test(c);
      case 'D':
        return (c) => !/[0-9]/u.test(c);
      case 'w':
        return (c) => /[A-Za-z0-9_]/u.test(c);
      case 'W':
        return (c) => !/[A-Za-z0-9_]/u.test(c);
      case 's':
        return (c) => /\s/u.test(c);
      case 'S':
        return (c) => !/\s/u.test(c);
      case 'n':
        return '\n';
      case 'r':
        return '\r';
      case 't':
        return '\t';
      case 'f':
        return '\f';
      case 'v':
        return '\v';
      case 'b':
        return inClass ? '\b' : invalid();
      case 'x':
      case 'u': {
        const length = escape === 'x' ? 2 : 4;
        const digits = tokens.slice(cursor, cursor + length).join('');
        if (digits.length !== length || !/^[0-9a-fA-F]+$/u.test(digits)) invalid();
        cursor += length;
        const code = Number.parseInt(digits, 16);
        if (code >= 0xd800 && code <= 0xdfff) invalid();
        return String.fromCodePoint(code);
      }
      default:
        if ('^$\\.*+?()[]{}|/'.includes(escape) || (inClass && escape === '-')) return escape;
        return invalid();
    }
  };
  const characterClass = (): Predicate => {
    const negative = eat('^');
    const members: Predicate[] = [];
    while (!eat(']')) {
      const left = character(true);
      if (peek() !== '-' || tokens[cursor + 1] === ']') {
        members.push(predicate(left));
        continue;
      }
      cursor++;
      const right = character(true);
      if (typeof left !== 'string' || typeof right !== 'string') invalid();
      const low = left.codePointAt(0)!;
      const high = right.codePointAt(0)!;
      if (low > high) invalid();
      members.push((c) => {
        const code = c.codePointAt(0)!;
        return code >= low && code <= high;
      });
    }
    return (c) => members.some((member) => member(c)) !== negative;
  };
  const count = (): number => {
    const begin = cursor;
    while (/[0-9]/u.test(peek() ?? '')) cursor++;
    if (cursor === begin) invalid();
    const value = Number(tokens.slice(begin, cursor).join(''));
    if (!Number.isSafeInteger(value)) invalid();
    return value;
  };
  const atoms: Atom[] = [];
  const start = eat('^');
  while (cursor < tokens.length) {
    if (eat('$')) {
      if (cursor !== tokens.length) invalid();
      return { atoms, start, end: true };
    }
    if ('^*+?()]}{|'.includes(peek()!)) invalid();
    const matches = eat('[')
      ? characterClass()
      : eat('.')
        ? (c: string) => !/[\n\r\u2028\u2029]/u.test(c)
        : predicate(character(false));
    let min = 1;
    let max = 1;
    if (eat('?')) min = 0;
    else if (eat('*')) {
      min = 0;
      max = Infinity;
    } else if (eat('+')) max = Infinity;
    else if (eat('{')) {
      min = count();
      max = eat(',') ? (peek() === '}' ? Infinity : count()) : min;
      if (!eat('}') || max < min) invalid();
    }
    atoms.push({ matches, min, max });
  }
  return { atoms, start, end: false };
}

/** O(pattern length × input length) work and O(input length) memory.
 * At each end offset, only the most recent reachable start in the current
 * matching run is needed. If it is too old, every earlier start is too old.
 */
export function compileComponentPattern(source: string): (value: string) => boolean {
  const { atoms, start, end } = parse(source);
  return (value) => {
    if (value.length > maximumLength) return false;
    const input = Array.from(value);
    let previous = new Uint8Array(input.length + 1);
    let next = new Uint8Array(input.length + 1);
    if (start) previous[0] = 1;
    else previous.fill(1);
    for (const { matches, min, max } of atoms) {
      let first = 0;
      let latest = -1;
      let any = false;
      for (let i = 0; i <= input.length; i++) {
        if (i > 0 && !matches(input[i - 1]!)) first = i;
        if (i - min >= first && previous[i - min]) latest = i - min;
        const reached = latest >= first && i - latest <= max;
        next[i] = reached ? 1 : 0;
        if (reached) any = true;
      }
      if (!any) return false;
      [previous, next] = [next, previous];
    }
    return !end || previous[input.length] === 1;
  };
}

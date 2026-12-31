/** Words may match different fields, e.g. an instance name and a registered type. */
export function sidebarMatches(query: string, ...keywords: (string | undefined)[]): boolean {
  const text = query.trim().toLowerCase();
  if (!text) return true;
  return text
    .split(/\s+/)
    .every((word) => keywords.some((value) => value?.toLowerCase().includes(word)));
}

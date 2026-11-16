// Only short, lowercase route words and small numeric route versions survive.
// Encoded values, UUIDs, tokens, mixed-case IDs and long numbers are private.
export function errorPath(path: string): string {
  const pathname = path.split(/[?#]/, 1)[0] ?? '/';
  return pathname
    .split('/')
    .map((part, index, parts) => {
      if (!part || /^\d{1,3}$/.test(part)) return part;
      if (/^[a-f0-9]{7,}$/i.test(part)) return ':id';
      // A resource following a plural collection can also have a readable slug.
      // Keep common collection actions; mask other resource names conservatively.
      if (
        parts[index - 1]?.endsWith('s') &&
        !/^(active|current|complete|start|finish|submit|check|result|history|summary|search|verify|revoke|all|recent)$/.test(
          part,
        )
      )
        return ':id';
      return /^[a-z]+(?:-[a-z]+)*$/.test(part) && part.length <= 24
        ? part
        : ':id';
    })
    .join('/');
}

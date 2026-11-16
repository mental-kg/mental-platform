export function pluralRu(
  n: number,
  [one, few, many]: readonly [string, string, string],
) {
  const value = Math.abs(n);
  const last = value % 10;
  const pair = value % 100;
  if (pair >= 11 && pair <= 14) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

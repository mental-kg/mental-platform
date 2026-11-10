/** Split only top-level TeX relations; fractions, roots and text stay intact. */
export function equationBeats(formula: string): string[] {
  if (/\\(?:left|right|begin|end)\b/.test(formula)) return [formula];
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < formula.length; i += 1) {
    const char = formula[i];
    if (char === '{' && formula[i - 1] !== '\\') depth += 1;
    if (char === '}' && formula[i - 1] !== '\\') depth -= 1;
    if (depth < 0) return [formula];
    if (depth !== 0) continue;
    const relation = formula
      .slice(i)
      .match(
        /^(?:[=<>]=?|\\(?:Rightarrow|Longrightarrow|geq?|leq?|cdot)(?![a-zA-Z]))/,
      );
    if (!relation) continue;
    if (i > start && formula.slice(start, i).trim()) {
      parts.push(formula.slice(start, i));
      start = i;
    }
    i += relation[0].length - 1;
  }
  if (depth !== 0) return [formula];
  parts.push(formula.slice(start));
  // Keep the complete expression, with a bounded animation under four seconds.
  return parts.length > 7
    ? [...parts.slice(0, 6), parts.slice(6).join('')]
    : parts;
}

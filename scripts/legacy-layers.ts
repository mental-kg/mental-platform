import postcss, { type ChildNode } from 'postcss';
import type { Plugin } from 'vite';

// Chrome < 99, Safari < 15.4 and many TV browsers do not know @layer and would
// drop every Tailwind rule. For them we emit a second copy of the stylesheet
// with the layers unwrapped (in their declared order, ahead of everything
// else, so un-layered project rules still win ties). Modern browsers keep
// using the original file, byte for byte.
export function flattenLayers(css: string) {
  const root = postcss.parse(css);
  const declared: string[] = [];
  const blocks = new Map<string, ChildNode[]>();
  const rest: ChildNode[] = [];
  const head: ChildNode[] = [];
  const remember = (name: string) => {
    if (!declared.includes(name)) declared.push(name);
  };
  root.each((node) => {
    if (node.type === 'atrule' && node.name === 'layer') {
      const layer = node;
      if (!layer.nodes) {
        for (const name of layer.params.split(',')) remember(name.trim());
        return;
      }
      const name = layer.params.trim();
      remember(name);
      blocks.set(name, [...(blocks.get(name) ?? []), ...layer.nodes]);
      return;
    }
    if (
      node.type === 'atrule' &&
      (node.name === 'charset' || node.name === 'import')
    )
      head.push(node);
    else rest.push(node);
  });
  const flat = postcss.root();
  for (const node of head) flat.append(node.clone());
  for (const name of declared)
    for (const node of blocks.get(name) ?? []) flat.append(node.clone());
  for (const node of rest) flat.append(node.clone());
  return flat.toString();
}

export function legacyLayers(): Plugin {
  return {
    name: 'legacy-layers-stylesheet',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const [fileName, asset] of Object.entries(bundle)) {
        if (asset.type !== 'asset' || !fileName.endsWith('.css')) continue;
        const source =
          typeof asset.source === 'string'
            ? asset.source
            : new TextDecoder().decode(asset.source);
        if (!source.includes('@layer')) continue;
        this.emitFile({
          type: 'asset',
          fileName: fileName.replace(/\.css$/, '.legacy.css'),
          source: flattenLayers(source),
        });
      }
    },
  };
}

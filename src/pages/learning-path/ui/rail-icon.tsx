const icons = import.meta.glob<string>('./rail-icons/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});
export function RailIcon({ name }: { name: string }) {
  const svg = icons['./rail-icons/' + name + '.svg'];
  return svg ? (
    <span
      className="rail-icon"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  ) : null;
}

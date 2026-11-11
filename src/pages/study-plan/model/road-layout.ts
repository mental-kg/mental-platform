export function roadLayout(count: number) {
  const positions = Array.from({ length: count }, (_, index) => ({
    x: [160, 60, 60, 160, 260, 160, 160, 260][index % 8] ?? 160,
    y: 62 + index * 108,
  }));
  let track = '';
  for (const [index, point] of positions.entries()) {
    const previous = positions[index - 1];
    if (!previous) {
      track = `M${String(point.x)} ${String(point.y)}`;
      continue;
    }
    const direction = Math.sign(point.x - previous.x);
    if (!direction) {
      track += ` V${String(point.y)}`;
      continue;
    }
    const radius = 28;
    if (index % 4 === 3) {
      track += ` H${String(point.x - direction * radius)} Q${String(point.x)} ${String(previous.y)} ${String(point.x)} ${String(previous.y + radius)} V${String(point.y)}`;
    } else {
      track += ` V${String(point.y - radius)} Q${String(previous.x)} ${String(point.y)} ${String(previous.x + direction * radius)} ${String(point.y)} H${String(point.x)}`;
    }
  }
  return { positions, track, height: Math.max(180, count * 108 + 24) };
}

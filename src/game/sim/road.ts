import rows from './road-mask.json';

type Point = { x: number; y: number };
// Native 941 × 1671 map pixels, traced from the dirt, not a centreline.
// The two northern cuts are at the waiting workers (y=541 and y=648).
export function isOnRoad(x: number, y: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  return rows[Math.round(y)]?.some(([left, right]) =>
    left !== undefined && right !== undefined && x >= left - .5 && x <= right + .5,
  ) ?? false;
}

export function nearestRoadPoint(point: Point, localRadius?: number): Point {
  if (isOnRoad(point.x, point.y)) return point;
  let best = point;
  let distance = Infinity;
  const first = localRadius === undefined ? 0 : Math.max(0, Math.floor(point.y - localRadius));
  const last = localRadius === undefined ? rows.length - 1 : Math.min(rows.length - 1, Math.ceil(point.y + localRadius));
  for (let y = first; y <= last; y++) {
    for (const [left, right] of rows[y] ?? []) {
      if (left === undefined || right === undefined) continue;
      const next = {
        x: Math.max(left - .499, Math.min(right + .499, point.x)),
        y: Math.max(y - .499, Math.min(y + .499, point.y)),
      };
      const d = (next.x - point.x) ** 2 + (next.y - point.y) ** 2;
      if (d < distance) { best = next; distance = d; }
    }
  }
  return best;
}

export function moveOnRoad(point: Point, dx: number, dy: number): Point {
  let next = isOnRoad(point.x, point.y) ? point : nearestRoadPoint(point);
  // Sub-pixel sweeps cannot skip a grass strip; projection slides at the edge.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / .75));
  for (let i = 0; i < steps; i++) {
    next = nearestRoadPoint({ x: next.x + dx / steps, y: next.y + dy / steps }, 2);
  }
  return next;
}
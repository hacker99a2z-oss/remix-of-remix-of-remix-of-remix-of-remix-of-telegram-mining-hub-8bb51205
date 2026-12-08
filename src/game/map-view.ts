export type MapView = { x: number; y: number; scale: number };
export type ViewSize = { width: number; height: number };

export function fitMapScale(view: ViewSize, world: ViewSize) {
  return Math.min(view.width / world.width, view.height / world.height);
}

export function wheelMapView(position: MapView, view: ViewSize, world: ViewSize, cursor: { x: number; y: number }, deltaY: number, deltaMode: number, maxScale: number) {
  const pixels = deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? 100 : 1);
  const scale = Math.max(fitMapScale(view, world), Math.min(maxScale, position.scale * Math.exp(-pixels * .0015)));
  const ratio = scale / position.scale;
  return boundMapView({
    scale,
    x: cursor.x - (cursor.x - position.x) * ratio,
    y: cursor.y - (cursor.y - position.y) * ratio,
  }, view, world);
}

export function boundMapView(position: MapView, view: ViewSize, world: ViewSize): MapView {
  const bound = (offset: number, viewport: number, extent: number) =>
    extent <= viewport ? (viewport - extent) / 2 : Math.max(viewport - extent, Math.min(0, offset));
  return {
    ...position,
    x: bound(position.x, view.width, world.width * position.scale),
    y: bound(position.y, view.height, world.height * position.scale),
  };
}

export function followMapPlayer(position: MapView, view: ViewSize, world: ViewSize, player: { x: number; y: number }) {
  const marginX = Math.min(120, view.width / 3);
  const marginY = Math.min(160, view.height / 3);
  const screenX = player.x * position.scale + position.x;
  const screenY = player.y * position.scale + position.y;
  const shift = (screen: number, size: number, margin: number) =>
    screen < margin ? margin - screen : screen > size - margin ? size - margin - screen : 0;
  return boundMapView({
    ...position,
    x: position.x + shift(screenX, view.width, marginX),
    y: position.y + shift(screenY, view.height, marginY),
  }, view, world);
}
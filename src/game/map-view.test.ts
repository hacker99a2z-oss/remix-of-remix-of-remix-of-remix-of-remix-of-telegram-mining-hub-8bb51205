import { describe, expect, it } from 'vitest';
import { boundMapView, fitMapScale, followMapPlayer, wheelMapView } from './map-view';

const world = { width: 1882, height: 1671 };

describe('map zoom and following', () => {
  it('zooms gradually around the cursor with equivalent pixel and line deltas', () => {
    const view = { width: 507, height: 790 };
    const start = { x: -200, y: -300, scale: 1 };
    const cursor = { x: 250, y: 350 };
    const next = wheelMapView(start, view, world, cursor, -120, 0, 3);
    expect(next.scale).toBeCloseTo(1.197217, 5);
    expect((cursor.x - next.x) / next.scale).toBeCloseTo(450);
    expect((cursor.y - next.y) / next.scale).toBeCloseTo(650);
    expect(wheelMapView(start, view, world, cursor, -7.5, 1, 3)).toEqual(next);
    let trackpad = start;
    for (let i = 0; i < 12; i++) trackpad = wheelMapView(trackpad, view, world, cursor, -10, 0, 3);
    expect(trackpad.scale).toBeCloseTo(next.scale);
  });
  it.each([{ width: 507, height: 790 }, { width: 1280, height: 1800 }])('fits the whole expanded map inside $width × $height', view => {
    const scale = fitMapScale(view, world);
    const position = boundMapView({ x: 0, y: 0, scale }, view, world);
    expect(position.x).toBeGreaterThanOrEqual(0);
    expect(position.y).toBeGreaterThanOrEqual(0);
    expect(position.x + world.width * scale).toBeLessThanOrEqual(view.width + .001);
    expect(position.y + world.height * scale).toBeLessThanOrEqual(view.height + .001);
  });

  it('follows the player in scaled screen coordinates without changing zoom', () => {
    const next = followMapPlayer({ x: 0, y: 0, scale: 2 }, { width: 507, height: 790 }, world, { x: 260, y: 560 });
    expect(next).toEqual({ x: -133, y: -490, scale: 2 });
  });

  it('keeps the full-map view stationary when the player walks', () => {
    const view = { width: 507, height: 790 };
    const position = boundMapView({ x: 0, y: 0, scale: fitMapScale(view, world) }, view, world);
    expect(followMapPlayer(position, view, world, { x: 285, y: 541 })).toEqual(position);
  });
});
import { describe, expect, it } from 'vitest';
import { createPlayer, keyboardInput, stepPlayer, stickInput } from './player';

describe('joystick movement matches screen direction', () => {
  for (const [name, x, y, yaw, startX, startY] of [
    ['right', 1, 0, Math.PI / 2, 700, 1380], ['left', -1, 0, -Math.PI / 2, 800, 1380],
    ['forward', 0, -1, Math.PI, 505, 1200], ['backward', 0, 1, 0, 490, 1510],
  ] as const) {
    it(`walks and faces ${name}`, () => {
      const state = createPlayer();
      state.x = startX;
      state.y = startY;
      const start = { ...state };
      const input = stickInput(x * 43, y * 43);
      for (let i = 0; i < 60; i++) stepPlayer(state, input, 1 / 60);
      expect(state.x - start.x).toBeCloseTo(x * 115);
      expect(state.y - start.y).toBeCloseTo(y * 115);
      expect(Math.cos(state.yaw - yaw)).toBeCloseTo(1);
    });
  }
  it('stops immediately when released', () => {
    const state = createPlayer();
    stepPlayer(state, stickInput(43, 0), .05);
    const position = { x: state.x, y: state.y };
    stepPlayer(state, stickInput(0, 0), .05);
    expect(state.speed).toBe(0);
    expect({ x: state.x, y: state.y }).toEqual(position);
  });
  it('does not walk faster diagonally', () => {
    const state = createPlayer();
    state.x = 480;
    state.y = 1380;
    stepPlayer(state, stickInput(43, 43), .05);
    expect(state.speed).toBeCloseTo(115);
  });
  it('keyboard directions share the joystick axes', () => {
    expect(keyboardInput(new Set(['KeyW', 'KeyA']))).toEqual({ x: -1, y: -1 });
    expect(keyboardInput(new Set(['ArrowDown', 'ArrowRight']))).toEqual({ x: 1, y: 1 });
  });
});
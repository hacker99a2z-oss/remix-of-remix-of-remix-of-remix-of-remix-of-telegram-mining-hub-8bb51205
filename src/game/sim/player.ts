import { moveOnRoad } from './road';

export type MoveInput = { x: number; y: number };
export type PlayerState = { x: number; y: number; yaw: number; speed: number; distance: number };
export const WALK_SPEED = 115;
export const TURN_RESPONSE = 18;
export const STICK_RADIUS = 43;
export const VIEW_ELEVATION = Math.PI / 5;
export const PLAYER_START = { x: 260, y: 560 };

export function stickInput(dx: number, dy: number): MoveInput {
  const length = Math.hypot(dx, dy);
  if (length < 4) return { x: 0, y: 0 };
  const scale = Math.max(STICK_RADIUS, length);
  return { x: dx / scale, y: dy / scale };
}

export function keyboardInput(keys: ReadonlySet<string>): MoveInput {
  return {
    x: Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA')),
    y: Number(keys.has('ArrowDown') || keys.has('KeyS')) - Number(keys.has('ArrowUp') || keys.has('KeyW')),
  };
}

export function createPlayer(): PlayerState {
  return { ...PLAYER_START, yaw: 0, speed: 0, distance: 0 };
}

export function stepPlayer(state: PlayerState, input: MoveInput, delta: number) {
  const dt = Math.min(Math.max(delta, 0), .05);
  const magnitude = Math.hypot(input.x, input.y);
  if (magnitude < .001) { state.speed = 0; return; }
  const scale = Math.max(1, magnitude);
  const dx = input.x / scale * WALK_SPEED * dt;
  const dy = input.y / scale * WALK_SPEED * dt;
  const oldX = state.x;
  const oldY = state.y;
  const next = moveOnRoad(state, dx, dy);
  state.x = next.x;
  state.y = next.y;
  const distance = Math.hypot(state.x - oldX, state.y - oldY);
  state.distance += distance;
  state.speed = dt > 0 ? distance / dt : 0;
  const target = Math.atan2(input.x, input.y / Math.sin(VIEW_ELEVATION));
  const difference = Math.atan2(Math.sin(target - state.yaw), Math.cos(target - state.yaw));
  state.yaw += difference * (1 - Math.exp(-TURN_RESPONSE * dt));
}
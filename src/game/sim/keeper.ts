import { face, smooth, transition, walk, type MinerState } from './miner';

// The water keeper shares the miner's phases and state shape, with his own
// places and a handle that travels straight up (ON) and down (OFF).
export type KeeperState = MinerState;
export const KEEPER_HOME = { x: 664, y: 648 };
// Feet on the stone slab under the water machine, just left of its handle so
// the handle stays visible beside him while he works it.
export const KEEPER_STAND = { x: 600, y: 590 };
// Turned toward the handle: into the screen and to his right.
export const KEEPER_FACING = Math.PI * .7;
export const KEEPER_STEP_DEPTH = 20;
export const KEEPER_STEP_LIFT = 7;
export const KEEPER_TRIGGER_RADIUS = 52;
export const KEEPER_STEP_SECONDS = .5;
export const KEEPER_REACH_SECONDS = .7;
export const KEEPER_PUSH_SECONDS = 1;
// Knob centre exactly as WaterPumpControl draws it: down is OFF, up is ON.
export const WATER_KNOB = { x: 617, offY: 556, travel: 26 };

export function createKeeper(): KeeperState {
  return { ...KEEPER_HOME, yaw: 0, phase: 'waiting', elapsed: 0, distance: 0, reach: 0, lever: 0, armed: true, target: 'on', lift: 0 };
}

/** Map-space centre of the red knob for lever progress 0 (OFF, down) to 1 (ON, up). */
export function waterKnob(progress: number) {
  return { x: WATER_KNOB.x, y: WATER_KNOB.offY - WATER_KNOB.travel * progress };
}

/**
 * Returns the new water state exactly when the keeper finishes moving the
 * handle (true = ON, false = OFF), otherwise null.
 */
export function stepKeeper(s: KeeperState, player: { x: number; y: number }, on: boolean, delta: number): boolean | null {
  const dt = Math.min(.05, Math.max(0, delta));
  const nearby = Math.hypot(player.x - KEEPER_HOME.x, player.y - KEEPER_HOME.y) <= KEEPER_TRIGGER_RADIUS;
  if (!nearby) s.armed = true;
  s.elapsed += dt;
  switch (s.phase) {
    case 'waiting':
      // Stands looking straight out from the machine.
      face(s, 0, dt);
      if (nearby && s.armed) {
        s.armed = false; s.target = on ? 'off' : 'on'; s.lever = on ? 1 : 0;
        transition(s, 'walking');
      }
      break;
    case 'walking':
      if (walk(s, { x: KEEPER_STAND.x, y: KEEPER_STAND.y + KEEPER_STEP_DEPTH }, dt)) transition(s, 'stepping');
      break;
    case 'stepping': {
      // One raised step from the ground up onto the stone slab.
      const t = smooth(s.elapsed / KEEPER_STEP_SECONDS);
      const nextY = KEEPER_STAND.y + KEEPER_STEP_DEPTH * (1 - t);
      s.distance += Math.abs(nextY - s.y);
      s.x = KEEPER_STAND.x; s.y = nextY; s.lift = Math.sin(Math.PI * t) * KEEPER_STEP_LIFT;
      face(s, KEEPER_FACING, dt);
      if (s.elapsed >= KEEPER_STEP_SECONDS) { s.y = KEEPER_STAND.y; s.lift = 0; transition(s, 'turning'); }
      break;
    }
    case 'turning':
      // Turns the whole body toward the handle.
      face(s, KEEPER_FACING, dt);
      if (s.elapsed >= .4) transition(s, on === (s.target === 'on') ? 'returning' : 'reaching');
      break;
    case 'reaching':
      face(s, KEEPER_FACING, dt);
      s.lever = s.target === 'on' ? 0 : 1;
      s.reach = smooth(s.elapsed / KEEPER_REACH_SECONDS);
      if (s.elapsed >= KEEPER_REACH_SECONDS) { s.reach = 1; transition(s, 'pushing'); }
      break;
    case 'pushing': {
      const t = smooth(s.elapsed / KEEPER_PUSH_SECONDS);
      s.lever = s.target === 'on' ? t : 1 - t;
      if (s.elapsed >= KEEPER_PUSH_SECONDS) {
        s.lever = s.target === 'on' ? 1 : 0;
        transition(s, 'releasing');
        return s.target === 'on';
      }
      break;
    }
    case 'releasing':
      s.reach = 1 - smooth(s.elapsed / .65);
      if (s.elapsed >= .65) transition(s, 'returning');
      break;
    case 'returning':
      if (walk(s, KEEPER_HOME, dt)) { s.reach = 0; transition(s, 'waiting'); }
      break;
  }
  return null;
}

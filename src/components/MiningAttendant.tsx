import type { RefObject } from 'react';
import workerAsset from '@/assets/models/water-worker.glb.asset.json';
import { leverKnob, MINER_HOME } from '@/game/sim/miner';
import type { MiningRuntime } from '@/game/sim/mining-runtime';
import { LeverAttendant, type AttendantSpec } from './LeverAttendant';

const MINER: AttendantSpec = {
  model: workerAsset.url, label: 'Mining attendant', testId: 'mining-attendant',
  palette: { Hat: '#e6b838', Vest: '#d88c24', Shirt: '#315f69', Pants: '#414f50' },
  home: MINER_HOME, state: runtime => runtime.miner, knob: leverKnob,
  gripDepth: -.6, walksWhilePushing: true, natural: false,
};

export function MiningAttendant({ runtime }: { runtime: RefObject<MiningRuntime> }) {
  return <LeverAttendant runtime={runtime} spec={MINER} />;
}

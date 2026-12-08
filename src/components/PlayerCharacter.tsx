import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useAnimations, useGLTF } from '@react-three/drei';
import { Box3, Color, Group, Mesh, MeshStandardMaterial, SkinnedMesh, Vector3, type AnimationAction } from 'three';
import { SkeletonUtils } from 'three-stdlib';
import heroModel from '@/assets/models/cute-boy-casual-new.glb.asset.json';
import { customizeBoyFace } from './BoyFace';
import { colorSkyExplorerSkin, customizeSkyExplorerOutfit } from './SkyExplorerOutfit';
import { createPlayer, keyboardInput, stepPlayer, WALK_SPEED, type MoveInput } from '@/game/sim/player';
import { stepMiner } from '@/game/sim/miner';
import { stepKeeper } from '@/game/sim/keeper';
import type { MiningRuntime } from '@/game/sim/mining-runtime';

type Props = {
  input: RefObject<MoveInput>;
  follow: RefObject<((x: number, y: number) => void) | null>;
  runtime: RefObject<MiningRuntime>;
  onMiningChange: (on: boolean) => void;
  onWaterChange: (on: boolean) => void;
  disabled?: boolean | undefined;
};

// Canvas box in map px; FEET is where the shoes touch the map inside it.
const SIZE = 150;
const FEET = 132;
const PIXELS_PER_UNIT = 25;
const MODEL_HEIGHT = 3.3;
const VIEW_ELEVATION = 35 * Math.PI / 180;
const HALF = SIZE / 2 / PIXELS_PER_UNIT;
// The selected Sky Explorer's teal aviator jacket and khaki cargo trousers.
const OUTFIT: Record<string, string> = { Shirt: '#287f7b', Pants: '#b3a079', Hair: '#40281d', Belt: '#493328' };

type HeroProps = Props & { wrapper: RefObject<HTMLDivElement | null> };

function Hero({ input, follow, wrapper, runtime, onMiningChange, onWaterChange, disabled }: HeroProps) {
  const root = useRef<Group>(null);
  const { scene, animations } = useGLTF(heroModel.url);
  const model = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const { actions, mixer } = useAnimations(animations, root);
  const state = runtime.current.player;
  const keys = useMemo(() => new Set<string>(), []);
  const active = useRef<AnimationAction | null>(null);

  useLayoutEffect(() => {
    // The GLB opens on an asymmetric Walk frame. Fit custom parts in the neutral
    // Idle pose so both feet receive the same position and rotation correction.
    actions['Idle']?.play();
    mixer.update(0);
    model.updateMatrixWorld(true);
    model.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.castShadow = true;
      const source = object.material as MeshStandardMaterial;
      if (source.name === 'Skin' && object instanceof SkinnedMesh) {
        colorSkyExplorerSkin(object);
        return;
      }
      const tint = OUTFIT[source.name];
      if (tint) {
        const material = source.clone();
        material.color = new Color(tint);
        object.material = material;
      }
    });
    const disposeFace = customizeBoyFace(model);
    const disposeOutfit = customizeSkyExplorerOutfit(model);
    const bounds = new Box3().setFromObject(model);
    model.scale.setScalar(MODEL_HEIGHT / Math.max(.001, bounds.max.y - bounds.min.y));
    bounds.setFromObject(model);
    const center = bounds.getCenter(new Vector3());
    model.position.set(-center.x, -bounds.min.y, -center.z);
    return () => { mixer.stopAllAction(); disposeFace?.(); disposeOutfit(); };
  }, [actions, mixer, model]);

  useEffect(() => {
    const codes = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    const down = (e: KeyboardEvent) => { if (codes.has(e.code)) { e.preventDefault(); keys.add(e.code); } };
    const up = (e: KeyboardEvent) => { keys.delete(e.code); };
    const blur = () => keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [keys]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__game = {
      get state() { return runtime.current; },
      movePlayer: (x, y) => { state.x = x; state.y = y; },
      setMining: onMiningChange,
      setWater: onWaterChange,
      sim: seconds => {
        for (let t = 0; t < Math.min(seconds, 120); t += 1 / 60) {
          const pushed = stepMiner(runtime.current.miner, state, runtime.current.on, 1 / 60);
          if (pushed !== null) onMiningChange(pushed);
          const pumped = stepKeeper(runtime.current.keeper, state, runtime.current.waterOn, 1 / 60);
          if (pumped !== null) onWaterChange(pumped);
        }
      },
    };
    return () => { delete window.__game; };
  }, [runtime, state, onMiningChange, onWaterChange]);

  useFrame((_, delta) => {
    const group = root.current;
    const element = wrapper.current;
    if (!group || !element) return;
    if (disabled) keys.clear();
    const keyboard = keyboardInput(keys);
    stepPlayer(state, { x: input.current.x + keyboard.x, y: input.current.y + keyboard.y }, delta);
    const pushed = stepMiner(runtime.current.miner, state, runtime.current.on, delta);
    if (pushed !== null) onMiningChange(pushed);
    runtime.current.drawLever?.();
    const pumped = stepKeeper(runtime.current.keeper, state, runtime.current.waterOn, delta);
    if (pumped !== null) onWaterChange(pumped);
    runtime.current.drawWaterLever?.();
    const moving = state.speed > 1;
    const next = actions[moving ? 'Walk' : 'Idle'];
    if (next && next !== active.current) {
      active.current?.fadeOut(.18);
      next.reset().fadeIn(.18).play();
      active.current = next;
    }
    // Legs keep pace with how far the explorer actually travels.
    if (moving && next) next.timeScale = Math.max(.5, state.speed / WALK_SPEED) * 1.15;
    // The GLB faces the camera (+Z) at yaw 0; yaw grows toward screen-right.
    group.rotation.y = state.yaw;
    mixer.update(0);
    element.style.transform = `translate3d(${state.x - SIZE / 2}px, ${state.y - FEET}px, 0)`;
    element.style.zIndex = String(Math.round(state.y));
    element.dataset['sceneReady'] = '1';
    element.dataset['moving'] = String(moving);
    if (import.meta.env.DEV) {
      element.dataset['playerX'] = state.x.toFixed(1);
      element.dataset['playerY'] = state.y.toFixed(1);
      element.dataset['playerYaw'] = state.yaw.toFixed(3);
    }
    if (moving) follow.current?.(state.x, state.y);
  });

  return <group ref={root}><primitive object={model} /></group>;
}

useGLTF.preload(heroModel.url);

export function PlayerCharacter({ input, follow, runtime, onMiningChange, onWaterChange, disabled }: Props) {
  const wrapper = useRef<HTMLDivElement>(null);
  const start = createPlayer();
  return (
    <div
      ref={wrapper}
      className="player-character"
      aria-label="Sky Explorer character"
      data-testid="player-character"
      style={{ transform: `translate3d(${start.x - SIZE / 2}px, ${start.y - FEET}px, 0)` }}
    >
      <Canvas
        resize={{ offsetSize: true }}
        shadows
        orthographic
        dpr={[1, 2]}
        camera={{
          position: [0, Math.sin(VIEW_ELEVATION) * 10, Math.cos(VIEW_ELEVATION) * 10],
          left: -HALF, right: HALF,
          top: FEET / PIXELS_PER_UNIT, bottom: (FEET - SIZE) / PIXELS_PER_UNIT,
          near: .1, far: 50, zoom: 1,
        }}
        gl={{ alpha: true, antialias: true }}
        onCreated={(s) => { s.gl.setClearColor(0x000000, 0); s.camera.lookAt(0, 0, 0); }}
      >
        <hemisphereLight args={['#fff7df', '#536b45', 1.5]} />
        <directionalLight castShadow position={[-3, 7, 5]} intensity={2.3} color="#fff1cf"
          shadow-mapSize={[512, 512]} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={4} shadow-camera-bottom={-3} />
        <Environment resolution={64}>
          <Lightformer intensity={1.5} position={[0, 5, 0]} scale={[8, 8, 1]} />
          <Lightformer intensity={.7} color="#a9d7ee" position={[-4, 2, 2]} rotation-y={Math.PI / 2} scale={[5, 3, 1]} />
        </Environment>
        <mesh rotation-x={-Math.PI / 2} position={[0, -.01, 0]} receiveShadow>
          <planeGeometry args={[4, 4]} />
          <shadowMaterial transparent opacity={.28} />
        </mesh>
        <Suspense fallback={null}>
          <Hero disabled={disabled} input={input} follow={follow} wrapper={wrapper} runtime={runtime} onMiningChange={onMiningChange} onWaterChange={onWaterChange} />
        </Suspense>
      </Canvas>
    </div>
  );
}

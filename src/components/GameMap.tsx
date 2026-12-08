import { useCallback, useEffect, useRef, useState } from "react";
import { MachineDrumLever } from "./MachineDrumLever";
import { WaterPumpControl } from "./WaterPumpControl";
import { PlayerCharacter } from "./PlayerCharacter";
import { PlayerJoystick } from "./PlayerJoystick";
import { CarPedals } from "./CarPedals";
import { TabBar } from "./TabBar";
import { ReferPage } from "./ReferPage";
import { MiningCoins } from "./MiningCoins";
import { TelegramProfile } from "./TelegramProfile";
import type { MoveInput } from "@/game/sim/player";
import { RaceStart } from "@/components/RaceStart";
import { F1Car } from "@/components/F1Car";
import { DriveView3D } from "@/components/DriveView3D";
import { createCar } from "@/game/sim/car";
import mapImage from "@/assets/mining_map_entry_edge.png.asset.json";
import { MiningAttendant } from './MiningAttendant';
import { WaterKeeper } from './WaterKeeper';
import { createMiningRuntime } from '@/game/sim/mining-runtime';
import { TransformWrapper, TransformComponent, type ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import { Maximize, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fitMapScale, followMapPlayer, wheelMapView } from '@/game/map-view';

// Map world size in px; the screen shows a part of it and the player drags to see more.
const WORLD_WIDTH = 1882;
const WORLD_HEIGHT = 1671;
const WORLD = { width: WORLD_WIDTH, height: WORLD_HEIGHT };
const MAX_ZOOM = 3;

export function GameMap() {
  const viewRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<ReactZoomPanPinchRef>(null);
  const gesture = useRef(false);
  const [minZoom, setMinZoom] = useState(.1);
  const [zoom, setZoom] = useState(1);
  const playerInput = useRef<MoveInput>({ x: 0, y: 0 });
  const followRef = useRef<((x: number, y: number, heading?: number) => void) | null>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const runtime = useRef(createMiningRuntime());
  const carRef = useRef(createCar());
  const [driving, setDriving] = useState(false);
  const [tab, setTab] = useState<"refer" | "home" | "task" | "withdraw">("home");
  const drivingRef = useRef(false);
  const idleInput = useRef<MoveInput>({ x: 0, y: 0 });
  // Car: joystick only steers; pedals set throttle (-1 gas forward, +1 reverse).
  const pedal = useRef(0);
  const carInput = useRef<MoveInput>({ get x() { return playerInput.current.x; }, get y() { return pedal.current; } } as MoveInput);
  const toggleDriving = () => { drivingRef.current = !drivingRef.current;
    if (!drivingRef.current) { const c = carRef.current; const api = zoomRef.current; if (api) { const v = viewRef.current!; void api.setTransform(v.clientWidth / 2 - c.x, v.clientHeight / 2 - c.y, 1, 0); } } playerInput.current = { x: 0, y: 0 }; pedal.current = 0; setDriving(drivingRef.current); };
  const [miningOn, setMiningOn] = useState(false);
  const changeMining = useCallback((on: boolean) => { runtime.current.on = on; setMiningOn(on); }, []);
  const [waterOn, setWaterOn] = useState(false);
  const changeWater = useCallback((on: boolean) => { runtime.current.waterOn = on; setWaterOn(on); }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    let wheelTimer: ReturnType<typeof setTimeout> | undefined;
    const wheel = (event: WheelEvent) => {
      if (event.target instanceof Element && event.target.closest('button, [data-map-control]')) return;
      event.preventDefault();
      if (drivingRef.current) return;
      const api = zoomRef.current;
      if (!api || event.deltaY === 0) return;
      gesture.current = true;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => { gesture.current = false; }, 160);
      const rect = view.getBoundingClientRect();
      const { positionX, positionY, scale } = api.state;
      const next = wheelMapView({ x: positionX, y: positionY, scale }, { width: view.clientWidth, height: view.clientHeight }, WORLD, { x: event.clientX - rect.left, y: event.clientY - rect.top }, event.deltaY, event.deltaMode, MAX_ZOOM);
      void api.setTransform(next.x, next.y, next.scale, 0);
    };
    const resize = () => {
      const nextMin = Math.min(MAX_ZOOM, fitMapScale({ width: view.clientWidth, height: view.clientHeight }, WORLD));
      setMinZoom(nextMin);
      const api = zoomRef.current;
      if (api && api.state.scale < nextMin) void api.centerView(nextMin, 0);
    };
    followRef.current = (x, y, heading) => {
      const api = zoomRef.current;
      if (heading !== undefined) {
        // Follow camera: no world rotation; the view leads ahead of the car so it is seen from behind.
        if (!api) return;
        const w = view.clientWidth, h = view.clientHeight, lead = Math.min(w, h) * .28, sc = 1.3;
        const cx = x + Math.sin(heading) * lead / sc, cy = y - Math.cos(heading) * lead / sc;
        const { positionX, positionY } = api.state;
        const tx = w / 2 - cx * sc, ty = h / 2 - cy * sc;
        void api.setTransform(positionX + (tx - positionX) * .12, positionY + (ty - positionY) * .12, sc, 0);
        return;
      }
      if (!api || gesture.current) return;
      const { positionX, positionY, scale } = api.state;
      const next = followMapPlayer({ x: positionX, y: positionY, scale }, { width: view.clientWidth, height: view.clientHeight }, WORLD, { x, y });
      if (Math.abs(next.x - positionX) > .01 || Math.abs(next.y - positionY) > .01) {
        void api.setTransform(next.x, next.y, scale, 0);
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(view);
    view.addEventListener('wheel', wheel, { passive: false });
    return () => {
      followRef.current = null;
      observer.disconnect();
      clearTimeout(wheelTimer);
      view.removeEventListener('wheel', wheel);
    };
  }, []);

  return (
    <div
      ref={viewRef}
      data-testid="game-map"
      className="fixed inset-0 cursor-grab touch-none overflow-hidden bg-background select-none active:cursor-grabbing"
    >
      <div ref={cameraRef} className="absolute inset-0" data-testid="map-camera">
      <TransformWrapper
        ref={zoomRef}
        initialScale={1}
        minScale={minZoom}
        maxScale={MAX_ZOOM}
        centerZoomedOut
        disablePadding
        wheel={{ disabled: true }}
        limitToBounds={!driving}
        panning={{ excluded: ['button'], disabled: driving }}
        pinch={{ excluded: ['button'], disabled: driving }}
        doubleClick={{ disabled: true }}
        onTransform={(_, state) => setZoom(state.scale)}
        onPanningStart={() => { gesture.current = true; }}
        onPanningStop={() => { gesture.current = false; }}
        onPinchStart={() => { gesture.current = true; }}
        onPinchStop={() => { gesture.current = false; }}
      >
      <TransformComponent wrapperClass="map-zoom-viewport" contentClass="map-zoom-content">
      <div
        data-testid="map-world"
        className="relative shrink-0"
        style={{ width: WORLD_WIDTH, height: WORLD_HEIGHT }}
        onMouseDownCapture={event => {
          if (event.target instanceof Element && event.target.closest('button, [data-map-control]')) event.stopPropagation();
        }}
        onTouchStartCapture={event => {
          if (event.target instanceof Element && event.target.closest('button, [data-map-control]')) event.stopPropagation();
        }}
      >
        <img
          src={mapImage.url}
          alt="Gold mine, water pond and winding race track with an open green infield"
          draggable={false}
          fetchPriority="high"
          className="pointer-events-none absolute top-0 left-0"
          width={WORLD_WIDTH}
          height={WORLD_HEIGHT}
        />
        <RaceStart />
        <F1Car input={carInput} active={drivingRef} follow={followRef} carRef={carRef} />
        <MachineDrumLever on={miningOn} onChange={changeMining} miner={runtime} />
        <MiningCoins on={miningOn} />
        <WaterPumpControl on={waterOn} onChange={changeWater} runtime={runtime} />
        <PlayerCharacter disabled={driving} input={driving ? idleInput : playerInput} follow={followRef} runtime={runtime} onMiningChange={changeMining} onWaterChange={changeWater} />
        <MiningAttendant runtime={runtime} />
        <WaterKeeper runtime={runtime} />
      </div>
      </TransformComponent>
      </TransformWrapper>
      </div>
      {driving && <DriveView3D carRef={carRef} input={carInput} active={drivingRef} />}
      {!driving && tab !== "refer" && <TelegramProfile />}
      {!driving && tab === "refer" && <ReferPage />}
      <div data-map-control className={`absolute top-24 right-4 z-50 ${driving || tab === "refer" ? "hidden" : "flex"} flex-col items-center gap-1 rounded-md border border-border bg-background/95 p-1 shadow-sm`}>
        <Button variant="ghost" size="icon" aria-label="ম্যাপ বড় করুন" title="ম্যাপ বড় করুন" disabled={zoom >= MAX_ZOOM - .001} onClick={() => { void zoomRef.current?.zoomIn(.25, 0); }}><Plus /></Button>
        <span className="w-11 text-center text-xs tabular-nums text-foreground" aria-live="off">{Math.round(zoom * 100)}%</span>
        <Button variant="ghost" size="icon" aria-label="ম্যাপ ছোট করুন" title="ম্যাপ ছোট করুন" disabled={zoom <= minZoom + .001} onClick={() => { void zoomRef.current?.zoomOut(.25, 0); }}><Minus /></Button>
        <Button variant="ghost" size="icon" aria-label="পুরো ম্যাপ দেখুন" title="পুরো ম্যাপ দেখুন" onClick={() => { void zoomRef.current?.centerView(minZoom, 0); }}><Maximize /></Button>
      </div>
      <Button data-map-control className={`absolute right-4 z-50 ${tab === "refer" && !driving ? "hidden" : ""} ${driving ? "top-56" : ""} shadow-md`} style={driving ? undefined : { bottom: "calc(env(safe-area-inset-bottom, 0px) + 104px)" }} variant={driving ? "secondary" : "default"} onClick={toggleDriving}>
        {driving ? "গাড়ি থেকে নামো" : "গাড়ি চালাও"}
      </Button>
      {tab !== "refer" && <PlayerJoystick key={driving ? 'steer' : 'walk'} input={playerInput} horizontal={driving} />}
      {driving && <CarPedals pedal={pedal} />}
      {!driving && <TabBar onTabChange={setTab} />}
    </div>
  );
}

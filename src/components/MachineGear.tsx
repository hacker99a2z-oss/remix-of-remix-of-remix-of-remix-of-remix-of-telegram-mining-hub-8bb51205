import { useEffect, useRef, useState } from "react";
import fanAsset from "@/assets/mining_fan_reference_rotor.png.asset.json";
import bodyAsset from "@/assets/mining_machine_aligned.png.asset.json";

// Native-map placement aligned to the machine body, rails and water pipe.
const BOX = { left: 267, top: 227, width: 139, height: 86 };
// Rotor geometry in the 124 × 77 source crop; the housing stays on the body.
const ROTOR = { cx: 62, cy: 26, rx: 49, ry: 26 };
const SCALE = 3;
const MAX_SPEED = 4.5;

type SmokePuff = { id: number; dx: number; opacity: number; size: number };

function MachineSmoke({ on }: { on: boolean }) {
  const [puffs, setPuffs] = useState<SmokePuff[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    if (!on) return;
    const started = performance.now();
    const emit = () => {
      const id = nextId.current++;
      // Density and opacity build gently over the first 4.5 seconds of mining.
      const strength = Math.min(1, .25 + (performance.now() - started) / 4500 * .75);
      setPuffs(current => [...current.slice(-13), {
        id,
        dx: -18 + (id % 3) * 6,
        opacity: .45 + strength * .45,
        size: .75 + strength * .25,
      }]);
    };
    emit();
    const interval = setInterval(emit, 360);
    // OFF stops emission only: existing puffs keep rising until their own animation ends.
    return () => clearInterval(interval);
  }, [on]);

  if (puffs.length === 0) return null;
  return <div aria-hidden="true" data-testid="machine-smoke" data-emitting={on} className="pointer-events-none absolute z-30" style={{ left: 430, top: 225 }}>
    {puffs.map(puff => <span
      key={puff.id}
      className="machine-smoke"
      onAnimationEnd={() => setPuffs(current => current.filter(item => item.id !== puff.id))}
      style={{
        ['--dx' as string]: `${puff.dx}px`,
        ['--puff-opacity' as string]: String(puff.opacity),
        ['--puff-mid' as string]: String(puff.opacity * .62),
        ['--puff-start' as string]: String(.4 * puff.size),
        ['--puff-end' as string]: String(3.2 * puff.size),
      }}
    />)}
  </div>;
}

export function MachineGear({ on }: { on: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onRef = useRef(on);
  onRef.current = on;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let raf = 0;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const source = document.createElement("canvas");
      source.width = img.naturalWidth;
      source.height = img.naturalHeight;
      const sourceContext = source.getContext("2d");
      if (!sourceContext) return;
      sourceContext.drawImage(img, 0, 0);
      const pixels = sourceContext.getImageData(0, 0, source.width, source.height).data;
      canvas.width = BOX.width * SCALE;
      canvas.height = BOX.height * SCALE;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const output = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const geometry: { offset: number; radius: number; theta: number }[] = [];
      for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
          const sx = (x + .5) / canvas.width * source.width;
          const sy = (y + .5) / canvas.height * source.height;
          const u = (sx - ROTOR.cx) / ROTOR.rx;
          const v = (sy - ROTOR.cy) / ROTOR.ry;
          const radius = Math.hypot(u, v);
          // The metal housing, centre hub and protective cross remain stationary.
          const hub = ((sx - ROTOR.cx) / 13) ** 2 + ((sy - ROTOR.cy) / 8) ** 2;
          const guard = Math.abs(sx - ROTOR.cx) < 2 || Math.abs(sy - ROTOR.cy) < 2;
          if (radius >= .97 || hub <= 1 || guard) continue;
          geometry.push({ offset: (y * canvas.width + x) * 4, radius, theta: Math.atan2(v, u) });
        }
      }
      const draw = (angle: number) => {
        for (const point of geometry) {
          const theta = point.theta - angle;
          const sx = ROTOR.cx + ROTOR.rx * point.radius * Math.cos(theta);
          const sy = ROTOR.cy + ROTOR.ry * point.radius * Math.sin(theta);
          const x = Math.floor(sx), y = Math.floor(sy);
          const fx = sx - x, fy = sy - y;
          for (let channel = 0; channel < 3; channel++) {
            const sample = (xx: number, yy: number) => pixels[(yy * source.width + xx) * 4 + channel] ?? 0;
            output.data[point.offset + channel] =
              (sample(x, y) * (1 - fx) + sample(x + 1, y) * fx) * (1 - fy) +
              (sample(x, y + 1) * (1 - fx) + sample(x + 1, y + 1) * fx) * fy;
          }
        }
        ctx.putImageData(output, 0, 0);
        canvas.dataset['angle'] = String(angle);
        canvas.dataset['sceneReady'] = 'true';
      };
      let angle = 0, speed = 0, last = performance.now();
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const tick = (now: number) => {
        const dt = Math.min(.05, (now - last) / 1000);
        last = now;
        speed += ((onRef.current && !reducedMotion.matches ? MAX_SPEED : 0) - speed) * Math.min(1, dt * 3.2);
        if (speed > .005) {
          angle = (angle + speed * dt) % (Math.PI * 2);
          draw(angle);
        } else speed = 0;
        raf = requestAnimationFrame(tick);
      };
      draw(0);
      raf = requestAnimationFrame(tick);
    };
    img.src = fanAsset.url;
    return () => { cancelled = true; cancelAnimationFrame(raf); };
  }, []);

  return <>
    {/* Clean silhouette only: no baked grass, static plume or second fan. */}
    <img src={bodyAsset.url} alt="" aria-hidden="true" draggable={false} data-testid="machine-body" className="pointer-events-none absolute" style={{ left: 215, top: 214, width: 244, height: 253 }} />
    <MachineSmoke on={on} />
    <canvas ref={canvasRef} aria-hidden="true" data-testid="machine-gear" className="pointer-events-none absolute" style={BOX} />
  </>;
}

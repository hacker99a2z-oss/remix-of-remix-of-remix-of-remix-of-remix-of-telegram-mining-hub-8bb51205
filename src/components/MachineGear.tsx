import { useEffect, useRef } from "react";
import fanAsset from "@/assets/mining-fan-sharp.png.asset.json";
import bodyAsset from "@/assets/mining_machine_reference.png.asset.json";

// The reference fan replaces the old cap AND drum at native map coordinates.
const BOX = { left: 305, top: 215, width: 104, height: 114 };
const ROTOR = { cx: 348, cy: 246, rx: 252, ry: 180 };
const SCALE = 3;
const MAX_SPEED = 4.5;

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
          // Keep the circular metal housing and gold centre bolt stationary.
          const hub = ((sx - ROTOR.cx) / 78) ** 2 + ((sy - ROTOR.cy) / 60) ** 2;
          if (radius >= .97 || hub <= 1) continue;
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
    {/* Reference machine body + chimney covers the old drum; fan, plate and lever draw on top. */}
    <img src={bodyAsset.url} alt="" aria-hidden="true" draggable={false} data-testid="machine-body" className="pointer-events-none absolute" style={{ left: 225, top: 214, width: 244, height: 253 }} />
    {on && <div aria-hidden="true" data-testid="machine-smoke" className="pointer-events-none absolute z-30" style={{ left: 440, top: 226 }}>
      {Array.from({ length: 9 }, (_, i) => <span key={i} className="machine-smoke" style={{ animationDelay: `${i * .33}s`, ['--dx' as string]: `${(i % 3 - 1) * 6 + 10}px` }} />)}
    </div>}
    <canvas ref={canvasRef} aria-hidden="true" data-testid="machine-gear" className="pointer-events-none absolute" style={BOX} />
  </>;
}

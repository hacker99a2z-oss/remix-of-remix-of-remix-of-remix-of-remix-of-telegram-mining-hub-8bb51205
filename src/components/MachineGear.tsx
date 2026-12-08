import { useEffect, useRef, useState } from "react";
import bodyAsset from "@/assets/mining_machine_blades_only.png.asset.json";

// Native-map placement aligned to the machine body, rails and water pipe.
const BOX = { left: 267, top: 227, width: 139, height: 86 };
// Rotor geometry in the original 124 × 77 fan coordinate system.
const SOURCE = { width: 124, height: 77 };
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

    canvas.width = BOX.width * SCALE;
    canvas.height = BOX.height * SCALE;
    const xScale = canvas.width / SOURCE.width;
    const yScale = canvas.height / SOURCE.height;
    const cx = ROTOR.cx * xScale;
    const cy = ROTOR.cy * yScale;
    const rx = ROTOR.rx * xScale;
    const ry = ROTOR.ry * yScale;

    const drawBlade = () => {
      const metal = ctx.createLinearGradient(.05, -.35, .85, .22);
      metal.addColorStop(0, "#e5ebee");
      metal.addColorStop(.28, "#b5c0c7");
      metal.addColorStop(.62, "#697680");
      metal.addColorStop(1, "#303b44");

      ctx.beginPath();
      ctx.moveTo(.06, -.09);
      ctx.bezierCurveTo(.22, -.34, .58, -.43, .86, -.24);
      ctx.bezierCurveTo(.98, -.14, .96, .02, .82, .10);
      ctx.bezierCurveTo(.54, .24, .24, .18, .07, .08);
      ctx.quadraticCurveTo(.02, .02, .06, -.09);
      ctx.closePath();
      ctx.fillStyle = metal;
      ctx.fill();
      ctx.lineWidth = .018;
      ctx.strokeStyle = "rgba(13, 20, 26, .78)";
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(.14, -.10);
      ctx.bezierCurveTo(.31, -.28, .59, -.34, .82, -.21);
      ctx.lineWidth = .018;
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(255, 255, 255, .38)";
      ctx.stroke();
    };

    const draw = (angle: number) => {
      // Transparent canvas: no grille, rim, hub, guard or stationary metal is drawn.
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx, ry);
      ctx.rotate(angle);
      ctx.shadowColor = "rgba(0, 0, 0, .42)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;
      for (let blade = 0; blade < 3; blade++) {
        ctx.save();
        ctx.rotate(blade * Math.PI * 2 / 3);
        drawBlade();
        ctx.restore();
      }
      ctx.restore();
      canvas.dataset['angle'] = String(angle);
      canvas.dataset['sceneReady'] = 'true';
    };

    let raf = 0;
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
    return () => cancelAnimationFrame(raf);
  }, []);

  return <>
    {/* The original grille, rim, hub and baked blades are removed from this body. */}
    <img src={bodyAsset.url} alt="" aria-hidden="true" draggable={false} data-testid="machine-body" className="pointer-events-none absolute" style={{ left: 215, top: 214, width: 244, height: 253 }} />
    <MachineSmoke on={on} />
    <canvas ref={canvasRef} aria-hidden="true" data-testid="machine-gear" className="pointer-events-none absolute" style={BOX} />
  </>;
}

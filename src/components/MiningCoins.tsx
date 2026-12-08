import { useEffect, useState } from "react";
import nLogo from "@/assets/neno_logo.png.asset.json";
import { addNeno, MINE_STEP_MILLI } from "@/game/neno-balance";

// The machine's top hole in native map pixels; lives inside the map transform so panning keeps it attached.
const HOLE = { x: 355, y: 236 };
const EVERY_MS = 1200;

export function MiningCoins({ on }: { on: boolean }) {
  const [pops, setPops] = useState<number[]>([]);
  useEffect(() => {
    if (!on) return;
    let n = 0;
    const id = setInterval(() => {
      const key = Date.now() + n++;
      addNeno(MINE_STEP_MILLI);
      setPops((p) => [...p.slice(-4), key]);
    }, EVERY_MS);
    return () => clearInterval(id);
  }, [on]);
  return (
    <div className="pointer-events-none absolute z-40" style={{ left: HOLE.x, top: HOLE.y }}>
      {pops.map((k) => (
        <div key={k} className="mining-pop hud-text absolute flex items-center gap-[2px] whitespace-nowrap font-extrabold"
          onAnimationEnd={() => setPops((p) => p.filter((x) => x !== k))}>
          <span style={{ fontSize: 9 }}>+0.01</span>
          <img src={nLogo.url} alt="" className="h-[10px] w-[10px]" />
        </div>
      ))}
    </div>
  );
}

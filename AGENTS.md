<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Home screen uses react-zoom-pan-pinch for bounded drag/inertia and touch zoom of one native-pixel world; game/map-view.ts owns fit/follow and normalized cursor-anchored exponential wheel math via a non-passive listener, while joystick and zoom controls stay unscaled so gameplay coordinates and control sizes never change.
- Map controls use buttons or data-map-control; GameMap skips drag start on both so control gestures never pan the world. Fan spin is rAF-driven with eased speed for smooth start/stop.
- The machine's vertical power slider and ON/OFF buttons share one React state so either control stays synchronized.
- Reference-derived scenery overlays retain their source canvas and world placement to preserve object alignment; replace only edited regions and trim attached terrain without resizing sprite canvases so controls stay aligned.
- Custom road overlays use fixed world coordinates calibrated against the annotation's unchanged landmarks, not viewport sizing, so panning and different screen sizes keep paths aligned with scenery.
- Roadside fences share the road overlay's world placement; railway cutouts render above terrain to keep original rail pixels visible.
- Water-delivery timing and road waypoints live in a pure TypeScript module; one requestAnimationFrame stepper shares each deterministic state with the 3D worker and separate water-level bucket so panning never changes the route.
- Home map uses the reference-derived open-infield race-track asset at native 1882×1671; composite only the right-side scenery so existing machine coordinates and playable dirt-road pixels stay unchanged.
- GameMap owns shared mining ON; MachineDrumLever and the proximity miner drive the reference fan through MachineGear; the old drum overlay stays unmounted so it cannot obscure the replacement.
- MachineGear clears the old drum with a native map patch and renders the reference housing with a sharp metallic rotor via inverse elliptical sampling and a fixed rim/hub; why: no blur, green scenery or old drum remains behind the fan.
- GameMap owns the water ON state (independent of mining) and passes it to WaterPumpControl, which keeps its world-positioned glass-pipe/lever overlays; only pipe pixels are replaced, and ON-only SVG currents travel from pond to pump to mine so map panning cannot detach the water animation.
- PlayerCharacter renders a sourced rigged boy GLB with Idle/Walk clips; BoyFace replaces only head-weighted skin triangles and mounts a custom face on the Head bone, while sneakers follow FootL/FootR. Keep movement in the pure player sim so appearance changes preserve joystick walking and turning.
- PlayerCharacter is the single player/miner simulation stepper; mining rules live in pure src/game/sim/miner.ts, while MiningAttendant only renders a cloned worker rig and two-arm CCD hand contact against the map-space lever knob (leverKnob must match the handle MachineDrumLever draws); stepMiner returns the new mining state only when a push completes, and the stepper calls runtime.drawLever in the same frame so the handle never trails the hands, so map panning cannot detach the interaction.
- Development verification uses window.__game.state, movePlayer(x,y), setMining(on), and sim(seconds), plus data-scene-ready and data-phase on the miner wrapper; fixed stepping avoids software-renderer timing distortion.
- Handle-working characters share LeverAttendant (rig, colours, two-arm grip) configured by an AttendantSpec; each has its own pure sim (miner.ts, keeper.ts) with the same phases and state shape, stepped by PlayerCharacter, which then calls that handle's runtime draw callback; why: a new attendant is a spec plus a sim, never a second renderer or stepper.
- An AttendantSpec with natural: true uses attendant-body.ts (exact two-bone arm and leg reach, hip drop, back lean) instead of arm-only CCD; its restore() runs in a useFrame subscribed before useAnimations, because the mixer does not rewrite bones whose clip value is unchanged and a posed bone would otherwise accumulate.
- Player road collision uses native-pixel dirt spans in road-mask.json through pure road.ts; sub-pixel swept projection preserves road width and slides at edges independently of map panning. Regenerate the trace when the map changes, never replace it with a narrow centreline corridor.
- The F1 car's physics live in pure src/game/sim/car.ts (bicycle model: gradual front-wheel steer, heading 0 = map up); F1Car only renders a procedural model from that state, and the "drive" toggle routes the same joystick/keyboard to the car while the player stands idle; kerb contact (scrape below 70°, square-on stop at or above) is resolved in stepCar too. Why: driving stays testable and independent of rendering.
- Track contact uses locally fitted native-mask boundary normals, swept full-footprint projection and rear-axle integration; wheel rotation follows actual travel and tyre radius. Why: pixel steps cannot snag either kerb or make stationary rear tyres spin.
- Driving shows DriveView3D: a full-screen R3F scene (map texture as ground, instanced fences from fence-layout.ts traced off track-mask, the F1Car model in visual mode) with a smoothed chase camera behind the car; the map Car still runs the physics. Why: one sim, a real 3D behind view without rotating the 2D map (user rejected that).
- fence-layout.ts traces the track mask outline as ordered closed loops, offset off the kerb, smoothed and evenly resampled, with rails only between consecutive posts and a gap at the map's Entry mouth; why: nearest-neighbour joining zigzagged and laid rails across the road.
- Car size is one CAR_SCALE in sim/car.ts applied to the footprint, tyre radius and the F1Car model group in both views; why: a visual-only shrink left an invisible gap between the tyres and the kerb's outer edge.
- TelegramProfile reads Mini App user data after hydration for display only; keep it outside the map transform and never trust initDataUnsafe for permissions or financial actions. Why: the header stays screen-fixed without treating unverified client identity as authentication.

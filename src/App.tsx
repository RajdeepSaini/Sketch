import { useEffect, useRef } from "react";
import { TownScene } from "./game/town";

/* Minimal launch harness: runs Wren's Hollow on load.
 * In the full game, `onEnterFacility` is where the existing facility scene takes over. */
export default function App() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const town = new TownScene(el);
    town.onEnterFacility = (items) => {
      console.info("[Marginalia] facility hand-off", items);
    };
    town.start();
    /* testing aid: `__town.debugWarp(x, z, yaw)` / `__town.setTimeOfDay(t, true)` from the console */
    (window as unknown as { __town?: TownScene }).__town = town;
    return () => {
      town.dispose();
      delete (window as unknown as { __town?: TownScene }).__town;
    };
  }, []);

  return <div ref={host} className="marginalia-host" />;
}

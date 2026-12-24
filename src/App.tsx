import { useEffect, useRef } from "react";
import { TownScene } from "./game/town";
import { FacilityOverlay } from "./game/facilityOverlay";

/* Launches Wren's Hollow (Blueprint v2) and hands off at the Site 9 bent fence
 * into the Wing C teaser dossier & Ward 3 keypad overlay. */
export default function App() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const town = new TownScene(el);
    const facility = new FacilityOverlay(el, () => {
      town.setTimeOfDay(0.84);
    });
    town.onEnterFacility = (items) => {
      facility.show(items);
    };
    town.start();
    /* testing aid: `__town.debugWarp(x, z, yaw)` / `__town.setTimeOfDay(t, true)` from the console */
    (window as unknown as { __town?: TownScene }).__town = town;
    return () => {
      facility.dispose();
      town.dispose();
      delete (window as unknown as { __town?: TownScene }).__town;
    };
  }, []);

  return <div ref={host} className="marginalia-host" />;
}

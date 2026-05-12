import { useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { DotGlobe } from "./components/DotGlobe";
import { InfoPanel } from "./components/InfoPanel";
import { buildWordMap } from "./lib/wordmap";
import dotsRaw from "./data/dots.json";

const dotCount = (dotsRaw as unknown[]).length;

export default function App() {
  const wordMap = useMemo(() => buildWordMap(dotCount), []);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const selectedEntry = selectedIndex !== null ? wordMap[selectedIndex] : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0a0a0f] text-white font-sans">
      <div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(circle at 50% 55%, rgba(125,211,252,0.10), transparent 55%)",
        }}
      />

      <header className="absolute top-0 left-0 right-0 px-8 py-6 flex items-start justify-between z-10 pointer-events-none">
        <div>
          <div className="text-[11px] tracking-[0.18em] uppercase text-white/40">
            Atlas Lexicon
          </div>
          <h1 className="font-display text-2xl tracking-tight mt-1">
            an interactive dictionary
          </h1>
        </div>
        <div className="text-right text-[11px] text-white/40 tracking-wide leading-relaxed max-w-[240px] hidden md:block">
          drag to rotate · click a dot to surface a word · add your own synonyms
        </div>
      </header>

      <Canvas
        camera={{ position: [0, 0, 6.5], fov: 42 }}
        gl={{ antialias: true, alpha: true }}
        style={{ cursor: "grab" }}
      >
        <ambientLight intensity={0.6} />
        <DotGlobe
          selectedIndex={selectedIndex}
          onSelectIndex={(i) => setSelectedIndex(i)}
        />
      </Canvas>

      <InfoPanel entry={selectedEntry} onClose={() => setSelectedIndex(null)} />

      <footer className="absolute bottom-0 left-0 right-0 px-8 py-4 text-[11px] text-white/30 tracking-wide flex justify-between pointer-events-none">
        <span>{dotCount.toLocaleString()} dots · land only</span>
        <span>refresh to reshuffle the word pool</span>
      </footer>
    </div>
  );
}

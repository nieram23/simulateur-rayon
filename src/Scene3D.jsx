import { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { MEUBLE, ZONES, PRODUITS, CONSTATS } from "./data.js";
import { gaps } from "./logic.js";

const W = MEUBLE.largeur / 100, H = MEUBLE.hauteur / 100, D = MEUBLE.profondeur / 100;
const texCache = new Map();

// Texture de texte dessinée sur un canvas (aucune police externe à télécharger).
function textTexture(lines, { bg = "#ffffff", fg = "#1f2d27", w = 256, h = 128, size = 34, bold = true, border } = {}) {
  const key = JSON.stringify([lines, bg, fg, w, h, size, bold, border]);
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); }
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `${bold ? "bold " : ""}${size}px Arial, sans-serif`;
  const arr = Array.isArray(lines) ? lines : [lines];
  arr.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (arr.length - 1) / 2) * size * 1.15));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

function Label({ text, position, size = [0.2, 0.06], opts }) {
  const map = useMemo(() => textTexture(text, opts), [JSON.stringify(text), JSON.stringify(opts)]);
  return (
    <mesh position={position}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  );
}

function Frame({ showZones }) {
  return (
    <group>
      {/* fond */}
      <mesh position={[0, H / 2, -D / 2]}>
        <boxGeometry args={[W, H, 0.02]} />
        <meshStandardMaterial color="#f3f1ec" />
      </mesh>
      {showZones && ZONES.map((z) => {
        const lo = z.min / 100, hi = Math.min(z.max, MEUBLE.hauteur) / 100;
        return (
          <group key={z.id}>
            <mesh position={[0, (lo + hi) / 2, -D / 2 + 0.012]}>
              <planeGeometry args={[W, hi - lo]} />
              <meshBasicMaterial color={z.color} transparent opacity={z.id === "yeux" || z.id === "mains" ? 0.28 : 0.16} />
            </mesh>

          </group>
        );
      })}
      {/* montants */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 + 0.02), H / 2, 0]}>
          <boxGeometry args={[0.04, H, D]} />
          <meshStandardMaterial color="#5d6d7e" />
        </mesh>
      ))}
      {/* socle */}
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[W + 0.08, 0.1, D]} />
        <meshStandardMaterial color="#455a64" />
      </mesh>
      {/* sol */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.6]}>
        <planeGeometry args={[6, 3]} />
        <meshStandardMaterial color="#e7e2d9" />
      </mesh>
    </group>
  );
}

function Shelf({ h }) {
  const y = h / 100;
  return (
    <group>
      <mesh position={[0, y, 0]}>
        <boxGeometry args={[W, 0.025, D]} />
        <meshStandardMaterial color="#9aa5ad" />
      </mesh>
      <Label text={`${(h / 100).toFixed(2).replace(".", ",")} m`} position={[W / 2 + 0.13, y, D / 2]} size={[0.16, 0.05]}
        opts={{ bg: "#1b5e45", fg: "#ffffff", w: 256, h: 80, size: 40 }} />
    </group>
  );
}

function Facing({ x, y, p, back, ghost }) {
  const w = p.l / 100 - 0.006, h = p.h / 100, d = 0.26;
  const map = useMemo(() => textTexture(back ? ["DOS"] : p.court.split(" "), {
    bg: back ? "#9e9e9e" : p.couleur, fg: "#ffffff", w: 256, h: Math.max(96, Math.round(256 * h / w)), size: back ? 52 : 34,
  }), [p.id, back]);
  return (
    <mesh position={[x, y + h / 2 + 0.013, 0.02]}>
      <boxGeometry args={[w, h, d]} />
      {[0, 1, 2, 3].map((i) => <meshStandardMaterial key={i} attach={`material-${i}`} color={back ? "#8d8d8d" : p.couleur} transparent={ghost} opacity={ghost ? 0.5 : 1} />)}
      <meshStandardMaterial attach="material-4" map={map} transparent={ghost} opacity={ghost ? 0.5 : 1} />
      <meshStandardMaterial attach="material-5" color={back ? "#8d8d8d" : p.couleur} />
    </mesh>
  );
}

export default function Scene3D({ st, showZones }) {
  const g = gaps(st.shelves);
  const anomalies = st.step === 5 && !st.done[5];
  const showProducts = st.step >= 3;

  // Disposition des facings par tablette, de gauche à droite.
  const items = [];
  const tags = [];
  if (showProducts) {
    const cursor = {};
    PRODUITS.forEach((p) => {
      const sh = g.find((s) => s.id === st.placement[p.id]);
      if (!sh) return;
      let n = st.step >= 4 ? Math.max(1, st.facings[p.id] || 1) : 1;
      const start = cursor[sh.id] ?? -W / 2 + 0.01;
      const width = (p.l / 100) * n;
      let back = 0;
      if (anomalies) {
        if (p.id === "chaussettes") n = 0;
        if (p.id === "trousse") back = CONSTATS.trousse.dos;
      }
      for (let i = 0; i < n; i++) {
        if (anomalies && p.id === "sac" && i === n - 1) continue; // un sac a été déplacé par un client
        items.push(<Facing key={`${p.id}-${i}`} p={p} x={start + (i + 0.5) * (p.l / 100)} y={sh.h / 100} back={i < back} />);
      }
      if (st.step >= 4 && st.ilv[p.id]) {
        const wrong = anomalies && p.id === "gourde";
        const price = wrong ? CONSTATS.gourde.etiquette : p.pvTTC;
        tags.push(<Label key={`t-${p.id}`} text={`${price.toFixed(2).replace(".", ",")} €`} position={[start + width / 2, sh.h / 100 - 0.03, D / 2 + 0.003]}
          size={[0.11, 0.04]} opts={{ bg: wrong ? "#ffd6d6" : "#fff2cc", fg: wrong ? "#c00000" : "#1f2d27", w: 256, h: 92, size: 52, border: wrong ? "#c00000" : "#d9a400" }} />);
      }
      cursor[sh.id] = start + width + 0.004;
    });
    if (anomalies) {
      const haut = g[g.length - 1];
      const sac = PRODUITS.find((p) => p.id === "sac");
      if (haut) items.push(<Facing key="sac-deplace" p={sac} x={W / 2 - 0.16} y={haut.h / 100} />);
    }
  }

  return (
    <Canvas camera={{ position: [0.1, 1.15, 2.7], fov: 45 }} dpr={[1, 2]} gl={{ preserveDrawingBuffer: true }}>
      <color attach="background" args={["#eef2f0"]} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[2, 4, 3]} intensity={1.1} />
      <directionalLight position={[-3, 2, 2]} intensity={0.35} />
      <Frame showZones={showZones} />
      {g.map((s) => <Shelf key={s.id} h={s.h} />)}
      {items}
      {tags}
      {st.step >= 4 && st.plv === "chapeau" && (
        <Label text={["SPÉCIAL", "RENTRÉE"]} position={[0, 1.88, -D / 2 + 0.03]} size={[0.6, 0.2]} opts={{ bg: "#c0392b", fg: "#ffffff", w: 512, h: 170, size: 60 }} />
      )}
      {st.step >= 4 && st.plv === "mains" && (
        <Label text={["SPÉCIAL", "RENTRÉE"]} position={[0, 1.3, D / 2 + 0.05]} size={[0.5, 0.2]} opts={{ bg: "#c0392b", fg: "#ffffff", w: 512, h: 200, size: 60 }} />
      )}
      {st.step >= 4 && st.plv === "sol" && (
        <Label text={["SPÉCIAL", "RENTRÉE"]} position={[0, 0.45, D / 2 + 0.25]} size={[0.4, 0.9]} opts={{ bg: "#c0392b", fg: "#ffffff", w: 256, h: 576, size: 44 }} />
      )}
      <OrbitControls target={[0, 1.0, 0]} minDistance={1.2} maxDistance={4.5} minPolarAngle={0.6} maxPolarAngle={1.75} minAzimuthAngle={-1.0} maxAzimuthAngle={1.0} />
    </Canvas>
  );
}

import { useMemo, useRef, useState, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import * as THREE from "three";
import { MEUBLE, ZONES, PRODUITS, CONSTATS } from "./data.js";
import { gaps } from "./logic.js";

const W = MEUBLE.largeur / 100, H = MEUBLE.hauteur / 100, D = MEUBLE.profondeur / 100;
const texCache = new Map();

// ---------------------------------------------------------------- textures de texte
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
function floorTexture() {
  if (texCache.has("floor")) return texCache.get("floor");
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    g.fillStyle = (i + j) % 2 ? "#e6e1d8" : "#efebe4"; g.fillRect(i * 64, j * 64, 64, 64);
  }
  g.strokeStyle = "#d8d2c7"; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 6); t.colorSpace = THREE.SRGBColorSpace;
  texCache.set("floor", t); return t;
}

function Label({ text, position, size = [0.2, 0.06], opts, rotation }) {
  const map = useMemo(() => textTexture(text, opts), [JSON.stringify(text), JSON.stringify(opts)]);
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={map} toneMapped={false} transparent />
    </mesh>
  );
}

// ---------------------------------------------------------------- décor du magasin
function Magasin() {
  const floor = useMemo(floorTexture, []);
  const fill = useMemo(() => {
    const r = []; const cols = ["#d9b38c", "#9fb7c9", "#c9a0a0", "#a9c4a1", "#cfc39a", "#b8a9cc"];
    let k = 0;
    for (const side of [-1, 1]) for (let lvl = 0; lvl < 5; lvl++) for (let i = 0; i < 6; i++) {
      r.push({ x: side * 2.35 + (i - 2.5) * 0.19, y: 0.12 + lvl * 0.38, h: 0.16 + ((k * 7) % 5) * 0.03, c: cols[k++ % cols.length] });
    }
    return r;
  }, []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.5]}>
        <planeGeometry args={[12, 8]} />
        <meshStandardMaterial map={floor} />
      </mesh>
      <mesh position={[0, 1.6, -2.2]}>
        <planeGeometry args={[12, 3.2]} />
        <meshStandardMaterial color="#f4f1ea" />
      </mesh>
      <Label text="RAYON RENTRÉE" position={[0, 2.75, -2.18]} size={[1.6, 0.3]} opts={{ bg: "#1b5e45", fg: "#ffffff", w: 640, h: 120, size: 64 }} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 2.35, 0.95, -0.05]}>
            <boxGeometry args={[1.2, 1.9, 0.04]} />
            <meshStandardMaterial color="#dfe3e1" />
          </mesh>
          {[0, 1, 2, 3, 4].map((l) => (
            <mesh key={l} position={[s * 2.35, 0.1 + l * 0.38, 0.12]}>
              <boxGeometry args={[1.2, 0.02, 0.36]} />
              <meshStandardMaterial color="#aeb6bb" />
            </mesh>
          ))}
        </group>
      ))}
      {fill.map((f, i) => (
        <mesh key={i} position={[f.x, f.y + f.h / 2, 0.12]}>
          <boxGeometry args={[0.17, f.h, 0.24]} />
          <meshStandardMaterial color={f.c} />
        </mesh>
      ))}
      {[-2.4, 0, 2.4].map((x) => (
        <mesh key={x} position={[x, 3.05, 0.4]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.4, 0.18]} />
          <meshBasicMaterial color="#fffbe8" side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- Henry en 3D
function Henry3D({ mood, say }) {
  const g = useRef(), armL = useRef(), armR = useRef(), head = useRef();
  const tag = useMemo(() => textTexture("HENRY", { bg: "#ffffff", fg: "#1b5e45", w: 256, h: 96, size: 54, border: "#1b5e45" }), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (g.current) g.current.position.y = Math.sin(t * 2) * 0.006;
    if (head.current) head.current.rotation.y = -0.35 + Math.sin(t * 0.7) * 0.12;
    if (armR.current) {
      const target = mood === "content" ? 2.5 + Math.sin(t * 8) * 0.35 : mood === "pensif" ? 1.9 : 0.15;
      armR.current.rotation.z += (target - armR.current.rotation.z) * 0.12;
    }
    if (armL.current) {
      const target = mood === "pensif" ? -0.6 : -0.15;
      armL.current.rotation.z += (target - armL.current.rotation.z) * 0.12;
    }
  });
  const skin = "#f1d1b3";
  return (
    <group position={[1.0, 0, 0.3]} rotation={[0, -0.5, 0]} scale={0.92} ref={g}>
      {[-0.07, 0.07].map((x) => (
        <mesh key={x} position={[x, 0.42, 0]}><cylinderGeometry args={[0.055, 0.05, 0.84, 12]} /><meshStandardMaterial color="#2f3b4c" /></mesh>
      ))}
      {[-0.07, 0.07].map((x) => (
        <mesh key={`p${x}`} position={[x, 0.03, 0.04]}><boxGeometry args={[0.1, 0.06, 0.2]} /><meshStandardMaterial color="#222" /></mesh>
      ))}
      <mesh position={[0, 1.12, 0]}><cylinderGeometry args={[0.17, 0.15, 0.62, 16]} /><meshStandardMaterial color="#e8f3ee" /></mesh>
      <mesh position={[0, 1.05, 0.13]}><boxGeometry args={[0.26, 0.6, 0.05]} /><meshStandardMaterial color="#1b5e45" /></mesh>
      <mesh position={[0.06, 1.25, 0.16]}><planeGeometry args={[0.11, 0.045]} /><meshBasicMaterial map={tag} toneMapped={false} /></mesh>
      <group ref={armL} position={[-0.2, 1.38, 0]}>
        <mesh position={[0, -0.27, 0]}><cylinderGeometry args={[0.045, 0.04, 0.54, 10]} /><meshStandardMaterial color="#e8f3ee" /></mesh>
        <mesh position={[0, -0.56, 0]}><sphereGeometry args={[0.048, 12, 12]} /><meshStandardMaterial color={skin} /></mesh>
      </group>
      <group ref={armR} position={[0.2, 1.38, 0]}>
        <mesh position={[0, -0.27, 0]}><cylinderGeometry args={[0.045, 0.04, 0.54, 10]} /><meshStandardMaterial color="#e8f3ee" /></mesh>
        <mesh position={[0, -0.56, 0]}><sphereGeometry args={[0.048, 12, 12]} /><meshStandardMaterial color={skin} /></mesh>
      </group>
      <group ref={head} position={[0, 1.58, 0]}>
        <mesh position={[0, -0.12, 0]}><cylinderGeometry args={[0.05, 0.055, 0.08, 12]} /><meshStandardMaterial color={skin} /></mesh>
        <mesh><sphereGeometry args={[0.13, 24, 24]} /><meshStandardMaterial color={skin} /></mesh>
        <mesh position={[0, 0.05, -0.01]} scale={[1.02, 0.75, 1.02]}><sphereGeometry args={[0.135, 24, 24, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#5b3a29" /></mesh>
        {[-0.045, 0.045].map((x) => (
          <mesh key={x} position={[x, 0.01, 0.12]} scale={[1, mood === "content" ? 0.5 : 1, 1]}><sphereGeometry args={[0.016, 10, 10]} /><meshStandardMaterial color="#222" /></mesh>
        ))}
        <mesh position={[0, -0.055, 0.118]} rotation={[0, 0, mood === "pensif" ? 0 : Math.PI]} scale={[1, mood === "content" ? 1.4 : 0.6, 1]}>
          <torusGeometry args={[0.03, 0.007, 8, 16, Math.PI]} />
          <meshStandardMaterial color="#7a3b2e" />
        </mesh>
      </group>
      {say && (
        <Html position={[0, 1.95, 0]} center distanceFactor={3.2} zIndexRange={[20, 0]}>
          <div className={`bulle3d bulle3d-${mood}`}>{say}</div>
        </Html>
      )}
    </group>
  );
}

// ---------------------------------------------------------------- clients (la journée passe)
function Clients({ active }) {
  const r0 = useRef(), r1 = useRef(), r2 = useRef();
  const refs = [r0, r1, r2];
  const t0 = useRef(null);
  useFrame(({ clock }) => {
    if (!active) { t0.current = null; return; }
    if (t0.current === null) t0.current = clock.elapsedTime;
    const t = clock.elapsedTime - t0.current;
    refs.forEach((r, i) => {
      if (!r.current) return;
      r.current.position.x = -3.2 + ((t * (0.9 + i * 0.25) + i * 1.6) % 6.4);
      r.current.position.y = Math.abs(Math.sin(t * 7 + i)) * 0.02;
    });
  });
  if (!active) return null;
  const cols = ["#c0392b", "#3b6ea5", "#d9822b"];
  return (
    <group>
      {cols.map((c, i) => (
        <group key={i} ref={refs[i]} position={[-3, 0, 0.95 + i * 0.28]}>
          <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.1, 0.1, 0.9, 12]} /><meshStandardMaterial color="#3a3f47" /></mesh>
          <mesh position={[0, 1.15, 0]}><cylinderGeometry args={[0.17, 0.15, 0.55, 14]} /><meshStandardMaterial color={c} /></mesh>
          <mesh position={[0, 1.58, 0]}><sphereGeometry args={[0.12, 16, 16]} /><meshStandardMaterial color="#e0bc9c" /></mesh>
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- meuble
function Frame({ showZones }) {
  return (
    <group>
      <mesh position={[0, H / 2, -D / 2]}>
        <boxGeometry args={[W, H, 0.02]} />
        <meshStandardMaterial color="#f3f1ec" />
      </mesh>
      {showZones && ZONES.map((z) => {
        const lo = Math.max(z.min, 10) / 100, hi = Math.min(z.max, MEUBLE.hauteur) / 100;
        return (
          <mesh key={z.id} position={[0, (lo + hi) / 2, -D / 2 + 0.012]}>
            <planeGeometry args={[W, hi - lo]} />
            <meshBasicMaterial color={z.color} transparent opacity={z.id === "yeux" || z.id === "mains" ? 0.3 : 0.14} />
          </mesh>
        );
      })}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 + 0.02), H / 2, 0]}>
          <boxGeometry args={[0.04, H, D]} />
          <meshStandardMaterial color="#5d6d7e" />
        </mesh>
      ))}
      <mesh position={[0, H + 0.015, 0]}>
        <boxGeometry args={[W + 0.08, 0.03, D]} />
        <meshStandardMaterial color="#5d6d7e" />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[W + 0.08, 0.1, D]} />
        <meshStandardMaterial color="#455a64" />
      </mesh>
    </group>
  );
}

function Shelf({ s, interactive, highlight, onDown, onClick, selectable }) {
  const [hover, setHover] = useState(false);
  const y = s.h / 100;
  const color = highlight ? "#f0b46b" : hover && (interactive || selectable) ? "#4fb394" : "#9aa5ad";
  const over = (e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = interactive ? "ns-resize" : selectable ? "copy" : ""; };
  const out = () => { setHover(false); document.body.style.cursor = ""; };
  return (
    <group>
      <mesh position={[0, y, 0]} onPointerOver={over} onPointerOut={out}
        onPointerDown={(e) => { if (interactive) { e.stopPropagation(); onDown(s.id); } }}
        onClick={(e) => { if (selectable) { e.stopPropagation(); onClick(s.id); } }}>
        <boxGeometry args={[W, 0.028, D]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {interactive && (
        <group>
          <mesh position={[0, y, 0.02]} onPointerOver={over} onPointerOut={out}
            onPointerDown={(e) => { e.stopPropagation(); onDown(s.id); }}>
            <boxGeometry args={[W, 0.08, D + 0.04]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          {[-1, 1].map((k) => (
            <mesh key={k} position={[k * (W / 2 - 0.08), y, D / 2 + 0.012]}>
              <boxGeometry args={[0.1, 0.034, 0.02]} />
              <meshStandardMaterial color={highlight || hover ? "#e67e22" : "#f0a04b"} />
            </mesh>
          ))}
        </group>
      )}
      {selectable && (
        <mesh position={[0, y + Math.min(0.24, s.gap / 100) / 2, 0.05]} onPointerOver={over} onPointerOut={out}
          onClick={(e) => { e.stopPropagation(); onClick(s.id); }}>
          <boxGeometry args={[W, Math.min(0.24, s.gap / 100), D]} />
          <meshBasicMaterial color="#4fb394" transparent opacity={hover ? 0.18 : 0} depthWrite={false} />
        </mesh>
      )}
      <Label text={`${(s.h / 100).toFixed(2).replace(".", ",")} m`} position={[W / 2 + 0.13, y, D / 2]} size={[0.16, 0.05]}
        opts={{ bg: "#1b5e45", fg: "#ffffff", w: 256, h: 80, size: 40 }} />
    </group>
  );
}

function Facing({ x, y, p, back, onClick, glow }) {
  const ref = useRef();
  const w = p.l / 100 - 0.006, h = p.h / 100, d = 0.26;
  const map = useMemo(() => textTexture(back ? ["DOS"] : p.court.split(" "), {
    bg: back ? "#9e9e9e" : p.couleur, fg: "#ffffff", w: 256, h: Math.max(96, Math.round(256 * h / w)), size: back ? 52 : 34,
  }), [p.id, back]);
  const target = y + h / 2 + 0.014;
  useEffect(() => { if (ref.current) ref.current.position.y = target + 0.35; }, []);
  useFrame(() => { if (ref.current) ref.current.position.y += (target - ref.current.position.y) * 0.18; });
  const col = back ? "#8d8d8d" : p.couleur;
  const em = glow ? "#ffb300" : "#000000";
  return (
    <mesh ref={ref} position={[x, target, 0.02]} onClick={onClick}
      onPointerOver={() => { if (onClick) document.body.style.cursor = "zoom-in"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      <boxGeometry args={[w, h, d]} />
      {[0, 1, 2, 3].map((i) => <meshStandardMaterial key={i} attach={`material-${i}`} color={col} emissive={em} emissiveIntensity={glow ? 0.35 : 0} />)}
      <meshStandardMaterial attach="material-4" map={map} emissive={em} emissiveIntensity={glow ? 0.25 : 0} />
      <meshStandardMaterial attach="material-5" color={col} />
    </mesh>
  );
}

// ---------------------------------------------------------------- caméra pilotée
export const VUES = {
  face: { label: "Vue d'ensemble", pos: [0.3, 1.15, 3.7], target: [0.22, 1.0, 0] },
  client: { label: "Regard d'un adulte (1,65 m)", pos: [0, 1.65, 2.2], target: [0, 1.4, 0] },
  enfant: { label: "Regard d'un enfant (1,10 m)", pos: [0, 1.1, 2.2], target: [0, 1.0, 0] },
  cote: { label: "De côté", pos: [2.4, 1.3, 2.1], target: [0, 1.0, 0] },
};
function CameraRig({ vue, controls }) {
  const { camera } = useThree();
  const anim = useRef(null);
  useEffect(() => { if (vue && VUES[vue.id]) anim.current = { ...VUES[vue.id], k: 0 }; }, [vue]);
  useFrame(() => {
    const a = anim.current;
    if (!a || !controls.current) return;
    camera.position.lerp(new THREE.Vector3(...a.pos), 0.12);
    controls.current.target.lerp(new THREE.Vector3(...a.target), 0.12);
    controls.current.update();
    if (++a.k > 60) anim.current = null;
  });
  return null;
}

function DragPlane({ dragging, onMove, onUp }) {
  if (!dragging) return null;
  return (
    <mesh position={[0, 1, D / 2]} onPointerMove={(e) => onMove(e.point.y)} onPointerUp={onUp}>
      <planeGeometry args={[8, 6]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

// ---------------------------------------------------------------- scène
export default function Scene3D({ st, showZones, vue, henry, onShelfMove, onShelfClick, onProductClick, selectedProduct, dayAnim }) {
  const controls = useRef();
  const [drag, setDrag] = useState(null);
  const g = gaps(st.shelves);
  const anomalies = st.step === 5 && !st.done[5] && !dayAnim;
  const showProducts = st.step >= 3;
  const locked = !!st.done[st.step];
  const endDrag = () => { setDrag(null); if (controls.current) controls.current.enabled = true; };
  useEffect(() => { window.addEventListener("pointerup", endDrag); return () => window.removeEventListener("pointerup", endDrag); }, []);

  const items = [], tags = [];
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
      const clickable = st.step === 5 && !locked ? (e) => { e.stopPropagation(); onProductClick(p.id); } : undefined;
      for (let i = 0; i < n; i++) {
        if (anomalies && p.id === "sac" && i === n - 1) continue;
        items.push(<Facing key={`${p.id}-${i}-${sh.id}`} p={p} x={start + (i + 0.5) * (p.l / 100)} y={sh.h / 100} back={i < back}
          onClick={clickable} glow={selectedProduct === p.id && st.step === 5} />);
      }
      if (anomalies && n === 0) {
        items.push(
          <group key="vide" onClick={(e) => { e.stopPropagation(); if (!locked) onProductClick(p.id); }}>
            <Label text={["RAYON VIDE"]} position={[start + width / 2, sh.h / 100 + 0.07, 0.1]} size={[Math.max(0.2, width), 0.08]}
              opts={{ bg: "#ffffff", fg: "#c0392b", w: 512, h: 128, size: 56, border: "#c0392b" }} />
          </group>);
      }
      if (st.step >= 4 && st.ilv[p.id]) {
        const wrong = anomalies && p.id === "gourde";
        const price = wrong ? CONSTATS.gourde.etiquette : p.pvTTC;
        tags.push(<Label key={`t-${p.id}`} text={`${price.toFixed(2).replace(".", ",")} €`} position={[start + width / 2, sh.h / 100 - 0.032, D / 2 + 0.004]}
          size={[0.11, 0.04]} opts={{ bg: wrong ? "#ffd6d6" : "#fff2cc", fg: wrong ? "#c00000" : "#1f2d27", w: 256, h: 92, size: 52, border: wrong ? "#c00000" : "#d9a400" }} />);
      }
      cursor[sh.id] = start + width + 0.004;
    });
    if (anomalies) {
      const haut = g[g.length - 1];
      const sac = PRODUITS.find((p) => p.id === "sac");
      if (haut) items.push(<Facing key="sac-deplace" p={sac} x={W / 2 - 0.16} y={haut.h / 100}
        onClick={!locked ? (e) => { e.stopPropagation(); onProductClick("sac"); } : undefined} glow={selectedProduct === "sac"} />);
    }
  }

  const canDrag = st.step === 1 && !locked;
  const canPlace = st.step === 3 && !locked && !!selectedProduct;

  return (
    <Canvas camera={{ position: VUES.face.pos, fov: 45 }} dpr={[1, 2]} gl={{ preserveDrawingBuffer: true }}>
      <color attach="background" args={["#e9eeec"]} />
      <fog attach="fog" args={["#e9eeec", 6, 12]} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[2, 4, 3]} intensity={1.1} />
      <directionalLight position={[-3, 2, 2]} intensity={0.35} />
      <Magasin />
      <Frame showZones={showZones} />
      {g.map((s) => (
        <Shelf key={s.id} s={s} interactive={canDrag && s.id !== 1} highlight={drag === s.id} selectable={canPlace}
          onDown={(id) => { setDrag(id); if (controls.current) controls.current.enabled = false; }}
          onClick={(id) => onShelfClick(id)} />
      ))}
      <DragPlane dragging={drag !== null} onMove={(y) => onShelfMove(drag, Math.round((y * 100) / 5) * 5)} onUp={endDrag} />
      {items}
      {tags}
      {st.step >= 4 && st.plv === "chapeau" && (
        <Label text={["SPÉCIAL", "RENTRÉE"]} position={[0, 1.86, -D / 2 + 0.03]} size={[0.6, 0.2]} opts={{ bg: "#c0392b", fg: "#ffffff", w: 512, h: 170, size: 60 }} />
      )}
      {st.step >= 4 && st.plv === "mains" && (
        <Label text={["SPÉCIAL", "RENTRÉE"]} position={[0, 1.3, D / 2 + 0.05]} size={[0.5, 0.2]} opts={{ bg: "#c0392b", fg: "#ffffff", w: 512, h: 200, size: 60 }} />
      )}
      {st.step >= 4 && st.plv === "sol" && (
        <Label text={["SPÉCIAL", "RENTRÉE"]} position={[0, 0.45, D / 2 + 0.25]} size={[0.4, 0.9]} opts={{ bg: "#c0392b", fg: "#ffffff", w: 256, h: 576, size: 44 }} />
      )}
      <Henry3D mood={henry.mood} say={henry.say} />
      <Clients active={dayAnim} />
      <CameraRig vue={vue} controls={controls} />
      <OrbitControls ref={controls} makeDefault target={VUES.face.target} minDistance={0.9} maxDistance={5} minPolarAngle={0.5} maxPolarAngle={1.65} minAzimuthAngle={-1.1} maxAzimuthAngle={1.1} />
    </Canvas>
  );
}

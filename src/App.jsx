import { useEffect, useMemo, useRef, useState, lazy, Suspense } from "react";
import Henry from "./Henry.jsx";
import { MAGASIN, MEUBLE, PRODUITS, prod, zoneOf, zoneLabel, MODES, JUSTIFS, PLV_OPTIONS, ANOMALIES, ACTIONS, CONSTATS, VENTES, ETAPES } from "./data.js";
import { CHECKS, gaps, shelfWidths, fr, cm, step6Expected, COLS6 } from "./logic.js";

const Scene3D = lazy(() => import("./Scene3D.jsx"));
const KEY = "simulateur-rayon-v1";
const PROF = new URLSearchParams(window.location.search).has("prof");

const INITIAL = {
  name: "", classe: "", started: false, step: 1, maxStep: 1,
  attempts: {}, firstTry: {}, done: {},
  shelves: [{ id: 1, h: MEUBLE.socle }], nextId: 2,
  s1: { ls: "", ld: "" }, s2: { mode: "", just: [] },
  placement: {}, facings: Object.fromEntries(PRODUITS.map((p) => [p.id, 1])), plv: "", ilv: {},
  s5: {}, s6: { totaux: {}, rows: {} }, s7: "",
  insp: {}, dayDone: false, son: true,
};

const VUES = [["face", "Vue d'ensemble"], ["client", "Regard d'un adulte"], ["enfant", "Regard d'un enfant"], ["cote", "De côté"]];

// Étoiles : 3 si validé du premier coup, 2 au deuxième essai, 1 ensuite.
function etoiles(st, n) {
  if (!st.done[n]) return 0;
  const a = st.attempts[n] || 1;
  return a === 1 ? 3 : a === 2 ? 2 : 1;
}

// Petits sons générés (pas de fichier audio).
let actx;
function bip(kind) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = kind === "ok" ? [523, 659, 784, 1047] : kind === "err" ? [330, 247] : kind === "pose" ? [660] : [880, 990];
    const t0 = actx.currentTime;
    notes.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = kind === "err" ? "square" : "triangle";
      o.frequency.value = f;
      const t = t0 + i * 0.11;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(kind === "err" ? 0.05 : 0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(actx.destination);
      o.start(t); o.stop(t + 0.25);
    });
  } catch { /* son indisponible */ }
}

function Confettis() {
  const bits = useMemo(() => Array.from({ length: 70 }, (_, i) => ({
    left: Math.random() * 100, delay: Math.random() * 0.5, dur: 1.6 + Math.random() * 1.2,
    color: ["#1b5e45", "#048785", "#f1c40f", "#e67e22", "#c0392b", "#8e44ad"][i % 6], rot: Math.random() * 360,
  })), []);
  return (
    <div className="confettis" aria-hidden>
      {bits.map((b, i) => <i key={i} style={{ left: `${b.left}%`, background: b.color, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, transform: `rotate(${b.rot}deg)` }} />)}
    </div>
  );
}

// La journée passe : horloge de 9 h à 19 h pendant que des clients passent devant le meuble.
function Journee({ onFin }) {
  const [h, setH] = useState(9);
  useEffect(() => {
    const id = setInterval(() => setH((x) => x + 0.25), 150);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { if (h >= 19) onFin(); }, [h]);
  const hh = Math.floor(Math.min(h, 19)), mm = Math.round((Math.min(h, 19) - hh) * 60);
  return (
    <div className="journee">
      <div className="horloge">{hh} h {String(mm).padStart(2, "0")}</div>
      <div className="journee-txt">La journée passe… les clients se servent dans le rayon.</div>
      <div className="journee-bar"><span style={{ width: `${((Math.min(h, 19) - 9) / 10) * 100}%` }} /></div>
      <button className="btn tiny" onClick={onFin}>Passer</button>
    </div>
  );
}

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); return s ? { ...INITIAL, ...s } : INITIAL; } catch { return INITIAL; }
}

// Textes d'Henry pour chaque étape.
const INTRO = {
  1: "On prépare la tête de gondole « Spécial rentrée ». Le meuble est vide : il ne reste que le socle. Ajoute des tablettes, puis fais-les glisser directement dans le meuble (ou règle-les avec + et −) pour que chaque produit ait une place adaptée. Calcule ensuite les linéaires.",
  2: "Avant de remplir le meuble, choisis le mode d'implantation et justifie ton choix.",
  3: "Place chaque produit sur une tablette : clique sur un produit dans la liste, puis clique sur la tablette dans le meuble (ou choisis-la dans la liste). Pense au rôle de chaque produit et à sa hauteur.",
  4: "Règle le nombre de facings, installe la PLV et pose une étiquette prix sous chaque produit.",
  5: "La journée est passée, les clients ont touché au rayon. Clique sur chaque produit dans le meuble pour l'inspecter, relève l'anomalie et choisis l'action. Utilise aussi les vues « regard d'un adulte » et « regard d'un enfant ».",
  6: "Voici les résultats de la tête de gondole sur deux semaines, avec le plan validé par le siège. Calcule les indicateurs et décide de la place de chaque produit.",
  7: "Dernière étape : fais le point sur ton travail.",
};
const BRAVO = {
  1: "Le meuble est prêt : il y a une tablette pour chaque niveau utile, et tes linéaires sont justes.",
  2: "Bon choix. Sur un meuble de 1,20 m, l'horizontale permet de mettre chaque famille au niveau qui lui convient.",
  3: "Chaque produit est à sa place : la nouveauté au niveau des yeux, les promotions à portée de main, les produits lourds en bas.",
  4: "Le rayon est plein, le produit vedette ressort et chaque prix est affiché. Le client peut choisir seul.",
  5: "Rayon remis en état marchand. Pense toujours à recontrôler après tes corrections.",
  6: "Tes calculs sont justes. La gourde et les chaussettes gagnent de la place, le cartable en perd. La somme des linéaires optimums reste égale à 3,60 mld.",
  7: "Bravo, tu as terminé ! Imprime ta fiche de bilan pour ton professeur.",
};

export default function App() {
  const [st, setSt] = useState(load);
  const [msg, setMsg] = useState(null); // { ok, errs }
  const [zones, setZones] = useState(true);
  const [scan, setScan] = useState({});
  const [vue, setVue] = useState({ id: "face", k: 0 });
  const [sel, setSel] = useState(null);
  const [confetti, setConfetti] = useState(0);
  const panelRef = useRef();
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} }, [st]);
  useEffect(() => { setSel(null); }, [st.step]);
  const son = (k) => { if (st.son) bip(k); };
  const dayAnim = st.step === 5 && !st.dayDone && !st.done[5];
  const total = ETAPES.reduce((a, e) => a + etoiles(st, e.n), 0);
  const henry3d = dayAnim ? { mood: "neutre", say: "On regarde ce que les clients font du rayon…" }
    : msg?.ok ? { mood: "content", say: "Bravo !" }
    : msg ? { mood: "pensif", say: "Hmm… regarde mes remarques." }
    : { mood: "neutre", say: null };

  // Actions directes dans la 3D
  const onShelfMove = (id, h) => {
    if (id == null) return;
    const v = Math.max(15, Math.min(185, h));
    up((s) => (s.shelves.find((x) => x.id === id)?.h === v ? {} : { shelves: s.shelves.map((x) => (x.id === id ? { ...x, h: v } : x)) }));
  };
  const onShelfClick = (shelfId) => {
    if (!sel) return;
    son("pose");
    up((s) => ({ placement: { ...s.placement, [sel]: shelfId } }));
    const next = PRODUITS.find((p) => p.id !== sel && st.placement[p.id] == null);
    setSel(next ? next.id : null);
  };
  const onProductClick = (id) => {
    setSel(id);
    up((s) => ({ insp: { ...s.insp, [id]: true } }));
    son("clic");
    setTimeout(() => document.getElementById(`insp-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };
  const up = (patch) => setSt((s) => ({ ...s, ...(typeof patch === "function" ? patch(s) : patch) }));
  const readOnly = !!st.done[st.step];

  function valider() {
    const n = st.step;
    const errs = CHECKS[n](st);
    const attempts = (st.attempts[n] || 0) + 1;
    if (errs.length === 0) {
      up((s) => ({ attempts: { ...s.attempts, [n]: attempts }, done: { ...s.done, [n]: true }, firstTry: { ...s.firstTry, [n]: attempts === 1 } }));
      setMsg({ ok: true });
      setConfetti((c) => c + 1);
      son("ok");
    } else {
      up((s) => ({ attempts: { ...s.attempts, [n]: attempts } }));
      setMsg({ ok: false, errs });
      son("err");
    }
    panelRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }
  function suivant() {
    const n = Math.min(7, st.step + 1);
    up((s) => ({ step: n, maxStep: Math.max(s.maxStep, n) }));
    setMsg(null);
  }
  function goto(n) { if (n <= st.maxStep) { up({ step: n }); setMsg(null); } }
  function reset() { if (confirm("Tout effacer et recommencer depuis le début ?")) { setSt(INITIAL); setMsg(null); setScan({}); } }

  if (!st.started) return <Accueil st={st} up={up} />;

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <div className="brand-kicker">Bac Pro MCV · Dossier 8 · {MAGASIN}</div>
          <div className="brand-title">Simulateur : implanter une tête de gondole</div>
        </div>
        <nav className="steps">
          {ETAPES.map((e) => (
            <button key={e.n} className={`step-pill ${st.step === e.n ? "current" : ""} ${st.done[e.n] ? "done" : ""}`} disabled={e.n > st.maxStep} onClick={() => goto(e.n)} title={e.titre}>
              <span>{st.done[e.n] ? "✓" : e.n}</span>
              {st.done[e.n] && <small className="pill-stars">{"★".repeat(etoiles(st, e.n))}</small>}
            </button>
          ))}
        </nav>
        <div className="score" title="Étoiles gagnées : 3 du premier coup, 2 au deuxième essai, 1 ensuite">★ {total} / 21</div>
        <button className="btn-son" onClick={() => up({ son: !st.son })} title={st.son ? "Couper le son" : "Activer le son"}>{st.son ? "🔊" : "🔇"}</button>
        <div className="who">{st.name} {st.classe && `· ${st.classe}`}{PROF && <span className="prof-badge">MODE PROF</span>}</div>
      </header>

      <main className="main">
        <section className="view">
          <Suspense fallback={<div className="loading">Chargement de la vue 3D…</div>}>
            <Scene3D st={st} showZones={zones} vue={vue} henry={henry3d} dayAnim={dayAnim}
              onShelfMove={onShelfMove} onShelfClick={onShelfClick} onProductClick={onProductClick} selectedProduct={sel} />
          </Suspense>
          {zones && (
            <div className="legend">
              {[["chapeau", "Chapeau", "> 1,60 m"], ["yeux", "Yeux", "1,40 – 1,60 m"], ["mains", "Mains", "1,20 – 1,40 m"], ["bas", "Sol", "< 1,20 m"]].map(([id, l, h]) => (
                <div key={id}><span className={`zone z-${id}`}>{l}</span> {h}</div>
              ))}
              <div className="small muted">Super-niveau : yeux + mains</div>
            </div>
          )}
          <div className="cams">
            {VUES.map(([id, l]) => <button key={id} className={vue.id === id ? "on" : ""} onClick={() => setVue({ id, k: vue.k + 1 })}>{l}</button>)}
          </div>
          {dayAnim && <Journee onFin={() => up({ dayDone: true })} />}
          {st.step === 3 && !readOnly && sel && <div className="consigne3d">Clique sur une tablette pour poser : <strong>{prod(sel).nom}</strong></div>}
          {st.step === 1 && !readOnly && <div className="consigne3d">Attrape une tablette dans le meuble et fais-la glisser vers le haut ou le bas</div>}
          <div className="view-tools">
            <label><input type="checkbox" checked={zones} onChange={(e) => setZones(e.target.checked)} /> Afficher les niveaux</label>
            <span className="hint">Fais glisser pour tourner autour du meuble · molette pour zoomer</span>
          </div>
        </section>

        <section className="panel" ref={panelRef}>
          <h1 className="panel-title"><span>Étape {st.step}</span> {ETAPES[st.step - 1].titre}</h1>
          {!msg && <Henry mood="neutre"><p>{INTRO[st.step]}</p></Henry>}
          {msg && msg.ok && (
            <Henry mood="content">
              <p><strong>Validé !</strong> <span className="stars-big">{"★".repeat(etoiles(st, st.step))}{"☆".repeat(3 - etoiles(st, st.step))}</span></p>
              <p>{BRAVO[st.step]}</p>
              {st.step < 7 && <button className="btn primary" onClick={suivant}>Étape suivante →</button>}
            </Henry>
          )}
          {msg && !msg.ok && (
            <Henry mood="pensif">
              <p><strong>Pas encore.</strong> Voici ce que je vois :</p>
              <ul className="errs">{msg.errs.slice(0, 4).map((e, i) => <li key={i}>{e}</li>)}</ul>
              {msg.errs.length > 4 && <p className="small">… et {msg.errs.length - 4} autre(s) point(s) à revoir.</p>}
            </Henry>
          )}

          <div className={`step-body ${readOnly ? "locked" : ""}`}>
            {st.step === 1 && <Step1 st={st} up={up} />}
            {st.step === 2 && <Step2 st={st} up={up} />}
            {st.step === 3 && <Step3 st={st} up={up} sel={sel} setSel={setSel} />}
            {st.step === 4 && <Step4 st={st} up={up} />}
            {st.step === 5 && <Step5 st={st} up={up} scan={scan} setScan={(x) => { setScan(x); son("clic"); }} sel={sel} onInspect={onProductClick} />}
            {st.step === 6 && <Step6 st={st} up={up} />}
            {st.step === 7 && <Step7 st={st} up={up} />}
          </div>

          <div className="actions">
            {!readOnly && <button className="btn primary big" onClick={valider}>Valider</button>}
            {readOnly && st.step < 7 && !msg && <button className="btn primary big" onClick={suivant}>Étape suivante →</button>}
            {readOnly && <span className="verdict">{st.firstTry[st.step] ? "Validé du premier coup" : `Validé après ${st.attempts[st.step] - 1} correction(s)`}</span>}
            <button className="btn ghost" onClick={reset}>Recommencer</button>
          </div>
          {PROF && <Corrige st={st} up={up} />}
        </section>
      </main>
      {confetti > 0 && msg?.ok && <Confettis key={confetti} />}
    </div>
  );
}

// ------------------------------------------------------------------ Accueil
function Accueil({ st, up }) {
  return (
    <div className="accueil">
      <div className="accueil-card">
        <div className="brand-kicker">Bac Pro MCV option A · Dossier 8 « Implanter les produits »</div>
        <h1>Simulateur : implanter une tête de gondole</h1>
        <p className="lead">Tu es en PFMP chez <strong>{MAGASIN}</strong>. Pour la rentrée, ton tuteur Henry te confie une tête de gondole vide. Tu vas la préparer, la remplir, la contrôler, puis analyser ses ventes.</p>
        <Henry mood="content"><p>Je n'examine ton travail que lorsque tu cliques sur <strong>« Valider »</strong>. Tant que ce n'est pas juste, je te dis ce qui ne va pas, et tu corriges. Note tes réponses sur ta fiche au fur et à mesure.</p></Henry>
        <div className="form-row">
          <label>Prénom et nom<input value={st.name} onChange={(e) => up({ name: e.target.value })} placeholder="Ex. : Léa Martin" /></label>
          <label>Classe<input value={st.classe} onChange={(e) => up({ classe: e.target.value })} placeholder="Ex. : 1re MCV" /></label>
        </div>
        <button className="btn primary big" disabled={!st.name.trim()} onClick={() => up({ started: true })}>Commencer</button>
        <p className="small muted">L'enseigne et l'adresse du magasin sont réelles. Henry, l'opération « Spécial rentrée » et tous les chiffres sont imaginaires et servent uniquement à l'exercice.</p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Fiche produits
function FicheProduits({ compact }) {
  return (
    <table className="tbl">
      <thead><tr><th>Produit</th><th>Rôle</th><th>Haut.</th><th>Larg.</th>{!compact && <th>Prix</th>}</tr></thead>
      <tbody>
        {PRODUITS.map((p) => (
          <tr key={p.id}>
            <td><span className="dot" style={{ background: p.couleur }} />{p.nom}</td>
            <td>{p.role}</td><td>{p.h} cm</td><td>{p.l} cm</td>{!compact && <td>{fr(p.pvTTC)} €</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ------------------------------------------------------------------ Étape 1
function Step1({ st, up }) {
  const g = gaps(st.shelves);
  const setH = (id, h) => up((s) => ({ shelves: s.shelves.map((x) => (x.id === id ? { ...x, h: Math.max(10, Math.min(185, h)) } : x)) }));
  const add = () => up((s) => {
    const top = Math.max(...s.shelves.map((x) => x.h));
    return { shelves: [...s.shelves, { id: s.nextId, h: Math.min(180, top + 30) }], nextId: s.nextId + 1 };
  });
  const del = (id) => up((s) => ({ shelves: s.shelves.filter((x) => x.id !== id) }));
  return (
    <div>
      <div className="card">
        <h3>Le meuble</h3>
        <p>Tête de gondole de <strong>1,20 m</strong> de large, <strong>2,00 m</strong> de haut et 40 cm de profondeur. Le socle (tablette du bas) est fixé à 0,10 m.</p>
        <h3>Fiche produits</h3>
        <FicheProduits compact />
      </div>
      <div className="card">
        <h3>Tes tablettes <span className="muted small">(de la plus haute à la plus basse)</span></h3>
        <table className="tbl">
          <thead><tr><th>Hauteur</th><th>Niveau</th><th>Hauteur libre au-dessus</th><th></th></tr></thead>
          <tbody>
            {[...g].reverse().map((s) => (
              <tr key={s.id}>
                <td className="nowrap">
                  {s.h === MEUBLE.socle && s.id === 1 ? <strong>{cm(s.h)} (socle)</strong> : (
                    <span className="stepper">
                      <button onClick={() => setH(s.id, s.h - 5)}>−</button>
                      <strong>{cm(s.h)}</strong>
                      <button onClick={() => setH(s.id, s.h + 5)}>+</button>
                    </span>)}
                </td>
                <td><span className={`zone z-${s.zone}`}>{zoneLabel(s.zone)}</span></td>
                <td>{s.gap} cm</td>
                <td>{!(s.id === 1) && <button className="btn tiny ghost" onClick={() => del(s.id)}>Retirer</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <button className="btn" onClick={add} disabled={st.shelves.length >= 6}>+ Ajouter une tablette</button>
      </div>
      <div className="card">
        <h3>Calcule les linéaires</h3>
        <div className="form-row">
          <label>Linéaire au sol (ml)<input inputMode="decimal" value={st.s1.ls} onChange={(e) => up((s) => ({ s1: { ...s.s1, ls: e.target.value } }))} /></label>
          <label>Linéaire développé (mld)<input inputMode="decimal" value={st.s1.ld} onChange={(e) => up((s) => ({ s1: { ...s.s1, ld: e.target.value } }))} /></label>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Étape 2
function Step2({ st, up }) {
  const toggle = (id) => up((s) => ({ s2: { ...s.s2, just: s.s2.just.includes(id) ? s.s2.just.filter((x) => x !== id) : [...s.s2.just, id] } }));
  return (
    <div>
      <div className="card">
        <h3>Mode d'implantation</h3>
        <div className="choices">
          {MODES.map((m) => (
            <label key={m.id} className={`choice ${st.s2.mode === m.id ? "on" : ""}`}>
              <input type="radio" name="mode" checked={st.s2.mode === m.id} onChange={() => up((s) => ({ s2: { ...s.s2, mode: m.id } }))} />
              <strong>{m.label}</strong><span>{m.desc}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="card">
        <h3>Justifie ton choix <span className="muted small">(coche les arguments valables)</span></h3>
        {JUSTIFS.map((j) => (
          <label key={j.id} className="check"><input type="checkbox" checked={st.s2.just.includes(j.id)} onChange={() => toggle(j.id)} /> {j.texte}</label>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Étape 3
function Step3({ st, up, sel, setSel }) {
  const g = gaps(st.shelves);
  return (
    <div className="card">
      <h3>Place chaque produit</h3>
      <div className="chips">
        {PRODUITS.map((p) => {
          const sh = g.find((s) => s.id === st.placement[p.id]);
          return (
            <button key={p.id} className={`chip ${sel === p.id ? "on" : ""} ${sh ? "placed" : ""}`} onClick={() => setSel(sel === p.id ? null : p.id)}>
              <span className="dot" style={{ background: p.couleur }} />{p.court}
              <small>{sh ? cm(sh.h) : "à placer"}</small>
            </button>
          );
        })}
      </div>
      <table className="tbl">
        <thead><tr><th>Produit</th><th>Rôle</th><th>Haut.</th><th>Tablette</th></tr></thead>
        <tbody>
          {PRODUITS.map((p) => (
            <tr key={p.id}>
              <td><span className="dot" style={{ background: p.couleur }} />{p.nom}</td>
              <td>{p.role}</td>
              <td>{p.h} cm</td>
              <td>
                <select value={st.placement[p.id] ?? ""} onChange={(e) => up((s) => ({ placement: { ...s.placement, [p.id]: Number(e.target.value) } }))}>
                  <option value="">— choisir —</option>
                  {[...g].reverse().map((s) => <option key={s.id} value={s.id}>{cm(s.h)} · {zoneLabel(s.zone)} · {s.gap} cm libres</option>)}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ------------------------------------------------------------------ Étape 4
function Step4({ st, up }) {
  const g = gaps(st.shelves);
  const w = shelfWidths(st);
  const setF = (id, n) => up((s) => ({ facings: { ...s.facings, [id]: Math.max(1, Math.min(15, n)) } }));
  return (
    <div>
      <div className="card">
        <h3>Facings</h3>
        <table className="tbl">
          <thead><tr><th>Produit</th><th>Largeur</th><th>Facings</th><th>Place occupée</th></tr></thead>
          <tbody>
            {PRODUITS.map((p) => (
              <tr key={p.id}>
                <td><span className="dot" style={{ background: p.couleur }} />{p.nom}</td>
                <td>{p.l} cm</td>
                <td><span className="stepper"><button onClick={() => setF(p.id, (st.facings[p.id] || 1) - 1)}>−</button><strong>{st.facings[p.id] || 1}</strong><button onClick={() => setF(p.id, (st.facings[p.id] || 1) + 1)}>+</button></span></td>
                <td>{p.l * (st.facings[p.id] || 1)} cm</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="shelf-fill">
          {[...g].reverse().filter((s) => w[s.id]).map((s) => (
            <div key={s.id} className={w[s.id] > 120 ? "over" : ""}>Tablette {cm(s.h)} : <strong>{w[s.id]} cm</strong> / 120 cm</div>
          ))}
        </div>
      </div>
      <div className="card">
        <h3>PLV : où places-tu le kakémono « Spécial rentrée » ?</h3>
        {PLV_OPTIONS.map((o) => (
          <label key={o.id} className="check"><input type="radio" name="plv" checked={st.plv === o.id} onChange={() => up({ plv: o.id })} /> {o.label}</label>
        ))}
      </div>
      <div className="card">
        <h3>ILV : étiquettes prix</h3>
        <div className="tags">
          {PRODUITS.map((p) => (
            <label key={p.id} className={`tag ${st.ilv[p.id] ? "on" : ""}`}>
              <input type="checkbox" checked={!!st.ilv[p.id]} onChange={(e) => up((s) => ({ ilv: { ...s.ilv, [p.id]: e.target.checked } }))} />
              {p.nom} · <strong>{fr(p.pvTTC)} €</strong>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Étape 5
function Step5({ st, up, scan, setScan, sel, onInspect }) {
  const g = gaps(st.shelves);
  const set = (id, k, v) => up((s) => ({ s5: { ...s.s5, [id]: { ...(s.s5[id] || {}), [k]: v } } }));
  const fiche = (p) => {
    const sh = g.find((s) => s.id === st.placement[p.id]);
    const prevu = st.facings[p.id];
    const lines = [`Emplacement prévu : ${sh ? `${cm(sh.h)} (${zoneLabel(sh.zone).toLowerCase()})` : "—"}`];
    if (p.id === "chaussettes") lines.push(`Produits en rayon : 0 sur ${prevu} facings prévus`);
    else if (p.id === "sac") lines.push(`En rayon à son emplacement : ${prevu - 1} sur ${prevu}`);
    else lines.push(`Produits en rayon : ${prevu} sur ${prevu}`);
    if (p.id === "trousse") lines.push(`Faces visibles : ${prevu - CONSTATS.trousse.dos} de face, ${CONSTATS.trousse.dos} présentées de dos`);
    else lines.push("Faces visibles : toutes de face");
    lines.push(`Étiquette prix en rayon : ${fr(p.id === "gourde" ? CONSTATS.gourde.etiquette : p.pvTTC)} €`);
    return lines;
  };
  const haut = g[g.length - 1];
  const inspectee = (p) => (p.id === "sac" && haut ? `Un sac à dos se trouve aussi sur la tablette la plus haute (${cm(haut.h)}, ${zoneLabel(haut.zone).toLowerCase()}).` : null);
  return (
    <div>
      <p className="small muted">Produits inspectés : {PRODUITS.filter((p) => st.insp[p.id]).length} / {PRODUITS.length}</p>
      {PRODUITS.map((p) => (
        <div className={`card insp ${sel === p.id ? "focus" : ""}`} key={p.id} id={`insp-${p.id}`}>
          <h3><span className="dot" style={{ background: p.couleur }} />{p.nom}{st.insp[p.id] && <span className="ok-mark">inspecté</span>}</h3>
          {st.insp[p.id]
            ? <ul className="facts">{fiche(p).map((l, i) => <li key={i}>{l}</li>)}{inspectee(p) && <li>{inspectee(p)}</li>}</ul>
            : <p className="small muted">Clique sur ce produit dans le meuble pour l'inspecter, ou <button className="linkbtn" onClick={() => onInspect(p.id)}>inspecte-le ici</button>.</p>}
          <button className="btn tiny" onClick={() => setScan({ ...scan, [p.id]: true })}>Scanner en caisse</button>
          {scan[p.id] && <span className="scan">Prix en caisse : <strong>{fr(p.id === "gourde" ? CONSTATS.gourde.caisse : p.pvTTC)} €</strong></span>}
          <div className="form-row">
            <label>Anomalie
              <select value={st.s5[p.id]?.anomalie || ""} onChange={(e) => set(p.id, "anomalie", e.target.value)}>
                <option value="">— choisir —</option>
                {ANOMALIES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
            </label>
            <label>Action
              <select value={st.s5[p.id]?.action || ""} onChange={(e) => set(p.id, "action", e.target.value)}>
                <option value="">— choisir —</option>
                {ACTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
            </label>
          </div>
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ Étape 6
function Step6({ st, up }) {
  const setRow = (id, k, v) => up((s) => ({ s6: { ...s.s6, rows: { ...s.s6.rows, [id]: { ...(s.s6.rows[id] || {}), [k]: v } } } }));
  const setTot = (k, v) => up((s) => ({ s6: { ...s.s6, totaux: { ...s.s6.totaux, [k]: v } } }));
  return (
    <div>
      <div className="card">
        <h3>Résultats sur deux semaines</h3>
        <table className="tbl">
          <thead><tr><th>Produit</th><th>LD (mld)</th><th>Qté vendue</th><th>PV HT</th><th>CA HT</th><th>Marge brute</th></tr></thead>
          <tbody>
            {VENTES.map((v) => <tr key={v.id}><td>{prod(v.id).nom}</td><td>{fr(v.ld)}</td><td>{v.qte}</td><td>{fr(prod(v.id).pvHT)} €</td><td>{fr(v.ca)} €</td><td>{fr(v.mb)} €</td></tr>)}
            <tr className="total"><td>Total</td><td>3,60</td><td></td><td></td>
              <td><input className="mini" value={st.s6.totaux.ca || ""} onChange={(e) => setTot("ca", e.target.value)} placeholder="à calculer" /></td>
              <td><input className="mini" value={st.s6.totaux.mb || ""} onChange={(e) => setTot("mb", e.target.value)} placeholder="à calculer" /></td></tr>
          </tbody>
        </table>
        <p className="small">Garde les valeurs exactes dans la calculatrice et arrondis seulement en recopiant : parts au centième, indices au dix-millième, LO au centième.</p>
      </div>
      <div className="card scroll-x">
        <h3>Indices de sensibilité et linéaire optimum</h3>
        <table className="tbl tight">
          <thead><tr><th>Produit</th>{COLS6.map((c) => <th key={c.k}>{c.label}</th>)}<th>Décision</th></tr></thead>
          <tbody>
            {VENTES.map((v) => (
              <tr key={v.id}>
                <td>{prod(v.id).court}</td>
                {COLS6.map((c) => <td key={c.k}><input className="mini" inputMode="decimal" value={st.s6.rows[v.id]?.[c.k] || ""} onChange={(e) => setRow(v.id, c.k, e.target.value)} /></td>)}
                <td>
                  <select value={st.s6.rows[v.id]?.dec || ""} onChange={(e) => setRow(v.id, "dec", e.target.value)}>
                    <option value="">—</option><option value="augmenter">Augmenter</option><option value="garder">Ne pas modifier</option><option value="diminuer">Diminuer</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Étape 7
function Step7({ st, up }) {
  return (
    <div className="print-area">
      <div className="card">
        <h3>Ma fiche de bilan</h3>
        <p><strong>{st.name}</strong> {st.classe && `· ${st.classe}`} · {MAGASIN} · {new Date().toLocaleDateString("fr-FR")}</p>
        <table className="tbl">
          <thead><tr><th>Étape</th><th>Verdict d'Henry</th></tr></thead>
          <tbody>
            {ETAPES.slice(0, 6).map((e) => (
              <tr key={e.n}><td>{e.n}. {e.titre}</td><td>{!st.done[e.n] ? "Non validée" : st.firstTry[e.n] ? "Validé du premier coup" : `Validé après ${st.attempts[e.n] - 1} correction(s)`}</td></tr>
            ))}
          </tbody>
        </table>
        <label className="block">Quelle étape t'a demandé le plus de corrections ? Qu'as-tu compris en la corrigeant ?
          <textarea rows={5} value={st.s7} onChange={(e) => up({ s7: e.target.value })} />
        </label>
      </div>
      {st.done[7] && <button className="btn" onClick={() => window.print()}>Imprimer ma fiche</button>}
    </div>
  );
}

// ------------------------------------------------------------------ Mode prof : corrigé
function Corrige({ st, up }) {
  const E = useMemo(step6Expected, []);
  const fill = () => {
    const n = st.step;
    if (n === 1) up({ shelves: [10, 60, 120, 140, 165].map((h, i) => ({ id: i + 1, h })), nextId: 6, s1: { ls: "1,20", ld: "6,00" } });
    if (n === 2) up({ s2: { mode: "horizontale", just: ["j1", "j2", "j3"] } });
    if (n === 3) {
      const g = gaps(st.shelves);
      const pick = (zone, need) => g.find((s) => s.zone === zone && s.gap >= need)?.id;
      up({ placement: { gourde: pick("yeux", 22), trousse: pick("mains", 15), chaussettes: pick("mains", 15), sac: pick("bas", 45), cartable: g.filter((s) => s.zone === "bas" && s.gap >= 38).slice(-1)[0]?.id } });
    }
    if (n === 4) up({ facings: { gourde: 6, trousse: 2, chaussettes: 3, sac: 2, cartable: 2 }, plv: "chapeau", ilv: Object.fromEntries(PRODUITS.map((p) => [p.id, true])) });
    if (n === 5) up({ dayDone: true, insp: Object.fromEntries(PRODUITS.map((p) => [p.id, true])), s5: Object.fromEntries(PRODUITS.map((p) => [p.id, { anomalie: CONSTATS[p.id].anomalie, action: CONSTATS[p.id].action }])) });
    if (n === 6) up({ s6: { totaux: { ca: fr(E.T.ca), mb: fr(E.T.mb) }, rows: Object.fromEntries(VENTES.map((v) => [v.id, { ...Object.fromEntries(COLS6.map((c) => [c.k, fr(E.rows[v.id][c.k], c.dec)])), dec: E.rows[v.id].dec }])) } });
    if (n === 7) up({ s7: "L'étape 3 m'a demandé le plus de corrections : j'avais placé le sac à dos trop haut. Les produits lourds vont en bas pour la sécurité." });
  };
  return (
    <div className="corrige">
      <h3>Corrigé (mode professeur)</h3>
      {st.step === 1 && <p>Exemple de réglage : tablettes à 0,10 – 0,60 – 1,20 – 1,40 – 1,65 m. Linéaire au sol 1,20 ml ; linéaire développé = 1,20 × nombre de tablettes (6,00 mld pour 5 tablettes).</p>}
      {st.step === 2 && <p>Horizontale. Justifications valables : niveaux adaptés au poids et au rôle des produits ; meuble court vu d'un coup d'œil ; effet de masse au super-niveau.</p>}
      {st.step === 3 && <p>Gourde → niveau des yeux · trousse et chaussettes → niveau des mains · sac à dos et cartable → sous 1,20 m (tablettes avec assez de hauteur libre : 45 cm et 38 cm).</p>}
      {st.step === 4 && <p>Au moins 2 facings par produit, la gourde en tête (au moins 4, plus que les autres), aucune tablette au-delà de 120 cm. PLV en haut du meuble. Une étiquette sous chaque produit.</p>}
      {st.step === 5 && <p>Gourde : prix incohérent (11,99 € en rayon, 9,99 € en caisse). Trousse : 2 produits de dos. Chaussettes : rupture. Sac à dos : un produit au mauvais niveau. Cartable : aucune anomalie.</p>}
      {st.step === 6 && (
        <table className="tbl tight">
          <thead><tr><th>Produit</th>{COLS6.map((c) => <th key={c.k}>{c.label}</th>)}<th>Décision</th></tr></thead>
          <tbody>{VENTES.map((v) => <tr key={v.id}><td>{prod(v.id).court}</td>{COLS6.map((c) => <td key={c.k}>{fr(E.rows[v.id][c.k], c.dec)}</td>)}<td>{E.rows[v.id].dec}</td></tr>)}</tbody>
          <tfoot><tr><td colSpan={9}>Totaux : CA {fr(E.T.ca)} € · MB {fr(E.T.mb)} € · LD 3,60 mld</td></tr></tfoot>
        </table>
      )}
      {st.step === 7 && <p>Réponse personnelle : une erreur précise et la règle retrouvée.</p>}
      {!st.done[st.step] && <button className="btn tiny" onClick={fill}>Remplir la bonne réponse</button>}
    </div>
  );
}

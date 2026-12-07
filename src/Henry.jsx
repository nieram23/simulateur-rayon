// Henry, le tuteur : avatar dessiné en SVG + bulle de dialogue.
export function HenryAvatar({ mood = "neutre", size = 86 }) {
  const mouth = mood === "content" ? "M 36 58 Q 44 66 52 58" : mood === "pensif" ? "M 37 61 L 51 59" : "M 37 60 Q 44 63 51 60";
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 88 101" aria-label="Henry, ton tuteur">
      <rect x="10" y="66" width="68" height="40" rx="18" fill="#1b5e45" />
      <rect x="30" y="66" width="28" height="35" fill="#e8f3ee" />
      <rect x="35" y="72" width="18" height="9" rx="2" fill="#fff" stroke="#1b5e45" strokeWidth="1.2" />
      <text x="44" y="79" fontSize="6.5" textAnchor="middle" fill="#1b5e45" fontFamily="Arial" fontWeight="bold">HENRY</text>
      <rect x="38" y="58" width="12" height="10" fill="#e8c4a4" />
      <ellipse cx="44" cy="42" rx="21" ry="23" fill="#f1d1b3" />
      <path d="M 22 36 Q 24 16 44 16 Q 64 16 66 36 Q 60 26 44 27 Q 30 27 22 36 Z" fill="#5b3a29" />
      <ellipse cx="36" cy="43" rx="2.6" ry={mood === "content" ? 1.6 : 2.8} fill="#2b2b2b" />
      <ellipse cx="52" cy="43" rx="2.6" ry={mood === "content" ? 1.6 : 2.8} fill="#2b2b2b" />
      <path d="M 31 36 L 40 35" stroke="#5b3a29" strokeWidth="2" strokeLinecap="round" />
      <path d="M 48 35 L 57 36" stroke="#5b3a29" strokeWidth="2" strokeLinecap="round" />
      <path d={mouth} stroke="#7a3b2e" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export default function Henry({ mood, children, title = "Henry · responsable du rayon Rentrée" }) {
  return (
    <div className={`henry henry-${mood}`}>
      <HenryAvatar mood={mood} />
      <div className="bubble">
        <div className="bubble-title">{title}</div>
        {children}
      </div>
    </div>
  );
}

// Faint circuit traces behind the homepage heading, with a pulse of light that runs along some of them now and then.
const LINES = [
  "M0 90H170L220 140H330", "M0 250H90L150 310V420", "M60 0V60L120 120V200H250",
  "M1200 70H1030L980 120H860", "M1200 300H1110L1040 230H930V170", "M1120 520V420L1060 360H900",
  "M0 470H200L260 410H420", "M430 0V40L480 90H590", "M760 520V470L710 420H610",
];
const NODES = [[330, 140], [150, 420], [250, 200], [860, 120], [930, 170], [900, 360], [420, 410], [590, 90], [610, 420]];
const PULSES = [0, 3, 6, 4, 1];

export default function Circuit() {
  return (
    <svg aria-hidden viewBox="0 0 1200 520" preserveAspectRatio="xMidYMid slice" className="circuit pointer-events-none absolute inset-0 size-full" fill="none">
      {LINES.map((d) => <path key={d} d={d} stroke="#34d399" strokeOpacity="0.16" strokeWidth="1.5" />)}
      {NODES.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3.5" fill="#07130f" stroke="#34d399" strokeOpacity="0.4" strokeWidth="1.5" />)}
      {PULSES.map((line, i) => (
        <path key={line} d={LINES[line]} pathLength="100" className="pulse" style={{ animationDelay: `${i * 1.3 + 0.5}s` }}
          stroke={i % 2 ? "#c9a646" : "#6ee7b7"} strokeWidth="2.5" strokeLinecap="round" />
      ))}
    </svg>
  );
}

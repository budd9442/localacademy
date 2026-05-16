interface ProgressRingProps {
  pct: number
  size?: number
  strokeWidth?: number
  color?: string
}

export function ProgressRing({ pct, size = 48, strokeWidth = 3, color = 'var(--accent)' }: ProgressRingProps) {
  const r = (size - strokeWidth * 2) / 2
  const circ = 2 * Math.PI * r
  const dash = circ * (1 - pct / 100)

  return (
    <svg width={size} height={size} className="progress-ring-svg" style={{ flexShrink: 0 }}>
      {/* Background track */}
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none"
        stroke="var(--bg-input)"
        strokeWidth={strokeWidth}
      />
      {/* Progress fill */}
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none"
        stroke={pct === 100 ? 'var(--green)' : color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={dash}
      />
      {/* Label */}
      <text
        x={size / 2} y={size / 2 + 1}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={size < 44 ? 9 : 11}
        fontWeight={700}
        fill={pct === 100 ? 'var(--green)' : color}
        fontFamily="var(--font-sans)"
      >
        {pct}%
      </text>
    </svg>
  )
}

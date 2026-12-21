export default function AdminBarChart({ items = [] }) {
  const sample = items.slice(0, 6);
  if (!sample.length) {
    return (
      <p className="text-muted" style={{ padding: '2rem 0', textAlign: 'center' }}>
        No campus metrics available yet.
      </p>
    );
  }

  const maxVal = Math.max(10, ...sample.map((x) => x.value));
  const niceMax = Math.ceil(maxVal / 10) * 10;
  const w = 640;
  const h = 230;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const slotW = plotW / sample.length;
  const barW = Math.min(44, slotW * 0.48);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: Math.round(niceMax * t),
    y: padT + plotH - t * plotH,
  }));

  return (
    <div className="dash-chart-box">
      <svg viewBox={`0 0 ${w} ${h}`} className="dash-chart-svg" role="img" aria-label="Campus registration volume by category">
        {yTicks.map((tk) => (
          <g key={tk.val}>
            <line
              x1={padL}
              y1={tk.y.toFixed(1)}
              x2={w - padR}
              y2={tk.y.toFixed(1)}
              stroke="currentColor"
              strokeOpacity="0.08"
              strokeDasharray="3 4"
            />
            <text
              x={padL - 10}
              y={(tk.y + 4).toFixed(1)}
              textAnchor="end"
              fill="currentColor"
              fillOpacity="0.55"
              fontSize="11"
              fontFamily="var(--font-sans)"
            >
              {tk.val}
            </text>
          </g>
        ))}
        {sample.map((item, i) => {
          const barH = Math.max(6, (item.value / niceMax) * plotH);
          const x = padL + i * slotW + (slotW - barW) / 2;
          const y = padT + plotH - barH;
          const cx = x + barW / 2;
          return (
            <g key={item.label}>
              <rect x={x.toFixed(1)} y={y.toFixed(1)} width={barW.toFixed(1)} height={barH.toFixed(1)} rx="5" fill="var(--gold)">
                <title>{`${item.label}: ${item.value}`}</title>
              </rect>
              <text
                x={cx.toFixed(1)}
                y={h - 10}
                textAnchor="middle"
                fill="currentColor"
                fillOpacity="0.65"
                fontSize="11"
              >
                {item.label.slice(0, 12)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}


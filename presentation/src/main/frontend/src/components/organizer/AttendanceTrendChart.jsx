export default function AttendanceTrendChart({ events = [] }) {
  const sample = events.slice(0, 6);
  if (!sample.length) {
    return (
      <p className="text-muted" style={{ padding: '2rem 0', textAlign: 'center', fontSize: '0.9375rem' }}>
        Submit an event proposal to visualize registration trends across your sessions.
      </p>
    );
  }

  const vals = sample.map((e) => Math.max(0, Number(e.registeredCount) || 0));
  const maxVal = Math.max(20, ...vals);
  const niceMax = Math.ceil(maxVal / 20) * 20;
  const w = 640;
  const h = 230;
  const padL = 50;
  const padR = 24;
  const padT = 18;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const stepX = sample.length > 1 ? plotW / (sample.length - 1) : 0;

  const pts = sample.map((e, i) => {
    const x = sample.length > 1 ? padL + i * stepX : padL + plotW / 2;
    const y = padT + plotH - (vals[i] / niceMax) * plotH;
    const words = (e.title || '').split(/\s+/).filter(Boolean);
    const shortLabel = words.slice(0, 2).join(' ');
    return {
      id: e.id,
      x,
      y,
      val: vals[i],
      fullTitle: e.title || '',
      label: shortLabel.length > 13 ? `${shortLabel.slice(0, 12)}…` : shortLabel,
    };
  });

  let linePath = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i += 1) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const cx = ((prev.x + curr.x) / 2).toFixed(1);
    linePath += ` C ${cx} ${prev.y.toFixed(1)}, ${cx} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: Math.round(niceMax * t),
    y: padT + plotH - t * plotH,
  }));

  return (
    <div className="dash-chart-box">
      <svg viewBox={`0 0 ${w} ${h}`} className="dash-chart-svg" role="img" aria-label="Event registration volume chart">
        <defs>
          <linearGradient id="ehAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--gold)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--gold)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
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
        {pts.length > 1 ? <path d={areaPath} fill="url(#ehAreaGrad)" /> : null}
        {pts.length > 1 ? (
          <path d={linePath} fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" />
        ) : null}
        {pts.map((p, idx) => {
          const anchor =
            pts.length > 1 && idx === 0
              ? 'start'
              : pts.length > 1 && idx === pts.length - 1
                ? 'end'
                : 'middle';
          return (
            <g key={p.id || idx}>
              <circle cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r="4" fill="var(--gold)" stroke="var(--card)" strokeWidth="2">
                <title>{`${p.fullTitle}: ${p.val} registrations`}</title>
              </circle>
              <text
                x={p.x.toFixed(1)}
                y={h - 10}
                textAnchor={anchor}
                fill="currentColor"
                fillOpacity="0.65"
                fontSize="11"
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}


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
  const peakVal = Math.max(...vals);
  const w = 640;
  const h = 240;
  const padL = 46;
  const padR = 16;
  const padT = 28;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const slotW = plotW / sample.length;
  const barW = Math.min(48, Math.max(24, slotW * 0.52));

  const bars = sample.map((e, i) => {
    const val = vals[i];
    const words = (e.title || '').split(/\s+/).filter(Boolean);
    const shortLabel = words.slice(0, 2).join(' ');
    return {
      id: e.id,
      val,
      fullTitle: e.title || '',
      label: shortLabel.length > 13 ? `${shortLabel.slice(0, 12)}…` : shortLabel,
    };
  });

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: Math.round(niceMax * t),
    y: padT + plotH - t * plotH,
  }));

  return (
    <div className="dash-chart-box">
      <svg viewBox={`0 0 ${w} ${h}`} className="dash-chart-svg" role="img" aria-label="Event registration volume chart">
        <defs>
          <linearGradient id="dbuOrgBarDeep" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#093B66" />
            <stop offset="100%" stopColor="#146FA8" />
          </linearGradient>
          <linearGradient id="dbuOrgBarBright" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1A82C4" />
            <stop offset="100%" stopColor="#65B8EA" />
          </linearGradient>
          <pattern
            id="dbuOrgBarHatch"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(38)"
          >
            <rect width="8" height="8" fill="#EEF4FA" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="#9DBAD6" strokeWidth="3" />
          </pattern>
        </defs>
        {yTicks.map((tk) => (
          <g key={tk.val}>
            <line
              x1={padL}
              y1={tk.y.toFixed(1)}
              x2={w - padR}
              y2={tk.y.toFixed(1)}
              stroke="#0F172A"
              strokeOpacity="0.07"
              strokeDasharray="3 5"
            />
            <text
              x={padL - 10}
              y={(tk.y + 4).toFixed(1)}
              textAnchor="end"
              fill="#64748B"
              fontSize="11"
              fontFamily="var(--font-sans)"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {tk.val}
            </text>
          </g>
        ))}
        {bars.map((bar, idx) => {
          const barH = Math.max(barW * 0.85, (bar.val / niceMax) * plotH);
          const clampedH = Math.min(plotH, barH);
          const x = padL + idx * slotW + (slotW - barW) / 2;
          const y = padT + plotH - clampedH;
          const cx = x + barW / 2;
          const isPeak = bar.val === peakVal && peakVal > 0;
          const fillId = isPeak
            ? 'url(#dbuOrgBarDeep)'
            : idx % 2 === 1
              ? 'url(#dbuOrgBarBright)'
              : 'url(#dbuOrgBarHatch)';
          const rx = (barW / 2).toFixed(1);
          return (
            <g key={bar.id || idx} className="dash-bar-group">
              <rect
                x={x.toFixed(1)}
                y={y.toFixed(1)}
                width={barW.toFixed(1)}
                height={clampedH.toFixed(1)}
                rx={rx}
                ry={rx}
                fill={fillId}
              >
                <title>{`${bar.fullTitle}: ${bar.val} registrations`}</title>
              </rect>
              {isPeak ? (
                <g>
                  <rect
                    x={(cx - 18).toFixed(1)}
                    y={(y - 22).toFixed(1)}
                    width="36"
                    height="17"
                    rx="8.5"
                    fill="#EAF3FB"
                    stroke="#C5DDF2"
                    strokeWidth="1"
                  />
                  <text
                    x={cx.toFixed(1)}
                    y={(y - 10).toFixed(1)}
                    textAnchor="middle"
                    fill="#0B4A7C"
                    fontSize="10"
                    fontWeight="700"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {bar.val}
                  </text>
                </g>
              ) : null}
              <text
                x={cx.toFixed(1)}
                y={h - 10}
                textAnchor="middle"
                fill={isPeak ? '#0B4A7C' : '#64748B'}
                fontWeight={isPeak ? '700' : '500'}
                fontSize="11"
              >
                {bar.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}


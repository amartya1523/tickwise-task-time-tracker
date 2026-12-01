import { useEffect, useRef, useState } from 'react';
import { duration, prettyDay } from '../utils/format.js';

/** Bar chart of hours tracked over the last 7 days (plain SVG, no chart lib). */
export default function WeeklyChart({ days, selected, onSelect }) {
  const wrapRef = useRef(null);
  // Draw at the real pixel width so text and bars keep their size on any screen.
  const [W, setW] = useState(560);
  useEffect(() => {
    const el = wrapRef.current;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const max = Math.max(3600, ...days.map((d) => d.seconds));
  // Round the axis up to a whole hour so gridlines read cleanly.
  const maxHours = Math.ceil(max / 3600);
  const H = 200;
  const padL = 34;
  const padB = 26;
  const plotW = W - padL;
  const plotH = H - padB - 8;
  const slot = plotW / days.length;
  const barW = Math.min(36, slot * 0.55);
  const ticks = maxHours <= 4 ? maxHours : 4;

  return (
    <div ref={wrapRef} className="chart-wrap">
      <svg className="chart" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Hours tracked per day this week">
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const hours = (maxHours / ticks) * i;
          const y = 8 + plotH - (hours / maxHours) * plotH;
          return (
            <g key={i}>
              <line x1={padL} x2={W} y1={y} y2={y} className="chart-grid" />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="chart-axis">
                {Number.isInteger(hours) ? hours : hours.toFixed(1)}h
              </text>
            </g>
          );
        })}
        {days.map((d, i) => {
          const h = (d.seconds / (maxHours * 3600)) * plotH;
          const x = padL + slot * i + (slot - barW) / 2;
          const isSel = d.date === selected;
          return (
            <g
              key={d.date}
              className={`chart-col ${isSel ? 'selected' : ''}`}
              onClick={() => onSelect?.(d.date)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect?.(d.date)}
              aria-label={`${prettyDay(d.date)}: ${duration(d.seconds)}, ${d.completed} completed`}
            >
              <rect x={padL + slot * i} y={0} width={slot} height={H} fill="transparent" />
              <rect
                x={x}
                y={8 + plotH - Math.max(h, d.seconds ? 2 : 0)}
                width={barW}
                height={Math.max(h, d.seconds ? 2 : 0)}
                rx={4}
                className="chart-bar"
              />
              <title>{`${prettyDay(d.date)} · ${duration(d.seconds)} · ${d.completed} completed`}</title>
              <text x={padL + slot * i + slot / 2} y={H - 8} textAnchor="middle" className="chart-axis">
                {prettyDay(d.date, { weekday: 'short' })}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

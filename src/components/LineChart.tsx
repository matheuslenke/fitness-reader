import { useId, useState } from "react";
import type { PointerEvent } from "react";
import { motion } from "motion/react";
import { formatShortDate } from "../lib/utils";

type Point = { date: string; value: number };

const WIDTH = 340;
const HEIGHT = 150;
const PAD = { top: 26, right: 14, bottom: 24, left: 14 };

/** Uma série no tempo, com os extremos rotulados e o valor exato ao tocar. */
export function LineChart({ points, unit, label }: { points: Point[]; unit: string; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const gradientId = useId();
  if (points.length === 0) return null;

  const times = points.map((point) => new Date(`${point.date}T12:00:00`).getTime());
  const values = points.map((point) => point.value);
  const [minTime, maxTime] = [Math.min(...times), Math.max(...times)];
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const x = (time: number) =>
    maxTime === minTime
      ? WIDTH / 2
      : PAD.left + ((time - minTime) / (maxTime - minTime)) * (WIDTH - PAD.left - PAD.right);
  const y = (value: number) =>
    max === min
      ? HEIGHT / 2
      : HEIGHT - PAD.bottom - ((value - min) / (max - min)) * (HEIGHT - PAD.top - PAD.bottom);
  const coords = points.map((point, index) => ({ x: x(times[index]!), y: y(point.value) }));
  const floor = HEIGHT - PAD.bottom + 6;
  const shown = active ?? points.length - 1;
  const point = points[shown]!;
  const coord = coords[shown]!;

  const handlePointer = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - box.left) / box.width) * WIDTH;
    let nearest = 0;
    coords.forEach((candidate, index) => {
      if (Math.abs(candidate.x - position) < Math.abs(coords[nearest]!.x - position)) nearest = index;
    });
    setActive(nearest);
  };

  return (
    <svg
      className="line-chart"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`${label}: de ${values[0]} ${unit} em ${formatShortDate(points[0]!.date)} a ${values.at(-1)} ${unit} em ${formatShortDate(points.at(-1)!.date)}`}
      onPointerMove={handlePointer}
      onPointerDown={handlePointer}
      onPointerLeave={() => setActive(null)}
    >
      <line className="line-chart__axis" x1={0} x2={WIDTH} y1={HEIGHT - PAD.bottom + 6} y2={HEIGHT - PAD.bottom + 6} />
      {active != null && (
        <line className="line-chart__cursor" x1={coord.x} x2={coord.x} y1={PAD.top - 6} y2={HEIGHT - PAD.bottom + 6} />
      )}
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0.32" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {points.length > 1 && (
        <motion.path
          key={`area-${points.length}`}
          d={`M${coords[0]!.x} ${floor}L${coords.map((c) => `${c.x} ${c.y}`).join("L")}L${coords.at(-1)!.x} ${floor}Z`}
          fill={`url(#${gradientId})`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.35 }}
        />
      )}
      <motion.path
        key={`line-${points.length}`}
        className="line-chart__line"
        d={`M${coords.map((c) => `${c.x} ${c.y}`).join("L")}`}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      />
      <circle className="line-chart__dot" cx={coord.x} cy={coord.y} r={5} />
      <text
        className="line-chart__value"
        x={Math.min(WIDTH - 34, Math.max(34, coord.x))}
        y={Math.max(14, coord.y - 11)}
        textAnchor="middle"
      >
        {String(point.value).replace(".", ",")} {unit}
      </text>
      {active == null ? (
        <>
          {points.length > 1 && (
            <text className="line-chart__label" x={0} y={HEIGHT - 3}>{formatShortDate(points[0]!.date)}</text>
          )}
          <text className="line-chart__label" x={points.length > 1 ? WIDTH : WIDTH / 2} y={HEIGHT - 3} textAnchor={points.length > 1 ? "end" : "middle"}>
            {formatShortDate(points.at(-1)!.date)}
          </text>
        </>
      ) : (
        <text className="line-chart__label" x={Math.min(WIDTH - 22, Math.max(22, coord.x))} y={HEIGHT - 3} textAnchor="middle">
          {formatShortDate(point.date)}
        </text>
      )}
    </svg>
  );
}

/** A tendência da carga em uma linha da lista; os valores estão no texto ao lado. */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const recent = values.slice(-10);
  const [min, max] = [Math.min(...recent), Math.max(...recent)];
  const coords = recent.map((value, index) => [
    3 + (index / (recent.length - 1)) * 46,
    max === min ? 11 : 19 - ((value - min) / (max - min)) * 16,
  ] as const);
  const [x, y] = coords.at(-1)!;
  return (
    <svg className="sparkline" viewBox="0 0 52 22" width={52} height={22} aria-hidden>
      <path d={`M${coords.map((point) => point.join(" ")).join("L")}`} />
      <circle cx={x} cy={y} r={3} />
    </svg>
  );
}

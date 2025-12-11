import React, { useMemo } from "react";

export type ECGDrawerProps = {
  /** Uniformly sampled ECG data, already decoded & (optionally) scaled. */
  points: number[];
  /** Sample rate in Hz (e.g. 250 or 500). */
  sampleRate: number;

  /** Seconds represented per row. Default: 4s. */
  secondsPerRow?: number;

  /** Logical width used in viewBox, in px (SVG will be scaled to 100% of container). */
  width?: number;

  /** Height of each ECG row in px. Default: 80. */
  rowHeight?: number;

  /** Gap between rows in px. Default: 10. */
  rowGap?: number;

  /**
   * Y-axis range (same units as points). If omitted, auto-fit with padding.
   * Example for mV data: [-1.5, 1.5].
   */
  yRange?: [number, number];

  /** Nominal paper speed for label (e.g. 25mm/s). Default: 25. */
  speedMmPerSec?: number;

  /** Nominal gain for label (e.g. 10mm/mV). Default: 10. */
  gainMmPerMv?: number;

  /** Optional heart rate (bpm) to show in label. */
  heartRateBpm?: number;

  /** Show ECG paper grid background. Default: true. */
  showGrid?: boolean;

  /** Stroke color of ECG trace. Default: "#111111". */
  traceColor?: string;

  /** Background color behind grid. Default: "white". */
  backgroundColor?: string;
};

export const ECGDrawer: React.FC<ECGDrawerProps> = ({
  points,
  sampleRate,
  secondsPerRow = 4,
  width = 900,
  rowHeight = 80,
  rowGap = 10,
  yRange,
  speedMmPerSec = 25,
  gainMmPerMv = 10,
  heartRateBpm,
  showGrid = true,
  traceColor = "#111111",
  backgroundColor = "white",
}) => {
  if (!points || points.length === 0) {
    return <div>No ECG data</div>;
  }

  const N = points.length;

  // --- Layout geometry ---
  const topMargin = 30;
  const bottomMargin = 30;
  const leftPadding = 10;
  const rightPadding = 10;

  const rowSamples = Math.max(1, Math.round(secondsPerRow * sampleRate));
  const rowCount = Math.max(1, Math.ceil(N / rowSamples));

  const innerWidth = width - leftPadding - rightPadding;
  const height =
    topMargin + bottomMargin + rowCount * rowHeight + (rowCount - 1) * rowGap;

  // --- Y range ---
  const [yMin, yMax] = useMemo(() => {
    if (yRange) return yRange;
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of points) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const span = hi - lo || 1;
    const pad = Math.max(span * 0.1, 0.2);
    return [lo - pad, hi + pad];
  }, [points, yRange]);

  const yScale = (v: number, rowTop: number) =>
    rowTop + rowHeight - ((v - yMin) / Math.max(1e-6, yMax - yMin)) * rowHeight;

  // --- Build per-row paths with time-based x scaling ---
  const rowPaths = useMemo(() => {
    const paths: string[] = [];
    const dt = 1 / sampleRate;

    for (let row = 0; row < rowCount; row++) {
      const start = row * rowSamples;
      const end = Math.min(N, (row + 1) * rowSamples);
      const rowLen = end - start;
      if (rowLen <= 1) {
        paths.push("");
        continue;
      }

      const rowTop = topMargin + row * (rowHeight + rowGap);
      const rowDuration = secondsPerRow;
      let d = "";

      for (let j = 0; j < rowLen; j++) {
        const i = start + j;
        const tInRow = j * dt; // seconds since start of this row
        const tNorm = Math.min(1, tInRow / rowDuration); // 0..<=1
        const x = leftPadding + tNorm * innerWidth;
        const y = yScale(points[i], rowTop);

        d +=
          j === 0
            ? `M${x.toFixed(1)},${y.toFixed(1)}`
            : ` L${x.toFixed(1)},${y.toFixed(1)}`;
      }

      paths.push(d);
    }

    return paths;
  }, [
    points,
    N,
    rowCount,
    rowSamples,
    sampleRate,
    secondsPerRow,
    innerWidth,
    rowHeight,
    rowGap,
    yMin,
    yMax,
  ]);

  const totalSeconds = N / sampleRate;

  const speedLabel = `${speedMmPerSec}mm/s`;
  const gainLabel = `${gainMmPerMv}mm/mV`;
  const timeRateLabel = `${totalSeconds.toFixed(1)}s @ ${sampleRate}Hz`;

  return (
    <svg
      width="100%" // responsive to container
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        display: "block",
        background: backgroundColor,
      }}
    >
      {/* ECG paper grid patterns */}
      {showGrid && (
        <defs>
          {/* small 1mm grid, light red */}
          <pattern
            id="ecgSmallGrid"
            width={4}
            height={4}
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 4 0 L 0 0 0 4"
              fill="none"
              stroke="#fecaca"
              strokeWidth={0.5}
            />
          </pattern>

          {/* big 5x5mm grid, darker red */}
          <pattern
            id="ecgBigGrid"
            width={20}
            height={20}
            patternUnits="userSpaceOnUse"
          >
            <rect width="20" height="20" fill="url(#ecgSmallGrid)" />
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke="#f87171"
              strokeWidth={1}
            />
          </pattern>
        </defs>
      )}

      {/* Background paper */}
      {showGrid && <rect width="100%" height="100%" fill="url(#ecgBigGrid)" />}

      {/* Top labels: HR + speed/gain */}
      {heartRateBpm != null && (
        <text x={60} y={20} fontSize={16} fill="#b91c1c">
          {heartRateBpm} bpm
        </text>
      )}

      <text
        x={width / 2 - 40}
        y={20}
        textAnchor="middle"
        fontSize={16}
        fill="#111827"
      >
        {speedLabel}
      </text>
      <text
        x={width / 2 + 60}
        y={20}
        textAnchor="middle"
        fontSize={16}
        fill="#111827"
      >
        {gainLabel}
      </text>

      {/* ECG rows */}
      {rowPaths.map((d, i) =>
        d ? (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={traceColor}
            strokeWidth={1.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null
      )}

      {/* Bottom-left: units */}
      <text x={8} y={height - 10} fontSize={12} fill="#4b5563">
        mV
      </text>

      {/* Bottom-right: duration + sample rate */}
      <text
        x={width - 90}
        y={height - 10}
        fontSize={12}
        fill="#4b5563"
        textAnchor="end"
      >
        {timeRateLabel}
      </text>
    </svg>
  );
};

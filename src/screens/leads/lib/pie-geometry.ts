// Copied unchanged from the website's src/lib/pie-geometry.ts.
// Geometry for the hand-drawn SVG pies (Finance "Recorded by", Leads "By source").

/**
 * The SVG path of a pie slice in a square of side `2 * radius`, from `from` to `to`: fractions of the circle (0–1),
 * clockwise from 12 o'clock. A slice that is the whole circle cannot be drawn as an arc; draw a <circle> for it.
 */
export function slicePath(from: number, to: number, radius: number): string {
  const point = (fraction: number) => {
    const angle = fraction * 2 * Math.PI - Math.PI / 2;
    return `${(radius + radius * Math.cos(angle)).toFixed(2)} ${(radius + radius * Math.sin(angle)).toFixed(2)}`;
  };
  return `M ${radius} ${radius} L ${point(from)} A ${radius} ${radius} 0 ${to - from > 0.5 ? 1 : 0} 1 ${point(to)} Z`;
}

/** Where each slice starts, as a fraction of the circle: the sum of the values before it over the total */
export function sliceStarts(values: number[]): number[] {
  const total = values.reduce((sum, value) => sum + value, 0) || 1;
  let running = 0;
  return values.map((value) => {
    const start = running / total;
    running += value;
    return start;
  });
}

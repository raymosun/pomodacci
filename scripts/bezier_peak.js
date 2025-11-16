// Usage: node scripts/bezier_peak.js x1 y1 x2 y2 [samples]
// Computes t in [0,1] where dy/dx (slope) of cubic-bezier is maximal
function bezierPeak(x1, y1, x2, y2, samples = 10000) {
  // Cubic Bezier helpers
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  function dxdt(t) {
    return 3 * ax * t * t + 2 * bx * t + cx;
  }
  function dydt(t) {
    return 3 * ay * t * t + 2 * by * t + cy;
  }
  // slope = dy/dx = (dy/dt) / (dx/dt)
  let maxSlope = -Infinity;
  let tAtMax = 0.5;
  for (let i = 1; i < samples; i++) {
    const t = i / samples;
    const dx = dxdt(t);
    if (dx <= 1e-9) continue; // avoid division by tiny dx
    const dy = dydt(t);
    const slope = dy / dx;
    if (slope > maxSlope) {
      maxSlope = slope;
      tAtMax = t;
    }
  }
  return { tAtMax, maxSlope };
}

if (require.main === module) {
  const [x1, y1, x2, y2, samples] = process.argv.slice(2).map(Number);
  const { tAtMax, maxSlope } = bezierPeak(x1, y1, x2, y2, Number.isFinite(samples) && samples > 0 ? samples : 20000);
  console.log(JSON.stringify({ x1, y1, x2, y2, tAtMax, maxSlope }, null, 2));
}

module.exports = { bezierPeak };

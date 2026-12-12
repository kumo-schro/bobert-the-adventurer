import './performance.css';

function timings(meter) {
  const { times, fps, p95, peak, hitches } = meter.snapshot();
  if (!times.length) return '<div class="timings empty">Play for a moment to collect frame times.</div>';
  // Show the slowest frame in each group, so a single hitch stays visible.
  const bars = [];
  const stride = Math.ceil(times.length / 48);
  for (let i = 0; i < times.length; i += stride) {
    const ms = Math.max(...times.slice(i, i + stride));
    const bar = ms > 50 ? 'hitch' : ms > 25 ? 'slow' : '';
    bars.push(`<i class="${bar}" style="height:${Math.min(ms / 80 * 100, 100)}%"></i>`);
  }
  const left = times.length === 1 ? 'Last frame' : `Last ${times.length} frames`;
  return `<div class="timings">
    <div class="timings-readings">
      <span><b>${Math.round(fps)}</b>FPS</span>
      <span title="95% of frames took this long or less"><b>${p95.toFixed(1)}<small> ms</small></b>95th percentile</span>
      <span title="Longest wait from a press to drawing its frame"><b>${peak ? Math.round(peak) + '<small> ms</small>' : '–'}</b>Peak input lag</span>
      <span><b>${(meter.first / 1000).toFixed(2)}<small> s</small></b>First frame</span>
    </div>
    <div class="timings-history" aria-hidden="true">${bars.join('')}</div>
    <div class="timings-caption"><span>${left} · taller is slower</span><span>${hitches} over 50 ms</span></div>
  </div>`;
}

function setting(choice, label, help, value) {
  const toggle = typeof value === 'boolean';
  const state = toggle ? ` aria-pressed="${value}"` : '';
  return `<button data-choice="${choice}"${state}>
    <span>${label}<small>${help}</small></span>
    <strong${value === 'Off' ? ' class="off"' : ''}>${toggle ? (value ? 'On' : 'Off') : value}</strong>
  </button>`;
}

export function performancePanel(game) {
  const { meter, effects } = game;
  const quality = game.graphics?.qualityLabel ?? 'Auto';
  const qualityHelp = {
    Auto: 'Adjusts detail as you play.',
    Smooth: 'Draws fewer pixels and less grass.',
    Full: 'Keeps the landscape at full detail.',
  };
  return `<div class="pause-card pause-performance">
    <div class="pause-header">
      <div class="pause-title">Performance</div>
      <button class="primary" data-choice="back">Back</button>
    </div>
    ${timings(meter)}
    <div class="performance-options">
      ${setting('graphics', 'Graphics', qualityHelp[quality], quality)}
      ${setting('meter', 'Frame meter', 'Show frame rate or more detail as you play.', meter.mode)}
      ${setting('motion', 'Reduce motion', 'Steady camera, lighter weather, no lightning flashes.', effects.reduced)}
      ${setting('impact', 'Hit pause', 'Freeze for an instant when a blow lands.', effects.impact)}
    </div>
  </div>`;
}

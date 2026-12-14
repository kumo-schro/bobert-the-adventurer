// Open beside the PNGs, even offline. The curves keep every simulation frame
// so that saving fewer screenshots never hides a one-frame camera jump.
export function shoreReplay(log, captures) {
  const max = log.at(-1).frame;
  const values = log.flatMap(r => [r.camera[1], r.feet[1]]);
  const minY = Math.floor(Math.min(...values)), maxY = Math.ceil(Math.max(...values));
  const points = field => log.map(r =>
    (r.frame * 640 / max).toFixed(1) + ',' + (6 + 78 * (maxY - r[field][1]) / (maxY - minY)).toFixed(1)
  ).join(' ');
  const rows = captures.map(frame => {
    const r = log[frame];
    const action = !r.swimming ? 'On land' : r.fade < .8 ? 'Wading' : 'Swimming';
    return { frame, action, camera: r.camera[1].toFixed(2), feet: r.feet[1].toFixed(2) };
  });
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bobert · Shore crossing</title>
<style>
  :root { color-scheme:light dark; font: 16px system-ui,sans-serif }
  main { max-width: 900px; margin: auto }
  img { width: 100%; border-radius: 12px; display:block }
  section { display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-block:10px }
  button { color:inherit; background:none; border:1px solid #8889; border-radius:8px; padding:8px 13px; font:inherit; cursor:pointer }
  input { flex:1; min-width:100px; accent-color:#0d9688 }
  svg { display:block; width:100%; height:90px; border-block:1px solid #8885 }
  output { font-variant-numeric:tabular-nums; margin-left:auto }
  output::before, span::before { content:'';display:inline-block;width:12px;height:4px;vertical-align:middle;margin-right:5px;background:#0d9688 }
  span::before { background:#aa75ef }
  [hidden] { display:none }
</style>
<main>
  ${captures.map((n, i) => '<img ' + (i ? 'hidden ' : '') + 'src="shore-' + String(n).padStart(3, '0') + '.png" alt="Beach crossing at frame ' + n + '">').join('\n  ')}
  <section>
    <button id="play">Play</button>
    <input id="seek" aria-label="Crossing frame" type="range" min="0" max="${rows.length - 1}" value="0">
    <b id="stamp"></b>
  </section>
  <svg viewBox="0 0 640 90" preserveAspectRatio="none" role="img" aria-label="Camera and foot height above land during the crossing">
    <polyline points="${points('camera')}" stroke="#0d9688" fill="none" stroke-width="2.8"/>
    <polyline points="${points('feet')}" stroke="#aa75ef" fill="none" stroke-width="2.8"/>
    <path id="marker" d="M0 0V90" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 3"/>
  </svg>
  <section><strong id="action"></strong><output id="camera"></output><span id="feet"></span></section>
</main>
<script>
  const rows = ${JSON.stringify(rows)};
  const get = id => document.getElementById(id);
  const seek = get('seek'), play = get('play'), images = document.querySelectorAll('img');
  let timer, current = 0;
  function show(i) {
    images[current].hidden = true;
    current = i;
    seek.value = i;
    images[i].hidden = false;
    const r = rows[i];
    get('stamp').textContent = (r.frame / 60).toFixed(2) + ' s';
    get('action').textContent = r.action + ' · Frame ' + r.frame;
    get('camera').textContent = 'Camera ' + r.camera;
    get('feet').textContent = 'Feet ' + r.feet;
    get('marker').setAttribute('transform', 'translate(' + (640 * r.frame / rows.at(-1).frame) + ' 0)');
  }
  function stop() { clearTimeout(timer); timer = null; play.textContent = 'Play'; }
  function next() {
    if (current === rows.length - 1) return stop();
    timer = setTimeout(() => { show(current + 1); next(); }, (rows[current + 1].frame - rows[current].frame) * 1000 / 60);
  }
  seek.oninput = () => { stop(); show(+seek.value); };
  play.onclick = () => {
    if (timer) return stop();
    if (current === rows.length - 1) show(0);
    play.textContent = 'Pause';
    next();
  };
  show(0);
</script>
</html>`;
}

// Stable IDs in saves. The last act uses the same live, empowered fight as Yore.
export const CUPS = [
  { id: 'bloom', name: 'Bloom Cup', color: '#52edc3', foes: ['gelationusSlime', 'queenSkitter', 'thornhart'] },
  { id: 'blaze', name: 'Blaze Cup', color: '#ff8b63', foes: ['kingStuart', 'goldfang', 'sunscale'] },
  { id: 'frost', name: 'Frost Cup', color: '#8ac8ff', foes: ['kraken', 'oldRumble', 'theHush'] },
];
export const featuredCup = records => CUPS.find(c => c.id === records.encore?.next) ?? CUPS[0];
export const cupTime = seconds => seconds.toFixed(1) + ' s';

function valid(record) {
  return Number.isFinite(record?.best) && record.best > 0;
}

export function cupRecord(records, cup, path) {
  const record = records.encore?.cups?.[cup.id]?.[path];
  if (!valid(record)) return;
  const wins = Number.isSafeInteger(record.wins) && record.wins > 0 ? record.wins : 1;
  return { ...record, wins };
}

// All paths contribute to the physical trophy. Times only race the same path.
export function awards(records, cup) {
  const wins = Object.values(records.encore?.cups?.[cup.id] ?? {}).filter(valid);
  return { won: wins.length > 0, wings: wins.some(r => r.unaided === true), star: wins.some(r => r.flawless === true) };
}

export function winCup(records, run) {
  const { cup, path, splits, elapsed, flawless, unaided } = run;
  const previous = cupRecord(records, cup, path);
  const faster = !previous || elapsed < previous.best;
  const record = {
    wins: (previous?.wins ?? 0) + 1,
    best: faster ? elapsed : previous.best,
    splits: faster ? splits : previous.splits,
    flawless: flawless || previous?.flawless === true,
    unaided: unaided || previous?.unaided === true,
  };
  // Only completed cups go into echoTimes. Leave single-boss records untouched.
  const cups = { ...records.encore?.cups };
  cups[cup.id] = { ...cups[cup.id], [path]: record };
  records.encore = { next: CUPS[(CUPS.indexOf(cup) + 1) % CUPS.length].id, cups };
}

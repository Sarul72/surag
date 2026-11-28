// Race ranking: highest score first; equal scores share a place (roster order inside a tie);
// a shared top score is a draw; players who never reported "finished" use their last progress.

export function computeStandings(roster, finishes, lastProgress) {
  const rows = roster.map((id, idx) => {
    const finished = Object.prototype.hasOwnProperty.call(finishes, id);
    return { id, idx, score: finished ? finishes[id] : (lastProgress[id] ?? 0), disconnected: !finished };
  });
  rows.sort((a, b) => b.score - a.score || a.idx - b.idx);
  let place = 0;
  rows.forEach((row, i) => {
    if (i === 0 || row.score !== rows[i - 1].score) place = i + 1;
    row.place = place;
  });
  const draw = rows.length > 1 && rows[1].score === rows[0].score;
  const scores = {};
  for (const row of rows) scores[row.id] = row.score;
  return {
    rows: rows.map(({ id, score, place: p, disconnected }) => ({ id, score, place: p, disconnected })),
    order: rows.map(r => r.id),
    scores,
    draw,
    winnerId: draw || !rows.length ? null : rows[0].id,
  };
}

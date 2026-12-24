// The cut: clips and cards in order, with the seconds each takes.
export const CUT = [
 { card: 'date', s: 3 },
 { clip: 'walk', s: 4.8 }, { clip: 'curtain', s: 3 }, { clip: 'school', s: 3 },
 { clip: 'part', s: 4.4 },
 { card: 'tonight', s: 3.2 },
 { clip: 'strike', s: 2.8 },
 { clip: 'news', s: 6.2 },
 { card: 'hour', s: 2.8 },
 { clip: 'lanes', s: 2.8 }, { clip: 'wall', s: 2.8 }, { clip: 'kerb', s: 2.8 },
 { card: 'night', s: 2.4 },
 { clip: 'cloth', s: 3 }, { clip: 'ruin', s: 2.8 }, { clip: 'wedding', s: 2.6 },
 { clip: 'damascus', s: 2.7 }, { clip: 'eid', s: 2.7 }, { clip: 'protest', s: 2.7 },
 { clip: 'azan', s: 7.6 },
 { card: 'five', s: 2.6 },
 { clip: 'east', s: 2.4 }, { clip: 'candle', s: 2.8 }, { clip: 'tunnel', s: 2 }, { clip: 'class', s: 2.4 }, { clip: 'wolf', s: 3 },
 { card: 'title', s: 6.4 },
];
export const TOTAL = CUT.reduce((a, c) => a + c.s, 0);
export const at = (id) => { let t = 0; for (const c of CUT) { if ((c.clip || c.card) === id) return t; t += c.s; } };

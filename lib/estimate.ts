export interface RunEstimate {
  tokens: string;
  minutes: string;
  pages: number;
  photos: number;
}

/** A deliberately rough range, shown before a run. Cost is billed by the provider. */
export function runEstimate(photos = 0): RunEstimate {
  const low = 38 + photos * 2;
  const high = 64 + photos * 3;
  return {
    tokens: `${low}–${high}k`,
    minutes: "2–4",
    pages: 3,
    photos,
  };
}

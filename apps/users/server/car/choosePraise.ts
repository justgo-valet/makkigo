import "server-only";

interface PraiseCandidate {
  message: string;
  brandId: number | null;
  modelId: number | null;
}

const choosePraise = (candidates: PraiseCandidate[], random = Math.random) => {
  const matched = candidates.filter(({ brandId, modelId }) => brandId !== null || modelId !== null);
  const pool = matched.length > 0 ? matched : candidates;

  return pool.length > 0 ? pool[Math.floor(random() * pool.length)].message : null;
};

export { choosePraise };
export type { PraiseCandidate };

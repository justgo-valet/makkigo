import "server-only";
import { toImageUrl } from "@/server/common/imageUrl";

import type { LuckyPrizeSummary } from "@/libs/luckyScratch/contracts/luckyScratch";

const toLuckyPrizeSummary = (prize: {
  id: number;
  name: string;
  imageKey: string;
  valueWon: number;
}): LuckyPrizeSummary => ({
  id: prize.id,
  name: prize.name,
  imageUrl: prize.imageKey ? toImageUrl(prize.imageKey) : null,
  valueWon: prize.valueWon,
});

export { toLuckyPrizeSummary };

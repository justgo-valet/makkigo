import { formatPrizeValue, formatProbability } from "@/features/luckyScratch/luckyFormat";

import type { CurrentLuckyEvent } from "@/libs/luckyScratch/contracts/luckyScratch";

// 유의사항: 어드민이 쓴 유의사항(한 줄이 한 항목) + 상품 · 확률 표
export default function LuckyRules({
  event,
  rules,
}: Readonly<{ event: CurrentLuckyEvent; rules: string[] }>) {
  return (
    <div className="flex flex-col gap-5">
      <ul className="flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed break-keep text-(--tertiary-color)">
        {rules.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
      <table className="w-full text-left text-sm">
        <caption className="pb-2 text-left font-bold text-(--base-color)">상품 · 당첨 확률</caption>
        <thead className="text-xs text-(--tertiary-color)">
          <tr className="border-b border-black/10">
            <th scope="col" className="py-2 font-medium">
              상품
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              수량
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              확률
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/5 text-(--base-color)">
          {event.prizes.map((prize) => (
            <tr key={prize.id}>
              <th scope="row" className="py-2 font-normal break-keep">
                {prize.name}
                <span className="block text-xs text-(--tertiary-color)">
                  {formatPrizeValue(prize.valueWon)}
                </span>
              </th>
              <td className="py-2 text-right tabular-nums">
                {prize.totalQuantity.toLocaleString("ko-KR")}개
              </td>
              <td className="py-2 text-right tabular-nums">
                {formatProbability(prize.probabilityPpm)}
              </td>
            </tr>
          ))}
          {event.retryProbabilityPpm > 0 && (
            <tr>
              <th scope="row" className="py-2 font-normal">
                한 번 더
              </th>
              <td className="py-2 text-right">-</td>
              <td className="py-2 text-right tabular-nums">
                {formatProbability(event.retryProbabilityPpm)}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

import Image from "next/image";

interface LuckyScratchLinksProps {
  onPrizes: () => void;
  onWins: () => void;
  onRules: () => void;
}

const LINKS = [
  { key: "prizes", label: "경품 안내" },
  { key: "wins", label: "내 당첨 내역" },
  { key: "rules", label: "이벤트 유의사항" },
] as const;

export default function LuckyScratchLinks({
  onPrizes,
  onWins,
  onRules,
}: Readonly<LuckyScratchLinksProps>) {
  const handlers = { prizes: onPrizes, wins: onWins, rules: onRules };
  return (
    <nav
      aria-label="행운 스크래치"
      className="flex flex-col divide-y divide-black/5 overflow-hidden rounded-xl border border-black/5 bg-white"
    >
      {LINKS.map((link) => (
        <button
          key={link.key}
          type="button"
          className="flex cursor-pointer items-center justify-between px-4 py-3.5 text-left text-[15px] text-(--base-color)"
          onClick={handlers[link.key]}
        >
          <span>{link.label}</span>
          <Image src="/icons/chevron_right.svg" alt="" aria-hidden="true" width={16} height={16} />
        </button>
      ))}
    </nav>
  );
}

import type { FeeRange, ValueRange } from "@/libs/merchant/contracts/merchantDetail";

const currencyFormatter = new Intl.NumberFormat("ko-KR");

const formatFee = (fee: number) => currencyFormatter.format(fee);

const formatDuration = (minutes: number) =>
  minutes % 60 === 0 ? `${minutes / 60}시간` : `${minutes}분`;

const formatAddress = ({
  address,
  addressDetail,
}: {
  address: string;
  addressDetail: string | null;
}) => [address, addressDetail].filter(Boolean).join(" ");

/** 직선거리: 1km 안은 10m 단위 "240m", 그 밖은 "2.4km"(10km 넘으면 "12km"). */
const formatDistance = (meters: number) => {
  const roundedMeters = Math.max(10, Math.round(meters / 10) * 10);
  if (roundedMeters < 1000) return `${roundedMeters}m`;
  const kilometers = meters / 1000;
  return kilometers < 10 ? `${kilometers.toFixed(1)}km` : `${Math.round(kilometers)}km`;
};

const formatRange = ({ min, max }: ValueRange, format: (value: number) => string) =>
  min === max ? format(min) : `${format(min)}~${format(max)}`;

/** 목록 칩: "발렛 기본 1시간 3,000원", 요원마다 다르면 "발렛 기본 1시간 3,000~5,000원". */
const formatBaseFee = ({ baseMinutes, baseFee }: Pick<FeeRange, "baseMinutes" | "baseFee">) =>
  `발렛 기본 ${formatRange(baseMinutes, formatDuration)} ${formatRange(baseFee, formatFee)}원`;

export { formatAddress, formatBaseFee, formatDistance, formatDuration, formatFee, formatRange };

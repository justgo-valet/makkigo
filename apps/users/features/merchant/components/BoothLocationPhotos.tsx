import Image from "next/image";

export default function BoothLocationPhotos({ urls }: Readonly<{ urls: string[] }>) {
  return <PhotoStrip label="부스 위치 사진" altPrefix="부스 위치 사진" urls={urls} />;
}

export function PhotoStrip({
  label,
  altPrefix,
  urls,
}: Readonly<{ label: string; altPrefix: string; urls: string[] }>) {
  if (urls.length === 0) return null;

  return (
    <ul
      aria-label={label}
      className="flex shrink-0 snap-x gap-2 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden"
    >
      {urls.map((url, index) => (
        <li
          key={url}
          className="relative h-[88px] w-[120px] shrink-0 snap-start overflow-hidden rounded-lg bg-slate-100"
        >
          <Image
            src={url}
            alt={`${altPrefix} ${index + 1}`}
            fill
            unoptimized
            className="object-cover"
          />
        </li>
      ))}
    </ul>
  );
}

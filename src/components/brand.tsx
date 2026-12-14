import Image from "next/image";

export function BrandMark() {
  return (
    <Image
      src="/nestorio-mark.webp"
      alt=""
      width={32}
      height={32}
      className="size-8 shrink-0 rounded-lg bg-on-ink"
      unoptimized
    />
  );
}

export function Brand() {
  return (
    <span data-slot="brand" className="inline-flex items-center gap-2.5 whitespace-nowrap text-[21px] leading-none font-semibold tracking-[-.06em]">
      <BrandMark />
      Nestorio
    </span>
  );
}

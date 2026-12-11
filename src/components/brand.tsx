import Image from "next/image";

export function Brand() {
  return (
    <span data-slot="brand" className="inline-flex items-center gap-2.5 whitespace-nowrap text-[21px] leading-none font-semibold tracking-[-.06em]">
      <Image
        src="/sreview-mark.webp"
        alt=""
        width={32}
        height={32}
        className="size-8 shrink-0"
        unoptimized
      />
      SReview
    </span>
  );
}

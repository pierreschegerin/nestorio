import Image from "next/image";

export function Brand() {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap text-[21px] leading-none font-semibold tracking-[-.06em]">
      <Image src="/reviewpulse-mark.svg" width={32} height={32} alt="" className="shrink-0" />
      ReviewPulse
    </span>
  );
}

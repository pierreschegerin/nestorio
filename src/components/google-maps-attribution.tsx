import Image from "next/image";

export function GoogleMapsAttribution({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Image src="/google-maps-attribution-dark-gray.png" alt="Google Maps" width={98} height={18} className="dark:hidden" unoptimized />
      <Image src="/google-maps-attribution-white.png" alt="Google Maps" width={98} height={18} className="hidden dark:block" unoptimized />
    </div>
  );
}

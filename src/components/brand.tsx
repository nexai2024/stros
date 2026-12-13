import Image from "next/image";
import { BRAND } from "@/lib/brand";

type Tone = "light" | "dark";

/** Roomkey logo mark: the house, key and Wi-Fi arcs. */
export function BrandMark({
  className = "h-8 w-8",
  tone = "light",
  alt = "Roomkey",
}: {
  className?: string;
  tone?: Tone;
  alt?: string;
}) {
  return (
    <Image
      src={tone === "dark" ? BRAND.markDark : BRAND.mark}
      alt={alt}
      width={512}
      height={512}
      className={`flex-none object-contain ${className}`}
      priority
    />
  );
}

/** Roomkey logo with the wordmark under the mark. */
export function BrandLockup({
  className = "h-14",
  tone = "light",
  alt = "Roomkey",
}: {
  className?: string;
  tone?: Tone;
  alt?: string;
}) {
  return (
    <Image
      src={tone === "dark" ? BRAND.lockupDark : BRAND.lockup}
      alt={alt}
      width={1000}
      height={801}
      className={`object-contain ${className}`}
    />
  );
}

import Image from 'next/image';
import Link from 'next/link';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Fisusu home">
      <Image src="/images/mark.png" alt="" width={32} height={32} className="rounded-[9px]" />
      <span
        className={`text-xl font-display font-semibold tracking-tight ${light ? 'text-white' : 'text-ink'}`}
      >
        Fisusu
      </span>
    </Link>
  );
}

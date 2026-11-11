import Image from 'next/image';
import Link from 'next/link';

/** `href` is for pages on the dashboard's address, where the logo leads out to the landing page. */
export function Logo({ light = false, href }: { light?: boolean; href?: string }) {
  const Tag = href ? 'a' : Link;
  return (
    <Tag href={href ?? '/'} className="inline-flex items-center gap-2.5" aria-label="Fisusu home">
      <Image src="/images/mark.png" alt="" width={32} height={32} className="rounded-[9px]" />
      <span
        className={`text-xl font-display font-semibold tracking-tight ${light ? 'text-white' : 'text-ink'}`}
      >
        Fisusu
      </span>
    </Tag>
  );
}

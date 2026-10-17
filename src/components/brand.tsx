import Link from 'next/link';

export function Logo({ href = '/leads' }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <svg viewBox="0 0 32 32" className="size-6" aria-hidden>
        <rect width="32" height="32" rx="8" className="fill-primary" />
        <path d="M10 9h3.4v11.2H22V23H10z" fill="white" />
      </svg>
      LeadFlow
    </Link>
  );
}

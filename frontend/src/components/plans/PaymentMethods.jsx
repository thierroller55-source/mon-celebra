export function WaveMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M2 15c2.2 0 2.8-6.5 5-6.5S9.8 15 12 15s2.8-6.5 5-6.5S19.8 15 22 15"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function OrangeMoneyMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2.4" />
      <path d="M7.5 12h9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function WaveBadge({ href }) {
  const className =
    'inline-flex min-h-[44px] items-center gap-2 rounded-pill bg-[#1d5fd6] px-4 font-ui text-label font-semibold text-white transition-transform hover:-translate-y-0.5';
  const content = (
    <>
      <WaveMark />
      <span>Wave</span>
    </>
  );

  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      aria-label="Payer via Wave"
    >
      {content}
    </a>
  ) : (
    <span className={className} aria-label="Wave">
      {content}
    </span>
  );
}

export function OrangeMoneyBadge() {
  return (
    <span
      className="inline-flex min-h-[44px] items-center gap-2 rounded-pill bg-[#ff7900] px-4 font-ui text-label font-semibold text-white"
      aria-label="Orange Money"
    >
      <OrangeMoneyMark />
      <span>Orange Money</span>
    </span>
  );
}

export default function PaymentMethods({ waveLink }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <WaveBadge href={waveLink || undefined} />
      <OrangeMoneyBadge />
    </div>
  );
}

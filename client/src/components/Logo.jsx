export default function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="var(--accent)" />
        <circle cx="16" cy="17" r="8.5" fill="none" stroke="#fff" strokeWidth="2.5" />
        <path d="M16 12.5v5l3 2" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M13 5.5h6" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <span>Tickwise</span>
    </span>
  );
}

/** Brand mark. Swap this component for the client's logo if required. */
export default function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="logo">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="15" fill="#fff" />
        <circle cx="12" cy="13" r="3.2" fill="#0f6b65" />
        <circle cx="20.5" cy="13" r="3.2" fill="#0f6b65" opacity=".6" />
        <path d="M6.5 23.5c0-3.3 2.5-5.8 5.5-5.8s5.5 2.5 5.5 5.8z" fill="#0f6b65" />
        <path d="M15 23.5c0-3.3 2.5-5.8 5.5-5.8s5.5 2.5 5.5 5.8z" fill="#0f6b65" opacity=".6" />
      </svg>
      <span className="logo-text">crowdsense</span>
    </span>
  );
}

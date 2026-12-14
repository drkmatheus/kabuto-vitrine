/** Divisor decorativo: linha fina com uma folha ao centro. */
export default function LeafOrnament({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 24" className={className} aria-hidden="true" focusable="false">
      <line x1="0" y1="12" x2="98" y2="12" stroke="currentColor" strokeWidth="1" opacity="0.6" />
      <line x1="142" y1="12" x2="240" y2="12" stroke="currentColor" strokeWidth="1" opacity="0.6" />
      <path d="M120 3c8 4 10 12 0 18-10-6-8-14 0-18Z" fill="currentColor" />
      <path d="M120 7v12" stroke="#0B0909" strokeWidth="1" opacity="0.5" />
    </svg>
  );
}

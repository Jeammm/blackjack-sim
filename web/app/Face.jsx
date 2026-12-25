// Drawn here rather than typed as emoji, which look different on every system.
const DARK = '#4a2b0a';
const line = { fill: 'none', stroke: DARK, strokeWidth: 5, strokeLinecap: 'round' };

export function Face({ result }) {
  return (
    <svg className="face" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill={result === 'lose' ? '#f0bd45' : '#ffd042'} stroke="#c98a16" strokeWidth="4" />
      {result === 'win' && <>
        <path d="M24 44q8-13 16 0M60 44q8-13 16 0" {...line} />
        <path d="M23 56h54a27 27 0 0 1-54 0z" fill={DARK} />
        <path d="M36 77a17 17 0 0 1 28 0a27 27 0 0 1-28 0z" fill="#e2503c" />
      </>}
      {result === 'lose' && <>
        <path d="M23 33q8-1 14-8M77 33q-8-1-14-8" {...line} strokeWidth="4" />
        <circle cx="34" cy="46" r="6" fill={DARK} /><circle cx="66" cy="46" r="6" fill={DARK} />
        <path d="M32 76q18-19 36 0" {...line} />
        <path d="M72 55q12 17 0 21q-12-4 0-21z" fill="#4aa3e8" />
      </>}
      {result === 'draw' && <>
        <circle cx="34" cy="43" r="6" fill={DARK} /><circle cx="66" cy="43" r="6" fill={DARK} />
        <path d="M32 68h36" {...line} />
      </>}
    </svg>
  );
}

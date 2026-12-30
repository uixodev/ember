import { useState } from 'react';

let n = 0;
/** Flux: a drop of liquid light. Solid teal, with a shine. */
export function FluxIcon({ size = 18 }: { size?: number }) {
  const [id] = useState(() => `flux${n++}`);
  return (
    <svg className="flux-ic" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs><radialGradient id={id} cx=".38" cy=".32" r=".8"><stop offset="0" stopColor="#BDF7F0" /><stop offset=".55" stopColor="#27C9C0" /><stop offset="1" stopColor="#0F7F98" /></radialGradient></defs>
      <path d="M16 2.500c4 5 9.500 9 9.500 15.500a9.500 9.500 0 0 1-19 0C6.500 11.500 12 7.500 16 2.500Z" fill={`url(#${id})`} stroke="#E6FFFB" strokeWidth="1.200" strokeLinejoin="round" />
      <path d="M11 19c0-3 2-5 4-7" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity=".9" />
      <circle cx="19.500" cy="21.500" r="1.500" fill="#fff" opacity=".7" />
    </svg>
  );
}

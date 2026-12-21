export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="拾词"
      className="brand-mark"
    >
      <rect width="64" height="64" rx="18" fill="#1E4D40" />
      <path
        d="M13 22.5c6.2-1.6 12.3-.7 17.2 2.9v22.2c-4.9-3.3-11-4.3-17.2-2.9V22.5Z"
        fill="#F7F3EA"
      />
      <path
        d="M33.8 25.4c4.9-3.6 11-4.5 17.2-2.9v22.2c-6.2-1.4-12.3-.4-17.2 2.9V25.4Z"
        fill="#F7F3EA"
      />
      <path d="M32 25.2v22.4" stroke="#1E4D40" strokeWidth="2.1" strokeLinecap="round" />
      <path
        d="M18 29.7h7.6M18 34.2h6.2M18 38.7h7.6"
        stroke="#1E4D40"
        strokeWidth="1.9"
        strokeLinecap="round"
        opacity=".55"
      />
      <circle cx="42.2" cy="35.2" r="7.1" fill="#E9A15E" />
      <path d="M40.2 31.5 46 35.2l-5.8 3.7v-7.4Z" fill="#1E4D40" />
    </svg>
  );
}

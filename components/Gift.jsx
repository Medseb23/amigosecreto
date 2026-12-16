// Regalo dibujado en SVG (original).
export default function Gift() {
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label="Regalo cerrado">
      <ellipse cx="100" cy="182" rx="70" ry="9" fill="rgb(0 0 0 / 25%)" />
      <rect x="34" y="84" width="132" height="94" rx="8" fill="#b3261e" />
      <rect x="34" y="84" width="132" height="94" rx="8" fill="url(#shade)" />
      <rect x="26" y="64" width="148" height="30" rx="7" fill="#d23a30" />
      <rect x="90" y="64" width="20" height="114" fill="#ffd56b" />
      <rect x="90" y="64" width="20" height="114" fill="url(#shade)" opacity=".5" />
      <path d="M100 64c-10-24-44-32-48-14-3 13 22 16 48 14z" fill="#ffd56b" stroke="#c99a2e" strokeWidth="3" />
      <path d="M100 64c10-24 44-32 48-14 3 13-22 16-48 14z" fill="#ffd56b" stroke="#c99a2e" strokeWidth="3" />
      <circle cx="100" cy="63" r="9" fill="#f0b93a" />
      <defs>
        <linearGradient id="shade" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".18" />
        </linearGradient>
      </defs>
    </svg>
  );
}

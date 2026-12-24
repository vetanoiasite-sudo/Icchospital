import { useState } from 'react';

export default function Img({ src, alt = '', ...rest }) {
  const [bad, setBad] = useState(false);
  if (!src || bad) return <span className={`img-fallback ${rest.className || ""}`.trim()} role="img" aria-label={alt} />;
  return <img src={src} alt={alt} loading="lazy" onError={() => setBad(true)} {...rest} />;
}

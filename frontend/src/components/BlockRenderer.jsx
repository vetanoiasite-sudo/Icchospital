import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import Eyebrow from './Eyebrow';

/** Turns an internal/legacy WP link into a SPA path (keeps same slugs as the original site). */
export function toPath(href = '') {
  try {
    const u = new URL(href, 'http://x');
    if (href.startsWith('#')) return href;
    if (/vetanoia\.com\/icc/.test(href)) return decodeURIComponent(u.pathname.replace(/^\/icc/, '')) || '/';
    return href;
  } catch {
    return href;
  }
}

/** Renders the ordered content blocks stored in pages.blocks (legal pages, departments, rights ...). */
export default function BlockRenderer({ blocks = [], skipUntilH1 = false }) {
  return (
    <div className="blocks">
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'eyebrow':
            return (
              <div key={i} className="block-eyebrow" id={b.id && !/^elementor/.test(b.id) ? b.id : undefined}>
                <Eyebrow>{b.text}</Eyebrow>
                {b.description && <p>{b.description}</p>}
              </div>
            );
          case 'heading': {
            const Tag = `h${Math.min(6, Math.max(2, b.level))}`;
            return <Tag key={i} className={`block-h block-h${b.level}`} id={b.id && !/^elementor/.test(b.id) ? b.id : undefined}>{b.text}</Tag>;
          }
          case 'text':
            return <div key={i} className="block-text" dangerouslySetInnerHTML={{ __html: sanitize(b.html) }} />;
          case 'list':
            return (
              <ul key={i} className="check-list">
                {b.items.map((it, k) => (
                  <li key={k}><Icon name="checkCircle" size={20} /><span>{it}</span></li>
                ))}
              </ul>
            );
          case 'image':
            return <img key={i} className="block-img" src={b.src} alt={b.alt} loading="lazy" />;
          case 'button':
            return b.href?.startsWith('#') ? <a key={i} className="btn btn-primary" href={b.href}>{b.text}</a> : <Link key={i} className="btn btn-primary" to={toPath(b.href)}>{b.text}</Link>;
          case 'stat':
            return <div key={i} className="block-stat"><b>{b.prefix}{b.value}{b.suffix}</b><span>{b.label}</span></div>;
          default:
            return <Fragment key={i} />;
        }
      })}
    </div>
  );
}

/** Minimal allow-list sanitizer for HTML that came from our own trusted DB seed/admin. */
function sanitize(html = '') {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/javascript:/gi, '');
}

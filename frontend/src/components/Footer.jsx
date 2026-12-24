import { Link } from 'react-router-dom';
import { useSite } from '../context/SiteContext';
import Icon from './Icon';

const MAP_LINK = 'https://maps.app.goo.gl/1oaLz3GzkvLbpp7DA';
const MAP_SRC = 'https://maps.google.com/maps?q=ICC%20%2831.217244%2C29.942162%29&ll=31.217244%2C29.942162&t=m&z=17&hl=ar&output=embed&iwloc=near';

const SOCIAL = [
  { key: 'facebook', d: 'M14 8h3V4h-3c-2.8 0-4.5 1.8-4.5 4.6V11H7v4h2.5v6h4v-6H16l.5-4h-3V9c0-.6.4-1 1-1z' },
  { key: 'instagram', d: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zm0 2a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm5 2.5A4.5 4.5 0 1 1 7.5 12 4.5 4.5 0 0 1 12 7.5zm0 2A2.5 2.5 0 1 0 14.5 12 2.5 2.5 0 0 0 12 9.5zM17.3 6.2a1.1 1.1 0 1 1-1.1 1.1 1.1 1.1 0 0 1 1.1-1.1z' },
];

export default function Footer() {
  const { site } = useSite();
  const s = site?.settings || {};
  const links = site?.menus?.footer?.items || [];
  const legal = site?.menus?.legal?.items || [];
  const social = Array.isArray(s.social) ? s.social : [];

  return (
    <footer className="site-footer" style={{ backgroundImage: 'url(/uploads/2026/03/BOTTOM-1-scaled.png)' }}>
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link to="/"><img src={s.logo || '/uploads/2026/03/Logo.png'} alt={s.site_name} width="90" height="90" /></Link>
          <div className="footer-social">
            {SOCIAL.map((n) => {
              const url = social.find((x) => x.key === n.key)?.url;
              const svg = <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d={n.d} /></svg>;
              return url
                ? <a key={n.key} href={url} target="_blank" rel="noopener noreferrer" aria-label={n.key}>{svg}</a>
                : <span key={n.key} aria-hidden="true">{svg}</span>;
            })}
          </div>
        </div>
        <nav className="footer-col" aria-label="Footer">
          <h4>{s.footer_links_title}</h4>
          <ul>{links.map((l) => <li key={l.id}><Link to={l.url}>{l.label}</Link></li>)}</ul>
        </nav>
        <div className="footer-col">
          <h4>{s.footer_contact_title}</h4>
          <ul className="contact-list">
            <li><span>{s.address}</span></li>
            <li><a href={`tel:${s.fax}`}>فاكس: {s.fax}</a></li>
            <li><a href={`tel:${s.phone}`}>تليفون: {s.phone}</a></li>
            <li><a href={`mailto:${s.email}`}>البريد الالكتروني : {s.email}</a></li>
          </ul>
        </div>
        <div className="footer-map">
          <iframe title="map" src={MAP_SRC} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          <a className="map-hit" href={MAP_LINK} target="_blank" rel="noopener noreferrer" aria-label="افتح موقع مركز القلب الدولي ICC على خرائط جوجل" />
        </div>
      </div>
      <div className="footer-bottom">
        <div className="container footer-bottom-in">
          <span>{s.copyright}</span>
          <nav aria-label="Legal">{legal.map((l) => <Link key={l.id} to={l.url}>{l.label}</Link>)}</nav>
        </div>
      </div>
    </footer>
  );
}

import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useSite } from '../context/SiteContext';
import Icon from './Icon';

export default function Header() {
  const { site, openBooking } = useSite();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loc = useLocation();
  const s = site?.settings || {};
  const items = site?.menus?.primary?.items || [];

  useEffect(() => { setOpen(false); }, [loc.pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    document.body.classList.toggle('no-scroll', open);
  }, [open]);

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="header-inner">
        <Link to="/" className="brand" aria-label={s.site_name}>
          <img src={s.logo || '/uploads/2026/03/Logo.png'} alt={s.site_name || 'ICC'} width="60" height="60" />
        </Link>

        <nav className={`main-nav ${open ? 'open' : ''}`} aria-label="Main">
          {items.map((it) => (
            <NavLink key={it.id} to={it.url} end={it.url === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
              {it.label}
            </NavLink>
          ))}
          <div className="nav-extra">
            <a className="info-chip" href={`tel:${s.emergency_number}`}>
              <Icon name="phone" size={22} />
              <span><small>{s.emergency_label}</small><b>{s.emergency_number}</b></span>
            </a>
            <button className="btn btn-outline-light" onClick={() => openBooking()}>
              <Icon name="calendar" size={16} /> {s.book_button}
            </button>
          </div>
        </nav>

        <div className="header-info">
          <div className="info-chip">
            <Icon name="clock" size={22} />
            <span><small>{s.hours_label}</small><b>{s.working_hours}</b></span>
          </div>
          <a className="info-chip" href={`tel:${s.emergency_number}`}>
            <Icon name="phone" size={22} />
            <span><small>{s.emergency_label}</small><b>{s.emergency_number}</b></span>
          </a>
          <button className="btn btn-outline-light btn-sm" onClick={() => openBooking()}>
            <Icon name="calendar" size={16} /> {s.book_button}
          </button>
        </div>

        <button className="burger" aria-label="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <Icon name={open ? 'close' : 'menu'} size={26} />
        </button>
      </div>
    </header>
  );
}

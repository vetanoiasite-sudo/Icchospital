import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import usePage from '../hooks/usePage';
import { useSite } from '../context/SiteContext';
import PageState from '../components/PageState';
import PageHero from '../components/PageHero';
import SectionHead from '../components/SectionHead';
import Eyebrow from '../components/Eyebrow';
import Icon from '../components/Icon';
import { toPath } from '../components/BlockRenderer';

const isAnchor = (id) => id && !/^elementor/.test(id);

/** Departments page: overview cards + one section per department (anchors preserved: #emergency ...). */
export default function Departments({ pageKey = 'departments' }) {
  const { page, loading, error } = usePage(pageKey);
  const { site } = useSite();
  const { hash } = useLocation();

  useEffect(() => {
    if (!page || !hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }, [page, hash]);

  if (!page) return <PageState loading={loading} error={error} />;
  const blocks = page.blocks || [];

  // split: hero (before 2nd eyebrow), overview cards (headings level 3 + button), then anchored sections
  const firstSec = blocks.findIndex((b) => isAnchor(b.id));
  const intro = blocks.slice(0, firstSec);
  const hero = {
    eyebrow: intro.find((b) => b.type === 'eyebrow')?.text,
    title: intro.find((b) => b.type === 'heading')?.text,
    text: intro.find((b) => b.type === 'text')?.text,
    button: intro.find((b) => b.type === 'button'),
    image: intro.find((b) => b.type === 'image')?.src,
  };
  const overviewEyebrow = intro.filter((b) => b.type === 'eyebrow')[1]?.text;
  const ovStart = intro.findIndex((b) => b.type === 'eyebrow' && b.text === overviewEyebrow);
  const ov = intro.slice(ovStart);
  const ovTitle = ov.find((b) => b.type === 'heading' && b.level === 2)?.text;
  const ovText = ov.find((b) => b.type === 'text')?.text;
  const cards = [];
  ov.forEach((b, i) => {
    if (b.type === 'heading' && b.level === 3) {
      const text = ov[i + 1]?.type === 'text' ? ov[i + 1].text : null;
      const btn = ov.slice(i + 1).find((x) => x.type === 'button');
      cards.push({ title: b.text, text, href: btn?.href, label: btn?.text });
    }
  });

  const sections = [];
  blocks.slice(firstSec).forEach((b) => {
    if (b.type === 'eyebrow' && isAnchor(b.id)) sections.push({ id: b.id, title: b.text, blocks: [] });
    else if (sections.length) sections[sections.length - 1].blocks.push(b);
  });

  return (
    <>
      <PageHero eyebrow={hero.eyebrow} title={hero.title} text={hero.text} image={hero.image} bleed>
        {hero.button && <Link className="btn btn-primary" to={toPath(hero.button.href)}>{hero.button.text}</Link>}
      </PageHero>

      <section className="section dept-overview">
        <div className="container">
          <SectionHead eyebrow={overviewEyebrow} title={ovTitle} text={ovText} />
          <div className="dept-cards">
            {cards.map((c, i) => (
              <a key={i} href={c.href} className="dept-card reveal" style={{ transitionDelay: `${i * 60}ms` }}>
                <span className="dept-ic"><Icon name="heart" size={22} /></span>
                <h3>{c.title}</h3>
                {c.text && <p>{c.text}</p>}
                <span className="dept-more">{c.label || 'تعرف أكثر'} <Icon name="left" size={16} /></span>
              </a>
            ))}
          </div>
        </div>
      </section>

      <div className="dept-wrap">
        {sections.map((sec) => {
          const groups = groupBlocks(sec.blocks);
          const btn = groups.find((g) => g.button)?.button;
          const lead = groups.length && !groups[0].title && groups[0].text ? groups.shift() : null;
          return (
            <section key={sec.id} id={sec.id} className="dept-sec container">
              <header className="dept-sec-head reveal">
                <span className="dept-sec-ic"><Icon name="heart" size={24} /></span>
                <h2>{sec.title}</h2>
                {btn && <Link className="btn btn-outline-light" to={toPath(btn.href)}>{btn.text} <Icon name="left" size={16} /></Link>}
              </header>
              <div className="dept-sec-body reveal">
                {lead && <p className="dept-lead">{lead.text}</p>}
                {groups.map((g, i) => (
                  <article key={i} className={`dept-group ${g.type === 'stat' ? 'is-stat' : ''}`}>
                    {g.title && <h3>{g.title}</h3>}
                    {g.text && <p>{g.text}</p>}
                    {g.items.length > 0 && <ul className="dept-list">{g.items.map((it, k) => <li key={k}>{it}</li>)}</ul>}
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>

    </>
  );
}

/** Groups a department's blocks into boxes: a heading followed by its text/lists/buttons. */
function groupBlocks(blocks) {
  const out = [];
  let cur = null;
  const push = () => cur && (cur.title || cur.text || cur.items.length || cur.button) && out.push(cur);
  const fresh = (title = null) => ({ title, text: null, items: [], button: null, type: 'box' });
  blocks.forEach((b) => {
    if (b.type === 'heading') {
      // two lists in a row belong to the same heading => new box only on a new heading
      push();
      cur = fresh(b.text);
    } else {
      cur = cur || fresh();
      if (b.type === 'list') cur.items.push(...b.items);
      else if (b.type === 'text') cur.text = (cur.text ? cur.text + ' ' : '') + b.text;
      else if (b.type === 'button') cur.button = b;
    }
  });
  push();
  // merge "number + label" pairs (e.g. ٢٨ / سرير بالعناية المركزة) into stat boxes
  return out.map((g) => (/^[\d٠-٩/]+$/.test(g.title || '') ? { ...g, type: 'stat' } : g));
}

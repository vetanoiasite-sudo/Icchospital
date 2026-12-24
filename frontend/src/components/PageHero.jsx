import Eyebrow from './Eyebrow';
import SeoKeyphrase from './SeoKeyphrase';

/** Dark gradient inner-page hero (eyebrow + h1 + text + optional actions/image). */
export default function PageHero({ eyebrow, title, text, image, bg, bleed, crop, children }) {
  return (
    <section className={`page-hero${bg ? ' has-bg' : ''}${bleed ? ' bleed' : ''}${crop ? ' crop' : ''}`} style={bg ? { backgroundImage: `url(${bg})` } : undefined}>
      <div className="container page-hero-in">
        <div className="page-hero-text reveal">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1>{title}<SeoKeyphrase /></h1>
          {text && <p>{text}</p>}
          {children}
        </div>
        {image && <div className="page-hero-img reveal"><img src={image} alt={title} /></div>}
      </div>
    </section>
  );
}

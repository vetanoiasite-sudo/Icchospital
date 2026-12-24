import Eyebrow from './Eyebrow';

export default function SectionHead({ eyebrow, title, text, center = true, light = false, as: Tag = 'h2' }) {
  return (
    <header className={`section-head reveal ${center ? 'center' : ''} ${light ? 'light' : ''}`}>
      <Eyebrow light={light}>{eyebrow}</Eyebrow>
      {title && <Tag className="section-title">{title}</Tag>}
      {text && <p className="section-text">{text}</p>}
    </header>
  );
}

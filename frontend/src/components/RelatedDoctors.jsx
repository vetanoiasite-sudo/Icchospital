import { Link } from 'react-router-dom';
import { siteApi } from '../services/api';
import useApi from '../hooks/useApi';

/** Links from a doctor's page to colleagues in the same specialty and to the filtered doctors list (internal links). */
export default function RelatedDoctors({ doctor }) {
  const spec = doctor.specialties?.[0];
  const { data } = useApi(() => (spec ? siteApi.doctors({ specialty: spec.slug, per_page: 12 }) : Promise.resolve(null)), [spec?.slug]);
  const others = (data?.items || []).filter((x) => x.slug !== doctor.slug).slice(0, 6);
  if (!spec) return null;
  return (
    <section className="related-docs">
      <div className="container">
        <h2>أطباء آخرون في {spec.name}</h2>
        <ul>
          {others.map((x) => (
            <li key={x.slug}><Link to={`/${x.slug}`}>{x.name}</Link></li>
          ))}
          <li className="all"><Link to={`/أطباؤنا?specialty=${encodeURIComponent(spec.slug)}`}>عرض كل أطباء {spec.name}</Link></li>
        </ul>
      </div>
    </section>
  );
}

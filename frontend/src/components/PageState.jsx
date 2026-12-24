import Loader from './Loader';

/** Common loading / error wrapper for data driven pages. */
export default function PageState({ loading, error, children }) {
  if (loading) return <Loader full />;
  if (error) return <div className="container err-box">تعذر تحميل الصفحة. حاول مرة أخرى لاحقاً.</div>;
  return children;
}

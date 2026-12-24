import { siteApi } from '../services/api';
import useApi from './useApi';

/** Loads a page (with its DB sections). Its SEO head is handled by the SEO module (SeoHead in MainLayout). */
export default function usePage(pageKey) {
  const res = useApi(() => siteApi.page(pageKey), [pageKey]);
  const p = res.data;
  return { ...res, page: p, s: p?.sections || {} };
}

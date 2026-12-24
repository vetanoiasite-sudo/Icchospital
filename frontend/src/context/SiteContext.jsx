import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { siteApi } from '../services/api';

const SiteContext = createContext(null);
export const useSite = () => useContext(SiteContext);

export function SiteProvider({ children }) {
  const [site, setSite] = useState(null);
  const [error, setError] = useState(null);
  const [booking, setBooking] = useState({ open: false, doctor: null });

  useEffect(() => {
    siteApi.bootstrap().then(setSite).catch(setError);
  }, []);

  const openBooking = useCallback((doctor = null) => setBooking({ open: true, doctor }), []);
  const closeBooking = useCallback(() => setBooking({ open: false, doctor: null }), []);

  const value = useMemo(
    () => ({ site, error, booking, openBooking, closeBooking }),
    [site, error, booking, openBooking, closeBooking]
  );
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

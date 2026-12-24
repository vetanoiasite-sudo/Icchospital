import { useEffect } from 'react';
import { useSite } from '../context/SiteContext';
import Img from './ImageWithFallback';
import Icon from './Icon';

/** The "booking" popup (as on the WP site): booking is currently by hotline only. */
export default function BookingModal() {
  const { site, booking, closeBooking } = useSite();
  const hotline = String(site?.settings?.hotline || site?.settings?.phone || '').replace(/[^\d+]/g, '');
  useEffect(() => {
    if (!booking.open) return;
    const esc = (e) => e.key === 'Escape' && closeBooking();
    document.addEventListener('keydown', esc);
    document.body.classList.add('no-scroll');
    return () => {
      document.removeEventListener('keydown', esc);
      document.body.classList.remove('no-scroll');
    };
  }, [booking.open, closeBooking]);

  if (!booking.open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && closeBooking()}>
      <div className="modal hotline" role="dialog" aria-modal="true" aria-label="حجز موعد">
        <Img className="modal-img" src="/uploads/2026/08/Image-1.png" alt="" />
        <p className="modal-note">يتم الحجز الآن عن طريق الخط الساخن</p>
        <a className="modal-hotline" href={`tel:${hotline}`} dir="ltr"><Icon name="phone" size={26} /><span>{hotline}</span></a>
        <p className="modal-tap">اضغط على الرقم للاتصال</p>
        <button className="btn btn-primary modal-btn" onClick={closeBooking} autoFocus>إغلاق</button>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api';
import { useSite } from '../../context/SiteContext';
import { formatPhone } from '../../lib/phone';
import MenuSelect from '../MenuSelect';

export default function BookingsTab({ onChange }) {
  const { t } = useTranslation();
  const { config } = useSite();
  const statuses = config ? config.bookingStatuses : [];
  const [bookings, setBookings] = useState(null);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const load = () => api.adminBookings().then(setBookings).catch(() => setBookings([]));

  useEffect(() => {
    load();
  }, []);

  const changeStatus = async (id, status) => {
    setError('');
    try {
      await api.adminUpdateBooking(id, status);
      await load();
      onChange();
    } catch (err) {
      setError(err.message);
    }
  };

  const term = search.trim().toLowerCase();
  const shown = bookings
    ? bookings.filter(b => (!filter || b.status === filter)
      && (!term || [b.reference, b.full_name, b.email].some(v => v.toLowerCase().includes(term))))
    : null;

  return (
    <div className="manage">
      {error && <div className="alert alert-error alert-wide" role="alert">{error}</div>}
      <div className="manage-head">
        <h2>{t('admin.bookings.heading')}</h2>
        <div className="field-inline">
          <label htmlFor="status-filter">{t('admin.bookings.show')}</label>
          <MenuSelect id="status-filter" className="menu-field" value={filter} onChange={setFilter}
            options={[{ value: '', label: t('admin.bookings.allStatuses') }, ...statuses.map(s => ({ value: s, label: t(`status.${s}`) }))]} />
        </div>
        <div className="field-inline">
          <label htmlFor="booking-search">{t('admin.bookings.search')}</label>
          <input id="booking-search" type="search" value={search} placeholder={t('admin.bookings.searchPlaceholder')}
            onChange={e => setSearch(e.target.value)} />
        </div>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t('admin.bookings.headers.reference')}</th>
              <th>{t('admin.bookings.headers.customer')}</th>
              <th>{t('admin.bookings.headers.package')}</th>
              <th>{t('admin.bookings.headers.travelDate')}</th>
              <th>{t('admin.bookings.headers.travellers')}</th>
              <th>{t('admin.bookings.headers.status')}</th>
              <th>{t('admin.bookings.headers.payment')}</th>
              <th>{t('admin.bookings.headers.update')}</th>
            </tr>
          </thead>
          <tbody>
            {shown === null && <tr><td colSpan={8}>{t('common.loading')}</td></tr>}
            {shown?.length === 0 && <tr><td colSpan={8}>{t('admin.bookings.none')}</td></tr>}
            {shown?.map(b => (
              <tr key={b.id}>
                <td className="booking-ref">{b.reference}</td>
                <td>{b.full_name}<br /><span className="muted small">{b.email}<br />{formatPhone(b.phone)}</span></td>
                <td>{b.package_title}<br /><span className="muted small">{b.destination_name}</span></td>
                <td>{b.travel_date}</td>
                <td>{b.travellers}</td>
                <td><span className={`status-pill status-${b.status}`}>{t(`status.${b.status}`)}</span></td>
                <td><span className={`status-pill status-pay-${b.paid ? 'Paid' : 'Unpaid'}`}>{t(`payment.status.${b.paid ? 'Paid' : 'Unpaid'}`)}</span></td>
                <td>
                  <MenuSelect className="menu-field" label={t('admin.bookings.statusFor', { id: b.id })} buttonLabel={`${t('admin.bookings.statusFor', { id: b.id })}: ${t(`status.${b.status}`)}`}
                    value={b.status} onChange={(status) => changeStatus(b.id, status)}
                    options={statuses.map(s => ({ value: s, label: t(`status.${s}`) }))} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

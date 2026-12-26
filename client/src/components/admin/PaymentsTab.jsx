import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, formatCurrency } from '../../api';
import MenuSelect from '../MenuSelect';

export default function PaymentsTab() {
  const { t, i18n } = useTranslation();
  const [payments, setPayments] = useState(null);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    api.adminPayments().then(setPayments).catch(() => setPayments([]));
  }, []);

  const shown = payments ? payments.filter(p => !filter || p.status === filter) : null;
  const paidTotal = payments ? payments.filter(p => p.status === 'Paid').reduce((sum, p) => sum + p.amount, 0) : 0;
  const when = (iso) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso.replace(' ', 'T') + 'Z'));

  return (
    <div className="manage">
      <div className="manage-head">
        <h2>{t('admin.payments.heading')}</h2>
        <div className="field-inline">
          <label htmlFor="payment-filter">{t('admin.payments.show')}</label>
          <MenuSelect id="payment-filter" className="menu-field" value={filter} onChange={setFilter}
            options={[{ value: '', label: t('admin.payments.allStatuses') }, ...['Paid', 'Created', 'Failed', 'Cancelled'].map(s => ({ value: s, label: t(`payment.status.${s}`) }))]} />
        </div>
      </div>
      <p className="muted">{t('admin.payments.total', { amount: formatCurrency(paidTotal) })}</p>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t('admin.payments.headers.reference')}</th>
              <th>{t('admin.payments.headers.booking')}</th>
              <th>{t('admin.payments.headers.customer')}</th>
              <th>{t('admin.payments.headers.amount')}</th>
              <th>{t('admin.payments.headers.method')}</th>
              <th>{t('admin.payments.headers.status')}</th>
              <th>{t('admin.payments.headers.date')}</th>
            </tr>
          </thead>
          <tbody>
            {shown === null && <tr><td colSpan={7}>{t('common.loading')}</td></tr>}
            {shown?.length === 0 && <tr><td colSpan={7}>{t('admin.payments.none')}</td></tr>}
            {shown?.map(p => (
              <tr key={p.reference}>
                <td className="booking-ref">{p.reference}</td>
                <td className="booking-ref">{p.bookingReference}</td>
                <td>{p.customer}<br /><span className="muted small">{p.email}</span></td>
                <td>{formatCurrency(p.amount)}</td>
                <td>{p.cardLast4 ? t('payment.card', { brand: p.cardBrand, last4: p.cardLast4 }) : t(`payment.provider.${p.provider}`)}</td>
                <td>
                  <span className={`status-pill status-pay-${p.status}`}>{t(`payment.status.${p.status}`)}</span>
                  {p.failureReason && <><br /><span className="muted small">{p.failureReason}</span></>}
                </td>
                <td>{when(p.paidAt || p.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

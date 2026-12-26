import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, formatCurrency } from '../api';
import { useAuth } from '../context/AuthContext';
import PayButton from '../components/PayButton';
import usePageMeta from '../hooks/usePageMeta';
import { LoginRedirect } from '../lib/access';
import NoticePage from '../components/NoticePage';

const POLLS = 8; // the gateway can take a few seconds to confirm

export default function PaymentResultPage() {
  const { t, i18n } = useTranslation();
  usePageMeta(t('meta.paymentResult.title'), t('meta.paymentResult.description'));
  const { reference } = useParams();
  const { user, loading } = useAuth();
  const [payment, setPayment] = useState(null);
  const [missing, setMissing] = useState(false);
  const [polls, setPolls] = useState(0);

  const load = useCallback(() => api.getPayment(reference).then(setPayment).catch(() => setMissing(true)), [reference]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  // the result is read from the server, never from the address, so it cannot be faked in the browser
  useEffect(() => {
    if (payment?.status !== 'Created' || polls >= POLLS) return undefined;
    const timer = setTimeout(() => { setPolls(n => n + 1); load(); }, 2000);
    return () => clearTimeout(timer);
  }, [payment, polls, load]);

  if (loading) return <p className="container">{t('common.loading')}</p>;
  if (!user) return <LoginRedirect />;
  if (missing) {
    return (
      <NoticePage
        eyebrow={t('notFound.eyebrow')} heading={t('payment.notFoundHeading')} text={t('payment.notFoundText')}
        actions={[{ to: '/my-bookings', label: t('confirmation.viewBookings') }, { to: '/', label: t('notFound.home') }]}
      />
    );
  }
  if (!payment) return <p className="container">{t('common.loading')}</p>;

  const when = (iso) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(iso.replace(' ', 'T') + 'Z'));
  const travel = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'full' }).format(new Date(`${payment.travelDate}T00:00:00`));
  const paid = payment.status === 'Paid';
  const waiting = payment.status === 'Created';
  const rows = [
    ['paymentRef', payment.reference],
    ['bookingRef', payment.bookingReference],
    ['package', payment.package],
    ['destination', payment.destination],
    ['travelDate', travel],
    ['travellers', payment.travellers],
    ['amount', payment.amountShown ? `${formatCurrency(payment.amount)} (${payment.amountShown})` : formatCurrency(payment.amount)],
    ...(paid ? [
      ['paidOn', when(payment.paidAt)],
      ['method', payment.cardLast4 ? t('payment.card', { brand: payment.cardBrand, last4: payment.cardLast4 }) : t(`payment.provider.${payment.provider}`)],
    ] : []),
  ];

  return (
    <>
      <div className="page-header">
        <div className="container">
          <p className="eyebrow">{t(`payment.result.${payment.status}.eyebrow`)}</p>
          <h1>{t(`payment.result.${payment.status}.heading`)}</h1>
          <p>{t(`payment.result.${payment.status}.intro`)}</p>
        </div>
      </div>

      <section className="container">
        <div className="confirm-card receipt">
          {payment.testMode && <p className="test-note" role="note">{t('payment.testNote')}</p>}

          <h2>{paid ? t('payment.receiptTitle') : t('payment.detailsTitle')}</h2>
          <dl className="confirm-details">
            {rows.map(([key, value]) => (
              <div key={key}>
                <dt>{t(`payment.rows.${key}`)}</dt>
                <dd>{value}</dd>
              </div>
            ))}
            <div>
              <dt>{t('payment.rows.status')}</dt>
              <dd><span className={`status-pill status-pay-${payment.status}`}>{t(`payment.status.${payment.status}`)}</span></dd>
            </div>
          </dl>

          {!paid && !waiting && payment.failureReason && <p className="error-line" role="alert">{payment.failureReason}</p>}
          {waiting && <p role="status">{t('payment.waiting')}</p>}

          <div className="confirm-actions no-print">
            {paid && <button type="button" className="btn btn-primary" onClick={() => window.print()}>{t('payment.print')}</button>}
            {(payment.status === 'Failed' || payment.status === 'Cancelled') && (
              <PayButton bookingId={payment.bookingId} amount={payment.amount} shown={payment.amountShown || null} />
            )}
            {waiting && polls >= POLLS && (
              <button type="button" className="btn btn-primary" onClick={() => { setPolls(0); load(); }}>{t('payment.checkAgain')}</button>
            )}
            <Link to="/my-bookings" className="btn btn-outline">{t('confirmation.viewBookings')}</Link>
          </div>
        </div>
      </section>
    </>
  );
}

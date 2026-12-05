import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, formatCurrency } from '../api';
import { goToGateway } from '../lib/checkout';

// "Pay now" for one booking; `short` drops the amount for tight places like a table cell. The server works out the amount and says where to send the customer.
export default function PayButton({ bookingId, amount, className = 'btn btn-primary', short = false }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      const payment = await api.createPayment(bookingId);
      goToGateway(payment.checkout);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={pay} disabled={busy}>
        {busy ? t('payment.opening') : short ? t('payment.payShort') : t('payment.payNow', { amount: formatCurrency(amount) })}
      </button>
      {error && <p className="error-line" role="alert">{error}</p>}
    </>
  );
}

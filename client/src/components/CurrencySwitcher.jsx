import { useTranslation } from 'react-i18next';
import { useCurrency } from '../context/CurrencyContext';
import MenuSelect from './MenuSelect';

export default function CurrencySwitcher({ idSuffix = '' }) {
  const { t } = useTranslation();
  const { currency, choose, list } = useCurrency();
  // if the list did not load only LKR is shown
  const codes = list.length > 0 ? list : [{ code: 'LKR' }];
  const options = codes.map(c => ({ value: c.code, label: c.code }));

  return (
    <MenuSelect
      id={`currency${idSuffix}`} className="currency-switcher" align="right" label={t('currency.label')} buttonLabel={`${t('currency.label')}: ${currency}`}
      value={currency} options={options} onChange={choose} disabled={options.length < 2}
    >
      {currency}
    </MenuSelect>
  );
}

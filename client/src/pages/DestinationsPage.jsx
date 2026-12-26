import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import PackageCard from '../components/PackageCard';
import MenuSelect from '../components/MenuSelect';
import usePageMeta from '../hooks/usePageMeta';
import CurrencyNote from '../components/CurrencyNote';
import { useCurrency } from '../context/CurrencyContext';

export default function DestinationsPage() {
  const { t } = useTranslation();
  usePageMeta(t('meta.destinations.title'), t('meta.destinations.description'));
  const { currency } = useCurrency();
  const [searchParams, setSearchParams] = useSearchParams();
  const [destinations, setDestinations] = useState([]);
  const [categories, setCategories] = useState([]);
  const [packages, setPackages] = useState(null);

  const [destination, setDestination] = useState(searchParams.get('destination') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [maxDuration, setMaxDuration] = useState(searchParams.get('maxDuration') || '');
  const [q, setQ] = useState(searchParams.get('q') || '');

  const [applied, setApplied] = useState({ destination, category, maxPrice, maxDuration, q });

  useEffect(() => {
    api.getDestinations().then(setDestinations).catch(() => setDestinations([]));
    api.getCategories().then(setCategories).catch(() => setCategories([]));
  }, []);

  // a price typed in one currency means nothing in another, so the price filter is cleared when the currency changes
  const lastCurrency = useRef(currency);
  useEffect(() => {
    if (lastCurrency.current === currency) return;
    lastCurrency.current = currency;
    setMaxPrice('');
    setApplied(a => ({ ...a, maxPrice: '' }));
    setSearchParams(prev => { const next = new URLSearchParams(prev); next.delete('maxPrice'); return next; }, { replace: true });
  }, [currency, setSearchParams]);

  useEffect(() => {
    let current = true;
    api.getPackages(applied).then(list => current && setPackages(list)).catch(() => current && setPackages([]));
    return () => { current = false; };
  }, [applied, currency]);

  const applyFilters = (e) => {
    e.preventDefault();
    const params = { destination, category, maxPrice, maxDuration, q };
    setSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v)));
    setPackages(null);
    setApplied(params);
  };

  const clearFilters = () => {
    setDestination(''); setCategory(''); setMaxPrice(''); setMaxDuration(''); setQ('');
    setSearchParams({});
    setPackages(null);
    setApplied({});
  };

  return (
    <>
      <div className="page-header page-header-slim">
        <div className="container">
          <p className="eyebrow">{t('destinations.eyebrow')}</p>
          <h1>{t('destinations.heading')}</h1>
          <p>{t('destinations.intro')}</p>
        </div>
      </div>

      <section className="container">
        <form className="filters" onSubmit={applyFilters}>
          <div className="field">
            <label htmlFor="f-destination">{t('destinations.filters.destination')}</label>
            <MenuSelect id="f-destination" className="menu-field" value={String(destination)} onChange={setDestination}
              options={[{ value: '', label: t('destinations.filters.allDestinations') }, ...destinations.map(d => ({ value: String(d.id), label: `${d.name}, ${d.country}` }))]} />
          </div>
          <div className="field">
            <label htmlFor="f-category">{t('destinations.filters.category')}</label>
            <MenuSelect id="f-category" className="menu-field" value={category} onChange={setCategory}
              options={[{ value: '', label: t('destinations.filters.allCategories') }, ...categories.map(c => ({ value: c, label: c }))]} />
          </div>
          <div className="field">
            <label htmlFor="f-maxprice">{t('destinations.filters.maxPrice', { currency })}</label>
            <input type="number" id="f-maxprice" min="0" step={currency === 'LKR' ? 5000 : 1}
              placeholder={currency === 'LKR' ? t('destinations.filters.maxPricePlaceholder') : t('destinations.filters.anyPrice')}
              value={maxPrice} onChange={e => setMaxPrice(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="f-maxduration">{t('destinations.filters.maxDuration')}</label>
            <input type="number" id="f-maxduration" min="1" placeholder={t('destinations.filters.maxDurationPlaceholder')}
              value={maxDuration} onChange={e => setMaxDuration(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="f-q">{t('destinations.filters.keyword')}</label>
            <input type="text" id="f-q" placeholder={t('destinations.filters.keywordPlaceholder')}
              value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <div className="filter-actions">
            <button type="submit" className="btn btn-primary btn-sm">{t('destinations.filters.apply')}</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={clearFilters}>{t('common.clear')}</button>
          </div>
        </form>

        <p className="result-count">
          {packages === null ? t('common.loading') : t('destinations.found', { count: packages.length })}
        </p>
        <CurrencyNote />
        <h2 className="sr-only">{t('destinations.resultsHeading')}</h2>
        <div className="grid package-grid">
          {packages?.length === 0 && <p>{t('destinations.none')}</p>}
          {packages?.map(p => <PackageCard key={p.id} pkg={p} />)}
        </div>
      </section>
    </>
  );
}

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import DestinationImage from './DestinationImage';

const SECONDS = 6;

export default function HeroSlider({ slides }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const count = slides.length;

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = (e) => setReduced(e.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);

  useEffect(() => {
    if (count < 2 || paused || reduced) return undefined;
    const timer = setTimeout(() => setIndex(i => (i + 1) % count), SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [index, count, paused, reduced]);

  const current = count ? index % count : 0;
  const go = (n) => setIndex((n + count) % count);

  return (
    <div className="slider" role="group" aria-roledescription={t('home.slider.roleDescription')} aria-label={t('home.slider.label')}>
      <div className="slider-photos" aria-hidden="true">
        {slides.map((d, i) => (
          <div className={`slide${i === current ? ' active' : ''}`} key={d.id}>
            <DestinationImage photo={d.photo} place={d.name} decorative eager={i === 0} sizes="100vw" />
          </div>
        ))}
      </div>

      {count > 0 && (
        <div className="slider-bar">
          <p className="slide-place" aria-live={paused || reduced ? 'polite' : 'off'}>
            <span className="slide-count">{String(current + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}</span>
            <strong>{slides[current].name}</strong>
            <span>{slides[current].country}</span>
          </p>
          <div className="slider-controls">
            <button type="button" onClick={() => go(current - 1)} aria-label={t('home.slider.previous')}>←</button>
            <button type="button" onClick={() => setPaused(p => !p)} aria-pressed={paused}
              aria-label={paused ? t('home.slider.play') : t('home.slider.pause')}>{paused ? '▶' : '❚❚'}</button>
            <button type="button" onClick={() => go(current + 1)} aria-label={t('home.slider.next')}>→</button>
          </div>
          <div className="slider-dots">
            {slides.map((d, i) => (
              <button type="button" key={d.id} className={i === current ? 'on' : ''} onClick={() => go(i)}
                aria-label={t('home.slider.goTo', { name: d.name })} aria-current={i === current ? 'true' : undefined} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

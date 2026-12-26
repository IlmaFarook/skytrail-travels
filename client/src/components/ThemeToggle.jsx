import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import MenuSelect from './MenuSelect';

const MODES = ['system', 'light', 'dark'];

const icons = {
  light: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>,
  dark: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" /></svg>,
  system: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>,
};

function savedMode() {
  try {
    const saved = localStorage.getItem('theme');
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch { return 'system'; }
}

// /theme.js sets the first theme before the page paints; this menu changes and remembers it.
export default function ThemeToggle() {
  const { t } = useTranslation();
  const [mode, setMode] = useState(savedMode);

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      document.documentElement.dataset.theme = mode === 'system' ? (query.matches ? 'dark' : 'light') : mode;
    };
    apply();
    if (mode !== 'system') return undefined;
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [mode]);

  const choose = (next) => {
    try {
      if (next === 'system') localStorage.removeItem('theme');
      else localStorage.setItem('theme', next);
    } catch { /* storage blocked */ }
    setMode(next);
  };

  const options = MODES.map(m => ({ value: m, label: t(`theme.${m}`), icon: icons[m] }));
  const deviceIsDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const shown = mode === 'system' ? (deviceIsDark ? 'dark' : 'light') : mode;

  return (
    <MenuSelect className="theme-toggle" align="right" label={t('theme.label')} value={mode} options={options} onChange={choose}>
      {icons[shown]}
    </MenuSelect>
  );
}

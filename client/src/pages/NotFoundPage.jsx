import { useTranslation } from 'react-i18next';
import NoticePage from '../components/NoticePage';
import usePageMeta from '../hooks/usePageMeta';

export default function NotFoundPage() {
  const { t } = useTranslation();
  usePageMeta(t('meta.notFound.title'));

  return (
    <NoticePage
      eyebrow={t('notFound.eyebrow')} heading={t('notFound.heading')} text={t('notFound.intro')}
      search tryText={t('notFound.try')}
      actions={[{ to: '/', label: t('notFound.home') }, { to: '/destinations', label: t('notFound.browse') }]}
      links={[
        { to: '/destinations', label: t('nav.destinations') },
        { to: '/gallery', label: t('nav.gallery') },
        { to: '/about', label: t('nav.about') },
      ]}
    />
  );
}

import { Component } from 'react';
import i18n from '../i18n';
import NoticePage from './NoticePage';

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <NoticePage
        alert code="500" eyebrow={i18n.t('pageError.eyebrow')} heading={i18n.t('pageError.heading')} text={i18n.t('pageError.text')}
        actions={[{ label: i18n.t('pageError.reload'), onClick: () => window.location.reload() }, { href: '/', label: i18n.t('notFound.home') }]}
      />
    );
  }
}

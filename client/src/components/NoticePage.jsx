import { Link } from 'react-router-dom';
import SearchBox from './SearchBox';

// actions: { label, to | href | onClick }, the first one is the main button
export default function NoticePage({ code = '404', eyebrow, heading, text, actions = [], links = [], search = false, tryText, alert = false }) {
  const button = (a, i) => {
    const className = `btn ${i === 0 ? 'btn-primary' : 'btn-outline'}`;
    if (a.to) return <Link key={a.label} to={a.to} className={className}>{a.label}</Link>;
    if (a.href) return <a key={a.label} href={a.href} className={className}>{a.label}</a>;
    return <button key={a.label} type="button" className={className} onClick={a.onClick}>{a.label}</button>;
  };

  return (
    <section className="container not-found" role={alert ? 'alert' : undefined}>
      <div className="not-found-art" aria-hidden="true">
        <span className="nf-digit">{code[0]}</span>
        <svg className="nf-compass" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeWidth="6" />
          <path d="M26 74 C36 38 74 30 94 56" fill="none" stroke="var(--terracotta)" strokeWidth="5" strokeDasharray="2 11" strokeLinecap="round" />
          <circle cx="26" cy="74" r="6" fill="currentColor" />
          <path d="M94 56 l-12 -2 6 12z" fill="var(--terracotta)" />
        </svg>
        <span className="nf-digit">{code[2]}</span>
      </div>

      <div className="not-found-copy">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{heading}</h1>
        <p className="lede">{text}</p>
        {search && <SearchBox />}
        {tryText && <p className="not-found-try">{tryText}</p>}
        <div className="not-found-actions">{actions.map(button)}</div>
        {links.length > 0 && (
          <ul className="not-found-links">
            {links.map(l => <li key={l.to}><Link to={l.to}>{l.label}</Link></li>)}
          </ul>
        )}
      </div>
    </section>
  );
}

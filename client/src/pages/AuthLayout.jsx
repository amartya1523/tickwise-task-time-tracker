import Logo from '../components/Logo.jsx';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <Logo />
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
        {children}
        <p className="auth-footer">{footer}</p>
      </div>
      <aside className="auth-aside" aria-hidden="true">
        <div className="auth-aside-inner">
          <p className="eyebrow">Plan · Track · Review</p>
          <h2>Know exactly where your day went.</h2>
          <ul>
            <li>Type a rough note, get a clear task</li>
            <li>One-click timer that survives reloads</li>
            <li>Daily and weekly summaries</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}

export function FieldError({ details, field }) {
  const msg = details?.find((d) => d.field === field)?.message;
  return msg ? <span className="field-error">{msg}</span> : null;
}

import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import TimerBar from './TimerBar.jsx';
import Logo from './Logo.jsx';

const links = [
  { to: '/', label: 'Today', end: true },
  { to: '/tasks', label: 'Tasks' },
  { to: '/time-logs', label: 'Time logs' },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Logo />
          <nav className="nav" aria-label="Main">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? 'active' : '')}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="user-menu">
            <span className="avatar" title={user.email} aria-hidden="true">{initials}</span>
            <span className="user-name">{user.name}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
              Log out
            </button>
          </div>
        </div>
      </header>
      <TimerBar />
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}

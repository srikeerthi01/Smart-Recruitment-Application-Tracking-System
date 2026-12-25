import React, { useEffect, useRef, useState } from 'react';

import {
  Activity,
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock3,
  Command,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Mail,
  Menu,
  Phone,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UploadCloud,
  UserRound,
  Users,
  X
} from 'lucide-react';

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';

/* ---------------- API ---------------- */

const API = (
  import.meta.env.VITE_API_URL || 'http://localhost:4000/api'
).replace(/\/$/, '');

async function api(path, options = {}) {
  const headers = new Headers(options.headers);

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API}${path}`, {
    ...options,
    credentials: 'include',
    headers
  });

  const text = await response.text();

  let data = {};

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      if (response.ok) {
        throw new Error(
          'The API returned an unexpected response. Check VITE_API_URL.'
        );
      }
    }
  }

  if (!response.ok) {
    throw new Error(
      data.error || data.message || `Request failed (${response.status}).`
    );
  }

  return data;
}

function normalizeUser(user) {
  if (!user) return null;

  return {
    ...user,
    full_name: user.full_name ?? user.fullName ?? '',
    company_id: user.company_id ?? user.companyId ?? null
  };
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function formatDate(value) {
  if (!value) return '—';

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString();
}

function initial(value, fallback = 'U') {
  return String(value || fallback).slice(0, 1).toUpperCase();
}

function statusClass(value) {
  return String(value || 'unknown')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-');
}

/* ---------------- Routing ---------------- */

const ROLE_PAGES = {
  admin: ['overview', 'users', 'jobs', 'analytics', 'settings'],
  hr: ['overview', 'jobs', 'pipeline', 'interviews', 'offers', 'analytics'],
  candidate: ['overview', 'jobs', 'applications', 'profile', 'settings']
};

const NAV_ITEMS = {
  admin: [
    ['overview', 'Overview', LayoutDashboard],
    ['users', 'People & access', Users],
    ['jobs', 'Job management', BriefcaseBusiness],
    ['analytics', 'Hiring analytics', ChartNoAxesCombined],
    ['settings', 'System settings', Settings]
  ],
  hr: [
    ['overview', 'Overview', LayoutDashboard],
    ['jobs', 'Job management', BriefcaseBusiness],
    ['pipeline', 'Candidate pipeline', FolderKanban],
    ['interviews', 'Interviews', CalendarDays],
    ['offers', 'Offers & onboarding', FileCheck2],
    ['analytics', 'Hiring analytics', ChartNoAxesCombined]
  ],
  candidate: [
    ['overview', 'Overview', LayoutDashboard],
    ['jobs', 'Explore jobs', BriefcaseBusiness],
    ['applications', 'My applications', ClipboardList],
    ['profile', 'My profile', UserRound]
  ]
};

function validPage(role, page) {
  return ROLE_PAGES[role]?.includes(page) ? page : 'overview';
}

function routeFor(role, page = 'overview') {
  const nextPage = validPage(role, page);

  return `/${role}/${nextPage === 'overview' ? 'dashboard' : nextPage}`;
}

function pageFromPath(role, pathname) {
  const parts = pathname.split('/').filter(Boolean);

  if (parts[0] !== role) return 'overview';

  return validPage(
    role,
    parts[1] === 'dashboard' ? 'overview' : parts[1]
  );
}

/* ---------------- Shared components ---------------- */

function Loading({ text = 'Preparing your workspace', compact = false }) {
  return (
    <div className={`loading ${compact ? 'loading-compact' : ''}`}>
      <div className="loader" />
      <span>{text}</span>
    </div>
  );
}

function Notice({ notice, onClose }) {
  if (!notice?.text) return null;

  return (
    <div
      className={`toast ${notice.type === 'error' ? 'toast-error' : ''}`}
      role={notice.type === 'error' ? 'alert' : 'status'}
      aria-live="polite"
    >
      {notice.type === 'error' ? <X size={18} /> : <Check size={18} />}
      <span>{notice.text}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
      >
        <X size={16} />
      </button>
    </div>
  );
}

function EmptyState({ icon: Icon, title, text, action, onClick }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Icon size={24} />
      </div>
      <b>{title}</b>
      <p>{text}</p>

      {action && (
        <button type="button" className="text-btn" onClick={onClick}>
          {action}
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  );
}

function PageHeading({ eyebrow, title, subtitle, action, actionLabel }) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow dark">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>

      {action && (
        <button type="button" className="primary-btn" onClick={action}>
          <Plus size={17} />
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}

function PanelHeading({ title, subtitle, children }) {
  return (
    <div className="panel-head">
      <div>
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

function StatCard({
  label,
  value,
  change,
  icon: Icon,
  tone = 'purple',
  foot
}) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tone}`}>
        <Icon size={20} />
      </div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value ?? '—'}</div>
      <div className="stat-foot">
        {change && (
          <span className="positive">
            <ArrowUpRight size={14} />
            {change}
          </span>
        )}
        {foot}
      </div>
    </div>
  );
}

function FormField({ label, children, className = '' }) {
  return (
    <label className={`form-field ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

function StatusPill({ status }) {
  return (
    <span className={`status-pill ${statusClass(status)}`}>
      {status || 'Unknown'}
    </span>
  );
}

function ApplicationRow({ app }) {
  const stages = ['Applied', 'Screening', 'Interview', 'Selected', 'Offered'];

  const index =
    app.status === 'Hired'
      ? stages.length - 1
      : stages.indexOf(app.status);

  return (
    <div className="application-row">
      <div className="company-logo small">
        {initial(app.company_name, 'C')}
      </div>

      <div className="application-info">
        <b>{app.title || 'Job application'}</b>
        <small>
          {app.company_name || 'Organization'}
          {app.location ? ` · ${app.location}` : ''}
        </small>
      </div>

      <div
        className="stage-track"
        aria-label={`Current stage: ${app.status || 'Unknown'}`}
      >
        {stages.map((stage, i) => (
          <span
            key={stage}
            className={i <= index ? 'reached' : ''}
            title={stage}
          />
        ))}
      </div>

      <StatusPill status={app.status} />
      <small className="date-text">{formatDate(app.applied_at)}</small>
    </div>
  );
}

function HeroBanner({
  tag,
  title,
  emphasis,
  text,
  action,
  actionLabel,
  icon: Icon = Sparkles
}) {
  return (
    <div className="welcome-banner">
      <div className="banner-content">
        <div className="banner-tag">
          <Icon size={15} />
          {tag}
        </div>
        <h2>
          {title}
          <br />
          <em>{emphasis}</em>
        </h2>
        <p>{text}</p>

        {action && (
          <button type="button" className="light-btn" onClick={action}>
            {actionLabel}
            <ChevronRight size={16} />
          </button>
        )}
      </div>

      <div className="banner-art" aria-hidden="true">
        <div className="art-ring ring-a" />
        <div className="art-ring ring-b" />
        <div className="art-card">
          <Icon size={24} />
          <b>People first.</b>
          <span>Every step connected.</span>
        </div>
      </div>
    </div>
  );
}

function Modal({ title, onClose, children }) {
  const containerRef = useRef(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    const container = containerRef.current;

    const getFocusable = () =>
      Array.from(
        container?.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex="0"]'
        ) || []
      );

    (getFocusable()[0] || container)?.focus();

    function handleKey(event) {
      if (event.key === 'Escape') {
        closeRef.current();
      }

      if (event.key !== 'Tab') return;

      const elements = getFocusable();
      const first = elements[0];
      const last = elements[elements.length - 1];

      if (!first) {
        event.preventDefault();
        container?.focus();
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
      previousFocus?.focus?.();
    };
  }, []);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={containerRef}
        className="apply-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  );
}

/* ---------------- Main app ---------------- */

export default function App() {
  const [pathname, setPathname] = useState(window.location.pathname);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);

    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Do not let /auth/me redirect away from a verification link.
  if (pathname.replace(/\/$/, '') === '/verify-email') {
    return <VerifyScreen />;
  }

  return <WorkspaceApp />;
}

function WorkspaceApp() {
  const [user, setUser] = useState(null);
  const [page, setPageState] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [mobile, setMobile] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [notice, setNotice] = useState(null);

  const searchRef = useRef(null);
  const noticeTimer = useRef(null);

  const notify = (text, type = 'success') => {
    window.clearTimeout(noticeTimer.current);
    setNotice({ text, type });

    noticeTimer.current = window.setTimeout(() => {
      setNotice(null);
    }, 6500);
  };

  useEffect(() => {
    return () => window.clearTimeout(noticeTimer.current);
  }, []);

  useEffect(() => {
    let active = true;

    api('/auth/me')
      .then(data => {
        if (!active) return;

        const authenticatedUser = normalizeUser(data.user);

        if (!authenticatedUser) return;

        if (!ROLE_PAGES[authenticatedUser.role]) {
          throw new Error('This account has an unsupported role.');
        }

        const currentPage = pageFromPath(
          authenticatedUser.role,
          window.location.pathname
        );

        setUser(authenticatedUser);
        setPageState(currentPage);

        window.history.replaceState(
          {},
          '',
          routeFor(authenticatedUser.role, currentPage)
        );
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function onPopState() {
      if (!user) return;

      if (window.location.pathname.startsWith('/verify-email')) return;

      const nextPage = pageFromPath(user.role, window.location.pathname);
      setPageState(nextPage);
      setMobile(false);

      const expectedPath = routeFor(user.role, nextPage);

      if (window.location.pathname !== expectedPath) {
        window.history.replaceState({}, '', expectedPath);
      }
    }

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [user]);

  useEffect(() => {
    function onKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }

      if (event.key === 'Escape') setMobile(false);
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const setPage = next => {
    if (!user) return;

    const nextPage = validPage(user.role, next);

    setPageState(nextPage);
    setMobile(false);

    const path = routeFor(user.role, nextPage);

    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  };

  const handleLogin = rawUser => {
    const authenticatedUser = normalizeUser(rawUser);

    if (!authenticatedUser || !ROLE_PAGES[authenticatedUser.role]) {
      throw new Error('The server returned an invalid account.');
    }

    setUser(authenticatedUser);
    setPageState('overview');
    setNotice(null);

    window.history.replaceState(
      {},
      '',
      routeFor(authenticatedUser.role)
    );
  };

  const logout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      await api('/auth/logout', { method: 'POST' });

      setUser(null);
      setPageState('overview');
      setMobile(false);
      setNotice(null);
      window.history.replaceState({}, '', '/');
    } catch (error) {
      notify(
        `Sign out failed: ${error.message} Please try again.`,
        'error'
      );
    } finally {
      setLoggingOut(false);
    }
  };

  if (loading) return <Loading />;

  if (!user) {
    return <AuthScreen onLogin={handleLogin} />;
  }

  const items = NAV_ITEMS[user.role];
  const activeLabel = items.find(item => item[0] === page)?.[1] || 'Overview';

  return (
    <div className="app-shell">
      {mobile && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}

      <aside className={`sidebar ${mobile ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <Command size={20} />
          </div>
          <span>
            talent<span className="brand-dot">.</span>flow
          </span>

          <button
            type="button"
            className="icon-btn mobile-close"
            aria-label="Close navigation"
            onClick={() => setMobile(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="workspace-switch">
          <div className="workspace-icon">
            <Building2 size={17} />
          </div>

          <div>
            <b>
              {user.role === 'candidate'
                ? 'Candidate space'
                : user.role === 'admin'
                ? 'Platform control'
                : 'People operations'}
            </b>
            <small>
              {user.role === 'candidate'
                ? 'Personal workspace'
                : 'Recruitment workspace'}
            </small>
          </div>

          <ChevronDown size={15} />
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav aria-label="Workspace navigation">
          {items.map(([id, label, Icon]) => (
            <button
              type="button"
              key={id}
              className={`nav-item ${page === id ? 'active' : ''}`}
              aria-current={page === id ? 'page' : undefined}
              onClick={() => setPage(id)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <Sparkles size={19} />
            <b>Need a hand?</b>
            <p>Keep your hiring journey organized in one workspace.</p>

            <button
              type="button"
              onClick={() => notify('The workspace guide is not available yet.')}
            >
              Open guide <ChevronRight size={14} />
            </button>
          </div>

          <button
            type="button"
            className="nav-item"
            onClick={() => {
              if (user.role === 'admin' || user.role === 'candidate') {
                setPage('settings');
              } else {
                notify('Workspace settings are managed by your administrator.');
              }
            }}
          >
            <Settings size={18} />
            Settings
          </button>

          <div className="user-mini">
            <div className="avatar">{initial(user.full_name)}</div>
            <div className="user-meta">
              <b>{user.full_name || 'Account'}</b>
              <small>{user.role}</small>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={logout}
              disabled={loggingOut}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn menu-btn"
              aria-label="Open navigation"
              aria-expanded={mobile}
              onClick={() => setMobile(true)}
            >
              <Menu size={21} />
            </button>

            <div className="crumb">
              Workspace <ChevronRight size={14} />
              <b>{activeLabel}</b>
            </div>
          </div>

          <div className="top-actions">
            <form
              className="searchbox"
              onSubmit={event => {
                event.preventDefault();
                notify('Global search is not connected yet.');
              }}
            >
              <Search size={16} />
              <input
                ref={searchRef}
                aria-label="Search workspace"
                placeholder="Search anything..."
              />
              <kbd>⌘ K</kbd>
            </form>

            <button
              type="button"
              className="icon-btn notification"
              aria-label="Notifications"
              onClick={() => notify('The notification inbox is not connected yet.')}
            >
              <Bell size={19} />
            </button>

            <div className="avatar avatar-small">
              {initial(user.full_name)}
            </div>
          </div>
        </header>

        <section className="content">
          {user.role === 'candidate' ? (
            <CandidateDashboard
              user={user}
              page={page}
              setPage={setPage}
              notify={notify}
            />
          ) : user.role === 'admin' ? (
            <AdminDashboard
              page={page}
              setPage={setPage}
              notify={notify}
            />
          ) : (
            <HRDashboard
              page={page}
              setPage={setPage}
              notify={notify}
            />
          )}
        </section>
      </main>

      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
}

/* ---------------- Email verification ---------------- */

function VerifyScreen() {
  const [message, setMessage] = useState('Verifying your email...');
  const [state, setState] = useState('loading');
  const requestRef = useRef(null);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token');

    if (!token) {
      setMessage('The verification link is missing its token.');
      setState('error');
      return;
    }

    let active = true;

    if (!requestRef.current) {
      requestRef.current = api('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token })
      });
    }

    requestRef.current
      .then(data => {
        if (!active) return;
        setMessage(data.message || 'Your email has been verified.');
        setState('success');
      })
      .catch(error => {
        if (!active) return;
        setMessage(error.message);
        setState('error');
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="verify-page">
      <div className="verify-card">
        <div className="auth-panel-icon">
          <ShieldCheck size={25} />
        </div>

        <h2>{state === 'success' ? 'Email verified' : 'Email verification'}</h2>
        <p role="status">{message}</p>

        {state === 'loading' && <div className="loader" />}

        <a href="/">
          Return to sign in <ChevronRight size={16} />
        </a>
      </div>
    </div>
  );
}

/* ---------------- Authentication ---------------- */

function AuthInput({
  id,
  label,
  icon: Icon,
  value,
  onChange,
  children,
  ...props
}) {
  return (
    <div className="auth-input-group">
      <label htmlFor={id}>{label}</label>
      <div className="auth-field">
        <Icon size={18} aria-hidden="true" />
        <input
          id={id}
          name={id}
          value={value}
          onChange={onChange}
          {...props}
        />
        {children}
      </div>
    </div>
  );
}

function AuthScreen({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [developmentUrl, setDevelopmentUrl] = useState('');

  const [form, setForm] = useState({
    email: '',
    password: '',
    fullName: '',
    role: 'candidate',
    companyName: '',
    phone: '',
    employeeId: '',
    jobTitle: '',
    department: ''
  });

  const update = (key, value) => {
    setForm(previous => ({ ...previous, [key]: value }));
  };

  async function submit(event) {
    event.preventDefault();
    if (busy) return;

    setError('');
    setSuccess('');
    setDevelopmentUrl('');
    setBusy(true);

    try {
      if (mode === 'register') {
        const data = await api('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            email: form.email.trim(),
            fullName: form.fullName.trim()
          })
        });

        setSuccess(
          data.message ||
            'Account created. Check your email to verify your account.'
        );

        if (import.meta.env.DEV && data.developmentVerificationUrl) {
          try {
            const url = new URL(
              data.developmentVerificationUrl,
              window.location.origin
            );

            if (['http:', 'https:'].includes(url.protocol)) {
              setDevelopmentUrl(url.href);
            }
          } catch {
            // Ignore malformed development links.
          }
        }

        setMode('login');
        setShowPassword(false);
        setForm(previous => ({ ...previous, password: '' }));
      } else {
        const data = await api('/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: form.email.trim(),
            password: form.password
          })
        });

        onLogin(data.user);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  const switchMode = () => {
    if (busy) return;

    setMode(previous => (previous === 'login' ? 'register' : 'login'));
    setShowPassword(false);
    setError('');
    setSuccess('');
    setDevelopmentUrl('');
    setForm(previous => ({ ...previous, password: '' }));
  };

  return (
    <div className="auth-page">
      <div className="auth-background" aria-hidden="true">
        <div className="auth-grid-pattern" />
        <div className="auth-glow glow-one" />
        <div className="auth-glow glow-two" />
        <div className="floating-orb orb-one" />
        <div className="floating-orb orb-two" />
        <div className="floating-orb orb-three" />
      </div>

      <section className="auth-left">
        <div className="auth-hero">
          <div className="auth-brand">
            <div className="auth-brand-mark">
              <Command size={22} />
            </div>

            <span className="auth-brand-name">
              talent<span>.</span>flow
            </span>

            <span className="auth-live-pill">
              <i /> HIRING, REIMAGINED
            </span>
          </div>

          <div className="auth-copy">
            <div className="auth-kicker">
              <Sparkles size={15} />
              THE NEXT CHAPTER OF WORK
            </div>

            <h1>
              Find people.
              <br />
              <em>Build</em> possibilities.
            </h1>

            <p>
              One thoughtful workspace for candidates and the teams
              building what comes next.
            </p>

            <div className="auth-feature-row">
              {[
                [ShieldCheck, 'Verified access', 'Identity-first hiring'],
                [Users, 'People centered', 'Every step connected'],
                [TrendingUp, 'Clear progress', 'From apply to offer']
              ].map(([Icon, title, text]) => (
                <div className="auth-feature" key={title}>
                  <Icon size={21} />
                  <b>{title}</b>
                  <small>{text}</small>
                </div>
              ))}
            </div>
          </div>

          <div className="auth-floating-row">
            <div className="floating-feature-card">
              <div className="feature-icon">
                <Check size={18} />
              </div>
              <div>
                <b>Every step, connected</b>
                <small>One hiring journey</small>
              </div>
              <span className="feature-pulse" />
            </div>

            <div className="floating-feature-card float-delayed">
              <div className="feature-icon pink">
                <Sparkles size={18} />
              </div>
              <div>
                <b>Talent meets opportunity</b>
                <small>Built around people</small>
              </div>
            </div>
          </div>
        </div>

        <div className="auth-marquee" aria-hidden="true">
          <div className="marquee-track">
            {[0, 1].map(item => (
              <span key={item}>
                BETTER HIRING ✳ VERIFIED TALENT ✳ CLEAR DECISIONS ✳ PEOPLE FIRST ✳
              </span>
            ))}
          </div>
        </div>

        <div className="auth-footnote">
          © {new Date().getFullYear()} Talentflow · A smarter way to connect.
        </div>
      </section>

      <section className="auth-right">
        <div className="login-card" key={mode}>
          <div className="auth-panel-top">
            <div className="auth-panel-icon">
              <Command size={22} />
            </div>
            <span className="auth-secure">
              <ShieldCheck size={14} />
              SECURE WORKSPACE
            </span>
          </div>

          <div className="auth-panel-heading">
            <div className="auth-step-label">
              {mode === 'login' ? 'WELCOME BACK' : 'YOUR JOURNEY STARTS HERE'}
            </div>

            <h2>
              {mode === 'login'
                ? 'Sign in to your space.'
                : 'Create your account.'}
            </h2>

            <p>
              {mode === 'login'
                ? 'Pick up where your work left off.'
                : 'Join Talentflow and take the next step.'}
            </p>
          </div>

          {success && (
            <div className="auth-success" role="status">
              <Check size={17} />
              <div>
                {success}
                {developmentUrl && (
                  <a href={developmentUrl}>Open development verification link</a>
                )}
              </div>
            </div>
          )}

          <form onSubmit={submit} className="auth-form">
            <fieldset disabled={busy}>
              {mode === 'register' && (
                <>
                  <AuthInput
                    id="fullName"
                    label="Full name"
                    icon={UserRound}
                    required
                    autoComplete="name"
                    placeholder="Your full name"
                    value={form.fullName}
                    onChange={event => update('fullName', event.target.value)}
                  />

                  <div className="auth-input-group">
                    <span className="auth-field-label" id="account-type-label">
                      Account type
                    </span>

                    <div
                      className="auth-role-switch"
                      role="group"
                      aria-labelledby="account-type-label"
                    >
                      <button
                        type="button"
                        className={form.role === 'candidate' ? 'active' : ''}
                        aria-pressed={form.role === 'candidate'}
                        onClick={() => update('role', 'candidate')}
                      >
                        Candidate
                      </button>

                      <button
                        type="button"
                        className={form.role === 'hr' ? 'active' : ''}
                        aria-pressed={form.role === 'hr'}
                        onClick={() => update('role', 'hr')}
                      >
                        HR staff
                      </button>
                    </div>
                  </div>

                  {form.role === 'hr' && (
                    <div className="hr-registration-fields">
                      <div className="auth-hr-note">
                        <ShieldCheck size={16} />
                        <span>
                          HR accounts require email verification and
                          administrator approval before sign-in.
                        </span>
                      </div>

                      {[
                        ['companyName', 'Company name', Building2, 'Registered company name', true],
                        ['employeeId', 'Employee ID', FileText, 'Company-issued employee ID', true],
                        ['jobTitle', 'Job title', BriefcaseBusiness, 'Talent Acquisition Specialist', true],
                        ['department', 'Department', Users, 'Human Resources', false],
                        ['phone', 'Phone number', Phone, 'Contact number', true]
                      ].map(([key, label, Icon, placeholder, required]) => (
                        <AuthInput
                          key={key}
                          id={key}
                          label={label}
                          icon={Icon}
                          required={required}
                          type={key === 'phone' ? 'tel' : 'text'}
                          autoComplete={
                            key === 'phone'
                              ? 'tel'
                              : key === 'companyName'
                              ? 'organization'
                              : undefined
                          }
                          value={form[key]}
                          placeholder={placeholder}
                          onChange={event => update(key, event.target.value)}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}

              <AuthInput
                id="email"
                label="Email address"
                icon={Mail}
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={event => update('email', event.target.value)}
              />

              <AuthInput
                id="password"
                label="Password"
                icon={LockKeyhole}
                type={showPassword ? 'text' : 'password'}
                required
                minLength={mode === 'register' ? 12 : 1}
                autoComplete={
                  mode === 'register' ? 'new-password' : 'current-password'
                }
                placeholder={
                  mode === 'register' ? 'At least 12 characters' : 'Your password'
                }
                value={form.password}
                onChange={event => update('password', event.target.value)}
              >
                <button
                  type="button"
                  className="auth-eye"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(previous => !previous)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </AuthInput>

              {mode === 'register' && (
                <small className="auth-hint">
                  Use at least 12 characters. Never share your password.
                </small>
              )}

              {error && (
                <div className="auth-error" role="alert">
                  <X size={16} />
                  <span>{error}</span>
                </div>
              )}

              <button className="auth-submit" type="submit" disabled={busy}>
                {busy
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign in securely'
                  : 'Create account'}
                <ChevronRight size={18} />
              </button>
            </fieldset>
          </form>

          <div className="auth-switch">
            {mode === 'login'
              ? 'New to Talentflow?'
              : 'Already have an account?'}

            <button type="button" disabled={busy} onClick={switchMode}>
              {mode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </div>

          <div className="auth-privacy">
            <ShieldCheck size={15} />
            <span>
              Your information is handled through protected access controls.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ---------------- Candidate dashboard ---------------- */

function emptyProfileForm() {
  return {
    phone: '',
    headline: '',
    location: '',
    skills: [],
    yearsExperience: 0,
    education: {
      institution: '',
      degree: '',
      year: new Date().getFullYear()
    }
  };
}

function profileToForm(profile) {
  const defaults = emptyProfileForm();

  return {
    phone: profile?.phone || '',
    headline: profile?.headline || '',
    location: profile?.location || '',
    skills: asArray(profile?.skills),
    yearsExperience: Number(profile?.years_experience ?? profile?.yearsExperience) || 0,
    education: asArray(profile?.education)[0] || defaults.education
  };
}

function CandidateDashboard({ user, page, setPage, notify }) {
  const [apps, setApps] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [profile, setProfile] = useState(null);
  const [profileForm, setProfileForm] = useState(emptyProfileForm);
  const [skillText, setSkillText] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);
  const [applying, setApplying] = useState(false);
  const [jobSearch, setJobSearch] = useState('');

  const [applyForm, setApplyForm] = useState({
    expectedSalary: '',
    noticePeriod: '',
    coverLetter: ''
  });

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      api('/applications/mine'),
      api('/jobs'),
      api('/profile/candidate')
    ]).then(results => {
      if (!active) return;

      const [applicationsResult, jobsResult, profileResult] = results;

      if (applicationsResult.status === 'fulfilled') {
        setApps(asArray(applicationsResult.value.applications));
      }

      if (jobsResult.status === 'fulfilled') {
        setJobs(asArray(jobsResult.value.jobs));
      }

      if (profileResult.status === 'fulfilled') {
        const nextProfile = profileResult.value.profile || null;
        setProfile(nextProfile);
        setProfileForm(profileToForm(nextProfile));
      }

      const failed = results.find(result => result.status === 'rejected');

      if (failed) {
        setLoadError(failed.reason?.message || 'Some workspace data could not load.');
      }

      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const updateProfile = (key, value) => {
    setProfileForm(previous => ({ ...previous, [key]: value }));
  };

  const updateEducation = (key, value) => {
    setProfileForm(previous => ({
      ...previous,
      education: { ...previous.education, [key]: value }
    }));
  };

  const addSkill = () => {
    const skill = skillText.trim();
    if (!skill) return;

    setProfileForm(previous => {
      if (
        previous.skills.some(
          current => current.toLowerCase() === skill.toLowerCase()
        )
      ) {
        return previous;
      }

      return { ...previous, skills: [...previous.skills, skill] };
    });

    setSkillText('');
  };

  async function saveProfile(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);

    try {
      const data = await api('/profile/candidate', {
        method: 'PUT',
        body: JSON.stringify({
          ...profileForm,
          phone: profileForm.phone.trim() || undefined,
          yearsExperience: Number(profileForm.yearsExperience),
          education: profileForm.education.institution.trim()
            ? [{
                ...profileForm.education,
                year: Number(profileForm.education.year)
              }]
            : []
        })
      });

      const savedProfile = data.profile || {
        ...profile,
        ...profileForm,
        years_experience: Number(profileForm.yearsExperience),
        education: profileForm.education.institution.trim()
          ? [profileForm.education]
          : []
      };

      setProfile(savedProfile);
      notify('Your candidate profile has been saved.');
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function uploadResume(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];

    if (!file || uploading) return;

    if (!/\.(pdf|docx)$/i.test(file.name)) {
      notify('Please choose a PDF or DOCX file.', 'error');
      input.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      notify('The resume must be 5 MB or smaller.', 'error');
      input.value = '';
      return;
    }

    setUploading(true);

    try {
      const body = new FormData();
      body.append('resume', file);

      await api('/resumes', { method: 'POST', body });

      try {
        const refreshed = await api('/profile/candidate');
        setProfile(refreshed.profile || null);
        notify('Resume uploaded successfully.');
      } catch {
        notify('Resume uploaded. Refresh the page to update the checklist.');
      }
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      input.value = '';
      setUploading(false);
    }
  }

  async function submitApplication(event) {
    event.preventDefault();
    if (!selectedJob || applying) return;

    setApplying(true);

    try {
      await api('/applications', {
        method: 'POST',
        body: JSON.stringify({
          jobId: selectedJob.id,
          expectedSalary: applyForm.expectedSalary
            ? Number(applyForm.expectedSalary)
            : undefined,
          noticePeriod: applyForm.noticePeriod.trim() || undefined,
          coverLetter: applyForm.coverLetter.trim() || undefined
        })
      });

      setSelectedJob(null);

      try {
        const data = await api('/applications/mine');
        setApps(asArray(data.applications));
        notify('Application submitted successfully.');
      } catch {
        notify('Application submitted. Refresh to see the updated list.');
      }
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setApplying(false);
    }
  }

  const completedItems = [
    Boolean(user.email_verified ?? user.emailVerified ?? user.email_verified_at),
    Boolean(profile?.headline),
    Boolean(profile?.resume_file_id),
    Boolean(profile?.skills?.length)
  ];

  const profilePercent = Math.round(
    (completedItems.filter(Boolean).length / completedItems.length) * 100
  );

  const titles = {
    overview: 'Your next chapter starts here',
    jobs: 'Explore opportunities',
    applications: 'My applications',
    profile: 'Your candidate profile',
    settings: 'Account settings'
  };

  const visibleJobs = jobs.filter(job =>
    [job.title, job.company_name, job.location, ...asArray(job.requirements)]
      .join(' ')
      .toLowerCase()
      .includes(jobSearch.trim().toLowerCase())
  );

  return (
    <>
      <PageHeading
        eyebrow="CANDIDATE WORKSPACE"
        title={titles[page]}
        subtitle={
          page === 'overview'
            ? `Good to see you, ${(user.full_name || 'there').split(' ')[0]}. Here's your career journey at a glance.`
            : 'Keep your professional story current and your next opportunity in view.'
        }
      />

      {loadError && <div className="inline-error" role="alert">{loadError}</div>}

      {loading ? (
        <Loading compact text="Loading your career workspace..." />
      ) : (
        <>
          {page === 'overview' && (
            <>
              <HeroBanner
                tag="YOUR CAREER, IN MOTION"
                title="Every great career starts"
                emphasis="with a possibility."
                text="Complete your profile to help the right opportunities find you."
                action={() => setPage('profile')}
                actionLabel="Complete my profile"
              />

              <div className="stats-grid">
                <StatCard
                  label="Applications sent"
                  value={apps.length}
                  icon={ClipboardList}
                  foot="Your submitted applications"
                />
                <StatCard
                  label="In review"
                  value={apps.filter(app =>
                    ['Applied', 'Screening', 'Interview'].includes(app.status)
                  ).length}
                  icon={Clock3}
                  tone="orange"
                  foot="Currently progressing"
                />
                <StatCard
                  label="Offers received"
                  value={apps.filter(app =>
                    ['Offered', 'Hired'].includes(app.status)
                  ).length}
                  icon={FileCheck2}
                  tone="green"
                  foot="Offers and successful outcomes"
                />
                <StatCard
                  label="Profile checklist"
                  value={`${profilePercent}%`}
                  icon={TrendingUp}
                  tone="pink"
                  foot="Based on the four items below"
                />
              </div>

              <div className="section-grid">
                <div className="panel">
                  <PanelHeading
                    title="Application activity"
                    subtitle="Your latest application updates"
                  >
                    <button
                      type="button"
                      className="text-btn"
                      onClick={() => setPage('applications')}
                    >
                      View all <ChevronRight size={15} />
                    </button>
                  </PanelHeading>

                  {apps.length ? (
                    apps.slice(0, 4).map(app => (
                      <ApplicationRow key={app.id} app={app} />
                    ))
                  ) : (
                    <EmptyState
                      icon={ClipboardList}
                      title="Your journey is waiting"
                      text="Your application progress will appear here after you apply."
                      action="Explore jobs"
                      onClick={() => setPage('jobs')}
                    />
                  )}
                </div>

                <div className="panel">
                  <PanelHeading
                    title="Profile checklist"
                    subtitle="Build a stronger first impression"
                  >
                    <span className="mini-pill">
                      {completedItems.filter(Boolean).length}/4 complete
                    </span>
                  </PanelHeading>

                  <div className="check-list">
                    {[
                      [ShieldCheck, 'Email verification confirmed', completedItems[0]],
                      [UserRound, 'Professional summary', completedItems[1]],
                      [FileText, 'Resume uploaded', completedItems[2]],
                      [Sparkles, 'Skills added', completedItems[3]]
                    ].map(([Icon, text, done]) => (
                      <div key={text}>
                        <Icon size={16} />
                        {text}
                        <span className={done ? 'done' : ''}>
                          {done ? 'Done' : 'To do'}
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="outline-btn full"
                    onClick={() => setPage('profile')}
                  >
                    Build my profile <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            </>
          )}

          {page === 'jobs' && (
            <>
              <div className="list-toolbar">
                <div className="list-search">
                  <Search size={17} />
                  <input
                    aria-label="Search jobs"
                    placeholder="Search by role, company, location or skill..."
                    value={jobSearch}
                    onChange={event => setJobSearch(event.target.value)}
                  />
                </div>
                <span className="mini-pill">{visibleJobs.length} roles</span>
              </div>

              <div className="job-grid">
                {visibleJobs.length ? (
                  visibleJobs.map(job => {
                    const requirements = asArray(job.requirements);
                    const skills = asArray(profile?.skills);

                    const missing = requirements.filter(requirement =>
                      !skills.some(
                        skill =>
                          String(skill).toLowerCase() ===
                          String(requirement).toLowerCase()
                      )
                    );

                    const alreadyApplied = apps.some(
                      app => String(app.job_id ?? app.jobId) === String(job.id)
                    );

                    return (
                      <div className="job-card" key={job.id}>
                        <div className="job-card-top">
                          <div className="company-logo">
                            {initial(job.company_name, 'C')}
                          </div>
                          <span className="mini-pill">
                            {job.employment_type || 'Opportunity'}
                          </span>
                        </div>

                        <h3>{job.title}</h3>
                        <p>{job.company_name} · {job.location}</p>

                        <div className="job-tags">
                          {requirements.slice(0, 4).map((skill, index) => (
                            <span key={`${skill}-${index}`}>{skill}</span>
                          ))}
                        </div>

                        {requirements.length > 0 && (
                          <div className={`skill-gap ${missing.length ? '' : 'matched'}`}>
                            {missing.length ? <Sparkles size={14} /> : <Check size={14} />}
                            <span>
                              {missing.length
                                ? `Growth areas: ${missing.slice(0, 3).join(', ')}`
                                : 'Your listed skills match these requirements.'}
                            </span>
                          </div>
                        )}

                        <div className="job-bottom">
                          <b>
                            {job.salary_min
                              ? `${job.currency || 'INR'} ${Number(job.salary_min).toLocaleString()} – ${Number(job.salary_max || job.salary_min).toLocaleString()}`
                              : 'Compensation discussed'}
                          </b>

                          <button
                            type="button"
                            className="text-btn"
                            disabled={alreadyApplied}
                            onClick={() => {
                              setSelectedJob(job);
                              setApplyForm({
                                expectedSalary: '',
                                noticePeriod: '',
                                coverLetter: ''
                              });
                            }}
                          >
                            {alreadyApplied ? 'Applied' : 'View & apply'}
                            <ChevronRight size={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="panel full-grid">
                    <EmptyState
                      icon={BriefcaseBusiness}
                      title={jobSearch ? 'No matching roles' : 'No open roles right now'}
                      text={
                        jobSearch
                          ? 'Try another search term.'
                          : 'Published opportunities will appear here.'
                      }
                    />
                  </div>
                )}
              </div>
            </>
          )}

          {page === 'applications' && (
            <div className="panel">
              <PanelHeading
                title="All applications"
                subtitle="Track each step of your recruitment journey"
              >
                <span className="mini-pill">{apps.length} total</span>
              </PanelHeading>

              {apps.length ? (
                apps.map(app => <ApplicationRow key={app.id} app={app} />)
              ) : (
                <EmptyState
                  icon={ClipboardList}
                  title="No applications yet"
                  text="Your submitted applications will be listed here."
                  action="Find a role"
                  onClick={() => setPage('jobs')}
                />
              )}
            </div>
          )}

          {(page === 'profile' || page === 'settings') && (
            <div className="profile-layout">
              <form className="panel profile-form" onSubmit={saveProfile}>
                <PanelHeading
                  title={page === 'settings' ? 'Personal details' : 'Professional profile'}
                  subtitle={page === 'settings' ? 'Changes here also update your candidate profile.' : 'Tell employers what makes you a strong candidate.'}
                />

                <div className="form-stack">
                  {page === 'settings' && (
                    <>
                      <FormField label="Account name">
                        <input className="input" readOnly value={user.full_name || ''} />
                      </FormField>
                      <FormField label="Sign-in email">
                        <input className="input" readOnly value={user.email || ''} />
                      </FormField>
                    </>
                  )}
                  <FormField label="Phone number">
                    <input
                      className="input"
                      type="tel"
                      autoComplete="tel"
                      value={profileForm.phone}
                      onChange={event => updateProfile('phone', event.target.value)}
                      placeholder="Contact number"
                    />
                  </FormField>

                  <FormField label="Professional headline">
                    <input
                      className="input"
                      value={profileForm.headline}
                      onChange={event => updateProfile('headline', event.target.value)}
                      placeholder="Frontend developer | React & UI engineering"
                    />
                  </FormField>

                  <FormField label="Current location">
                    <input
                      className="input"
                      value={profileForm.location}
                      onChange={event => updateProfile('location', event.target.value)}
                      placeholder="City, country"
                    />
                  </FormField>

                  <FormField label="Years of experience">
                    <input
                      className="input"
                      type="number"
                      min="0"
                      max="60"
                      step="0.5"
                      required
                      value={profileForm.yearsExperience}
                      onChange={event => updateProfile('yearsExperience', event.target.value)}
                    />
                  </FormField>

                  <div className="form-grid">
                    <FormField label="Education institution">
                      <input
                        className="input"
                        value={profileForm.education.institution || ''}
                        onChange={event => updateEducation('institution', event.target.value)}
                        placeholder="College / university"
                      />
                    </FormField>

                    <FormField label="Degree / qualification">
                      <input
                        className="input"
                        value={profileForm.education.degree || ''}
                        onChange={event => updateEducation('degree', event.target.value)}
                        placeholder="B.Tech Computer Science"
                      />
                    </FormField>

                    <FormField label="Graduation year">
                      <input
                        className="input"
                        type="number"
                        min="1950"
                        max="2100"
                        value={profileForm.education.year || ''}
                        onChange={event => updateEducation('year', event.target.value)}
                      />
                    </FormField>
                  </div>

                  <div>
                    <label className="field-label" htmlFor="candidate-skill">
                      Skills
                    </label>
                    <div className="skill-entry">
                      <input
                        id="candidate-skill"
                        className="input"
                        value={skillText}
                        onChange={event => setSkillText(event.target.value)}
                        placeholder="Add a skill and press Enter"
                        onKeyDown={event => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            addSkill();
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="outline-btn"
                        onClick={addSkill}
                      >
                        Add
                      </button>
                    </div>

                    <div className="skill-chips">
                      {profileForm.skills.map(skill => (
                        <button
                          type="button"
                          key={skill}
                          aria-label={`Remove ${skill}`}
                          onClick={() => updateProfile(
                            'skills',
                            profileForm.skills.filter(item => item !== skill)
                          )}
                        >
                          {skill} <X size={13} />
                        </button>
                      ))}
                    </div>
                  </div>

                  <button className="primary-btn fit-content" disabled={saving}>
                    {saving ? 'Saving...' : page === 'settings' ? 'Save changes' : 'Save profile'}
                    <Check size={16} />
                  </button>
                </div>
              </form>

              <div className="panel upload-panel">
                <div className="upload-icon">
                  <UploadCloud size={25} />
                </div>

                <h3>Resume & documents</h3>
                <p>
                  Upload a current resume to help hiring teams understand
                  your experience.
                </p>

                <label className={`upload-drop ${uploading ? 'disabled' : ''}`}>
                  <UploadCloud size={26} />
                  <b>{uploading ? 'Uploading...' : 'Upload your resume'}</b>
                  <span>PDF or DOCX · Maximum 5 MB</span>
                  <input
                    type="file"
                    accept=".pdf,.docx"
                    disabled={uploading}
                    onChange={uploadResume}
                    aria-label="Upload resume"
                  />
                </label>

                {profile?.resume_file_id && (
                  <div className="resume-status">
                    <Check size={16} /> Resume on file
                  </div>
                )}

                <div className="privacy-note">
                  <ShieldCheck size={16} />
                  <span>
                    Your documents should only be accessible to authorized
                    hiring staff through the backend access controls.
                  </span>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {selectedJob && (
        <Modal
          title={`Apply for ${selectedJob.title}`}
          onClose={() => {
            if (!applying) setSelectedJob(null);
          }}
        >
          <PanelHeading
            title={selectedJob.title}
            subtitle={`${selectedJob.company_name || ''} · ${selectedJob.location || ''}`}
          >
            <button
              type="button"
              className="icon-btn"
              disabled={applying}
              onClick={() => setSelectedJob(null)}
              aria-label="Close application"
            >
              <X size={20} />
            </button>
          </PanelHeading>

          {selectedJob.description && (
            <p className="job-description">{selectedJob.description}</p>
          )}

          <div className="apply-note">
            <ShieldCheck size={17} />
            Your application will be linked to your candidate profile.
          </div>

          <form onSubmit={submitApplication} className="form-stack">
            <FormField
              label={`Expected annual package (${selectedJob.currency || 'INR'})`}
            >
              <input
                className="input"
                type="number"
                min="1"
                step="1"
                value={applyForm.expectedSalary}
                onChange={event => setApplyForm(previous => ({
                  ...previous,
                  expectedSalary: event.target.value
                }))}
                placeholder="Enter expected package"
              />
            </FormField>

            <FormField label="Notice period">
              <input
                className="input"
                value={applyForm.noticePeriod}
                onChange={event => setApplyForm(previous => ({
                  ...previous,
                  noticePeriod: event.target.value
                }))}
                placeholder="Immediate, 30 days..."
              />
            </FormField>

            <FormField label="Cover letter (optional)">
              <textarea
                className="input"
                rows={4}
                value={applyForm.coverLetter}
                onChange={event => setApplyForm(previous => ({
                  ...previous,
                  coverLetter: event.target.value
                }))}
                placeholder="Tell the team why you are interested..."
              />
            </FormField>

            <div className="modal-actions">
              <button
                type="button"
                className="outline-btn"
                disabled={applying}
                onClick={() => setSelectedJob(null)}
              >
                Cancel
              </button>
              <button className="primary-btn" disabled={applying}>
                {applying ? 'Submitting...' : 'Submit application'}
                <ChevronRight size={16} />
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

/* ---------------- HR dashboard ---------------- */

const PIPELINE_STAGES = [
  'Applied',
  'Screening',
  'Interview',
  'Selected',
  'Offered'
];

function emptyJobForm() {
  return {
    title: '',
    department: '',
    location: '',
    employmentType: 'Full-time',
    description: '',
    requirements: '',
    salaryMin: '',
    salaryMax: ''
  };
}

function HRDashboard({ page, setPage, notify }) {
  const [apps, setApps] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showJobForm, setShowJobForm] = useState(false);
  const [jobForm, setJobForm] = useState(emptyJobForm);
  const [savingJob, setSavingJob] = useState(false);
  const [pendingJobId, setPendingJobId] = useState(null);
  const [movingId, setMovingId] = useState(null);

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      api('/applications'),
      api('/jobs/manage')
    ]).then(results => {
      if (!active) return;

      if (results[0].status === 'fulfilled') {
        setApps(asArray(results[0].value.applications));
      }

      if (results[1].status === 'fulfilled') {
        setJobs(asArray(results[1].value.jobs));
      }

      const failed = results.find(result => result.status === 'rejected');

      if (failed) {
        setLoadError(failed.reason?.message || 'Unable to load some hiring data.');
      }

      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const counts = PIPELINE_STAGES.map(name => ({
    name,
    count: apps.filter(app => app.status === name).length
  }));

  const updateJob = (key, value) => {
    setJobForm(previous => ({ ...previous, [key]: value }));
  };

  const openJobForm = () => {
    setShowJobForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  async function publishJob(event) {
    event.preventDefault();
    if (savingJob) return;

    const minimum = jobForm.salaryMin === '' ? undefined : Number(jobForm.salaryMin);
    const maximum = jobForm.salaryMax === '' ? undefined : Number(jobForm.salaryMax);

    if (
      !pendingJobId &&
      minimum !== undefined &&
      maximum !== undefined &&
      minimum > maximum
    ) {
      notify('Maximum salary cannot be less than minimum salary.', 'error');
      return;
    }

    setSavingJob(true);

    try {
      let jobId = pendingJobId;

      if (!jobId) {
        const data = await api('/jobs', {
          method: 'POST',
          body: JSON.stringify({
            title: jobForm.title.trim(),
            department: jobForm.department.trim(),
            location: jobForm.location.trim(),
            employmentType: jobForm.employmentType,
            description: jobForm.description.trim(),
            requirements: jobForm.requirements
              .split(',')
              .map(item => item.trim())
              .filter(Boolean),
            salaryMin: minimum,
            salaryMax: maximum,
            currency: 'INR'
          })
        });

        jobId = data.job?.id;

        if (!jobId) {
          throw new Error('The server did not return the new job ID.');
        }

        setPendingJobId(jobId);
      }

      await api(`/jobs/${jobId}/publish`, { method: 'PATCH' });

      setPendingJobId(null);
      setJobForm(emptyJobForm());
      setShowJobForm(false);

      try {
        const refreshed = await api('/jobs/manage');
        setJobs(asArray(refreshed.jobs));
        notify('Job published successfully.');
      } catch {
        notify('Job published. Refresh the page to update the job list.');
      }
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setSavingJob(false);
    }
  }

  async function moveCandidate(app) {
    const next = {
      Applied: 'Screening',
      Screening: 'Interview',
      Interview: 'Selected',
      Selected: 'Offered'
    }[app.status];

    if (!next || movingId !== null) return;

    setMovingId(app.id);

    try {
      await api(`/applications/${app.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next })
      });

      setApps(previous =>
        previous.map(item =>
          item.id === app.id ? { ...item, status: next } : item
        )
      );

      notify(`Candidate moved to ${next}.`);
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setMovingId(null);
    }
  }

  const titles = {
    overview: 'Good to see you, team.',
    jobs: 'Job management',
    pipeline: 'Candidate pipeline',
    interviews: 'Interview workspace',
    offers: 'Offers & onboarding',
    analytics: 'Hiring analytics'
  };

  return (
    <>
      <PageHeading
        eyebrow="PEOPLE OPERATIONS"
        title={titles[page]}
        subtitle="A clear view of hiring operations, from first application to accepted offer."
        action={page === 'jobs' ? openJobForm : null}
        actionLabel="Create a job"
      />

      {page === 'analytics' ? (
        <AnalyticsDashboard />
      ) : ['interviews', 'offers'].includes(page) ? (
        <div className="panel">
          <EmptyState
            icon={page === 'interviews' ? CalendarDays : FileCheck2}
            title={page === 'interviews' ? 'Interview scheduling' : 'Offers & onboarding'}
            text="This detailed screen is not implemented yet. Manage candidate stages from the pipeline."
            action="Open candidate pipeline"
            onClick={() => setPage('pipeline')}
          />
        </div>
      ) : (
        <>
          {loadError && <div className="inline-error" role="alert">{loadError}</div>}

          {loading ? (
            <Loading compact text="Loading hiring operations..." />
          ) : (
            <>
              {page === 'overview' && (
                <>
                  <HeroBanner
                    tag="RECRUITMENT CONTROL CENTER"
                    title="Great teams are"
                    emphasis="built intentionally."
                    text="Stay focused on the people and progress that move your organization forward."
                    action={() => setPage('pipeline')}
                    actionLabel="Open candidate pipeline"
                    icon={Users}
                  />

                  <div className="stats-grid">
                    <StatCard
                      label="Job records"
                      value={jobs.length}
                      icon={BriefcaseBusiness}
                      foot="Across managed job statuses"
                    />
                    <StatCard
                      label="Total applicants"
                      value={apps.length}
                      icon={Users}
                      tone="orange"
                      foot="Across your managed roles"
                    />
                    <StatCard
                      label="Interviews"
                      value={counts.find(item => item.name === 'Interview')?.count || 0}
                      icon={CalendarDays}
                      tone="blue"
                      foot="In interview stage"
                    />
                    <StatCard
                      label="Offers in progress"
                      value={counts.find(item => item.name === 'Offered')?.count || 0}
                      icon={FileCheck2}
                      tone="green"
                      foot="Currently in offered stage"
                    />
                  </div>

                  <div className="section-grid">
                    <div className="panel">
                      <PanelHeading
                        title="Hiring pipeline"
                        subtitle="Candidate distribution by current stage"
                      >
                        <button
                          type="button"
                          className="text-btn"
                          onClick={() => setPage('pipeline')}
                        >
                          View pipeline <ChevronRight size={15} />
                        </button>
                      </PanelHeading>

                      <div className="pipeline-bars">
                        {counts.map((stage, index) => (
                          <div key={stage.name}>
                            <div className="bar-label">
                              <span>{stage.name}</span>
                              <b>{stage.count}</b>
                            </div>
                            <div className="bar-track">
                              <i
                                className={`bar-${index}`}
                                style={{
                                  width: `${apps.length ? (stage.count / apps.length) * 100 : 0}%`
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="panel">
                      <PanelHeading
                        title="Recent applicants"
                        subtitle="Latest candidate activity"
                      />

                      {apps.length ? (
                        apps.slice(0, 4).map(app => (
                          <div className="person-row" key={app.id}>
                            <div className="avatar">
                              {initial(app.candidate_name)}
                            </div>
                            <div className="person-meta">
                              <b>{app.candidate_name || 'Candidate'}</b>
                              <small>{app.title}</small>
                            </div>
                            <StatusPill status={app.status} />
                          </div>
                        ))
                      ) : (
                        <EmptyState
                          icon={Users}
                          title="No candidates yet"
                          text="New applications will appear here."
                        />
                      )}
                    </div>
                  </div>
                </>
              )}

              {page === 'jobs' && (
                <>
                  {showJobForm && (
                    <form className="panel job-create-form" onSubmit={publishJob}>
                      <PanelHeading
                        title="Create a job opening"
                        subtitle="Publish accurate role information for candidates."
                      >
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={savingJob}
                          onClick={() => setShowJobForm(false)}
                          aria-label="Close job form"
                        >
                          <X size={19} />
                        </button>
                      </PanelHeading>

                      {pendingJobId && (
                        <div className="inline-info">
                          The job was created but publication did not finish.
                          Use “Retry publishing” to publish the same job without
                          creating a duplicate.
                        </div>
                      )}

                      <fieldset disabled={savingJob || Boolean(pendingJobId)}>
                        <div className="form-grid">
                          {[
                            ['title', 'Job title', 'Frontend Engineer', true],
                            ['department', 'Department', 'Engineering', false],
                            ['location', 'Location', 'City or remote', true]
                          ].map(([key, label, placeholder, required]) => (
                            <FormField label={label} key={key}>
                              <input
                                className="input"
                                required={required}
                                value={jobForm[key]}
                                placeholder={placeholder}
                                onChange={event => updateJob(key, event.target.value)}
                              />
                            </FormField>
                          ))}

                          <FormField label="Employment type">
                            <select
                              className="input"
                              value={jobForm.employmentType}
                              onChange={event => updateJob('employmentType', event.target.value)}
                            >
                              {['Full-time', 'Part-time', 'Contract', 'Internship'].map(type => (
                                <option key={type}>{type}</option>
                              ))}
                            </select>
                          </FormField>

                          <FormField label="Minimum salary (INR)">
                            <input
                              className="input"
                              type="number"
                              min="0"
                              value={jobForm.salaryMin}
                              onChange={event => updateJob('salaryMin', event.target.value)}
                            />
                          </FormField>

                          <FormField label="Maximum salary (INR)">
                            <input
                              className="input"
                              type="number"
                              min="0"
                              value={jobForm.salaryMax}
                              onChange={event => updateJob('salaryMax', event.target.value)}
                            />
                          </FormField>

                          <FormField label="Job description" className="wide">
                            <textarea
                              className="input"
                              required
                              rows={4}
                              value={jobForm.description}
                              onChange={event => updateJob('description', event.target.value)}
                              placeholder="Describe the responsibilities and role..."
                            />
                          </FormField>

                          <FormField label="Required skills (comma separated)" className="wide">
                            <input
                              className="input"
                              value={jobForm.requirements}
                              onChange={event => updateJob('requirements', event.target.value)}
                              placeholder="React, JavaScript, PostgreSQL"
                            />
                          </FormField>
                        </div>
                      </fieldset>

                      <button className="primary-btn" disabled={savingJob}>
                        {savingJob
                          ? 'Publishing...'
                          : pendingJobId
                          ? 'Retry publishing'
                          : 'Publish opening'}
                        <Plus size={16} />
                      </button>
                    </form>
                  )}

                  <div className="panel">
                    <PanelHeading
                      title="Your job openings"
                      subtitle="Manage positions and hiring needs."
                    >
                      <button type="button" className="outline-btn" onClick={openJobForm}>
                        <Plus size={15} /> New opening
                      </button>
                    </PanelHeading>

                    {jobs.length ? (
                      jobs.map(job => (
                        <div className="application-row" key={job.id}>
                          <div className="company-logo small">
                            <BriefcaseBusiness size={17} />
                          </div>
                          <div className="application-info">
                            <b>{job.title}</b>
                            <small>{job.location} · {job.employment_type}</small>
                          </div>
                          <StatusPill status={job.status || 'Status unavailable'} />
                          <small className="date-text">{formatDate(job.created_at)}</small>
                        </div>
                      ))
                    ) : (
                      <EmptyState
                        icon={BriefcaseBusiness}
                        title="No job openings"
                        text="Create an opening to start receiving applications."
                        action="Create your first job"
                        onClick={openJobForm}
                      />
                    )}
                  </div>
                </>
              )}

              {page === 'pipeline' && (
                <>
                  <div className="pipeline-board">
                    {counts.map((stage, index) => (
                      <div className="pipeline-column" key={stage.name}>
                        <div className="column-head">
                          <span className={`column-dot dot-${index}`} />
                          <b>{stage.name}</b>
                          <span>{stage.count}</span>
                        </div>

                        {apps
                          .filter(app => app.status === stage.name)
                          .map(app => (
                            <div className="candidate-card" key={app.id}>
                              <div className="avatar">{initial(app.candidate_name)}</div>
                              <b>{app.candidate_name || 'Candidate'}</b>
                              <small>{app.title}</small>
                              <span>{app.headline || 'Candidate profile'}</span>

                              {app.status !== 'Offered' ? (
                                <button
                                  type="button"
                                  disabled={movingId !== null}
                                  onClick={() => moveCandidate(app)}
                                >
                                  {movingId === app.id
                                    ? 'Updating...'
                                    : {
                                        Applied: 'Move to screening',
                                        Screening: 'Move to interview',
                                        Interview: 'Mark selected',
                                        Selected: 'Move to offered'
                                      }[app.status]}
                                  <ChevronRight size={14} />
                                </button>
                              ) : (
                                <span className="candidate-outcome">
                                  Awaiting next outcome
                                </span>
                              )}
                            </div>
                          ))}
                      </div>
                    ))}
                  </div>

                  <p className="analytics-note">
                    This board shows active stages. Other outcomes remain in the
                    application records.
                  </p>
                </>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}

/* ---------------- Analytics ---------------- */

function AnalyticsDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    api('/analytics')
      .then(result => {
        if (active) setData(result);
      })
      .catch(requestError => {
        if (active) setError(requestError.message);
      });

    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div className="panel">
        <EmptyState
          icon={ChartNoAxesCombined}
          title="Analytics unavailable"
          text={error}
        />
      </div>
    );
  }

  if (!data) {
    return <Loading compact text="Calculating hiring metrics..." />;
  }

  const jobs = data.jobs || {};
  const applications = data.applications || {};
  const offers = data.offers || {};
  const timeToHire = data.timeToHire || {};
  const interviews = data.interviews || {};
  const notifications = data.notifications || {};
  const period = data.period || {};

  const percent = value => value == null ? '—' : `${value}%`;

  const chartData = asArray(applications.byStage).map(item => ({
    stage: item.status,
    count: Number(item.count) || 0
  }));

  return (
    <>
      <div className="stats-grid">
        <StatCard
          label="Published jobs"
          value={jobs.published}
          icon={BriefcaseBusiness}
          foot={`${jobs.total ?? 0} job records in period`}
        />
        <StatCard
          label="Applications"
          value={applications.total}
          icon={Users}
          tone="blue"
          foot="Completed application count"
        />
        <StatCard
          label="Offer acceptance"
          value={percent(offers.acceptanceRate)}
          icon={FileCheck2}
          tone="green"
          foot={`${offers.accepted ?? 0} accepted / ${offers.issued ?? 0} issued`}
        />
        <StatCard
          label="Time to accepted offer"
          value={
            timeToHire.averageDaysFromApplicationToAcceptedOffer == null
              ? '—'
              : `${timeToHire.averageDaysFromApplicationToAcceptedOffer} days`
          }
          icon={Clock3}
          tone="orange"
          foot="Average application-to-acceptance"
        />
      </div>

      <div className="section-grid">
        <div className="panel">
          <PanelHeading
            title="Application stage volume"
            subtitle={
              period.from && period.to
                ? `${period.from} to ${period.to}`
                : 'Applications grouped by current stage'
            }
          />

          {chartData.length ? (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ left: -20, right: 10 }}>
                  <defs>
                    <linearGradient id="stageFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#9a7ce1" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#9a7ce1" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#eeeaf5"
                  />

                  <XAxis
                    dataKey="stage"
                    tick={{ fontSize: 10, fill: '#918da4' }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: '#918da4' }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip />

                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#9475d8"
                    fill="url(#stageFill)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={ChartNoAxesCombined}
              title="No application data"
              text="Metrics will populate when candidates submit applications."
            />
          )}
        </div>

        <div className="panel">
          <PanelHeading
            title="Pipeline conversion"
            subtitle="Stage entrants within the selected period"
          />

          {asArray(data.pipelineConversion).length ? (
            asArray(data.pipelineConversion).map((item, index) => (
              <div className="conversion-row" key={`${item.to}-${index}`}>
                <div>
                  <b>{item.from} → {item.to}</b>
                  <small>
                    {item.fromCount} previous-stage entrants · {item.toCount} next-stage entrants
                  </small>
                </div>
                <strong>{percent(item.rate)}</strong>
              </div>
            ))
          ) : (
            <EmptyState
              icon={Activity}
              title="No conversion data"
              text="Stage changes will populate these metrics."
            />
          )}
        </div>
      </div>

      <div className="metric-strip">
        <div>
          <span>Interview scheduling reliability</span>
          <b>{percent(interviews.reliabilityRate)}</b>
          <small>
            {interviews.validScheduled ?? 0} valid scheduled / {interviews.total ?? 0} total
          </small>
        </div>
        <div>
          <span>Notification delivery</span>
          <b>{percent(notifications.deliveryRate)}</b>
          <small>
            {notifications.delivered ?? 0} delivered · {notifications.simulated ?? 0} simulated · {notifications.failed ?? 0} failed
          </small>
        </div>
        <div>
          <span>Offer outcomes</span>
          <b>{offers.accepted ?? 0} / {offers.issued ?? 0}</b>
          <small>{offers.declined ?? 0} declined</small>
        </div>
      </div>

      <p className="analytics-note">
        {[applications.completionNote, timeToHire.definition, notifications.deliveryNote]
          .filter(Boolean)
          .join(' ')}
      </p>
    </>
  );
}

/* ---------------- Admin dashboard ---------------- */

function AdminDashboard({ page, setPage, notify }) {
  const [data, setData] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [processingId, setProcessingId] = useState(null);

  useEffect(() => {
    if (!['overview', 'users'].includes(page)) return;

    let active = true;
    setLoading(true);
    setError('');

    const request =
      page === 'users'
        ? api('/admin/hr-requests')
        : api('/admin/overview');

    request
      .then(result => {
        if (!active) return;

        if (page === 'users') {
          setRequests(asArray(result.requests));
        } else {
          setData(result);
        }
      })
      .catch(requestError => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page]);

  const total = records =>
    asArray(records).reduce((sum, record) => sum + (Number(record.count) || 0), 0);

  async function reviewRequest(request, action) {
    if (processingId !== null) return;

    setProcessingId(request.id);

    try {
      await api(`/admin/hr-requests/${request.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action })
      });

      setRequests(previous => previous.filter(item => item.id !== request.id));
      notify(action === 'approved' ? 'HR account approved.' : 'HR request rejected.');
    } catch (requestError) {
      notify(requestError.message, 'error');
    } finally {
      setProcessingId(null);
    }
  }

  const titles = {
    overview: 'Platform overview',
    users: 'People & access',
    jobs: 'Job management',
    analytics: 'Hiring analytics',
    settings: 'System settings'
  };

  return (
    <>
      <PageHeading
        eyebrow="PLATFORM ADMINISTRATION"
        title={titles[page]}
        subtitle="Monitor platform health, manage access and keep hiring accountable."
      />

      {page === 'analytics' && <AnalyticsDashboard />}

      {['jobs', 'settings'].includes(page) && (
        <div className="panel">
          <EmptyState
            icon={page === 'jobs' ? BriefcaseBusiness : Settings}
            title={page === 'jobs' ? 'Platform job administration' : 'System configuration'}
            text="This administrative screen is not implemented yet. No settings or job records are changed from this page."
          />
        </div>
      )}

      {['overview', 'users'].includes(page) && (
        <>
          {error && <div className="inline-error" role="alert">{error}</div>}

          {loading ? (
            <Loading compact text="Loading administration..." />
          ) : error ? (
            <div className="panel">
              <EmptyState
                icon={ShieldCheck}
                title="Administration data unavailable"
                text="Please refresh the page or check your API connection."
              />
            </div>
          ) : page === 'users' ? (
            <div className="panel">
              <PanelHeading
                title="HR access requests"
                subtitle="Verify company staff before granting recruitment access."
              >
                <span className="mini-pill">{requests.length} pending</span>
              </PanelHeading>

              {requests.length ? (
                requests.map(request => (
                  <div className="application-row admin-request" key={request.id}>
                    <div className="avatar">{initial(request.full_name)}</div>

                    <div className="application-info">
                      <b>{request.full_name || 'HR applicant'}</b>
                      <small>
                        {[
                          request.email,
                          request.company_name,
                          request.employee_id ? `ID ${request.employee_id}` : '',
                          request.job_title,
                          request.phone
                        ].filter(Boolean).join(' · ')}
                      </small>
                    </div>

                    <div className="request-actions">
                      <button
                        type="button"
                        className="outline-btn"
                        disabled={processingId !== null}
                        onClick={() => reviewRequest(request, 'rejected')}
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        className="primary-btn"
                        disabled={processingId !== null}
                        onClick={() => reviewRequest(request, 'approved')}
                      >
                        {processingId === request.id ? 'Updating...' : 'Approve'}
                        <Check size={15} />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState
                  icon={ShieldCheck}
                  title="No pending HR requests"
                  text="New registrations awaiting approval will appear here."
                />
              )}
            </div>
          ) : (
            <>
              <HeroBanner
                tag="TRUST & GOVERNANCE"
                title="One platform."
                emphasis="Clear accountability."
                text="Control access and keep hiring operations transparent."
                icon={ShieldCheck}
                action={() => setPage('users')}
                actionLabel="Review HR requests"
              />

              <div className="stats-grid">
                <StatCard
                  label="Registered users"
                  value={total(data?.users)}
                  icon={Users}
                  foot="Across all account types"
                />
                <StatCard
                  label="Job records"
                  value={total(data?.jobs)}
                  icon={BriefcaseBusiness}
                  tone="orange"
                  foot="All job statuses"
                />
                <StatCard
                  label="Applications"
                  value={total(data?.applications)}
                  icon={ClipboardList}
                  tone="blue"
                  foot="All recruitment stages"
                />
                <StatCard
                  label="HR approvals"
                  value={data?.pendingHrApprovals}
                  icon={ShieldCheck}
                  tone="pink"
                  foot="Awaiting your review"
                />
              </div>

              <div className="section-grid">
                <div className="panel">
                  <PanelHeading
                    title="Account distribution"
                    subtitle="Registered users by role"
                  />

                  {asArray(data?.users).length ? (
                    asArray(data.users).map(record => (
                      <div className="distribution-row" key={record.role}>
                        <span>{record.role}</span>
                        <b>{record.count}</b>
                      </div>
                    ))
                  ) : (
                    <EmptyState
                      icon={Users}
                      title="No user records"
                      text="Account activity will appear here."
                    />
                  )}
                </div>

                <div className="panel">
                  <PanelHeading
                    title="Governance actions"
                    subtitle="Administrative controls"
                  />

                  <button
                    type="button"
                    className="action-row"
                    onClick={() => setPage('users')}
                  >
                    <ShieldCheck size={18} />
                    Review HR access requests
                    <ChevronRight size={16} />
                  </button>

                  <button
                    type="button"
                    className="action-row"
                    onClick={() => notify('The audit log viewer is not implemented yet.')}
                  >
                    <FileText size={18} />
                    View audit trail
                    <ChevronRight size={16} />
                  </button>

                  <button
                    type="button"
                    className="action-row"
                    onClick={() => setPage('settings')}
                  >
                    <LockKeyhole size={18} />
                    Security configuration
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
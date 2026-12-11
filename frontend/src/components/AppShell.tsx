import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarClock,
  CheckCheck,
  ChevronRight,
  Database,
  FileOutput,
  FilePlus2,
  Gavel,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  ScanText,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { AppNotification } from '../types';

interface AppShellProps {
  sectionLabel: string;
  pageLabel: string;
  headerBadge?: string;
  sidebarFooterTop?: string;
  sidebarFooterBottom?: string;
  showSearch?: boolean;
  children: React.ReactNode;
}

const NAV_GROUPS = [
  {
    heading: 'Overview',
    items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    heading: 'FDR Management',
    items: [
      { to: '/fdr-repository', label: 'FDR Repository', icon: Database },
      { to: '/submit-fdr', label: 'Submit New FDR', icon: FilePlus2 },
      { to: '/ocr-verification', label: 'Document Verification', icon: ScanText },
      { to: '/discrepancies', label: 'Discrepancies', icon: AlertTriangle },
      { to: '/scrutiny', label: 'Officer Scrutiny', icon: Gavel },
    ],
  },
  {
    heading: 'Operations',
    items: [
      { to: '/maturity', label: 'Maturity Monitoring', icon: CalendarClock },
      { to: '/renewals', label: 'Renewals & Replacements', icon: RefreshCw },
      { to: '/releases', label: 'Release / Refund Requests', icon: FileOutput },
    ],
  },
  {
    heading: 'Intelligence',
    items: [
      { to: '/assistant', label: 'Regulatory AI Assistant', icon: Sparkles },
      { to: '/reports', label: 'Reports & Analytics', icon: BarChart3 },
    ],
  },
  {
    heading: 'Administration',
    items: [
      { to: '/audit-logs', label: 'Audit Logs', icon: ScrollText },
      { to: '/administration', label: 'Administration', icon: Settings },
    ],
  },
];

export const AppShell: React.FC<AppShellProps> = ({
  sectionLabel,
  pageLabel,
  headerBadge,
  sidebarFooterTop,
  sidebarFooterBottom,
  showSearch = true,
  children,
}) => {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = async () => {
    try {
      const res = await apiRequest<{ unread_count: number; results: AppNotification[] }>(
        '/notifications/'
      );
      setNotifications(res.results);
      setUnreadCount(res.unread_count);
    } catch {
      // ignore background error
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [location.pathname]);

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/notifications/', {
        method: 'POST',
        body: JSON.stringify({ action: 'mark_all_read' }),
      });
      await loadNotifications();
    } catch {
      // ignore
    }
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalQuery.trim();
    navigate(q ? `/fdr-repository?q=${encodeURIComponent(q)}` : '/fdr-repository');
  };

  const footerTop =
    sidebarFooterTop ||
    (user?.role === 'INSTITUTION' && user.institution_short
      ? user.institution_short
      : user?.region || 'AICTE Western Region');
  const footerBottom =
    sidebarFooterBottom ||
    (user?.role === 'INSTITUTION' && user.institution_aicte_id
      ? `ID: ${user.institution_aicte_id}`
      : `ROLE: ${user?.role || 'OFFICER'}`);

  const renderNav = (isMobile = false) => (
    <nav className="p-gutter-md flex flex-col gap-gutter-lg text-label-md" aria-label="Main navigation">
      {NAV_GROUPS.map((group) => (
        <div key={group.heading}>
          {(!collapsed || isMobile) && (
            <p className="px-gutter-sm mb-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
              {group.heading}
            </p>
          )}
          <div className="flex flex-col gap-gutter-xs">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  onClick={() => isMobile && setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-gutter-md px-gutter-sm py-gutter-sm rounded transition-colors ${
                      isActive
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {(!collapsed || isMobile) && (
                    <span className="truncate">{item.label}</span>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body min-h-screen flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex shrink-0 bg-light-surface-container dark:bg-dark-surface-container border-r border-light-outline dark:border-dark-outline min-h-screen flex-col justify-between transition-[width] duration-surface-enter ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div>
          <div className="h-14 px-gutter-lg border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
            <Link to="/" className="flex items-center gap-gutter-sm overflow-hidden">
              <div className="w-7 h-7 rounded bg-light-primary dark:bg-dark-primary flex items-center justify-center text-light-on-primary dark:text-dark-on-primary shrink-0">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </div>
              {!collapsed && (
                <span className="font-headline text-title-lg text-light-primary dark:text-dark-primary">
                  FDR360
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label="Toggle sidebar"
              className="p-1 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {renderNav(false)}
        </div>

        <div className="p-gutter-md border-t border-light-outline dark:border-dark-outline">
          {!collapsed && (
            <div className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <p className="font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                {footerTop}
              </p>
              <p className="font-mono text-mono-sm truncate">{footerBottom}</p>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-primary-10/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-light-surface-container dark:bg-dark-surface-container border-r border-light-outline dark:border-dark-outline h-full flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="h-14 px-gutter-lg border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
                <Link to="/" className="flex items-center gap-gutter-sm">
                  <div className="w-7 h-7 rounded bg-light-primary dark:bg-dark-primary flex items-center justify-center text-light-on-primary dark:text-dark-on-primary">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <span className="font-headline text-title-lg text-light-primary dark:text-dark-primary">
                    FDR360
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderNav(true)}
            </div>
            <div className="p-gutter-md border-t border-light-outline dark:border-dark-outline text-body-sm">
              <p className="font-medium">{footerTop}</p>
              <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {footerBottom}
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-14 bg-light-surface-container dark:bg-dark-surface-container border-b border-light-outline dark:border-dark-outline px-gutter-lg lg:px-gutter-xl flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded border border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              <Menu className="w-4 h-4" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-gutter-sm text-body-sm truncate">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant hidden sm:inline">
                {sectionLabel}
              </span>
              <ChevronRight
                className="w-3.5 h-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant hidden sm:inline shrink-0"
                aria-hidden="true"
              />
              <span className="font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                {pageLabel}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-gutter-md">
            {headerBadge && (
              <span className="hidden xl:inline-flex px-gutter-sm py-0.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm">
                {headerBadge}
              </span>
            )}

            {showSearch && (
              <form onSubmit={handleGlobalSearch} className="relative hidden md:flex items-center w-64">
                <Search
                  className="w-4 h-4 absolute left-gutter-md text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={globalQuery}
                  onChange={(e) => setGlobalQuery(e.target.value)}
                  placeholder="Search FDR #, bank, AICTE ID..."
                  className="w-full pl-9 pr-gutter-md py-1.5 rounded border border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-sm focus:outline-none focus:border-light-secondary dark:focus:border-dark-secondary focus-visible:ring-2 focus-visible:ring-light-secondary"
                />
              </form>
            )}

            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setUserMenuOpen(false);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded border border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-warm-yellow" />
                )}
              </button>

              {notifOpen && (
                <div
                  className="absolute right-0 mt-2 w-80 sm:w-96 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md z-40 overflow-hidden"
                  style={{ boxShadow: '0 4px 16px rgba(33, 27, 43, 0.12)' }}
                >
                  <div className="px-gutter-lg py-gutter-md border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="font-title text-title-md">Notifications</span>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-mono text-mono-sm">
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="inline-flex items-center gap-1 text-label-md text-light-secondary dark:text-dark-secondary hover:underline"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Mark all read</span>
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-light-outline dark:divide-dark-outline">
                    {notifications.length === 0 ? (
                      <p className="p-gutter-lg text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        No regulatory alerts right now.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={async () => {
                            await apiRequest('/notifications/', {
                              method: 'POST',
                              body: JSON.stringify({ id: n.id }),
                            }).catch(() => {});
                            setNotifOpen(false);
                            loadNotifications();
                            navigate(n.link_path || '/dashboard');
                          }}
                          className={`w-full text-left px-gutter-lg py-gutter-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high flex flex-col gap-1 ${
                            n.is_read ? 'opacity-70' : 'bg-light-primary-container/20 dark:bg-dark-primary-container/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-title text-body-md font-semibold">
                              {n.title}
                            </span>
                            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                              {n.created_display}
                            </span>
                          </div>
                          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded border border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              {isDark ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {/* User Profile & Sign Out */}
            <div className="relative pl-gutter-md border-l border-light-outline dark:border-dark-outline">
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-gutter-sm text-left"
              >
                <div className="w-8 h-8 rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center font-label text-label-md">
                  {user?.initials || 'SO'}
                </div>
                <div className="hidden sm:block leading-tight">
                  <p className="text-label-md text-light-on-surface dark:text-dark-on-surface">
                    {user?.title || 'Scrutiny Officer'}
                  </p>
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {user?.institution_short || user?.region || 'AICTE Western Region'}
                  </p>
                </div>
              </button>

              {userMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-60 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md z-40 p-gutter-md flex flex-col gap-gutter-sm"
                  style={{ boxShadow: '0 4px 16px rgba(33, 27, 43, 0.12)' }}
                >
                  <div className="pb-gutter-sm border-b border-light-outline dark:border-dark-outline text-body-sm">
                    <p className="font-medium">{user?.email}</p>
                    <p className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary mt-0.5">
                      PERMISSION: {user?.role}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setUserMenuOpen(false);
                      await logout();
                      navigate('/login');
                    }}
                    className="w-full inline-flex items-center gap-2 px-gutter-sm py-1.5 rounded text-label-md text-error hover:bg-light-error-container dark:hover:bg-dark-error-container"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out / Switch Role</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {children}
      </div>
    </div>
  );
};

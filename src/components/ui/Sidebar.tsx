'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { md3 } from './MD3Theme';

const navItems = [
  { href: '/dashboard', icon: '🏠', label: 'Главная' },
  { href: '/nutrition', icon: '🍽️', label: 'Питание' },
  { href: '/workouts', icon: '💪', label: 'Тренировки' },
  { href: '/wellness', icon: '🌿', label: 'Самочувствие' },
  { href: '/profile', icon: '⚙️', label: 'Профиль' },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <>
      {/* Десктопный сайдбар */}
      <aside
        className="embody-sidebar"
        style={{
          width: '260px',
          background: md3.surface,
          borderRight: `1px solid ${md3.border}`,
          display: 'flex',
          flexDirection: 'column',
          padding: '2rem 1.2rem',
          boxSizing: 'border-box',
          position: 'fixed',
          top: 0,
          bottom: 0,
          left: 0,
        }}
      >
        {/* Логотип */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', marginBottom: '1.8rem' }}>
          <div
            style={{
              fontSize: '2.45rem',
              lineHeight: 1.05,
              fontWeight: 900,
              color: md3.primary,
              letterSpacing: '-0.03em',
            }}
          >
            EmBody <span style={{ fontSize: '1.9rem' }}>🌱</span>
          </div>
          <span
            style={{
              fontSize: '0.92rem',
              fontWeight: 700,
              color: md3.textMuted,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            Health &amp; Fitness
          </span>
        </div>

        {/* Навигация */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.8rem',
                  padding: '0.9rem 1.2rem',
                  borderRadius: '16px',
                  textDecoration: 'none',
                  fontWeight: 600,
                  fontSize: '0.95rem',
                  background: isActive ? md3.primaryContainer : 'transparent',
                  color: isActive ? md3.primary : md3.textMain,
                  transition: 'all 0.2s ease',
                }}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Нижняя часть сайдбара */}
        <div style={{ fontSize: '0.78rem', color: md3.textMuted, paddingLeft: '0.5rem' }}>
          Material Design 3 • 2026
        </div>
      </aside>

      {/* Мобильная нижняя навигация */}
      <nav className="embody-mobile-nav" aria-label="Мобильная навигация">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="embody-mobile-link"
              style={{
                background: isActive ? md3.primaryContainer : 'transparent',
                color: isActive ? md3.primary : md3.textMain,
              }}
            >
              <span style={{ fontSize: '1.05rem', lineHeight: 1 }}>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
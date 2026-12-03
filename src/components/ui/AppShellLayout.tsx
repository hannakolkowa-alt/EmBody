'use client';

import React from 'react';
import Sidebar from '@/components/ui/Sidebar';
import { useAppTheme } from '@/components/ui/ThemeContext';

interface AppShellLayoutProps {
  children: React.ReactNode;
  variant?: 'dashboard' | 'section';
}

export default function AppShellLayout({
  children,
  variant = 'section',
}: AppShellLayoutProps) {
  const { md3 } = useAppTheme();

  if (variant === 'dashboard') {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: md3.bg,
          color: md3.textMain,
          width: '100%',
          transition: 'background-color 0.25s ease, color 0.25s ease',
        }}
      >
        <Sidebar />
        <main
          className="embody-dashboard-main"
          style={{
            marginLeft: '260px',
            width: 'calc(100% - 260px)',
            padding: '2.5rem',
            boxSizing: 'border-box',
            minHeight: '100vh',
          }}
        >
          {children}
        </main>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        minHeight: '100vh',
        background: md3.bg,
        color: md3.textMain,
        margin: 0,
        padding: 0,
        transition: 'background-color 0.25s ease, color 0.25s ease',
      }}
    >
      <Sidebar />
      <main
        className="embody-dashboard-main"
        style={{
          marginLeft: '260px',
          flex: 1,
          padding: '2.5rem 3rem',
          boxSizing: 'border-box',
          minHeight: '100vh',
        }}
      >
        {children}
      </main>
    </div>
  );
}
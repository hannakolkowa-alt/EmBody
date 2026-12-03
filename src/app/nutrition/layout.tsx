import Sidebar from '@/components/ui/Sidebar';
import { md3 } from '@/components/ui/MD3Theme';

export default function NutritionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: md3.bg, margin: 0, padding: 0 }}>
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
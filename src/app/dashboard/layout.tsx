import Sidebar from '@/components/ui/Sidebar';
import { md3 } from '@/components/ui/MD3Theme';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Убрали display: 'flex', оставили обычный блочный контейнер
    <div style={{ minHeight: '100vh', background: md3.bg, width: '100%' }}>
      <Sidebar />
      <main 
        style={{ 
          marginLeft: '260px', // Отступ под ширину Sidebar
          width: 'calc(100% - 260px)', // Занимает ВСЮ оставшуюся ширину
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
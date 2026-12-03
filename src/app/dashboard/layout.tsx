import AppShellLayout from '@/components/ui/AppShellLayout';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShellLayout variant="dashboard">{children}</AppShellLayout>;
}
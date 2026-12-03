import AppShellLayout from '@/components/ui/AppShellLayout';

export default function WorkoutsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShellLayout variant="section">{children}</AppShellLayout>;
}
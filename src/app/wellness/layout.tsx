import AppShellLayout from '@/components/ui/AppShellLayout';

export default function WellnessLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShellLayout variant="section">{children}</AppShellLayout>;
}
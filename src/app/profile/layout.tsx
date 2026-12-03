import AppShellLayout from '@/components/ui/AppShellLayout';

export default function ProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShellLayout variant="section">{children}</AppShellLayout>;
}
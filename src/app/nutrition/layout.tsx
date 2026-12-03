import AppShellLayout from '@/components/ui/AppShellLayout';

export default function NutritionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShellLayout variant="section">{children}</AppShellLayout>;
}
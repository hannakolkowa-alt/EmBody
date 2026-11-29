import { redirect } from 'next/navigation';

export default function AuthPage() {
  // Перенаправляем с /auth на главную страницу, где теперь живет вся форма
  redirect('/');
}
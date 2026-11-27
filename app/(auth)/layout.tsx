import AuthShell from '@/features/auth/AuthShell';
import './auth.css';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthShell>{children}</AuthShell>;
}

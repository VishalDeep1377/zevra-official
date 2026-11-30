import type { Metadata } from 'next';
import AuthShell from '@/features/auth/AuthShell';
import './auth.css';

export const metadata: Metadata = {
  title: {
    template: '%s | ZEVRA',
    default: 'Sign In | ZEVRA',
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthShell>{children}</AuthShell>;
}

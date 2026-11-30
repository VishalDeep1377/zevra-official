import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Reset Password',
};

export default function ResetPasswordRedirectPage() {
  redirect('/login');
}

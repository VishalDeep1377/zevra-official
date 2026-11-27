import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    { error: 'Email/password sign-in is disabled. Please continue with Google.' },
    { status: 410 }
  );
}

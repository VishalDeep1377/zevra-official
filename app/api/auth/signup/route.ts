import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    { error: 'Email/password signup is disabled. Please continue with Google.' },
    { status: 410 }
  );
}

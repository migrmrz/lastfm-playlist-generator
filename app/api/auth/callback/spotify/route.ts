import { NextResponse, type NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const error = url.searchParams.get('error');
  const origin = url.origin;

  if (error) {
    const message = encodeURIComponent(error);
    return NextResponse.redirect(`${origin}/?authError=${message}`);
  }

  return NextResponse.redirect(`${origin}/builder`);
}

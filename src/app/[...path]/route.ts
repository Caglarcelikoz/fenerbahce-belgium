import { redirect } from 'next/navigation';

// Until launch there is only the home page: every other address goes there.
// Temporary (307), so browsers do not remember it once real pages exist.
export function GET() {
  redirect('/');
}

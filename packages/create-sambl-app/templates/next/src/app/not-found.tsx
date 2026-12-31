import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="starter-not-found">
      <h1>Page not found</h1>
      <p>This page is not in the project yet.</p>
      <Link href="/">Go to home page</Link>
    </main>
  );
}

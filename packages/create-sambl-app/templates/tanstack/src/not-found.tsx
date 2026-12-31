import { Link } from '@tanstack/react-router';

export function NotFound() {
  return (
    <main className="starter-not-found">
      <h1>Page not found</h1>
      <p>This page is not in the project yet.</p>
      <Link to="/">Go to home page</Link>
    </main>
  );
}

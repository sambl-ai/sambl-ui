import { createFileRoute } from '@tanstack/react-router';
import { StarterHome } from '../components';

export const Route = createFileRoute('/')({ component: Home });

function Home() {
  return <StarterHome framework="TanStack Start" packageManager="pnpm" layout="single" />;
}

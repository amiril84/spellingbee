import { ButtonLink } from '../components/ui';
import { LogoMark } from '../components/Logo';

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-4 text-center">
      <div>
        <LogoMark className="mx-auto size-16" />
        <h1 className="mt-5 font-display text-3xl font-bold">Page not found</h1>
        <p className="mt-2 text-ink-500">This page buzzed off. Let's get you back.</p>
        <ButtonLink to="/" className="mt-6">
          Go home
        </ButtonLink>
      </div>
    </div>
  );
}

import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export default function NotFound() {
  return (
    <main className="nova-grid flex flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <Logo />
      <p className="mt-8 font-display text-6xl font-bold text-electric">404</p>
      <h1 className="mt-2 text-2xl font-bold text-navy">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-navy-soft">The page you are looking for does not exist or you do not have access to it.</p>
      <ButtonLink href="/" className="mt-6">
        Back to home
      </ButtonLink>
    </main>
  );
}

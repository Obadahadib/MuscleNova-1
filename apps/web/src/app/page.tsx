import { ButtonLink } from "@/components/ui/button";
import { Alert, Badge } from "@/components/ui/feedback";
import { Logo } from "@/components/ui/logo";
import { muscleCategories, roadmap } from "@/lib/muscle-categories";
import { getCurrentUser } from "@/server/auth/session";
import { getSettings } from "@/server/settings";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const [user, settings, sp] = await Promise.all([getCurrentUser(), getSettings(), searchParams]);
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line bg-canvas/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-2" aria-label="Account">
            {user ? (
              <ButtonLink href="/app" size="sm">
                Open dashboard
              </ButtonLink>
            ) : (
              <>
                <ButtonLink href="/login" variant="ghost" size="sm">
                  Sign in
                </ButtonLink>
                {settings.registrationOpen ? (
                  <ButtonLink href="/register" size="sm">
                    Get started
                  </ButtonLink>
                ) : null}
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="nova-grid border-b border-line">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
            {sp.deleted ? (
              <div className="mb-8 max-w-xl">
                <Alert tone="success">Your account and its data have been permanently deleted.</Alert>
              </div>
            ) : null}
            <Badge tone="success">Science-based training platform</Badge>
            <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-[1.08] text-navy sm:text-6xl">
              Build muscle with <span className="text-electric">evidence</span>, not guesswork.
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-navy-soft">{settings.siteTagline}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {user ? (
                <ButtonLink href="/app" size="lg">
                  Open your dashboard
                </ButtonLink>
              ) : settings.registrationOpen ? (
                <>
                  <ButtonLink href="/register" size="lg">
                    Create a free account
                  </ButtonLink>
                  <ButtonLink href="/login" size="lg" variant="secondary">
                    Sign in
                  </ButtonLink>
                </>
              ) : (
                <ButtonLink href="/login" size="lg">
                  Sign in
                </ButtonLink>
              )}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6" aria-labelledby="categories">
          <h2 id="categories" className="text-2xl font-bold text-navy">
            Five muscle categories. One specialist for each.
          </h2>
          <p className="mt-2 max-w-2xl text-navy-soft">MuscleNova organises anatomy, exercises, research and coaching around five primary categories.</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {muscleCategories.map((c, i) => (
              <li key={c.slug} className="rounded-2xl border border-line bg-surface p-5 shadow-card">
                <span className="font-display text-xs font-bold text-electric">0{i + 1}</span>
                <h3 className="mt-1 text-lg font-bold text-navy">{c.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-soft">{c.muscles}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-line bg-surface" aria-labelledby="roadmap">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 id="roadmap" className="text-2xl font-bold text-navy">
              What is available today
            </h2>
            <p className="mt-2 max-w-2xl text-navy-soft">MuscleNova is being built in stages. This list shows honestly what works now and what is still in development.</p>
            <ul className="mt-8 divide-y divide-line rounded-2xl border border-line">
              {roadmap.map((r) => (
                <li key={r.name} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <span className="text-sm font-medium text-navy">{r.name}</span>
                  {r.done ? <Badge tone="success">Available</Badge> : <Badge>In development</Badge>}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-navy-soft sm:px-6">
          <span>© {new Date().getFullYear()} MuscleNova. Educational content, not medical advice.</span>
          {settings.supportEmail ? (
            <a className="font-semibold text-electric hover:underline" href={`mailto:${settings.supportEmail}`}>
              {settings.supportEmail}
            </a>
          ) : null}
        </div>
      </footer>
    </>
  );
}

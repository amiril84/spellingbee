import { ArrowRight, Ear, KeyRound, Lock, Mic, Sparkles, Timer, BookOpen, ShieldCheck } from 'lucide-react';
import { Navigate } from 'react-router';
import { Logo, LogoMark } from '../components/Logo';
import { ButtonLink, Card } from '../components/ui';
import { useAuth } from '../lib/auth';

export default function Landing() {
  const { me, loading } = useAuth();
  if (!loading && me) return <Navigate to="/home" replace />;
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <ButtonLink to="/signin" variant="secondary" size="sm">
          Sign in
        </ButtonLink>
      </header>

      <section className="relative overflow-hidden">
        <div className="hex-pattern pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_70%_30%,black,transparent_70%)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-16 sm:px-6 md:grid-cols-[1.1fr_1fr] md:pt-16 md:pb-24">
          <div className="animate-fade-up">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-ink-900 px-3.5 py-1.5 text-xs font-semibold text-cream-50">
              <Lock className="size-3.5 text-honey-400" />
              Invite-only practice space
            </div>
            <h1 className="font-display text-4xl leading-[1.05] font-extrabold tracking-tight text-ink-900 sm:text-5xl lg:text-6xl">
              Practise spelling bee <span className="relative whitespace-nowrap text-honey-700">out loud.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-600">
              Hear a word read by a British examiner, say it, spell it letter by letter, and say it again — just like a real spelling bee.
              AI listens to your answer and tells you exactly which letters to fix.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink to="/register" size="lg" className="sm:w-auto">
                <KeyRound className="size-5" />I have an invite code
              </ButtonLink>
              <ButtonLink to="/signin" variant="secondary" size="lg">
                Sign in
                <ArrowRight className="size-5" />
              </ButtonLink>
            </div>
            <div className="mt-6 flex max-w-xl gap-3 rounded-2xl bg-white/80 p-4 text-sm ring-1 ring-cream-300 backdrop-blur">
              <Lock className="mt-0.5 size-5 shrink-0 text-honey-700" />
              <p className="text-ink-600">
                <strong className="text-ink-900">Spelling Bee Coach is invite-only.</strong> To join, ask the owner for an invite code. Already have an account?
                Sign in with your email — we send you a one-time code, no password needed.
              </p>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md animate-pop-in md:mx-0">
            <Card className="relative overflow-hidden p-6 shadow-pop">
              <div className="flex items-center justify-between text-xs font-semibold text-ink-400">
                <span>WORD 3 OF 10</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-honey-100 px-2.5 py-1 text-honey-800">
                  <BookOpen className="size-3.5" />
                  Study mode
                </span>
              </div>
              <div className="mt-6 flex flex-col items-center">
                <div className="grid size-24 place-items-center rounded-full bg-honey-500 shadow-[0_0_0_10px_rgb(245_183_10/0.18)]">
                  <Ear className="size-10 text-ink-900" />
                </div>
                <p className="mt-4 font-display text-lg font-bold">Listen (1 left)</p>
                <p className="text-sm text-ink-500">You can listen to each word up to 2 times.</p>
              </div>
              <div className="mt-6 rounded-2xl bg-cream-100 p-4">
                <p className="text-xs font-semibold text-ink-400">WHAT WE HEARD</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {'NECESARY'.split('').map((l, i) => (
                    <span key={i} className={`grid size-8 place-items-center rounded-lg font-mono text-sm font-bold ${i === 5 ? 'bg-berry-100 text-berry-700' : 'bg-white text-ink-800 ring-1 ring-cream-300'}`}>
                      {l}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-sm text-ink-700">
                  <strong>So close!</strong> <em>Necessary</em> has one C and two S's.
                </p>
              </div>
            </Card>
            <div className="absolute -top-5 -right-3 hidden rotate-6 sm:block">
              <LogoMark className="size-16 drop-shadow-lg" />
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-cream-200 bg-white/70">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="font-display text-2xl font-bold sm:text-3xl">How it works</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              { icon: Ear, t: '1. Listen', d: 'The examiner reads the word, uses it in a sentence, and reads it again.' },
              { icon: Mic, t: '2. Answer out loud', d: 'Say the word, spell it letter by letter, say the word again, then press Submit.' },
              { icon: Sparkles, t: '3. Get feedback', d: 'See the letters we heard next to the correct spelling, plus a tip to remember it.' },
            ].map((s) => (
              <div key={s.t} className="rounded-2xl bg-cream-50 p-5 ring-1 ring-cream-200">
                <div className="grid size-11 place-items-center rounded-xl bg-honey-500">
                  <s.icon className="size-5 text-ink-900" />
                </div>
                <p className="mt-4 font-display text-lg font-bold">{s.t}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-600">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">Two ways to practise</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Card className="p-6">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-xl bg-sky-50 text-sky-700">
                <BookOpen className="size-5" />
              </div>
              <h3 className="font-display text-xl font-bold">Study mode</h3>
            </div>
            <ul className="mt-4 space-y-2 text-sm text-ink-600">
              <li>• No timer — take your time.</li>
              <li>• Press Listen up to 2 times per word, and hear the definition.</li>
              <li>• Your answer is checked right away, with the correct spelling.</li>
            </ul>
          </Card>
          <Card className="p-6">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-xl bg-berry-50 text-berry-600">
                <Timer className="size-5" />
              </div>
              <h3 className="font-display text-xl font-bold">Exam mode</h3>
            </div>
            <ul className="mt-4 space-y-2 text-sm text-ink-600">
              <li>• Each word is read twice automatically, with a short pause.</li>
              <li>• 45 seconds to answer; time out means automatic submit.</li>
              <li>• All scores and correct spellings are shown at the end.</li>
            </ul>
          </Card>
        </div>
        <div className="mt-8 flex gap-3 rounded-2xl bg-sky-50 p-4 text-sm text-ink-700 ring-1 ring-sky-100">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-sky-700" />
          <p>
            <strong>Your privacy:</strong> your recording is sent to Google Gemini to hear the letters and the result to Anthropic Claude for feedback. Recordings are
            never stored — only the letters we heard and your score.
          </p>
        </div>
      </section>

      <footer className="border-t border-cream-200 py-8 text-center text-sm text-ink-400">
        Spelling Bee Coach · Invite-only · <a className="underline hover:text-ink-700" href="/register">Join with an invite code</a>
      </footer>
    </div>
  );
}

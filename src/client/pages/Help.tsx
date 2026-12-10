import { BookOpen, Keyboard, Mic, Timer } from 'lucide-react';
import { useState } from 'react';
import type { Timing } from '../../shared/api';
import { HowToAnswer } from '../components/Intro';
import { Card, PageHeader } from '../components/ui';

// Defaults shown in Help; the live values come from the server during a session.
const TIMING: Timing = { studyMaxListens: 2, examReadCount: 2, examGapSeconds: 3, examAnswerSeconds: 45, maxRecordingSeconds: 60 };

export default function Help() {
  const [demo, setDemo] = useState(false);
  const [dont, setDont] = useState(false);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Help & rules" subtitle="How Spelling Bee Coach works." />

      <Card className="p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <Mic className="size-5 text-honey-600" /> How to answer out loud
        </h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-ink-700">
          <li>Say the word.</li>
          <li>Spell it letter by letter, clearly, with short pauses.</li>
          <li>Say the word again.</li>
          <li>Press Submit.</li>
        </ol>
        <p className="mt-3 text-sm text-ink-500">
          Say “double S” or “S, S”: both are fine. If you correct yourself in the middle of spelling, the answer counts as incorrect, like in a real spelling bee.
        </p>
        {demo ? (
          <div className="-mx-4 mt-2">
            <HowToAnswer mode="study" method="speak" timing={TIMING} onDone={() => setDemo(false)} dontShowAgain={dont} setDontShowAgain={setDont} />
          </div>
        ) : (
          <button className="mt-3 text-sm font-semibold text-honey-700 underline underline-offset-2" onClick={() => setDemo(true)}>
            Watch the example again
          </button>
        )}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <BookOpen className="size-5 text-sky-600" /> Study mode
          </h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink-700">
            <li>No timer.</li>
            <li>Listen to each word up to {TIMING.studyMaxListens} times. Then the Listen button turns off.</li>
            <li>You can hear the definition and an example sentence.</li>
            <li>Your answer is checked straight away and you see the correct spelling.</li>
            <li>If we cannot hear you clearly, you can try again.</li>
          </ul>
        </Card>
        <Card className="p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <Timer className="size-5 text-berry-600" /> Exam mode
          </h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink-700">
            <li>
              Each word is read {TIMING.examReadCount} times automatically, with a {TIMING.examGapSeconds}-second pause. There is no Listen button.
            </li>
            <li>You then have {TIMING.examAnswerSeconds} seconds to answer. Recording starts by itself.</li>
            <li>When time runs out, your answer is submitted automatically.</li>
            <li>Scores and correct spellings are shown at the end.</li>
          </ul>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <Keyboard className="size-5 text-ink-500" /> Typing instead of speaking
        </h2>
        <p className="mt-2 text-sm text-ink-700">
          If you cannot use a microphone, you can type your answers. Typing only checks the spelling. The speaking steps (saying the word before and after) are not scored, so practise out loud when you can.
        </p>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold">How answers are checked</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink-700">
          <li>An AI model listens to your recording and writes down the letters it heard. It is not told the correct word.</li>
          <li>The app compares those letters with the correct spelling. Accepted British and American spellings both count.</li>
          <li>A second AI model writes a short tip. It cannot change your score.</li>
          <li>If you think we misheard you, press “I was misheard” on the result. It helps us improve.</li>
        </ul>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold">Tips for clear recordings</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink-700">
          <li>Use a quiet room and hold the device about 20–30 cm from your mouth.</li>
          <li>On iPhone and iPad, use Safari and allow the microphone when asked.</li>
          <li>Turn the volume up and the silent switch off, so you can hear the words.</li>
        </ul>
      </Card>
    </div>
  );
}

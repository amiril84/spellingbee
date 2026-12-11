# Explainer video prompt: Spelling Bee Coach (10 seconds, MP4)

> **Cara pakai (Bahasa Indonesia):**
> - Salin bagian **PROMPT** di bawah ke tool pembuat video Anda. Itu bisa AI video generator, motion
>   designer, atau tool kode seperti Remotion atau HyperFrames.
> - Lampirkan screenshot di folder `docs/video/reference/` sebagai gambar referensi. Screenshot ini
>   diambil dari aplikasi asli, jadi warna, font dan komponennya persis sama.
> - Voiceover dibuat terpisah di ElevenLabs (bagian **VOICEOVER**), lalu ditempel ke video.
> - Generator video AI sering merusak teks di dalam UI. Kalau hasilnya begitu, pakai cara B di
>   bagian **Production approach**.

---

## FOR THE `video-explainer-creator` SKILL: STYLE OVERRIDE

> Jika memakai skill `video-explainer-creator`, salin juga bagian ini, letakkan **sebelum** bagian
> PROMPT. Tanpa bagian ini skill memakai gaya bawaannya: latar biru navy dan font Poppins.

**Do not use the house style (navy / yellow / teal, Poppins).** This is my own app, Spelling Bee
Coach, and I own its design. So the rule "never reproduce exact UIs" does not apply here: reproduce
the real UI from the attached screenshots as faithfully as possible. Brand style for this video:

| House-style role | Replace with | Hex |
|---|---|---|
| Background (`NAVY`) | Cream page background with a faint dot grid (1 px dots every 22 px, ink at 3.5% opacity) | `#FBF7EE` |
| Attention (`YELLOW`) | Honey | `#F5B70A` |
| Main / success (`TEAL`) | Leaf green | `#2F9E5B` |
| Panel (`PANEL`) | White cards, 1 px outline `#F4ECD9`, radius 20 px, soft shadow | `#FFFFFF` |
| Mid (`MID`) | Cream | `#F4ECD9` (lines and inactive parts `#E9DCBD`) |
| Slate (`SLATE`) | Grey ink | `#7C8292` |
| Text | Dark ink on cream and inside white cards; never white text on cream | `#1F2430` |
| Recording / wrong | Berry red | `#D64545` |
| Caption pill | White pill, outline `#E9DCBD`, dark ink text (not a navy pill) | `#FFFFFF` |
| End card only | Dark ink card with a honey hex pattern, cream and honey text | `#1F2430` |

**Production notes:**
- **Font:** **Nunito** (rounded, like the app's SF Pro Rounded). Set `FONT_FAMILY=Nunito` and install
  Nunito instead of Poppins.
- **Colours:** in production, change the colour constants in `engine.py` (`NAVY`, `YELLOW`, `TEAL`,
  `PANEL`, `MID`, `SLATE`) to the values above. Then check every frame: no navy or teal anywhere.
- **Show the real app:** use the attached screenshots as the hero object, cropped and animated,
  instead of a simplified look-alike.
- **No characters:** do not generate people or characters; the app screens carry the story. In the
  interview, answer the Style question with "brand colours above" and the image-assets question
  with "yes, I have assets: the attached screenshots".

---

## PROMPT

Create a **10-second animated product explainer video** for a web app called **Spelling Bee Coach**.
The video introduces what the app is and shows, in four quick steps, how to use it.

### Output

- **Format:** MP4, H.264 video, AAC audio 48 kHz stereo.
- **Size:** 1920×1080 (16:9), 30 fps. If a vertical version is also wanted, make a 1080×1920 (9:16)
  cut with the same shots stacked vertically.
- **Duration:** exactly 10.0 seconds.
- **Audio:** the English voiceover below, plus a very soft, light, upbeat background music bed at
  about −24 LUFS under the voice. Optionally add a subtle UI "tick" on each button press.
- **Style:** clean, modern, friendly flat UI animation in the style of a premium app-store promo.
  Use **screen-recording-style UI shots** that match the real app exactly, floating on the app's
  cream background with soft shadows. Use smooth, gentle camera push-ins. No people, no 3D
  characters, no stock footage.

### The app in one sentence

Spelling Bee Coach lets you practise spelling bee **out loud**:
1. A British examiner reads a word.
2. You say the word, spell it letter by letter, then say it again.
3. AI checks every letter and tells you what to fix.

### Design system: match the real app exactly

Use these exact values. Do not invent new colours, fonts, gradients or icon styles. Use the
reference screenshots as the source of truth.

**Colours**

| Token | Hex | Used for |
|---|---|---|
| cream-100 (page background) | `#FBF7EE` | Every background, with a faint dot grid (1 px dots, 22 px apart, ink at 3.5% opacity) |
| cream-50 | `#FFFDF8` | Light text on dark, inner panels |
| cream-200 / cream-300 | `#F4ECD9` / `#E9DCBD` | Card outlines, dividers, inactive meter bars |
| white | `#FFFFFF` | Cards |
| honey-500 (primary brand) | `#F5B70A` | Primary buttons, the round Listen button, logo, progress fill |
| honey-600 / honey-700 | `#D99A00` / `#A87400` | "Coach" in the logo, highlighted headline words |
| honey-50 / honey-100 | `#FFF8E1` / `#FFEFBF` | Scoring panel background, light badges |
| ink-900 (text, dark UI) | `#1F2430` | Headlines, body text, the dark "Record my answer" button, dark hero card |
| ink-500 / ink-600 | `#5B6170` / `#434958` | Secondary text |
| leaf-500 / leaf-50 | `#2F9E5B` / `#EAF7EF` | "Correct!" check badge, correct letters |
| berry-500 / berry-50 | `#D64545` / `#FDECEC` | Recording state, red Stop button, wrong letters |
| sky-500 / sky-50 | `#2F7BD6` / `#EAF3FD` | The small "Study" mode badge |

**Typography**
- **Headlines:** rounded system sans (SF Pro Rounded, or Nunito as a substitute), extra-bold, tight
  letter spacing.
- **Body:** system sans (SF Pro / Inter / Segoe UI), regular and semibold.
- **Letter tiles:** monospace (SF Mono / Menlo).
- All text is in **English, British spelling** ("Practise").

**Shapes and depth**
- Cards: white, corner radius 20 px, 1 px `#F4ECD9` outline, soft shadow
  `0 4px 16px -4px rgba(31,36,48,0.08)`.
- Buttons:
  - Corner radius 12–20 px. Large buttons are 64 px tall.
  - Primary buttons are honey `#F5B70A` with dark text and a subtle darker bottom edge.
- The **Listen** button is a large honey circle with a dark speaker icon.
- Icons: **Lucide** line icons, 2 px stroke (Volume2, Mic, Square, Send, Hourglass, CircleCheck).
- Hex pattern: thin honey hexagon outlines at 22% opacity, used only on the dark hero card and the
  end card.
- **Logo:**
  - A honey hexagon containing a dark inner hexagon and a stylised honey bee with white wings.
  - Wordmark: "Spelling Bee" in ink-900 and "**Coach**" in honey-600, rounded bold.
  - See the top-left of `01-landing.png`.

**Motion (match the app)**
- Elements enter with a gentle "pop-in": scale 0.96 → 1 and 6 px up, 260 ms, with a slight
  overshoot (cubic-bezier 0.2, 0.9, 0.3, 1.2).
- Text fades up 8 px over 320 ms.
- Scoring indicator:
  - The hourglass flips 180° and pauses, on a 2 s loop.
  - A short honey bar slides across a pale honey track, on a 1.4 s loop.
- Recording: a red pulse ring around the button (box-shadow ring expanding to 18 px and fading,
  1.6 s), and the level-meter bars bounce with the voice.

### Storyboard (10.0 s)

| Time | Shot | On screen | Reference |
|---|---|---|---|
| **0.0–1.8 s** | **Title** | Cream dotted background. The logo pops in at the centre, then the headline fades up: "Practise spelling bee **out loud.**" ("out loud." in honey-700). Small dark pill above it: "Invite-only practice space". | `01-landing.png` |
| **1.8–3.6 s** | **1 · Hear the word** | The Study question card slides up: header "Word 1 of 3", mode badge "Study", progress bar at top. The big honey Listen circle pulses as if pressed. Its label changes to "Listening…" then "Listen again (1 left)", and the two small dots fill. Thin animated sound waves come from the speaker icon. Caption chip: **"1 · Hear the word"**. | `04-study-question.png` |
| **3.6–6.0 s** | **2 · Say it, spell it, say it again** | The dark "Record my answer" button is pressed and becomes the red **Stop** button. The panel turns pale red and shows "● Recording 0:03 / 1:00", with red level-meter bars bouncing. The three step chips light up one after another: "1. Say the word" → "2. Spell it letter by letter" → "3. Say the word again". In sync, large mono letter tiles pop in one by one above the card: **N E C E S S A R Y**. Caption chip: **"2 · Say it · spell it · say it again"**. | `05-recording.png`, `06-recorded.png` |
| **6.0–7.4 s** | **3 · AI checks every letter** | The honey **Submit** button is pressed. The pale honey "Checking your answer" panel appears, with the hourglass flipping and the indeterminate bar sliding. Text: "Checking each letter…". Caption chip: **"3 · AI checks every letter"**. | `08-checking.png` |
| **7.4–8.6 s** | **4 · See what to fix** | A green check badge pops in with "**Correct!**". Below it, the word card shows "necessary" with the spaced letters N E C E S S A R Y in green tiles, and the honey "Next word →" button. A tiny confetti burst in honey and leaf colours. Caption chip: **"4 · Get instant feedback"**. | `07-result-correct.png` |
| **8.6–10.0 s** | **End card** | Cut to the dark ink-900 card with the honey hex pattern. The logo and wordmark are in cream and honey. Below: **"Study mode · Exam mode"** and the URL **spellingbee.masaril.dev** in honey-500. A small line: "Invite only · Works on PC, iPad and iPhone". Hold still for the last 0.6 s. | `02-home.png` (dark hero card) |

**Caption chips:** white pill, 1 px cream-300 outline, ink-900 semibold text, at the bottom centre.
They pop in with each step and leave with a 150 ms fade.

**Transitions:** quick (200–300 ms) slide-and-fade between shots, on a consistent left-to-right
flow. No flashy wipes.

### Do not

- Do not invent UI that isn't in the references: no sidebars, no dark mode, no purple/blue
  gradients, no glassmorphism, no neon.
- Do not misspell any text. Every on-screen word must match the storyboard exactly, especially
  **"necessary"** and **N E C E S S A R Y**.
- Do not show real people, faces, school logos or brand logos other than Spelling Bee Coach.
- Do not use American spelling ("Practice" as a verb); use "Practise".
- Do not add subtitles that differ from the voiceover.

---

## VOICEOVER (ElevenLabs v4, English)

**Settings for ElevenLabs (Text to Speech):**

| Setting | Value |
|---|---|
| Model | **Eleven v4** (`eleven_v4`) |
| Language | English (British) |
| Voice | **Alice: Clear, Engaging Educator**, voice ID `Xb7hH8MSUJpSbSDYk0k2`. A friendly British female e-learning voice from the ElevenLabs premade library. |
| Alternative voice | **Alfie**, voice ID `CtSU3hO2O1rchGIHJVJK`. A British male voice, the same one used for the speller in the app's tutorial. |
| Speed | 1.0 (use 1.05 if the take runs longer than 8.6 s) |
| Stability / Similarity / Style | about 50% / 75% / 20%: warm, clear, upbeat but not salesy |
| Takes | **1**. ElevenLabs credits are limited, so generate once and don't regenerate unless the result is unusable. |
| Output | MP3 44.1 kHz or WAV. Place it at 0.3 s on the timeline. |

**Script.** Paste exactly this. It is 22 words and about 8 seconds at a natural pace.

```
Spelling Bee Coach. Hear the word… say it, spell it, say it again. And AI shows you exactly which letters to fix.
```

**Timing guide:**

| Voiceover line | Shot | Time |
|---|---|---|
| "Spelling Bee Coach." | Title | 0.3–1.6 s |
| "Hear the word…" | Step 1 | 1.9–3.0 s |
| "say it, spell it, say it again." | Step 2 | 3.6–5.9 s |
| "And AI shows you exactly which letters to fix." | Steps 3 and 4 | 6.1–8.5 s |
| *(no voice: music tail)* | End card | 8.6–10.0 s |

If the take is longer than about 8.4 s, speed it up slightly in the editor rather than regenerating.
Don't let the voice run over the end card.

---

## Production approach

- **A. AI video generator** (for example ElevenLabs video, Veo, Runway or Kling):
  - Give the PROMPT, attach the reference screenshots, and generate silent video.
  - Then add the ElevenLabs voiceover in an editor (CapCut, DaVinci Resolve, Premiere) and export
    MP4.
  - Check every frame for garbled UI text.
- **B. Most faithful (recommended for an exact design-system match):**
  - Animate the **real screenshots** in `docs/video/reference/`, or a screen recording of
    https://spellingbee.masaril.dev, in a motion tool (CapCut keyframes, After Effects, Canva,
    Remotion or HyperFrames). Follow the storyboard and motion specs above.
  - Add the letter tiles, caption chips and end card as simple overlays in the same colours.
  - Lay the voiceover on top and export 1920×1080, 30 fps, H.264 MP4.

### Reference screenshots (`docs/video/reference/`)

These were taken from the real app at 1440×900, 2× resolution.

| File | Screen |
|---|---|
| `01-landing.png` | Landing page: logo, headline "Practise spelling bee out loud.", invite-only note |
| `02-home.png` | Home: dark "Start a practice session" hero card with hex pattern |
| `03-tutorial.png` | "How to answer" tutorial start |
| `04-study-question.png` | Study question: honey Listen circle, step chips, dark "Record my answer" button |
| `05-recording.png` | Recording state: pale red panel, red Stop button |
| `06-recorded.png` | After recording: Play back · Record again · honey Submit |
| `07-result-correct.png` | Result: green "Correct!", word card with spaced letters, honey "Next word". It shows the word "surveillance"; in the video, use "necessary". |
| `08-checking.png` | Scoring indicator: hourglass and progress bar |
| `09-results.png` | Session results: 100% score ring, "Outstanding!", answer list, star rating |

# Asemdotts waitlist page

The Asemdotts website: static pages with no build step on the host.

- `index.html` is the home page, in the Spyda landing style (a ring of light, self-playing steps, icons made of lights): what Asemdotts is, the Windows and Mac downloads, and the way to the waitlist.
  Its look is `assets/home.css`; its motion is `assets/home.js`, built from `../motion-kit/src/home.js` with `node build.mjs`.
- `waitlist.html` is the waitlist, in the same room as the home page: it shares `assets/home.css` and the ring in `assets/ring.js`. Old invite links (`/?ref=…`) go there by themselves.

## Downloads

The buttons point to the latest GitHub release of this repo, so the installers never go into the repo itself. A release needs these
exact file names: `Asemdotts-Setup.exe`, `Asemdotts-Mac-Apple.zip`, `Asemdotts-Mac-Intel.zip`. Build them in `../engine` with
`npm run installer` and `npm run mac`. In a local preview the buttons use `../engine/dist` instead. Until a release exists, the live
buttons lead to a page that isn't there, so publish the release first. File sizes are written in `index.html`.

## Waitlist

Sign-ups go to a Google Sheet or a Supabase table you own.

## Connect it to Supabase (about 5 minutes)

1. Create a free project at https://supabase.com (you need a Supabase account).
2. In the project, open **SQL Editor → New query**, paste all of `supabase/waitlist.sql`, and press **Run**.
   It creates the `waitlist` table. Visitors can add a row; they can't read, change or delete any.
3. Open **Project Settings → API Keys**. Copy the **Project URL** and the **publishable key**
   (`sb_publishable_…`; the legacy **anon** key works too) into the `CONFIG` block at the top of the
   script in `waitlist.html`:

   ```js
   supabaseUrl:'https://YOUR-PROJECT.supabase.co',
   supabaseKey:'sb_publishable_…',
   ```

   That key is meant to be public. Never put the **secret** or **service_role** key in the page.
4. Open the page, join with your own email, then check **Table Editor → waitlist** for the row.

Until step 3 is done the page runs in preview mode: sign-ups stay in that visitor's browser only.

## Or collect sign-ups in a Google Sheet

Use this instead of Supabase if you'd rather see the list in Google Sheets. Leave the Supabase settings empty.

1. Create a new Google Sheet (sheets.new) and name it, for example *Asemdotts waitlist*.
2. In the sheet, open **Extensions → Apps Script**. Delete what's in `Code.gs`, paste all of
   `google-sheets/Code.gs` from this folder, and press **Save**.
3. Press **Deploy → New deployment**. Next to *Select type* click the gear and choose **Web app**. Set
   **Execute as: Me** and **Who has access: Anyone**, then press **Deploy**.
4. Google asks you to authorize the script: choose your account. If it says *Google hasn't verified this app*,
   click **Advanced → Go to (project name) (unsafe)**. It's your own script; it can only touch this sheet.
5. Copy the **Web app URL** (it ends in `/exec`) into the `CONFIG` block at the top of the script in `waitlist.html`:

   ```js
   googleSheet:'https://script.google.com/macros/s/…/exec',
   ```

6. Open that URL in your browser: it should show `{"ok":true,"service":"Asemdotts waitlist","rows":0}`. Then join
   on the page with your own email and check the **Waitlist** tab in the sheet for the row.

The sheet gets one row per email (**Joined at**, **Email**, **Pass code**, **Invited by**). Joining again with the
same email adds nothing and still shows the pass. The URL is public by design, like a form: anyone who finds it can
add rows, and read invite counts per pass code (never emails), but nobody can read the sheet through it.

**If you change `Code.gs` later**, the page keeps calling the old version until you use **Deploy → Manage
deployments → (pencil) Edit → Version: New version → Deploy**. That keeps the same URL. A *New deployment* makes
a new URL, which you'd then have to paste into `waitlist.html` again.

## Invites dashboard (`invites.html`)

Each pass has a **Track invites** link to `invites.html?pass=ASD-XXXX-XXXX`. It shows how many people joined with
that pass's invite link, a 30-day chart, the pass's rank among everyone inviting, and the waitlist size. Visitors can
also open it from the menu and type their email or pass code. It shows counts only, never who joined.

It reads them from the same Apps Script, so **after pulling this version, paste the new `google-sheets/Code.gs`
into Apps Script and redeploy it as a new version** (steps above). Until then the dashboard says *Invite counts are
almost ready*. To preview it with made-up numbers, open `invites.html?demo`.

## Learn and Playground

- `learn.html` is the knowledge base: what a Dott is, every part of DottScript, models, running it, every error
  message with its fix, a cheat sheet, a click-to-build generator and a live checker.
- `playground.html` is for practice: ten guided lessons whose goals tick off as you type, hints, solutions, a
  simulated run with a Detailed switch, and free play. Progress is saved in the visitor's browser.
- Both use `assets/dottscript.js`, a browser copy of the engine's compiler rules (DottScript 0.5). If the language
  changes in `engine/src/compiler.ts`, update that file too. Nothing typed there leaves the browser.

## What gets stored

| Column | What it is |
|---|---|
| `email` | As typed. One row per email, whatever its capitals; joining again counts as already joined. |
| `code` | Their pass code, e.g. `ASD-JXNX-V2NB`, made from the email. |
| `ref` | The code of whoever invited them, from the invite link's `?ref=`. Empty when nobody did. |
| `created_at` | When they joined. |

The end of `supabase/waitlist.sql` has queries for the total, the list, and who invited the most people.

## Intro video

Every visit to the waitlist, and every reload, opens with `media/asemdotts-intro.mp4` (the 1-minute explainer with its
voice-over, re-encoded to 720p, 6 MB), then builds the page fresh from the video's last frame. Nothing is
remembered between visits. Arriving from the home page's button (`waitlist.html#join`) goes straight to the form. The page tries to start the video with sound. Browsers only allow that once the
visitor has clicked something on the site, so on a first visit most of them refuse, and the page shows a
**Play with sound** screen instead: one click starts it with the voice-over. **Mute**, **Skip intro** and
Escape work during the video, and **Watch the intro** under the form plays it again. Set `intro:false` in
`CONFIG` to turn it off.

**Before publishing:** the video's music is a MotionElements preview track that isn't licensed. Replace the
soundtrack with licensed music (or remove it) and re-export the video before this page goes public.

## Surprise video for joining

When someone joins, their pass grows a gift card: an orb drops in with a burst of sparks, counts down
for about three seconds, then opens into a full-screen circle wipe that plays
`media/dottscript-explained.mp4` (**DottScript, explained**, 2 minutes, 720p, with voice-over). Clicking the
card opens it at once; **Not now** stops the countdown, and the card stays on the pass so they can watch it
later. The video starts with sound because the visitor has just clicked on the page; if a browser still
refuses, it plays muted with **Unmute** showing. **CC** turns on the captions in `media/dottscript-explained.vtt`.
Escape or **Close** shrinks it back into the orb. With reduced motion on, nothing counts down or opens by itself.
Set `surprise:false` in `CONFIG` to turn it off.

The video's source, voice-over script and render scripts are in `../video/dottscript` (see its README).
It uses the same MotionElements preview track as the intro, so the same licensing note applies.

## Spam

A hidden field catches simple bots: when it's filled the page shows the pass but stores nothing.
If you get a wave of fake sign-ups, turn on Supabase's rate limits or put the form behind a CAPTCHA.

## Publishing

Upload the `.html` files, `assets/`, `fonts/` and `media/` to any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages).
`serve.mjs` is only for local previews: `node waitlist/serve.mjs`, then http://127.0.0.1:5180/.

## Other settings

- `socials`: add your X, LinkedIn or GitHub URL to show its icon under the card.
- `googleSheet`: the Apps Script Web app URL, see above.
- `endpoint`: instead of Supabase, any URL that accepts a POST of `{email, code, ref}` as JSON.

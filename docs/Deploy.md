# Put the four sites online with Vercel and Neon

One Vercel project serves all four sites. It has four addresses, and one function picks the site from the address. Neon holds the data.

On December 24 the bundled function was run on this computer over https, against a fresh PostgreSQL 16 whose owner had only Neon-like rights. The full three-person story passed in Chrome. **It has not been run on Vercel or Neon yet.**

## 1. Keys

Use keys made only for this site, never ones that have been shared. Set a spending limit on each key in its own account too.

| Key | Where | Rights it needs |
| --- | --- | --- |
| Otari | your Otari account | model calls |
| ElevenLabs | your ElevenLabs account | Text to Speech and Speech to Text only |

## 2. Project and database

1. Create a Vercel project from this folder or its Git repository. `vercel.json` already sets the build.
2. In the project, open **Storage** and connect a **Neon** database in the same region as the function. This sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
3. Under **Domains**, add four addresses to the same project. Four free names work, such as `thirdturn-clinic.vercel.app`, `thirdturn-mobility.vercel.app`, `thirdturn-imaging.vercel.app` and `thirdturn-language.vercel.app`, if they are free.

The tables and roles are created on the first request. The app uses Neon's direct address, because each connection keeps its own site's database role and a pooler would lose it.

## 3. Environment variables

Add these under **Settings, Environment Variables**, for Production. Type the keys there yourself. They stay on the server.

| Name | Value |
| --- | --- |
| `CLINIC_ORIGIN`, `MOBILITY_ORIGIN`, `IMAGING_ORIGIN`, `LANGUAGE_ORIGIN` | the four `https://` addresses, with no slash at the end |
| `TT_SECRET` | from `openssl rand -hex 32` |
| `OTARI_API_KEY` | your Otari key |
| `ELEVENLABS_API_KEY` | your ElevenLabs key. Without it the call button is hidden |
| `OTARI_BASE_URL` | only for a US key: `https://api.otari.ai/api/v1`. The default is the EU gateway |

The four addresses are written into the published agent files, so **deploy again after changing one**. A build without them stops with a clear message. Preview addresses answer "wrong host" on purpose.

## 4. What the site will spend

Visitors need no key, so your accounts pay. The server counts every use in the database and stops at a daily limit. One visitor gets a tenth of it.

| Setting | Default per day, everyone together |
| --- | --- |
| `AI_DAILY_CALLS` | 1,500 model calls, about 50 US cents at the price seen in testing. One question uses 3 to 6 |
| `VOICE_DAILY_CLIPS` | 300 spoken questions |
| `VOICE_DAILY_CHARACTERS` | 20,000 characters read aloud, about 80 answers |

Check that your ElevenLabs plan covers this, and lower the number if not. During judging, everyone behind one office network counts as one visitor.

## 5. Check it

Open `/api/health` on each address. Then run the official checker with the same four `*_ORIGIN` values in your shell:

```sh
npm run conformance
```

Then make one short call and scan the dispatcher code with a real phone.

## Another host

The `Dockerfile` runs the same four sites as one container on one port. It needs the same variables, the original `Host` header and `X-Forwarded-For`.

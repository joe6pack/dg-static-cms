# Designers + Geeks: the archive

The archive of **Designers + Geeks**, a talk series on design, technology and
creativity held in San Francisco, New York, Boston and Chicago from 2011 to
2020: 296 events, 130 recorded talks and 289 speakers.

It is a static site built with [Astro](https://astro.build), searched with
[Pagefind](https://pagefind.app), and hosted on Netlify. There is no server or
database.

## Run it locally

Needs Node.js 22.12 or newer (`brew install node`).

```bash
npm install
npm run dev        # live-reloading preview at http://localhost:4321 (no search)
npm run build      # full build into dist/, including the search index
npm run preview    # serve the built site, with search
```

## Where things live

| What | Where |
|---|---|
| Events (one file each) | `src/content/events/*.md` |
| Speakers | `src/content/speakers/*.md` |
| Organizers (About page) | `src/content/organizers/*.md` |
| Talk transcripts (from the old site) | `src/content/transcripts/*.md` |
| Talk transcripts (made from the recordings) | `src/content/transcripts-generated/*.md` |
| **Topic list** (names, descriptions) | `src/data/topics.json` |
| **Topics and series for each event** | `src/data/event-tags.json` |
| Featured talks on the home page | `src/data/featured.json` |
| Images | `public/images/` |
| Old-URL redirects | `public/_redirects` |
| Page templates | `src/pages/` |
| Shared logic (formats, related talks) | `src/lib/archive.ts` |

Each event file has front matter (title, date, city, speakers, video) followed
by its description in Markdown. Edit them in any text editor or directly on
GitHub; Netlify rebuilds the site on every push.

### Transcripts

A talk shows a "Read the transcript" section when a file named after the event
exists in either transcript folder (the `hasTranscript` field in event files is
ignored). `transcripts/` holds the transcripts typed up on the old site;
`transcripts-generated/` holds transcripts made from the recordings with Whisper
speech-to-text, which are labelled as such on the page. Fix mistakes in them by
editing the file. If a talk has both, the old-site one is shown.

To transcribe more talks, put their audio or video files in a folder, each named
after its event (e.g. `hacking-design.mp4`), and run
`scripts/transcripts/transcribe.sh <folder>` on an Apple Silicon Mac (needs
`ffmpeg` and `mlx-whisper`). Existing transcripts are never overwritten.

### Tags

Every event has one or more **topics** and optionally a **series**, set in
`src/data/event-tags.json`:

```json
"house-caviar": { "topics": ["cannabis", "brand-identity"], "series": "High x Design" }
```

To add a topic, add it to `src/data/topics.json`, then use its `slug` in
`event-tags.json`. Topic and series pages are generated automatically.

### Formats

Each event is shown as a **Talk**, an **Evening** or a **Social**. This is
worked out automatically: events tagged `community` are socials; an unrecorded
event on the same day and in the same city as recorded talks (or with several
speakers) is an evening, and those talks link to it.

## Where the content came from

The content was exported from the original Django site's database (last
backup July 2019) with the `export_archive` command in the private `dg`
repository. Tags and generated transcripts live outside the folders that export
rewrites, so re-running it never overwrites them.

The ten talks before August 2012, the eleven events after August 1, 2019, and most of
their speakers are not in that database. They were added by hand from the Meetup and
Eventbrite listings, so check they are still in `src/content/events` and `src/content/speakers` after any re-export.

## Deploying on Netlify

1. In Netlify, **Add new site → Import an existing project** and choose this
   repository. Build settings come from `netlify.toml`.
2. Under **Forms**, enable form detection. The "stay in touch" form appears as
   **interest**; submissions are listed there and can be exported as CSV.
3. When ready, add `designersandgeeks.com` under **Domain management** and update
   the DNS as Netlify instructs.

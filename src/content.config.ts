import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Keep file names exactly as ids so old URLs (some with capital letters) still work.
const keepName = ({ entry }: { entry: string }) => entry.replace(/\.md$/, '');

const events = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/events', generateId: keepName }),
  schema: z.object({
    title: z.string(),
    date: z.string(), // local time of the event, "YYYY-MM-DDTHH:MM:SS"
    chapter: z.string().optional(),
    city: z.string().optional(),
    venue: z.string().optional(),
    address: z.string().optional(),
    speakers: z.array(z.string()).default([]),
    videoProvider: z.enum(['youtube', 'vimeo']).optional(),
    videoId: z.string().optional(),
    image: z.string().optional(),
    thumbnail: z.string().optional(),
    hasTranscript: z.boolean().optional(), // ignored: derived from transcript files
    legacyId: z.number().optional(),
  }),
});

const speakers = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/speakers', generateId: keepName }),
  schema: z.object({
    name: z.string(),
    title: z.string().optional(),
    company: z.string().optional(),
    companyUrl: z.string().optional(),
    role: z.string().optional(),
    image: z.string().optional(),
    website: z.string().optional(),
    twitter: z.string().optional(),
    instagram: z.string().optional(),
  }),
});

const organizers = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/organizers', generateId: keepName }),
  schema: z.object({
    name: z.string(),
    role: z.string().optional(),
    image: z.string().optional(),
    twitter: z.string().optional(),
  }),
});

// Transcripts written by the Django `export_archive` command (rewritten on every export).
const transcripts = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/transcripts', generateId: keepName }),
  schema: z.object({ event: z.string() }),
});

// Transcripts made from the recordings (speech-to-text, then cleaned up). The exporter never
// touches this folder, so they survive a re-export. An exported transcript wins if both exist.
const generatedTranscripts = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/transcripts-generated', generateId: keepName }),
  schema: z.object({
    event: z.string(),
    source: z.string().optional(), // how it was made, e.g. "whisper"
  }),
});

export const collections = { events, speakers, organizers, transcripts, generatedTranscripts };

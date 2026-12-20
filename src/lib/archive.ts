/**
 * Everything the pages need to know about the archive, computed once at build time:
 * events merged with their topic tags, speakers, chapters, series, and how talks
 * relate to the evenings they were part of.
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import topicList from '../data/topics.json';
import eventTags from '../data/event-tags.json';

export type TranscriptCollection = 'transcripts' | 'generatedTranscripts';
export type Format = 'talk' | 'evening' | 'social';

export interface Topic { slug: string; name: string; description: string }

export interface ArchiveEvent {
  id: string;
  url: string;
  title: string;
  date: Date; // event local time, stored as UTC so it formats the same everywhere
  year: number;
  chapter?: string;
  venue?: string;
  address?: string;
  speakers: Speaker[];
  video?: { provider: 'youtube' | 'vimeo'; id: string };
  image?: string;
  thumbnail?: string;
  hasTranscript: boolean;
  transcript?: TranscriptCollection;
  topics: Topic[];
  series?: { name: string; slug: string };
  format: Format;
  excerpt: string;
  /** For a talk: the evening it was part of. */
  evening?: ArchiveEvent;
  /** For an evening: its recorded talks. */
  talks: ArchiveEvent[];
  entry: CollectionEntry<'events'>;
}

export interface Speaker {
  id: string;
  url: string;
  name: string;
  title?: string;
  company?: string;
  image?: string;
  events: ArchiveEvent[];
  entry: CollectionEntry<'speakers'>;
}

export const CHAPTERS = ['San Francisco', 'New York', 'Boston', 'Chicago', 'Austin', 'Los Angeles'];

export const FORMAT_LABELS: Record<Format, string> = {
  talk: 'Talk',
  evening: 'Evening',
  social: 'Social',
};

export const topics: Topic[] = topicList;
const topicBySlug = new Map(topics.map((t) => [t.slug, t]));

export function slugify(s: string) {
  return s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export function parseLocal(s: string) {
  return new Date(s + 'Z');
}

export function formatDate(d: Date, style: 'long' | 'short' | 'month' = 'long') {
  const opts: Intl.DateTimeFormatOptions =
    style === 'long' ? { year: 'numeric', month: 'long', day: 'numeric' }
    : style === 'short' ? { year: 'numeric', month: 'short', day: 'numeric' }
    : { year: 'numeric', month: 'long' };
  return d.toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
}

export function excerptOf(markdown: string | undefined, max = 180) {
  const text = (markdown ?? '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_#>`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= max) return text;
  return text.slice(0, max).replace(/\s+\S*$/, '') + '…';
}

export function speakerLine(s: { title?: string; company?: string }) {
  const title = s.title?.trim(), company = s.company?.trim();
  if (title && company) return `${title}, ${company}`;
  return title || company || '';
}

let cache: Promise<{ events: ArchiveEvent[]; speakers: Speaker[] }> | undefined;

export function loadArchive() {
  cache ??= build();
  return cache;
}

async function build() {
  const [eventEntries, speakerEntries, exportedTranscripts, generatedTranscripts] = await Promise.all([
    getCollection('events'),
    getCollection('speakers'),
    getCollection('transcripts'),
    getCollection('generatedTranscripts'),
  ]);
  // An event has a transcript when a transcript file exists for it, in either folder.
  // An exported transcript wins over a generated one.
  const transcriptSource = new Map<string, TranscriptCollection>();
  for (const t of generatedTranscripts) transcriptSource.set(t.id, 'generatedTranscripts');
  for (const t of exportedTranscripts) transcriptSource.set(t.id, 'transcripts');

  const speakers = new Map<string, Speaker>();
  for (const entry of speakerEntries) {
    speakers.set(entry.id, {
      id: entry.id,
      url: `/speakers/${entry.id}`,
      name: entry.data.name,
      title: entry.data.title,
      company: entry.data.company,
      image: entry.data.image,
      events: [],
      entry,
    });
  }

  const tags = eventTags as Record<string, { topics: string[]; series?: string }>;
  const events: ArchiveEvent[] = eventEntries.map((entry) => {
    const d = entry.data;
    const tag = tags[entry.id] ?? { topics: [] };
    const date = parseLocal(d.date);
    const evTopics = tag.topics.map((t) => topicBySlug.get(t)).filter(Boolean) as Topic[];
    return {
      id: entry.id,
      url: `/events/${entry.id}`,
      title: d.title,
      date,
      year: date.getUTCFullYear(),
      chapter: d.chapter,
      venue: d.venue,
      address: d.address,
      speakers: d.speakers.map((s) => speakers.get(s)).filter(Boolean) as Speaker[],
      video: d.videoProvider && d.videoId ? { provider: d.videoProvider, id: d.videoId } : undefined,
      image: d.image,
      thumbnail: d.thumbnail,
      hasTranscript: transcriptSource.has(entry.id),
      transcript: transcriptSource.get(entry.id),
      topics: evTopics,
      series: tag.series ? { name: tag.series, slug: slugify(tag.series) } : undefined,
      format: 'talk' as Format,
      excerpt: excerptOf(entry.body),
      talks: [],
      entry,
    };
  });

  events.sort((a, b) => b.date.getTime() - a.date.getTime());

  // Classify: socials by topic; an unrecorded event that shares its date and
  // chapter with recorded talks (or has several speakers) is an evening program.
  const dayKey = (e: ArchiveEvent) => `${e.date.toISOString().slice(0, 10)}|${e.chapter ?? ''}`;
  const byDay = new Map<string, ArchiveEvent[]>();
  for (const e of events) {
    const k = dayKey(e);
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }
  for (const e of events) {
    if (e.topics.some((t) => t.slug === 'community')) e.format = 'social';
    else if (!e.video) {
      const siblings = byDay.get(dayKey(e))!.filter((o) => o !== e && o.video);
      e.format = siblings.length || e.speakers.length > 1 ? 'evening' : 'talk';
    }
  }
  for (const e of events) {
    if (e.format !== 'evening') continue;
    e.talks = byDay.get(dayKey(e))!.filter((o) => o !== e && o.format === 'talk');
    for (const t of e.talks) t.evening = e;
  }

  for (const e of events) for (const s of e.speakers) s.events.push(e);

  return { events, speakers: [...speakers.values()] };
}

/** Events that share the most topics (then series) with the given one. */
export function relatedEvents(e: ArchiveEvent, all: ArchiveEvent[], n = 4) {
  const mine = new Set(e.topics.map((t) => t.slug));
  return all
    .filter((o) => o !== e && o.format !== 'social' && o.evening !== e && e.evening !== o)
    .map((o) => ({
      o,
      score:
        o.topics.filter((t) => mine.has(t.slug)).length * 2 +
        (o.series && o.series.slug === e.series?.slug ? 3 : 0) +
        (o.video ? 1 : 0),
    }))
    .filter((x) => x.score > 1)
    .sort((a, b) => b.score - a.score || b.o.date.getTime() - a.o.date.getTime())
    .slice(0, n)
    .map((x) => x.o);
}

export function seriesList(events: ArchiveEvent[]) {
  const map = new Map<string, { name: string; slug: string; events: ArchiveEvent[] }>();
  for (const e of events) {
    if (!e.series) continue;
    const s = map.get(e.series.slug) ?? { ...e.series, events: [] };
    s.events.push(e);
    map.set(e.series.slug, s);
  }
  return [...map.values()].sort((a, b) => b.events.length - a.events.length || a.name.localeCompare(b.name));
}

export function stats(events: ArchiveEvent[], speakers: Speaker[]) {
  const years = events.map((e) => e.year);
  return {
    events: events.length,
    talks: events.filter((e) => e.video).length,
    speakers: speakers.filter((s) => s.events.length).length,
    chapters: new Set(events.map((e) => e.chapter).filter(Boolean)).size,
    firstYear: Math.min(...years),
    lastYear: Math.max(...years),
  };
}

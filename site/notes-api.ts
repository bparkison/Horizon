import type { SiteSession } from './site-session';

/* tslint:disable:no-unsafe-any */

/**
 * Talks to the JSON feeds behind F-List's own notes page (read_notes.php).
 * These are not part of the documented API, so everything here goes through
 * the logged-in website session that Horizon already keeps for the note
 * counter, and is written to fail softly if F-List changes them.
 */

export interface SiteNote {
  readonly id: number;
  readonly title: string;
  readonly message: string;
  readonly sourceName: string;
  readonly sourceId: number;
  readonly destName: string;
  readonly destId: number;
  /** Approximate: F-List only gives relative times such as "5h, 1m ago". */
  readonly time: Date;
  /** 1 inbox, 2 outbox, 3 trash, higher numbers are custom folders. */
  readonly folder: number;
  readonly read: boolean;
}

export class NotesApiError extends Error {}

/** F-List rejects a second note within this window (per account). */
export const NOTE_SEND_INTERVAL_MS = 20 * 1000;
export const NOTE_TITLE_MAX = 50;
export const NOTE_MESSAGE_MAX = 20000;

const PAGE_SIZE = 50;
const MAX_PAGES = 10;

const entities: { [key: string]: string } = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' '
};

/** The feeds escape HTML entities; turn them back into plain text. */
export function decodeEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi,
    (match, code: string) => {
      if (code[0] === '#') {
        const n =
          code[1] === 'x' || code[1] === 'X'
            ? parseInt(code.substring(2), 16)
            : parseInt(code.substring(1), 10);
        return isNaN(n) ? match : String.fromCodePoint(n);
      }
      const named = entities[code.toLowerCase()];
      return named === undefined ? match : named;
    }
  );
}

const unitMs: { [unit: string]: number } = {
  y: 365 * 24 * 3600 * 1000,
  mo: 30 * 24 * 3600 * 1000,
  w: 7 * 24 * 3600 * 1000,
  d: 24 * 3600 * 1000,
  h: 3600 * 1000,
  m: 60 * 1000,
  s: 1000
};

/** Turns "1mo, 4d ago" into an approximate Date. */
export function parseRelativeTime(
  text: string,
  now: number = Date.now()
): Date {
  let ms = 0;
  const re = /(\d+)\s*(y|mo|w|d|h|m|s)\b/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null)
    ms += parseInt(match[1], 10) * unitMs[match[2]];
  return new Date(now - ms);
}

function toNote(raw: any, now: number): SiteNote {
  return {
    id: parseInt(raw.note_id, 10),
    title: decodeEntities(String(raw.title || '')),
    message: decodeEntities(String(raw.message || '')),
    sourceName: String(raw.source_name || ''),
    sourceId: parseInt(raw.source_character_id, 10),
    destName: String(raw.dest_name || ''),
    destId: parseInt(raw.dest_character_id, 10),
    time: parseRelativeTime(String(raw.datetime_sent || ''), now),
    folder: parseInt(raw.folder_id, 10),
    read: String(raw.read) === '1'
  };
}

export class NotesApi {
  private csrf = '';
  private lastSend = 0;

  constructor(private session: SiteSession) {}

  isAvailable(): boolean {
    return this.session.isActive();
  }

  /** Milliseconds until F-List will accept the next note. */
  sendWait(): number {
    return Math.max(0, this.lastSend + NOTE_SEND_INTERVAL_MS - Date.now());
  }

  private async getJson(uri: string, retry: boolean = true): Promise<any> {
    if (!this.session.isActive()) await this.session.relogin();
    const res = await this.session.get(uri, true);
    let data: any;
    try {
      data = JSON.parse(res.body);
    } catch (e) {
      // Usually means the website session expired and F-List sent the
      // login page instead. Log in again once.
      if (retry) {
        console.debug('notes.api.relogin', uri);
        await this.session.relogin();
        this.csrf = '';
        return this.getJson(uri, false);
      }
      throw new NotesApiError('F-List sent something unexpected.');
    }
    if (data.error) throw new NotesApiError(String(data.error));
    return data;
  }

  /**
   * Every note between any of your characters and this character, oldest
   * first. Bodies are included, so this is one request per 50 notes.
   */
  async conversationWith(name: string): Promise<SiteNote[]> {
    const now = Date.now();
    const byKey: { [key: string]: SiteNote } = {};
    for (let page = 0; page < MAX_PAGES; page++) {
      const data = await this.getJson(
        `/json/notes-searchuser.json?offset=${page * PAGE_SIZE}&amount=${PAGE_SIZE}&name=${encodeURIComponent(name)}`
      );
      const notes: any[] = Array.isArray(data.notes) ? data.notes : [];
      for (const raw of notes) {
        const note = toNote(raw, now);
        if (note.folder === 3) continue; // trash
        // A note between two of your own characters is stored twice, once in
        // the inbox and once in the outbox. Keep one copy, preferring the
        // inbox one.
        const key = `${note.sourceId}|${note.destId}|${note.title}|${note.message}`;
        const existing = byKey[key];
        if (
          existing === undefined ||
          (note.folder === 1 && existing.folder !== 1)
        )
          byKey[key] = note;
      }
      const total = parseInt(data.total, 10);
      if (
        notes.length < PAGE_SIZE ||
        isNaN(total) ||
        (page + 1) * PAGE_SIZE >= total
      )
        break;
    }
    return Object.values(byKey).sort((a, b) => a.id - b.id);
  }

  private async getCsrf(): Promise<string> {
    if (this.csrf !== '') return this.csrf;
    if (!this.session.isActive()) await this.session.relogin();
    const res = await this.session.get('/read_notes.php', true);
    const match =
      /<meta[^>]*id="flcsrf-token"[^>]*content="([a-zA-Z0-9]+)"/.exec(res.body);
    if (match === null)
      throw new NotesApiError('Could not open the F-List notes page.');
    this.csrf = match[1];
    return this.csrf;
  }

  /** Your characters as F-List's "Send as" menu lists them: name → id. */
  async ownCharacters(): Promise<{ [name: string]: number }> {
    // The login ticket already lists the account's characters.
    if (Object.keys(this.session.characters).length > 0)
      return { ...this.session.characters };
    if (!this.session.isActive()) await this.session.relogin();
    const res = await this.session.get('/read_notes.php', true);
    const match =
      /<meta[^>]*id="flcsrf-token"[^>]*content="([a-zA-Z0-9]+)"/.exec(res.body);
    if (match !== null) this.csrf = match[1];
    const select =
      /<select[^>]*id="SendNoteCharacter"[^>]*>([\s\S]*?)<\/select>/.exec(
        res.body
      );
    const result: { [name: string]: number } = {};
    if (select === null) return result;
    const re = /<option[^>]*value="(\d+)"[^>]*>([^<]*)<\/option>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(select[1])) !== null)
      result[decodeEntities(m[2]).trim()] = parseInt(m[1], 10);
    return result;
  }

  /**
   * Sends a note. Waits out F-List's 20 second limit itself, and tries once
   * more if F-List still says it was too soon.
   */
  async send(
    title: string,
    message: string,
    dest: string,
    sourceId: number,
    onWait?: (ms: number) => void
  ): Promise<void> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const wait = this.sendWait();
      if (wait > 0) {
        if (onWait) onWait(wait);
        await new Promise(resolve => setTimeout(resolve, wait + 250));
      }
      const csrf = await this.getCsrf();
      const res = await this.session.post(
        '/json/notes-send.json',
        {
          title,
          message,
          dest,
          source: sourceId,
          csrf_token: csrf
        },
        true
      );
      let data: any;
      try {
        data = JSON.parse(res.body);
      } catch (e) {
        this.csrf = '';
        if (attempt === 0) {
          await this.session.relogin();
          continue;
        }
        throw new NotesApiError('F-List sent something unexpected.');
      }
      if (!data.error) {
        this.lastSend = Date.now();
        return;
      }
      const error = String(data.error);
      if (/20 seconds/i.test(error) && attempt === 0) {
        this.lastSend = Date.now();
        continue;
      }
      throw new NotesApiError(error);
    }
  }
}

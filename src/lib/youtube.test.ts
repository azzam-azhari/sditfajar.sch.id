import { describe, expect, it } from 'vitest';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeWatchUrl,
  normalizeYouTubeUrl,
  parseYouTubeInput,
  parseYouTubeVideoId,
} from './youtube';

const SAMPLE_ID = 'DZQvwymUcLw';

describe('youtube helper', () => {
  it('menerima kode iframe utuh dengan kutip ganda dan tunggal', () => {
    const doubleQuoted = `<iframe width="560" height="315" src="https://www.youtube.com/embed/${SAMPLE_ID}?si=abc123" title="YouTube video player" allowfullscreen></iframe>`;
    const singleQuoted = `<iframe src='https://www.youtube-nocookie.com/embed/${SAMPLE_ID}?autoplay=1&rel=0'></iframe>`;

    expect(parseYouTubeVideoId(doubleQuoted)).toBe(SAMPLE_ID);
    expect(parseYouTubeVideoId(singleQuoted)).toBe(SAMPLE_ID);
  });

  it('menerima URL embed, watch, youtu.be, shorts, live, dan ID langsung', () => {
    expect(parseYouTubeVideoId(`https://www.youtube.com/embed/${SAMPLE_ID}`)).toBe(SAMPLE_ID);
    expect(parseYouTubeVideoId(`https://www.youtube-nocookie.com/embed/${SAMPLE_ID}?si=xyz`)).toBe(SAMPLE_ID);
    expect(parseYouTubeVideoId(`https://www.youtube.com/watch?v=${SAMPLE_ID}&t=45s`)).toBe(SAMPLE_ID);
    expect(parseYouTubeVideoId(`https://m.youtube.com/watch?v=${SAMPLE_ID}`)).toBe(SAMPLE_ID);
    expect(parseYouTubeVideoId(`https://youtu.be/${SAMPLE_ID}?si=test`)).toBe(SAMPLE_ID);
    expect(parseYouTubeVideoId(`youtu.be/${SAMPLE_ID}`)).toBe(SAMPLE_ID);
    expect(parseYouTubeVideoId(`https://www.youtube.com/shorts/${SAMPLE_ID}`)).toBe(SAMPLE_ID);
    expect(parseYouTubeVideoId(`https://www.youtube.com/live/${SAMPLE_ID}`)).toBe(SAMPLE_ID);
    expect(parseYouTubeVideoId(SAMPLE_ID)).toBe(SAMPLE_ID);
  });

  it('menghasilkan URL embed nocookie dan URL watch kanonis', () => {
    expect(parseYouTubeInput(`https://youtu.be/${SAMPLE_ID}`)).toEqual({
      videoId: SAMPLE_ID,
      embedUrl: buildYouTubeEmbedUrl(SAMPLE_ID),
      watchUrl: buildYouTubeWatchUrl(SAMPLE_ID),
    });
    expect(buildYouTubeEmbedUrl(SAMPLE_ID)).toBe(
      `https://www.youtube-nocookie.com/embed/${SAMPLE_ID}`
    );
    expect(buildYouTubeWatchUrl(SAMPLE_ID)).toBe(
      `https://www.youtube.com/watch?v=${SAMPLE_ID}`
    );
  });

  it('menolak input kosong, domain bukan YouTube, javascript URL, dan ID rusak', () => {
    expect(parseYouTubeVideoId('')).toBeNull();
    expect(parseYouTubeVideoId('   ')).toBeNull();
    expect(parseYouTubeVideoId(`https://evil.com/embed/${SAMPLE_ID}`)).toBeNull();
    expect(parseYouTubeVideoId(`<iframe src="https://evil.com/embed/${SAMPLE_ID}"></iframe>`)).toBeNull();
    expect(parseYouTubeVideoId('<iframe></iframe>')).toBeNull();
    expect(parseYouTubeVideoId('javascript:alert(1)')).toBeNull();
    expect(parseYouTubeVideoId('https://www.youtube.com/watch?v=short')).toBeNull();
    expect(parseYouTubeVideoId('https://www.youtube.com/channel/UC1234567890')).toBeNull();
  });

  it('normalizeYouTubeUrl menerima URL video, channel, playlist dan menolak domain asing', () => {
    expect(normalizeYouTubeUrl(`https://www.youtube.com/watch?v=${SAMPLE_ID}&t=30s`)).toBe(
      `https://www.youtube.com/watch?v=${SAMPLE_ID}&t=30s`
    );
    expect(normalizeYouTubeUrl('https://www.youtube.com/@sditfajar')).toBe(
      'https://www.youtube.com/@sditfajar'
    );
    expect(normalizeYouTubeUrl('https://www.youtube.com/playlist?list=PL12345')).toBe(
      'https://www.youtube.com/playlist?list=PL12345'
    );
    expect(normalizeYouTubeUrl(`youtu.be/${SAMPLE_ID}`)).toBe(
      `https://youtu.be/${SAMPLE_ID}`
    );
    expect(normalizeYouTubeUrl(`https://m.youtube.com/shorts/${SAMPLE_ID}`)).toBe(
      `https://m.youtube.com/shorts/${SAMPLE_ID}`
    );

    expect(normalizeYouTubeUrl('')).toBeNull();
    expect(normalizeYouTubeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeYouTubeUrl(`https://evil.com/watch?v=${SAMPLE_ID}`)).toBeNull();
    expect(normalizeYouTubeUrl('bukan url')).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { hasDetails, lines, safeUrl, shortUrl } from './details';
import { details } from './ai';
import { splitProject, joinProject } from './split';
import { detailsOf, fieldsOf, check } from '../pages/NewProject';
import { demoProjects, DEMO_TODAY } from '../data/demo';

const booking = demoProjects().find(p => p.id === 'booking-app')!;

describe('project links', () => {
  it('adds https to a bare address', () => expect(safeUrl('staging.harbor.com/app')).toBe('https://staging.harbor.com/app'));
  it('keeps http and https', () => { expect(safeUrl('http://a.example')).toBe('http://a.example'); expect(safeUrl(' https://figma.com/design/x ')).toBe('https://figma.com/design/x'); });
  it('refuses anything that is not a web address', () => {
    for (const bad of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,hi', 'mailto:a@b.com', 'file:///etc/passwd', 'not a link', 'localhostish', '']) expect(safeUrl(bad)).toBeNull();
  });
  it('shows the address without the scheme', () => expect(shortUrl('https://staging.harbor.com/')).toBe('staging.harbor.com'));
});

describe('the About part of the form', () => {
  it('turns lines into scope items and drops empty values', () => {
    const f = { ...fieldsOf(booking), industry: '', platforms: [], summary: '  ', inScope: 'Research\n\n  Screens  \n', outScope: '', links: [] };
    expect(detailsOf(f)).toEqual({ industry: undefined, platforms: undefined, summary: undefined, inScope: ['Research', 'Screens'], outScope: undefined, links: undefined });
  });
  it('names a link after its site when the name is empty, and drops unsafe links', () => {
    const f = { ...fieldsOf(booking), links: [{ id: 'a', name: '', url: 'figma.com/design/x' }, { id: 'b', name: 'Bad', url: 'javascript:alert(1)' }] };
    expect(detailsOf(f).links).toEqual([{ id: 'a', name: 'figma.com', url: 'https://figma.com/design/x' }]);
  });
  it('asks to fix a link that is not a web address', () => {
    const f = { ...fieldsOf(booking), links: [{ id: 'b', name: 'Bad', url: 'javascript:alert(1)' }, { id: 'c', name: 'Named only', url: '' }] };
    const e = check(f, true);
    expect(e.l0).toMatch(/web address/); expect(e.l1).toMatch(/address/);
  });
  it('round-trips the sample project', () => expect(detailsOf(fieldsOf(booking))).toEqual({ industry: booking.industry, platforms: booking.platforms, summary: booking.summary, inScope: booking.inScope, outScope: booking.outScope, links: booking.links }));
  it('knows when nothing is filled in', () => { expect(hasDetails(booking)).toBe(true); expect(hasDetails({ ...booking, industry: undefined, platforms: undefined, summary: undefined, inScope: undefined, outScope: undefined, links: undefined })).toBe(false); });
  it('keeps at most 30 scope lines', () => expect(lines(Array.from({ length: 40 }, (_, i) => `x${i}`).join('\n'))).toHaveLength(30));
});

describe('details stay with the project, not the money', () => {
  it('are saved in the plain row that everyone on the project can read', () => {
    const { data, money } = splitProject(booking);
    expect(data.summary).toBe(booking.summary); expect(data.links).toEqual(booking.links);
    expect(JSON.stringify(money)).not.toContain('Harbor');
    expect(joinProject(data, null).inScope).toEqual(booking.inScope);
  });
  it('reach the AI without the client name, contact or amounts', () => {
    const p = { ...booking, summary: 'Harbor Hotels wants Lena Ortiz to sign off a $12,000 redesign', inScope: ['Harbor Hotels booking flow'] };
    const text = details(p, DEMO_TODAY, { kind: 'status-note' });
    expect(text).toContain('Industry: Hospitality'); expect(text).toContain('Platforms: iOS, Android, Web');
    expect(text).not.toMatch(/Harbor|Lena|Ortiz|12,000|staging|figma\.com/);
  });
});

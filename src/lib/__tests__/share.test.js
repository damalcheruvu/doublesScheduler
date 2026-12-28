import { describe, it, expect } from 'vitest';
import { formatForWhatsApp, whatsAppUrl } from '../share';

const schedule = [
  'Round 1',
  'Resting Players: Tarun',
  'Court 1: Appa, Koti vs Madhu, Phani',
  '-'.repeat(50),
  'Round 2',
  'Resting Players: ',
  'Court 1: Appa, Phani vs Koti, Madhu',
  '-'.repeat(50),
].join('\n');

describe('WhatsApp sharing', () => {
  it('formats rounds for a phone', () => {
    expect(formatForWhatsApp(schedule)).toBe(
      '*Round 1*\n_Resting: Tarun_\nCourt 1: Appa, Koti vs Madhu, Phani\n\n' +
        '*Round 2*\nCourt 1: Appa, Phani vs Koti, Madhu'
    );
  });

  it('encodes the whole message, including & and #', () => {
    const url = new URL(whatsAppUrl('Court 1: A & B vs C #2, D'));
    expect(url.origin).toBe('https://wa.me');
    expect(url.searchParams.get('text')).toBe('Court 1: A & B vs C #2, D');
  });
});

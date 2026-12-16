import { RESIDENTS, MISSIONS } from './index';
import { WORKSHOP_PHRASES } from './workshop';
import { FISHING_LINES } from './fishing';
import { FUEL_EMPTY_LINE } from './fuel';
import type { Phrase } from './types';

/** A phrase together with the character who says it (decides the voice). */
export interface VoiceLine { phrase: Phrase; speaker: string }

/**
 * Every phrase that has a voice file: public/voice/<lang>/<phrase id>.mp3.
 * Residents greet in their own voice; mission texts are said by the person who asks for help;
 * Шебер-ата speaks in the workshop. Add new phrase sources here.
 */
export function voiceLines(): VoiceLine[] {
  return [
    ...RESIDENTS.map((r) => ({ phrase: r.greeting, speaker: r.id })),
    ...MISSIONS.flatMap((m) => [m.intro, m.done].map((phrase) => ({ phrase, speaker: phrase.speaker ?? m.giver }))),
    ...Object.values(WORKSHOP_PHRASES).map((p) => ({ phrase: p, speaker: 'sheber' })),
    ...Object.values(FISHING_LINES).map((phrase) => ({ phrase, speaker: phrase.speaker })),
    { phrase: FUEL_EMPTY_LINE, speaker: FUEL_EMPTY_LINE.speaker },
  ];
}

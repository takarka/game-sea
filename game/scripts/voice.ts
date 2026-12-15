/**
 * Voice-over generator (ElevenLabs): creates public/voice/<lang>/<phrase id>.mp3 for every phrase.
 *
 *   ELEVENLABS_API_KEY=... npm run voice              # make everything that is missing or changed
 *   npm run voice -- --dry                            # only show what would be made (no key needed)
 *   npm run voice -- --lang kk                        # one language
 *   npm run voice -- --only m_red_parcel_intro        # one phrase (id), several: --only a,b
 *   npm run voice -- --speaker sheber                 # one character
 *   npm run voice -- --force                          # make again even if the file exists
 *
 * Voices and model are set in scripts/voices.json. public/voice/manifest.json remembers the text
 * each file was made from: if a text is edited, the file is made again next time.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { voiceLines } from '../src/content/voice';
import { LANGS } from '../src/content/types';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'voice');
const manifestPath = join(outDir, 'manifest.json');

interface VoiceCfg { voiceId?: string; stability?: number; similarityBoost?: number; style?: number; speed?: number }
interface Config { model: string; sendLanguageCode: boolean; outputFormat: string; default: VoiceCfg; characters: Record<string, VoiceCfg> }

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const opt = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
const dry = flag('dry'), force = flag('force');
const onlyLang = opt('lang');
const only = opt('only')?.split(',');
const onlySpeaker = opt('speaker');

const cfg: Config = JSON.parse(readFileSync(join(root, 'scripts', 'voices.json'), 'utf8'));
const manifest: Record<string, string> = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
const hashOf = (text: string, speaker: string, voiceId: string) =>
  createHash('sha1').update([cfg.model, voiceId, speaker, text].join('|')).digest('hex').slice(0, 12);

const key = process.env.ELEVENLABS_API_KEY;
if (!dry && !key) { console.error('Set ELEVENLABS_API_KEY (or use --dry).'); process.exit(1); }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function synth(text: string, lang: string, v: Required<Pick<VoiceCfg, 'voiceId'>> & VoiceCfg): Promise<Buffer> {
  const body: Record<string, unknown> = {
    text,
    model_id: cfg.model,
    voice_settings: {
      stability: v.stability ?? 0.45,
      similarity_boost: v.similarityBoost ?? 0.8,
      style: v.style ?? 0.3,
      speed: v.speed ?? 1,
      use_speaker_boost: true,
    },
  };
  if (cfg.sendLanguageCode) body.language_code = lang;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${v.voiceId}?output_format=${cfg.outputFormat}`, {
      method: 'POST',
      headers: { 'xi-api-key': key!, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify(body),
    });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    const msg = (await res.text()).slice(0, 300);
    if ((res.status === 429 || res.status >= 500) && attempt < 4) { await sleep(1500 * attempt); continue; }
    throw new Error(`ElevenLabs ${res.status}: ${msg}`);
  }
  throw new Error('unreachable');
}

const lines = voiceLines().filter((l) => (!only || only.includes(l.phrase.id)) && (!onlySpeaker || l.speaker === onlySpeaker));
let made = 0, skipped = 0, noVoice = 0, failed = 0;
const missingVoice = new Set<string>();

for (const { phrase, speaker } of lines) {
  const own = cfg.characters[speaker] ?? {};
  const v = { ...cfg.default, ...own, voiceId: own.voiceId || cfg.default.voiceId }; // empty voiceId → use the default voice
  for (const lang of LANGS) {
    if (onlyLang && lang !== onlyLang) continue;
    const text = phrase[lang];
    const file = join(outDir, lang, `${phrase.id}.mp3`);
    const mk = `${lang}/${phrase.id}`;
    if (!v.voiceId) { noVoice++; missingVoice.add(speaker); continue; }
    const h = hashOf(text, speaker, v.voiceId);
    if (!force && existsSync(file) && manifest[mk] === h) { skipped++; continue; }
    if (dry) { console.log(`would make  ${mk}  [${speaker}]  ${text}`); made++; continue; }
    try {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, await synth(text, lang, v as never));
      manifest[mk] = h;
      writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n'); // saved after every file: safe to stop and resume
      console.log(`made        ${mk}  [${speaker}]`);
      made++;
    } catch (e) {
      failed++;
      console.error(`FAILED      ${mk}: ${(e as Error).message}`);
    }
  }
}

console.log(`\n${dry ? 'to make' : 'made'}: ${made}, already up to date: ${skipped}, no voice set: ${noVoice}, failed: ${failed}`);
if (missingVoice.size) console.log(`Fill voiceId in scripts/voices.json for: ${[...missingVoice].join(', ')}`);
if (failed) process.exit(1);

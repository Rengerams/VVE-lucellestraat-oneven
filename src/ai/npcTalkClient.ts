import { executeRecaptchaEnterprise, getAppCheckTokenHeader } from '../firebaseAppCheck';

export type NpcMood =
  | 'sarcastic'
  | 'nervous'
  | 'cheerful'
  | 'defensive'
  | 'conspiratorial'
  | 'exhausted';

export interface NpcTalkPersona {
  id: string;
  name: string;
  role: string;
  badgeColor: string;
  portiekLabel: string;
  personality: string;
  quickPrompts: string[];
}

export interface NpcTalkRequest {
  npcId: string;
  npcName: string;
  npcPersonality: string;
  playerAction: string;
  playerScore?: number;
  collectedCount?: number;
  portiekLabel?: string;
  language?: 'nl' | 'en';
}

export interface NpcTalkResponse {
  npcDialogue: string;
  mood: NpcMood;
  questHint: string;
}

export const NPC_TALK_PERSONAS: NpcTalkPersona[] = [
  {
    id: 'jvb-bolsenbroek',
    name: 'Geert Bolsenbroek (JVB)',
    role: 'Accountmanager · “Alles staat op de website”',
    badgeColor: '#dc2626',
    portiekLabel: 'Portiek 9 (33/35)',
    personality:
      'Deflecting, overly formal Dutch HOA manager who relies on a giant red stamp, blames the website, claims blank page 4 is intentional, accidentally mixes up Justen’s signature with his own letterhead, and avoids hard numbers about the 361-vote quorum.',
    quickPrompts: [
      'Waar is de presentielijst van 9 december?',
      'Waarom staat Justen onderaan de brief van 22 dec?',
      'Wanneer wordt het dak bij 23-1 hersteld?',
    ],
  },
  {
    id: 'jvb-justen',
    name: 'Justen van Leeuwen',
    role: 'Ex-medewerker (verkeerd briefpapier)',
    badgeColor: '#0f766e',
    portiekLabel: 'Dak / Portiek 6',
    personality:
      'Nervous, apologetic former manager who keeps accidentally reappearing because Geert copy-pasted his old email template. Jokes nervously about duct tape on the €75,000 roof and missing door closers.',
    quickPrompts: [
      'Werk jij hier nu wel of niet meer?',
      'Wat gebeurde er met het dakrapport?',
      'Heb je nog een geheime tip voor de ALV?',
    ],
  },
  {
    id: 'bewoner-31-1',
    name: 'Buurman 31-1',
    role: 'Geluksvogel · Portiek 8',
    badgeColor: '#16a34a',
    portiekLabel: 'Portiek 8 (29/31)',
    personality:
      'Cheerfully oblivious lucky neighbor whose moved upside-down CV boiler was instantly approved retroactively during Any Other Business. Thinks framed blank page 4 is minimalist art.',
    quickPrompts: [
      'Hoe kreeg je jouw CV-ketel zo snel akkoord?',
      'Wat vind je van bladzijde 4 aan de muur?',
      'Zijn die wespen uit 2018 echt weg?',
    ],
  },
  {
    id: 'bewoner-13-1',
    name: 'Niko & Vilma (13-1)',
    role: 'Ventilatie-fans · Portiek 4',
    badgeColor: '#0284c7',
    portiekLabel: 'Portiek 4 (13/15)',
    personality:
      'Polite, organized neighbors whose Ø 150 mm bathroom ventilation plan got constructive attention from the ALV. Slightly sympathetic to 23-1 about double standards.',
    quickPrompts: [
      'Hoe pakten jullie het verzoek aan?',
      'Wat hoorden jullie over de VanMoofs beneden?',
      'Klopt het quorum in de notulen volgens jullie?',
    ],
  },
  {
    id: 'bewoner-3h',
    name: 'Bewoner 3HS',
    role: 'Batterij-pionier · Portiek 1',
    badgeColor: '#9333ea',
    portiekLabel: 'Portiek 1 (1/3) & Kelder',
    personality:
      'Resourceful, dryly funny DIY resident who pedals an exercise bike to power a 0-Watt cellar storage lamp and keeps 12 AA batteries in a velvet box. Knows everything about the basement.',
    quickPrompts: [
      'Hoe werkt de 0-Watt bergingslamp?',
      'Zijn het nou 40 of 85 VanMoofs in de kelder?',
      'Hoe gaat het met het HR++ glasverzoek?',
    ],
  },
  {
    id: 'bewoner-meeuw',
    name: 'Mevrouw Meeuw',
    role: 'Dak-watcher · Boven 1–35',
    badgeColor: '#be123c',
    portiekLabel: 'Dak Lucellestraat',
    personality:
      'Sharp-eyed rooftop observer who remembers the 2022 seagull incident, the 2021 dirty-water fight in portiek 5/7, and every leak around the chimney and rainwater drains.',
    quickPrompts: [
      'Hoe ziet het dak eruit na de laatste regen?',
      'Wat gebeurde er in portiek 5/7?',
      'Welk bewijsstuk mis ik nog op het dak?',
    ],
  },
];

export const MOOD_LABELS: Record<NpcMood, { nl: string; en: string; color: string }> = {
  sarcastic: { nl: 'Sarcastisch', en: 'Sarcastic', color: '#f59e0b' },
  nervous: { nl: 'Zenuwachtig', en: 'Nervous', color: '#38bdf8' },
  cheerful: { nl: 'Vrolijk', en: 'Cheerful', color: '#22c55e' },
  defensive: { nl: 'Defensief', en: 'Defensive', color: '#f43f5e' },
  conspiratorial: { nl: 'Samenzweerderig', en: 'Conspiratorial', color: '#a855f7' },
  exhausted: { nl: 'Uitgeput', en: 'Exhausted', color: '#94a3b8' },
};

export async function askNpcAi(req: NpcTalkRequest): Promise<NpcTalkResponse> {
  const [appCheckHeaders, recaptchaToken] = await Promise.all([
    getAppCheckTokenHeader(),
    executeRecaptchaEnterprise('NPC_TALK'),
  ]);
  const res = await fetch('/api/npc-talk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...appCheckHeaders },
    body: JSON.stringify({
      ...req,
      ...(recaptchaToken ? { recaptchaToken } : {}),
    }),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof payload?.error === 'string'
        ? payload.error
        : 'Kon geen verbinding maken met de AI-server.'
    );
  }
  return payload as NpcTalkResponse;
}

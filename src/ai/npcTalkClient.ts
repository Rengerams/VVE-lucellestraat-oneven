import { executeRecaptchaEnterprise, getAppCheckTokenHeader } from '../firebaseAppCheck';
import { apiUrl } from '../utils/apiBase';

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
  source?: 'ai' | 'local';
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

function pickHashIndex(seed: string, length: number): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % length;
}

export function buildLocalNpcReply(req: NpcTalkRequest): NpcTalkResponse {
  const en = req.language === 'en';
  const q = req.playerAction.toLowerCase();
  const collected = req.collectedCount ?? 0;
  const remaining = Math.max(0, 32 - collected);

  const fallbackHint = en
    ? remaining > 0
      ? `Collect more roof & 5:126 BW evidence (${collected}/32 found).`
      : 'Full dossier collected — head to the ALV table in the courtyard!'
    : remaining > 0
      ? `Verzamel nog ${remaining} bewijsstuk${remaining === 1 ? '' : 'ken'} op het dak of in de straat (${collected}/32).`
      : 'Alle 32 dossierstukken compleet — loop naar de ALV-tafel op het binnenterrein!';

  if (req.npcId === 'jvb-bolsenbroek') {
    if (/(presentielijst|volmacht|quorum|361|721|9 dec)/.test(q)) {
      return {
        npcDialogue: en
          ? 'Please consult the website! The 361-vote quorum was almost unanimously nearly recorded on blank page 4 of the minutes.'
          : 'Zie de website! De presentielijst van 9 december lag keurig ter inzage tussen 03:00 en 03:05 uur, en over het 361-stemmenquorum kom ik terug in 2028.',
        mood: 'defensive',
        questHint: en
          ? 'Inspect the quorum & proxy dossier points in Lucellestraat.'
          : 'Check de Quorum-mini-game (721 stemmen) en de 5:126 BW-bewijsstukken in de straat.',
        source: 'local',
      };
    }
    if (/(justen|briefpapier|22 dec|handtekening)/.test(q)) {
      return {
        npcDialogue: en
          ? 'Justen has not worked here for years! I merely opened his old Word template by accident—90% blank page 2 was pure stylistic restraint.'
          : 'Justen werkt hier allang niet meer! Ik pakte op 22 december gewoon per ongeluk zijn briefpapier — en die 90% blanco bladzijde 2 was bewuste transparantie.',
        mood: 'nervous',
        questHint: en
          ? 'Investigate the Dec 22 letterhead stunt in the courtyard.'
          : 'Doe de Dossier-Sprint over de handtekening van 22 dec 2026.',
        source: 'local',
      };
    }
    if (/(dak|75\.?000|23-1|lekkage|herstel|bitumen|schoorsteen|hwa|trim)/.test(q)) {
      return {
        npcDialogue: en
          ? 'In 2024 the roof was “in good condition”; in 2026 it suddenly costs €75,000 excluding VAT. Coincidence! Let us refer 23-1 to the Sustainability Committee.'
          : 'In 2024 was het dak nog “in goede staat” en in 2026 kost het opeens € 75.000 excl. btw. Puur toeval! Woning 23-1 schuiven we door naar de Duurzaamheidscommissie.',
        mood: 'sarcastic',
        questHint: en
          ? 'Check the 5 roof defects via the east stairs and visit 23-1 for damage photos.'
          : 'Klim via de oosttrap naar alle 5 dakgebreken én fotografeer de schade in woning 23-1 (`E`).',
        source: 'local',
      };
    }
    const lines = en
      ? [
          'Everything you are asking is already on the website—probably in the subfolder you have not unlocked yet.',
          'Make me available, please! Double €392.48 reminder fees build character and administrative resilience.',
          'Let us revisit that written ballot on January 11, 2027—unless page 4 goes missing again.',
        ]
      : [
          'Alles wat je vraagt staat allang op de website. Dat u pagina 4 niet ziet, ligt aan uw eigen pdf-lezer!',
          'Maak me beschikbaar! Die dubbele incassokosten van € 392,48 van 21 december waren slechts een creatieve boekingsoefening.',
          'We kijken op 1 januari 2027 naar mijn mysterieuze “pet” — tenzij ik tegen die tijd weer onderweg ben in mijn rode leasebak.',
        ];
    return {
      npcDialogue: lines[pickHashIndex(req.playerAction, lines.length)],
      mood: 'defensive',
      questHint: fallbackHint,
      source: 'local',
    };
  }

  if (req.npcId === 'jvb-justen') {
    if (/(werk|meer|terug|briefpapier|sjabloon)/.test(q)) {
      return {
        npcDialogue: en
          ? 'I swear I left years ago! Geert just loves recycling my 2024 email footer whenever an uncomfortable €4,906.36 invoice arrives.'
          : 'Ik zweer het: ik werk hier echt niet meer! Geert kopieert alleen steeds mijn oude briefsjabloon zodra het over € 4.906,36 wordt lastig.',
        mood: 'nervous',
        questHint: en
          ? 'Look around Portiek 6 / Roof or check the letter of 22 Dec 2026.'
          : 'Bekijk Brief 7020 en de aanmaning van 22 dec 2026 als bewijs tegen Geerts kopieerwerk.',
        source: 'local',
      };
    }
    if (/(dak|rapport|duct|tape|pion)/.test(q)) {
      return {
        npcDialogue: en
          ? 'Back in 2024 we solemnly wrote “roof in good condition” next to a roll of duct tape and a traffic cone. Please do not look under the bitumen.'
          : 'In 2024 schreven we heel plechtig “dak in goede staat” naast een rol duct-tape en een verkeerspion. Til alsjeblieft die daktrim niet op.',
        mood: 'conspiratorial',
        questHint: en
          ? 'Check the duct-tape traffic cone near the roof edge.'
          : 'Inspecteer de pion met duct-tape en de kale bitumenplooien boven op het dak.',
        source: 'local',
      };
    }
    const lines = en
      ? [
          'Psst… keep my name out of the minutes! Collect the Hageman 10079 report and count every single proxy vote at the ALV.',
          'If Geert drops a blank page 4 during the boss fight, slam your real 5:126 BW evidence straight onto the table!',
        ]
      : [
          'Psst… laat Geert niet merken dat je me zag! Verzamel Hageman 10079 én de volmachtkaarten voordat je de Tweede ALV start.',
          'Als Geert tijdens de ALV met blanco bladzijde 4 zwaait, leg dan meteen je echte 5:126 BW-stukken met `B` op tafel!',
        ];
    return {
      npcDialogue: lines[pickHashIndex(req.playerAction, lines.length)],
      mood: 'nervous',
      questHint: fallbackHint,
      source: 'local',
    };
  }

  if (req.npcId === 'bewoner-31-1') {
    if (/(cv|ketel|akkoord|achteraf|rondvraag)/.test(q)) {
      return {
        npcDialogue: en
          ? 'Super simple! I moved my CV boiler first—upside down—and asked nicely during Any Other Business. Instant unanimous approval!'
          : 'Heel simpel! Eerst de cv-ketel ondersteboóven verplaatsen en pas bij de rondvraag lief glimlachen. Direct met terugwerkende kracht akkoord!',
        mood: 'cheerful',
        questHint: en
          ? 'Compare 31-1’s treatment against the rejected request for house 23-1.'
          : 'Verzamel het ongelijke-behandeling-dossier (*Meten met twee maten*) op straat!',
        source: 'local',
      };
    }
    if (/(blz|pagina 4|muur|kunst|wesp)/.test(q)) {
      return {
        npcDialogue: en
          ? 'I framed blank page 4 right above my sofa—true Dutch minimalism! And those 2018 wasps only come back when someone mentions quorum.'
          : 'Ik heb blanco bladzijde 4 ingelijst boven mijn bank hangen — puur minimalistisch! En die wespen uit 2018 vliegen alleen als iemand “quorum” roept.',
        mood: 'cheerful',
        questHint: en
          ? 'Press `B` to explore neighbor apartments across all 9 portieken.'
          : 'Druk buiten op `B` om ook alle andere portieken (1 t/m 35) van binnen te bekijken.',
        source: 'local',
      };
    }
    return {
      npcDialogue: en
        ? `Hey neighbor (${req.portiekLabel ?? 'Portiek 8'})! Good luck getting 23-1 paid—with ${collected}/32 pieces you are already way more thorough than the board.`
        : `Ha buur! Veel succes bij 23-1 — met ${collected}/32 stukken en ${req.playerScore ?? 0} punten ben jij nu al grondiger dan het hele bestuur.`,
      mood: 'cheerful',
      questHint: fallbackHint,
      source: 'local',
    };
  }

  if (req.npcId === 'bewoner-13-1') {
    if (/(ventilatie|150|aanpak|verzoek|afvoer)/.test(q)) {
      return {
        npcDialogue: en
          ? 'Our Ø 150 mm bathroom duct sailed straight through the ALV—just avoid having number 23-1 on the envelope, apparently!'
          : 'Onze Ø 150 mm badkamer-ventilatie ging er unaniem doorheen — zolang er maar geen huisnummer 23-1 op de envelop staat, blijkbaar!',
        mood: 'sarcastic',
        questHint: en
          ? 'Pick up the Hageman 10079 and 13-1 precedent clues on the sidewalk.'
          : 'Gebruik het 13-1-precedent samen met Hageman 10079 in het ALV-eindbaasgevecht.',
        source: 'local',
      };
    }
    if (/(vanmoof|fiets|kelder|40|85|quorum)/.test(q)) {
      return {
        npcDialogue: en
          ? 'Depends which email you read: 40 broken VanMoofs or 85! Same math as the missing proxy count before the 361-vote threshold.'
          : 'Ligt eraan welke mail je opent: 40 kapotte VanMoofs of 85 in het souterrain! Precies dezelfde wiskunde als de spoorloze volmachten onder de 361.',
        mood: 'conspiratorial',
        questHint: en
          ? 'Verify both quorum cards (`bw-volmacht`, `bw-presentielijst`) on the street.'
          : 'Check het Quorum-minispel en zorg voor alle 4 de 5:126 BW-bewijsstukken.',
        source: 'local',
      };
    }
    return {
      npcDialogue: en
        ? 'We are cheering for 23-1 from Portiek 4—door closers fixed properly and fair votes for everyone.'
        : 'Wij duimen vanuit Portiek 4 voor 23-1! Eén lijn voor elke eigenaar, en een fatsoenlijke deurdranger bij nummer 1.',
      mood: 'cheerful',
      questHint: fallbackHint,
      source: 'local',
    };
  }

  if (req.npcId === 'bewoner-3h') {
    if (/(lamp|0.?watt|aa|batterij|berging|fiets|kelder)/.test(q)) {
      return {
        npcDialogue: en
          ? '0.00 Watt of HOA power! Just 12 AA cells in a velvet box and 45 minutes on my exercise bike whenever I need to find my winter tires.'
          : 'Precies 0,00 Watt VvE-stroom! Twaalf AA-batterijen in een fluwelen doosje en een kwartier op de hometrainer om mijn gereedschap te vinden.',
        mood: 'sarcastic',
        questHint: en
          ? 'Complete the cellar battery-lamp stunt (`actie-berging`) for +25 max Patience in the ALV!'
          : 'Voltooi de bergingslamp-stunt in het spel voor +25 extra max Geduld in het ALV-gevecht!',
        source: 'local',
      };
    }
    if (/(glas|hr\+\+|kozijn|duurzaamheid)/.test(q)) {
      return {
        npcDialogue: en
          ? 'Want HR++ glass? Great topic for the Sustainability Committee—right after the heat death of the universe, at your own expense and risk.'
          : 'HR++ glas aanvragen? “Uitstekend punt voor de Duurzaamheidscommissie!” Oftewel: zelf betalen, eigen risico, en in 2029 nog geen handtekening.',
        mood: 'exhausted',
        questHint: en
          ? 'Grab the window frame damage photos inside house 23-1.'
          : 'Fotografeer binnen bij 23-1 ook het kozijn en de gordijnrail boven het beton (`E`).',
        source: 'local',
      };
    }
    return {
      npcDialogue: en
        ? 'Pedaling steadily in Portiek 1! Watch out for the 40 (or 85) VanMoofs down by the cellar door.'
        : 'Ik trap nog even door op mijn dynamo in Portiek 1. Kijk uit dat je beneden niet struikelt over de losse deurdranger!',
      mood: 'exhausted',
      questHint: fallbackHint,
      source: 'local',
    };
  }

  // bewoner-meeuw
  if (/(dak|regen|5\/7|portiek|water|bewijs)/.test(q)) {
    return {
      npcDialogue: en
        ? 'From up here I see every puddle on the “excellent” roof—and in Portiek 5/7 they are still arguing over dirty mop water from 2021!'
        : 'Vanaf hierboven zie ik elke plas op het “prima” bitumen, elke lekkende schoorsteen én nog steeds die emmer vies dweilwater van portiek 5/7 uit 2021!',
      mood: 'sarcastic',
      questHint: en
        ? 'Honk (`F` in a car) or chase the butcher-shop gulls away for bonus points!'
        : 'Verjaag de meeuwen op het dak of claxonneer (`F`) vanuit een auto om extra punten te scoren!',
      source: 'local',
    };
  }

  return {
    npcDialogue: en
      ? `Kraa! I spotted the butcher-shop dish, loose gravel, and a clogged rainwater drain from above. Keep gathering (${collected}/32)!`
      : `Kraa! Ik zie vanaf het dak precies waar de daktrim “Niet Oke” is en waar de standleiding lekt. Ga door met je dossier (${collected}/32)!`,
    mood: 'sarcastic',
    questHint: fallbackHint,
    source: 'local',
  };
}

class ApiPolicyError extends Error {}

export async function askNpcAi(req: NpcTalkRequest): Promise<NpcTalkResponse> {
  const [appCheckHeaders, recaptchaToken] = await Promise.all([
    getAppCheckTokenHeader().catch(() => ({})),
    executeRecaptchaEnterprise('NPC_TALK').catch(() => null),
  ]);

  try {
    const res = await fetch(apiUrl('/api/npc-talk'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...appCheckHeaders },
      body: JSON.stringify({
        ...req,
        ...(recaptchaToken ? { recaptchaToken } : {}),
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
      ? await res.json().catch(() => null)
      : null;

    if (res.ok && payload && typeof payload.npcDialogue === 'string') {
      return { ...(payload as NpcTalkResponse), source: 'ai' };
    }

    // Preserve active security/rate-limit rejections from a live backend
    if (
      (res.status === 400 || res.status === 403 || res.status === 429) &&
      typeof payload?.error === 'string'
    ) {
      throw new ApiPolicyError(payload.error);
    }

    // Static hosting (e.g. autosolid.nl 404/HTML SPA fallback) or unconfigured AI server:
    // seamlessly respond via the in-character local dossier engine instead of showing an error.
    return buildLocalNpcReply(req);
  } catch (err) {
    if (err instanceof ApiPolicyError) {
      throw err;
    }
    return buildLocalNpcReply(req);
  }
}

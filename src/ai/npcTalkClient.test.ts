import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { NPC_TALK_PERSONAS, askNpcAi, buildLocalNpcReply } from './npcTalkClient';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('NPC-gesprekken & statische hosting fallback (autosolid.nl)', () => {
  it('genereert dossier-specifieke antwoorden lokaal voor alle 6 personages (NL & EN)', () => {
    for (const persona of NPC_TALK_PERSONAS) {
      const nlReply = buildLocalNpcReply({
        npcId: persona.id,
        npcName: persona.name,
        npcPersonality: persona.personality,
        playerAction: persona.quickPrompts[0],
        playerScore: 420,
        collectedCount: 12,
        language: 'nl',
      });
      assert.equal(nlReply.source, 'local');
      assert.ok(nlReply.npcDialogue.length > 10);
      assert.ok(nlReply.questHint.length > 5);

      const enReply = buildLocalNpcReply({
        npcId: persona.id,
        npcName: persona.name,
        npcPersonality: persona.personality,
        playerAction: 'What about the quorum, roof leak and page 4?',
        playerScore: 420,
        collectedCount: 32,
        language: 'en',
      });
      assert.equal(enReply.source, 'local');
      assert.ok(enReply.npcDialogue.length > 10);
      assert.ok(enReply.questHint.length > 5);
    }
  });

  it('valt automatisch terug op Dossier-automaat bij 404 / HTML SPA-fallback (zoals autosolid.nl)', async () => {
    globalThis.fetch = (async () =>
      new Response('<!doctype html><html><body>Not Found</body></html>', {
        status: 404,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })) as typeof fetch;

    const reply = await askNpcAi({
      npcId: 'jvb-bolsenbroek',
      npcName: 'Geert Bolsenbroek (JVB)',
      npcPersonality: 'Deflecting manager',
      playerAction: 'Waar is de presentielijst van 9 december?',
      playerScore: 100,
      collectedCount: 5,
      language: 'nl',
    });

    assert.equal(reply.source, 'local');
    assert.match(reply.npcDialogue, /website|presentielijst|2028/i);
  });

  it('valt terug op Dossier-automaat bij netwerkfout of offline PWA-gebruik', async () => {
    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;

    const reply = await askNpcAi({
      npcId: 'bewoner-3h',
      npcName: 'Bewoner 3HS',
      npcPersonality: 'Bike dynamo DIY resident',
      playerAction: 'Hoe werkt de 0-Watt bergingslamp?',
      language: 'nl',
    });

    assert.equal(reply.source, 'local');
    assert.match(reply.npcDialogue, /0,00 Watt|AA-batterijen/);
  });

  it('geeft live AI-antwoord door zodra de Express API JSON teruggeeft', async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          npcDialogue: 'Zie de website! En vergeet mijn rode stempel niet.',
          mood: 'defensive',
          questHint: 'Check het dak via de oosttrap.',
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )) as typeof fetch;

    const reply = await askNpcAi({
      npcId: 'jvb-bolsenbroek',
      npcName: 'Geert Bolsenbroek (JVB)',
      npcPersonality: 'Deflecting manager',
      playerAction: 'Hoi Geert',
      language: 'nl',
    });

    assert.equal(reply.source, 'ai');
    assert.equal(reply.mood, 'defensive');
    assert.match(reply.npcDialogue, /rode stempel/);
  });

  it('respecteert expliciete beveiligings- of rate-limit-afwijzingen (403/429) van de live server', async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: 'Te veel vragen achter elkaar.' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await assert.rejects(
      () =>
        askNpcAi({
          npcId: 'jvb-bolsenbroek',
          npcName: 'Geert',
          npcPersonality: 'Manager',
          playerAction: 'Test',
        }),
      /Te veel vragen achter elkaar/
    );
  });
});

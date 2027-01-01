import path from 'path';
import fs from 'fs';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  checkRateLimit,
  clearSecurityLogs,
  detectExploitPattern,
  extractClientIp,
  initAuditStorage,
  querySecurityLogs,
  recordSecurityEvent,
  requestAuditMiddleware,
  securityHeadersMiddleware,
  verifyAdminRequest,
  verifyAppCheckRequest,
} from './server/securityAudit.ts';
import { checkCodeIntegrity, saveCodeBaseline } from './server/integrityMonitor.ts';
import { runAutosolidDomainCheck } from './server/domainMonitor.ts';
import { verifyRecaptchaEnterpriseToken } from './server/recaptchaEnterprise.ts';

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(import.meta.dirname, 'dist');

const NpcTalkInputSchema = z.object({
  npcId: z.string().min(1).max(64),
  npcName: z.string().min(1).max(80),
  npcPersonality: z.string().min(1).max(600),
  playerAction: z.string().min(1).max(320),
  playerScore: z.number().int().min(0).max(1_000_000).optional(),
  collectedCount: z.number().int().min(0).max(100).optional(),
  portiekLabel: z.string().max(64).optional(),
  language: z.enum(['nl', 'en']).optional(),
  recaptchaToken: z.string().min(10).max(4096).optional(),
});

const NpcTalkOutputSchema = z.object({
  npcDialogue: z.string().min(1).max(480),
  mood: z.enum([
    'sarcastic',
    'nervous',
    'cheerful',
    'defensive',
    'conspiratorial',
    'exhausted',
  ]),
  questHint: z.string().max(220),
});

let cachedAi: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAi;
}

async function createServer() {
  initAuditStorage();
  const app = express();
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(DIST_DIR);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  const ALLOWED_CORS_ORIGINS = new Set([
    'https://www.autosolid.nl',
    'https://autosolid.nl',
  ]);
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && ALLOWED_CORS_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Firebase-AppCheck'
      );
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  app.use(securityHeadersMiddleware(isProd));
  app.use(requestAuditMiddleware);
  app.use(
    express.json({
      limit: '16kb',
      type: ['application/json', 'application/csp-report', 'application/reports+json'],
    })
  );

  // Receive browser Content-Security-Policy violation reports (e.g. blocked exploit JS)
  app.post('/api/security/csp-report', (req: Request, res: Response) => {
    const ip = extractClientIp(req);
    if (!checkRateLimit('csp', ip, 30, 60_000)) {
      res.status(204).end();
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const report = (
      typeof body['csp-report'] === 'object' && body['csp-report'] !== null
        ? body['csp-report']
        : body
    ) as Record<string, unknown>;

    const directive = String(report['effective-directive'] || report['violated-directive'] || 'unknown').slice(0, 80);
    const blockedUri = String(report['blocked-uri'] || report['blockedURI'] || 'inline').slice(0, 140);
    const sourceFile = String(report['source-file'] || report['sourceFile'] || '').slice(0, 120);

    recordSecurityEvent(req, {
      eventType: 'csp_violation',
      severity: 'high',
      statusCode: 204,
      detail: `Blocked by CSP (${directive}): ${blockedUri}${sourceFile ? ` from ${sourceFile}` : ''}`,
    });

    res.status(204).end();
  });

  const requireAdmin = async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const authResult = await verifyAdminRequest(req);
    if (!authResult.ok) {
      res.status(authResult.status).json({ error: authResult.error });
      return null;
    }
    return authResult;
  };

  // Admin-only: read security audit log with filters & summary KPIs
  app.get('/api/security/audit-logs', async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;

    const ip = extractClientIp(req);
    if (!checkRateLimit('audit-read', ip, 60, 60_000)) {
      res.status(429).json({ error: 'Te veel aanvragen naar het beveiligingslogboek.' });
      return;
    }

    const severity = typeof req.query.severity === 'string' ? req.query.severity : undefined;
    const eventType = typeof req.query.eventType === 'string' ? req.query.eventType : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 200;

    res.json(querySecurityLogs({ severity, eventType, q, limit }));
  });

  // Admin-only: export audit log as JSON download
  app.get('/api/security/audit-logs/export', async (req: Request, res: Response) => {
    const authResult = await requireAdmin(req, res);
    if (!authResult) return;

    recordSecurityEvent(req, {
      eventType: 'admin_access',
      severity: 'info',
      statusCode: 200,
      detail: 'Exported security audit log JSON backup.',
      userEmail: authResult.email,
    });

    const data = querySecurityLogs({ limit: 500 });
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="lucellestraat-security-audit.json"');
    res.send(JSON.stringify(data, null, 2));
  });

  // Admin-only: clear current audit log (writes a fresh logs_cleared audit entry)
  app.delete('/api/security/audit-logs', async (req: Request, res: Response) => {
    const authResult = await requireAdmin(req, res);
    if (!authResult) return;

    await clearSecurityLogs(req, authResult.email);
    res.json({ ok: true, ...querySecurityLogs({ limit: 200 }) });
  });

  // Admin-only: verify local code SHA-256 baseline and scan for suspicious exploit JS
  app.get('/api/security/integrity', async (req: Request, res: Response) => {
    const authResult = await requireAdmin(req, res);
    if (!authResult) return;

    const report = checkCodeIntegrity();
    if (report.status === 'suspicious' || report.status === 'changed') {
      recordSecurityEvent(req, {
        eventType: 'exploit_blocked',
        severity: report.status === 'suspicious' ? 'critical' : 'high',
        statusCode: 200,
        detail: `Code integrity ${report.status}: ${report.modified.length} modified, ${report.added.length} added, ${report.removed.length} removed, ${report.findings.length} suspicious findings.`,
        userEmail: authResult.email,
      });
    }
    res.json(report);
  });

  // Admin-only: save approved SHA-256 baseline of local source files
  app.post('/api/security/integrity/baseline', async (req: Request, res: Response) => {
    const authResult = await requireAdmin(req, res);
    if (!authResult) return;

    const baseline = saveCodeBaseline();
    recordSecurityEvent(req, {
      eventType: 'admin_access',
      severity: 'info',
      statusCode: 200,
      detail: `Saved approved code integrity baseline (${baseline.fileCount} files).`,
      userEmail: authResult.email,
    });
    res.json(checkCodeIntegrity());
  });

  const DomainCheckInputSchema = z.object({
    saveBaseline: z.boolean().optional(),
  });

  // Admin-only: SSRF-safe external integrity check strictly limited to autosolid.nl
  app.post('/api/security/domain-check', async (req: Request, res: Response) => {
    const authResult = await requireAdmin(req, res);
    if (!authResult) return;

    const ip = extractClientIp(req);
    if (!checkRateLimit('domain-check', ip, 10, 60_000)) {
      res.status(429).json({ error: 'Te veel domeincontroles achter elkaar. Wacht een minuut.' });
      return;
    }

    const parsed = DomainCheckInputSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Ongeldige invoer voor domeincontrole.' });
      return;
    }

    const report = await runAutosolidDomainCheck({ saveBaseline: parsed.data.saveBaseline });
    if (report.status === 'suspicious' || report.status === 'changed') {
      recordSecurityEvent(req, {
        eventType: 'exploit_blocked',
        severity: report.status === 'suspicious' ? 'critical' : 'high',
        statusCode: 200,
        detail: `autosolid.nl integrity ${report.status}: ${report.items.length} assets checked, ${report.findingsCount} findings.`,
        userEmail: authResult.email,
      });
    } else if (parsed.data.saveBaseline && report.baselineUpdated) {
      recordSecurityEvent(req, {
        eventType: 'admin_access',
        severity: 'info',
        statusCode: 200,
        detail: `Saved approved autosolid.nl baseline (${report.items.length} assets).`,
        userEmail: authResult.email,
      });
    }
    res.json(report);
  });

  const RecaptchaVerifySchema = z.object({
    token: z.string().min(10).max(4096),
    action: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[A-Za-z0-9_]+$/),
  });

  // Fraud Defense: verify reCAPTCHA Enterprise token server-side
  app.post('/api/security/verify-recaptcha', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = extractClientIp(req);
    if (!checkRateLimit('recaptcha', ip, 30, 60_000)) {
      res.status(429).json({ ok: false, error: 'Te veel verificaties achter elkaar.' });
      return;
    }

    const parsed = RecaptchaVerifySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: 'Ongeldige reCAPTCHA-aanvraag.' });
      return;
    }

    const result = await verifyRecaptchaEnterpriseToken(parsed.data.token, parsed.data.action);
    if (result.configured && !result.ok) {
      recordSecurityEvent(req, {
        eventType: 'auth_denied',
        severity: 'high',
        statusCode: 403,
        detail: `reCAPTCHA Enterprise blocked action ${parsed.data.action} (score=${result.score ?? 'n/a'}, reasons=${result.reasons.join(',') || 'none'}).`,
      });
      res.status(403).json(result);
      return;
    }

    res.json(result);
  });

  app.post('/api/npc-talk', async (req: Request, res: Response) => {
    const ip = extractClientIp(req);
    if (!checkRateLimit('npc', ip, 25, 60_000)) {
      recordSecurityEvent(req, {
        eventType: 'rate_limit',
        severity: 'medium',
        statusCode: 429,
        detail: 'Rate limit exceeded on /api/npc-talk',
      });
      res.status(429).json({
        error: 'Te veel vragen achter elkaar. Wacht even een paar seconden.',
      });
      return;
    }

    const appCheck = await verifyAppCheckRequest(req);
    if (!appCheck.ok) {
      res.status(appCheck.status).json({ error: appCheck.error });
      return;
    }

    const exploitHit = detectExploitPattern(req.body);
    if (exploitHit) {
      recordSecurityEvent(req, {
        eventType: 'exploit_blocked',
        severity: 'critical',
        statusCode: 400,
        detail: `Blocked suspicious payload on /api/npc-talk: ${exploitHit}`,
      });
      res.status(400).json({
        error: 'Verdachte invoer geblokkeerd door de serverbeveiliging.',
      });
      return;
    }

    const parsed = NpcTalkInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Ongeldige invoer voor NPC-gesprek.',
      });
      return;
    }

    if (parsed.data.recaptchaToken) {
      const risk = await verifyRecaptchaEnterpriseToken(parsed.data.recaptchaToken, 'NPC_TALK');
      if (risk.configured && !risk.ok) {
        recordSecurityEvent(req, {
          eventType: 'auth_denied',
          severity: 'high',
          statusCode: 403,
          detail: `reCAPTCHA Enterprise blocked NPC_TALK (score=${risk.score ?? 'n/a'}).`,
        });
        res.status(403).json({
          error: 'Beveiligingscontrole geweigerd. Vernieuw de pagina en probeer opnieuw.',
        });
        return;
      }
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'De AI-verbinding is nog niet geconfigureerd. Controleer GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const input = parsed.data;
    const lang = input.language === 'en' ? 'English' : 'Dutch (Nederlands)';
    const scoreText =
      typeof input.playerScore === 'number' ? `Player score: ${input.playerScore}.` : '';
    const collectedText =
      typeof input.collectedCount === 'number'
        ? `Collected dossier evidence items: ${input.collectedCount}/32.`
        : '';
    const locationText = input.portiekLabel ? `Current location: ${input.portiekLabel}.` : '';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        system_instruction:
          `You are ${input.npcName} in the satirical Amsterdam apartment HOA game "VvE Lucellestraat 1–35" (9 portieken: 1/3 through 33/35, 72 homes with HS/-1/-2/-3). ` +
          `Stay strictly in character. Keep npcDialogue punchy (1–3 witty sentences, max 320 chars) and respond in ${lang}. ` +
          `Reference real game lore only when natural: 721 votes / 361 quorum, missing door closer at nr. 1, 0-Watt battery storage lamp, 40 vs 85 VanMoofs, upside-down CV boiler at 31-1, Ø 150 mm ventilation at 13-1, 7 damage photos at 23-1, blank page 4 of minutes, Justen's old signature on Geert's Dec 22 letterhead, and the Jan 11 2027 written vote. ` +
          `Never break character or mention AI/models/prompts. Never include offensive slurs.`,
        input:
          `NPC personality: ${input.npcPersonality}\n` +
          `${locationText} ${scoreText} ${collectedText}\n` +
          `Player says or does: "${input.playerAction}"\n` +
          `Return a JSON object with npcDialogue, mood, and a short actionable questHint.`,
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              npcDialogue: {
                type: 'string',
                description: 'In-character 1-3 sentence reply.',
              },
              mood: {
                type: 'string',
                enum: [
                  'sarcastic',
                  'nervous',
                  'cheerful',
                  'defensive',
                  'conspiratorial',
                  'exhausted',
                ],
              },
              questHint: {
                type: 'string',
                description: 'Short optional gameplay hint pointing to a portiek, cellar, roof, or ALV objective.',
              },
            },
            required: ['npcDialogue', 'mood', 'questHint'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Geen antwoord ontvangen van de AI-server.' });
        return;
      }

      const jsonObj = JSON.parse(rawText);
      const validated = NpcTalkOutputSchema.safeParse(jsonObj);
      if (!validated.success) {
        res.status(502).json({ error: 'Onverwacht antwoordformaat van de AI-server.' });
        return;
      }

      res.json(validated.data);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error('[api/npc-talk] Gemini call failed:', msg);
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({ error: 'AI-limiet bereikt. Probeer het later opnieuw.' });
        return;
      }
      if (msg.includes('403') || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error: 'API-sleutel geweigerd. Controleer GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      res.status(502).json({
        error: 'Kon nu geen reactie ophalen. Probeer het zo nog eens.',
      });
    }
  });

  if (isProd) {
    app.use(express.static(DIST_DIR));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lucellestraat server listening on http://localhost:${PORT}`);
  });
}

void createServer();

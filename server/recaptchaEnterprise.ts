import fs from 'fs';
import path from 'path';

interface RecaptchaAssessmentResult {
  configured: boolean;
  ok: boolean;
  valid: boolean;
  score: number | null;
  action: string | null;
  reasons: string[];
  error?: string;
}

function readFirebaseConfig(): { projectId: string; recaptchaSiteKey: string } {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
      projectId?: unknown;
      recaptchaSiteKey?: unknown;
    };
    return {
      projectId: typeof raw.projectId === 'string' ? raw.projectId.trim() : '',
      recaptchaSiteKey: typeof raw.recaptchaSiteKey === 'string' ? raw.recaptchaSiteKey.trim() : '',
    };
  } catch {
    return { projectId: '', recaptchaSiteKey: '' };
  }
}

export async function verifyRecaptchaEnterpriseToken(
  token: string,
  expectedAction?: string
): Promise<RecaptchaAssessmentResult> {
  const apiKey = (process.env.RECAPTCHA_ENTERPRISE_API_KEY || '').trim();
  const minScoreRaw = Number(process.env.RECAPTCHA_MIN_SCORE ?? '0.5');
  const minScore = Number.isFinite(minScoreRaw) ? Math.max(0, Math.min(1, minScoreRaw)) : 0.5;
  const cfg = readFirebaseConfig();
  const projectId = (process.env.RECAPTCHA_PROJECT_ID || cfg.projectId || '').trim();
  const siteKey = (process.env.VITE_RECAPTCHA_SITE_KEY || cfg.recaptchaSiteKey || '').trim();

  if (!apiKey || !projectId || !siteKey) {
    return {
      configured: false,
      ok: true,
      valid: false,
      score: null,
      action: null,
      reasons: [],
      error: 'RECAPTCHA_ENTERPRISE_API_KEY is not yet configured on the server.',
    };
  }

  const endpoint = `https://recaptchaenterprise.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/assessments?key=${encodeURIComponent(apiKey)}`;

  const requestBody = {
    event: {
      token,
      siteKey,
      ...(expectedAction ? { expectedAction } : {}),
    },
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as {
      tokenProperties?: {
        valid?: boolean;
        action?: string;
        invalidReason?: string;
      };
      riskAnalysis?: {
        score?: number;
        reasons?: string[];
      };
      error?: { message?: string };
    };

    if (!res.ok) {
      return {
        configured: true,
        ok: false,
        valid: false,
        score: null,
        action: null,
        reasons: [],
        error: 'reCAPTCHA Enterprise assessment request failed.',
      };
    }

    const valid = Boolean(data.tokenProperties?.valid);
    const action = typeof data.tokenProperties?.action === 'string' ? data.tokenProperties.action : null;
    const score = typeof data.riskAnalysis?.score === 'number' ? data.riskAnalysis.score : null;
    const reasons = Array.isArray(data.riskAnalysis?.reasons)
      ? data.riskAnalysis.reasons.filter((r): r is string => typeof r === 'string').slice(0, 10)
      : [];

    if (!valid) {
      const invalidReason =
        typeof data.tokenProperties?.invalidReason === 'string'
          ? data.tokenProperties.invalidReason
          : 'INVALID_TOKEN';
      return {
        configured: true,
        ok: false,
        valid: false,
        score,
        action,
        reasons: [invalidReason, ...reasons],
        error: 'reCAPTCHA token invalid or expired.',
      };
    }

    if (expectedAction && action && action !== expectedAction) {
      return {
        configured: true,
        ok: false,
        valid: true,
        score,
        action,
        reasons: ['ACTION_MISMATCH', ...reasons],
        error: 'reCAPTCHA action mismatch.',
      };
    }

    const passedScore = score === null ? true : score >= minScore;
    return {
      configured: true,
      ok: passedScore,
      valid: true,
      score,
      action,
      reasons,
      ...(passedScore ? {} : { error: 'Risk score below required threshold.' }),
    };
  } catch {
    return {
      configured: true,
      ok: false,
      valid: false,
      score: null,
      action: null,
      reasons: ['ASSESSMENT_TIMEOUT_OR_ERROR'],
      error: 'Could not reach reCAPTCHA Enterprise assessment API.',
    };
  } finally {
    clearTimeout(timer);
  }
}

import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  buildSystemInstruction,
  checkPrivacyRestriction,
} from './src/utils/academicRules.ts';
import {
  ACTIVE_STUDENT_ID,
  MISSING_DATA_MESSAGE,
  ROLE_PROFILES,
} from './src/data/portalData.ts';
import type { PortalRole } from './src/types/portal.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_ROLES = new Set<PortalRole>([
  'student',
  'faculty',
  'coordinator',
  'admin',
]);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return geminiClient;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, assistantConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
});

interface IncomingHistoryItem {
  sender: 'user' | 'assistant';
  text: string;
}

app.post('/api/assistant', async (req, res) => {
  try {
    const rawRole = typeof req.body?.role === 'string' ? req.body.role.trim().toLowerCase() : '';
    const role: PortalRole = VALID_ROLES.has(rawRole as PortalRole)
      ? (rawRole as PortalRole)
      : 'student';

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Please enter a question for the Academic Assistant.' });
      return;
    }
    if (message.length > 2000) {
      res.status(400).json({ error: 'Your question is too long. Please keep it under 2,000 characters.' });
      return;
    }

    // Defense-in-depth RBAC privacy guard before calling the model
    const privacyCheck = checkPrivacyRestriction(message, role, ACTIVE_STUDENT_ID);
    if (privacyCheck.blocked && privacyCheck.reason) {
      res.json({
        reply: privacyCheck.reason,
        source: 'privacy-guard',
        groundingNote: `Role restriction enforced · ${ROLE_PROFILES[role].label} session`,
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'The AI Academic Assistant service is currently unavailable because no API key is configured on the server. Please configure GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const safeHistory: IncomingHistoryItem[] = rawHistory
      .slice(-6)
      .filter(
        (item: unknown): item is IncomingHistoryItem =>
          Boolean(item) &&
          typeof item === 'object' &&
          ((item as { sender?: unknown }).sender === 'user' ||
            (item as { sender?: unknown }).sender === 'assistant') &&
          typeof (item as { text?: unknown }).text === 'string' &&
          !checkPrivacyRestriction((item as { text: string }).text, role, ACTIVE_STUDENT_ID).blocked
      )
      .map((item: IncomingHistoryItem) => ({
        sender: item.sender,
        text: item.text.slice(0, 1200),
      }));

    const promptInput =
      safeHistory.length > 0
        ? [
            'Recent conversation context in this same role session:',
            ...safeHistory.map((h) => `${h.sender === 'user' ? 'User' : 'Assistant'}: ${h.text}`),
            '',
            `Current User Question: ${message}`,
          ].join('\n')
        : message;

    const systemInstruction = buildSystemInstruction(role, ACTIVE_STUDENT_ID);

    const interaction = await Promise.race([
      ai.interactions.create({
        model: 'gemini-helium',
        input: promptInput,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(Object.assign(new Error('Request timed out'), { status: 504 })), 25000)
      ),
    ]);

    const reply = interaction.output_text?.trim() || MISSING_DATA_MESSAGE;

    res.json({
      reply,
      source: 'model',
      groundingNote: `Grounded in approved ${ROLE_PROFILES[role].label} sample records`,
    });
  } catch (err: unknown) {
    const errorObj = err as { status?: number; message?: string };
    const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
    const rawMsg = errorObj?.message ?? 'Unexpected error while contacting the Academic Assistant.';

    console.error('[assistant-api]', status, rawMsg);

    if (status === 400 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg)) {
      res.status(status === 403 ? 403 : 400).json({
        error:
          'Unable to authenticate with the AI Academic Assistant. Please verify your API key in Settings > Secrets.',
      });
      return;
    }

    if (status === 429 || /RESOURCE_EXHAUSTED/i.test(rawMsg)) {
      res.status(429).json({
        error:
          'The AI Academic Assistant has reached its current usage limit. Please wait a moment and try again, or check billing quota in Settings > Secrets.',
      });
      return;
    }

    res.status(502).json({
      error: 'The AI Academic Assistant could not respond right now. Please try again shortly.',
    });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Alderbrook College Portal running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

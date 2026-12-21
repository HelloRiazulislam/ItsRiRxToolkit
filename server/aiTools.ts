import { GoogleGenAI } from '@google/genai';
import type { Request, Response } from 'express';

const apiKey = process.env.GEMINI_API_KEY || '';

// Shared Gemini client for text, multimodal understanding, and search grounding
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    timeout: 30_000,
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS models
const audioAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    timeout: 60_000,
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const ALLOWED_VOICES = [
  'Aoede',
  'Kore',
  'Leda',
  'Charon',
  'Puck',
  'Fenrir',
  'Orus',
  'Zephyr',
] as const;

type AllowedVoice = (typeof ALLOWED_VOICES)[number];

export const EMOTION_PROMPTS: Record<string, { label: string; prompt: string }> = {
  auto: {
    label: 'স্বয়ংক্রিয় আবেগ (Auto Emotion)',
    prompt:
      'Read this Bangla text naturally, automatically adapting your emotional inflection, pauses, and tone to match the meaning and context of the sentences.',
  },
  neutral: {
    label: 'সাধারণ আলাপ (Neutral Talk)',
    prompt:
      'Speak in a natural, conversational, everyday friendly Bangla tone, like talking casually to a friend.',
  },
  news: {
    label: 'সংবাদ পাঠ (News Reading)',
    prompt:
      'Deliver this in a professional Bangladeshi television news anchor style—clear, authoritative, articulate, objective, and well-paced.',
  },
  presentation: {
    label: 'উপস্থাপনা (Presentation Tone)',
    prompt:
      'Speak like a charismatic stage host or professional presenter in Bangla—engaging, confident, polished, and welcoming.',
  },
  explaining: {
    label: 'ব্যাখ্যামূলক (Explaining Tone)',
    prompt:
      'Speak like a knowledgeable educator or documentary explainer in Bangla—clear, articulate, emphasizing key points thoughtfully so the listener understands easily.',
  },
  happy: {
    label: 'সুখী (Happy)',
    prompt: 'Speak with a warm, cheerful, smiling, and happy emotional tone in Bangla.',
  },
  sad: {
    label: 'দুঃখিত (Sad)',
    prompt:
      'Speak in a melancholic, emotional, sorrowful, and heavy-hearted Bangla tone with gentle pauses.',
  },
  angry: {
    label: 'রাগান্বিত (Angry)',
    prompt: 'Speak in an intense, firm, indignant, and angry Bangla tone with strong emphasis.',
  },
  surprised: {
    label: 'অবাক (Surprised)',
    prompt: 'Speak with a sense of astonishment, wonder, shock, and disbelief in Bangla!',
  },
  storytelling: {
    label: 'গল্প বলা (Storytelling)',
    prompt:
      'Narrate this like a master Bangla audiobook storyteller—immersive, expressive, painting a vivid picture with dramatic pacing.',
  },
  mayajaal: {
    label: 'মায়াজাল স্টাইল (Mayajaal Style)',
    prompt:
      'Narrate in the iconic Bangladeshi "Mayajaal" YouTube channel voiceover style: deeply mysterious, thrilling, suspenseful, dynamic pitch inflections at the end of clauses, gripping curiosity hook, keeping the listener on the edge of their seat!',
  },
  excited: {
    label: 'আনন্দিত (Excited)',
    prompt: 'Speak with high enthusiasm, thrilling energy, and celebratory excitement in Bangla!',
  },
  whispering: {
    label: 'ফিসফিস (Whispering)',
    prompt: 'Speak in a soft, hushed, secretive whisper-like intimate Bangla voice.',
  },
  formal: {
    label: 'আনুষ্ঠানিক (Formal)',
    prompt: 'Speak in a dignified, respectful, formal standard Bangla (প্রমিত বাংলা) announcement tone.',
  },
  documentary: {
    label: 'ডকুমেন্টারি (Documentary)',
    prompt:
      'Narrate like a seasoned Bangla documentary narrator—deep, resonant, authoritative, thoughtful, and unhurried, letting each historical or scientific fact sink in.',
  },
  horror: {
    label: 'ভৌতিক ও থ্রিলার (Horror Thriller)',
    prompt:
      'Narrate in an eerie, spine-chilling Bangla horror story style—hushed suspense, tense mysterious undertones, haunted pauses, and sudden subtle chills.',
  },
  motivational: {
    label: 'মোটিভেশনাল (Motivational)',
    prompt:
      'Speak in a deeply inspiring, heartfelt, uplifting Bangla motivational speaker style—warm authority, soulful conviction, and encouraging pauses that move the listener.',
  },
  podcast: {
    label: 'পডকাস্ট আলাপ (Podcast Host)',
    prompt:
      'Speak like an engaging modern Bangla podcast host—smooth, articulate, warm, relaxed, and effortlessly conversational as if speaking directly into a studio microphone.',
  },
  poetry: {
    label: 'কবিতা আবৃত্তি (Poetry Recitation)',
    prompt:
      'Recite in an expressive, lyrical Bangla poetry (আবৃত্তি) style—melodic cadence, soft emotional depth, unhurried soulful pauses, and rhythmic grace.',
  },
};

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp3',
  'audio/mpeg',
  'audio/ogg',
  'audio/m4a',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/flac',
]);

const MAX_SCRIPT_LENGTH = 4000;
const MAX_AUDIO_BASE64_LENGTH = 8_500_000; // ~6.3 MB decoded audio
const MAX_TOPIC_LENGTH = 500;
const MAX_STYLE_DIRECTIVE_LENGTH = 400;

function clamp(num: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function sanitizeControlText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function getUserApiKeyFromHeader(
  req: Request,
  lang: 'bn' | 'en' = 'bn'
): { key: string; error?: string } {
  const raw = req.headers['x-gemini-api-key'];
  const headerVal = Array.isArray(raw) ? raw[0] : raw;
  if (!headerVal || typeof headerVal !== 'string') return { key: '' };
  const trimmed = headerVal.trim();
  if (!trimmed) return { key: '' };
  if (trimmed.length < 16 || trimmed.length > 256 || /[\s\u0000-\u001F\u007F]/.test(trimmed)) {
    return {
      key: '',
      error:
        lang === 'en'
          ? 'The provided Gemini API key format is invalid. Please check your key.'
          : 'প্রদত্ত Gemini API Key-এর ফরম্যাট সঠিক নয়। অনুগ্রহ করে সঠিক কী দিন।',
    };
  }
  return { key: trimmed };
}

const CUSTOM_VOICE_ID_RE = /^(voice|voicekey)_[a-zA-Z0-9_-]{4,128}$/;
const STORED_VOICE_ID_RE = /^voice_[a-zA-Z0-9_-]{4,128}$/;

function resolveApiKeyValue(
  req: Request,
  res: Response,
  lang: 'bn' | 'en' = 'bn'
): string | null {
  const { key: userKey, error } = getUserApiKeyFromHeader(req, lang);
  if (error) {
    res.status(400).json({ error });
    return null;
  }
  if (userKey) return userKey;

  const envKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!envKey) {
    res.status(401).json({
      error:
        lang === 'en'
          ? 'Please enter your Gemini API key to use this tool. You can get a free key from Google AI Studio.'
          : 'AI টুল ব্যবহার করতে আপনার নিজের Gemini API Key বক্সে বসান। Google AI Studio-তে গিয়ে ফ্রি কী নিতে পারবেন।',
    });
    return null;
  }
  return envKey;
}

function resolveClients(
  req: Request,
  res: Response,
  lang: 'bn' | 'en' = 'bn'
): { textClient: GoogleGenAI; audioClient: GoogleGenAI; apiKeyValue: string } | null {
  const apiKeyValue = resolveApiKeyValue(req, res, lang);
  if (!apiKeyValue) return null;

  const envKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (apiKeyValue !== envKey) {
    return {
      apiKeyValue,
      textClient: new GoogleGenAI({
        apiKey: apiKeyValue,
        httpOptions: {
          timeout: 30_000,
          headers: { 'User-Agent': 'aistudio-build' },
        },
      }),
      audioClient: new GoogleGenAI({
        apiKey: apiKeyValue,
        apiVersion: 'v1beta',
        httpOptions: {
          timeout: 60_000,
          headers: { 'User-Agent': 'aistudio-build' },
        },
      }),
    };
  }

  return { apiKeyValue, textClient: ai, audioClient: audioAi };
}

function normalizeAudioMime(raw: unknown): string {
  const rawMime = typeof raw === 'string' ? raw.split(';')[0].trim().toLowerCase() : 'audio/webm';
  const normalized =
    rawMime === 'audio/x-m4a' || rawMime === 'audio/m4a'
      ? 'audio/mp4'
      : rawMime === 'audio/x-wav' || rawMime === 'audio/wave'
      ? 'audio/wav'
      : rawMime === 'audio/mp3'
      ? 'audio/mpeg'
      : rawMime;
  return ALLOWED_AUDIO_MIMES.has(normalized) ? normalized : 'audio/webm';
}

function validateAudioBase64(raw: unknown): string | null {
  const rawStr = typeof raw === 'string' ? raw.trim() : '';
  if (!rawStr || rawStr.length > MAX_AUDIO_BASE64_LENGTH) return null;
  const clean = rawStr.replace(/^data:[^;]+;base64,/, '');
  if (!clean || !/^[A-Za-z0-9+/=]+$/.test(clean)) return null;
  return clean;
}

async function fetchVoicesApi(
  apiKeyValue: string,
  method: 'POST' | 'DELETE',
  pathSuffix: string,
  body?: unknown,
  timeoutMs = 60_000
): Promise<{ ok: boolean; status: number; data: Record<string, unknown>; rawText: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/voices${pathSuffix}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKeyValue,
        'User-Agent': 'aistudio-build',
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const rawText = await res.text();
    let data: Record<string, unknown> = {};
    try {
      data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      data = {};
    }
    return { ok: res.ok, status: res.status, data, rawText };
  } finally {
    clearTimeout(timer);
  }
}

function sendGeminiError(
  res: Response,
  err: unknown,
  fallbackMessage: string,
  lang: 'bn' | 'en' = 'bn'
) {
  const errObj = err as { status?: number; code?: number; message?: string };
  const rawStatus =
    typeof errObj?.status === 'number'
      ? errObj.status
      : typeof errObj?.code === 'number' && errObj.code >= 400 && errObj.code < 600
      ? errObj.code
      : 500;
  const safeStatus = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;

  console.error('[AI Tools Error]', { status: safeStatus, name: (err as Error)?.name || 'Error' });

  const msgLower = String(errObj?.message || '').toLowerCase();
  const isTimeout =
    (err as Error)?.name === 'AbortError' ||
    msgLower.includes('timeout') ||
    msgLower.includes('timed out') ||
    msgLower.includes('etimedout') ||
    msgLower.includes('aborted');

  if (isTimeout) {
    return res.status(504).json({
      error:
        lang === 'en'
          ? 'The AI request timed out. Please try again with shorter text.'
          : 'AI সার্ভার থেকে উত্তর আসতে বেশি সময় লাগছে। অনুগ্রহ করে ছোট (৫-১৫ সেকেন্ডের) অডিও দিয়ে আবার চেষ্টা করুন।',
    });
  }
  if (safeStatus === 400 && msgLower.includes('api key')) {
    return res.status(401).json({
      error:
        lang === 'en'
          ? 'Your Gemini API key is invalid. Please double-check your key.'
          : 'আপনার দেওয়া Gemini API Key-টি সঠিক নয়। অনুগ্রহ করে কী-টি যাচাই করুন।',
    });
  }
  if (safeStatus === 401 || safeStatus === 403) {
    return res.status(safeStatus).json({
      error:
        lang === 'en'
          ? 'Gemini API authorization failed. Please verify your API key.'
          : 'Gemini API অনুমোদন ব্যর্থ হয়েছে। অনুগ্রহ করে আপনার API Key যাচাই করুন।',
    });
  }
  if (safeStatus === 429) {
    return res.status(429).json({
      error:
        lang === 'en'
          ? 'API quota or rate limit exceeded. Wait a moment or enter your own Gemini API key.'
          : 'API কোটা বা রেট লিমিট শেষ হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন অথবা নতুন API Key ব্যবহার করুন।',
    });
  }
  return res.status(safeStatus).json({
    error: fallbackMessage,
  });
}

// 1. POST /api/ai/tts
export async function handleBanglaTts(req: Request, res: Response) {
  const clients = resolveClients(req, res);
  if (!clients) return;

  const script = sanitizeControlText(req.body?.script, MAX_SCRIPT_LENGTH);
  if (!script) {
    return res.status(400).json({ error: 'অনুগ্রহ করে প্রথমে বাংলা টেক্সট লিখুন।' });
  }

  const requestedVoice = typeof req.body?.voiceName === 'string' ? req.body.voiceName.trim() : '';
  const isCustomVoiceId = CUSTOM_VOICE_ID_RE.test(requestedVoice);
  const voiceName: string = isCustomVoiceId
    ? requestedVoice
    : (ALLOWED_VOICES as readonly string[]).includes(requestedVoice)
    ? (requestedVoice as AllowedVoice)
    : 'Aoede';

  const emotionId =
    typeof req.body?.emotionId === 'string' && EMOTION_PROMPTS[req.body.emotionId]
      ? req.body.emotionId
      : 'auto';
  const emotion = EMOTION_PROMPTS[emotionId];

  const speedVal = clamp(Number(req.body?.speed), 0.6, 1.5, 1.0);
  const energyVal = clamp(Number(req.body?.energy), 0, 100, 50);
  const exprVal = clamp(Number(req.body?.expressiveness), 0, 100, 75);
  const rawPaceFlow = typeof req.body?.paceFlow === 'string' ? req.body.paceFlow.trim().toLowerCase() : 'smooth';
  const paceFlow = ['unhurried', 'smooth', 'natural', 'crisp'].includes(rawPaceFlow)
    ? rawPaceFlow
    : 'smooth';
  const requestedMode = req.body?.mode === 'clone' ? 'clone' : 'preset';
  const cloneDirective = sanitizeControlText(
    req.body?.cloneStyleDirective,
    MAX_STYLE_DIRECTIVE_LENGTH
  );

  if (requestedMode === 'clone' && !cloneDirective && !isCustomVoiceId) {
    return res.status(400).json({
      error: 'ক্লোন ভয়েস তৈরি করতে আগে একটি কণ্ঠ রেকর্ড করুন অথবা অডিও ফাইল আপলোড করুন।',
    });
  }

  let energyInstruction = 'balanced vocal energy';
  if (energyVal < 35) energyInstruction = 'soft, gentle, low-key vocal projection';
  else if (energyVal > 70) energyInstruction = 'high-energy, powerful, dynamic, and projecting voice';

  let exprInstruction = 'natural emotional expressiveness';
  if (exprVal < 35) exprInstruction = 'steady, composed, even-toned delivery';
  else if (exprVal >= 70 && exprVal < 90)
    exprInstruction = 'richly expressive, vivid emotional modulation and natural Bangla pauses';
  else if (exprVal >= 90)
    exprInstruction = 'highly dramatic, hyper-expressive, theatrical vocal inflection';

  let paceInstruction = 'steady, natural, well-balanced Bangla speaking pace';
  if (speedVal <= 0.72) {
    paceInstruction =
      'very slow, unhurried, deliberate pace (around 0.7x normal speed), lingering thoughtfully on important words';
  } else if (speedVal <= 0.85) {
    paceInstruction =
      'slow, relaxed, unhurried pace (around 0.8x–0.85x speed), taking ample time on every clause with calm breathing room';
  } else if (speedVal <= 0.95) {
    paceInstruction =
      'gentle, slightly unhurried conversational pace (around 0.9x speed) with comfortable breathing room';
  } else if (speedVal <= 1.07) {
    paceInstruction = 'steady, natural, well-balanced Bangla speaking pace';
  } else if (speedVal <= 1.2) {
    paceInstruction =
      'brisk, fluent, engaging moderately fast pace (around 1.15x speed) with crisp pronunciation';
  } else if (speedVal <= 1.35) {
    paceInstruction =
      'fast, energetic, punchy pace (around 1.3x speed) while keeping every Bangla syllable crystal clear';
  } else {
    paceInstruction =
      'rapid, dynamic, high-tempo delivery (around 1.4x+ speed) without slurring any Bangla consonants';
  }

  let flowInstruction = 'Keep phrasing silky-smooth, seamless, and fluid from phrase to phrase with gentle transitions.';
  if (paceFlow === 'unhurried') {
    flowInstruction =
      'Take your time unhurriedly: pause smoothly for a beat at commas (,) and take an unhurried breath pause after every sentence-ending দাঁড়ি (।), never rushing.';
  } else if (paceFlow === 'natural') {
    flowInstruction =
      'Keep phrasing organic, human, and naturally paced with balanced pauses.';
  } else if (paceFlow === 'crisp') {
    flowInstruction =
      'Keep transitions tight, crisp, and punchy with minimal dead air between sentences.';
  }

  const styleParts =
    requestedMode === 'clone'
      ? [
          'Perform with authentic Bangladeshi Bangla pronunciation (প্রমিত বাংলা উচ্চারণ).',
          cloneDirective
            ? `Emulate this exact speaker cadence and delivery style faithfully: ${cloneDirective}.`
            : 'Speak naturally in the exact cloned speaker voice and rhythm.',
          `Use ${energyInstruction}, ${exprInstruction}, and a ${paceInstruction}. ${flowInstruction}`,
        ]
      : [
          'Perform with authentic Bangladeshi Bangla pronunciation (প্রমিত বাংলা উচ্চারণ).',
          emotion.prompt,
          `Use ${energyInstruction}, ${exprInstruction}, and a ${paceInstruction}. ${flowInstruction}`,
        ];

  // Custom designed or replicated voices (voice_* / voicekey_*) require gemini-3.8-flash-tts
  const ttsModel = isCustomVoiceId ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';

  try {
    const interaction = await clients.audioClient.interactions.create({
      model: ttsModel,
      input: [
        {
          type: 'text',
          text: script,
          annotations: [
            {
              type: 'speech_metadata',
              style: styleParts.join(' '),
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            voice: voiceName,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return res.status(502).json({
        error: 'অডিও ডেটা পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
      });
    }

    return res.status(200).json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    });
  } catch (err) {
    return sendGeminiError(res, err, 'ভয়েস তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
  }
}

// 2. POST /api/ai/polish
export async function handlePolishScript(req: Request, res: Response) {
  const clients = resolveClients(req, res);
  if (!clients) return;

  const script = sanitizeControlText(req.body?.script, MAX_SCRIPT_LENGTH);
  if (!script) {
    return res.status(400).json({ error: 'পলিশ করার জন্য আগে কিছু বাংলা টেক্সট লিখুন।' });
  }

  const emotionId =
    typeof req.body?.emotionId === 'string' && EMOTION_PROMPTS[req.body.emotionId]
      ? req.body.emotionId
      : 'auto';
  const emotionLabel = EMOTION_PROMPTS[emotionId].label;

  try {
    const interaction = await clients.textClient.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: `Polish and format the following Bangla voiceover script for maximum naturalness in a "${emotionLabel}" style. Add natural Bangla punctuation (কমা, দাঁড়ি, ড্যাশ, বিস্ময়চিহ্ন) so a Text-to-Speech voice reads it with captivating rhythm and emotion. Return ONLY the polished Bangla script without any extra commentary:\n\n${script}`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const improved = interaction.output_text?.trim();
    if (!improved) {
      return res.status(502).json({ error: 'পলিশ করা স্ক্রিপ্ট পাওয়া যায়নি।' });
    }

    return res.status(200).json({ script: improved });
  } catch (err) {
    return sendGeminiError(res, err, 'স্ক্রিপ্ট পলিশ করতে সমস্যা হয়েছে।');
  }
}

// 3. POST /api/ai/analyze-voice (Analyze reference audio + create custom designed voice via /v1beta/voices)
export async function handleAnalyzeVoice(req: Request, res: Response) {
  const clients = resolveClients(req, res);
  if (!clients) return;

  const cleanBase64 = validateAudioBase64(req.body?.audioBase64);
  if (!cleanBase64) {
    return res.status(400).json({
      error: 'অডিও ফাইলটি খালি বা অনেক বড় (সর্বোচ্চ ৬ এমবি অডিও দিন)।',
    });
  }

  const safeMime = normalizeAudioMime(req.body?.mimeType);
  const previousVoiceId =
    typeof req.body?.previousVoiceId === 'string' ? req.body.previousVoiceId.trim() : '';

  try {
    const interaction = await clients.textClient.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: [
        {
          type: 'audio',
          data: cleanBase64,
          mime_type: safeMime,
        },
        {
          type: 'text',
          text: `Listen closely to the speaker's actual physical voice in this audio clip (do NOT name any real person or celebrity). Analyze their perceived age range, gender, pitch register (deep bass, baritone, tenor, alto, soprano), vocal resonance (chest, warm, bright, nasal, booming), texture (smooth, crisp, gravelly, raspy, husky, breathy), regional South Asian accent traits, speaking rhythm, pause style, and authority/warmth.
Return ONLY a valid JSON object:
- "gender": "Male" or "Female"
- "recommendedVoice": closest fallback preset from ["Aoede", "Kore", "Leda", "Charon", "Puck", "Fenrir", "Orus", "Zephyr"]
- "speed": number between 0.75 and 1.35
- "pitch": integer between -4 and 4
- "energy": integer between 20 and 95
- "expressiveness": integer between 30 and 95
- "voiceDesignPrompt": A rich, concrete 2-sentence English acoustic voice-design description (age, gender, pitch register, resonance, vocal texture, accent, baseline cadence) with NO real names or copyrighted personas, suitable for synthesizing a brand-new matching voice.
- "styleDirective": A concise 1-sentence English delivery directive describing speaking cadence, pauses, emphasis, and emotional tone.`,
        },
      ],
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            gender: { type: 'string', enum: ['Male', 'Female'] },
            recommendedVoice: {
              type: 'string',
              enum: [...ALLOWED_VOICES],
            },
            speed: { type: 'number' },
            pitch: { type: 'integer' },
            energy: { type: 'integer' },
            expressiveness: { type: 'integer' },
            voiceDesignPrompt: { type: 'string' },
            styleDirective: { type: 'string' },
          },
          required: [
            'gender',
            'recommendedVoice',
            'speed',
            'pitch',
            'energy',
            'expressiveness',
            'voiceDesignPrompt',
            'styleDirective',
          ],
        },
      },
      store: false,
    });

    const rawJsonText = interaction.output_text?.trim();
    if (!rawJsonText) {
      return res.status(502).json({ error: 'ভয়েস বিশ্লেষণের ফলাফল পাওয়া যায়নি।' });
    }

    const cleanedJson = rawJsonText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(cleanedJson) as Record<string, unknown>;
    } catch {
      return res.status(502).json({
        error: 'অডিও বিশ্লেষণের ডেটা সঠিক ফরম্যাটে আসেনি। অনুগ্রহ করে পরিষ্কার ৫-১০ সেকেন্ডের অডিও দিয়ে আবার চেষ্টা করুন।',
      });
    }

    const recVoice =
      typeof parsed.recommendedVoice === 'string' &&
      (ALLOWED_VOICES as readonly string[]).includes(parsed.recommendedVoice)
        ? parsed.recommendedVoice
        : 'Aoede';

    const voiceDesignPrompt = sanitizeControlText(parsed.voiceDesignPrompt, 500);
    const styleDirective = sanitizeControlText(parsed.styleDirective, MAX_STYLE_DIRECTIVE_LENGTH);

    // Best-effort cleanup of previous temporary custom voice to stay well under project voice quota
    if (STORED_VOICE_ID_RE.test(previousVoiceId)) {
      void fetchVoicesApi(clients.apiKeyValue, 'DELETE', `/${previousVoiceId}`, undefined, 10_000).catch(
        () => {}
      );
    }

    // Create a genuine custom Voice Design voice on Gemini Voices API (instead of stock preset!)
    let customVoiceId: string | null = null;
    let cloneType: 'designed' | 'style-fallback' = 'style-fallback';
    let notice = '';

    if (voiceDesignPrompt) {
      try {
        const voiceRes = await fetchVoicesApi(
          clients.apiKeyValue,
          'POST',
          '',
          {
            store: true,
            voice: {
              model: 'gemini-3.8-flash-tts',
              type: 'prompted',
              display_name: `RiRx Custom ${Date.now()}`,
              prompted: {
                input: voiceDesignPrompt,
              },
            },
          },
          55_000
        );

        const createdId =
          typeof voiceRes.data?.id === 'string' ? voiceRes.data.id.trim() : '';
        if (voiceRes.ok && CUSTOM_VOICE_ID_RE.test(createdId)) {
          customVoiceId = createdId;
          cloneType = 'designed';
        } else {
          console.error('[Voices API Design Fallback]', {
            status: voiceRes.status,
            msg: String((voiceRes.data?.error as { message?: string } | undefined)?.message || '').slice(0, 160),
          });
          notice =
            voiceRes.status === 403 || voiceRes.status === 429
              ? 'কাস্টম ভয়েস API লিমিট বা পারমিশনের কারণে নিকটতম স্টাইল-ম্যাচ ভয়েস ব্যবহার করা হচ্ছে।'
              : 'কাস্টম ভয়েস তৈরি করা যায়নি, তাই নিকটতম প্রিসেট স্টাইল ম্যাচ ব্যবহার করা হচ্ছে।';
        }
      } catch {
        notice = 'কাস্টম ভয়েস সার্ভার ধীর থাকায় নিকটতম প্রিসেট স্টাইল ম্যাচ ব্যবহার করা হচ্ছে।';
      }
    }

    return res.status(200).json({
      gender: parsed.gender === 'Male' ? 'Male' : 'Female',
      recommendedVoice: recVoice,
      customVoiceId,
      cloneType,
      speed: Number(clamp(Number(parsed.speed), 0.75, 1.35, 1.0).toFixed(2)),
      pitch: Math.round(clamp(Number(parsed.pitch), -4, 4, 0)),
      energy: Math.round(clamp(Number(parsed.energy), 20, 95, 55)),
      expressiveness: Math.round(clamp(Number(parsed.expressiveness), 30, 95, 75)),
      voiceDesignPrompt,
      styleDirective,
      notice,
    });
  } catch (err) {
    return sendGeminiError(res, err, 'অডিও বিশ্লেষণ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
  }
}

// 3b. POST /api/ai/replicate-voice (True 1:1 Voice Replication via Gemini Voices API with consent audio)
export async function handleReplicateVoice(req: Request, res: Response) {
  const apiKeyValue = resolveApiKeyValue(req, res);
  if (!apiKeyValue) return;

  const sourceBase64 = validateAudioBase64(req.body?.sourceAudioBase64);
  const consentBase64 = validateAudioBase64(req.body?.consentAudioBase64);
  if (!sourceBase64) {
    return res.status(400).json({ error: 'অনুগ্রহ করে প্রথমে রেফারেন্স অডিও (১০–৩০ সেকেন্ড) দিন।' });
  }
  if (!consentBase64) {
    return res.status(400).json({
      error: 'আসল ভয়েস ক্লোন করতে একই ব্যক্তির কণ্ঠে সম্মতি (Consent) রেকর্ডিং দেওয়া আবশ্যক।',
    });
  }

  const sourceMime = normalizeAudioMime(req.body?.sourceMimeType);
  const consentMime = normalizeAudioMime(req.body?.consentMimeType);
  const displayName = sanitizeControlText(req.body?.displayName, 60) || `RiRx Clone ${Date.now()}`;

  try {
    // Prefer stateless (store: false) returning encrypted voicekey_* for user privacy
    let voiceRes = await fetchVoicesApi(
      apiKeyValue,
      'POST',
      '',
      {
        store: false,
        voice: {
          model: 'gemini-3.8-flash-tts',
          type: 'replicated',
          display_name: displayName,
          replicated: {
            source_audio: { mime_type: sourceMime, data: sourceBase64 },
            consent_audio: { mime_type: consentMime, data: consentBase64 },
          },
        },
      },
      60_000
    );

    const errMsgRaw = String(
      (voiceRes.data?.error as { message?: string } | undefined)?.message || voiceRes.rawText || ''
    );

    // If stateless replication requires store=true on this API revision, retry once with store=true
    if (!voiceRes.ok && voiceRes.status === 400 && errMsgRaw.toLowerCase().includes('store=true')) {
      voiceRes = await fetchVoicesApi(
        apiKeyValue,
        'POST',
        '',
        {
          store: true,
          voice: {
            model: 'gemini-3.8-flash-tts',
            type: 'replicated',
            display_name: displayName,
            replicated: {
              source_audio: { mime_type: sourceMime, data: sourceBase64 },
              consent_audio: { mime_type: consentMime, data: consentBase64 },
            },
          },
        },
        60_000
      );
    }

    if (!voiceRes.ok) {
      const msgLower = String(
        (voiceRes.data?.error as { message?: string } | undefined)?.message || voiceRes.rawText || ''
      ).toLowerCase();
      console.error('[Voices API Replicate Error]', {
        status: voiceRes.status,
        msg: msgLower.slice(0, 200),
      });

      if (voiceRes.status === 401 || voiceRes.status === 403) {
        return res.status(voiceRes.status).json({
          error:
            'আসল ভয়েস ক্লোন (Replication) করতে Google AI Studio-এর Paid Tier (Tier 1+) Gemini API Key প্রয়োজন।',
        });
      }
      if (voiceRes.status === 429) {
        return res.status(429).json({
          error: 'API কোটা বা ভয়েস লিমিট পূর্ণ হয়ে গেছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
        });
      }
      if (msgLower.includes('consent') || msgLower.includes('mismatch') || msgLower.includes('speaker')) {
        return res.status(400).json({
          error:
            'সম্মতি অডিও (Consent) যাচাই ব্যর্থ হয়েছে। রেফারেন্স ও সম্মতি—দুটি রেকর্ডিংই একই ব্যক্তির কণ্ঠে স্পষ্টভাবে দিয়ে আবার চেষ্টা করুন।',
        });
      }
      if (msgLower.includes('synthid') || msgLower.includes('synthetic') || msgLower.includes('watermark')) {
        return res.status(400).json({
          error: 'AI-জেনারেটেড বা ওয়াটারমার্কযুক্ত অডিও ক্লোন করা যায় না। আসল মানুষের রেকর্ডিং দিন।',
        });
      }
      return res.status(400).json({
        error:
          'ভয়েস রেপ্লিকেশন ব্যর্থ হয়েছে। পরিষ্কার ১০–৩০ সেকেন্ডের আসল মানুষের অডিও এবং একই ব্যক্তির সম্মতি রেকর্ডিং দিয়ে চেষ্টা করুন।',
      });
    }

    const createdId =
      typeof voiceRes.data?.id === 'string'
        ? voiceRes.data.id.trim()
        : typeof voiceRes.data?.voice_key === 'string'
        ? voiceRes.data.voice_key.trim()
        : typeof voiceRes.data?.key === 'string'
        ? voiceRes.data.key.trim()
        : '';

    if (!createdId) {
      return res.status(502).json({ error: 'ক্লোনড ভয়েস আইডি পাওয়া যায়নি। আবার চেষ্টা করুন।' });
    }

    return res.status(200).json({
      customVoiceId: createdId,
      cloneType: 'replicated',
      gender: 'Male',
      recommendedVoice: 'Charon',
      speed: 1.0,
      pitch: 0,
      energy: 60,
      expressiveness: 75,
      voiceDesignPrompt: '',
      styleDirective: 'Preserve the exact replicated speaker vocal identity and natural cadence.',
      notice: '',
    });
  } catch (err) {
    return sendGeminiError(res, err, 'আসল ভয়েস ক্লোন করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
  }
}

// 3c. POST /api/ai/delete-voice (Cleanup temporary custom voice ID)
export async function handleDeleteVoice(req: Request, res: Response) {
  const apiKeyValue = resolveApiKeyValue(req, res);
  if (!apiKeyValue) return;

  const voiceId = typeof req.body?.voiceId === 'string' ? req.body.voiceId.trim() : '';
  if (!STORED_VOICE_ID_RE.test(voiceId)) {
    return res.status(200).json({ deleted: false });
  }

  try {
    const delRes = await fetchVoicesApi(apiKeyValue, 'DELETE', `/${voiceId}`, undefined, 15_000);
    return res.status(200).json({ deleted: delRes.ok });
  } catch {
    return res.status(200).json({ deleted: false });
  }
}

// 4. POST /api/ai/script-from-topic
export async function handleScriptFromTopic(req: Request, res: Response) {
  const clients = resolveClients(req, res);
  if (!clients) return;

  const topic = sanitizeControlText(req.body?.topic, MAX_TOPIC_LENGTH);
  if (!topic || topic.length < 2) {
    return res.status(400).json({ error: 'অনুগ্রহ করে একটি টপিক বা লিঙ্ক লিখুন।' });
  }

  const emotionId =
    typeof req.body?.emotionId === 'string' && EMOTION_PROMPTS[req.body.emotionId]
      ? req.body.emotionId
      : 'auto';
  const emotionLabel = EMOTION_PROMPTS[emotionId].label;

  try {
    const interaction = await clients.textClient.interactions.create({
      model: 'gemini-helium',
      input: `Write a captivating 3-4 sentence Bangla voiceover script about the following topic or URL: "${topic}". Match the tone of "${emotionLabel}". Output ONLY the Bangla script text without any headings or English text.`,
      tools: [{ type: 'google_search' }],
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const script = interaction.output_text?.trim();
    if (!script) {
      return res.status(502).json({ error: 'স্ক্রিপ্ট তৈরি করা যায়নি। আবার চেষ্টা করুন।' });
    }

    const sources: Array<{ url: string; title?: string }> = [];
    const seenUrls = new Set<string>();
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (
                ann.type === 'url_citation' &&
                typeof ann.url === 'string' &&
                /^https?:\/\//i.test(ann.url) &&
                !seenUrls.has(ann.url)
              ) {
                seenUrls.add(ann.url);
                sources.push({
                  url: ann.url,
                  title: typeof ann.title === 'string' ? ann.title : undefined,
                });
              }
            }
          }
        }
      }
    }

    return res.status(200).json({ script, sources });
  } catch (err) {
    return sendGeminiError(res, err, 'টপিক বা লিঙ্ক থেকে স্ক্রিপ্ট তৈরি করতে সমস্যা হয়েছে।');
  }
}

// 5. POST /api/ai/summarize (QuillBot-style AI Text Summarizer)
const MAX_SUMMARIZE_TEXT_LENGTH = 24_000;

export async function handleSummarizeText(req: Request, res: Response) {
  const clients = resolveClients(req, res);
  if (!clients) return;

  const sourceText = sanitizeControlText(req.body?.text, MAX_SUMMARIZE_TEXT_LENGTH);
  if (!sourceText || sourceText.length < 30) {
    return res.status(400).json({
      error: 'সারসংক্ষেপ (Summarize) তৈরি করতে অন্তত ৩০ অক্ষরের টেক্সট দিন।',
    });
  }

  const rawMode = typeof req.body?.mode === 'string' ? req.body.mode.trim().toLowerCase() : 'paragraph';
  const mode = ['paragraph', 'bullets', 'custom'].includes(rawMode) ? rawMode : 'paragraph';

  const lengthLevel = Math.round(clamp(Number(req.body?.length), 1, 4, 2));
  const rawLang =
    typeof req.body?.outputLanguage === 'string' ? req.body.outputLanguage.trim().toLowerCase() : 'auto';
  const outputLanguage = ['auto', 'bn', 'en'].includes(rawLang) ? rawLang : 'auto';

  const rawKeywords = Array.isArray(req.body?.focusKeywords) ? req.body.focusKeywords : [];
  const focusKeywords = rawKeywords
    .filter((k: unknown): k is string => typeof k === 'string')
    .map((k: string) => sanitizeControlText(k, 48))
    .filter(Boolean)
    .slice(0, 8);

  const customInstruction = sanitizeControlText(req.body?.customInstruction, 300);

  const lengthDirectiveMap: Record<number, string> = {
    1: 'Very Short (~15–25% of original length): ultra-concise summary capturing only the single core thesis and 2–3 essential points.',
    2: 'Medium (~35–45% of original length): balanced, clear summary capturing the main argument and 4–5 key supporting points.',
    3: 'Detailed (~55–65% of original length): thorough summary covering all major sections, reasoning, and 6–8 key points.',
    4: 'Comprehensive (~75–85% of original length): in-depth digest preserving important nuances, figures, and 8–10 detailed points.',
  };

  const langDirective =
    outputLanguage === 'bn'
      ? 'Write the entire output (summary, bullets, takeaway, and keywords) in natural, fluent standard Bengali (প্রমিত বাংলা).'
      : outputLanguage === 'en'
      ? 'Write the entire output (summary, bullets, takeaway, and keywords) in clear, natural English.'
      : 'Match the exact primary language of the source text (if the text is in Bengali, respond in natural Bengali; if English, respond in English).';

  const modeDirective =
    mode === 'bullets'
      ? 'Prioritize crystal-clear, self-contained bullet points in the "bullets" array, and also provide a brief connecting prose paragraph in "summary".'
      : mode === 'custom'
      ? `Customize the summary according to this user instruction: "${customInstruction || 'Highlight key takeaways, actionable insights, and important facts clearly.'}".`
      : 'Prioritize a cohesive, well-structured, smoothly flowing prose summary in "summary", and also distill the core facts into "bullets".';

  const keywordDirective =
    focusKeywords.length > 0
      ? `Pay special attention to and prioritize information related to these focus keywords: ${focusKeywords.join(', ')}.`
      : '';

  const prompt = `You are a precision text summarization engine like QuillBot Summarizer. Accurately distill the source text below without inventing facts or adding outside claims.

Target Length: ${lengthDirectiveMap[lengthLevel]}
Language Rule: ${langDirective}
Format Mode: ${modeDirective}
${keywordDirective}

Return ONLY a valid JSON object matching the schema:
- "summary": cohesive prose summary matching the target length
- "bullets": array of crisp key-point sentences (no leading bullet symbols like • or -)
- "keywords": array of 4 to 7 concise key terms/topics extracted from the text
- "takeaway": one crisp single-sentence core takeaway

Source Text:
"""
${sourceText}
"""`;

  try {
    const interaction = await clients.textClient.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            bullets: {
              type: 'array',
              items: { type: 'string' },
            },
            keywords: {
              type: 'array',
              items: { type: 'string' },
            },
            takeaway: { type: 'string' },
          },
          required: ['summary', 'bullets', 'keywords', 'takeaway'],
        },
      },
      store: false,
    });

    const rawJsonText = interaction.output_text?.trim();
    if (!rawJsonText) {
      return res.status(502).json({ error: 'সারসংক্ষেপ পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।' });
    }

    const cleanedJson = rawJsonText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(cleanedJson) as Record<string, unknown>;
    } catch {
      return res.status(200).json({
        summary: rawJsonText,
        bullets: [],
        keywords: [],
        takeaway: '',
      });
    }

    const summary = typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
    const bullets = Array.isArray(parsed.bullets)
      ? parsed.bullets
          .filter((b): b is string => typeof b === 'string')
          .map((b) => b.replace(/^[•\-*]\s*/, '').trim())
          .filter(Boolean)
      : [];
    const keywords = Array.isArray(parsed.keywords)
      ? parsed.keywords
          .filter((k): k is string => typeof k === 'string')
          .map((k) => k.trim())
          .filter(Boolean)
          .slice(0, 8)
      : [];
    const takeaway = typeof parsed.takeaway === 'string' ? parsed.takeaway.trim() : '';

    return res.status(200).json({
      summary: summary || bullets.join(' '),
      bullets,
      keywords,
      takeaway,
    });
  } catch (err) {
    return sendGeminiError(res, err, 'টেক্সট সামারাইজ করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
  }
}

// 6. POST /api/ai/paraphrase (QuillBot-style 8-Mode Paraphraser)
const MAX_REWRITE_TEXT_LENGTH = 15_000;

const PARAPHRASE_MODE_PROMPTS: Record<string, string> = {
  standard:
    'Rewrite the text in a balanced, clear, and natural way. Replace wording and sentence structures cleanly while preserving 100% of the original meaning, tone, and facts.',
  fluency:
    'Polish grammar, fix awkward phrasing, and smooth out transitions so the text reads effortlessly and naturally while keeping changes minimal-to-moderate and preserving the core voice.',
  humanize:
    'Transform stiff or AI-sounding text into authentic, natural human writing. Eliminate repetitive AI transition words (like "Moreover", "Furthermore", "Delve", "Tapestry", "It is worth noting") and rigid symmetry; vary sentence lengths (burstiness) and use natural phrasing.',
  formal:
    'Elevate the text into polished, respectful, formal professional prose. Remove slang, casual contractions, and colloquialisms while keeping meaning exact.',
  academic:
    'Rewrite in an objective, scholarly, publication-ready academic register with precise terminology, formal analytical connectors, and zero casual filler.',
  simple:
    'Simplify complex jargon, dense clauses, and convoluted phrasing into plain, crystal-clear, everyday language that anyone can understand easily.',
  shorten:
    'Condense the text by eliminating redundancy, wordiness, and filler phrases—delivering the exact same core meaning in roughly 35% to 50% fewer words.',
  creative:
    'Reimagine the text with vivid expression, engaging rhythm, fresh word choices, and natural flair while keeping all underlying facts intact.',
};

export async function handleParaphraseText(req: Request, res: Response) {
  const clients = resolveClients(req, res, 'en');
  if (!clients) return;

  const sourceText = sanitizeControlText(req.body?.text, MAX_REWRITE_TEXT_LENGTH);
  if (!sourceText || sourceText.length < 10) {
    return res.status(400).json({
      error: 'Please enter at least 10 characters to paraphrase.',
    });
  }

  const rawMode =
    typeof req.body?.mode === 'string' ? req.body.mode.trim().toLowerCase() : 'standard';
  const mode = PARAPHRASE_MODE_PROMPTS[rawMode] ? rawMode : 'standard';
  const synonymLevel = Math.round(clamp(Number(req.body?.synonymLevel), 1, 3, 2));
  const rawLang =
    typeof req.body?.outputLanguage === 'string' ? req.body.outputLanguage.trim().toLowerCase() : 'auto';
  const outputLanguage = ['auto', 'bn', 'en'].includes(rawLang) ? rawLang : 'auto';

  const freezeWords = Array.isArray(req.body?.freezeWords)
    ? req.body.freezeWords
        .filter((w: unknown): w is string => typeof w === 'string')
        .map((w: string) => sanitizeControlText(w, 60))
        .filter(Boolean)
        .slice(0, 15)
    : [];

  const synonymDirective =
    synonymLevel === 1
      ? 'Synonym Intensity (Low / Conservative): Keep most original vocabulary; adjust phrasing lightly and preserve sentence anchors.'
      : synonymLevel === 3
      ? 'Synonym Intensity (High / Deep Rewording): Maximize fresh synonyms, invert clause structures creatively, and substantially rephrase sentences while keeping facts identical.'
      : 'Synonym Intensity (Balanced): Use a natural mix of fresh synonyms and restructured clauses for fluent, non-repetitive output.';

  const langDirective =
    outputLanguage === 'bn'
      ? 'Output Language: Write the paraphrased result in natural, idiomatic standard Bengali (প্রমিত বাংলা).'
      : outputLanguage === 'en'
      ? 'Output Language: Write the paraphrased result in natural, fluent English.'
      : 'Output Language: Strictly match the exact language of the source text (if Bengali, output Bengali; if English, output English).';

  const freezeDirective =
    freezeWords.length > 0
      ? `Frozen Terms (CRITICAL): Keep these exact words/phrases completely unchanged and verbatim wherever appropriate: ${freezeWords.join(', ')}.`
      : '';

  const prompt = `You are a precision paraphrasing engine like QuillBot Paraphraser. Rewrite the source text below according to the exact mode and settings without adding invented facts or dropping important meaning.

Mode (${mode.toUpperCase()}): ${PARAPHRASE_MODE_PROMPTS[mode]}
${synonymDirective}
${langDirective}
${freezeDirective}
Preserve paragraph breaks cleanly where appropriate.

Return ONLY a valid JSON object matching the schema:
- "output": the complete paraphrased text
- "notes": 2 short concise notes (in the output language) describing the key stylistic improvements made

Source Text:
"""
${sourceText}
"""`;

  try {
    const interaction = await clients.textClient.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            output: { type: 'string' },
            notes: { type: 'array', items: { type: 'string' } },
          },
          required: ['output', 'notes'],
        },
      },
      store: false,
    });

    const rawJsonText = interaction.output_text?.trim();
    if (!rawJsonText) {
      return res.status(502).json({ error: 'No paraphrased output was returned. Please try again.' });
    }

    const cleanedJson = rawJsonText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(cleanedJson) as Record<string, unknown>;
    } catch {
      return res.status(200).json({ output: rawJsonText, notes: [] });
    }

    const output = typeof parsed.output === 'string' ? parsed.output.trim() : '';
    const notes = Array.isArray(parsed.notes)
      ? parsed.notes
          .filter((n): n is string => typeof n === 'string')
          .map((n) => n.trim())
          .filter(Boolean)
          .slice(0, 4)
      : [];

    if (!output) {
      return res.status(502).json({ error: 'Failed to generate paraphrased text. Please try again.' });
    }

    return res.status(200).json({ output, notes });
  } catch (err) {
    return sendGeminiError(res, err, 'Failed to paraphrase text. Please try again.', 'en');
  }
}

// 7. POST /api/ai/humanize (4-Mode AI Humanizer: Standard, Academic, Professional, Casual)
const HUMANIZE_MODE_PROMPTS: Record<string, string> = {
  standard:
    'Standard Humanize: Rewrite into natural, authentic human prose with balanced clarity, organic rhythm, varied sentence lengths, and everyday readability suitable for blogs, articles, and general writing.',
  academic:
    'Academic Humanize: Rewrite so it reads like an authentic human researcher or university scholar—clear critical reasoning, natural varied syntax, precise academic tone without stiff textbook-bot phrasing or AI buzzwords.',
  professional:
    'Professional Humanize: Rewrite into confident, warm, direct workplace communication written by an experienced human specialist—crisp executive clarity, natural persuasion, and zero corporate AI clichés.',
  casual:
    'Casual Humanize: Rewrite into relaxed, friendly, genuine everyday human voice—natural contractions where fitting, conversational flow, relatable phrasing, and effortless warmth.',
};

export async function handleHumanizeText(req: Request, res: Response) {
  const clients = resolveClients(req, res, 'en');
  if (!clients) return;

  const sourceText = sanitizeControlText(req.body?.text, MAX_REWRITE_TEXT_LENGTH);
  if (!sourceText || sourceText.length < 15) {
    return res.status(400).json({
      error: 'Please enter at least 15 characters to humanize.',
    });
  }

  const rawMode =
    typeof req.body?.mode === 'string' ? req.body.mode.trim().toLowerCase() : 'standard';
  const mode = HUMANIZE_MODE_PROMPTS[rawMode] ? rawMode : 'standard';
  const intensity = Math.round(clamp(Number(req.body?.intensity), 1, 3, 2));
  const rawLang =
    typeof req.body?.outputLanguage === 'string' ? req.body.outputLanguage.trim().toLowerCase() : 'auto';
  const outputLanguage = ['auto', 'bn', 'en'].includes(rawLang) ? rawLang : 'auto';

  const freezeWords = Array.isArray(req.body?.freezeWords)
    ? req.body.freezeWords
        .filter((w: unknown): w is string => typeof w === 'string')
        .map((w: string) => sanitizeControlText(w, 60))
        .filter(Boolean)
        .slice(0, 15)
    : [];

  const intensityDirective =
    intensity === 1
      ? 'Humanization Depth (Light): Smooth out obvious robotic phrases while keeping the original sentence sequence fairly close.'
      : intensity === 3
      ? 'Humanization Depth (Deep): Thoroughly reconstruct sentence cadence, vary openings, inject high burstiness (mix short punchy sentences with medium ones), and completely replace any formulaic AI structure while keeping 100% of facts accurate.'
      : 'Humanization Depth (Balanced): Naturally reshape robotic cadence, break uniform sentence lengths, and replace stock AI phrasing with genuine human flow.';

  const langDirective =
    outputLanguage === 'bn'
      ? 'Output Language: Write in natural, authentic native Bengali (সহজ ও স্বাভাবিক বাংলা), avoiding stiff literal translation style or robotic connectors like "অধিকন্তু" / "পরিশেষে বলা যায়".'
      : outputLanguage === 'en'
      ? 'Output Language: Write in natural, authentic English.'
      : 'Output Language: Strictly match the source text language (Bengali -> authentic native Bengali; English -> authentic English).';

  const freezeDirective =
    freezeWords.length > 0
      ? `Frozen Terms (MUST preserve verbatim): ${freezeWords.join(', ')}.`
      : '';

  const prompt = `You are an expert AI-to-Human Writing Editor like QuillBot AI Humanizer. Your job is to transform robotic, formulaic, or AI-generated text into 100% authentic human writing while keeping every fact, claim, and detail accurate.

Rules to Eliminate AI Patterns:
1. Remove overused AI clichés & buzzwords (e.g., "delve", "tapestry", "underscore", "testament", "pivotal", "in conclusion", "moreover/furthermore" chains, "not only X but also Y" repetition, "এটি উল্লেখযোগ্য যে", "বর্তমান আধুনিক যুগে").
2. Vary sentence length and rhythm (high burstiness: blend brief, direct sentences with medium explanatory ones).
3. Use natural transitions a real human writer uses instead of rigid numbered/mechanical signposting.
4. Preserve original meaning, numbers, names, and paragraph structure cleanly.

Target Tone (${mode.toUpperCase()}): ${HUMANIZE_MODE_PROMPTS[mode]}
${intensityDirective}
${langDirective}
${freezeDirective}

Return ONLY a valid JSON object matching the schema:
- "output": the complete humanized text
- "fixes": 2 to 3 brief notes (in the output language) listing specific AI-sounding patterns removed or improved

Source Text:
"""
${sourceText}
"""`;

  try {
    const interaction = await clients.textClient.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            output: { type: 'string' },
            fixes: { type: 'array', items: { type: 'string' } },
          },
          required: ['output', 'fixes'],
        },
      },
      store: false,
    });

    const rawJsonText = interaction.output_text?.trim();
    if (!rawJsonText) {
      return res.status(502).json({ error: 'No humanized output was returned. Please try again.' });
    }

    const cleanedJson = rawJsonText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(cleanedJson) as Record<string, unknown>;
    } catch {
      return res.status(200).json({ output: rawJsonText, fixes: [] });
    }

    const output = typeof parsed.output === 'string' ? parsed.output.trim() : '';
    const fixes = Array.isArray(parsed.fixes)
      ? parsed.fixes
          .filter((f): f is string => typeof f === 'string')
          .map((f) => f.trim())
          .filter(Boolean)
          .slice(0, 4)
      : [];

    if (!output) {
      return res.status(502).json({ error: 'Failed to humanize text. Please try again.' });
    }

    return res.status(200).json({ output, fixes });
  } catch (err) {
    return sendGeminiError(res, err, 'Failed to humanize text. Please try again.', 'en');
  }
}

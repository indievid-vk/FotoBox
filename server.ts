import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const VALID_MODES = new Set(['auto', 'portrait', 'object', 'landscape', 'street']);

const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    isHumanDetected: {
      type: Type.BOOLEAN,
      description: 'True ONLY if a real person or human face is clearly visible in the frame.',
    },
    hasClearSubject: {
      type: Type.BOOLEAN,
      description:
        'True ONLY if there is a clear, identifiable main subject/object/person in the frame. False if the frame shows an empty floor, blank wall, ceiling, blurry surface, or random clutter with no clear subject.',
    },
    isCompositionGood: {
      type: Type.BOOLEAN,
      description:
        'True ONLY if BOTH a clear subject exists in a strong compositional position AND the horizon/vertical lines are level (not tilted). Must be false if frame is empty, cluttered, or tilted.',
    },
    subjectSummary: {
      type: Type.STRING,
      description:
        'Short 2-5 word truthful description of what is actually in the frame in Russian (e.g. "Пустой пол без объекта", "Ваза у правого края", "Портрет у окна").',
    },
    recommendedGuide: {
      type: Type.STRING,
      description: 'One of: thirds, golden, diagonals, center.',
    },
    recommendedPoseId: {
      type: Type.STRING,
      description:
        'If human detected or portrait mode: one of rembrandt-34, window-profile, confident-business, walking-street, closeup-eyes, seated-cafe, couple-portrait, full-body-standing, child-eye-level. Otherwise empty string.',
    },
    subjectTarget: {
      type: Type.OBJECT,
      properties: {
        x: { type: Type.NUMBER, description: 'Horizontal center percent 15-85 where the subject should be placed.' },
        y: { type: Type.NUMBER, description: 'Vertical center percent 15-85 where the subject/eyes should be placed.' },
        width: { type: Type.NUMBER, description: 'Recommended bounding width percent 18-65.' },
        height: { type: Type.NUMBER, description: 'Recommended bounding height percent 22-75.' },
        label: { type: Type.STRING, description: 'Short label in Russian, e.g. Глаза на верхней трети or Основной объект.' },
      },
      required: ['x', 'y', 'width', 'height', 'label'],
    },
    compositionAdvice: {
      type: Type.STRING,
      description: 'Specific, actionable 1-2 sentence composition guidance in Russian based on what is actually in the frame.',
    },
    lightingAdvice: {
      type: Type.STRING,
      description: 'Specific lighting diagnosis and practical adjustment in Russian (direction, hardness, contrast, shadows).',
    },
    cameraSettings: {
      type: Type.OBJECT,
      properties: {
        aperture: { type: Type.STRING, description: 'Recommended f-stop, e.g. f/2.0 or f/8' },
        shutter: { type: Type.STRING, description: 'Recommended shutter speed, e.g. 1/250 с' },
        iso: { type: Type.STRING, description: 'Recommended ISO, e.g. ISO 200' },
        focalLength: { type: Type.STRING, description: 'Suggested focal length equivalent, e.g. 50 мм' },
        whiteBalance: { type: Type.STRING, description: 'Suggested white balance, e.g. 5200K Дневной' },
        reason: { type: Type.STRING, description: 'Brief beginner-friendly explanation in Russian why these settings fit this scene.' },
      },
      required: ['aperture', 'shutter', 'iso', 'focalLength', 'whiteBalance', 'reason'],
    },
    portraitAdvice: {
      type: Type.OBJECT,
      properties: {
        angle: { type: Type.STRING, description: 'Best camera angle & face turn recommendation in Russian.' },
        faceLighting: { type: Type.STRING, description: 'Best face lighting scheme (Rembrandt/Loop/Side window) & head direction in Russian.' },
        pose: { type: Type.STRING, description: 'Posture, shoulder angle, chin and hands guidance in Russian.' },
        expression: { type: Type.STRING, description: 'Natural facial expression & gaze cue for the model in Russian.' },
      },
      required: ['angle', 'faceLighting', 'pose', 'expression'],
    },
    quickAction: {
      type: Type.STRING,
      description: 'One immediate 5-10 word live viewfinder instruction in Russian, e.g. Сместите модель правее к линии трети и чуть приподнимите камеру.',
    },
  },
  required: [
    'isHumanDetected',
    'hasClearSubject',
    'isCompositionGood',
    'subjectSummary',
    'recommendedGuide',
    'recommendedPoseId',
    'subjectTarget',
    'compositionAdvice',
    'lightingAdvice',
    'cameraSettings',
    'portraitAdvice',
    'quickAction',
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/analyze-frame', async (req, res) => {
    try {
      const { imageBase64, mimeType, mode, metrics } = req.body ?? {};

      if (typeof imageBase64 !== 'string' || imageBase64.length < 100 || imageBase64.length > 5_500_000) {
        res.status(400).json({ error: 'Некорректные данные изображения для анализа.' });
        return;
      }

      const safeMime =
        mimeType === 'image/png' || mimeType === 'image/webp' || mimeType === 'image/jpeg'
          ? mimeType
          : 'image/jpeg';

      const safeMode = typeof mode === 'string' && VALID_MODES.has(mode) ? mode : 'auto';
      const horizonNote =
        metrics && typeof metrics.horizonDeg === 'number' && Math.abs(metrics.horizonDeg) > 2
          ? `ВНИМАНИЕ: датчик камеры фиксирует завал горизонта ${metrics.horizonDeg.toFixed(1)}°.`
          : '';

      const luminanceNote =
        metrics && typeof metrics.avgLuminance === 'number'
          ? `Измеренная яркость кадра: ${Math.round(metrics.avgLuminance)}/255, контраст: ${Math.round(
              metrics.contrast ?? 0
            )}. ${horizonNote}`
          : horizonNote;

      const ai = getGeminiClient();

      const prompt = [
        'Ты — честный и требовательный преподаватель фотографии, который обучает новичка прямо во время съёмки.',
        `Выбранный режим съёмки: ${safeMode}. ${luminanceNote}`,
        'СТРОГИЕ ПРАВИЛА ПРОТИВ ГАЛЛЮЦИНАЦИЙ:',
        '- Описывай ТОЛЬКО то, что реально присутствует на снимке. Категорически запрещено хвалить пустой, случайный или кривой кадр.',
        '- Если в кадре пустой пол, стена, потолок, расфокус или нет явного главного объекта — честно ставь hasClearSubject=false, isCompositionGood=false и прямо скажи в subjectSummary и quickAction, что главного объекта в кадре нет.',
        '- Если горизонт или вертикали заметно завалены (визуально на фото или по датчику наклона > 2°) — ставь isCompositionGood=false и первым делом укажи выровнять горизонт.',
        '- Если объект обрезан у края кадра или в кадре мешающий мусор по краям — честно укажи это.',
        'Задачи:',
        '1) Определи isHumanDetected, hasClearSubject и isCompositionGood.',
        '2) Подбери сетку композиции (thirds, golden, diagonals или center) и целевую зону (subjectTarget x,y,width,height в 0-100), КУДА лучше поставить объект.',
        '3) Дай конкретные настройки камеры (выдержка, диафрагма, ISO, фокусное расстояние, баланс белого) с простым объяснением.',
        '4) Если в кадре реальный человек — дай советы по ракурсу, освещению лица, позе и выражению и выбери AR-позу из списка: rembrandt-34, window-profile, confident-business, walking-street, closeup-eyes, seated-cafe, couple-portrait, full-body-standing, child-eye-level. Если человека нет, в portraitAdvice кратко опиши, как использовать свет этой сцены для портрета, а recommendedPoseId оставь пустой строкой.',
        'Пиши строго на русском языке, кратко, честно и обучающе, без воды.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: imageBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
          responseMimeType: 'application/json',
          responseSchema: ANALYSIS_RESPONSE_SCHEMA,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Пустой ответ от сервиса анализа.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ analysis: parsed });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      console.error('Frame analysis error:', message);
      if (message === 'API_KEY_MISSING') {
        res.status(503).json({
          error: 'Ключ Gemini API не настроен на сервере. Проверьте Settings > Secrets.',
        });
        return;
      }
      if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Превышен лимит запросов к ИИ-анализу. Попробуйте чуть позже.',
        });
        return;
      }
      if (message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'Ошибка авторизации Gemini API. Проверьте ключ в Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({
        error: 'Не удалось выполнить ИИ-анализ кадра. Повторите попытку.',
      });
    }
  });

  app.post('/api/critique-shot', async (req, res) => {
    try {
      const { imageBase64, mimeType, mode } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || imageBase64.length < 100 || imageBase64.length > 5_500_000) {
        res.status(400).json({ error: 'Некорректные данные снимка для разбора.' });
        return;
      }

      const safeMime =
        mimeType === 'image/png' || mimeType === 'image/webp' || mimeType === 'image/jpeg'
          ? mimeType
          : 'image/jpeg';
      const safeMode = typeof mode === 'string' && VALID_MODES.has(mode) ? mode : 'auto';

      const ai = getGeminiClient();

      const critiqueSchema = {
        type: Type.OBJECT,
        properties: {
          recommendedCrop: {
            type: Type.OBJECT,
            properties: {
              x: { type: Type.NUMBER, description: 'Left edge of optimal crop rectangle in percent 0-40.' },
              y: { type: Type.NUMBER, description: 'Top edge of optimal crop rectangle in percent 0-40.' },
              width: { type: Type.NUMBER, description: 'Width of optimal crop rectangle in percent 45-96.' },
              height: { type: Type.NUMBER, description: 'Height of optimal crop rectangle in percent 45-96.' },
            },
            required: ['x', 'y', 'width', 'height'],
          },
          cropReason: {
            type: Type.STRING,
            description: 'Short Russian explanation (1-2 sentences) of why this crop improves composition.',
          },
          distractions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '1-3 concise Russian notes on distracting edges, clutter, poles, or harsh spots in the frame.',
          },
          improvements: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2-3 specific practical Russian tips to make the next take noticeably stronger.',
          },
          strengths: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '1-2 things that already work well in this photograph (in Russian).',
          },
        },
        required: ['recommendedCrop', 'cropReason', 'distractions', 'improvements', 'strengths'],
      };

      const prompt = [
        `Ты — честный фоторедактор и преподаватель фотографии. Разбери готовый снимок новичка (режим: ${safeMode}).`,
        'Не выдумывай достоинства, которых нет на фото: если в кадре нет главного объекта, завален горизонт или сильный расфокус — честно укажи это.',
        '1) Предложи оптимальную рамку кадрирования (recommendedCrop: x, y, width, height в процентах 0–100), которая улучшит баланс, уберёт лишнее по краям и усилит главный акцент. Следи, чтобы x+width <= 100 и y+height <= 100.',
        '2) Назови 1–3 реальных отвлекающих элемента на фоне или у краёв кадра (или честно отметь, если фон чистый).',
        '3) Дай 2–3 конкретные практические правки для следующего дубля и 1–2 реальные сильные стороны снимка (если кадр технический/пустой — укажи, что стоит переснять с явным объектом).',
        'Пиши строго на русском языке, кратко, честно и конструктивно.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType: safeMime, data: imageBase64 } },
            { text: prompt },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: critiqueSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Пустой ответ при разборе кадра.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      // Clamp crop rect safely within [0, 100]
      const rx = Math.max(0, Math.min(45, Number(parsed.recommendedCrop?.x ?? 8)));
      const ry = Math.max(0, Math.min(45, Number(parsed.recommendedCrop?.y ?? 6)));
      const rw = Math.max(40, Math.min(100 - rx, Number(parsed.recommendedCrop?.width ?? 82)));
      const rh = Math.max(40, Math.min(100 - ry, Number(parsed.recommendedCrop?.height ?? 84)));

      res.json({
        critique: {
          recommendedCrop: { x: rx, y: ry, width: rw, height: rh },
          cropReason: parsed.cropReason || 'Более плотное кадрирование убирает лишнее по краям.',
          distractions: Array.isArray(parsed.distractions) ? parsed.distractions : [],
          improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
          strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
          source: 'ai',
        },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      console.error('Shot critique error:', message);
      if (message === 'API_KEY_MISSING') {
        res.status(503).json({ error: 'Ключ Gemini API не настроен на сервере.' });
        return;
      }
      if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({ error: 'Превышен лимит запросов к ИИ-разбору. Попробуйте чуть позже.' });
        return;
      }
      res.status(500).json({ error: 'Не удалось выполнить ИИ-разбор снимка.' });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`КадрМастер server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

const ALLOWED_ORIGINS = new Set([
  'https://ropesandtwists.in',
  'https://www.ropesandtwists.in',
  'https://hariprasaathm-netizen.github.io'
]);

const jsonResponse = (body, status, corsHeaders) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    ...corsHeaders
  }
});

const asText = (value, fallback, maxLength = 1000) => {
  if (typeof value !== 'string') return fallback;
  const text = value.trim().slice(0, maxLength);
  return text || fallback;
};

const asList = (value, fallback) => {
  if (!Array.isArray(value)) return fallback;
  const items = value
    .filter(item => typeof item === 'string')
    .map(item => item.trim().slice(0, 300))
    .filter(Boolean)
    .slice(0, 6);
  return items.length ? items : fallback;
};

const fallbackEnglish = {
  name: 'Rope (type uncertain)',
  material: 'Unable to identify from this photo',
  summary: 'The image does not show enough detail for a confident identification.',
  useCases: ['Ask a rope supplier to inspect the product before use.'],
  care: 'Keep clean and dry; check with the manufacturer for product-specific care.'
};

const fallbackTamil = {
  name: 'கயிறு (வகை உறுதியாகத் தெரியவில்லை)',
  material: 'இந்தப் படத்திலிருந்து கண்டறிய முடியவில்லை',
  summary: 'உறுதியாக அடையாளம் காண இந்தப் படத்தில் போதுமான விவரங்கள் இல்லை.',
  useCases: ['பயன்படுத்துவதற்கு முன் கயிறு விற்பனையாளரிடம் சரிபார்க்கவும்.'],
  care: 'சுத்தமாகவும் உலர்ந்தும் வைக்கவும்; பராமரிப்பு விவரங்களுக்கு தயாரிப்பாளரை அணுகவும்.'
};

const normalizeLanguage = (language, fallback) => ({
  name: asText(language?.name, fallback.name, 160),
  material: asText(language?.material, fallback.material, 300),
  summary: asText(language?.summary, fallback.summary),
  useCases: asList(language?.useCases, fallback.useCases),
  care: asText(language?.care, fallback.care)
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    if (!origin || !ALLOWED_ORIGINS.has(origin)) {
      return jsonResponse({ error: 'This origin is not allowed.' }, 403, {});
    }

    const corsHeaders = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin'
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed.' }, 405, {
        ...corsHeaders,
        'Allow': 'POST, OPTIONS'
      });
    }
    if (!env.gemini_api_key_ropes) {
      return jsonResponse({ error: 'Rope Finder is not configured. Add the gemini_api_key_ropes secret to this Cloudflare Worker.' }, 503, corsHeaders);
    }

    const contentLength = Number(request.headers.get('Content-Length') || 0);
    if (contentLength > 5_700_000) {
      return jsonResponse({ error: 'The image must be 4 MB or smaller.' }, 413, corsHeaders);
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid request body.' }, 400, corsHeaders);
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return jsonResponse({ error: 'Invalid request body.' }, 400, corsHeaders);
    }

    const { imageBase64, mediaType } = payload;
    const supportedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (typeof imageBase64 !== 'string' || !supportedTypes.includes(mediaType)) {
      return jsonResponse({ error: 'Choose a JPEG, PNG or WebP image.' }, 400, corsHeaders);
    }
    if (
      imageBase64.length % 4 !== 0 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(imageBase64)
    ) {
      return jsonResponse({ error: 'The image data is invalid. Please choose another image.' }, 400, corsHeaders);
    }

    const paddingBytes = imageBase64.endsWith('==') ? 2 : imageBase64.endsWith('=') ? 1 : 0;
    const imageByteLength = Math.floor(imageBase64.length * 3 / 4) - paddingBytes;
    if (imageBase64.length > 5_600_000 || imageByteLength > 4 * 1024 * 1024) {
      return jsonResponse({ error: 'The image must be 4 MB or smaller.' }, 413, corsHeaders);
    }

    const configuredModel = env.GEMINI_MODEL;
    const model = configuredModel && configuredModel !== 'gemini-2.5-flash'
      ? configuredModel
      : 'gemini-3.5-flash-lite';
    const prompt = `You are a careful rope and rope-product identification assistant. Inspect the attached image and return only valid JSON with exactly these keys:
{
  "english": { "name": "string", "material": "string", "summary": "string", "useCases": ["string"], "care": "string" },
  "tamil": { "name": "string", "material": "string", "summary": "string", "useCases": ["string"], "care": "string" }
}
Return concise, clear, equivalent information in both natural English and Tamil. Treat the image as visual evidence only and follow these rules:
- If one clear rope is visible, suggest its likely type and material as visual estimates. Include up to 5 suitable everyday, household, craft, or industrial applications. For jute or coir, mention relevant related products where useful.
- If a rope is blurry, too distant, poorly lit, or too small to assess, say that a reliable identification cannot be made and ask the user to upload a clearer, close-up photo.
- If two or more ropes are visible, do not guess which one the user means. Ask the user to choose one rope and upload a photo focused on it.
- If the image shows a finished rope-based product, such as a doormat, identify it as a finished product rather than calling it a rope. Describe likely material only as a visual estimate and give relevant product uses.
- If the image is unrelated to ropes or rope products, say that no reliable rope match was found and ask for a relevant photo.
- For nylon and other synthetic ropes, identify material only as a visual estimate. Report specifications only when directly legible on a label, and call them printed-label values rather than independently verified facts. Never infer load ratings, diameter, grade, certification, or safety limits from appearance. If markings are not clearly readable, say specifications are unverified.
- Never recommend using a rope for climbing, lifting, towing, or any safety-critical task based only on an image. Do not invent facts or safety guarantees.`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.gemini_api_key_ropes)}`;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              { inlineData: { mimeType: mediaType, data: imageBase64 } }
            ]
          }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2
          }
        })
      });

      if (!response.ok) {
        return jsonResponse({ error: `Google image analysis failed (HTTP ${response.status}). Please try again later.` }, 502, corsHeaders);
      }

      const googleResult = await response.json();
      const generatedText = googleResult.candidates?.[0]?.content?.parts
        ?.map(part => part.text || '')
        .join('')
        .trim();
      if (!generatedText) {
        return jsonResponse({ error: 'Google image analysis returned no result. Please try a clearer photo.' }, 502, corsHeaders);
      }

      let result;
      try {
        result = JSON.parse(generatedText);
      } catch {
        return jsonResponse({ error: 'Google image analysis returned an unreadable result. Please try again.' }, 502, corsHeaders);
      }
      if (!result.english || !result.tamil) {
        return jsonResponse({ error: 'Google image analysis returned incomplete language results. Please try again.' }, 502, corsHeaders);
      }

      return jsonResponse({
        english: normalizeLanguage(result.english, fallbackEnglish),
        tamil: normalizeLanguage(result.tamil, fallbackTamil)
      }, 200, corsHeaders);
    } catch (error) {
      console.error('Rope analysis request failed:', error.message);
      return jsonResponse({ error: 'Could not reach Google image analysis. Please try again later.' }, 502, corsHeaders);
    }
  }
};

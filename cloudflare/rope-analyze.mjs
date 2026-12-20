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

const readPercent = value => (
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
    ? value
    : null
);

const asPercent = value => {
  const percent = readPercent(value);
  return percent === null ? null : Math.round(percent / 5) * 5;
};

const asColorBreakdown = value => {
  if (!Array.isArray(value)) return [];
  const colors = value.slice(0, 4).flatMap(item => {
    const color = asText(item?.color, '', 80);
    const percent = readPercent(item?.percent);
    return color && percent !== null ? [{ color, percent }] : [];
  });
  const total = colors.reduce((sum, item) => sum + item.percent, 0);
  if (!colors.length || total < 85 || total > 115) return [];

  const exactUnits = colors.map(item => item.percent / total * 20);
  const units = exactUnits.map(Math.floor);
  const remainingUnits = 20 - units.reduce((sum, item) => sum + item, 0);
  const remainderOrder = exactUnits
    .map((share, index) => ({ index, fraction: share - units[index] }))
    .sort((left, right) => right.fraction - left.fraction);
  for (let index = 0; index < remainingUnits; index += 1) {
    units[remainderOrder[index].index] += 1;
  }

  return colors.flatMap((item, index) => (
    units[index] ? [{ color: item.color, percent: units[index] * 5 }] : []
  ));
};

const asConfidence = value => (
  ['low', 'medium', 'high'].includes(value) ? value : 'low'
);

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

const fallbackCarpetEnglish = {
  itemType: 'Carpet or mat (uncertain)',
  likelyMaterial: 'Unable to estimate from this photo',
  visibleCondition: 'The image does not show enough detail to assess condition.',
  visibleSigns: ['Upload a clear, well-lit photo of one item.'],
  careSuggestions: ['Follow the care label or ask a carpet-care professional.'],
  nextStep: 'A photo cannot establish the item’s age or remaining lifespan.',
  hygieneNote: 'A photo cannot confirm mold, bacteria, allergens, or infection.',
  visibleSoilingPercent: null,
  colorBreakdown: [],
  estimateConfidence: 'low'
};

const fallbackCarpetTamil = {
  itemType: 'கம்பளம் அல்லது விரிப்பு (உறுதியில்லை)',
  likelyMaterial: 'இந்தப் படத்திலிருந்து மதிப்பிட முடியவில்லை',
  visibleCondition: 'நிலையை மதிப்பிட இந்தப் படத்தில் போதுமான விவரங்கள் இல்லை.',
  visibleSigns: ['ஒரு பொருளின் தெளிவான, நல்ல வெளிச்சமுள்ள படத்தைப் பதிவேற்றவும்.'],
  careSuggestions: ['பராமரிப்பு லேபிளைப் பின்பற்றவும் அல்லது நிபுணரிடம் ஆலோசிக்கவும்.'],
  nextStep: 'படத்தின் மூலம் பொருளின் வயது அல்லது மீதமுள்ள ஆயுளைத் தீர்மானிக்க முடியாது.',
  hygieneNote: 'படத்தின் மூலம் பூஞ்சை, பாக்டீரியா, ஒவ்வாமைத் தூண்டிகள் அல்லது தொற்றை உறுதிப்படுத்த முடியாது.',
  visibleSoilingPercent: null,
  colorBreakdown: [],
  estimateConfidence: 'low'
};

const normalizeLanguage = (language, fallback) => ({
  name: asText(language?.name, fallback.name, 160),
  material: asText(language?.material, fallback.material, 300),
  summary: asText(language?.summary, fallback.summary),
  useCases: asList(language?.useCases, fallback.useCases),
  care: asText(language?.care, fallback.care)
});

const normalizeCarpetLanguage = (language, fallback) => ({
  itemType: asText(language?.itemType, fallback.itemType, 160),
  likelyMaterial: asText(language?.likelyMaterial, fallback.likelyMaterial, 300),
  visibleCondition: asText(language?.visibleCondition, fallback.visibleCondition),
  visibleSigns: asList(language?.visibleSigns, fallback.visibleSigns),
  careSuggestions: asList(language?.careSuggestions, fallback.careSuggestions),
  nextStep: asText(language?.nextStep, fallback.nextStep),
  hygieneNote: asText(language?.hygieneNote, fallback.hygieneNote),
  visibleSoilingPercent: asPercent(language?.visibleSoilingPercent),
  colorBreakdown: asColorBreakdown(language?.colorBreakdown),
  estimateConfidence: asConfidence(language?.estimateConfidence)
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
      return jsonResponse({ error: 'Image analysis is not configured. Add the gemini_api_key_ropes secret to this Cloudflare Worker.' }, 503, corsHeaders);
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
    const analysisType = payload.analysisType ?? 'rope';
    if (!['rope', 'carpet'].includes(analysisType)) {
      return jsonResponse({ error: 'Choose a supported image analysis type.' }, 400, corsHeaders);
    }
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
    const ropePrompt = `You are a careful rope and rope-product identification assistant. Inspect the attached image and return only valid JSON with exactly these keys:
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
    const carpetPrompt = `You are a careful household carpet and mat visual-condition assistant. Inspect the attached image and return only valid JSON with exactly these keys:
{
  "english": { "itemType": "string", "likelyMaterial": "string", "visibleCondition": "string", "visibleSigns": ["string"], "careSuggestions": ["string"], "nextStep": "string", "hygieneNote": "string", "visibleSoilingPercent": "number or null", "colorBreakdown": [{ "color": "string", "percent": "number" }], "estimateConfidence": "low, medium, or high" },
  "tamil": { "itemType": "string", "likelyMaterial": "string", "visibleCondition": "string", "visibleSigns": ["string"], "careSuggestions": ["string"], "nextStep": "string", "hygieneNote": "string", "visibleSoilingPercent": "number or null", "colorBreakdown": [{ "color": "string", "percent": "number" }], "estimateConfidence": "low, medium, or high" }
}
Return concise, clear, equivalent information in natural English and Tamil. Treat the image as visual evidence only:
- Identify whether the item appears to be a carpet, rug, or mat, and describe its likely material only as a visual estimate. If the photo is blurry, dark, distant, or shows several items, say that assessment is uncertain and ask for one clear, well-lit close-up of a single item.
- Describe only visible condition cues such as fraying, worn or flattened areas, stains, discoloration, holes, or damaged backing. Do not claim hidden damage or infer a cause for marks.
- Estimate visible surface soiling coverage by mentally dividing the visible mat surface into a rough 10-by-10 grid and counting cells that visibly appear soiled. Return the nearest 5% from 0 to 100, or null if the image is not clear enough. This is only an approximate share of the visible surface; it is not measured dust quantity or concentration. Do not mistake normal color, shadow, fading, wear, or pattern for dust. Explain uncertainty in the note when needed.
- Estimate the proportions of up to four dominant colors by comparing their visible area across the same rough grid, excluding the floor and background. Round each share to the nearest 5%, make the shares total 100, and use natural color names in each language. These are photo-dependent visual estimates, not measured color values. Return an empty list if the item or its colors cannot be assessed reliably.
- Derive estimates from the current image's visible surface; do not reuse fixed or default percentages across images.
- Use identical numeric estimates in both language results. If the photo is blurry, dark, distant, partially covered, unrelated, or otherwise unreliable, set visibleSoilingPercent to null and colorBreakdown to an empty list in both results; set estimateConfidence to low.
- Set estimateConfidence to low, medium, or high based on image clarity and the reliability of both visual estimates. For uncertain images, use low confidence and do not invent percentages.
- Suggest cautious, general care steps appropriate to the visible item and remind the user to follow its care label. Do not recommend mixing or applying chemicals.
- A photograph cannot reliably determine the carpet's exact age, remaining lifespan, or when it must be replaced. Do not provide a numerical age, lifespan, or replacement date. Explain that replacement depends on material, use, backing condition, and in-person assessment; suggest professional inspection for extensive damage or persistent odor.
- A photograph cannot confirm mold, bacteria, allergens, infection, or health risks. If a spot resembles mold, describe it only as a possible visible discoloration and state that it could also be dirt, dye, shadow, or wear. Recommend professional inspection if suspected growth is extensive or persistent.
- If the image is unrelated or no reliable item match is visible, say so and ask for a relevant, clearer photo.
Do not diagnose health conditions, claim an item is hygienic or infected, or present visual guesses as verified facts.`;
    const prompt = analysisType === 'carpet' ? carpetPrompt : ropePrompt;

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

      if (analysisType === 'carpet') {
        return jsonResponse({
          english: normalizeCarpetLanguage(result.english, fallbackCarpetEnglish),
          tamil: normalizeCarpetLanguage(result.tamil, fallbackCarpetTamil)
        }, 200, corsHeaders);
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

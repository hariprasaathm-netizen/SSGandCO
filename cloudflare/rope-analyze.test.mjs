import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from './rope-analyze.mjs';

test('normalizes carpet dust and color estimates to safe percentages', async () => {
  const originalFetch = globalThis.fetch;
  const carpetResult = {
    english: {
      itemType: 'Coir mat',
      likelyMaterial: 'Likely coir',
      visibleCondition: 'Some surface marks',
      visibleSigns: ['Visible marks'],
      careSuggestions: ['Shake outside'],
      nextStep: 'Check the backing',
      hygieneNote: 'A photo cannot confirm contamination.',
      visibleSoilingPercent: 22.4,
      colorBreakdown: [
        { color: 'Brown', percent: 25.2 },
        { color: 'Tan', percent: 74.8 }
      ],
      estimateConfidence: 'medium'
    },
    tamil: {
      itemType: 'தென்னை நார் விரிப்பு',
      likelyMaterial: 'தென்னை நாராக இருக்கலாம்',
      visibleCondition: 'சில கறைகள் தெரிகின்றன',
      visibleSigns: ['கறைகள்'],
      careSuggestions: ['வெளியில் உதறவும்'],
      nextStep: 'அடிப்பகுதியைச் சரிபார்க்கவும்',
      hygieneNote: 'படத்தின் மூலம் மாசை உறுதிப்படுத்த முடியாது.',
      visibleSoilingPercent: 22.4,
      colorBreakdown: [
        { color: 'பழுப்பு', percent: 25.2 },
        { color: 'இளம்பழுப்பு', percent: 74.8 }
      ],
      estimateConfidence: 'medium'
    }
  };

  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify(carpetResult) }] } }]
  }));

  const analyze = async () => {
    const request = new Request('https://worker.test/analyze', {
      method: 'POST',
      headers: {
        Origin: 'https://ropesandtwists.in',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        analysisType: 'carpet',
        imageBase64: 'AQ==',
        mediaType: 'image/jpeg'
      })
    });
    const response = await worker.fetch(request, { gemini_api_key_ropes: 'test-key' });
    return response.json();
  };

  try {
    const normalized = await analyze();
    assert.equal(normalized.english.visibleSoilingPercent, 20);
    assert.equal(normalized.english.visibleSoilingPercent % 5, 0);
    assert.deepEqual(normalized.english.colorBreakdown, [
      { color: 'Brown', percent: 25 },
      { color: 'Tan', percent: 75 }
    ]);
    assert.equal(normalized.english.colorBreakdown.reduce((sum, item) => sum + item.percent, 0), 100);
    assert.ok(normalized.english.colorBreakdown.every(item => item.percent % 5 === 0));
    assert.equal(normalized.tamil.estimateConfidence, 'medium');

    carpetResult.english.visibleSoilingPercent = 140;
    carpetResult.english.colorBreakdown = [
      { color: 'Brown', percent: 30 },
      { color: 'Tan', percent: 20 }
    ];
    carpetResult.english.estimateConfidence = 'very high';
    globalThis.fetch = async () => new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(carpetResult) }] } }]
    }));

    const invalid = await analyze();
    assert.equal(invalid.english.visibleSoilingPercent, null);
    assert.deepEqual(invalid.english.colorBreakdown, []);
    assert.equal(invalid.english.estimateConfidence, 'low');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

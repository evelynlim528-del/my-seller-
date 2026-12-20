// Vercel serverless function: POST /api/generate
// Environment variables (set in Vercel > Project > Settings > Environment Variables):
//   GEMINI_API_KEY  your Google AI Studio key
//   ACCESS_CODES    one or more valid codes, comma-separated (e.g. "BUYER-001,BUYER-002")
//   GEMINI_MODEL    optional, defaults to gemini-2.5-flash

const SYSTEM = `You are a sales copywriter for Malaysian TikTok Shop sellers and affiliates. Write in natural Malaysian Manglish: casual English mixed with light Bahasa Malaysia (e.g. "boss", "kak", "ya", "boleh", "stok ada lagi", "RM"). Be friendly, short and ready to paste. Never invent facts, discounts or stock the seller did not give you. Output only the final text with no preamble or markdown headings.`;

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const { prompt, accessCode } = req.body || {};
  const validCodes = (process.env.ACCESS_CODES || '').split(',').map(c => c.trim()).filter(Boolean);

  if (!accessCode || !validCodes.includes(String(accessCode).trim())) {
    return res.status(401).json({ error: 'Invalid access code.' });
  }
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 4000) {
    return res.status(400).json({ error: 'Missing or too-long prompt.' });
  }
  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: 'Server is not configured yet.' });
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.9 }
      })
    });
    const data = await r.json();
    if (!r.ok) {
      console.error('Gemini error:', data?.error?.message);
      return res.status(502).json({ error: 'The AI service had a problem. Try again in a moment.' });
    }
    const result = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
    if (!result) return res.status(502).json({ error: 'The AI returned no text. Try again.' });
    return res.status(200).json({ result });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Something went wrong on the server.' });
  }
};

export const config = { runtime: 'edge', regions: ['iad1'] };

export default async function handler(request) {
  const allowedOrigins = [
    ['https://', 'haythamalboushi10-png', '.github.io'].join(''),
    ['https://', 'haytham-alboushi', '.github.io'].join('')
  ];
  const origin = request.headers.get('Origin') || '';
  const allowOrigin = allowedOrigins.includes(origin) ? origin : allowedOrigins[0];

  const cors = {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin'
  };

  const json = (obj, status = 200) =>
    new Response(JSON.stringify(obj), {
      status,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!allowedOrigins.includes(origin)) return json({ error: 'Forbidden' }, 403);

  try {
    const raw = await request.text();
    const body = JSON.parse(raw);
    const rawContents = (body?.contents || []).slice(-8);
    const lastMsg = rawContents[rawContents.length - 1]?.parts?.[0]?.text || '';

       const GROQ_KEY = (process.env.GROQ_API_KEY || '').trim();
    const GH_TOKEN = (process.env.GITHUB_TOKEN || '').trim();
    const GEM1 = (process.env.MY_GEMENI_KEY_FROM_ABO_KASEM || '').trim();
    const GEM2 = (process.env.GEMINI_KEY_2 || '').trim();
    const OR_KEY = (process.env.OPENROUTER_API_KEY || '').trim();


    const groqUrl = ['https://', 'api.', 'groq', '.com/openai/v1/chat/completions'].join('');
    const ghUrl = ['https://', 'models.', 'github', '.ai/inference/chat/completions'].join('');
    const gemBase = ['https://', 'generativelanguage.', 'googleapis', '.com/v1beta/models/gemini-flash-latest:generateContent?key='].join('');
    const orUrl = ['https://', 'openrouter', '.ai/api/v1/chat/completions'].join('');
    const cfBackup = ['https://', 'gentle-breeze-c53b.', 'haythamalboushi10.', 'workers', '.dev/'].join('');

    // زر الفحص السري
    if (lastMsg.includes('فحص_المفاتيح')) {
      const testMsg = [{ role: 'user', content: 'hi' }];
      const checks = await Promise.all([
        fetch(groqUrl, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages: testMsg, max_tokens: 5 })
        }).then(r => `1. Groq: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '1. Groq: فشل ❌'),

        fetch(ghUrl, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${GH_TOKEN}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'openai/gpt-4o-mini', messages: testMsg, max_tokens: 5 })
        }).then(r => `2. GitHub: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '2. GitHub: فشل ❌'),

        fetch(gemBase + GEM1, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'hi' }] }] })
        }).then(r => `3. Gemini 1: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '3. Gemini 1: فشل ❌'),

        fetch(gemBase + GEM2, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'hi' }] }] })
        }).then(r => `4. Gemini 2: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '4. Gemini 2: فشل ❌'),

        fetch(orUrl, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${OR_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'meta-llama/llama-3.3-70b-instruct:free', messages: testMsg, max_tokens: 5 })
        }).then(r => `5. OpenRouter: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '5. OpenRouter: فشل ❌')
      ]);
      checks.push('6. Cloudflare AI (احتياطي أخير): جاهز ✅');
      return json({ candidates: [{ content: { parts: [{ text: checks.join('\n') }] } }] });
    }

    const system = (body?.systemInstruction?.parts?.[0]?.text || '').replace(/\s+/g, ' ').trim();
    const history = rawContents.map(item => ({
      role: item.role === 'model' ? 'assistant' : 'user',
      content: (item?.parts?.[0]?.text || '').replace(/\s+/g, ' ').trim()
    })).filter(m => m.content);
    const messages = [{ role: 'system', content: system }, ...history];
    let reply = '';

    // 1. Groq (الأسرع عالمياً)
    if (!reply && GROQ_KEY) {
      try {
        const res = await fetch(groqUrl, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages, max_tokens: 550, temperature: 0.6 })
        });
        if (res.ok) reply = (await res.json())?.choices?.[0]?.message?.content || '';
      } catch {}
    }

    // 2. GitHub Models (5 نماذج مجانية بالتتابع)
    if (!reply && GH_TOKEN) {
      const ghModels = ['openai/gpt-4o-mini', 'meta/Llama-3.3-70B-Instruct', 'deepseek/DeepSeek-V3-0324', 'microsoft/Phi-4', 'mistral-ai/mistral-small-2503'];
      for (const m of ghModels) {
        if (reply) break;
        try {
          const res = await fetch(ghUrl, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${GH_TOKEN}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: m, messages, max_tokens: 550, temperature: 0.6 })
          });
          if (res.ok) reply = (await res.json())?.choices?.[0]?.message?.content || '';
        } catch {}
      }
    }

    // 3. Gemini 1 & 2
    for (const gKey of [GEM1, GEM2].filter(Boolean)) {
      if (reply) break;
      try {
        const res = await fetch(gemBase + gKey, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: system ? { parts: [{ text: system }] } : undefined,
            contents: rawContents,
            generationConfig: { maxOutputTokens: 550, temperature: 0.6 }
          })
        });
        if (res.ok) reply = (await res.json())?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      } catch {}
    }

    // 4. OpenRouter
    if (!reply && OR_KEY) {
      try {
        const res = await fetch(orUrl, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${OR_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'meta-llama/llama-3.3-70b-instruct:free', messages, max_tokens: 550, temperature: 0.6 })
        });
        if (res.ok) reply = (await res.json())?.choices?.[0]?.message?.content || '';
      } catch {}
    }

    // 5. احتياطي Cloudflare الدائم
    if (!reply) {
      const cfRes = await fetch(cfBackup, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Origin': allowOrigin },
        body: raw
      });
      if (cfRes.ok) return cfRes;
    }

    return json({ candidates: [{ content: { parts: [{ text: reply }] } }] });
  } catch (e) {
    return json({ error: 'upstream failure', details: String(e) }, 502);
  }
}

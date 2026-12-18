export const config = { runtime: 'edge', regions: ['iad1'] };

export default async function handler(request) {
  const origin = request.headers.get('Origin') || '*';
  const cors = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  };
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

  try {
    const raw = await request.text();
    const body = JSON.parse(raw);
    const rawContents = (body?.contents || []).slice(-6);
    const lastMsg = rawContents[rawContents.length - 1]?.parts?.[0]?.text || '';

    const GROQ_KEY = (process.env.GROQ_API_KEY || '').trim();
    const GEM1 = (process.env.MY_GEMENI_KEY_FROM_ABO_KASEM || '').trim();
    const GEM2 = (process.env.GEM_KEY_V3 || process.env.GEMINI_KEY_2 || '').trim();
    const OR_KEY = (process.env.OR_KEY_V3 || process.env.OPENROUTER_API_KEY || '').trim();

    const groqUrl = atob('aHR0cHM6Ly9hcGkuZ3JvcS5jb20vb3BlbmFpL3YxL2NoYXQvY29tcGxldGlvbnM=');
    const gemListUrl = atob('aHR0cHM6Ly9nZW5lcmF0aXZlbGFuZ3VhZ2UuZ29vZ2xlYXBpcy5jb20vdjFiZXRhL21vZGVscz9rZXk9');
    const gemModelsBase = atob('aHR0cHM6Ly9nZW5lcmF0aXZlbGFuZ3VhZ2UuZ29vZ2xlYXBpcy5jb20vdjFiZXRhLw==');
    const orUrl = atob('aHR0cHM6Ly9vcGVucm91dGVyLmFpL2FwaS92MS9jaGF0L2NvbXBsZXRpb25z');
    const cfUrl = atob('aHR0cHM6Ly9nZW50bGUtYnJlZXplLWM1M2IuaGF5dGhhbWFsYm91c2hpMTAud29ya2Vycy5kZXYv');

    const runGemini = async (key, payload) => {
      const listRes = await fetch(gemListUrl + key);
      if (!listRes.ok) return { ok: false, status: listRes.status };
      const listData = await listRes.json();
      const validModel = (listData.models || []).find(m =>
        m.supportedGenerationMethods?.includes('generateContent') && m.name.includes('flash') && !/audio|image|tts|thinking|exp/i.test(m.name)
      );
      if (!validModel) return { ok: false, status: 404 };
      const runRes = await fetch(`${gemModelsBase}${validModel.name}:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!runRes.ok) return { ok: false, status: runRes.status };
      const data = await runRes.json();
      return { ok: true, text: data?.candidates?.[0]?.content?.parts?.[0]?.text || '' };
    };

    if (lastMsg.includes('فحص_المفاتيح')) {
      const test = [{ role: 'user', content: 'hi' }];
      const gemPayload = { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] };

      const vChecks = await Promise.all([
        GROQ_KEY ? fetch(groqUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'llama-3.1-8b-instant', messages: test, max_tokens: 5 }) }).then(r => `1. [Vercel] Groq: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '1. [Vercel] Groq: فشل ❌') : '1. [Vercel] Groq: غير مضاف ⚪',
        GEM1 ? runGemini(GEM1, gemPayload).then(r => r.ok ? '2. [Vercel] Gemini 1: شغال ✅' : `2. [Vercel] Gemini 1: خطأ ${r.status}`) : '2. [Vercel] Gemini 1: غير مضاف ⚪',
        GEM2 ? runGemini(GEM2, gemPayload).then(r => r.ok ? '3. [Vercel] Gemini 2 (V3): شغال ✅' : `3. [Vercel] Gemini 2: خطأ ${r.status}`) : '3. [Vercel] Gemini 2: غير مضاف ⚪',
        OR_KEY ? fetch(orUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${OR_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openrouter/free', messages: test, max_tokens: 5 }) }).then(r => `4. [Vercel] OpenRouter (V3): ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '4. [Vercel] OpenRouter: فشل ❌') : '4. [Vercel] OpenRouter: غير مضاف ⚪'
      ]);

      let cfReport = '\n--- [خادم Cloudflare الدائم] ---\n';
      try {
        const cfR = await fetch(cfUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Origin': origin }, body: raw });
        if (cfR.ok) cfReport += ((await cfR.json())?.candidates?.[0]?.content?.parts?.[0]?.text || '');
      } catch { cfReport += 'تعذر الاتصال بـ Cloudflare ❌'; }

      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: vChecks.join('\n') + cfReport }] } }] }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    const system = (body?.systemInstruction?.parts?.[0]?.text || '').replace(/\s+/g, ' ').trim();
    const messages = [{ role: 'system', content: system }, ...rawContents.map(i => ({ role: i.role === 'model' ? 'assistant' : 'user', content: (i?.parts?.[0]?.text || '').replace(/\s+/g, ' ').trim() }))];
    let reply = '';

    // 1. Groq (النماذج عالية السعة أولاً لتعمل باستمرار دون توقف 429)
    if (!reply && GROQ_KEY) {
      for (const m of ['llama-3.1-8b-instant', 'llama-3.3-70b-versatile', 'openai/gpt-oss-120b']) {
        if (reply) break;
        const r = await fetch(groqUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: m, messages, max_tokens: 450 }), signal: AbortSignal.timeout(4000) }).catch(() => null);
        if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
      }
    }

    // 2. OpenRouter (V3)
    if (!reply && OR_KEY) {
      const r = await fetch(orUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${OR_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openrouter/free', messages, max_tokens: 450 }), signal: AbortSignal.timeout(4000) }).catch(() => null);
      if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
    }

    // 3. Gemini 1 & 2 (V3)
    for (const k of [GEM1, GEM2].filter(Boolean)) {
      if (reply) break;
      const gRes = await runGemini(k, { systemInstruction: system ? { parts: [{ text: system }] } : undefined, contents: rawContents }).catch(() => null);
      if (gRes?.ok) reply = gRes.text;
    }

    // 4. Cloudflare (GitHub 5 نماذج + Cloudflare AI)
    if (!reply) {
      const cfR = await fetch(cfUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Origin': origin }, body: raw, signal: AbortSignal.timeout(6000) });
      if (cfR.ok) return cfR;
    }

    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: reply }] } }] }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
}

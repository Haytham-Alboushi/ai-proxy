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
    const GEM_KEY = (process.env.GEM_KEY_V3 || process.env.GEMINI_KEY_2 || '').trim();
    const OR_KEY = (process.env.OR_KEY_V3 || process.env.OPENROUTER_API_KEY || '').trim();
    const MISTRAL_KEY = (process.env.MISTRAL_API_KEY || '').trim();
    const HF_KEY = (process.env.HF_TOKEN || '').trim();

    const groqUrl = atob('aHR0cHM6Ly9hcGkuZ3JvcS5jb20vb3BlbmFpL3YxL2NoYXQvY29tcGxldGlvbnM=');
    const gemListUrl = atob('aHR0cHM6Ly9nZW5lcmF0aXZlbGFuZ3VhZ2UuZ29vZ2xlYXBpcy5jb20vdjFiZXRhL21vZGVscz9rZXk9');
    const gemModelsBase = atob('aHR0cHM6Ly9nZW5lcmF0aXZlbGFuZ3VhZ2UuZ29vZ2xlYXBpcy5jb20vdjFiZXRhLw==');
    const orUrl = atob('aHR0cHM6Ly9vcGVucm91dGVyLmFpL2FwaS92MS9jaGF0L2NvbXBsZXRpb25z');
    const mistralUrl = atob('aHR0cHM6Ly9hcGkubWlzdHJhbC5haS92MS9jaGF0L2NvbXBsZXRpb25z');
    const hfUrl = atob('aHR0cHM6Ly9yb3V0ZXIuaHVnZ2luZ2ZhY2UuY28vdjEvY2hhdC9jb21wbGV0aW9ucw==');
    const cfUrl = atob('aHR0cHM6Ly9nZW50bGUtYnJlZXplLWM1M2IuaGF5dGhhbWFsYm91c2hpMTAud29ya2Vycy5kZXYv');

    const runGemini = async (key, payload) => {
      const listRes = await fetch(gemListUrl + key, { signal: AbortSignal.timeout(2500) });
      if (!listRes.ok) return { ok: false, status: listRes.status };
      const listData = await listRes.json();
      const validModel = (listData.models || []).find(m =>
        m.supportedGenerationMethods?.includes('generateContent') && m.name.includes('flash') && !/audio|image|tts|thinking|exp/i.test(m.name)
      );
      if (!validModel) return { ok: false, status: 404 };
      const runRes = await fetch(`${gemModelsBase}${validModel.name}:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(3000)
      });
      if (!runRes.ok) return { ok: false, status: runRes.status };
      const data = await runRes.json();
      return { ok: true, text: data?.candidates?.[0]?.content?.parts?.[0]?.text || '' };
    };

    if (lastMsg.includes('فحص_المفاتيح')) {
      const test = [{ role: 'user', content: 'hi' }];
      const gemPayload = { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] };

      const vChecks = await Promise.all([
        GROQ_KEY ? fetch(groqUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openai/gpt-oss-120b', messages: test, max_tokens: 5 }), signal: AbortSignal.timeout(3000) }).then(r => `1. [Vercel] Groq: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '1. [Vercel] Groq: انتهت المهلة ⏱️') : '1. [Vercel] Groq: غير مضاف ⚪',
        GEM_KEY ? runGemini(GEM_KEY, gemPayload).then(r => r.ok ? '2. [Vercel] Gemini: شغال ✅' : `2. [Vercel] Gemini: خطأ ${r.status}`).catch(() => '2. [Vercel] Gemini: انتهت المهلة ⏱️') : '2. [Vercel] Gemini: غير مضاف ⚪',
        OR_KEY ? fetch(orUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${OR_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openrouter/free', messages: test, max_tokens: 5 }), signal: AbortSignal.timeout(3000) }).then(r => `3. [Vercel] OpenRouter: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '3. [Vercel] OpenRouter: انتهت المهلة ⏱️') : '3. [Vercel] OpenRouter: غير مضاف ⚪',
        MISTRAL_KEY ? fetch(mistralUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${MISTRAL_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'mistral-small-latest', messages: test, max_tokens: 5 }), signal: AbortSignal.timeout(3000) }).then(r => `4. [Vercel] Mistral: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '4. [Vercel] Mistral: انتهت المهلة ⏱️') : '4. [Vercel] Mistral: غير مضاف ⚪',
        HF_KEY ? fetch(hfUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${HF_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'meta-llama/Llama-3.3-70B-Instruct', messages: test, max_tokens: 5 }), signal: AbortSignal.timeout(3000) }).then(r => `5. [Vercel] HuggingFace: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '5. [Vercel] HuggingFace: انتهت المهلة ⏱️') : '5. [Vercel] HuggingFace: غير مضاف ⚪'
      ]);

      let cfReport = '\n--- [خادم Cloudflare الدائم] ---\n';
      try {
        const cfR = await fetch(cfUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Origin': origin }, body: raw, signal: AbortSignal.timeout(4000) });
        if (cfR.ok) cfReport += ((await cfR.json())?.candidates?.[0]?.content?.parts?.[0]?.text || '');
      } catch { cfReport += 'تعذر الاتصال بـ Cloudflare ❌'; }

      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: vChecks.join('\n') + cfReport }] } }] }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    const system = (body?.systemInstruction?.parts?.[0]?.text || '').replace(/\s+/g, ' ').trim();
    const messages = [{ role: 'system', content: system }, ...rawContents.map(i => ({ role: i.role === 'model' ? 'assistant' : 'user', content: (i?.parts?.[0]?.text || '').replace(/\s+/g, ' ').trim() }))];
    let reply = '';

    // 1. Groq (مهلة 2 ثانية)
    if (!reply && GROQ_KEY) {
      const r = await fetch(groqUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openai/gpt-oss-120b', messages, max_tokens: 450 }), signal: AbortSignal.timeout(2000) }).catch(() => null);
      if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
    }

    // 2. Mistral (مهلة 2 ثانية)
    if (!reply && MISTRAL_KEY) {
      const r = await fetch(mistralUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${MISTRAL_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'mistral-small-latest', messages, max_tokens: 450 }), signal: AbortSignal.timeout(2000) }).catch(() => null);
      if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
    }

    // 3. OpenRouter (مهلة 2 ثانية)
    if (!reply && OR_KEY) {
      const r = await fetch(orUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${OR_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openrouter/free', messages, max_tokens: 450 }), signal: AbortSignal.timeout(2000) }).catch(() => null);
      if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
    }

    // 4. Gemini (مهلة 2.5 ثانية)
    if (!reply && GEM_KEY) {
      const gRes = await runGemini(GEM_KEY, { systemInstruction: system ? { parts: [{ text: system }] } : undefined, contents: rawContents }).catch(() => null);
      if (gRes?.ok) reply = gRes.text;
    }

    // 5. Hugging Face (مهلة 2.5 ثانية)
    if (!reply && HF_KEY) {
      const r = await fetch(hfUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${HF_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'meta-llama/Llama-3.3-70B-Instruct', messages, max_tokens: 450 }), signal: AbortSignal.timeout(2500) }).catch(() => null);
      if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
    }

    // 6. Cloudflare الدائم (GitHub 5 نماذج + Cloudflare AI)
    if (!reply) {
      const cfR = await fetch(cfUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Origin': origin }, body: raw, signal: AbortSignal.timeout(4000) });
      if (cfR.ok) return cfR;
    }

    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: reply }] } }] }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
}

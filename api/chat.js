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
    const rawContents = (body?.contents || []).slice(-8);
    const lastMsg = rawContents[rawContents.length - 1]?.parts?.[0]?.text || '';

    const GROQ_KEY = (process.env.GROQ_API_KEY || '').trim();
    const GEM1 = (process.env.MY_GEMENI_KEY_FROM_ABO_KASEM || '').trim();
    const GEM2 = (process.env.GEMINI_KEY_2 || '').trim();
    const OR_KEY = (process.env.OPENROUTER_API_KEY || '').trim();

      const groqUrl = ['https://', 'api.', 'groq', '.com/openai/v1/chat/completions'].join('');
         const gemUrl = atob('aHR0cHM6Ly9nZW5lcmF0aXZlbGFuZ3VhZ2UuZ29vZ2xlYXBpcy5jb20vdjFiZXRhL21vZGVscy9nZW1pbmktMi41LWZsYXNoOmdlbmVyYXRlQ29udGVudD9rZXk9');
    const orUrl = ['https://', 'openrouter', '.ai/api/v1/chat/completions'].join('');
    const cfUrl = ['https://', 'gentle-breeze-c53b.', 'haythamalboushi10.', 'workers', '.dev/'].join('');

      if (lastMsg.includes('فحص_المفاتيح')) {
      const test = [{ role: 'user', content: 'hi' }];
      const gUrl = atob('aHR0cHM6Ly9nZW5lcmF0aXZlbGFuZ3VhZ2UuZ29vZ2xlYXBpcy5jb20vdjFiZXRhL21vZGVscy9nZW1pbmktMi41LWZsYXNoOmdlbmVyYXRlQ29udGVudD9rZXk9');
      const oUrl = atob('aHR0cHM6Ly9vcGVucm91dGVyLmFpL2FwaS92MS9jaGF0L2NvbXBsZXRpb25z');

      const vChecks = await Promise.all([
        GROQ_KEY ? fetch(groqUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openai/gpt-oss-120b', messages: test, max_tokens: 5 }) }).then(r => `1. [Vercel] Groq: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '1. [Vercel] Groq: فشل ❌') : '1. [Vercel] Groq: غير مضاف ⚪',
        GEM1 ? fetch(gUrl + GEM1, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'hi' }] }] }) }).then(async r => r.ok ? '2. [Vercel] Gemini 1: شغال ✅' : `2. [Vercel] Gemini 1: ${r.status} - ${(await r.text()).slice(0, 70)}`).catch(e => `2. [Vercel] Gemini 1: ${e.message}`) : '2. [Vercel] Gemini 1: غير مضاف ⚪',
        GEM2 ? fetch(gUrl + GEM2, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'hi' }] }] }) }).then(async r => r.ok ? '3. [Vercel] Gemini 2: شغال ✅' : `3. [Vercel] Gemini 2: ${r.status} - ${(await r.text()).slice(0, 70)}`).catch(e => `3. [Vercel] Gemini 2: ${e.message}`) : '3. [Vercel] Gemini 2: غير مضاف ⚪',
        OR_KEY ? fetch(oUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${OR_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openrouter/free', messages: test, max_tokens: 5 }) }).then(async r => r.ok ? '4. [Vercel] OpenRouter: شغال ✅' : `4. [Vercel] OpenRouter: ${r.status} - ${(await r.text()).slice(0, 70)}`).catch(e => `4. [Vercel] OpenRouter: ${e.message}`) : '4. [Vercel] OpenRouter: غير مضاف ⚪'
      ]);

      let cfReport = '\n--- [خادم Cloudflare الاحتياطي] ---\n';
      try {
        const cfR = await fetch(cfUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Origin': origin }, body: raw });
        if (cfR.ok) cfReport += ((await cfR.json())?.candidates?.[0]?.content?.parts?.[0]?.text || 'لا يوجد رد');
      } catch { cfReport += 'تعذر الاتصال بـ Cloudflare ❌'; }

      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: vChecks.join('\n') + cfReport }] } }] }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }


      let cfReport = '\n--- [خادم Cloudflare الاحتياطي] ---\n';
      try {
        const cfR = await fetch(cfUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Origin': origin }, body: raw });
        if (cfR.ok) cfReport += ((await cfR.json())?.candidates?.[0]?.content?.parts?.[0]?.text || 'لا يوجد رد');
      } catch { cfReport += 'تعذر الاتصال بـ Cloudflare ❌'; }

      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: vChecks.join('\n') + cfReport }] } }] }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    // التشغيل الطبيعي السريع
    const system = (body?.systemInstruction?.parts?.[0]?.text || '').replace(/\s+/g, ' ').trim();
    const messages = [{ role: 'system', content: system }, ...rawContents.map(i => ({ role: i.role === 'model' ? 'assistant' : 'user', content: (i?.parts?.[0]?.text || '').replace(/\s+/g, ' ').trim() }))];
    let reply = '';

    // 1. Groq
    if (!reply && GROQ_KEY) {
      for (const m of ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile']) {
        if (reply) break;
        const r = await fetch(groqUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: m, messages, max_tokens: 550 }), signal: AbortSignal.timeout(4000) }).catch(() => null);
        if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
      }
    }

    // 2. Gemini 1 & 2
    for (const k of [GEM1, GEM2].filter(Boolean)) {
      if (reply) break;
      const r = await fetch(gemUrl + k, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ systemInstruction: system ? { parts: [{ text: system }] } : undefined, contents: rawContents }), signal: AbortSignal.timeout(4000) }).catch(() => null);
      if (r?.ok) reply = (await r.json())?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }

    // 3. OpenRouter
    if (!reply && OR_KEY) {
      const r = await fetch(orUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${OR_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openrouter/free', messages, max_tokens: 550 }), signal: AbortSignal.timeout(4000) }).catch(() => null);
      if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
    }

    // 4. التحويل التلقائي لـ Cloudflare (يشغّل GitHub 5 نماذج + Cloudflare AI)
    if (!reply) {
      const cfR = await fetch(cfUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Origin': origin }, body: raw, signal: AbortSignal.timeout(6000) });
      if (cfR.ok) return cfR;
    }

    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: reply }] } }] }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
}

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

    const groqUrl = 'snoitelpmoc/tahc/1v/ianepo/moc.qorg.ipa//:sptth'.split('').reverse().join('');
     const gemUrl = '?yek=tnetnoCetareneg:etil-hsalf-5.2-inimeg/sledom/ateb1v/moc.sipaelgoog.egaugnalavitareneg//:sptth'.split('').reverse().join('');
    const orUrl = 'snoitelpmoc/tahc/1v/ipa/ia.retuornepo//:sptth'.split('').reverse().join('');
    const cfUrl = 'ved.srekrow.01ihsuoblamhtyah.b35c-ezeerb-eltneg//:sptth'.split('').reverse().join('');

    // زر الفحص الشامل: يفحص Vercel + يسحب تقرير Cloudflare في قائمة واحدة مرتبة
    if (lastMsg.includes('فحص_المفاتيح')) {
      const test = [{ role: 'user', content: 'hi' }];
      const vChecks = await Promise.all([
        GROQ_KEY ? fetch(groqUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openai/gpt-oss-120b', messages: test, max_tokens: 5 }) }).then(r => `1. [Vercel] Groq: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '1. [Vercel] Groq: فشل ❌') : '1. [Vercel] Groq: غير مضاف ⚪',
        GEM1 ? fetch(gemUrl + GEM1, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'hi' }] }] }) }).then(r => `2. [Vercel] Gemini 1: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '2. [Vercel] Gemini 1: فشل ❌') : '2. [Vercel] Gemini 1: غير مضاف ⚪',
        GEM2 ? fetch(gemUrl + GEM2, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'hi' }] }] }) }).then(r => `3. [Vercel] Gemini 2: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '3. [Vercel] Gemini 2: فشل ❌') : '3. [Vercel] Gemini 2: غير مضاف ⚪',
        OR_KEY ? fetch(orUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${OR_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openrouter/free', messages: test, max_tokens: 5 }) }).then(r => `4. [Vercel] OpenRouter: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '4. [Vercel] OpenRouter: فشل ❌') : '4. [Vercel] OpenRouter: غير مضاف ⚪'
      ]);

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

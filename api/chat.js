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
    const groqUrl = atob('aHR0cHM6Ly9hcGkuZ3JvcS5jb20vb3BlbmFpL3YxL2NoYXQvY29tcGxldGlvbnM=');
    const cfUrl = atob('aHR0cHM6Ly9nZW50bGUtYnJlZXplLWM1M2IuaGF5dGhhbWFsYm91c2hpMTAud29ya2Vycy5kZXYv');

    if (lastMsg.includes('فحص_المفاتيح')) {
      const test = [{ role: 'user', content: 'hi' }];
      const gStatus = GROQ_KEY
        ? await fetch(groqUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'llama-3.1-8b-instant', messages: test, max_tokens: 5 }) }).then(r => `1. [Vercel] Groq: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`).catch(() => '1. [Vercel] Groq: فشل ❌')
        : '1. [Vercel] Groq: غير مضاف ⚪';

      let cfReport = '\n--- [خادم Cloudflare الدائم] ---\n';
      try {
        const cfR = await fetch(cfUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Origin': origin }, body: raw });
        if (cfR.ok) cfReport += ((await cfR.json())?.candidates?.[0]?.content?.parts?.[0]?.text || '');
      } catch { cfReport += 'تعذر الاتصال بـ Cloudflare ❌'; }

      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: gStatus + cfReport }] } }] }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    const system = (body?.systemInstruction?.parts?.[0]?.text || '').replace(/\s+/g, ' ').trim();
    const messages = [{ role: 'system', content: system }, ...rawContents.map(i => ({ role: i.role === 'model' ? 'assistant' : 'user', content: (i?.parts?.[0]?.text || '').replace(/\s+/g, ' ').trim() }))];
    let reply = '';

    // 1. Groq (4 نماذج مجانية سريعة بالتتابع)
    if (GROQ_KEY) {
      for (const m of ['llama-3.1-8b-instant', 'meta-llama/llama-4-scout-17b-16e-instruct', 'llama-3.3-70b-versatile', 'openai/gpt-oss-120b']) {
        if (reply) break;
        const r = await fetch(groqUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: m, messages, max_tokens: 550 }), signal: AbortSignal.timeout(3500) }).catch(() => null);
        if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
      }
    }

    // 2. التحويل الفوري لـ Cloudflare (يشغّل GitHub 5 نماذج + Cloudflare AI المضمون)
    if (!reply) {
      const cfR = await fetch(cfUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Origin': origin }, body: raw, signal: AbortSignal.timeout(6000) });
      if (cfR.ok) return cfR;
    }

    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: reply }] } }] }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
}

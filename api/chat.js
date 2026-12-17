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
   const gemUrl = '?yek=tnetnoCetareneg:tsetal-hsalf-inimeg/sledom/ateb1v/moc.sipaelgoog.egaugnalavitareneg//:sptth'.split('').reverse().join('');
    const orUrl = 'snoitelpmoc/tahc/1v/ipa/ia.retuornepo//:sptth'.split('').reverse().join('');

    if (lastMsg.includes('فحص_المفاتيح')) {
      const test = [{ role: 'user', content: 'hi' }];
      const res = await Promise.all([
        GROQ_KEY ? fetch(groqUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openai/gpt-oss-120b', messages: test, max_tokens: 5 }) }).then(r => `Groq: ${r.ok ? '✅' : r.status}`) : 'Groq: ⚪',
        GEM1 ? fetch(gemUrl + GEM1, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'hi' }] }] }) }).then(r => `Gem1: ${r.ok ? '✅' : r.status}`) : 'Gem1: ⚪',
        GEM2 ? fetch(gemUrl + GEM2, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'hi' }] }] }) }).then(r => `Gem2: ${r.ok ? '✅' : r.status}`) : 'Gem2: ⚪',
        OR_KEY ? fetch(orUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${OR_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openrouter/free', messages: test, max_tokens: 5 }) }).then(r => `OR: ${r.ok ? '✅' : r.status}`) : 'OR: ⚪'
      ]);
             const cfUrl = 'ved.srekrow.01ihsuoblamhtyah.b35c-ezeerb-eltneg//:sptth'.split('').reverse().join('');
      let cfTxt = '';
      try {
        const cfR = await fetch(cfUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Origin': origin }, body: raw });
        if (cfR.ok) cfTxt = '\n' + ((await cfR.json())?.candidates?.[0]?.content?.parts?.[0]?.text || '');
      } catch {}
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: res.join(' | ') + cfTxt }] } }] }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    const system = body?.systemInstruction?.parts?.[0]?.text || '';
    const messages = [{ role: 'system', content: system }, ...rawContents.map(i => ({ role: i.role === 'model' ? 'assistant' : 'user', content: i?.parts?.[0]?.text || '' }))];
    let reply = '';

    // 1. Groq
    if (!reply && GROQ_KEY) {
      for (const m of ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile']) {
        if (reply) break;
        const r = await fetch(groqUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: m, messages, max_tokens: 550 }) }).catch(() => null);
        if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
      }
    }

    // 2. Gemini 1 & 2 (gemini-2.5-flash)
    for (const k of [GEM1, GEM2].filter(Boolean)) {
      if (reply) break;
      const r = await fetch(gemUrl + k, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ systemInstruction: system ? { parts: [{ text: system }] } : undefined, contents: rawContents }) }).catch(() => null);
      if (r?.ok) reply = (await r.json())?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }

    // 3. OpenRouter (راوتر النماذج المجانية التلقائي)
    if (!reply && OR_KEY) {
      const r = await fetch(orUrl, { method: 'POST', headers: { 'Authorization': `Bearer ${OR_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openrouter/free', messages, max_tokens: 550 }) }).catch(() => null);
      if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
    }

    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: reply }] } }] }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
}

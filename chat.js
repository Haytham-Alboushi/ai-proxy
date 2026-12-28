export const config = { runtime: 'edge', regions: ['iad1'] };

function shuffle(arr) {
  const a = arr.filter(Boolean);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const ALLOWED_ORIGINS = [
  'https://haytham-alboushi.' + 'github.io',
  'https://haythamalboushi10-png.' + 'github.io'
];

/* حد معدل احتياطي بالذاكرة: 10 طلبات بالدقيقة لكل مفتاح (تقريبي، خاص بكل نسخة خادم) */
const HITS = new Map();
function tooMany(key) {
  const now = Date.now();
  const list = (HITS.get(key) || []).filter((t) => now - t < 60000);
  const blocked = list.length >= 10;
  if (!blocked) list.push(now);
  HITS.set(key, list);
  if (HITS.size > 5000) HITS.clear();
  return blocked;
}

export default async function handler(request) {
  const reqOrigin = request.headers.get('Origin') || '';
  const allowedOrigin = ALLOWED_ORIGINS.includes(reqOrigin)
    ? reqOrigin
    : 'https://github.io';
  const cors = {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key',
    'Vary': 'Origin'
  };
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

  const json = (data, status = 200) =>
    new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  try {
    const ip = request.headers.get('x-real-ip') || (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
    if (request.method !== 'POST') return json({ error: 'Method Not Allowed' }, 405);
    if (tooMany(ip)) return json({ error: 'Too Many Requests' }, 429);

    const raw = await request.text();
    if (raw.length > 60000) return json({ error: 'Payload Too Large' }, 413);
    const body = JSON.parse(raw);
    const list = (Array.isArray(body?.contents) ? body.contents : []).slice(-6);
    if (String(list[list.length - 1]?.parts?.[0]?.text || '').length > 20000) return json({ error: 'Payload Too Large' }, 413);
    const rawContents = list.map((i, n) => ({
      role: i?.role === 'model' ? 'model' : 'user',
      parts: [{ text: String(i?.parts?.[0]?.text || '').slice(0, n === list.length - 1 ? 20000 : 2000) }]
    }));
    const proxySecret = (process.env.PROXY_SECRET || '').trim();
    const cfHeaders = {
      'Content-Type': 'application/json',
      ...(proxySecret ? { 'X-Proxy-Secret': proxySecret, 'X-Client-IP': ip } : {})
    };
    const lastMsg = rawContents[rawContents.length - 1]?.parts?.[0]?.text || '';
    const userQ = lastMsg.split('سؤال المستخدم:').pop().trim();
    if (/^(مرحبا|مرحباً|اهلا|أهلا|أهلاً|السلام عليكم|سلام|هاي|هلو|صباح الخير|مساء الخير|كيفك|شلونك)[!.؟\s]*$/i.test(userQ)) {
      return json({
        candidates: [{
          content: {
            parts: [{
              text: 'أهلاً وسهلاً بك في تطبيق خدمات جيرود، من تطوير وبرمجة هيثم البوشي.\nكيف يمكنني مساعدتك اليوم؟ يمكنك سؤالي عن مواعيد المياه في حيك، الصيدليات المناوبة، أرقام الطوارئ، أو التنبيهات.'
            }]
          }
        }]
      });
    }
    if (/(من برمجك|مين برمجك|من طورك|مين طورك|من صممك|من صنعك|من اسسك|من أسسك|من انت|من أنت|مين انت|مين أنت|شركة|openai|google|meta|claude|gpt)/i.test(userQ)) {
      return json({
        candidates: [{
          content: {
            parts: [{
              text: 'أنا المساعد الذكي الرسمي لتطبيق خدمات جيرود، وقد قام بتصميمي وبرمجتي وتطويري هيثم البوشي لخدمة أهالي مدينة جيرود وتسهيل وصولهم للمعلومات والخدمات اليومية.'
            }]
          }
        }]
      });
    }

    const GROQ_1 = (process.env.GROQ_API_KEY || '').trim();
    const GROQ_2 = (process.env.GROQ_KEY_2 || '').trim();
    const GROQ_3 = (process.env.GROQ_KEY_3 || '').trim();
    const GEM_1 = (process.env.GEM_KEY_V3 || '').trim();
    const GEM_2 = (process.env.GEM_KEY_2 || '').trim();
    const OR_1 = (process.env.OR_KEY_V3 || process.env.OPENROUTER_API_KEY || '').trim();
    const OR_2 = (process.env.OR_KEY_2 || '').trim();

    const groqUrl = atob('aHR0cHM6Ly9hcGkuZ3JvcS5jb20vb3BlbmFpL3YxL2NoYXQvY29tcGxldGlvbnM=');
    const gemListUrl = atob('aHR0cHM6Ly9nZW5lcmF0aXZlbGFuZ3VhZ2UuZ29vZ2xlYXBpcy5jb20vdjFiZXRhL21vZGVscz9rZXk9');
    const gemModelsBase = atob('aHR0cHM6Ly9nZW5lcmF0aXZlbGFuZ3VhZ2UuZ29vZ2xlYXBpcy5jb20vdjFiZXRhLw==');
    const orUrl = atob('aHR0cHM6Ly9vcGVucm91dGVyLmFpL2FwaS92MS9jaGF0L2NvbXBsZXRpb25z');
    const cfUrl = atob('aHR0cHM6Ly9nZW50bGUtYnJlZXplLWM1M2IuaGF5dGhhbWFsYm91c2hpMTAud29ya2Vycy5kZXYv') + 'chat';
    const runGemini = async (key, payload) => {
      const listRes = await fetch(gemListUrl + key, { signal: AbortSignal.timeout(2500) });
      if (!listRes.ok) return { ok: false, status: listRes.status };
      const listData = await listRes.json();
      const validModel = (listData.models || []).find(m =>
        m.supportedGenerationMethods?.includes('generateContent') &&
        m.name.includes('flash') &&
        !/audio|image|tts|thinking|exp/i.test(m.name)
      );
      if (!validModel) return { ok: false, status: 404 };
      const runRes = await fetch(`${gemModelsBase}${validModel.name}:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(4000)
      });
      if (!runRes.ok) return { ok: false, status: runRes.status };
      const data = await runRes.json();
      return { ok: true, text: data?.candidates?.[0]?.content?.parts?.[0]?.text || '' };
    };
    const ADMIN_SECRET = (process.env.ADMIN_SECRET || '').trim();
    const headerAdminKey = (request.headers.get('X-Admin-Key') || '').trim();
    const isAdminAuthorized = Boolean(
      ADMIN_SECRET && headerAdminKey === ADMIN_SECRET
    );

    if (userQ.includes('فحص_المفاتيح')) {
      if (!isAdminAuthorized) {
        return json({
          candidates: [{ content: { parts: [{ text: '⛔ غير مصرح لك بتنفيذ أوامر الفحص الإدارية.' }] } }]
        }, 403);
      }

      const test = [{ role: 'user', content: 'hi' }];
      const gemPayload = { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] };

      const checkOpenAI = (url, label, key, model) =>
        key
          ? fetch(url, {
              method: 'POST',
              headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ model, messages: test, max_tokens: 5 }),
              signal: AbortSignal.timeout(3000)
            })
              .then(r => `${label}: ${r.ok ? 'شغال ✅' : 'خطأ ' + r.status}`)
              .catch(() => `${label}: مهلة ⏱️`)
          : `${label}: غير مضاف ⚪`;

      const vChecks = await Promise.all([
        checkOpenAI(groqUrl, '1. [Vercel] Groq 1', GROQ_1, 'openai/gpt-oss-120b'),
        checkOpenAI(groqUrl, '2. [Vercel] Groq 2', GROQ_2, 'openai/gpt-oss-120b'),
        checkOpenAI(groqUrl, '3. [Vercel] Groq 3', GROQ_3, 'openai/gpt-oss-120b'),
        GEM_1
          ? runGemini(GEM_1, gemPayload)
              .then(r => (r.ok ? '4. [Vercel] Gemini 1: شغال ✅' : `4. [Vercel] Gemini 1: خطأ ${r.status}`))
              .catch(() => '4. [Vercel] Gemini 1: مهلة ⏱️')
          : '4. [Vercel] Gemini 1: غير مضاف ⚪',
        GEM_2
          ? runGemini(GEM_2, gemPayload)
              .then(r => (r.ok ? '5. [Vercel] Gemini 2: شغال ✅' : `5. [Vercel] Gemini 2: خطأ ${r.status}`))
              .catch(() => '5. [Vercel] Gemini 2: مهلة ⏱️')
          : '5. [Vercel] Gemini 2: غير مضاف ⚪',
        checkOpenAI(orUrl, '6. [Vercel] OpenRouter 1', OR_1, 'openrouter/free'),
        checkOpenAI(orUrl, '7. [Vercel] OpenRouter 2', OR_2, 'openrouter/free')
      ]);

      let cfReport = '\n--- [خادم Cloudflare الدائم] ---\n';
      try {
        const cfR = await fetch(cfUrl, {
          method: 'POST',
          headers: {
            ...cfHeaders,
            Origin: allowedOrigin,
            'X-Admin-Key': ADMIN_SECRET
          },
          body: raw,
          signal: AbortSignal.timeout(4000)
        });
        if (cfR.ok) cfReport += (await cfR.json())?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        else cfReport += `فشل التحقق في Cloudflare (${cfR.status}) ❌`;
      } catch {
        cfReport += 'تعذر الاتصال بـ Cloudflare ❌';
      }

      return json({ candidates: [{ content: { parts: [{ text: vChecks.join('\n') + cfReport }] } }] });
    }
    if (userQ.includes('رصيد_اليوم')) {
      if (!isAdminAuthorized) {
        return json({
          candidates: [{ content: { parts: [{ text: '⛔ غير مصرح لك بتنفيذ أوامر الفحص الإدارية.' }] } }]
        }, 403);
      }

      const test = [{ role: 'user', content: 'hi' }];
      const groqItems = [
        { name: 'Groq 1', key: GROQ_1 },
        { name: 'Groq 2', key: GROQ_2 },
        { name: 'Groq 3', key: GROQ_3 }
      ].filter(x => x.key);

      const results = await Promise.all(
        groqItems.map(async item => {
          try {
            const r = await fetch(groqUrl, {
              method: 'POST',
              headers: { Authorization: `Bearer ${item.key}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ model: 'openai/gpt-oss-120b', messages: test, max_tokens: 1 }),
              signal: AbortSignal.timeout(3000)
            });
            const tokens = Number(r.headers.get('x-ratelimit-remaining-tokens') || 0);
            const reqs = Number(r.headers.get('x-ratelimit-remaining-requests') || 0);
            return { name: item.name, ok: r.ok, status: r.status, tokens, reqs };
          } catch {
            return { name: item.name, ok: false, status: 'Timeout', tokens: 0, reqs: 0 };
          }
        })
      );

      let totalGroqTokens = 0;
      let totalGroqReqs = 0;
      const lines = ['📊 تقرير التوكنز والرصيد المتبقي اليوم:', ''];

      for (const res of results) {
        if (res.ok) {
          totalGroqTokens += res.tokens;
          totalGroqReqs += res.reqs;
          lines.push(`• ${res.name}: ${res.tokens.toLocaleString()} توكن | ${res.reqs.toLocaleString()} طلب متبقي`);
        } else {
          lines.push(`• ${res.name}: غير متاح مؤقتاً (${res.status})`);
        }
      }

      const activeGem = [GEM_1, GEM_2].filter(Boolean).length;
      const activeOR = [OR_1, OR_2].filter(Boolean).length;
      const gemTokensEst = activeGem * 1000000;
      const orTokensEst = activeOR * 250000;
      const ghTokensEst = 500000;
      const grandTotal = totalGroqTokens + gemTokensEst + orTokensEst + ghTokensEst;

      lines.push('');
      lines.push(`• مجموع Groq الحي: ${totalGroqTokens.toLocaleString()} توكن (${totalGroqReqs.toLocaleString()} طلب)`);
      lines.push(`• تقدير Gemini (${activeGem} مفاتيح): ~${gemTokensEst.toLocaleString()} توكن يومياً`);
      lines.push(`• تقدير OpenRouter (${activeOR} مفاتيح): ~${orTokensEst.toLocaleString()} توكن يومياً`);
      lines.push(`• احتياطي GitHub + Cloudflare: ~${ghTokensEst.toLocaleString()} توكن يومياً`);
      lines.push('-------------------------');
      lines.push(`✅ الإجمالي المتاح اليوم: ~${grandTotal.toLocaleString()} توكن`);

      return json({ candidates: [{ content: { parts: [{ text: lines.join('\n') }] } }] });
    }
        const sysRule = [
      'أنت المساعد الذكي لتطبيق "خدمات جيرود" من تطوير وبرمجة هيثم البوشي.',
      'قواعد صارمة لا تُكسر:',
      '1. ممنوع سرد كل معلومات التطبيق أو القوائم الكاملة أبداً. أجب فقط على قدر السؤال المحدد.',
      '2. إذا سأل المستخدم عن المياه دون تسمية حي، أعطه موعد "الحي المختار للمستخدم" فقط، أو الحي الذي يضخ الآن إذا سأل "وين المياه هلق".',
      '3. إذا سأل عن الصيدليات، أعطه الصيدلية المناوبة الآن فقط (أو القادمة الأقرب).',
      '4. إذا سأل عن رقم طوارئ، أعطه الرقم المطلوب بالاسم فقط.',
      '5. افهم السؤال باللهجة العامية أو الفصحى وأجب بذكاء ولباقة في سطرين إلى 3 أسطر فقط بدون نجوم (**) أو رموز.',
    ].join(' ');

    const messages = [
      { role: 'system', content: sysRule },
      ...rawContents.map(i => ({
        role: i.role === 'model' ? 'assistant' : 'user',
        content: (i?.parts?.[0]?.text || '').replace(/\s+/g, ' ').trim()
      }))
    ];
    let reply = '';

    for (const gKey of shuffle([GROQ_1, GROQ_2, GROQ_3])) {
      if (reply) break;
      for (const m of ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile', 'meta-llama/llama-4-scout-17b-16e-instruct']) {
        if (reply) break;
        const r = await fetch(groqUrl, {
          method: 'POST',
          headers: { Authorization: `Bearer ${gKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: m, messages, max_tokens: 900, temperature: 0.3 }),
          signal: AbortSignal.timeout(2500)
        }).catch(() => null);
        if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
      }
    }

    for (const oKey of shuffle([OR_1, OR_2])) {
      if (reply) break;
      const r = await fetch(orUrl, {
        method: 'POST',
        headers: { Authorization: `Bearer ${oKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'openrouter/free', messages, max_tokens: 900, temperature: 0.3 }),
        signal: AbortSignal.timeout(2500)
      }).catch(() => null);
      if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
    }

    for (const k of shuffle([GEM_1, GEM_2])) {
      if (reply) break;
      const gRes = await runGemini(k, {
        systemInstruction: { parts: [{ text: sysRule }] },
        contents: rawContents
      }).catch(() => null);
      if (gRes?.ok) reply = gRes.text;
    }

    if (!reply) {
      const cfR = await fetch(cfUrl, {
        method: 'POST',
        headers: { ...cfHeaders, Origin: allowedOrigin },
        body: JSON.stringify({ contents: rawContents }),
        signal: AbortSignal.timeout(4000)
      });
      if (cfR.ok) return cfR;
    }

    const cleanReply = String(reply || '').replace(/\*\*/g, '').replace(/[#*`]/g, '');
    return json({ candidates: [{ content: { parts: [{ text: cleanReply }] } }] });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
}

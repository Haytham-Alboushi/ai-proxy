export default async function handler(req, res) {
  const ALLOWED_ORIGINS = ['https://github.io', 'http://localhost:3000'];
  const reqOrigin = req.headers.origin || '';
  const allowOrigin = ALLOWED_ORIGINS.includes(reqOrigin) ? reqOrigin : ALLOWED_ORIGINS[0];

  res.setHeader('Access-Control-Allow-Origin', allowOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const rawContents = (body?.contents || []).slice(-6);
    const lastMsg = rawContents[rawContents.length - 1]?.parts?.[0]?.text || '';
    const userQ = lastMsg.includes('سؤال المستخدم:')
      ? lastMsg.split('سؤال المستخدم:').pop().trim()
      : lastMsg.trim();

    if (/^(مرحبا|مرحباً|اهلا|أهلا|أهلاً|السلام عليكم|سلام|هاي|هلو|صباح الخير|مساء الخير|كيفك|شلونك)[!.؟\s]*$/i.test(userQ)) {
      return res.status(200).json({
        candidates: [{
          content: {
            parts: [{
              text: 'أهلاً وسهلاً بك في تطبيق خدمات جيرود، من تطوير وبرمجة المهندس هيثم البوشي.\nكيف يمكنني مساعدتك اليوم؟ يمكنك سؤالي عن مواعيد المياه في حيك، الصيدليات المناوبة، أرقام الطوارئ، أو التنبيهات.'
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

    const groqUrl = 'https://groq.com';
    const orUrl = 'https://openrouter.ai';
    const cfUrl = 'https://workers.dev';

    const sysRule = [
      'أنت المساعد الذكي الرسمي لتطبيق "خدمات جيرود"، الذي صممه وبرمجه المطور هيثم البوشي لخدمة أهالي مدينة جيرود.',
      '1. تحدث بلغة عربية فصحى سلسة، دافئة، ومختصرة تناسب جميع الأعمار.',
      '2. عند السؤال عن مواعيد المياه، الصيدليات المناوبة، أرقام الطوارئ، أو التنبيهات، اعتمد حصراً وبأمانة تامة على البيانات المرفقة في الرسالة ولا تخترع أي معلومة غير موجودة.',
      '3. تجنب استخدام الرموز التعبيرية أو علامات النجوم (**) في النص.'
    ].join(' ');

    const messages = [
      { role: 'system', content: sysRule },
      ...rawContents.map(i => ({
        role: i.role === 'model' ? 'assistant' : 'user',
        content: (i?.parts?.[0]?.text || '').replace(/\s+/g, ' ').trim()
      }))
    ];

    let reply = '';

    // 1. تجربة مفاتيح Groq السريعة
    for (const gKey of [GROQ_1, GROQ_2, GROQ_3].filter(Boolean)) {
      if (reply) break;
      const r = await fetch(groqUrl, {
        method: 'POST',
        headers: { Authorization: `Bearer ${gKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages, max_tokens: 900, temperature: 0.3 }),
        signal: AbortSignal.timeout(4000)
      }).catch(() => null);
      if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
    }

    // 2. تجربة مفاتيح OpenRouter
    for (const oKey of [OR_1, OR_2].filter(Boolean)) {
      if (reply) break;
      const r = await fetch(orUrl, {
        method: 'POST',
        headers: { Authorization: `Bearer ${oKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'openrouter/free', messages, max_tokens: 900, temperature: 0.3 }),
        signal: AbortSignal.timeout(4000)
      }).catch(() => null);
      if (r?.ok) reply = (await r.json())?.choices?.[0]?.message?.content || '';
    }

    // 3. تجربة مفاتيح Gemini
    for (const k of [GEM_1, GEM_2].filter(Boolean)) {
      if (reply) break;
      const r = await fetch(`https://googleapis.com{k}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sysRule }] }, contents: rawContents }),
        signal: AbortSignal.timeout(4000)
      }).catch(() => null);
      if (r?.ok) reply = (await r.json())?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }

    // 4. الاحتياط الدائم: Cloudflare Worker
    if (!reply) {
      const cfR = await fetch(cfUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: allowOrigin },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000)
      }).catch(() => null);
      if (cfR?.ok) {
        const cfData = await cfR.json();
        return res.status(200).json(cfData);
      }
    }

    const cleanReply = String(reply || 'عذراً، المساعد الذكي مشغول حالياً. يرجى المحاولة بعد قليل.').replace(/[*#`]/g, '');
    return res.status(200).json({ candidates: [{ content: { parts: [{ text: cleanReply }] } }] });
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
}

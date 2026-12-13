/**
 * Cloudflare Worker مجاني لإرسال إشعارات الويب الفورية (WPN / FCM HTTP v1)
 * والتذكير اليومي التلقائي بالورد القرآني (Cron Trigger) المرتبط بمشروع Firebase Spark المجاني.
 *
 * المتغيرات والأسرار المطلوبة في Cloudflare Worker (Settings -> Variables and Secrets):
 * - FIREBASE_PROJECT_ID   : wird-app-6e2d2
 * - FIREBASE_WEB_API_KEY  : مفتاح Web API لمشروع Firebase (للتحقق من Firebase ID Token)
 * - FIREBASE_CLIENT_EMAIL : (Secret) client_email من ملف Service Account JSON
 * - FIREBASE_PRIVATE_KEY  : (Secret) private_key من ملف Service Account JSON
 * - ALLOWED_ORIGINS       : نطاقات موقعك مفصولة بفاصلة
 * - APP_PUBLIC_URL        : رابط موقعك العام بـ https:// (مثال: https://wird.pages.dev)
 */

const SUPPORT_UID = 'lSInGaCCBYaIs78ixqdmn7woXdu2';
const SUPERVISOR_UID = 'YBmWBJx8zMftVQ0CvwMvrC0y6jj2';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/firebase.messaging',
  'https://www.googleapis.com/auth/datastore',
].join(' ');

let cachedToken = { value: '', expiresAt: 0 };

function base64UrlEncode(input) {
  const bytes =
    typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function pemToArrayBuffer(pem) {
  const clean = pem
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getGoogleAccessToken(env) {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken.value && cachedToken.expiresAt - 120 > now) {
    return cachedToken.value;
  }

  if (!env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
    throw new Error('Missing FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY secrets');
  }

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: env.FIREBASE_CLIENT_EMAIL,
      scope: GOOGLE_SCOPES,
      aud: GOOGLE_TOKEN_URL,
      iat: now,
      exp: now + 3600,
    })
  );
  const unsignedJwt = `${header}.${claim}`;

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(env.FIREBASE_PRIVATE_KEY),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(unsignedJwt)
  );
  const assertion = `${unsignedJwt}.${base64UrlEncode(signature)}`;

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!res.ok) {
    // نُرفق سبب Google المختصر (مثل invalid_grant) لتسهيل معرفة خطأ مفتاح Service Account
    const reason = (await res.text().catch(() => '')).slice(0, 160);
    throw new Error(`Google OAuth failed (${res.status}) ${reason}`.trim());
  }

  const data = await res.json();
  cachedToken = {
    value: data.access_token,
    expiresAt: now + Number(data.expires_in || 3600),
  };
  return cachedToken.value;
}

function readFsValue(field) {
  if (!field) return undefined;
  if ('stringValue' in field) return field.stringValue;
  if ('booleanValue' in field) return field.booleanValue;
  if ('integerValue' in field) return Number(field.integerValue);
  if ('doubleValue' in field) return Number(field.doubleValue);
  if ('arrayValue' in field) {
    return (field.arrayValue.values || []).map(readFsValue);
  }
  if ('mapValue' in field) {
    const out = {};
    const fields = field.mapValue.fields || {};
    for (const key of Object.keys(fields)) {
      out[key] = readFsValue(fields[key]);
    }
    return out;
  }
  return undefined;
}

function parseFsDoc(doc) {
  const id = (doc.name || '').split('/').pop() || '';
  const data = { id };
  const fields = doc.fields || {};
  for (const key of Object.keys(fields)) {
    data[key] = readFsValue(fields[key]);
  }
  return data;
}

async function listFirestoreCollection(projectId, accessToken, collectionName) {
  const results = [];
  let pageToken = '';
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionName}`;

  do {
    const url = pageToken
      ? `${baseUrl}?pageSize=300&pageToken=${encodeURIComponent(pageToken)}`
      : `${baseUrl}?pageSize=300`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) break;
    const json = await res.json();
    for (const doc of json.documents || []) {
      results.push(parseFsDoc(doc));
    }
    pageToken = json.nextPageToken || '';
  } while (pageToken);

  return results;
}

async function getFirestoreDoc(projectId, accessToken, docPath) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${docPath}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  return parseFsDoc(await res.json());
}

/**
 * استعلام اقتصادي بحقل واحد (لا يتطلب فهرسًا مركّبًا) عبر Firestore REST :runQuery
 */
async function queryFirestoreByStringField(
  projectId,
  accessToken,
  collectionId,
  fieldPath,
  value
) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        where: {
          fieldFilter: {
            field: { fieldPath },
            op: 'EQUAL',
            value: { stringValue: value },
          },
        },
      },
    }),
  });
  if (!res.ok) return [];
  const rows = await res.json();
  if (!Array.isArray(rows)) return [];
  const results = [];
  for (const row of rows) {
    if (row && row.document) {
      results.push(parseFsDoc(row.document));
    }
  }
  return results;
}

/**
 * يستخرج كل رموز الأجهزة الفريدة الصالحة لمستند مستخدم في push_tokens
 * (يدعم الجهاز الواحد token والأجهزة المتعددة tokens[])
 */
function extractUserTokens(tokenDoc) {
  if (!tokenDoc || tokenDoc.enabled !== true) return [];
  const list = [];
  if (typeof tokenDoc.token === 'string' && tokenDoc.token.trim()) {
    list.push(tokenDoc.token.trim());
  }
  if (Array.isArray(tokenDoc.tokens)) {
    for (const t of tokenDoc.tokens) {
      if (typeof t === 'string' && t.trim() && !list.includes(t.trim())) {
        list.push(t.trim());
      }
    }
  }
  return list;
}

async function removeInvalidPushToken(projectId, accessToken, tokenDoc, badToken) {
  const userId = tokenDoc.userId || tokenDoc.id;
  const remaining = extractUserTokens(tokenDoc).filter((t) => t !== badToken);
  const nextPrimary = remaining[remaining.length - 1] || '';
  const stillEnabled = remaining.length > 0;
  // نحدّث نسخة المستند في الذاكرة أيضًا، حتى لا يُعيد حذفُ رمز ثانٍ الرمزَ الأول المحذوف
  tokenDoc.token = nextPrimary;
  tokenDoc.tokens = remaining;
  tokenDoc.enabled = stillEnabled;

  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/push_tokens/${encodeURIComponent(
    userId
  )}?updateMask.fieldPaths=token&updateMask.fieldPaths=tokens&updateMask.fieldPaths=enabled&updateMask.fieldPaths=updatedAt`;

  await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        token: { stringValue: nextPrimary },
        tokens: {
          arrayValue: {
            values: remaining.map((t) => ({ stringValue: t })),
          },
        },
        enabled: { booleanValue: stillEnabled },
        updatedAt: { stringValue: new Date().toISOString() },
      },
    }),
  });
}

async function createFirestoreNotification(projectId, accessToken, payload) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/notifications`;
  await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        title: { stringValue: payload.title },
        body: { stringValue: payload.body },
        recipientId: { stringValue: payload.recipientId },
        senderId: { stringValue: 'system-cron' },
        senderName: { stringValue: 'تذكير ورد التلقائي' },
        createdAt: { stringValue: new Date().toISOString() },
        readBy: { arrayValue: { values: [] } },
        url: { stringValue: payload.url || '/' },
      },
    }),
  });
}

function resolveHttpsLink(env, requestOrigin, safePath) {
  const rawBase =
    (typeof env.APP_PUBLIC_URL === 'string' && env.APP_PUBLIC_URL.trim()) ||
    (typeof requestOrigin === 'string' && requestOrigin.startsWith('https://')
      ? requestOrigin.trim()
      : '');
  if (!rawBase || !rawBase.startsWith('https://')) return '';
  return `${rawBase.replace(/\/+$/, '')}${safePath}`;
}

async function sendFcmMessage(projectId, accessToken, token, payload, httpsLink) {
  const url = `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`;
  const safeUrl =
    typeof payload.url === 'string' && payload.url.startsWith('/')
      ? payload.url
      : '/';
  const tag =
    typeof payload.tag === 'string' && payload.tag.trim()
      ? payload.tag.trim().slice(0, 64)
      : `wird-${Date.now()}`;

  // FCM HTTP v1 يشترط أن يكون webpush.fcm_options.link رابط https كامل وإلا يرفض الطلب (400)
  const webpush = {
    headers: {
      Urgency: 'high',
      TTL: '86400',
    },
    notification: {
      title: payload.title,
      body: payload.body,
      icon: '/pwa-192x192.png',
      badge: '/favicon-64x64.png',
      dir: 'rtl',
      lang: 'ar',
      tag,
    },
    ...(httpsLink ? { fcm_options: { link: httpsLink } } : {}),
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: {
        token,
        notification: {
          title: payload.title,
          body: payload.body,
        },
        data: {
          title: payload.title,
          body: payload.body,
          url: safeUrl,
          tag,
        },
        webpush,
      },
    }),
  });

  if (res.ok) return { ok: true, unregistered: false, reason: '' };
  const errText = await res.text();
  const unregistered =
    errText.includes('UNREGISTERED') ||
    errText.includes('NOT_FOUND') ||
    errText.includes('registration-token-not-registered');
  return { ok: false, unregistered, reason: errText.slice(0, 200) };
}

async function dispatchToTokenDocs(
  projectId,
  accessToken,
  tokenDocs,
  payload,
  httpsLink
) {
  let sent = 0;
  let total = 0;
  let lastError = '';

  for (const doc of tokenDocs) {
    const tokens = extractUserTokens(doc);
    for (const token of tokens) {
      total += 1;
      const result = await sendFcmMessage(
        projectId,
        accessToken,
        token,
        payload,
        httpsLink
      );
      if (result.ok) {
        sent += 1;
      } else {
        lastError = result.reason || 'FCM send failed';
        if (result.unregistered) {
          await removeInvalidPushToken(projectId, accessToken, doc, token);
        }
      }
    }
  }

  return { sent, total, lastError };
}

async function verifyFirebaseIdToken(env, idToken) {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
      env.FIREBASE_WEB_API_KEY
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!res.ok) return null;
  const data = await res.json();
  const user = data.users && data.users[0];
  return user && user.localId ? user.localId : null;
}

async function isAuthorizedSender(projectId, accessToken, uid) {
  if (uid === SUPPORT_UID || uid === SUPERVISOR_UID) return true;
  const supDoc = await getFirestoreDoc(
    projectId,
    accessToken,
    `supervisors/${encodeURIComponent(uid)}`
  );
  return Boolean(supDoc && supDoc.disabled !== true);
}

function buildCorsHeaders(request, env) {
  const origin = (request.headers.get('Origin') || '').replace(/\/+$/, '');
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const allowOrigin =
    allowed.length === 0 || allowed.includes(origin) ? origin : '';

  return {
    ...(allowOrigin ? { 'Access-Control-Allow-Origin': allowOrigin } : {}),
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
}

function getNowInTimeZone(timeZone = 'Asia/Riyadh') {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (t) => parts.find((p) => p.type === t)?.value || '';
  const dowMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    dateISO: `${get('year')}-${get('month')}-${get('day')}`,
    dayOfWeek: dowMap[get('weekday')] ?? 0,
    hour: Number(get('hour')) % 24,
    minute: Number(get('minute')),
  };
}

function hasAnyCompletedCategory(entry) {
  if (!entry) return false;
  return Boolean(
    (entry.hifz && entry.hifz.completed === true) ||
      (entry.dabt && entry.dabt.completed === true) ||
      (entry.dhabt && entry.dhabt.completed === true) ||
      (entry.majorReview && entry.majorReview.completed === true) ||
      (entry.minorReview && entry.minorReview.completed === true)
  );
}

async function runScheduledAutoNotifications(env) {
  const projectId = env.FIREBASE_PROJECT_ID;
  const accessToken = await getGoogleAccessToken(env);

  // قراءة مستندَي الإعدادات فقط أولًا (2 reads) لتفادي قراءة أي جداول في الساعات غير المستهدفة
  const [autoDoc, deadlineDoc] = await Promise.all([
    getFirestoreDoc(projectId, accessToken, 'settings/notifications'),
    getFirestoreDoc(projectId, accessToken, 'settings/wird_deadline'),
  ]);

  const timeZone = (deadlineDoc && deadlineDoc.timeZone) || 'Asia/Riyadh';
  const nowParts = getNowInTimeZone(timeZone);

  const dailyCfg = (autoDoc && autoDoc.dailyMissingReminder) || {
    enabled: true,
    time: '20:00',
    title: 'تذكير بالورد القرآني اليومي',
    bodyTemplate:
      'حيّاك الله يا {name}، لم يُسجّل وردك لليوم بعد. بادر بتسجيله الآن في تطبيق ورد.',
  };
  const dailyHour = Number(String(dailyCfg.time || '20:00').split(':')[0]);
  const isAllowedWirdDayToday =
    nowParts.dayOfWeek >= 0 && nowParts.dayOfWeek <= 3;
  const shouldRunDaily =
    isAllowedWirdDayToday &&
    dailyCfg.enabled !== false &&
    nowParts.hour === dailyHour;

  const preCfg = autoDoc && autoDoc.preDeadlineReminder;
  let shouldRunPreDeadline = false;
  if (
    preCfg &&
    preCfg.enabled === true &&
    deadlineDoc &&
    deadlineDoc.enabled === true
  ) {
    const cutDay = Number(deadlineDoc.cutoffDayOfWeek ?? 4);
    const [cutH, cutM] = String(deadlineDoc.cutoffTime || '22:00')
      .split(':')
      .map(Number);
    const hoursBefore = Number(preCfg.hoursBefore || 3);
    const nowTotalMin =
      nowParts.dayOfWeek * 1440 + nowParts.hour * 60 + nowParts.minute;
    const cutTotalMin = cutDay * 1440 + cutH * 60 + cutM;
    const diffMin = (cutTotalMin - nowTotalMin + 7 * 1440) % (7 * 1440);
    const targetMin = hoursBefore * 60;
    shouldRunPreDeadline = diffMin <= targetMin && diffMin > targetMin - 60;
  }

  // إذا لم يحن موعد أي تذكير في هذه الساعة، نخرج فورًا بدون أي قراءات إضافية
  if (!shouldRunDaily && !shouldRunPreDeadline) {
    return;
  }

  // نجلب سجلات اليوم فقط (لا كل التاريخ!) عند الحاجة للتذكير اليومي
  const [students, tokenDocs, todayEntries] = await Promise.all([
    listFirestoreCollection(projectId, accessToken, 'students'),
    listFirestoreCollection(projectId, accessToken, 'push_tokens'),
    shouldRunDaily
      ? queryFirestoreByStringField(
          projectId,
          accessToken,
          'wird_entries',
          'date',
          nowParts.dateISO
        )
      : Promise.resolve([]),
  ]);

  const tokenDocByUid = new Map(
    tokenDocs.map((doc) => [doc.userId || doc.id, doc])
  );
  const httpsLink = resolveHttpsLink(env, '', '/');

  // 1) التذكير اليومي التلقائي لمن لم يسجل ورده اليوم
  if (shouldRunDaily) {
    const loggedToday = new Set(
      todayEntries
        .filter((e) => e.studentId && hasAnyCompletedCategory(e))
        .map((e) => e.studentId)
    );

    for (const student of students) {
      if (student.disabled === true || loggedToday.has(student.id)) continue;
      const title = dailyCfg.title || 'تذكير بالورد القرآني اليومي';
      const body = String(dailyCfg.bodyTemplate || '').replaceAll(
        '{name}',
        student.name || 'طالبنا الكريم'
      );

      await createFirestoreNotification(projectId, accessToken, {
        title,
        body,
        recipientId: student.id,
        url: '/',
      });

      const doc = tokenDocByUid.get(student.id);
      if (doc) {
        await dispatchToTokenDocs(
          projectId,
          accessToken,
          [doc],
          { title, body, url: '/', tag: `wird-daily-${nowParts.dateISO}` },
          httpsLink
        );
      }
    }
  }

  // 2) التنبيه التلقائي قبل انتهاء المهلة الأسبوعية
  if (shouldRunPreDeadline) {
    const title =
      preCfg.title || 'تنبيه: قرب انتهاء مهلة تسجيل الورد الأسبوعية';
    const body =
      preCfg.bodyTemplate ||
      'تبقّى وقت قصير قبل إغلاق تسجيل ورد هذا الأسبوع.';

    await createFirestoreNotification(projectId, accessToken, {
      title,
      body,
      recipientId: 'role:student',
      url: '/',
    });

    const studentTokenDocs = students
      .filter((s) => s.disabled !== true)
      .map((s) => tokenDocByUid.get(s.id))
      .filter(Boolean);

    await dispatchToTokenDocs(
      projectId,
      accessToken,
      studentTokenDocs,
      { title, body, url: '/', tag: `wird-deadline-${nowParts.dateISO}` },
      httpsLink
    );
  }
}

export default {
  async fetch(request, env) {
    const corsHeaders = buildCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);

    // نقطة فحص سريعة للتأكد من أن Cloudflare Worker يعمل ومتصل.
    // مع ?deep=1 يجرّب أيضًا الحصول على صلاحية Google (يكشف خطأ مفتاح Service Account)،
    // ويخبر هل نطاق الموقع الذي يطلب الفحص مسموح في ALLOWED_ORIGINS
    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      const origin = (request.headers.get('Origin') || '').replace(/\/+$/, '');
      const missing = [
        'FIREBASE_PROJECT_ID',
        'FIREBASE_WEB_API_KEY',
        'FIREBASE_CLIENT_EMAIL',
        'FIREBASE_PRIVATE_KEY',
      ].filter((name) => !env[name]);
      let oauth = null;
      if (url.searchParams.get('deep') === '1' && missing.length === 0) {
        try {
          await getGoogleAccessToken(env);
          oauth = { ok: true };
        } catch (err) {
          oauth = { ok: false, error: err instanceof Error ? err.message : 'OAuth error' };
        }
      }
      return new Response(
        JSON.stringify({
          ok: true,
          service: 'wird-push-worker',
          projectId: env.FIREBASE_PROJECT_ID || '',
          configured: missing.length === 0,
          missing,
          originAllowed: origin ? Boolean(corsHeaders['Access-Control-Allow-Origin']) : null,
          ...(oauth ? { oauth } : {}),
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (request.method !== 'POST' || url.pathname !== '/send-push') {
      return new Response(JSON.stringify({ error: 'Not Found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const authHeader = request.headers.get('Authorization') || '';
    const idToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    if (!idToken) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const senderUid = await verifyFirebaseIdToken(env, idToken);
    if (!senderUid) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const title =
      typeof payload.title === 'string' ? payload.title.trim().slice(0, 100) : '';
    const body =
      typeof payload.body === 'string' ? payload.body.trim().slice(0, 400) : '';
    const recipientId =
      typeof payload.recipientId === 'string'
        ? payload.recipientId.trim()
        : 'role:student';
    const safeUrl =
      typeof payload.url === 'string' && payload.url.startsWith('/')
        ? payload.url
        : '/';
    const tag =
      typeof payload.tag === 'string' && payload.tag.trim()
        ? payload.tag.trim().slice(0, 64)
        : `wird-${Date.now()}`;

    if (!title || !body) {
      return new Response(JSON.stringify({ error: 'Missing title or body' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const projectId = env.FIREBASE_PROJECT_ID;
    let accessToken;
    try {
      accessToken = await getGoogleAccessToken(env);
    } catch (err) {
      return new Response(
        JSON.stringify({
          error: 'OAuth configuration error',
          detail: err instanceof Error ? err.message : 'Unknown error',
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const isSelfTest = recipientId === senderUid;
    if (!isSelfTest) {
      const allowed = await isAuthorizedSender(projectId, accessToken, senderUid);
      if (!allowed) {
        return new Response(JSON.stringify({ error: 'Forbidden' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    const isDirectUid =
      recipientId !== 'all' &&
      !recipientId.startsWith('role:') &&
      !recipientId.startsWith('circle:');

    let targetDocs = [];
    if (isDirectUid) {
      // قراءة مستند رمز إشعار واحد فقط (1 read) — يشمل اختبار الإرسال إلى النفس
      const singleDoc = await getFirestoreDoc(
        projectId,
        accessToken,
        `push_tokens/${encodeURIComponent(recipientId)}`
      );
      if (singleDoc && extractUserTokens(singleDoc).length > 0) {
        targetDocs = [singleDoc];
      }
    } else {
      let circleMemberUids = null;
      if (recipientId.startsWith('circle:')) {
        const targetCircle = recipientId.slice(7).trim();
        const [students, supervisors] = await Promise.all([
          queryFirestoreByStringField(
            projectId,
            accessToken,
            'students',
            'circle',
            targetCircle
          ),
          queryFirestoreByStringField(
            projectId,
            accessToken,
            'supervisors',
            'circle',
            targetCircle
          ),
        ]);
        circleMemberUids = new Set([
          ...students.filter((s) => s.disabled !== true).map((s) => s.id),
          ...supervisors.filter((s) => s.disabled !== true).map((s) => s.id),
        ]);
      }

      const tokenDocs = recipientId.startsWith('role:')
        ? await queryFirestoreByStringField(
            projectId,
            accessToken,
            'push_tokens',
            'role',
            recipientId.slice(5).trim()
          )
        : await listFirestoreCollection(projectId, accessToken, 'push_tokens');

      targetDocs = tokenDocs.filter((doc) => {
        if (extractUserTokens(doc).length === 0) return false;
        const targetUid = doc.userId || doc.id;
        if (targetUid === senderUid && !(recipientId === 'all' && senderUid === SUPPORT_UID)) {
          return false;
        }
        if (circleMemberUids) return circleMemberUids.has(targetUid);
        return (
          recipientId === 'all' ||
          recipientId === targetUid ||
          recipientId === `role:${doc.role}`
        );
      });
    }

    const requestOrigin = request.headers.get('Origin') || '';
    const httpsLink = resolveHttpsLink(env, requestOrigin, safeUrl);
    const { sent, total, lastError } = await dispatchToTokenDocs(
      projectId,
      accessToken,
      targetDocs,
      { title, body, url: safeUrl, tag },
      httpsLink
    );

    return new Response(
      JSON.stringify({
        ok: true,
        sent,
        total,
        ...(sent === 0 && lastError ? { detail: lastError } : {}),
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  },

  async scheduled(_event, env, ctx) {
    ctx.waitUntil(runScheduledAutoNotifications(env));
  },
};

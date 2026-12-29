/**
 * UniverX Firebase Cloud Functions v2 — Hardened Server Backend.
 *
 * Endpoints:
 *   1. bootstrapPlatformAdmin — One-time platform admin provisioning with custom claims + permanent lock.
 *   2. createTeacherInvitation — CSPRNG 6-digit code creation with server-keyed HMAC lookup hash + identity binding.
 *   3. verifyTeacherCode — O(1) lookup, rate-limited, identity-bound, timing-safe atomic code redemption.
 *
 * DEPLOYMENT NOTE: Deploy separately via Firebase CLI (`firebase deploy --only functions`)
 * on a Blaze-enabled Firebase project. Never bundle or import inside the frontend Vite build.
 *
 * Required server environment variables (set via Firebase Secrets / Functions config):
 *   - ALLOWED_ORIGINS       Comma-separated allowlist of production web origins
 *   - INVITE_HMAC_SECRET    High-entropy secret for keyed HMAC-SHA256 `codeLookupHash`
 *   - BOOTSTRAP_ADMIN_EMAIL One-time bootstrap email allowed ONLY while `meta/bootstrap_lock.locked != true`
 */
import * as crypto from 'node:crypto';
import * as admin from 'firebase-admin';
import { onRequest } from 'firebase-functions/v2/https';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 5;
const MAX_CODE_ATTEMPTS_PER_INVITE = 5;

function parseAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS || '';
  return raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

function resolveCorsOrigins(): string[] | boolean {
  const configured = parseAllowedOrigins();
  if (configured.length > 0) return configured;
  // Deny cross-origin browser requests by default when ALLOWED_ORIGINS is omitted in production
  return process.env.FUNCTIONS_EMULATOR === 'true' ? true : false;
}

function getHmacSecret(): string {
  const secret = (process.env.INVITE_HMAC_SECRET || '').trim();
  if (!secret || secret.length < 32) {
    throw new Error('INVITE_HMAC_SECRET is missing or too short (min 32 chars).');
  }
  return secret;
}

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function computeLookupHmac(universityId: string, code: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${universityId.trim()}:${code.trim()}`)
    .digest('hex');
}

function computeFallbackLookupHash(universityId: string, code: string): string {
  return sha256Hex(`univerx-lookup:${universityId.trim()}:${code.trim()}`);
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

function generateSecureSixDigitCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function logStructured(level: 'info' | 'warn' | 'error', event: string, meta: Record<string, unknown>) {
  // Never log plaintext codes, passwords, tokens, or secrets
  const entry = JSON.stringify({
    level,
    event,
    ts: new Date().toISOString(),
    ...meta,
  });
  if (level === 'error') console.error(entry);
  else if (level === 'warn') console.warn(entry);
  else console.log(entry);
}

async function authenticateRequest(
  req: { headers: { authorization?: string } },
  res: { status: (code: number) => { json: (body: unknown) => void } }
): Promise<admin.auth.DecodedIdToken | null> {
  const authHeader = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match) {
    res.status(401).json({ ok: false, verified: false, error: 'Avtorizatsiya tokeni talab qilinadi.' });
    return null;
  }
  try {
    const decoded = await admin.auth().verifyIdToken(match[1], true);
    if (!decoded.email_verified) {
      res.status(403).json({ ok: false, verified: false, error: 'Email manzilingiz tasdiqlanishi kerak.' });
      return null;
    }
    return decoded;
  } catch {
    res.status(401).json({ ok: false, verified: false, error: 'Token yaroqsiz yoki muddati o‘tgan.' });
    return null;
  }
}

/**
 * 1. One-time controlled platform administrator bootstrap.
 * Grants Firebase custom claim `{ platformAdmin: true }`, writes `users/{uid}`,
 * and permanently locks `meta/bootstrap_lock` so email alone never grants admin again.
 */
export const bootstrapPlatformAdmin = onRequest({ cors: resolveCorsOrigins() }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Faqat POST so‘rovi qabul qilinadi.' });
    return;
  }

  const decoded = await authenticateRequest(req, res);
  if (!decoded) return;

  const expectedEmail = (process.env.BOOTSTRAP_ADMIN_EMAIL || '').trim().toLowerCase();
  if (!expectedEmail) {
    res.status(503).json({ ok: false, error: 'Bootstrap konfiguratsiyasi o‘rnatilmagan.' });
    return;
  }

  const callerEmail = (decoded.email || '').trim().toLowerCase();
  if (!callerEmail || callerEmail !== expectedEmail) {
    logStructured('warn', 'bootstrap.denied_email', { uid: decoded.uid });
    res.status(403).json({ ok: false, error: 'Ushbu amal uchun ruxsat yo‘q.' });
    return;
  }

  const lockRef = db.collection('meta').doc('bootstrap_lock');
  const userRef = db.collection('users').doc(decoded.uid);
  const now = new Date().toISOString();

  try {
    const outcome = await db.runTransaction(async (tx) => {
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists && lockSnap.data()?.locked === true) {
        return { status: 409, body: { ok: false, error: 'Bootstrap jarayoni allaqachon yakunlangan va qulflangan.' } };
      }

      const userSnap = await tx.get(userRef);
      const existingData = userSnap.exists ? userSnap.data() : {};
      tx.set(
        userRef,
        {
          uid: decoded.uid,
          displayName: existingData?.displayName || decoded.name || callerEmail.split('@')[0],
          role: 'platform_admin',
          status: 'active',
          universityId: existingData?.universityId || 'uni-tuit-main',
          updatedAt: now,
          createdAt: existingData?.createdAt || now,
        },
        { merge: true }
      );
      tx.set(lockRef, {
        locked: true,
        bootstrappedByUid: decoded.uid,
        lockedAt: now,
      });
      tx.set(db.collection('auditLogs').doc(`log_bootstrap_${Date.now()}`), {
        universityId: existingData?.universityId || 'uni-tuit-main',
        actorId: decoded.uid,
        actorName: String(decoded.name || callerEmail),
        action: 'platform.bootstrap_locked',
        targetType: 'meta',
        targetId: 'bootstrap_lock',
        details: 'One-time platform admin provisioned and bootstrap lock engaged.',
        createdAt: now,
      });
      return { status: 200, body: { ok: true, locked: true, role: 'platform_admin' } };
    });

    if (outcome.status === 200) {
      await admin.auth().setCustomUserClaims(decoded.uid, {
        ...(decoded.claims || {}),
        platformAdmin: true,
      });
      logStructured('info', 'bootstrap.completed', { uid: decoded.uid });
    }
    res.status(outcome.status).json(outcome.body);
  } catch (err) {
    logStructured('error', 'bootstrap.error', { uid: decoded.uid, err: String(err) });
    res.status(500).json({ ok: false, error: 'Serverda kutilmagan xatolik yuz berdi.' });
  }
});

/**
 * 2. Server-side teacher invitation creator using keyed HMAC-SHA256 lookup hashes.
 * Returns the plaintext 6-digit code ONCE in the HTTP response; never stores it.
 */
export const createTeacherInvitation = onRequest({ cors: resolveCorsOrigins() }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Faqat POST so‘rovi qabul qilinadi.' });
    return;
  }

  const decoded = await authenticateRequest(req, res);
  if (!decoded) return;

  let hmacSecret: string;
  try {
    hmacSecret = getHmacSecret();
  } catch {
    res.status(503).json({ ok: false, error: 'Taklif kodi server kaliti sozlanmagan.' });
    return;
  }

  const callerSnap = await db.collection('users').doc(decoded.uid).get();
  if (!callerSnap.exists) {
    res.status(403).json({ ok: false, error: 'Foydalanuvchi profili topilmadi.' });
    return;
  }
  const caller = callerSnap.data()!;
  const isPlatform = decoded.platformAdmin === true || caller.role === 'platform_admin';
  const canIssue =
    caller.status === 'active' &&
    (isPlatform || caller.role === 'university_owner' || caller.role === 'university_admin');

  if (!canIssue) {
    res.status(403).json({ ok: false, error: 'Taklif kodi yaratish uchun ruxsat yetarli emas.' });
    return;
  }

  const universityId = isPlatform && req.body?.universityId
    ? String(req.body.universityId).trim()
    : String(caller.universityId || '').trim();
  const facultyId = String(req.body?.facultyId || '').trim().slice(0, 80);
  const departmentId = String(req.body?.departmentId || '').trim().slice(0, 80);
  const departmentLabel = String(req.body?.departmentLabel || '').trim().slice(0, 120);
  const invitedEmail = String(req.body?.invitedEmail || '').trim().toLowerCase().slice(0, 160);
  const unassignedApproved = req.body?.unassignedApproved === true;
  const note = String(req.body?.note || '').trim().slice(0, 180);
  const ttlHours = Math.min(168, Math.max(1, Number(req.body?.ttlHours) || 72));

  if (!universityId || departmentLabel.length < 2) {
    res.status(400).json({ ok: false, error: 'Universitet va kafedra nomi kiritilishi shart.' });
    return;
  }
  if (!invitedEmail && !unassignedApproved) {
    res.status(400).json({
      ok: false,
      error: 'O‘qituvchi email manzilini kiriting yoki biriktirilmagan taklif siyosatini tasdiqlang.',
    });
    return;
  }

  const plaintext = generateSecureSixDigitCode();
  const salt = crypto.randomBytes(16).toString('hex');
  const codeHash = sha256Hex(`${salt}:${plaintext}`);
  const codeLookupHash = computeLookupHmac(universityId, plaintext, hmacSecret);
  const now = Date.now();
  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(now + ttlHours * 3600 * 1000).toISOString();
  const id = `ti_${now}_${salt.slice(0, 6)}`;

  const record = {
    universityId,
    facultyId,
    departmentId,
    departmentLabel,
    invitedEmail,
    unassignedApproved,
    note,
    codeLookupHash,
    codeHash,
    salt,
    status: 'active',
    expiresAt,
    maxAttempts: MAX_CODE_ATTEMPTS_PER_INVITE,
    attemptCount: 0,
    createdByUid: decoded.uid,
    createdByName: String(caller.displayName || decoded.name || decoded.uid),
    createdAt,
  };

  try {
    const batch = db.batch();
    batch.set(db.collection('teacherInvitations').doc(id), record);
    batch.set(db.collection('auditLogs').doc(`log_ti_${now}_${decoded.uid.slice(0, 6)}`), {
      universityId,
      actorId: decoded.uid,
      actorName: record.createdByName,
      action: 'teacher_invitation.created_server',
      targetType: 'teacherInvitation',
      targetId: id,
      details: `Created HMAC-indexed teacher invitation for ${departmentLabel}${invitedEmail ? ' (email-bound)' : ' (unassigned-approved)'}.`,
      createdAt,
    });
    await batch.commit();

    logStructured('info', 'teacher_invitation.created', { id, universityId, emailBound: Boolean(invitedEmail) });
    res.status(201).json({
      ok: true,
      id,
      code: plaintext, // Returned ONCE only; never stored
      expiresAt,
      departmentLabel,
    });
  } catch (err) {
    logStructured('error', 'teacher_invitation.create_error', { uid: decoded.uid, err: String(err) });
    res.status(500).json({ ok: false, error: 'Taklif kodini saqlashda xatolik yuz berdi.' });
  }
});

/**
 * 3. O(1) rate-limited, identity-bound, atomic teacher invitation redemption.
 */
export const verifyTeacherCode = onRequest({ cors: resolveCorsOrigins() }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ verified: false, error: 'Faqat POST so‘rovi qabul qilinadi.' });
    return;
  }

  const decoded = await authenticateRequest(req, res);
  if (!decoded) return;

  const rawCode = String(req.body?.code || '').trim();
  const requestedUniversityId = String(req.body?.universityId || '').trim().slice(0, 80);
  if (!/^\d{6}$/.test(rawCode)) {
    res.status(400).json({ verified: false, error: 'Kod 6 xonali raqamdan iborat bo‘lishi kerak.' });
    return;
  }

  const uid = decoded.uid;
  const callerEmail = (decoded.email || '').trim().toLowerCase();
  const now = Date.now();
  const rateRef = db.collection('teacherVerifyAttempts').doc(uid);

  const hmacSecret = (process.env.INVITE_HMAC_SECRET || '').trim();
  const lookupHashes: string[] = [];
  if (requestedUniversityId) {
    if (hmacSecret.length >= 32) {
      lookupHashes.push(computeLookupHmac(requestedUniversityId, rawCode, hmacSecret));
    }
    lookupHashes.push(computeFallbackLookupHash(requestedUniversityId, rawCode));
  }

  try {
    const result = await db.runTransaction(async (tx) => {
      // 1. Atomic rate-limit check per UID
      const rateSnap = await tx.get(rateRef);
      const rateData = rateSnap.exists ? rateSnap.data() : null;
      const windowStart = Number(rateData?.windowStart || now);
      const inWindow = now - windowStart < RATE_LIMIT_WINDOW_MS;
      const attempts = inWindow ? Number(rateData?.attempts || 0) : 0;

      if (attempts >= RATE_LIMIT_MAX_ATTEMPTS) {
        return {
          status: 429,
          body: { verified: false, error: 'Juda ko‘p urinish. 15 daqiqadan so‘ng qayta urinib ko‘ring.' },
        };
      }

      // Update attempt counter immediately
      tx.set(
        rateRef,
        {
          windowStart: inWindow ? windowStart : now,
          attempts: attempts + 1,
          updatedAt: new Date(now).toISOString(),
        },
        { merge: true }
      );

      // 2. Check caller user status & university binding
      const userRef = db.collection('users').doc(uid);
      const userSnap = await tx.get(userRef);
      const existingUser = userSnap.exists ? userSnap.data()! : null;
      if (existingUser?.status === 'suspended') {
        return {
          status: 403,
          body: { verified: false, error: 'Hisobingiz bloklangan. Ma’muriyat bilan bog‘laning.' },
        };
      }

      const targetUniId = requestedUniversityId || String(existingUser?.universityId || '');
      if (!targetUniId) {
        return {
          status: 400,
          body: { verified: false, error: 'Tasdiqlash uchun universitetni tanlang.' },
        };
      }

      // Reject cross-university overwrite if user already active in another university
      if (
        existingUser &&
        existingUser.status === 'active' &&
        existingUser.universityId &&
        existingUser.universityId !== targetUniId
      ) {
        return {
          status: 403,
          body: { verified: false, error: 'Boshqa universitet taklif kodidan foydalanish mumkin emas.' },
        };
      }

      // 3. O(1) indexed lookup by `codeLookupHash` (scales to thousands of invitations)
      const candidates: string[] = [...lookupHashes];
      if (candidates.length === 0) {
        if (hmacSecret.length >= 32) {
          candidates.push(computeLookupHmac(targetUniId, rawCode, hmacSecret));
        }
        candidates.push(computeFallbackLookupHash(targetUniId, rawCode));
      }

      let matchedDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null;
      for (const lookupHash of candidates) {
        const snap = await tx.get(
          db
            .collection('teacherInvitations')
            .where('universityId', '==', targetUniId)
            .where('codeLookupHash', '==', lookupHash)
            .where('status', '==', 'active')
            .limit(5)
        );
        for (const d of snap.docs) {
          const data = d.data();
          const salt = String(data.salt || '');
          const storedHash = String(data.codeHash || '');
          const computed = sha256Hex(`${salt}:${rawCode}`);
          if (storedHash && timingSafeHexEqual(storedHash, computed)) {
            matchedDoc = d;
            break;
          }
        }
        if (matchedDoc) break;
      }

      if (!matchedDoc) {
        logStructured('warn', 'teacher_code.invalid_attempt', { uid, universityId: targetUniId });
        return {
          status: 404,
          body: { verified: false, error: 'Tasdiqlash kodi noto‘g‘ri yoki faol emas.' },
        };
      }

      const inv = matchedDoc.data();
      const invAttempts = Number(inv.attemptCount || 0);
      const maxAttempts = Number(inv.maxAttempts || MAX_CODE_ATTEMPTS_PER_INVITE);
      if (invAttempts >= maxAttempts) {
        tx.update(matchedDoc.ref, { status: 'revoked', revokedAt: new Date(now).toISOString() });
        return {
          status: 403,
          body: { verified: false, error: 'Ushbu kod bo‘yicha maksimal urinishlar tugagan.' },
        };
      }

      const expiresAtMs = Date.parse(String(inv.expiresAt || ''));
      if (!Number.isFinite(expiresAtMs) || expiresAtMs < now) {
        tx.update(matchedDoc.ref, { status: 'expired' });
        return {
          status: 403,
          body: { verified: false, error: 'Tasdiqlash kodining amal qilish muddati tugagan.' },
        };
      }

      // 4. Identity binding check (prevent stolen code abuse)
      const invitedEmail = String(inv.invitedEmail || '').trim().toLowerCase();
      if (invitedEmail) {
        if (callerEmail !== invitedEmail) {
          tx.update(matchedDoc.ref, { attemptCount: invAttempts + 1 });
          logStructured('warn', 'teacher_code.identity_mismatch', { uid, invitationId: matchedDoc.id });
          return {
            status: 403,
            body: { verified: false, error: 'Tasdiqlash kodi noto‘g‘ri yoki bu hisob uchun berilmagan.' },
          };
        }
      } else if (inv.unassignedApproved !== true) {
        return {
          status: 403,
          body: { verified: false, error: 'Bu taklif kodi ma’muriyat tomonidan tasdiqlanmagan.' },
        };
      }

      const isoNow = new Date(now).toISOString();
      // 5. Atomic single-use consumption
      tx.update(matchedDoc.ref, {
        status: 'used',
        usedByUid: uid,
        usedAt: isoNow,
      });

      const currentRole = String(existingUser?.role || 'student');
      const currentVerifiedRoles = Array.isArray(existingUser?.verifiedRoles)
        ? (existingUser!.verifiedRoles as string[])
        : [];
      const nextVerifiedRoles = Array.from(new Set([...currentVerifiedRoles, 'teacher']));
      const nextPrimaryRole =
        currentRole === 'student' || !currentRole ? 'teacher' : currentRole;

      tx.set(
        userRef,
        {
          uid,
          displayName: String(existingUser?.displayName || decoded.name || callerEmail.split('@')[0]),
          role: nextPrimaryRole,
          verifiedRoles: nextVerifiedRoles,
          status: 'active',
          universityId: String(inv.universityId || targetUniId),
          facultyId: String(inv.facultyId || existingUser?.facultyId || ''),
          departmentId: String(inv.departmentId || existingUser?.departmentId || ''),
          department: String(inv.departmentLabel || existingUser?.department || ''),
          createdAt: String(existingUser?.createdAt || isoNow),
          updatedAt: isoNow,
        },
        { merge: true }
      );

      tx.set(db.collection('auditLogs').doc(`log_tc_${now}_${uid.slice(0, 6)}`), {
        universityId: String(inv.universityId || targetUniId),
        actorId: uid,
        actorName: String(decoded.name || callerEmail || uid),
        action: 'teacher_code.redeemed',
        targetType: 'teacherInvitation',
        targetId: matchedDoc.id,
        details: `Verified 6-digit invitation and granted teacher authority (${inv.departmentLabel || ''}).`,
        createdAt: isoNow,
      });

      return {
        status: 200,
        body: {
          verified: true,
          role: nextPrimaryRole,
          verifiedRoles: nextVerifiedRoles,
          universityId: String(inv.universityId || targetUniId),
          facultyId: String(inv.facultyId || ''),
          departmentId: String(inv.departmentId || ''),
        },
      };
    });

    res.status(result.status).json(result.body);
  } catch (err) {
    logStructured('error', 'teacher_code.error', { uid, err: String(err) });
    res.status(500).json({ verified: false, error: 'Serverda kutilmagan xatolik yuz berdi.' });
  }
});

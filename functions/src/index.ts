/**
 * UniverX Firebase Cloud Functions v2 — Secure Teacher Code Verification Backend.
 *
 * IMPORTANT: Deploy this package separately using Firebase CLI (`firebase deploy --only functions`)
 * on a Blaze-enabled Firebase project. It is intentionally NOT bundled inside the frontend
 * or AI Studio preview server.
 *
 * Endpoint contract (POST with Authorization: Bearer <Firebase ID Token>):
 *   Body: { code: "123456", universityId?: string }
 *   Responses:
 *     200: { verified: true, role: "teacher", universityId, facultyId, departmentId }
 *     400/401/403/404/429: { verified: false, error: "<Uzbek error message>" }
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

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

export const verifyTeacherCode = onRequest({ cors: true }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ verified: false, error: 'Faqat POST so‘rovi qabul qilinadi.' });
    return;
  }

  const authHeader = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match) {
    res.status(401).json({ verified: false, error: 'Avtorizatsiya tokeni talab qilinadi.' });
    return;
  }

  let decoded: admin.auth.DecodedIdToken;
  try {
    decoded = await admin.auth().verifyIdToken(match[1]);
  } catch {
    res.status(401).json({ verified: false, error: 'Token yaroqsiz yoki muddati o‘tgan.' });
    return;
  }

  const rawCode = String(req.body?.code || '').trim();
  if (!/^\d{6}$/.test(rawCode)) {
    res.status(400).json({ verified: false, error: 'Kod 6 xonali raqamdan iborat bo‘lishi kerak.' });
    return;
  }

  const uid = decoded.uid;
  const now = Date.now();
  const rateRef = db.collection('teacherVerifyAttempts').doc(uid);

  try {
    const result = await db.runTransaction(async (tx) => {
      const rateSnap = await tx.get(rateRef);
      const rateData = rateSnap.exists ? rateSnap.data() : null;
      const windowStart = rateData?.windowStart || now;
      const inWindow = now - windowStart < RATE_LIMIT_WINDOW_MS;
      const attempts = inWindow ? Number(rateData?.attempts || 0) : 0;

      if (attempts >= RATE_LIMIT_MAX_ATTEMPTS) {
        return {
          status: 429,
          body: {
            verified: false,
            error: 'Juda ko‘p urinish. 15 daqiqadan so‘ng qayta urinib ko‘ring.',
          },
        };
      }

      const activeSnap = await tx.get(
        db.collection('teacherInvitations').where('status', '==', 'active').limit(100)
      );

      let matchedDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null;
      for (const d of activeSnap.docs) {
        const data = d.data();
        const salt = String(data.salt || '');
        const storedHash = String(data.codeHash || '');
        const computed = sha256Hex(`${salt}:${rawCode}`);
        if (storedHash && timingSafeHexEqual(storedHash, computed)) {
          matchedDoc = d;
          break;
        }
      }

      // Update rate-limit counter on every attempt
      tx.set(
        rateRef,
        {
          windowStart: inWindow ? windowStart : now,
          attempts: attempts + 1,
          updatedAt: new Date(now).toISOString(),
        },
        { merge: true }
      );

      if (!matchedDoc) {
        return {
          status: 404,
          body: { verified: false, error: 'Tasdiqlash kodi noto‘g‘ri yoki faol emas.' },
        };
      }

      const inv = matchedDoc.data();
      const expiresAtMs = Date.parse(String(inv.expiresAt || ''));
      if (!Number.isFinite(expiresAtMs) || expiresAtMs < now) {
        tx.update(matchedDoc.ref, { status: 'expired' });
        return {
          status: 403,
          body: { verified: false, error: 'Tasdiqlash kodining amal qilish muddati tugagan.' },
        };
      }

      const isoNow = new Date(now).toISOString();
      // Atomic single-use consumption
      tx.update(matchedDoc.ref, {
        status: 'used',
        usedByUid: uid,
        usedAt: isoNow,
      });

      const userRef = db.collection('users').doc(uid);
      tx.set(
        userRef,
        {
          uid,
          role: 'teacher',
          status: 'active',
          universityId: String(inv.universityId || ''),
          facultyId: String(inv.facultyId || ''),
          departmentId: String(inv.departmentId || ''),
          department: String(inv.departmentLabel || ''),
          updatedAt: isoNow,
        },
        { merge: true }
      );

      const logRef = db.collection('auditLogs').doc(`log_tc_${now}_${uid.slice(0, 6)}`);
      tx.set(logRef, {
        universityId: String(inv.universityId || ''),
        actorId: uid,
        actorName: String(decoded.name || decoded.email || uid),
        action: 'teacher_code.redeemed',
        targetType: 'teacherInvitation',
        targetId: matchedDoc.id,
        details: `Verified 6-digit code and granted teacher role (${inv.departmentLabel || ''}).`,
        createdAt: isoNow,
      });

      return {
        status: 200,
        body: {
          verified: true,
          role: 'teacher',
          universityId: String(inv.universityId || ''),
          facultyId: String(inv.facultyId || ''),
          departmentId: String(inv.departmentId || ''),
        },
      };
    });

    res.status(result.status).json(result.body);
  } catch (err) {
    console.error('verifyTeacherCode error:', err);
    res.status(500).json({ verified: false, error: 'Serverda kutilmagan xatolik yuz berdi.' });
  }
});

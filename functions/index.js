"use strict";

const crypto = require("crypto");
const admin = require("firebase-admin");
const functions = require("firebase-functions");

admin.initializeApp();

const db = admin.firestore();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 20;

function clean(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  return String(value);
}

function pick(obj, keys) {
  for (const key of keys) {
    if (obj && obj[key] !== undefined && obj[key] !== null && obj[key] !== "") return clean(obj[key]);
  }
  return null;
}

function pickMap(obj) {
  const out = {};
  if (!obj || typeof obj !== "object") return out;

  for (const [key, value] of Object.entries(obj)) {
    const safeKey = String(key).slice(0, 120);
    if (value && typeof value === "object") {
      out[safeKey] = {
        total: pick(value, ["total", "total_marks", "marks", "value", "obtained"]),
        grade: pick(value, ["grade"]),
        gpa: pick(value, ["gpa", "gp"])
      };
    } else {
      out[safeKey] = clean(value);
    }
  }
  return out;
}

// Only return fields the transcript actually needs.
function publicStudent(data) {
  return {
    name: pick(data, ["name", "student_name"]),
    roll: pick(data, ["roll", "roll_no", "rollNo"]),
    className: pick(data, ["class", "class_name", "className"]),
    academicYear: pick(data, ["academic_year", "year"])
  };
}

function publicResult(data) {
  const subjects = {};
  const source = data && data.subjects && typeof data.subjects === "object" ? data.subjects : {};

  for (const [name, value] of Object.entries(source)) {
    if (!value || typeof value !== "object") continue;
    subjects[String(name).slice(0, 120)] = {
      order: typeof value.order === "number" ? value.order : null,
      full_marks: clean(value.full_marks),
      highest_in_class: clean(value.highest_in_class),
      exams: pickMap(value.exams),
      term_summary: pickMap(value.term_summary)
    };
  }

  return {
    academicYear: pick(data, ["academic_year", "year"]),
    subjects
  };
}

async function checkRateLimit(ip, studentId) {
  const key = crypto.createHash("sha256").update(`${ip}|${studentId}`).digest("hex");
  const ref = db.collection("rateLimits").doc(key);
  const now = Date.now();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() : null;
    const inWindow = data && Number(data.windowStart) > now - WINDOW_MS;
    const count = inWindow ? Number(data.count || 0) + 1 : 1;

    if (count > MAX_ATTEMPTS) {
      throw new functions.https.HttpsError(
        "resource-exhausted",
        "Too many result lookups. Please try again later."
      );
    }

    tx.set(ref, {
      count,
      windowStart: now,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
  });
}

/**
 * Callable result lookup.
 * The client never reads students/{id} or results/{id} directly.
 */
exports.lookupResult = functions.https.onCall(async (data, context) => {
  const studentId = typeof data && typeof data.studentId === "string" ? data.studentId.trim() : "";
  const dob = typeof data && typeof data.dob === "string" ? data.dob.trim() : "";

  if (!/^[A-Za-z0-9_-]{1,64}$/.test(studentId)) {
    throw new functions.https.HttpsError("invalid-argument", "Invalid Student ID.");
  }
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(dob)) {
    throw new functions.https.HttpsError("invalid-argument", "Please enter the date of birth as DD/MM/YYYY.");
  }

  await checkRateLimit(context.ip || "unknown", studentId);

  const [studentSnap, resultSnap] = await Promise.all([
    db.collection("students").doc(studentId).get(),
    db.collection("results").doc(studentId).get()
  ]);

  if (!studentSnap.exists || studentSnap.data().dob !== dob) {
    throw new functions.https.HttpsError("not-found", "Invalid Student ID or Date of Birth.");
  }
  if (!resultSnap.exists) {
    throw new functions.https.HttpsError("not-found", "Your result has not been published yet.");
  }

  return {
    studentId,
    student: publicStudent(studentSnap.data()),
    result: publicResult(resultSnap.data())
  };
});

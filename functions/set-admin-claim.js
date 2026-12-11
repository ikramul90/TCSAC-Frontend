"use strict";

// Run with:
//   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccount.json node set-admin-claim.js admin@example.com

const admin = require("firebase-admin");

const email = process.argv[2];
if (!email) {
  console.error("Usage: node set-admin-claim.js <admin-email>");
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.applicationDefault()
});

(async () => {
  const user = await admin.auth().getUserByEmail(email);
  await admin.auth().setCustomUserClaims(user.uid, { admin: true });
  console.log(`Admin claim granted to ${user.email} (${user.uid}).`);
  console.log("Ask the user to sign out and sign in again.");
})().catch((error) => {
  console.error("Could not set admin claim:", error.message || error);
  process.exit(1);
});

# TCSAC website (static frontend + Firebase backend)

Static, GitHub Pages–ready website with Firebase-backed notices, enquiries, site settings and a private result lookup.

## Files

- `home.html`, `about.html`, `academics.html`, `admission.html`, `notices.html`, `gallery.html`, `contact.html`, `result.html`, `404.html`
- `admin.html` — admin panel (Firebase Auth + Firestore)
- `style.css`, `site.js`
- `firestore.rules` — database access rules
- `functions/` — Cloud Function for secure result lookup and admin-claim helper
- `firebase.json`, `.firebaserc` — Firebase CLI config
- `.nojekyll` — GitHub Pages config

## 1. Configure the site

Edit `site.js` and update the `SITE` object:

- `name`, `tagline`, `address`, `phone`, `email`, `hours`, `principal`
- `firebase` config (already set to `tcsac-1`; change if you use another project)

These values can later be overridden from **Admin → Site Info**, which writes to `site/info`.

> **Still needed before launch:** replace all demo text (name/address/phone/email/principal/stats), add real logo and photos to `assets/img/`, and replace the map placeholder in `contact.html`.

## 2. Firebase setup

1. In Firebase Console → Authentication, enable **Email/Password**.
2. Create the admin user.
3. Grant that user the admin custom claim:

   ```bash
   cd functions
   npm install
   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccount.json node set-admin-claim.js admin@example.com
   ```

   `serviceAccount.json` must be a Firebase Admin SDK service-account key. It is gitignored — never commit it.

4. Ask the admin user to **sign out and sign in again** so the claim is refreshed.

## 3. Deploy rules and functions

Requires the Firebase CLI and a Blaze (pay-as-you-go) project for Cloud Functions.

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only firestore:rules,functions
```

Adjust `.firebaserc` if your project ID is not `tcsac-1`.

## 4. Publish the site

Push to GitHub and enable GitHub Pages from the `main` branch root. `.nojekyll` and `404.html` are included.

If using a custom domain, add a `CNAME` file containing the domain.

## 5. Result lookup security

`students/{id}` and `results/{id}` are **not readable or writable from the browser**. All browser access goes through the `lookupResult` Cloud Function, which validates Student ID + DOB, applies rate limiting, and returns only transcript fields.

The desktop sync app must write `students` and `results` with the **Firebase Admin SDK** (service account), because client rules deny those collections. Ensure the stored DOB format is exactly `DD/MM/YYYY`, e.g. `15/08/2009`.

## 6. Admin access rule

Admin access uses a Firebase Auth custom claim `{ admin: true }`, checked both in `firestore.rules` and in `admin.html`. No UID is hardcoded in the rules.

## 7. Enquiries

Admission and contact forms write to `enquiries/{id}`. Anyone can create a valid submission; only an admin can read, update or delete them. The 30-second cooldown in the browser is only a UX aid — the Cloud Function/rules provide the real protection for result lookups; consider Firebase App Check for additional enquiry spam protection.

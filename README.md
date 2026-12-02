# Institute website (static, GitHub Pages ready)

## Files
- index.html        Home / landing page
- about.html, academics.html, admission.html, notices.html, gallery.html, contact.html
- result.html       Student result viewer (Firestore: students/{id}, results/{id})
- admin.html        Admin panel (Firebase Auth + Firestore)
- 404.html
- assets/css/style.css, assets/js/site.js, assets/img/

## Set up
1. Open assets/js/site.js and edit SITE (name, phone, email, firebase config).
2. Firebase Console > Authentication > enable Email/Password, then create ONE admin user.
3. Copy that user's UID into firestore.rules (isAdmin) and publish the rules.
   (Keep your existing write rule for students/results if your desktop app syncs from the client.)
4. Push the folder to GitHub and enable Pages. Open /admin.html to sign in.

## Photos
Every photo/logo slot is an <img src=""> inside a grey placeholder box. Paste a path later, e.g.
<img src="assets/img/campus.jpg" alt="Campus">  - the placeholder disappears automatically.
Logo slots are in the header and footer (search for alt="Logo").

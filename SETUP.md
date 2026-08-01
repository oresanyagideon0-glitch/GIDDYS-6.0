# Giddys launch checklist

The app now uses the Firebase project already configured in `app.js`; you do not need to create a new project.

## Actions to complete in your accounts

1. In Firebase Authentication, enable **Email/Password** sign-in and add your deployed domain under **Authorized domains**.
2. In Firestore Database, publish the rules in `firestore.rules`. The app now writes the authenticated user's `userId` with every new score, which these rules require.
3. Rotate the JSONBin master key that was previously placed in the old HTML file. Do not put a replacement master key in this project.
4. For the current cloud-question loader to work, make the JSONBin question bin available for public read only. If questions must remain private, replace JSONBin with a Firebase Function or server endpoint before public launch.
5. Serve the project from a real HTTPS host (for example Firebase Hosting). Do not run it by opening `index.html` directly from a folder; authentication and offline installation need a web address.

## JSONBin question structure

The current loader expects one record with subject arrays:

```json
{
  "physics": [
    {
      "q": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Option B",
      "explanation": "A short, verified explanation."
    }
  ],
  "chemistry": [],
  "mathematics": []
}
```

Invalid question entries are skipped safely. When the cloud source is unavailable, the app uses its small local practice bank instead.

## Before scaling the question bank

JSONBin is suitable only for a small prototype. For large or licensed question banks, put questions in a managed database and let a secure backend choose and mark quiz questions. Do not send answer keys or privileged service keys to the browser.

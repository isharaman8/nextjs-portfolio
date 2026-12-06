// Browser-side Firebase. These keys identify the project and are public by design;
// what keeps it safe is the authorized-domains list in the Firebase console.
import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'

// NEXT_PUBLIC_ vars must be referenced literally so Next.js can inline them
const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

export const isFirebaseEnabled = Object.values(config).every(Boolean)

// Null when the Firebase env vars are missing; comments are then read-only
export function getFirebaseAuth() {
    if (!isFirebaseEnabled) return null

    const app = getApps().length > 0 ? getApp() : initializeApp(config)
    return getAuth(app)
}

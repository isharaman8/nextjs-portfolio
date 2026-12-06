import type { NextApiRequest } from 'next'
import { getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

export interface FirebaseUser {
    uid: string
    name: string
    photoUrl: string | null
}

// Verifying ID tokens only needs the project id (Google's public keys do the rest), so no service account
const getProjectId = () => process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID

export function isFirebaseConfigured() {
    return Boolean(getProjectId())
}

function getAdminAuth() {
    const projectId = getProjectId()
    if (!projectId) return null

    const app = getApps()[0] ?? initializeApp({ projectId })
    return getAuth(app)
}

// Reads "Authorization: Bearer <Firebase ID token>"; null when it's missing, expired or forged
export async function getRequestUser(req: NextApiRequest): Promise<FirebaseUser | null> {
    const auth = getAdminAuth()
    const header = req.headers.authorization
    if (!auth || !header?.startsWith('Bearer ')) return null

    try {
        const decoded = await auth.verifyIdToken(header.slice('Bearer '.length))
        return {
            uid: decoded.uid,
            name: decoded.name || 'Anonymous reader',
            photoUrl: decoded.picture ?? null,
        }
    } catch {
        return null
    }
}

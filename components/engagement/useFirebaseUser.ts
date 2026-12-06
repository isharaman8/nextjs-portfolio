import { useEffect, useState } from 'react'
import { FirebaseError } from 'firebase/app'
import { GoogleAuthProvider, User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'

import { getFirebaseAuth, isFirebaseEnabled } from '../../lib/firebaseClient'

// Closing the popup isn't an error worth showing
const IGNORED_SIGN_IN_ERRORS = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']

// Readable messages for errors a reader can hit; the first three mean the Firebase console setup is incomplete
const SIGN_IN_ERROR_MESSAGES: Record<string, string> = {
    'auth/configuration-not-found': 'Sign-in is not set up yet. Please try again later.',
    'auth/operation-not-allowed': 'Google sign-in is not enabled yet. Please try again later.',
    'auth/unauthorized-domain': 'Sign-in is not allowed on this domain yet.',
    'auth/popup-blocked': 'Your browser blocked the sign-in popup. Allow popups for this site and try again.',
    'auth/network-request-failed': 'Network error. Check your connection and try again.',
}

const toSignInError = (error: unknown) => {
    if (!(error instanceof FirebaseError)) return error
    // keep the raw code in the console for debugging
    console.error(error)
    return new Error(SIGN_IN_ERROR_MESSAGES[error.code] ?? 'Sign-in failed. Please try again.')
}

export default function useFirebaseUser() {
    const [user, setUser] = useState<User | null>(null)
    // Without Firebase there's no auth state to wait for
    const [isReady, setIsReady] = useState(!isFirebaseEnabled)

    useEffect(() => {
        const auth = getFirebaseAuth()
        if (!auth) return
        return onAuthStateChanged(auth, (nextUser) => {
            setUser(nextUser)
            setIsReady(true)
        })
    }, [])

    const signInWithGoogle = async () => {
        const auth = getFirebaseAuth()
        if (!auth) return

        try {
            await signInWithPopup(auth, new GoogleAuthProvider())
        } catch (error) {
            const isIgnored =
                error instanceof FirebaseError && IGNORED_SIGN_IN_ERRORS.includes(error.code)
            if (!isIgnored) throw toSignInError(error)
        }
    }

    const signOutUser = async () => {
        const auth = getFirebaseAuth()
        if (auth) await signOut(auth)
    }

    return { user, isReady, signInWithGoogle, signOutUser }
}

import type { User } from 'firebase/auth'

import type { Comment, CommentsResponse } from '../../lib/commentTypes'
import type { Reaction, ReactionSummary } from '../../lib/reactionTypes'

// fetch wrapper that sends the reader's Firebase ID token (refreshed by the SDK when stale)
async function request<T>({
    url,
    method,
    user,
    body,
}: {
    url: string
    method: 'GET' | 'POST' | 'PUT' | 'DELETE'
    user?: User | null
    body?: unknown
}): Promise<T> {
    const headers: Record<string, string> = {}
    if (body) headers['Content-Type'] = 'application/json'
    if (user) headers.Authorization = `Bearer ${await user.getIdToken()}`

    const response = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
    })
    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
        throw new Error(data.error || `Request failed (${response.status})`)
    }
    return data as T
}

export function fetchComments({ postId }: { postId: string }) {
    return request<CommentsResponse>({ url: `/api/posts/${postId}/comments`, method: 'GET' })
}

export function postComment({ postId, user, body }: { postId: string; user: User; body: string }) {
    return request<Comment>({
        url: `/api/posts/${postId}/comments`,
        method: 'POST',
        user,
        body: { body },
    })
}

export function removeComment({ id, user }: { id: string; user: User | null }) {
    return request<{ success: true }>({ url: `/api/comments/${id}`, method: 'DELETE', user })
}

// Sends the token when signed in, so the response includes the reader's own reaction
export function fetchReactions({ postId, user }: { postId: string; user: User | null }) {
    return request<ReactionSummary>({ url: `/api/posts/${postId}/reactions`, method: 'GET', user })
}

export function saveReaction({
    postId,
    user,
    reaction,
}: {
    postId: string
    user: User
    reaction: Reaction | null
}) {
    return request<ReactionSummary>({
        url: `/api/posts/${postId}/reactions`,
        method: 'PUT',
        user,
        body: { reaction },
    })
}

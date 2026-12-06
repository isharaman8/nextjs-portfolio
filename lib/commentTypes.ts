// Shared by server code and client components, so it must not import the mongodb driver
export const MAX_COMMENT_LENGTH = 2000

// Serializable shape passed through API responses
export interface Comment {
    id: string
    postId: string
    authorUid: string
    authorName: string
    authorPhotoUrl: string | null
    body: string
    createdAt: string
}

export interface CommentsResponse {
    comments: Comment[]
    // true when the request carries the admin cookie, so the UI can offer delete on every comment
    isAdmin: boolean
}

// Returns the trimmed body, or an error message
export function parseCommentBody(value: unknown): { body: string } | { error: string } {
    const body = typeof value === 'string' ? value.trim() : ''
    if (!body) return { error: 'Comment cannot be empty' }
    if (body.length > MAX_COMMENT_LENGTH) {
        return { error: `Comments must be ${MAX_COMMENT_LENGTH} characters or fewer` }
    }
    return { body }
}

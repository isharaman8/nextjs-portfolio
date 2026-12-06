// Shared by server code and client components, so it must not import the mongodb driver
export type Reaction = 'like' | 'dislike'

export interface ReactionSummary {
    likes: number
    dislikes: number
    // the signed-in reader's own reaction; null when signed out or not reacted
    mine: Reaction | null
}

// null clears the reader's reaction
export function parseReaction(value: unknown): { reaction: Reaction | null } | { error: string } {
    if (value === 'like' || value === 'dislike' || value === null) return { reaction: value }
    return { error: 'Reaction must be "like", "dislike" or null' }
}

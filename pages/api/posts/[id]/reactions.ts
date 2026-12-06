import type { NextApiRequest, NextApiResponse } from 'next'

import { getRequestUser, isFirebaseConfigured } from '../../../../lib/firebaseAdmin'
import { getPostById } from '../../../../lib/posts'
import { getReactionSummary, setReaction } from '../../../../lib/reactions'
import { parseReaction } from '../../../../lib/reactionTypes'

// Public counts; the token is optional and only adds the reader's own reaction
async function handleGet(postId: string, req: NextApiRequest, res: NextApiResponse) {
    const user = await getRequestUser(req)
    const summary = await getReactionSummary({ postId, uid: user?.uid ?? null })
    return res.status(200).json(summary)
}

// Signed-in readers only, and only on published posts
async function handlePut(postId: string, req: NextApiRequest, res: NextApiResponse) {
    if (!isFirebaseConfigured()) {
        return res.status(503).json({ error: 'Reactions are not configured' })
    }

    const user = await getRequestUser(req)
    if (!user) return res.status(401).json({ error: 'Sign in to react' })

    const parsed = parseReaction(req.body?.reaction)
    if ('error' in parsed) return res.status(400).json({ error: parsed.error })

    const post = await getPostById({ id: postId })
    if (!post || post.status !== 'published') {
        return res.status(404).json({ error: 'Post not found' })
    }

    const summary = await setReaction({ postId, uid: user.uid, reaction: parsed.reaction })
    return res.status(200).json(summary)
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const postId = String(req.query.id)
    if (req.method === 'GET') return handleGet(postId, req, res)
    if (req.method === 'PUT') return handlePut(postId, req, res)

    res.setHeader('Allow', 'GET, PUT')
    return res.status(405).json({ error: 'Method not allowed' })
}

import type { NextApiRequest, NextApiResponse } from 'next'

import { isAdminRequest } from '../../../../lib/auth'
import { createComment, listCommentsForPost } from '../../../../lib/comments'
import { parseCommentBody } from '../../../../lib/commentTypes'
import { getRequestUser, isFirebaseConfigured } from '../../../../lib/firebaseAdmin'
import { getPostById } from '../../../../lib/posts'

// Public: anyone can read the comments on a post
async function handleList(postId: string, req: NextApiRequest, res: NextApiResponse) {
    const comments = await listCommentsForPost({ postId })
    return res.status(200).json({ comments, isAdmin: isAdminRequest(req) })
}

// Signed-in readers only, and only on published posts
async function handleCreate(postId: string, req: NextApiRequest, res: NextApiResponse) {
    if (!isFirebaseConfigured()) {
        return res.status(503).json({ error: 'Comments are not configured' })
    }

    const user = await getRequestUser(req)
    if (!user) return res.status(401).json({ error: 'Sign in to comment' })

    const parsed = parseCommentBody(req.body?.body)
    if ('error' in parsed) return res.status(400).json({ error: parsed.error })

    const post = await getPostById({ id: postId })
    if (!post || post.status !== 'published') {
        return res.status(404).json({ error: 'Post not found' })
    }

    const comment = await createComment({ postId, author: user, body: parsed.body })
    return res.status(201).json(comment)
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const postId = String(req.query.id)
    if (req.method === 'GET') return handleList(postId, req, res)
    if (req.method === 'POST') return handleCreate(postId, req, res)

    res.setHeader('Allow', 'GET, POST')
    return res.status(405).json({ error: 'Method not allowed' })
}

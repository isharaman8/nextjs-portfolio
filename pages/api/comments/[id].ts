import type { NextApiRequest, NextApiResponse } from 'next'

import { isAdminRequest } from '../../../lib/auth'
import { deleteComment, getCommentById } from '../../../lib/comments'
import { getRequestUser } from '../../../lib/firebaseAdmin'

// The comment's author (Firebase token) or the admin (cookie) may delete it
async function canDelete({
    req,
    authorUid,
}: {
    req: NextApiRequest
    authorUid: string
}) {
    if (isAdminRequest(req)) return true
    const user = await getRequestUser(req)
    return user?.uid === authorUid
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'DELETE') {
        res.setHeader('Allow', 'DELETE')
        return res.status(405).json({ error: 'Method not allowed' })
    }

    const id = String(req.query.id)
    const comment = await getCommentById({ id })
    if (!comment) return res.status(404).json({ error: 'Comment not found' })

    if (!(await canDelete({ req, authorUid: comment.authorUid }))) {
        return res.status(403).json({ error: 'You can only delete your own comments' })
    }

    await deleteComment({ id })
    return res.status(200).json({ success: true })
}

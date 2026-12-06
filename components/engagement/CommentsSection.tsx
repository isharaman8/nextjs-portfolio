import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import { Alert, Avatar, Box, Button, CircularProgress, TextField, Typography } from '@mui/material'
import GoogleIcon from '@mui/icons-material/Google'

import useFirebaseUser from './useFirebaseUser'
import { fetchComments, postComment, removeComment } from './engagementApi'
import { MONO_FONT_FAMILY } from '../../constants/fonts'
import { isFirebaseEnabled } from '../../lib/firebaseClient'
import { MAX_COMMENT_LENGTH, type Comment } from '../../lib/commentTypes'
import { formatDate } from '../../utils/stringFunctions'

interface IProps {
    postId: string
}

const getErrorMessage = (error: unknown) => {
    return error instanceof Error ? error.message : 'Something went wrong'
}

// 'own': the signed-in author; 'admin': moderation via the admin cookie, even when not signed in to Firebase
type DeleteRight = 'own' | 'admin' | null

function CommentItem({
    comment,
    deleteRight,
    onDelete,
}: {
    comment: Comment
    deleteRight: DeleteRight
    onDelete: (id: string) => void
}) {
    return (
        <Box
            component="li"
            sx={{ display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr)', gap: 2, py: 3 }}
        >
            <Avatar
                src={comment.authorPhotoUrl ?? undefined}
                alt=""
                slotProps={{ img: { referrerPolicy: 'no-referrer' } }}
                sx={{ width: 40, height: 40 }}
            >
                {comment.authorName.charAt(0)}
            </Avatar>
            <Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 1.5 }}>
                    <Typography component="span" sx={{ fontWeight: 600 }}>
                        {comment.authorName}
                    </Typography>
                    <Typography
                        component="time"
                        dateTime={comment.createdAt}
                        sx={{ fontFamily: MONO_FONT_FAMILY, fontSize: 13, color: 'text.secondary' }}
                    >
                        {formatDate(comment.createdAt)}
                    </Typography>
                    {deleteRight && (
                        <Button
                            size="small"
                            onClick={() => onDelete(comment.id)}
                            sx={{
                                ml: 'auto',
                                px: 1,
                                py: 0,
                                color: deleteRight === 'admin' ? 'warning.main' : 'text.secondary',
                            }}
                        >
                            {deleteRight === 'admin' ? 'Remove (admin)' : 'Delete'}
                        </Button>
                    )}
                </Box>
                {/* plain text, never HTML, so a comment can't inject markup */}
                <Typography
                    component="p"
                    sx={{ mt: 0.75, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                >
                    {comment.body}
                </Typography>
            </Box>
        </Box>
    )
}

function SignInPrompt({ onSignIn }: { onSignIn: () => void }) {
    return (
        <Box
            sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
                p: 2.5,
                border: 1,
                borderColor: 'divider',
                bgcolor: 'background.paper',
            }}
        >
            <Typography sx={{ color: 'text.secondary' }}>Sign in to join the discussion.</Typography>
            <Button variant="contained" startIcon={<GoogleIcon />} onClick={onSignIn}>
                Sign in with Google
            </Button>
        </Box>
    )
}

function CommentForm({
    user,
    onSubmit,
    onSignOut,
}: {
    user: User
    onSubmit: (body: string) => Promise<void>
    onSignOut: () => void
}) {
    const [body, setBody] = useState('')
    const [isSaving, setIsSaving] = useState(false)

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault()
        setIsSaving(true)
        try {
            await onSubmit(body)
            setBody('')
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <Box component="form" onSubmit={handleSubmit} sx={{ display: 'grid', gap: 1.5 }}>
            <TextField
                id="comment-body"
                label={`Comment as ${user.displayName ?? 'reader'}`}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                multiline
                minRows={3}
                fullWidth
                slotProps={{ htmlInput: { maxLength: MAX_COMMENT_LENGTH } }}
                helperText={`${body.length} / ${MAX_COMMENT_LENGTH}`}
            />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                <Button onClick={onSignOut} sx={{ color: 'text.secondary' }}>
                    Sign out
                </Button>
                <Button type="submit" variant="contained" disabled={isSaving || !body.trim()}>
                    {isSaving ? 'Posting…' : 'Post comment'}
                </Button>
            </Box>
        </Box>
    )
}

// Loaded client-side so new comments show without rebuilding the static post page
export default function CommentsSection({ postId }: IProps) {
    const { user, isReady, signInWithGoogle, signOutUser } = useFirebaseUser()
    const [comments, setComments] = useState<Comment[] | null>(null)
    const [isAdmin, setIsAdmin] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        fetchComments({ postId })
            .then((data) => {
                setComments(data.comments)
                setIsAdmin(data.isAdmin)
            })
            .catch((loadError) => setError(getErrorMessage(loadError)))
    }, [postId])

    const runAction = async (action: () => Promise<void>) => {
        setError('')
        try {
            await action()
        } catch (actionError) {
            setError(getErrorMessage(actionError))
        }
    }

    const handleSignIn = () => runAction(signInWithGoogle)

    const handleSubmit = (body: string) =>
        runAction(async () => {
            if (!user) return
            const comment = await postComment({ postId, user, body })
            setComments((current) => [...(current ?? []), comment])
        })

    const handleDelete = (id: string) =>
        runAction(async () => {
            await removeComment({ id, user })
            setComments((current) => (current ?? []).filter((comment) => comment.id !== id))
        })

    // Your own comment wins, so the admin still sees a plain "Delete" on what they wrote while signed in
    const getDeleteRight = (comment: Comment): DeleteRight => {
        if (user && comment.authorUid === user.uid) return 'own'
        if (isAdmin) return 'admin'
        return null
    }

    return (
        <Box component="section" aria-labelledby="comments-heading" sx={{ mt: { xs: 8, md: 10 } }}>
            <Typography
                id="comments-heading"
                variant="h2"
                sx={{ fontSize: { xs: 24, md: 28 }, fontWeight: 700, mb: 3 }}
            >
                Comments{comments && comments.length > 0 ? ` (${comments.length})` : ''}
            </Typography>

            {error && (
                <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>
                    {error}
                </Alert>
            )}

            {isFirebaseEnabled && isReady && !user && <SignInPrompt onSignIn={handleSignIn} />}
            {user && <CommentForm user={user} onSubmit={handleSubmit} onSignOut={signOutUser} />}

            {comments === null && !error && <CircularProgress size={24} sx={{ mt: 4 }} />}
            {comments?.length === 0 && (
                <Typography sx={{ mt: 4, color: 'text.secondary' }}>
                    No comments yet. Be the first.
                </Typography>
            )}
            {comments && comments.length > 0 && (
                <Box
                    component="ol"
                    sx={{
                        listStyle: 'none',
                        p: 0,
                        m: 0,
                        mt: 2,
                        '& > li + li': { borderTop: 1, borderColor: 'divider' },
                    }}
                >
                    {comments.map((comment) => (
                        <CommentItem
                            key={comment.id}
                            comment={comment}
                            deleteRight={getDeleteRight(comment)}
                            onDelete={handleDelete}
                        />
                    ))}
                </Box>
            )}
        </Box>
    )
}

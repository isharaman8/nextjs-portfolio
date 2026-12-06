import { useEffect, useState } from 'react'
import { Box, Button, Typography } from '@mui/material'
import ThumbDownIcon from '@mui/icons-material/ThumbDown'
import ThumbDownOutlinedIcon from '@mui/icons-material/ThumbDownOutlined'
import ThumbUpIcon from '@mui/icons-material/ThumbUp'
import ThumbUpOutlinedIcon from '@mui/icons-material/ThumbUpOutlined'

import useFirebaseUser from './useFirebaseUser'
import { fetchReactions, saveReaction } from './engagementApi'
import { isFirebaseEnabled } from '../../lib/firebaseClient'
import type { Reaction, ReactionSummary } from '../../lib/reactionTypes'

interface IProps {
    postId: string
}

const EMPTY_SUMMARY: ReactionSummary = { likes: 0, dislikes: 0, mine: null }

const COUNT_KEY: Record<Reaction, 'likes' | 'dislikes'> = { like: 'likes', dislike: 'dislikes' }

// Moves the reader's vote from their old reaction to the new one, for an instant UI update
function applyReaction({ summary, next }: { summary: ReactionSummary; next: Reaction | null }) {
    const updated = { ...summary, mine: next }
    if (summary.mine) updated[COUNT_KEY[summary.mine]] -= 1
    if (next) updated[COUNT_KEY[next]] += 1
    return updated
}

function ReactionButton({
    label,
    count,
    isActive,
    activeIcon,
    idleIcon,
    disabled,
    onClick,
}: {
    label: string
    count: number
    isActive: boolean
    activeIcon: React.ReactNode
    idleIcon: React.ReactNode
    disabled: boolean
    onClick: () => void
}) {
    return (
        <Button
            variant="outlined"
            onClick={onClick}
            disabled={disabled}
            aria-pressed={isActive}
            aria-label={`${label} (${count})`}
            startIcon={isActive ? activeIcon : idleIcon}
            sx={{
                minWidth: 88,
                borderColor: isActive ? 'primary.main' : 'divider',
                color: isActive ? 'primary.main' : 'text.secondary',
                fontVariantNumeric: 'tabular-nums',
            }}
        >
            {count}
        </Button>
    )
}

export default function PostReactions({ postId }: IProps) {
    const { user, isReady, signInWithGoogle } = useFirebaseUser()
    const [summary, setSummary] = useState<ReactionSummary>(EMPTY_SUMMARY)
    const [isSaving, setIsSaving] = useState(false)
    const [error, setError] = useState('')

    // Waits for Firebase so the first request already knows who is signed in
    useEffect(() => {
        if (!isReady) return
        fetchReactions({ postId, user })
            .then(setSummary)
            .catch(() => setError('Could not load reactions'))
    }, [postId, user, isReady])

    const handleClick = async (clicked: Reaction) => {
        setError('')
        if (!user) {
            await signInWithGoogle().catch((signInError: Error) => setError(signInError.message))
            return
        }

        // clicking your current reaction again removes it
        const next = summary.mine === clicked ? null : clicked
        const previous = summary
        setSummary(applyReaction({ summary, next }))
        setIsSaving(true)
        try {
            setSummary(await saveReaction({ postId, user, reaction: next }))
        } catch (saveError) {
            setSummary(previous)
            setError(saveError instanceof Error ? saveError.message : 'Could not save reaction')
        } finally {
            setIsSaving(false)
        }
    }

    const isDisabled = !isFirebaseEnabled || isSaving

    return (
        <Box sx={{ mt: { xs: 6, md: 8 }, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
            <Typography sx={{ color: 'text.secondary', mr: 1 }}>Was this useful?</Typography>
            <ReactionButton
                label="Like"
                count={summary.likes}
                isActive={summary.mine === 'like'}
                activeIcon={<ThumbUpIcon />}
                idleIcon={<ThumbUpOutlinedIcon />}
                disabled={isDisabled}
                onClick={() => handleClick('like')}
            />
            <ReactionButton
                label="Dislike"
                count={summary.dislikes}
                isActive={summary.mine === 'dislike'}
                activeIcon={<ThumbDownIcon />}
                idleIcon={<ThumbDownOutlinedIcon />}
                disabled={isDisabled}
                onClick={() => handleClick('dislike')}
            />
            {!user && isReady && isFirebaseEnabled && (
                <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
                    Sign in with Google to react.
                </Typography>
            )}
            {error && (
                <Typography role="alert" sx={{ width: '100%', fontSize: 14, color: 'error.main' }}>
                    {error}
                </Typography>
            )}
        </Box>
    )
}

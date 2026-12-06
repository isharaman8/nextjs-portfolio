import { Collection, ObjectId } from 'mongodb'

import { getDb } from './mongodb'
import type { Reaction, ReactionSummary } from './reactionTypes'

// One document per reader per post; the unique index makes a second reaction replace the first
interface ReactionDocument {
    postId: ObjectId
    uid: string
    reaction: Reaction
    createdAt: Date
    updatedAt: Date
}

const COLLECTION = 'post_reactions'

let indexesReady: Promise<unknown> | null = null

async function getCollection(): Promise<Collection<ReactionDocument> | null> {
    const db = await getDb()
    if (!db) return null

    const collection = db.collection<ReactionDocument>(COLLECTION)
    if (!indexesReady) {
        indexesReady = collection.createIndex({ postId: 1, uid: 1 }, { unique: true })
    }
    await indexesReady
    return collection
}

async function requireCollection() {
    const collection = await getCollection()
    if (!collection) throw new Error('MONGODB_URI is not configured')
    return collection
}

function toObjectId(id: string) {
    return ObjectId.isValid(id) ? new ObjectId(id) : null
}

async function countReactions({
    collection,
    postId,
}: {
    collection: Collection<ReactionDocument>
    postId: ObjectId
}) {
    const groups = await collection
        .aggregate<{ _id: Reaction; count: number }>([
            { $match: { postId } },
            { $group: { _id: '$reaction', count: { $sum: 1 } } },
        ])
        .toArray()
    const countFor = (reaction: Reaction) =>
        groups.find((group) => group._id === reaction)?.count ?? 0

    return { likes: countFor('like'), dislikes: countFor('dislike') }
}

export async function getReactionSummary({
    postId,
    uid,
}: {
    postId: string
    uid: string | null
}): Promise<ReactionSummary> {
    const objectId = toObjectId(postId)
    const collection = await getCollection()
    if (!objectId || !collection) return { likes: 0, dislikes: 0, mine: null }

    const counts = await countReactions({ collection, postId: objectId })
    const own = uid ? await collection.findOne({ postId: objectId, uid }) : null
    return { ...counts, mine: own?.reaction ?? null }
}

// Sets, switches or (with null) removes the reader's reaction, then returns fresh counts
export async function setReaction({
    postId,
    uid,
    reaction,
}: {
    postId: string
    uid: string
    reaction: Reaction | null
}): Promise<ReactionSummary> {
    const objectId = toObjectId(postId)
    if (!objectId) return { likes: 0, dislikes: 0, mine: null }

    const collection = await requireCollection()
    if (reaction === null) {
        await collection.deleteOne({ postId: objectId, uid })
    } else {
        const now = new Date()
        await collection.updateOne(
            { postId: objectId, uid },
            { $set: { reaction, updatedAt: now }, $setOnInsert: { createdAt: now } },
            { upsert: true }
        )
    }

    const counts = await countReactions({ collection, postId: objectId })
    return { ...counts, mine: reaction }
}

export async function deleteReactionsForPost({ postId }: { postId: string }) {
    const objectId = toObjectId(postId)
    if (!objectId) return

    const collection = await requireCollection()
    await collection.deleteMany({ postId: objectId })
}

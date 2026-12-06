import { Collection, ObjectId, WithId } from 'mongodb'

import { getDb } from './mongodb'
import type { Comment } from './commentTypes'
import type { FirebaseUser } from './firebaseAdmin'

interface CommentDocument {
    postId: ObjectId
    authorUid: string
    authorName: string
    authorPhotoUrl: string | null
    body: string
    createdAt: Date
}

const COLLECTION = 'comments'

let indexesReady: Promise<unknown> | null = null

async function getCollection(): Promise<Collection<CommentDocument> | null> {
    const db = await getDb()
    if (!db) return null

    const collection = db.collection<CommentDocument>(COLLECTION)
    if (!indexesReady) {
        indexesReady = collection.createIndex({ postId: 1, createdAt: 1 })
    }
    await indexesReady
    return collection
}

async function requireCollection() {
    const collection = await getCollection()
    if (!collection) throw new Error('MONGODB_URI is not configured')
    return collection
}

function toComment(doc: WithId<CommentDocument>): Comment {
    return {
        id: doc._id.toHexString(),
        postId: doc.postId.toHexString(),
        authorUid: doc.authorUid,
        authorName: doc.authorName,
        authorPhotoUrl: doc.authorPhotoUrl,
        body: doc.body,
        createdAt: doc.createdAt.toISOString(),
    }
}

function toObjectId(id: string) {
    return ObjectId.isValid(id) ? new ObjectId(id) : null
}

// Oldest first, so a thread reads top to bottom
export async function listCommentsForPost({ postId }: { postId: string }) {
    const objectId = toObjectId(postId)
    const collection = await getCollection()
    if (!objectId || !collection) return []

    const docs = await collection.find({ postId: objectId }).sort({ createdAt: 1 }).toArray()
    return docs.map(toComment)
}

export async function createComment({
    postId,
    author,
    body,
}: {
    postId: string
    author: FirebaseUser
    body: string
}) {
    const objectId = toObjectId(postId)
    if (!objectId) return null

    const collection = await requireCollection()
    const doc: CommentDocument = {
        postId: objectId,
        authorUid: author.uid,
        authorName: author.name,
        authorPhotoUrl: author.photoUrl,
        body,
        createdAt: new Date(),
    }
    const result = await collection.insertOne(doc)
    return toComment({ ...doc, _id: result.insertedId })
}

export async function getCommentById({ id }: { id: string }) {
    const objectId = toObjectId(id)
    if (!objectId) return null

    const collection = await requireCollection()
    const doc = await collection.findOne({ _id: objectId })
    return doc ? toComment(doc) : null
}

export async function deleteComment({ id }: { id: string }) {
    const objectId = toObjectId(id)
    if (!objectId) return false

    const collection = await requireCollection()
    const result = await collection.deleteOne({ _id: objectId })
    return result.deletedCount === 1
}

export async function deleteCommentsForPost({ postId }: { postId: string }) {
    const objectId = toObjectId(postId)
    if (!objectId) return

    const collection = await requireCollection()
    await collection.deleteMany({ postId: objectId })
}

# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Identity Integrity**: Every created `ForumThread`, `ForumReply`, `ForumLike`, and `QuizScore` MUST set `authorId` / `userId` equal to `request.auth.uid` with `request.auth.token.email_verified == true`.
2. **No PII Storage**: Neither forum documents nor quiz leaderboard documents store `email`, `phone`, or private user fields. Only public `displayName` (`authorName`/`playerName`) and optional `photoURL` (`authorPhoto`/`playerPhoto`) are stored.
3. **Parent Master Gate & Atomicity**:
   - A `ForumReply` at `/forum_threads/{threadId}/replies/{replyId}` can only be created if `/forum_threads/{threadId}` exists, and its `threadId` field matches `{threadId}`.
   - A `ForumLike` at `/forum_threads/{threadId}/likes/{likeUserId}` requires `{likeUserId} == request.auth.uid` and atomic synchronization with `likeCount` (`+1` on create via `existsAfter`, `-1` on delete via `!existsAfter`).
4. **Immutable Ownership & Timestamps**:
   - `createdAt` MUST equal `request.time` on create and never change on update.
   - `authorId` and `scope` and `animeId` on a `ForumThread` are immutable after creation.
5. **Strict Size & Value Bounds**:
   - `title`: 3..120 chars; `body` (thread): 3..3000 chars; `body` (reply): 1..1500 chars.
   - `score`: integer `0..10000`; `accuracy`: integer `0..100`; `totalQuestions`: integer `1..20`.
   - Document IDs validated via `isValidId()` (`^[a-zA-Z0-9_\-]+$`, <= 128 chars).

## 2. "Dirty Dozen" Malicious Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: Create thread while `request.auth == null`.
2. **Unverified Email Write**: Create thread with `email_verified: false`.
3. **Identity Spoofing (Thread)**: Create thread with `authorId: "other_uid"` != `request.auth.uid`.
4. **Shadow Field Injection**: Create thread with extra ghost field `isPinned: true` or `isAdmin: true`.
5. **Initial Counter Manipulation**: Create thread with `likeCount: 9999` or `replyCount: 500` instead of `0`.
6. **Fake Client Timestamp**: Create thread or quiz score with backdated `createdAt` instead of `request.time`.
7. **ID Poisoning**: Create thread with 300-character or `$invalid!` document ID.
8. **Cross-User Thread Edit/Delete**: Update or delete another user's `ForumThread` (`authorId != request.auth.uid`).
9. **Non-Owner LikeCount Tampering**: Update `likeCount` directly on `/forum_threads/{threadId}` without creating/deleting `/likes/{uid}` atomically, or jump `likeCount` by `+100`.
10. **Orphaned Reply**: Create `/forum_threads/missing_id/replies/r1` when parent thread does not exist.
11. **Like Impersonation**: Create `/forum_threads/t1/likes/victim_uid` while signed in as `attacker_uid`.
12. **Quiz Score Inflation**: Create `/quiz_scores/s1` with `score: 999999` or `accuracy: 250` or `userId: "someone_else"`.

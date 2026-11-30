---
'@telamonjs/auth': minor
---

`createJwtAuthGuard` `messages` takes two more keys: `missingToken`, for a request that carries no token at all, and `userRejected`, for a user `validateUser` turned down (inactive, blocked). Each defaults to the text of the key it splits from (`invalidToken`, `sessionInvalid`), yours or the default, so the responses stay as they were until you set them.

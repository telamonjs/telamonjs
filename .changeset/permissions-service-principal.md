---
'@telamonjs/permissions': minor
---

The NestJS guard now admits API-key callers (`request.servicePrincipal` from `@telamonjs/auth`, no `request.user`) on routes marked `@AllowServiceToken()`: a principal with a `permissions` array is checked like a user, one without it passes on the marker. Routes without the marker still answer 401.

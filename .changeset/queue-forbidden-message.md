---
'@telamonjs/queue': minor
---

`QueueHttpMessages` has a `forbidden` key (params `{ access: 'read' | 'write' }`): the text of the 403 that `QueueHttpModule` answers when `authorize` returns `false`. Default: Nest's `Forbidden resource`, as before. A `readPermission`/`writePermission` denial still comes from the permissions guard (see its `messages` option).

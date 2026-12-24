---
'@telamonjs/queue': patch
---

`failureStreak.atLeast` is true only when retention may really have dropped an older failure: the `removeOnFail` limit of the job is reached, or is not known. A queue with one success and then three failures, all of them still in Redis, reads "3 failures in a row", not "3 or more".

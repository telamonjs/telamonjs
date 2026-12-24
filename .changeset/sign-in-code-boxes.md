---
'@telamonjs/ui': minor
---

`SignInForm`: `secondFactor.codeLength` (6 for TOTP) shows one box per digit over a single one-time-code input and sends the code by itself on the last digit. A paste ("123 456") fills the boxes; an incomplete code is not sent. The recovery code keeps its text field. Without `codeLength` the step has one field, as before.

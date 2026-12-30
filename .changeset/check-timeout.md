---
"@lordpluha/mfecp-cli": patch
---

`mfecp check` and `mfecp pull` no longer fail now and then with `ETIMEDOUT` for a server that answers. They compiled the types of one component while still connecting for another.

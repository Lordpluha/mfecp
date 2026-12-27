---
'@lordpluha/mfecp-cli': minor
'@lordpluha/mfecp-core': minor
'@lordpluha/mfecp-react': minor
'@lordpluha/mfecp-vue': minor
'@lordpluha/mfecp-svelte': minor
'@lordpluha/mfecp-angular': minor
'@lordpluha/mfecp-vite': minor
---

Remotes now publish the types of their contracts. The new package `@lordpluha/mfecp-cli` writes them into a host (`mfecp pull`) and finds incompatible changes (`mfecp check`). A component can have a contract number; a host written for another one gets `CONTRACT_MISMATCH`. `createRemoteComponent` and `renderRemoteComponent` infer the contract from a pulled reference.

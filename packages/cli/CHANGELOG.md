# @lordpluha/mfecp-cli

## 0.3.0

### Minor Changes

- 1bc08b8: Remotes now publish the types of their contracts. The new package `@lordpluha/mfecp-cli` writes them into a host (`mfecp pull`) and finds incompatible changes (`mfecp check`). A component can have a contract number; a host written for another one gets `CONTRACT_MISMATCH`. `createRemoteComponent` and `renderRemoteComponent` infer the contract from a pulled reference.

### Patch Changes

- Updated dependencies [1bc08b8]
  - @lordpluha/mfecp-core@0.3.0

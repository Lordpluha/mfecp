# @lordpluha/mfecp-cli

## 0.7.0

### Patch Changes

- @lordpluha/mfecp-core@0.7.0

## 0.6.0

### Patch Changes

- Updated dependencies [dad519a]
- Updated dependencies [a87367f]
  - @lordpluha/mfecp-core@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies [1a3b683]
  - @lordpluha/mfecp-core@0.5.0

## 0.4.1

### Patch Changes

- 0804192: The packages are public. Installing them from GitHub Packages still needs a token.
- Updated dependencies [0804192]
  - @lordpluha/mfecp-core@0.4.1

## 0.4.0

### Patch Changes

- 891c9a6: A network error now names the address and the reason, such as `ECONNREFUSED`, instead of only "fetch failed".
- Updated dependencies [9c42c60]
  - @lordpluha/mfecp-core@0.4.0

## 0.3.0

### Minor Changes

- 1bc08b8: Remotes now publish the types of their contracts. The new package `@lordpluha/mfecp-cli` writes them into a host (`mfecp pull`) and finds incompatible changes (`mfecp check`). A component can have a contract number; a host written for another one gets `CONTRACT_MISMATCH`. `createRemoteComponent` and `renderRemoteComponent` infer the contract from a pulled reference.

### Patch Changes

- Updated dependencies [1bc08b8]
  - @lordpluha/mfecp-core@0.3.0

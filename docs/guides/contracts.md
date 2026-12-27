# Contracts: sharing, checking and changing

Host and remote are built separately, so TypeScript cannot compare them by itself. The remote therefore publishes its
contract, and `@lordpluha/mfecp-cli` brings it into the host and checks it.

```sh
npm install -D @lordpluha/mfecp-cli
```

## In the host: pull the contract

```sh
npx mfecp pull https://reviews.example.com/mfecp/manifest.json --out src/remotes/reviews.ts
```

Commit the file. It contains the contract and a reference for each component:

```ts
import { createRemoteComponent } from '@lordpluha/mfecp-react/host'
import { ReviewCardReference } from './remotes/reviews'

// Props and events are typed, nothing else to declare.
export const ReviewCard = createRemoteComponent(ReviewCardReference)

// With another address per environment:
export const Staging = createRemoteComponent({ ...ReviewCardReference, manifest: import.meta.env.VITE_REVIEWS })
```

Pull again to take over a new version. The diff shows what has changed, and `tsc` shows where it matters.

## In CI: check compatibility

```sh
# Host: does the deployed remote still fit what we were written for?
npx mfecp check src/remotes/reviews.ts https://reviews.example.com/mfecp/manifest.json

# Remote, before a deployment: would the new build break hosts of the deployed one?
npx mfecp check https://reviews.example.com/mfecp/manifest.json dist/mfecp/manifest.json
```

The exit code is 0 if it fits, 1 if not, and 2 if the check could not run.

```
ReviewCard: props.title is now required
ReviewCard: props.product was removed
```

| Change in the remote | Result |
| --- | --- |
| New optional prop, new event, more fields in an event | Compatible |
| A prop accepts more, or becomes optional | Compatible |
| New required prop, or a prop becomes required | Breaks |
| A prop is removed or renamed, even an optional one | Breaks |
| A prop accepts less | Breaks |
| An event or one of its fields is removed, or may have new values | Breaks |

A host may use only a part of the contract. `check` does not know that and reports every incompatible change.

## Changing a contract on purpose

Hosts are deployed on their own schedule, so expose the new version next to the old one until all have moved:

```ts
exposes: {
  ReviewCard: './src/mfecp/ReviewCard.expose.ts',
  ReviewCardV2: './src/mfecp/ReviewCardV2.expose.ts',
}
```

If the types stay the same but the meaning changes, or the old version cannot be kept, raise the contract number:

```ts
exposes: { ReviewCard: { entry: './src/mfecp/ReviewCard.expose.ts', contract: 2 } }
```

Hosts that were written for 1 then show `errorFallback` with `CONTRACT_MISMATCH` instead of a component that does not
fit. A host names its number in the reference, which `mfecp pull` does for you.

## What can be described

Plain data: strings, numbers, booleans, `null`, literals, unions, enums, lists, tuples, objects and records, also nested
in themselves. Functions, class instances such as `Date` or `Map`, and DOM nodes cannot. The build then warns and
leaves out the types of that component; it still works in the browser.

The types are public, like the rest of the remote. Set `types: false` in the plugin to publish none.

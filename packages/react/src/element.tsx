import type { Contract, ContractProps } from '@lordpluha/mfecp-core'
import { type ComponentType, type ReactNode, useLayoutEffect } from 'react'

function Committed({ onCommit, children }: { onCommit: () => void; children: ReactNode }) {
  useLayoutEffect(onCommit, [onCommit])
  return children
}

/** One tree for the server and the browser, because hydration and `useId` depend on its shape. */
export const createExposed = <C extends Contract>(
  Component: ComponentType<ContractProps<C>>,
  props: object,
  onCommit: () => void = () => {},
) => (
  <Committed onCommit={onCommit}>
    <Component {...(props as ContractProps<C>)} />
  </Committed>
)

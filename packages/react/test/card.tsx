import type { ContractProps } from '@lordpluha/mfecp-core'
import type { CardContract } from '@poc/testing'
import { useId } from 'react'

export const SERVER_HTML = '<button type="button" title="_s1-R_0_">a</button>'

export function Card({ text, onRate }: ContractProps<CardContract>) {
  const id = useId()
  if (text === 'bad render') throw new Error('bad render')
  const click = () => {
    if (text === 'bad click') throw new Error('bad click')
    onRate?.(5)
  }
  return (
    <button type="button" title={id} onClick={click}>
      {text}
    </button>
  )
}

import { renderRemoteComponent } from '@lordpluha/mfecp-react/server'
import { initialProps, reviewCard } from '@poc/contract'
import { createServerFn } from '@tanstack/react-start'

export const renderCard = createServerFn()
  .validator((remote: string) => remote)
  .handler(({ data }) => renderRemoteComponent(reviewCard(data), initialProps))

import { RENDERING_REMOTES } from './servers.ts'

/** Development servers compile on the first request, which may exceed the hosts' render timeout. */
export default async function warmUp() {
  const body = JSON.stringify({ protocol: '0.1', id: 'warm-up', props: { product: 'Turntable' } })
  const render = async (port: number) => {
    const url = `http://localhost:${port}/api/mfecp/ReviewCard`
    const response = await fetch(url, { method: 'POST', body, headers: { 'content-type': 'application/json' } })
    if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  }
  await Promise.all(Object.values(RENDERING_REMOTES).map(render))
}

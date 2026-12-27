import { expect, type Page, test } from '@playwright/test'
import { REMOTES } from './servers.ts'

/** Elements that a host may have, without any style of their own. */
const PAGE = `<!doctype html><title>Host</title>
<main class="card button title"><h1>a</h1><h2>a</h2><p>a <a href="#">a</a> <b>a</b> <small>a</small> <code>a</code></p>
<ul><li>a</li></ul><button>a</button><input><textarea></textarea><select><option>a</option></select>
<table><tr><td>a</td></tr></table><article>a</article><img alt="a"><hr></main><div id="remote"></div>`

/** Computed styles of the page itself and of every element of the host. */
const readStyles = (page: Page) =>
  page.evaluate(() => {
    const styles: Record<string, string> = {}
    const elements = [document.documentElement, document.body, ...document.querySelectorAll('main, main *')]
    for (const [index, element] of elements.entries())
      for (const pseudo of ['', '::before']) {
        const computed = getComputedStyle(element, pseudo || undefined)
        for (const name of computed) {
          // The remote takes up space, so the page grows.
          if (index < 2 && /^(height|block-size|perspective-origin|transform-origin)$/.test(name)) continue
          styles[`${index} ${element.localName}${pseudo} ${name}`] = computed.getPropertyValue(name)
        }
      }
    return styles
  })

async function open(page: Page) {
  // A real page first: its origin may load the remotes, and Chromium keeps made-up responses away from localhost.
  await page.goto('http://localhost:4200/?remote=offline')
  await page.setContent(PAGE)
}

for (const [remote, port] of Object.entries(REMOTES))
  test(`${remote} leaves the styles of the host alone`, async ({ page }) => {
    await open(page)
    const before = await readStyles(page)
    await page.evaluate(async (manifest) => {
      const { components } = await (await fetch(manifest)).json()
      const { entry, css } = components.ReviewCard
      await Promise.all(
        css.map((href: string) => {
          const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL(href, manifest).href })
          document.head.append(link)
          return new Promise((resolve, reject) => Object.assign(link, { onload: resolve, onerror: reject }))
        }),
      )
      const { default: component } = await import(new URL(entry, manifest).href)
      const target = document.querySelector('#remote')!
      await component.mount(target, { props: { product: 'Turntable' }, emit() {}, onError: console.error, signal: new AbortController().signal })
    }, `http://localhost:${port}/mfecp/manifest.json`)
    await expect(page.getByTestId('card')).toHaveCSS('display', 'grid')
    // Has a stylesheet of its own, which arrives later.
    await page.getByRole('button', { name: 'Show details' }).click()
    await expect(page.getByTestId('details')).toHaveCSS('color', 'rgb(22, 101, 52)')
    expect(await readStyles(page)).toEqual(before)
  })

test('the check of the styles notices a leak', async ({ page }) => {
  await open(page)
  const before = await readStyles(page)
  for (const content of ['*, ::before { box-sizing: border-box }', ':root { line-height: 1.5 }', 'h1 { margin: 0 }', '.title { color: red }']) {
    const style = await page.addStyleTag({ content })
    expect(await readStyles(page), content).not.toEqual(before)
    await style.evaluate((element) => (element as Element).remove())
  }
  expect(await readStyles(page)).toEqual(before)
})

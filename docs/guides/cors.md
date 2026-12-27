# CORS and deployment

The host page loads the manifest and ES modules from the remote's origin. Browsers allow that only if the
remote's server agrees. In short:

> Send `Access-Control-Allow-Origin: *` for the static files of the remote, never together with credentials.

## Which header, and why `*` is right here

These files are public: anyone can fetch them with `curl`. Browsers request them without cookies, because
MFECP loads the manifest with `credentials: 'omit'` and a cross-origin `import()` never sends cookies.
So `*` reveals nothing that was not public before, and it is the easiest value to cache on a CDN.

CORS is not access control. It does not stop a server or a script outside a browser from reading a file, and
a list of allowed hosts does not protect your remote from being copied. Do not put secrets into it.

| Path | Needs CORS | Cache-Control |
| --- | --- | --- |
| `/mfecp/manifest.json` | yes | `no-cache` (may be stored, must be revalidated) |
| `/assets/*` | yes: modules, their chunks, fonts | `public, max-age=31536000, immutable` |
| Images from `public/` | only for canvas or `fetch` | your choice |
| Render endpoint (`server` option) | no, only servers call it | `no-store`, set by the handler |
| Your data APIs | yes, separately, see below | your choice |

## Development

Vite answers requests from any `localhost` port. For a host on another name, list it:

```ts
mfecp({ …, hosts: ['https://shop.test:3000'] })
```

This also applies to `vite preview` and to Nitro-based frameworks. If you set `server.cors` yourself, your
value wins. The option does **not** configure your production server.

## Production recipes

The nginx recipe was tested against a real nginx, and the Nitro one runs in this repository. The others
follow the vendors' documented formats and were not run.

### nginx

```nginx
location /mfecp/ {
  add_header Access-Control-Allow-Origin * always;
  add_header Cache-Control no-cache always;
}
location /assets/ {
  add_header Access-Control-Allow-Origin * always;
  add_header Cache-Control "public, max-age=31536000, immutable";
}
```

An `add_header` inside a `location` drops all `add_header` lines of the outer levels, so repeat your security
headers there. `always` also covers error responses, which otherwise look like CORS failures.

### Nitro (TanStack Start, Nuxt)

```ts
routeRules: {
  '/mfecp/**': { headers: { 'access-control-allow-origin': '*', 'cache-control': 'no-cache' } },
  '/mfecp/assets/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } },
}
```

### Caddy

```caddyfile
@static path /mfecp/* /assets/*
header @static Access-Control-Allow-Origin *
header /mfecp/* Cache-Control no-cache
header /assets/* Cache-Control "public, max-age=31536000, immutable"
```

### Vercel

```json
{
  "headers": [
    { "source": "/(mfecp|assets)/(.*)", "headers": [{ "key": "Access-Control-Allow-Origin", "value": "*" }] },
    { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] }
  ]
}
```

### Netlify and Cloudflare Pages

```text
# public/_headers
/mfecp/*
  Access-Control-Allow-Origin: *
/assets/*
  Access-Control-Allow-Origin: *
  Cache-Control: public, max-age=31536000, immutable
```

### S3

```json
[{ "AllowedOrigins": ["*"], "AllowedMethods": ["GET", "HEAD"], "AllowedHeaders": [], "MaxAgeSeconds": 3600 }]
```

S3 sends the header only if the request has an `Origin`. Behind CloudFront, use a response headers policy
that adds CORS, or forward `Origin` and make it part of the cache key.

## Only certain hosts

Sometimes a policy asks for a list. Answer with the *one* origin that asked, and with `Vary: Origin`, or a
cache will hand one host's answer to another:

```nginx
map $http_origin $mfecp_origin {   # in the http block
  default "";
  "https://shop.example.com" $http_origin;
}
location /mfecp/ {
  add_header Access-Control-Allow-Origin $mfecp_origin always;
  add_header Vary Origin always;
}
```

Common mistakes: several origins in one header (invalid), echoing any `Origin` together with
`Access-Control-Allow-Credentials: true` (gives every site access to your users' data), and allowing `null`.

## Data APIs of the remote

A component calls its API from the host's page, so the API needs its own rules.

- **Public data:** `Access-Control-Allow-Origin: *`.
- **Data of a signed-in user:** list the hosts, send `Access-Control-Allow-Credentials: true` and use
  `fetch(url, { credentials: 'include' })`. `*` is not allowed here. The cookie must be sent: between
  subdomains of one site `SameSite=Lax` is enough; between different sites it needs `SameSite=None; Secure`,
  and browsers increasingly block such third-party cookies. Then protect changing requests against CSRF.
- **Simpler:** let the host fetch the data and pass it as props, or proxy the API under the host's origin.
- **A JSON body or custom headers** cause a preflight, so answer `OPTIONS` with `Access-Control-Allow-Methods`
  and `Access-Control-Allow-Headers`.

Use an absolute URL in the component, for example
`new URL('/api/stock', new URL(import.meta.url).origin)`. A relative one goes to the host.

## Content Security Policy of the host

If the host has a CSP, it must allow the remote's origin. CORS and CSP are separate, and both must agree.

| Directive | For |
| --- | --- |
| `script-src` | modules and chunks |
| `style-src` | stylesheets |
| `connect-src` | the manifest and the component's API |
| `img-src`, `font-src` | images and fonts |

Angular remotes add `<style>` elements, which also need `'unsafe-inline'` or a nonce in `style-src`.

## Deploying a new version

A page that has read the old manifest may ask for the old files a little later. Keep the previous build's
`assets/` for some time. Otherwise the component fails with `ENTRY_UNAVAILABLE` until the page is reloaded.

## Checking it

```sh
curl -sI -H 'Origin: https://shop.example.com' https://reviews.example.com/mfecp/manifest.json | grep -i access-control
```

Do the same for the `entry` file in the manifest, and for a path that does not exist.

| In the host | Meaning |
| --- | --- |
| `MANIFEST_UNAVAILABLE` | Remote unreachable, not JSON, or no CORS header on the manifest |
| `ENTRY_UNAVAILABLE` | The same for a module or a stylesheet, or the file is gone after a deployment |

The browser does not tell scripts which of the reasons it was. Its console does.

# Security

## Report a vulnerability

Please do not open a public issue. Use [**Report a vulnerability**](https://github.com/Lordpluha/mfecp/security/advisories/new)
on the Security tab. Only the maintainer and you can read the report.

Helpful are the package and its version, what an attacker can do, and the smallest example that shows it. This is a
proof of concept with one maintainer, so there is no promised response time.

## Supported versions

Only the latest release gets fixes. All packages share one version.

## What MFECP protects, and what it does not

**A remote is trusted code.** It runs in the page of the host with all of its rights: cookies that scripts can read,
storage, the DOM and requests in the user's name. Frameworks are isolated from each other, but that is not a sandbox. For
code you do not trust, use an iframe on another origin.

| A vulnerability | Known and by design |
| --- | --- |
| A manifest makes the host load an entry, a stylesheet or types from an origin other than its own | A remote reads or changes the page of its host |
| Input to the render endpoint runs code or reads files on the server | Props are not validated at runtime |
| `mfecp pull` writes more than types and references into the source of the host | The HTML that a remote has rendered is inserted into the page as it is |
| The development server gives files to pages that are not on its list of origins | Styles of a remote affect the host |

The [examples](examples) show techniques and are not meant for production. A vulnerability in one of their dependencies is
not one in the packages.

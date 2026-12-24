# Sonner: injecting the stylesheet when the module loads

`sonner` 2.0.8 adds its stylesheet to `<head>` as a `<style>` element when its module runs. `build.mjs` builds a page with 3,000 rows (9,000 elements) twice:

- `injected`: Sonner as published.
- `stylesheet`: the same module without its `__insertCSS()` call, and `sonner/dist/styles.css` as a `<link>` in the page.

```sh
npm install
npx playwright install chromium
npm run build
npm run repro
```

## Output

```
Recalculate Style after Sonner's module has run, Chromium 161.0.8219.4, 6x CPU slowdown, 7 runs
injected   median 21.4 ms (20.6-23.9)
stylesheet median 0.0 ms (0.0-0.0)

A toast under Content-Security-Policy: default-src 'self'
injected   { violations: 2, 'padding of the toast': '0px' }
stylesheet { violations: 0, 'padding of the toast': '16px' }
```

The module arrives after the browser has painted the HTML, as on a server-rendered page. The first table counts the style recalculation from the end of Sonner's module on, before any toast is shown.

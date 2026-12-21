# Universal website capabilities – WSET 1.0.110

This is an additive extension to `wset-universal-module-v2`, not a new contract version. Older v1/v2 manifests without the extension retain their existing behaviour. No specific new module ID is reserved or registered. The old core local currency implementation remains operational during the transition.

## Module-declared settings

In addition to `boolean` and `text`, v2 supports:

```json
{"id":"display","label":"Display mode","type":"select","default":"original","options":[{"value":"original","label":"Original"},{"value":"both","label":"Both"}]}
```

```json
{"id":"allowed","label":"Available options","type":"multi-select","default":["EUR"],"options":[{"value":"EUR","label":"Euro"},{"value":"NOK","label":"Norwegian krone"}]}
```

Options are unique nonempty strings, with labels; maximum 100 options per field, maximum 100 characters per label/value. Defaults and saved values are checked against the manifest, including duplicate rejection for arrays. Multi-select supports an empty array. Existing boolean/text types are unchanged. `require-setting` supports scalar enum equality, but not array equality. Module settings are public; never put passwords or other secrets in these fields.

## Optional website capabilities

Add to a v2 manifest (alongside its ordinary assets, settings, hooks and permissions):

```json
"website": {"preview": true, "dynamicPages": true},
"permissions": ["website.preview", "website.dynamic-pages"]
```

Both fields are boolean; at least one must be true. The corresponding permissions are mandatory when true. Existing required permissions for other capabilities must also be included. Assets are still signed JS/CSS under `assets/`. No executable desktop plug-in, arbitrary host calls or PHP execution are added.

### Preview

Active, selected, signed and trusted modules declaring `website.preview` require an additional explicit content-bound preview grant for each exact release. WSET prompts on global version selection. To approve a previously selected release, select it again. Preview browser code can read/change the preview DOM (including drafts) and send messages to the editor bridge; it is trusted code, not an isolation boundary. Existing preview networking is not a full exfiltration sandbox. Approve only reviewed trusted code. PHP, private files, signatures, module source paths and WASM are not served. No extra access to Node or Electron is added.

Browser resource paths are the same in preview and publication:

- `/assets/wset-modules/<module-id>/<declared-file>.js` or `.css`
- `/assets/wset-modules/<module-id>/settings.json`

Preview uses the current selected version and current project configuration on each HTTP request. Only explicitly declared public assets are served. Invalid, unavailable, disabled or non-approved preview modules are omitted rather than blocking the base preview. Reload the preview after changing module configuration or version. Existing CSP is maintained except same-origin `connect-src` is allowed on pages loading these approved resources. A live preview API for module-specific PHP/network data is **not** provided in this version; use an explicit safe host data mechanism in a later phase. Preview must not fabricate rate values.

### Dynamic pages

`website.dynamicPages` adds signed browser tags to literal HTML heads in public PHP sources and PHP HTML-shell fragments during universal publication assembly. The host ignores pure PHP APIs and PHP strings; it does not evaluate arbitrary PHP to find markup. The tag insert is idempotent for identical generated tags, and hashes are updated in the public manifest. Existing static HTML injection remains; generated furniture PHP inherits the already-assembled HTML head. Templates emitting their entire head from PHP strings/heredocs or generating it only after assembly need a compatible literal HTML shell or a future explicit renderer integration; these are not automatically rewritten. No private data/endpoint code is rewritten by this feature.

## Neutral price contract

A template/renderer provides a machine-readable marker independently of the module installation:

```html
<strong data-wset-price="12900" data-wset-currency="EUR" data-wset-price-kind="from">From 12 900 EUR</strong>
```

- `data-wset-price`: finite nonnegative original amount, not formatted display text or converted amount.
- `data-wset-currency`: original uppercase three-letter currency code; availability is the converting module's responsibility.
- `data-wset-price-kind`: `fixed` or `from`. Do not mark `request`, unknown or invalid amounts as convertible. Explicit zero is valid for a genuinely free price.
- Preserve original amount, currency, price-kind semantics and text fallback. The module must not alter stored prices, filter values, sorting or invoices. When rates are unavailable show the original price. For dynamically inserted price nodes, templates must set the same attributes and a module may observe DOM updates.
- A generic renderer helper is `priceAttributes(amount,currency,kind='fixed')` in `designer/core/price-contract.mjs`. WSET's built-in property preview and furniture card/detail/product renderers (including newly generated private catalogue fragments) now use it. The original furniture catalogue remains EUR-only as before.
- External MAL-01–11 templates, their dynamic property PHP and homepage/map JavaScript must be audited/adapted to produce the marker; those archives are not part of this source delivery. No assumption is made that all existing prices on published sites already expose the marker. Previously transferred furniture fragments need a fresh normal package transfer to receive new markup.

## Acceptance boundary

This release supplies a host contract, not Currency & Pricing itself. There is no exchange-rate provider, conversion engine, or currency-specific settings in the new host extension. Do not enable a second converter alongside the existing core local-currency feature during integration testing. The final core removal is a separate release after module and template acceptance. Existing signing/publisher checks, PHP approval, build transaction, FTP/SFTP and original data model are retained.

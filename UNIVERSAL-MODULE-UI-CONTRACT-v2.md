# Universal module UI extension — WSET 1.0.58

Optional `ui` field on the signed universal v2 manifest. Modules without it are unchanged. WSET 1.0.57 and older reject manifests containing this extension. Use the existing module signature and publisher approval flow; sign the entire manifest and all package files. No module-specific renderer or application JavaScript is loaded.

Example manifest fragment (merge into an otherwise valid v2 manifest; include `report` in the exact permission list when report operations/actions are used):

```json
{
  "hooks": {"beforeValidate": [{"op":"metric","key":"score","value":42},{"op":"report","message":"Checks completed"}]},
  "permissions": ["report"],
  "ui": {
    "panels": [
      {"id":"checks","title":"Production checks","source":"generation","blocks":[{"type":"metric","key":"score","label":"Score"},{"type":"messages","label":"Messages"},{"type":"table","label":"Measurements"}]},
      {"id":"manual","title":"Manual check","source":"action:check","blocks":[{"type":"metric","key":"score","label":"Score"}]}
    ],
    "actions": [{"id":"check","label":"Run check","operations":[{"op":"metric","key":"score","value":42}],"runWasm":false}]
  }
}
```

Open Nettsteder → Moduler, select a trusted version and activate on a website. Open Kontrollpanel og rapporter on the card. Panel sources: `generation` (beforeGenerate/generate/beforeValidate), `beforePublish`, `afterPublish`, or `action:<declared action id>`. Blocks: metric (last matching finite numeric record), messages (plain text), table (measurement, value, phase). `public-files` and `private-files` keys are reserved for host file counts. No report is not a pass. UI labels are provided by the signed module. The host uses plain text DOM nodes and WSET CSS.

Manual actions may only produce bounded report/metric operations. `runWasm:true` additionally uses the existing isolated runtime, with `report` permission in its runtime declaration. ABI input is `{schema:"wset-wasm-input-v1",phase:"manual",actionId,settings,committed:false}`. Returned operations must also be report/metric; file changes, OS commands, network, and arbitrary UI code are rejected. No automatic action on opening a panel. No secret settings: existing settings are public, as before. Do not emit secrets or customer data in reports.

Up to 8 panels, 12 blocks per panel, 8 actions, 20 static operations per action and 20 WASM outputs. IDs are lowercase ASCII, 1–40 characters, beginning with a letter; labels and messages are bounded plain text. Metric magnitudes are bounded at 1e15. All fields are validated and signed. Settings, project identity and exact version/checksum are checked again on each request. Report records are filtered and bounded. Reports live in WSET userData, not a public or private website package; only latest report per project/phase or manual action is retained. Reports from older builds without the settings hash are not displayed in these panels. A change in settings or version requires a new report. Reports are historical results (timestamp), not continuous monitoring or a security certification.

Scope: declarative report panels in module cards and bounded report actions. No generic external API access, secrets broker, arbitrary forms, chart widgets, desktop extensions or migration of legacy module panels in this release. Existing v1/v2 modules keep their original UI. Future incompatible extensions require a host contract update.

# VietQRJS — CLAUDE.md

TypeScript/JavaScript library implementing the VietQR/NAPAS 247 specification for generating and parsing Vietnamese banking QR codes (EMVCo standard).

Published to npm as `vietqrjs`. MIT license.

## Architecture

```
src/
├── index.ts                          Re-exports entire public API
├── builder/
│   ├── vietqrv1.builder.ts           VietQRV1Builder class — QR generation
│   └── vietqrv1.builder.spec.ts
├── decryptor/
│   ├── vietqrv1.decryptor.ts         VietQrV1Decryptor class — QR parsing
│   └── vietqrv1.decryptor.spec.ts
├── constants/
│   ├── vietqr.constants.ts           Field IDs, enums, defaults, NAPAS GUIDs
│   └── banks.constants.ts            59 Vietnamese banks with BIN codes
├── interfaces/
│   ├── vietqrbuilder.interface.ts    Builder input/option types
│   └── vietqrdecryptor.interface.ts  Decryptor options type
├── schema/
│   ├── vietqr-v1.fields.ts           Every VietQR v1 field, declared once: id, key, length, validator, presence
│   ├── vietqr-v1.ts                  encodeVietQr / decodeVietQr — generic walks over the field table
│   └── vietqr-v1.spec.ts             Round trip + every rule in both directions
├── tlv/
│   ├── tlv.ts                        TLV codec: {id}{len}{value} items + the 6304/CRC frame, both directions
│   └── tlv.spec.ts
└── utils/
    ├── index.ts                      Value validators, QR image creation
    └── index.spec.ts
```

Compiled output goes to `dist/` (main entry: `dist/index.js`).

## Common Commands

```bash
npm run build        # Compile TS → dist/ (tsconfig.build.json)
npm test             # Run Jest tests
npm run test:cov     # Jest with coverage → coverage/
npm run lint         # ESLint --fix (rewrites files)
npm run lint:check   # ESLint without fixing — what CI runs
npm run typecheck    # tsc --noEmit
npm run mutate       # Stryker on src/{tlv,schema,decryptor,builder} → reports/mutation/
npm run format       # Prettier on staged files
npm run release:patch / release:minor / release:major  # On master: bump, commit, tag, push — CI publishes
```

## CI and releases

`.github/workflows/ci.yml` runs on every push to `develop`/`master` and every pull request:
- `verify` (Node 20, 22, 24): `lint:check`, `typecheck`, `test`, `build`, then installs the packed tarball into an empty project and round-trips a QR string through it.
- `mutation`: `npm run mutate`, failing under the `break` threshold in `stryker.config.mjs`.

**Nothing blocks a merge** on this private repository (no branch protection on GitHub Free): before merging, check `gh pr checks <number>` shows both jobs passing.

`.github/workflows/release.yml` publishes on a `v*` tag, by npm **trusted publishing** (OIDC, no token, with provenance). npmjs.com → vietqrjs → Settings → Trusted Publisher must name this repository and `release.yml`. The tag must equal `package.json`'s version and be on `master`. A read-only `package` job lints, typechecks, tests, builds and packs; only the `publish` job may mint the OIDC token, and it installs nothing — it publishes that tarball with `--ignore-scripts`. Actions there are pinned to commit SHAs and npm to an exact version: keep them pinned. A private repo on GitHub Free has no protected environments or tag rulesets, so anyone who can push a `v*` tag can publish. Never `npm publish` from a laptop.

## Key Classes

### VietQRV1Builder

Generates VietQR strings and base64 QR images.

```typescript
// Quick build (minimal input)
const builder = new VietQRV1Builder();
const qrString = builder.quickBuild({
  acquierId: BankBIN.VIETCOMBANK,
  merchantId: '0123456789',
  serviceCode: ServiceCode.QRIBFTTA,
});

// Full build with chaining
const qrString = new VietQRV1Builder()
  .setMerchantAccountInfo({ ... })
  .setTxnAmount('50000')
  .setTxnDescription('Thanh toan')
  .build();

// Generate QR image (returns base64 PNG)
const base64 = await builder.generateQR({ width: 300, logo: true });
```

### VietQrV1Decryptor

Parses a VietQR string back to structured data.

```typescript
const decryptor = new VietQrV1Decryptor();
decryptor.isValidChecksum(qrString); // CRC-16 validation
const data = decryptor.decrypt(qrString, { lean: true }); // lean removes empty fields
```

## Public API Exports

All public symbols are re-exported from `src/index.ts`:

**Classes:** `VietQRV1Builder`, `VietQrV1Decryptor`

**Enums:** `VietQrFieldID`, `AdditionalDataFieldID`, `LanguageTemplateFieldID`, `BeneficaryOrganizationFieldID`, `VietQrVersion`, `VietQrInitiateMethod`, `ServiceCode`, `MerchantCategoryCode`, `TipOrConvenienceIndicatorType`, `AdditionalConsumerDataReq`, `GUID`, `BankBIN`, `SupportLevel`

**Constants:** `DEFAULT_CURRENCY` (704/VND), `DEFAULT_COUNTRY_CODE` ('VN'), `DEFAULT_VIETQR_LOGO`, `Banks` (array of 59 bank records)

**Interfaces:** `IVietQrDataV1`, `IMerchantAccountInfo`, `IBeneficiaryOrganiation`, `IAdditionalData`, `ILanguageTemplate`, `IBasicVietQrData`, `IGenerateQROptions`, `IDecryptedQrDataOptions`

**Utils, the schema and the TLV codec are internal** — not re-exported from the package entry.

**Every VietQR field is declared once, in `src/schema/vietqr-v1.fields.ts`.** `encodeVietQr` (the builder's `build()`) and `decodeVietQr` (the decryptor's `decrypt()`) walk that table, so a field or rule is added or changed there and nowhere else, and it applies in both directions. Both sit on `src/tlv/tlv.ts`, which owns `{id}{len}{value}` and the `6304`/CRC frame and knows nothing about VietQR fields.

**One rule, one message, in both directions.** The builder throws the message `decrypt()` gives for the same rule. Error messages are part of the contract (users match on them) — keep them verbatim; `vietqr-v1.spec.ts` asserts each rule from both sides.

**`VietQrV1Decryptor`'s interface is `decrypt` + `isValidChecksum`.** Test through it and the builder, not through the schema's internals.

## QR String Format (EMVCo/VietQR)

Each field follows `{ID}{2-digit-length}{value}`, e.g. `000201` = field 00, length 02, value "01".

Top-level fields (IDs from `VietQrFieldID`):
- `00` — Payload format indicator (`01`)
- `01` — Initiate method: `11` static, `12` dynamic
- `38` — Merchant account info (NAPAS GUID + beneficiary org + service code)
- `52` — Merchant category code
- `53` — Currency (704 = VND)
- `54` — Transaction amount
- `58` — Country code (`VN`)
- `59` — Merchant name
- `60` — Merchant city
- `62` — Additional data (reference, description, etc.)
- `63` — CRC-16 CCITT checksum (always last, 4 hex chars)

## Testing

Framework: **Jest 30 + ts-jest** — test files are `*.spec.ts` co-located with source.

```bash
npm test             # All tests
npm run test:cov     # With coverage (outputs to coverage/)
```

Test reports also generated as JUnit XML (`junit.xml`, gitignored).

No mocking of external dependencies — tests use real VietQR string fixtures.

## Dependencies

| Package | Purpose |
|---------|---------|
| `canvas` | PNG rendering for QR image generation |
| `qrcode` | QR code string → canvas |
| `crc` | CRC-16 CCITT checksum |

ISO country and currency codes are tables in `src/constants/iso.constants.ts`, not a dependency.

`npm audit --omit=dev` (what a consumer installs) must stay at zero; check it, and `npm audit`, after any dependency change.

**Dependabot** (`.github/dependabot.yml`) opens weekly pull requests against `develop`: npm minor/patch in two groups (`dev-dependencies`, `production-dependencies`), every major on its own, and the GitHub Actions (the SHA pins in `release.yml` included) as one group. A Dependabot pull request merges like any other: CI's `verify` and `mutation` pass. For a major, read the changelog first.

**`overrides` in `package.json` is a debt with a due date.** Each entry forces a patched copy of a dev-only tool's dependency, and goes once its parent's own range admits the fix:
- `glob` → `^14.0.9`, everywhere: jest 30.5 asks for `glob ^13.0.6` (and `test-exclude`, under `babel-plugin-istanbul`, for `^10`), and every 13.x is advised against (GHSA-qxr8-q827-836c; fixed in 14.0.6). glob 14 brings minimatch 11 itself. Drop once jest and `test-exclude` ask for glob ≥14.0.6.
- `@stryker-mutator/core` and `test-exclude` → `minimatch ^11.0.21`: both ask for `^10`, and every 10.x is advised against (fixed only in 11). Drop each once it asks for minimatch 11.

`minimatch` is overridden per parent, never everywhere: eslint 9 calls its `minimatch` 3 as a function, which minimatch 11 is not (and 3.1.5 is outside these advisories). Do not key an override by a version range (`"glob@^13"`): npm 11 honours it, but npm 10 — what Node 20 and 22 ship, and CI runs — then refuses the lockfile at `npm ci`. Check a lockfile change with both: `npm ci` and `npx -y npm@10 ci --dry-run`. An override reaches a lockfile entry only when npm resolves it again: after changing one, delete the affected `node_modules/...` entries from `package-lock.json` and `npm install`.

## TypeScript

- Target: `es2017`, module: `commonjs`
- `declaration: true` — `.d.ts` files generated alongside JS
- Strict mode via ESLint (`@typescript-eslint/recommended`)
- Decorators enabled (`emitDecoratorMetadata`, `experimentalDecorators`)

## Release Process

Publishing is CI's (see CI and releases): a `release/x.y.z` branch from `develop` bumps the version (`npm version x.y.z --no-git-tag-version`), merges into `master` by pull request, and the tag `vx.y.z` on that merge commit runs `release.yml`. Then bring the bump back to `develop` with a pull request from `master`. `npm run release:patch|minor|major` does the bump and tag push in one step, on `master`.

There is no pre-commit hook: `npm run format` (pretty-quick on the staged files) is run by hand, and CI's `lint:check` fails on unformatted code.

# Channel App Template Frontend

Management dashboard for the Channel App Template backend. Provides log viewing,
task triggering, reports, and a KPI dashboard for monitoring sales channel
integrations.

Built as an [Akinon UI](https://docs.akinon.com/akinon-ui) fullpage extension
that runs inside the Omnitron shell via secure iframe sandboxing and the UI
Protocol.

## Tech Stack

| Category          | Technology                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| Framework         | React 19, TypeScript 5.9                                                                           |
| Meta-framework    | TanStack Start (SSR via Nitro)                                                                     |
| Routing           | TanStack Router (file-based)                                                                       |
| Data Fetching     | TanStack React Query v5                                                                            |
| Build Tool        | Vite 7                                                                                             |
| UI                | [Akinon UI Kit](https://docs.akinon.com/akinon-ui) (buttons, tables, forms, filters, modals, etc.) |
| Shell Integration | @akinon/app-client + UI Protocol (postMessage)                                                     |
| i18n              | @akinon/akilocale (English, Turkish)                                                               |
| API Client        | Auto-generated via Orval (OpenAPI)                                                                 |
| Testing           | Vitest, @testing-library/react                                                                     |
| Package Manager   | pnpm                                                                                               |

## Project Structure

```
src/
├── api/                    # Orval-generated API client & schemas
│   ├── dashboard/          # Dashboard queries
│   ├── flows/              # Flow & step queries
│   ├── reports/            # Report mutations
│   ├── tasks/              # Task & trigger operations
│   ├── steps/              # Step exception queries
│   └── schemas/            # Generated TypeScript types
├── components/
│   ├── breadcrumb.tsx      # Breadcrumb navigation
│   ├── link.tsx            # Navigation link wrapper
│   └── page-heading.tsx    # Page title with action buttons
├── constants/              # Table columns, routes, time formats, trigger configs
├── hooks/
│   └── useClientMutator.ts # Client-side mutation hook
├── lib/
│   ├── fetcher.ts          # Server-side fetch with auth token injection
│   ├── mutator.ts          # Orval mutator wrapper
│   ├── rpc.ts              # TanStack Start server function
│   ├── session.ts          # Cookie-based session management
│   ├── omnitron-token.ts   # Token setter from Akinon Shell
│   ├── general.ts          # General utilities
│   └── table.ts            # Client-side pagination helper
├── providers/
│   ├── akinon.tsx          # Akinon Shell + i18n provider
│   └── query.tsx           # React Query provider with SSR hydration
├── routes/                 # File-based pages
│   ├── __root.tsx          # Root layout (providers, fonts, shell)
│   ├── index.tsx           # Home page
│   ├── dashboard/
│   │   └── index.tsx       # KPI dashboard (total SKU, on-sale, stocks)
│   ├── log/
│   │   ├── index.tsx       # Flow log list with filtering
│   │   ├── -flow-detail-modal.tsx
│   │   └── -transaction-modal.tsx
│   ├── report/
│   │   ├── index.tsx       # Price & stock difference reports
│   │   ├── -export-modals.tsx  # Sync/async CSV export
│   │   └── list-products-not-reflected-in-sales/
│   │       └── index.tsx   # Not-for-sale product report
│   ├── alarm/
│   │   └── index.tsx       # Alarm management (placeholder)
│   └── trigger/
│       ├── index.tsx       # Celery task list & trigger UI
│       └── -trigger-modal.tsx
├── types/                  # TypeScript type definitions
├── router.tsx              # Router configuration
├── routeTree.gen.ts        # Auto-generated route tree (do not edit)
└── main.tsx                # App entry point
```

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm
- Backend running (FastAPI on port 8007)

### Environment Setup

```bash
cp .env.example .env
```

Edit `.env`:

```env
# Required: 32+ character secret for encrypting session cookies
SESSION_SECRET=your_32_character_session_secret

# Backend API URL (FastAPI server)
# Defaults to http://0.0.0.0:8007 if not set
API_URL=http://0.0.0.0:8007

# Omnitron token for Akinon UI Shell integration
VITE_OMNI_TOKEN=your-omnitron-token
```

| Variable          | Required | Description                                                                            |
| ----------------- | -------- | -------------------------------------------------------------------------------------- |
| `SESSION_SECRET`  | Yes      | Encryption key for server-side session cookies. Must be at least 32 characters.        |
| `API_URL`         | No       | FastAPI backend URL. Defaults to `http://0.0.0.0:8007`. Override for remote backends.  |
| `VITE_OMNI_TOKEN` | Yes      | Omnitron authentication token for the Akinon UI Shell. Exposed to the client via Vite. |

### Development

```bash
pnpm install
pnpm dev
```

This runs two processes concurrently:

| Process       | Port | Description                                                     |
| ------------- | ---- | --------------------------------------------------------------- |
| Client (Vite) | 4001 | The application itself                                          |
| Shell         | 4000 | Akinon UI Shell simulating Omnitron (loads client in an iframe) |

Open http://localhost:4000 to access the app inside the shell.

To run individually:

```bash
pnpm dev:client   # Client only on port 4001
pnpm dev:shell    # Shell only on port 4000
```

### Build & Production

```bash
pnpm build        # Production build (outputs to .output/)
pnpm serve        # Preview production build
pnpm start        # Start production server (node .output/server/index.mjs)
```

### Code Quality

```bash
pnpm lint         # Run ESLint
pnpm format       # Run Prettier
pnpm check        # Auto-fix both (Prettier + ESLint)
pnpm test         # Run Vitest
```

## API Client Generation

The API client is auto-generated from the backend's OpenAPI spec using
[Orval](https://orval.dev):

```bash
# Regenerate API client from OpenAPI spec
pnpm orval

# Or with .env.local overrides
pnpm sync:openapi
```

Configuration in `orval.config.mjs`: generates React Query hooks with fetch
client, outputs to `src/api/` with schemas in `src/api/schemas/`.

The custom mutator (`src/lib/mutator.ts`) wraps all generated API calls through
a server-side function, which handles auth token injection and API URL
resolution.

## Architecture Notes

### Data Fetching Flow

```
Component (useQuery/useMutation)
  -> Orval-generated hook
    -> mutator.ts (client wrapper)
      -> rpc.ts (TanStack Start server function)
        -> fetcher.ts (adds auth token, calls backend)
          -> FastAPI backend (:8007)
```

All API calls route through a server-side function (`createServerFn`), so the
backend URL and auth token are never exposed to the browser.

### Akinon UI Integration

This app is an
[Akinon UI fullpage extension](https://docs.akinon.com/akinon-ui). In production
it is loaded inside Omnitron's shell via a secure iframe. The communication
between the shell and the app happens through the UI Protocol (postMessage API):

- **@akinon/app-client** handles the extension side of the protocol (receiving
  navigation context, locale, auth token)
- **Akinon UI Kit** provides the pre-themed React components (tables, forms,
  filters, modals, buttons, etc.) so the app looks native to Omnitron
- **shell.config.js** configures the development shell that simulates the
  Omnitron environment locally

### File-Based Routing Conventions

- `routes/foo/index.tsx` -> `/foo` page
- `routes/foo/-bar.tsx` -> Private component (not a route), prefixed with `-`
- `routeTree.gen.ts` is auto-generated by the TanStack Router plugin; do not
  edit manually

## Internationalization

Translation files live in `public/locales/{lang}/translations.json` (English and
Turkish).

Usage in components:

```tsx
const { t } = useTranslation('translations');
return <span>{t('dashboard.title')}</span>;
```

## Deployment

The frontend is **not deployed separately**. It is built and bundled as part of
the main Channel App Template application on
[ACC (Akinon Commerce Cloud)](https://docs.akinon.com/products/acc).

During the ACC build process (`build.sh`):

1. Python dependencies are installed
2. Frontend is built via `pnpm build` (outputs to `frontend/.output/`)
3. `node_modules` are pruned to reduce image size

At runtime, the `web` process in the Procfile starts both services in a single
container:

```
web: bash -c 'uvicorn ... --port=8007 & NITRO_PORT=8008 node frontend/.output/server/index.mjs'
```

- **FastAPI** serves the backend API on port 8007
- **Nitro** (TanStack Start SSR server) serves the frontend on port 8008

ACC infrastructure handles routing between the two.

## Resources

- [Akinon UI Documentation](https://docs.akinon.com/akinon-ui)
- [TanStack Router](https://tanstack.com/router)
- [TanStack Query](https://tanstack.com/query)
- [TanStack Start](https://tanstack.com/start)
- [Orval](https://orval.dev)
- [Akinon Documentation](https://docs.akinon.com)

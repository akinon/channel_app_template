# Channel App Template

A template application for building sales channel integrations on [Akinon Commerce Cloud (ACC)](https://docs.akinon.com/products/acc). It provides the scaffolding to connect any marketplace or sales channel to the Omnitron platform, handling product, stock, price, image, and order synchronization out of the box.

Companies with sufficient technical expertise can clone this repository, implement the marketplace-specific connector logic, and deploy it as a standalone application on ACC.

For detailed development documentation, see the [Channel App Template Technical Guides](https://docs.akinon.com/technical-guides/channel-app-template).

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Frontend (React)                         │
│         Dashboard  ·  Logs  ·  Reports  ·  Task Triggers        │
└──────────────────────────────┬──────────────────────────────────┘
                               │ REST API
┌──────────────────────────────┴──────────────────────────────────┐
│                      FastAPI Backend                            │
│            Routes  ·  Auth Middleware  ·  Schemas                │
└──────┬──────────────────────────────────────────┬───────────────┘
       │                                          │
┌──────┴──────┐                          ┌────────┴────────┐
│ Celery Beat │  scheduled/on-demand     │   PostgreSQL    │
│   Workers   │──────────────────────────│   (Log Store)   │
└──────┬──────┘                          └─────────────────┘
       │
┌──────┴──────────────────────────────────────────────────────────┐
│                      Service Layer (channel_app)                │
│  ProductService · StockService · PriceService · OrderService    │
└──────┬───────────────────────────────────┬──────────────────────┘
       │                                   │
┌──────┴──────────┐               ┌────────┴──────────┐
│    Omnitron     │               │  Sales Channel    │
│  Integration    │               │  Integration      │
│  (ACC API)      │               │  (Marketplace)    │
└─────────────────┘               └───────────────────┘
```

### Data Flow

1. **Outbound (Omnitron -> Channel):** Celery tasks fetch product/stock/price/image data from Omnitron via `OmnitronIntegration`, then push it to the marketplace through `ChannelIntegration` command classes.
2. **Inbound (Channel -> Omnitron):** Order tasks pull orders from the marketplace, transform them, and create them in Omnitron.
3. **Batch Tracking:** Every operation is wrapped in a batch request that follows a state machine: `initialized -> commit -> sent_to_remote -> ongoing -> done/fail`.

## Tech Stack

### Backend

| Component      | Technology                                           |
| -------------- | ---------------------------------------------------- |
| Language       | Python 3.8+                                          |
| API Framework  | FastAPI                                              |
| Task Queue     | Celery 5 with Redis broker                           |
| Database       | PostgreSQL (logs & reports)                          |
| ORM            | SQLAlchemy 2.0 + Alembic                             |
| Omnitron SDK   | omnisdk                                              |
| Core Library   | [channel_app](https://github.com/akinon/channel_app) |
| Monitoring     | Sentry, Flower                                       |
| Object Storage | AWS S3 (via boto3)                                   |

### Frontend

| Component      | Technology                         |
| -------------- | ---------------------------------- |
| Framework      | React 19 with TypeScript 5.9       |
| Meta-framework | TanStack Start (SSR)               |
| Routing        | TanStack Router (file-based)       |
| Data Fetching  | TanStack Query v5                  |
| Build Tool     | Vite 7                             |
| UI Library     | Akinon UI                          |
| i18n           | English & Turkish                  |
| API Client     | Auto-generated via Orval (OpenAPI) |

## Project Structure

```
channel_app_template/
├── channel_app_template/           # Main Python package
│   ├── akinon/
│   │   └── integration.py          # OmnitronIntegration config
│   ├── api/                        # FastAPI REST API
│   │   ├── main.py                 # App factory & middleware
│   │   ├── routes.py               # API endpoints
│   │   ├── schemas.py              # Pydantic models
│   │   ├── middlewares.py          # Token authentication
│   │   ├── database.py             # DB session management
│   │   ├── helpers.py              # Task utils & CSV export
│   │   └── exports/                # Generated CSV files
│   ├── app/
│   │   └── tasks.py                # All Celery task definitions
│   ├── celery_app/
│   │   ├── celery.py               # Celery app instance & Sentry
│   │   ├── celeryconfig.py         # Broker & serializer config
│   │   └── celery_schedule_conf.py # Cron schedules (commented)
│   ├── channel/
│   │   ├── integration.py          # ChannelIntegration (action map)
│   │   └── commands/               # ★ Implement your logic here
│   │       ├── products.py         # Product send/check commands
│   │       ├── product_stocks.py   # Stock send/check commands
│   │       ├── product_prices.py   # Price send/check commands
│   │       ├── product_images.py   # Image send/check commands
│   │       ├── setup.py            # Category & attribute sync
│   │       └── orders/
│   │           └── orders.py       # Order fetch/update/cancel
│   └── settings.py                 # Env-based configuration
├── frontend/                       # React SPA
│   ├── src/
│   │   ├── routes/                 # File-based route pages
│   │   ├── api/                    # Auto-generated API client
│   │   ├── components/             # Shared UI components
│   │   ├── lib/                    # Fetcher, session, utils
│   │   ├── providers/              # React Query & Akinon shell
│   │   ├── constants/              # Table, route, time configs
│   │   ├── hooks/                  # Custom React hooks
│   │   └── types/                  # TypeScript type definitions
│   └── public/locales/             # i18n translations (en, tr)
├── docs/                           # Sphinx documentation (RST)
├── requirements.txt
├── setup.py
├── tox.ini
├── .env.example
├── Procfile-dist
├── akinon.json-dist
└── build.sh-dist
```

## Getting Started

### Prerequisites

- Python 3.8+
- Redis (for Celery broker & cache)
- PostgreSQL (for log storage)
- Node.js 18+ & pnpm (for frontend)
- An Omnitron account with channel & catalog configured

### 1. Clone & Set Up Environment

```bash
git clone https://github.com/akinon/channel_app_template.git
cd channel_app_template

python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env` with your credentials:

```env
# Omnitron connection. channel_app builds OMNITRON_URL as https://<MAIN_APP_URL>/;
# if you set OMNITRON_URL yourself it must start with https:// (http is rejected).
MAIN_APP_URL=your-omnitron-instance.akinoncloud.com
OMNITRON_USERNAME=your-username
OMNITRON_PASSWORD=your-password
OMNITRON_CHANNEL_ID=1
OMNITRON_CATALOG_ID=1

# Redis
BROKER_HOST=127.0.0.1
BROKER_PORT=6379
BROKER_DATABASE_INDEX=4
CACHE_HOST=127.0.0.1
CACHE_PORT=6379
CACHE_DATABASE_INDEX=3

# Integration modules (defaults work out of the box)
OMNITRON_MODULE=channel_app_template.akinon.integration
CHANNEL_MODULE=channel_app_template.channel.integration

# PostgreSQL (log database)
DB_HOST=localhost
DB_USER=postgres
DB_PASSWORD=your-password
DB_PORT=5432
DB_NAME=sales_channel_logs

# Storage for full logs and CSV exports. The API and the Celery worker must
# see the same storage: use S3 when they run in separate containers (ACC).
USE_LOCAL_STORAGE=false            # true: write under LOCAL_STORAGE_PATH instead of S3
LOCAL_STORAGE_PATH=./local_storage
S3_REGION_NAME=eu-west-1
S3_BUCKET_NAME=your-bucket
# AWS credentials are read by boto3 (AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY or an IAM role)

# API authentication: seconds the channel token read from Omnitron is cached
CHANNEL_TOKEN_CACHE_TTL=60

# Alarms (see "Alarms" below)
ALARM_STALE_FLOWS='{"Insert Products":120,"Update Stocks":30}'
ALARM_REJECTED_WINDOW_MINUTES=60
ALARM_REJECTED_THRESHOLD=1
```

Load the environment:

```bash
set -a; . ./.env; set +a   # handles quoted values such as ALARM_STALE_FLOWS
```

### 3. Set Up the Database

```bash
createdb sales_channel_logs
python -m channel_app.migrate   # applies channel_app's log migrations; safe to re-run
```

### 4. Start Backend Services

```bash
# Terminal 1 - Celery worker
celery -A channel_app_template.celery_app.celery worker --loglevel=info

# Terminal 2 - Celery beat (scheduler)
celery -A channel_app_template.celery_app.celery beat --loglevel=info

# Terminal 3 - FastAPI server
uvicorn channel_app_template.api.main:app --host 0.0.0.0 --port 8007 --reload

# Terminal 4 - Flower (optional, task monitoring)
celery -A channel_app_template.celery_app.celery flower
```

### 5. Configure Frontend Environment

```bash
cd frontend
cp .env.example .env
```

Edit `frontend/.env`:

```env
# Required: 32+ character secret for encrypting session cookies
SESSION_SECRET=your_32_character_session_secret

# Backend API URL (FastAPI server)
# Defaults to http://0.0.0.0:8007 if not set
API_URL=http://0.0.0.0:8007

# Omnitron token for Akinon UI Shell integration
VITE_OMNI_TOKEN=your-omnitron-token
```

| Variable          | Required | Description                                                                                |
| ----------------- | -------- | ------------------------------------------------------------------------------------------ |
| `SESSION_SECRET`  | Yes      | Encryption key for server-side session cookies. Must be at least 32 characters.            |
| `API_URL`         | No       | FastAPI backend URL. Defaults to `http://0.0.0.0:8007`. Override for remote backends.      |
| `VITE_OMNI_TOKEN` | Yes      | Omnitron authentication token used by the Akinon UI Shell. Exposed to the client via Vite. |

### 6. Start Frontend

```bash
pnpm install
pnpm dev
```

## Implementing a Channel Integration

The core of this template is the **command classes** under `channel_app_template/channel/commands/`. Each command follows a pipeline pattern:

```
get_data() -> validated_data() -> transform_data() -> send_request() -> normalize_response()
```

All commands raise `NotImplementedError` by default. You must implement them for your target marketplace.

### Example: Implementing Product Sync

```python
# channel_app_template/channel/commands/products.py

class SendInsertedProducts(AppSendInsertedProducts):
    param_sync = True

    def get_data(self):
        return self.objects

    def validated_data(self, data):
        # Validate products before sending
        return [p for p in data if p.sku]

    def transform_data(self, data):
        # Transform to marketplace format
        return [
            {
                "sku": product.sku,
                "title": product.name,
                "price": str(product.price),
                "stock": product.stock,
            }
            for product in data
        ]

    def send_request(self, transformed_data):
        # Call marketplace API
        response = self.session.post(
            "https://api.marketplace.com/products",
            json=transformed_data
        )
        return response

    def normalize_response(self, data, validated_data, transformed_data, response):
        # Parse marketplace response into standard DTOs
        results = response.json()
        response_dtos = []
        error_dtos = []

        for item in results:
            if item["status"] == "success":
                response_dtos.append(
                    ProductBatchRequestResponseDto(
                        sku=item["sku"],
                        remote_id=item["marketplace_id"],
                        status="SUCCESS",
                    )
                )
            else:
                error_dtos.append(
                    ErrorReportDto(
                        error_code=item.get("error_code", "UNKNOWN"),
                        error_description=item.get("message", ""),
                    )
                )

        return response_dtos, error_dtos, None
```

### Commands to Implement

| Domain       | Commands                                                                                                                      | Description                        |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| **Products** | `SendInsertedProducts`, `SendUpdatedProducts`, `SendDeletedProducts`, `CheckProducts`, `CheckDeletedProducts`                 | Product CRUD & async status checks |
| **Stocks**   | `SendInsertedStocks`, `SendUpdatedStocks`, `CheckStocks`                                                                      | Inventory level sync               |
| **Prices**   | `SendInsertedPrices`, `SendUpdatedPrices`, `CheckPrices`                                                                      | Price sync                         |
| **Images**   | `SendInsertedImages`, `SendUpdatedImages`, `CheckImages`                                                                      | Product image sync                 |
| **Orders**   | `GetOrders`, `SendUpdatedOrders`, `CheckOrders`, `GetCancelledOrders`, `GetCancellationRequests`, `UpdateCancellationRequest` | Order lifecycle management         |
| **Setup**    | `GetCategoryTreeAndNodes`, `GetCategoryAttributes`, `GetAttributes`, `GetChannelConfSchema`                                   | Category & attribute mapping       |

### Enabling Celery Beat Schedules

After implementing your commands, uncomment the relevant cron jobs in `celery_app/celery_schedule_conf.py`:

```python
CELERYBEAT_SCHEDULE = {
    'insert-and-update-products-cron': {
        'task': 'channel_app_template.app.tasks.insert_and_update_products',
        'schedule': crontab(minute='*/15'),
        'args': (),
    },
    # ... enable other tasks as needed
}
```

## API Endpoints

All endpoints require `Authorization: Token <omnitron_token>` header.

| Method | Endpoint                             | Description                                                      |
| ------ | ------------------------------------ | ---------------------------------------------------------------- |
| GET    | `/api/flows`                         | List log flows (filterable by transaction_id, flow_name, status) |
| GET    | `/api/flows/{flow_id}`               | Get single flow detail                                           |
| GET    | `/api/flows/{flow_id}/steps`         | Get steps for a flow                                             |
| GET    | `/api/steps/{step_id}/exceptions`    | Get exceptions for a step                                        |
| GET    | `/api/task-list`                     | List all registered Celery tasks                                 |
| POST   | `/api/trigger-task`                  | Trigger a task by name with params                               |
| GET    | `/api/task-status/{task_id}`         | Check async task status                                          |
| GET    | `/api/reports/not-for-sale-products` | Products not reflected in sales channel                          |
| POST   | `/api/reports/differences/price`     | Price difference report (with optional CSV export)               |
| POST   | `/api/reports/differences/stock`     | Stock difference report (with optional CSV export)               |
| GET    | `/api/exports/{type}/{file}`         | Download a CSV export (`type`: `price` or `stock`)               |
| GET    | `/api/dashboard`                     | Dashboard KPIs: catalog SKUs, SKUs accepted by the marketplace, stock records |
| GET    | `/api/alarms`                        | Active alarms computed from the log database                     |

Dashboard and report endpoints only read from Omnitron: they never create batch
requests or integration actions, so opening them cannot block the sync flows.
Empty reports return `200 []`; an Omnitron failure returns `502`.

CSV exports (`?export=true`, optionally `&async_export=true`) return
`{"file_path": "/api/exports/<type>/<file>.csv"}`; async exports return a task
whose result carries the same `file_path`.

## Alarms

The Alarm page lists problems computed from the log database on every request
(no Omnitron calls, no extra tables):

| Type            | Severity | When                                                                           |
| --------------- | -------- | ------------------------------------------------------------------------------ |
| `stale`         | critical | A flow in `ALARM_STALE_FLOWS` has not run for longer than its minutes          |
| `never_ran`     | warning  | A flow in `ALARM_STALE_FLOWS` has never run                                    |
| `failing`       | critical | The last run of a flow ended with an error                                     |
| `rejected_rows` | warning  | The marketplace rejected `ALARM_REJECTED_THRESHOLD`+ rows of a flow within `ALARM_REJECTED_WINDOW_MINUTES` |

`ALARM_STALE_FLOWS` is a JSON object of flow name to minutes. Use the flow names
shown on the Log page and match your Celery beat schedule. An invalid value
stops the API at startup with a message naming the variable.

## Deployment on ACC

The backend and frontend are deployed together as a **single application** on [ACC (Akinon Commerce Cloud)](https://docs.akinon.com/products/acc). Three template files are provided in the repository root:

- **`akinon.json-dist`** - ACC application manifest (runtime, addons, process formation, required env vars)
- **`build.sh-dist`** - Build script that installs Python deps, builds the frontend via pnpm, and prunes node_modules
- **`Procfile-dist`** - Defines three process types:
  - `worker` - Celery worker
  - `beat` - Celery beat scheduler
  - `web` - Runs both FastAPI (:8007) and the Nitro frontend SSR server (:8008) in a single container

To deploy:

1. Copy the `-dist` files to their final names (`akinon.json`, `build.sh`, `Procfile`) and customize as needed.
2. Follow the [ACC deployment guide](https://docs.akinon.com/tutorials/acc/how-to-move-apps-into-acc) to create a project and application.
3. Set all environment variables (backend `.env` + frontend `SESSION_SECRET`, `API_URL`, `VITE_OMNI_TOKEN`) in your ACC application settings. Keep `USE_LOCAL_STORAGE` off and configure S3: `web` and `worker` run in separate containers and do not share a disk.
4. Deploy and enable your Celery beat schedules.
5. After deployment, a sales channel will be automatically created in Omnitron. Configure it via **Omnitron > Settings > Sales Channels**.

For the initial ACC setup, see the [Quick Start guide](https://docs.akinon.com/quick-start).

## Documentation

Sphinx-based documentation is available under `docs/`:

```bash
cd docs
pip install -r source/requirements.txt
make html
# Open docs/build/html/index.html
```

## Testing

```bash
# Backend API tests
pip install -r requirements-dev.txt
python -m pytest            # or: tox

# Frontend
cd frontend && pnpm lint && pnpm test
```

Celery's default prefork pool does not work on macOS; for local development
start the worker with `--pool threads`.

## License

Copyright Akinon. See the repository for license details.

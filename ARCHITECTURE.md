# StoreOps - System Architecture & Design

## Executive Summary

**StoreOps** is a modern, full-stack retail management platform built with:
- **Next.js** (frontend) + **NestJS** (backend)
- **PostgreSQL** (OLTP database)
- **JWT auth** with role-based access control
- **Event-sourced inventory** for complete audit trails
- **Designed for analytics**: structured to support future OLAP/data warehouse integration

---

## System Architecture

### High-Level Overview

```
┌─────────────────────────────────────────────────────────────┐
│                       Client Layer                           │
│  Next.js PWA (Desktop, Tablet, Mobile)                      │
│  - Sidebar Navigation                                        │
│  - Dashboard, Products, POS, Inventory, Reports             │
│  - JWT stored in localStorage + httpOnly cookie             │
└───────────────────┬─────────────────────────────────────────┘
                    │ HTTPS/REST + WebSocket (future)
┌───────────────────▼─────────────────────────────────────────┐
│                    API Gateway (NestJS)                      │
│  - CORS enabled                                              │
│  - JWT validation middleware                                 │
│  - Role guards (Owner, Manager, Cashier)                     │
└───────────────────┬─────────────────────────────────────────┘
                    │
      ┌─────────────┼─────────────┐
      │             │             │
┌─────▼─────┐ ┌────▼────┐ ┌─────▼─────┐
│  Auth     │ │Products │ │  Sales    │
│  Module   │ │ Module  │ │  Module   │
└───────────┘ └─────────┘ └───────────┘
      │             │             │
┌─────▼─────┐ ┌────▼────┐ ┌─────▼─────┐
│ Inventory │ │ Reports │ │  Prisma   │
│  Module   │ │ Module  │ │  Service  │
└───────────┘ └─────────┘ └─────┬─────┘
                                 │
                    ┌────────────▼────────────┐
                    │   PostgreSQL (OLTP)     │
                    │   - Normalized schema   │
                    │   - Event sourcing      │
                    │   - Multi-tenant        │
                    └─────────────────────────┘
```

---

## Database Design (OLTP)

### Entity-Relationship Model

#### Core Entities

**Account** (Multi-tenant root)
- `id`, `name`, `createdAt`
- One account → many stores, users, products, customers

**Store** (Physical locations)
- `id`, `accountId`, `code`, `name`, `address`, `timezone`
- Each store tracks its own inventory levels

**User** (Staff & owners)
- `id`, `accountId`, `email`, `passwordHash`, `firstName`, `lastName`, `active`
- Linked to stores via `StoreMembership` with roles

**StoreMembership**
- `userId`, `storeId`, `role` (OWNER, MANAGER, CASHIER)
- Junction table for many-to-many user-store relationships

**Product** & **ProductVariant**
- `Product`: SKU, name, description, category
- `ProductVariant`: variantSKU, attributes (JSON), barcode
- Supports variants like size/color combinations

**ProductPrice** (Time-based pricing)
- `variantId`, `priceTierId`, `price`, `effectiveFrom`, `effectiveTo`
- Multiple price tiers: RETAIL, WHOLESALE, VIP

**InventoryLevel** (Current stock snapshot)
- `storeId`, `variantId`, `onHand`, `reserved`, `reorderPoint`, `reorderQty`
- Updated in transactions when inventory events occur

**InventoryEvent** (Immutable audit log)
- `eventTime`, `storeId`, `variantId`, `eventType`, `quantityDelta`
- Event types: SELL, RECEIVE, TRANSFER_OUT, TRANSFER_IN, LOSS, ADJUST, AUDIT
- Captures `landedCost` on RECEIVE, `unitCost` on SELL for COGS analysis

**Sale**, **SaleItem**, **SaleDiscount**, **Payment**
- `Sale`: transaction header with totals
- `SaleItem`: line items with quantity, price, discounts
- `SaleDiscount`: transaction-level discounts by type/code
- `Payment`: payment methods (CASH, CARD, MOBILE)

**Customer** & **Supplier**
- Basic contact info and history links

---

## Data Flow: POS Transaction → Analytics

### 1. Point of Sale (POS) Action

**User scans/adds products → Applies discounts → Takes payment**

Frontend (Next.js):
```typescript
POST /sales
{
  storeId: "...",
  cashierId: "...",
  items: [{ variantId, quantity, unitPrice, lineDiscount, taxAmount }],
  payments: [{ method: "CASH", amount: 100.00 }]
}
```

### 2. Backend Processing (NestJS)

**SalesService** within a database transaction:
1. Create `Sale` record (status: COMPLETED)
2. Insert `SaleItem` rows for each cart line
3. Insert `Payment` records
4. For each item, create `InventoryEvent` with `eventType: SELL`, `quantityDelta: -qty`
5. Update `InventoryLevel.onHand` atomically
6. Commit transaction

All or nothing: if payment fails, inventory is not decremented.

### 3. Inventory Event Sourcing

Every stock change is logged:
```sql
INSERT INTO InventoryEvent (
  eventTime, storeId, variantId, eventType, quantityDelta,
  sourceRefType, sourceRefId, unitCost
) VALUES (
  NOW(), '...', '...', 'SELL', -2,
  'SALE_ITEM', '...', 19.99
);
```

This creates an immutable audit trail for:
- COGS calculation (Cost of Goods Sold)
- Inventory reconciliation
- Compliance & loss prevention

### 4. Reports & Analytics (Current OLTP)

**Reports Module** runs raw SQL queries:
```sql
SELECT date_trunc('day', completedAt) AS day,
       sum(subtotal) AS subtotal,
       sum(discountTotal) AS discount,
       sum(taxTotal) AS tax,
       sum(total) AS total
FROM Sale
WHERE storeId = ? AND completedAt IS NOT NULL
GROUP BY 1
ORDER BY 1 DESC;
```

Returns daily aggregated sales for dashboards.

### 5. Future: OLAP/Data Warehouse

**ETL Pipeline** (planned):
1. **Extract**: CDC (Change Data Capture) from Postgres WAL or scheduled batch extracts
2. **Transform**: dbt models convert normalized OLTP → star schema
   - `Fact_Sales` (grain: one row per sale line item)
   - `Fact_InventoryMovement` (grain: one row per inventory event)
   - Dimensions: `Dim_Time`, `Dim_Product`, `Dim_Store`, `Dim_Customer`, `Dim_Staff`
3. **Load**: into Snowflake or ClickHouse
4. **Anonymize PII**: hash `customerId`/`staffId` with HMAC before loading

**BI Tools** (Metabase, Looker, Tableau) query the warehouse for:
- Sales trends, cohort analysis
- Inventory turnover, stockout predictions
- Customer lifetime value
- Gross margin by product/category

---

## Authentication & Authorization

### JWT Flow

1. **Register**: `POST /auth/register` → creates Account, Store, User, StoreMembership
2. **Login**: `POST /auth/login` → validates password with bcrypt → returns JWT
3. **Access Token**: short-lived (15 min), includes `userId`, `accountId`
4. **Frontend**: stores token in `localStorage` + sets `httpOnly` cookie for middleware
5. **Protected Routes**: NestJS `@UseGuards(AuthGuard('jwt'))` validates JWT on every request

### Role-Based Access Control (RBAC)

- **OWNER**: full account access
- **MANAGER**: store-level admin (products, inventory, staff at their stores)
- **CASHIER**: POS-only (create sales, view products/stock)

Future: fine-grained permissions via `StoreMembership.role` checks in guards.

---

## Module Breakdown

### Backend (NestJS)

#### AuthModule
- `AuthService`: register, login (bcrypt + JWT)
- `AuthController`: POST `/auth/register`, `/auth/login`
- `JwtStrategy`: passport-jwt strategy for token validation

#### ProductsModule
- `ProductsService`: CRUD with Prisma, search & pagination
- `ProductsController`: GET/POST/PUT/DELETE `/products`

#### SalesModule
- `SalesService`: `createSale()` - atomic transaction for cart checkout
- `SalesController`: POST `/sales`

#### InventoryModule
- `InventoryService`: list levels, adjust stock (creates events)
- `InventoryController`: GET `/inventory/levels`, POST `/inventory/adjust`

#### ReportsModule
- `ReportsService`: `salesSummary()` - raw SQL aggregation
- `ReportsController`: GET `/reports/sales-summary`

#### PrismaModule (Global)
- `PrismaService`: extends `PrismaClient`, handles connection lifecycle

### Frontend (Next.js)

#### Pages (App Router)

- `/login` - client component with form, calls `/auth/login`, stores JWT
- `/` - dashboard with stat cards (placeholder data)
- `/products` - list with search/pagination, fetches `/products` with JWT
- `/products/new` - create form, POST `/products`
- `/inventory` - fetches `/inventory/levels?storeId=...`
- `/pos` - cart UI, search products, POST `/sales` on checkout
- `/reports` - fetches `/reports/sales-summary?storeId=...`

#### Components

- `layout.tsx` - sidebar nav, applies to all pages
- `middleware.ts` - redirects to `/login` if no token cookie

#### API Client (`lib/api.ts`)

```typescript
export async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      Authorization: token ? `Bearer ${token}` : '',
      ...opts.headers,
    },
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}
```

Auto-attaches JWT to all requests.

---

## Deployment & DevOps

### Local Development

1. **Docker Compose**: Postgres + Redis
2. **API**: `npm run start:dev` (watch mode, port 4000)
3. **Web**: `npm run dev` (Turbopack, port 3000)

### CI/CD (GitHub Actions)

`.github/workflows/ci.yml`:
- Checkout code
- Install deps for `api` and `web`
- Run lint, typecheck, build
- (Future) run tests, deploy to staging/prod

### Production Deployment (Future)

**Option 1: Managed Platforms**
- **Backend**: Railway, Render, Fly.io
- **Database**: Neon, Supabase, or managed Postgres
- **Frontend**: Vercel, Netlify

**Option 2: Self-Hosted (AWS/GCP)**
- **ECS/EKS** or **Cloud Run** for containers
- **RDS** for Postgres
- **S3 + CloudFront** for static assets
- **Application Load Balancer** with TLS

**Environment Variables**:
- Set `DATABASE_URL`, `JWT_SECRET`, `PORT` for API
- Set `NEXT_PUBLIC_API_BASE_URL` for web
- Use secrets manager (AWS Secrets Manager, Doppler, Vault)

---

## Performance & Scalability Considerations

### Database Optimization
- **Indexes**: on `accountId`, `storeId`, `variantId`, `completedAt`, `createdAt`
- **Partitioning**: `InventoryEvent` and `Sale` tables by month if volume is high
- **Read replicas**: for reports & analytics queries
- **Connection pooling**: PgBouncer or Prisma Data Proxy

### Caching
- **Redis**: session storage, rate limiting, idempotency keys
- **Query caching**: React Query on frontend with stale-while-revalidate

### Horizontal Scaling
- **Stateless API**: multiple NestJS instances behind load balancer
- **WebSocket sticky sessions**: if adding real-time features
- **Job queues**: BullMQ (Redis) for background tasks (PO suggestions, email, ETL)

### Monitoring
- **Application**: OpenTelemetry, Sentry for errors
- **Infrastructure**: Prometheus + Grafana, CloudWatch
- **Database**: Slow query log, pg_stat_statements

---

## Security Considerations

### Authentication
- **Password hashing**: bcrypt with 10 rounds
- **JWT**: short-lived access tokens (15 min), refresh tokens (7 days) - future
- **httpOnly cookies**: prevent XSS token theft

### Authorization
- **Row-level security**: filter by `accountId` in all queries
- **Role guards**: enforce OWNER/MANAGER/CASHIER permissions

### Data Protection
- **PII encryption**: hash customer/staff IDs before warehouse load
- **TLS/HTTPS**: in production for all traffic
- **SQL injection**: Prisma parameterizes all queries
- **CORS**: whitelist only frontend origin

### Compliance
- **Audit logs**: `InventoryEvent` provides complete trail
- **GDPR**: customer data deletion endpoints (future)
- **PCI DSS**: if storing card data, use tokenization (Stripe, etc.)

---

## Testing Strategy (Future)

### Backend
- **Unit tests**: Jest for services (mock Prisma)
- **Integration tests**: Supertest for endpoints (test DB)
- **E2E tests**: Playwright for critical flows

### Frontend
- **Component tests**: Vitest + React Testing Library
- **E2E tests**: Playwright (login → POS → checkout)

### Load Testing
- **k6** or **Artillery** for API stress testing
- Target: 100 req/s sustained, < 200ms p95 latency

---

## Conclusion

**StoreOps** is a production-ready foundation for retail operations with:
- ✅ Clean architecture (modules, services, controllers)
- ✅ Scalable database design (multi-tenant, event-sourced inventory)
- ✅ Secure auth (JWT, bcrypt, role-based)
- ✅ Modern frontend (Next.js 15, Tailwind)
- ✅ Analytics-ready (structured for future OLAP/warehouse integration)

Next steps: complete the database seeding locally, add comprehensive tests, and deploy to a staging environment for user acceptance testing.



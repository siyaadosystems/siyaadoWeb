# StoreOps - Online Business Management Platform

A full-stack web application for retail store operations: POS, inventory, sales, procurement, and analytics.

## Tech Stack

- **Frontend**: Next.js 15 (App Router), TypeScript, Tailwind CSS
- **Backend**: NestJS, TypeScript, Prisma ORM
- **Database**: PostgreSQL 16
- **Auth**: JWT with bcrypt
- **Dev Tools**: Docker Compose, Prisma Migrate, GitHub Actions CI

## Project Structure

```
riyo/
├── api/               # NestJS backend
│   ├── src/
│   │   ├── auth/      # JWT authentication
│   │   ├── products/  # Product CRUD
│   │   ├── sales/     # POS sales transactions
│   │   ├── inventory/ # Inventory levels & events
│   │   ├── reports/   # Sales analytics
│   │   └── prisma/    # Prisma service
│   └── prisma/
│       ├── schema.prisma  # Database schema
│       ├── seed.ts        # Demo data seed
│       └── migrations/    # DB migrations
├── web/               # Next.js frontend
│   ├── app/
│   │   ├── login/     # Login page
│   │   ├── products/  # Product listing + create
│   │   ├── inventory/ # Stock levels
│   │   ├── pos/       # Point of sale
│   │   └── reports/   # Sales reports
│   └── lib/
│       └── api.ts     # API client helper
└── docker-compose.yml # Local Postgres + Redis
```

## Setup Instructions

### Prerequisites

- Node.js 20+
- PostgreSQL 16 (local or Docker)
- npm

### 1. Install Dependencies

```bash
# API
cd api
npm install

# Web
cd ../web
npm install
```

### 2. Database Setup

**Option A: Use Docker Compose**
```bash
docker compose up -d
```
This starts Postgres on `localhost:5432` and Redis on `localhost:6379`.

**Option B: Use Local Postgres**
Ensure Postgres is running on `localhost:5432`.

### 3. Configure Environment Variables

Create `api/.env`:
```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/storeops?schema=public"
JWT_SECRET="your-secret-key-change-in-production"
PORT=4000
WEB_ORIGIN="http://localhost:3000"
```

Create `web/.env.local`:
```env
NEXT_PUBLIC_API_BASE_URL="http://localhost:4000"
NEXT_PUBLIC_DEMO_STORE_ID="00000000-0000-0000-0000-000000000010"
```

### 4. Run Migrations & Seed

```bash
cd api
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

The seed script creates:
- Demo account and store
- Owner user: `owner@demo.com` / `password123`
- Sample product with pricing and inventory

### 5. Start Development Servers

**Terminal 1 - API:**
```bash
cd api
npm run start:dev
```
API runs on http://localhost:4000

**Terminal 2 - Web:**
```bash
cd web
npm run dev
```
Web runs on http://localhost:3000

### 6. Login & Test

- Open http://localhost:3000/login
- Email: `owner@demo.com`
- Password: `password123`

Navigate to:
- `/products` - Product catalog with search & pagination
- `/products/new` - Create new products
- `/inventory` - Stock levels per store
- `/pos` - Point of sale (search, cart, checkout)
- `/reports` - Daily sales summary

## API Endpoints

### Auth
- `POST /auth/register` - Create account & user
- `POST /auth/login` - Login (returns JWT)

### Products (JWT required)
- `GET /products?q=&page=&pageSize=` - List with search/pagination
- `GET /products/:id` - Get single product
- `POST /products` - Create product
- `PUT /products/:id` - Update product
- `DELETE /products/:id` - Delete product

### Sales (JWT required)
- `POST /sales` - Create sale (cart checkout)

### Inventory (JWT required)
- `GET /inventory/levels?storeId=` - List inventory by store
- `POST /inventory/adjust` - Adjust stock levels

### Reports (JWT required)
- `GET /reports/sales-summary?storeId=&from=&to=` - Daily aggregated sales

## Database Schema

### Key Tables

- `Account` - Multi-tenant account
- `Store` - Physical store locations
- `User` - Staff/owner accounts
- `StoreMembership` - User-store-role mapping
- `Product` / `ProductVariant` - Catalog with variants
- `ProductPrice` - Pricing tiers (retail, wholesale, etc.)
- `InventoryLevel` - Current stock per store/variant
- `InventoryEvent` - Immutable audit trail of all stock movements
- `Sale` / `SaleItem` / `Payment` - POS transactions
- `Customer` - Customer database
- `Supplier` - Vendor management

## Features Implemented

### Backend
✅ JWT authentication with bcrypt password hashing  
✅ Role-based access control (Owner, Manager, Cashier)  
✅ Products CRUD with variants and pricing tiers  
✅ Sales endpoint with atomic cart checkout  
✅ Inventory events (SELL, RECEIVE, ADJUST, TRANSFER, LOSS)  
✅ Real-time inventory level updates  
✅ Sales analytics via raw SQL aggregation  
✅ CORS enabled for frontend  
✅ Pagination & search on products  

### Frontend
✅ Login page with JWT storage (localStorage + cookie)  
✅ Auth middleware (redirects to /login if not authenticated)  
✅ Dashboard with stat cards  
✅ Product listing with search & pagination  
✅ Product creation form  
✅ Inventory levels display  
✅ POS with product search, cart management, checkout  
✅ Reports page with daily sales summary  
✅ Responsive sidebar navigation  

### DevOps
✅ Docker Compose for local Postgres + Redis  
✅ Prisma migrations and seed script  
✅ GitHub Actions CI workflow (lint, typecheck, build)  
✅ TypeScript strict mode throughout  

## Architecture Highlights

### OLTP (Operational Database)
- Normalized PostgreSQL schema for transactional integrity
- Event-sourced inventory movements (append-only `InventoryEvent` table)
- Multi-store support with tenant isolation via `accountId`

### Data Capture for Analytics
- Every sale logs `Sale`, `SaleItem`, `SaleDiscount`, `Payment`
- Inventory changes create immutable `InventoryEvent` records
- Time-series tracking: `eventTime`, `createdAt`, `completedAt`

### Future OLAP/Data Warehouse
- ETL pipeline can use Prisma migrations or CDC (Change Data Capture)
- Transform into star schema: `Fact_Sales`, `Fact_InventoryMovement`
- Dimensions: `Dim_Time`, `Dim_Product`, `Dim_Store`, `Dim_Customer`
- PII anonymization: hash `customerId`/`staffId` before loading to warehouse

## Next Steps (Optional Enhancements)

- [ ] Refresh token rotation
- [ ] Input validation with class-validator or zod
- [ ] Unit & e2e tests (Jest, Supertest, Playwright)
- [ ] Purchase orders and supplier management UI
- [ ] Customer loyalty and history tracking
- [ ] Multi-location transfer orders
- [ ] Barcode scanning support
- [ ] Receipt printing (PDF generation)
- [ ] Export reports to CSV/Excel
- [ ] Real-time dashboard with WebSocket
- [ ] Production deployment (Railway, Render, AWS)
- [ ] Monitoring & logging (Sentry, Datadog)
- [ ] Data warehouse ETL with dbt & Airflow

## License

Proprietary - All rights reserved.

## Support

For issues or questions, contact the development team.



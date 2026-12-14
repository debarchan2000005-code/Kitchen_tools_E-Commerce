UrbanSpoonery --- Kitchen Tools E-Commerce
A modern e-commerce platform for discovering and purchasing kitchen
tools, with a customer storefront and a dedicated administration system.

Built using ai and latest developments tools.
Overview
UrbanSpoonery is designed to provide a smooth shopping experience for
customers and practical tools for store administrators. The application
uses a React-based frontend and Supabase services for authentication,
database operations, and backend functionality.
Key Features
Customer Storefront
- Browse the kitchen tools product catalogue.
- View individual product details.
- Search, filter, and sort products.
- Add products to a shopping cart and maintain a wishlist.
- Create an account, sign in, and manage a customer session.
- Place orders, view order history, and track order status.
- Access order-related actions and download invoices where available.
- View payment instructions and payment options configured by the
  store.
Administration
- Dedicated, protected admin area.
- Manage products and store information.
- Review and manage customer orders.
- Monitor order statuses, payment statuses, and inventory.
- View customer and sales information.
- Use an Analytics Dashboard for deeper business insights.
Analytics Dashboard
The analytics area is intended to help administrators understand store
performance through metrics and breakdowns such as: - Average order
value and customer lifetime value. - Repeat-purchase behaviour and
customer segments. - Customer rankings and retention. - Product
performance and category contribution. - Revenue and units sold over
time. - Sales patterns by weekday, month, and payment method.

Analytics availability depends on the required Supabase database
functions and migrations being installed and correctly configured.
Technology Stack
  Area               Technology
  Frontend           React, TypeScript, Vite
Styling            CSS and Tailwind CSS where used in the project
Backend services   Supabase
Database           PostgreSQL through Supabase
Authentication     Supabase Auth
Source control     Git and GitHub
Deployment         Vercel

Use the actual dependencies and configuration in the repository as the
source of truth if this list changes.
Run Locally
Requirements
- Node.js and npm
- Git
- Access to the configured Supabase project
Installation
git clone https://github.com/debarchan2000005-code/Kitchen_tools_E-Commerce.git
cd Kitchen_tools_E-Commerce
npm install
Create a .env file in the project root and add the environment
variables required by the application. Check the source code for the
exact variable names; do not guess or commit real credentials.

For a Vite application, client-exposed environment variables commonly
use the VITE_ prefix. Only publish values explicitly designed to be
public. Never place service-role keys, database passwords, or other
server secrets in client-side environment variables.

Start the development server:
npm run dev
Create a production build:
npm run build
Supabase Setup
1. Create or select the Supabase project used by the application.
2. Configure the environment variables required by the frontend.
3. Apply the SQL migrations in the supabase/migrations directory in
   the correct order.
4. Verify authentication settings and Row Level Security (RLS)
   policies.
5. Confirm that admin-only operations are protected by trusted
   database/server authorization, not merely by hiding frontend routes.
6. For Analytics, apply
   supabase/migrations/20261213_admin_analytics.sql if that migration
   is present in the repository, then verify the analytics database
   functions.
Never disable RLS or add broad public policies as a shortcut to resolve
permission errors.
Project Structure
The exact structure may evolve. Main areas include:
src/
  admin/       # Admin pages and components
  components/  # Shared UI components
  lib/         # Supabase clients and application utilities
  pages/       # Customer-facing pages
supabase/
  migrations/  # Database schema, functions, and policy migrations
Deployment
The production site is deployed through the hosting configuration
connected to the repository. When GitHub-based automatic deployment is
enabled, pushing a verified change to the configured deployment branch
can trigger a new deployment.

Before deploying: 1. Run npm run build. 2. Apply and verify any
required database migrations. 3. Test customer and admin flows. 4.
Confirm environment variables are configured in the hosting dashboard.
5. Review the deployment after it completes.
Security Notes
- Do not commit .env files or private credentials.
- Keep Supabase Row Level Security enabled.
- Enforce admin permissions in trusted database/server logic.
- Scope customer data access to the authenticated customer.
- Validate inputs and handle errors safely.
- Do not expose private customer, order, or payment information.
Contributing
1. Create a branch for your change.
2. Make a focused update.
3. Run the production build and relevant tests.
4. Review security and database implications.
5. Submit a pull request with a clear description.
Repository
GitHub
Repository
Update this documentation whenever application features, setup steps,
or deployment configuration change.
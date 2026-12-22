# Nutri Mewa — Premium Dry Fruits Store

A responsive storefront with a Node.js + Express + SQLite backend and a password-protected admin panel.

## Included
- Premium responsive storefront with motion, product photography, collection section and WhatsApp contact.
- Product catalogue loaded from SQLite.
- Product enquiry buttons open WhatsApp with the selected product pre-filled.
- Order/enquiry API stores customer name, phone, address, selected products and notes in SQLite.
- Admin login, order list/status updates, add/hide products.
- Basic security headers, login/order rate limits, password hashing and session cookies.

## Requirements
- Node.js 18 or newer
- npm

## Run locally
1. Extract this folder.
2. Open a terminal inside `nutri-mewa-store`.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Copy `.env.example` to `.env`.
5. Change `SESSION_SECRET` and `ADMIN_PASSWORD` to strong private values.
6. Start:
   ```bash
   npm start
   ```
7. Open `http://localhost:3000`
8. Admin panel: `http://localhost:3000/admin.html`

Default admin username is `admin`. The password is read from `.env` (`ChangeThisPassword123!` in the example). Change it before deployment.

## WhatsApp number
The current client number is configured as `917838341820` in `public/app.js` and `.env.example`. If the client changes the number, update both.

## Database
SQLite database is created automatically in `data/nutrimewa.sqlite` on first run. Back up the `data` folder regularly.

## Important before going live
- Replace the example admin password and session secret.
- Confirm product photos, pack sizes, prices, stock, delivery areas and return policy with the client.
- Add a production session store (for example Redis or a SQLite-backed session store) rather than Express's in-memory session store.
- Deploy behind HTTPS and set `NODE_ENV=production`.
- Configure automated database backups and server monitoring.
- Add a payment gateway only after the client provides their merchant account and required checkout rules. This starter uses WhatsApp enquiry/order handling and does not collect online payments.
- External photos and Google Fonts need internet access. Replace them with licensed client-owned images for production if required.

## API overview
- `GET /api/products` — public active products
- `POST /api/orders` — create customer enquiry/order
- `POST /api/admin/login` — admin login
- `GET /api/admin/orders` — list orders (admin)
- `PATCH /api/admin/orders/:id` — update order status (admin)
- `GET /api/admin/products` — list all products (admin)
- `POST /api/admin/products` — add product (admin)
- `PATCH /api/admin/products/:id` — edit/hide product (admin)

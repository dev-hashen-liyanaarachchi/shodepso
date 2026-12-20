# SHODEPSO — Multi-Vendor E-Commerce Marketplace

Built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Supabase**.

## Portals Included
1. **Customer Storefront (`/`, `/shop`, `/product/[slug]`, `/stores`, `/store/[slug]`, `/checkout`, `/orders`, `/auth`)**
   - Asymmetric Bento-Grid Interactive Hero with live Flash Drop countdown & Islandwide Courier Estimator
   - Instant `Ctrl + K` Smart Search modal
   - Cross-Vendor Side-by-Side Compare Tray (compare up to 3 products)
   - Quick-View variant drawer & Multi-Vendor Split Cart (grouped by seller package + Free Shipping progress meter)
   - Sri Lanka Checkout with **Cash on Delivery (COD)**, **Bank Transfer Receipt Upload**, and **Card / PayHere** UI
   - Visual Pizza-Tracker style Live Order Tracker
2. **Vendor Seller Center (`/seller`)**
   - Sales velocity analytics, live product publishing & stock updates, order fulfillment workflow, bank payout requests, and store settings.
3. **Super Admin Console (`/admin`)**
   - Platform GMV & Commission analytics, Seller KYC approval queue, per-vendor commission rates, product moderation, bank slip verification, payout approvals, and Live Storefront CMS.

## Opening in IntelliJ IDEA
1. Open **IntelliJ IDEA** -> **File -> Open** -> Select `D:\SHODEPSO`.
2. Open the IntelliJ Terminal (`Alt + F12`) and run:
   ```bash
   npm run dev
   ```
3. Visit `http://localhost:3000`.
   - Works immediately out-of-the-box in **Interactive Demo Mode** (all changes persist in browser storage).

## Connecting Your Live Supabase Database
1. Create a project at [supabase.com](https://supabase.com).
2. Open **Supabase Dashboard -> SQL Editor** and run the full schema in `supabase/schema.sql`.
3. Copy `.env.local.example` to `.env.local` and paste your `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Restart `npm run dev`.

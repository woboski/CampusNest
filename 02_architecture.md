# 02 Architecture Decisions — CampusNest

## CampusNest: Hostel & Off-Campus Accommodation Finder

**Course:** BU-COS-209 (Backend Engineering)
**Team:** Group 1
**Members:** Wobo Chibitaru Marvelous (25/0599), Umoh Udeme David (25/1115), Osaigbovo Eloghosa Joan (25/1003), Osakue Joanna Otibhor (25/1257), Ukwute Onyinyechukwu Chigozie (25/1080), Uhunmwangbo Michael Ogochukwumenim (25/2315)
**Date:** Decemeber, 2026

---

## 1. Shape of System


### Decision: **Client–Server Arrangement with a Modular Monolithic Backend**
CampusNest will be structured as a **Client–Server system** where a responsive web frontend communicates over HTTPS with a **single deployable monolithic backend** (organised internally into clean modules for Auth, Listings, Verification/Admin, Inquiries, and Reports).

### Why This Fits CampusNest
- **Aligned with MVP Scope & Workload:** Our initial pilot targets a single university campus (roughly 1,000 students and 200 listings in the first 6 months). A modular monolith easily handles this traffic without the network latency or infrastructure overhead of distributed services.
- **Team Size & Timeline:** With a 3-week backend build window (Weeks 6–8), splitting the backend into microservices would waste time on inter-service networking, distributed transactions, and multiple deployment pipelines.
- **Data Consistency:** Core workflows—such as verifying a landlord before allowing their listings to appear in student searches—rely on tightly coupled relational checks that are simpler and safer to execute within one backend and one database.
- **Future Growth Path:** Because business logic is separated into clean internal modules, individual domains (such as search or future escrow payments) can be extracted later if CampusNest expands to multiple campuses.

---

## 2. Database Decision

### Decision: **Relational Database — PostgreSQL**

### Core Data Entities & Relationships
Based on our PRD, CampusNest stores structured records with strict relationships:
- **`User`:** `id`, `full_name`, `email`, `password_hash`, `role` (`student`, `landlord`, `admin`), `created_at`.
- **`LandlordProfile`:** `id`, `user_id` (1-to-1 with `User`), `id_document_url`, `verification_status` (`pending`, `approved`, `rejected`), `reviewed_by_admin_id`.
- **`Listing`:** `id`, `landlord_id` (many-to-1 with `LandlordProfile`), `title`, `description`, `address`, `distance_to_campus_km`, `rent_amount`, `additional_fees`, `room_type`, `amenities` (water, power, security), `approval_status`, `created_at`.
- **`ListingImage`:** `id`, `listing_id` (many-to-1 with `Listing`), `image_url`, `display_order`.
- **`Inquiry`:** `id`, `listing_id`, `student_id`, `message`, `preferred_viewing_date`, `status`, `created_at`.
- **`Report`:** `id`, `listing_id`, `reporter_id`, `reason`, `status` (`open`, `resolved`), `created_at`.

### Why PostgreSQL Over Alternatives (e.g., MongoDB)
| Criterion | PostgreSQL (Selected) | Document DB e.g., MongoDB (Considered) |
|---|---|---|
| **Data Structure & Integrity** | Enforces foreign keys (`Listing -> LandlordProfile -> User`) so orphaned listings or unverified landlord records cannot exist. | Flexible schema, but relational integrity must be enforced manually in application code. |
| **Search & Multi-Criteria Filtering** | Strong indexing and multi-column filtering (`rent_amount`, `distance_to_campus_km`, `room_type`, `approval_status`) support < 2s query times. | Supports filtering, but relational joins across users, verification status, and listings are less natural. |
| **Financial & Fee Transparency** | Exact numeric/decimal types prevent rounding errors when displaying transparent rent and deposit breakdowns. | Requires extra care with numeric types and cross-collection consistency. |
| **Team Experience & Ecosystem** | Widely supported by standard ORMs (Prisma) and managed cloud providers. | Equally popular, but less natural for heavily relational moderation and reporting workflows. |

---

## 3. Database Hosting Plan

CampusNest separates hosting responsibilities across specialised platforms so each layer is reliable and easy to manage:
- **Frontend Hosting:** Vercel or Netlify (static/SPA web hosting).
- **Backend API Hosting:** Render (Node.js web service).
- **Image & Document Storage:** Cloudinary (object storage + CDN for room photos and ID documents).
- **Database Hosting:** **Supabase** (or **Neon**) managed PostgreSQL.

### Hosting & Operational Details
1. **Managed vs. Self-Hosted:** We are using a **provider-managed PostgreSQL instance** rather than installing PostgreSQL on a raw virtual machine. Automated OS patching, SSL certificates, and database uptime are handled by the provider, letting our team focus on building product features.
2. **Secure Connection:**
   - The backend connects to PostgreSQL over **SSL/TLS** using a connection string (`DATABASE_URL`).
   - Credentials are stored strictly in **environment variables** (`.env` locally, and encrypted environment settings on Render). No database passwords or API keys will ever be committed to GitHub.
3. **Access Permissions:**
   - Only the backend API service holds database credentials; the frontend never connects directly to PostgreSQL.
   - Database roles follow least-privilege principles for application queries versus schema migrations.
4. **Backups & Recovery:**
   - Managed PostgreSQL providers include automated daily snapshots/backups on paid tiers and point-in-time or manual SQL dump (`pg_dump`) exports on free tiers. Before running any destructive schema migration, the team will export a manual backup.
5. **Costs & Free-Tier Limits (Verified Against Provider Tiers):**
   - Managed free tiers (such as Supabase Free or Neon Free) provide roughly **500 MB of database storage** and pooled connections at **$0/month**, which is more than sufficient for our MVP text records (1,000 students and 200 listings use only a few megabytes because photos are offloaded to Cloudinary).
   - *Limitation to manage:* Free-tier instances can pause after inactivity or cap concurrent connections; we will use connection pooling (PgBouncer/Prisma pooling) and upgrade to a starter paid tier (~$15–$25/month) once pilot traffic grows.

---

## 4. Buy vs. Build Decisions

To finish the MVP within our 10-week schedule without compromising security, we adopt existing services for commodity infrastructure and build custom logic only where CampusNest's unique trust workflow requires it:

| Capability | Decision | Tool / Approach | Reasoning (Cost, Security, Control & Maintenance) |
|---|---|---|---|
| **Landlord Verification & Admin Approval Workflow** | **Build** | Custom backend routes, database states, and admin review dashboard | **Core Value:** Verifying landlords and manually approving campus listings is CampusNest's primary differentiator. Off-the-shelf tools do not match our campus-specific review rules. |
| **Listing Search, Filtering & Inquiry Flow** | **Build** | Custom REST endpoints + PostgreSQL queries | **Core Value & Control:** Tailored specifically to student pain points (distance from campus, water/electricity, zero hidden agent fees). |
| **Database Hosting & Backups** | **Buy (Use Managed Service)** | Managed PostgreSQL (Supabase / Neon) | **Reliability & Time:** Avoids manual server administration while providing SSL security and easy migration to paid tiers as we add campuses. |
| **Image & Verification ID Storage** | **Buy (Use Managed Service)** | Cloudinary | **Performance & Security:** Storing images on our API server would exhaust disk space and slow down low-bandwidth users. Cloudinary provides automatic compression, CDN delivery, and access controls on a free tier. |
| **Authentication & Password Hashing** | **Use Maintained Libraries** | `bcrypt` + `jsonwebtoken` (JWT) | **Security:** Writing custom cryptography is dangerous. Using audited libraries gives us secure password hashing and role-based access while keeping full ownership of our user table in PostgreSQL (zero vendor lock-in). |
| **Escrow Payments & Native Mobile Apps** | **Defer (Out of MVP Scope)** | Post-MVP (`Paystack` / `Flutterwave` later) | **Scope Discipline:** Excluded from MVP per Section 9 of our PRD so we validate trust and demand first. |
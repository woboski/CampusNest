# 01 Architecture — CampusNest


**Course:** BU-COS-209 (Backend Engineering)
**Team:** Group 1
**Members:** Wobo Chibitaru Marvelous (25/0599), Umoh Udeme David (25/1115), Osaigbovo Eloghosa Joan (25/1003), Osakue Joanna Otibhor (25/1257), Ukwute Onyinyechukwu Chigozie (25/1080), Uhunmwangbo Michael Ogochukwumenim (25/2315)
**Date:** Decemember 1st, 2026

---

## 1. Architectural Layer and Step

### Architectural Layers
CampusNest follows a standard **Three-Tier (Layered) Web Architecture** so that user interface concerns, business rules, and data persistence stay cleanly separated:

1. **Presentation Layer (Client / Frontend):**
   - What students, landlords, and admins interact with on mobile or desktop browsers (search bars, filter controls, listing cards, verification upload forms, and the admin approval dashboard).
   - Sends HTTP/REST requests to the backend and renders JSON responses.
2. **Application / Business Logic Layer (Backend API):**
   - Receives requests from the presentation layer, validates input, checks user identity and role permissions (`student`, `landlord`, `admin`), and enforces CampusNest's core rules (for example, preventing unverified landlords from publishing live listings or ensuring students can view transparent rent breakdowns).
3. **Data Layer (Database & Object Storage):**
   - Persists structured relational data (`User`, `LandlordProfile`, `Listing`, `ListingImage`, `Inquiry`, `Report`) in PostgreSQL and stores uploaded room photos and landlord verification IDs in cloud object storage.

### Request Flow (Architectural Steps)
When a student searches for verified accommodation near campus, the request moves through the system in clear sequential steps:

1. **Client Request:** The student selects filters (e.g., max rent, distance from campus, water/power availability) on the frontend, which sends a `GET /api/listings` request.
2. **Routing & Validation:** The API router receives the request and validates query parameters (ensuring price ranges are valid numbers and sanitizing search text).
3. **Business Rule Execution:** The Listing & Search Service applies the filter criteria and automatically restricts results to listings marked `approved` from verified landlords.
4. **Data Retrieval:** The Data Access layer queries PostgreSQL for matching listings and their associated image URLs.
5. **Response Delivery:** The backend formats the matching records as JSON and returns them to the frontend to display to the student within the target sub-2-second response time.

*(Note: If your lecturer defined a specific numbered "architecture step" methodology in class—such as 4-step or 5-step architecture design—confirm with your team lead so the heading terminology matches class notes verbatim.)*

---

## 2. Backend Components

CampusNest groups its server-side responsibilities into modular components inside a single backend codebase:

| Component | Plain-Language Responsibility | Why CampusNest Needs It |
|---|---|---|
| **API Router & Controllers** | Exposes REST endpoints (e.g., `/auth`, `/listings`, `/inquiries`, `/reports`, `/admin`), parses incoming HTTP requests, and returns structured JSON responses and status codes. | Provides a clean, predictable contract between the mobile-friendly frontend and the server. |
| **Input Validation Middleware** | Checks incoming payloads and file uploads (e.g., valid email format, positive rent amounts, allowed image file types/sizes) before business logic runs. | Satisfies NFR security goals by blocking malformed data and unsafe file uploads early. |
| **Authentication Service** | Handles user registration, login, password hashing, and issuing/verifying session tokens (JWT). | Ensures student, landlord, and admin accounts are securely authenticated. |
| **Authorisation (RBAC) Guard** | Checks the authenticated user's role (`student`, `landlord`, `admin`) and ownership before allowing sensitive actions. | Prevents students from editing listings, prevents unverified landlords from publishing rooms, and locks admin approval routes to admins only. |
| **Landlord Verification & Admin Service** | Handles landlord ID document submission and allows admins to approve/reject landlords, approve/reject listings, and resolve student fraud reports. | Directly solves CampusNest's core trust problem (eliminating fake listings and unverified landlords). |
| **Listing & Search Service** | Manages creating, editing, deleting, bookmarking, and querying accommodation listings with filters for price, distance, room type, and amenities. | Powers the core discovery and transparent-pricing experience for students. |
| **Inquiry Service** | Processes student viewing requests and messages sent to landlords and tracks inquiry records. | Replaces unorganised WhatsApp/agent communication with traceable, direct landlord contact. |
| **Media Upload Service** | Receives room photos and verification documents, validates them, and uploads them to cloud object storage, returning secure URLs. | Keeps heavy image files out of the relational database so API responses stay fast on low bandwidth. |
| **Data Access Layer (ORM)** | Translates application operations into parameterized SQL queries against the PostgreSQL database. | Prevents SQL injection and keeps database queries maintainable across all core entities (`User`, `LandlordProfile`, `Listing`, `ListingImage`, `Inquiry`, `Report`). |

---

## 3. Technology Choices

Every technology choice below is tied directly to CampusNest's MVP requirements, team skill level, and resource constraints:

### 1. Runtime & Framework: **Node.js with Express.js**
- **Job it performs:** Runs the REST API server, routing, middleware pipeline, and business logic.
- **Requirement it supports:** Supports fast JSON API responses (< 2 seconds) and handles concurrent search/filter requests efficiently.
- **Why it fits our team:** JavaScript/TypeScript is widely familiar to our 6-member student team, allowing members working on the frontend and backend to share language knowledge and move quickly within our 3-week MVP build window.
- **Trade-off / Limitation:** Express is unopinionated and does not enforce a strict folder structure out of the box; our team must enforce a clear `routes -> controllers -> services -> data` folder convention so the codebase stays organised.

### 2. Database Access / ORM: **Prisma ORM**
- **Job it performs:** Defines our relational schema (`User`, `LandlordProfile`, `Listing`, `ListingImage`, `Inquiry`, `Report`), runs database migrations, and provides type-safe queries.
- **Requirement it supports:** Enforces clear foreign-key relationships between landlords, listings, images, inquiries, and reports while preventing SQL injection via parameterized queries.
- **Why it fits our team:** Prisma's readable schema file (`schema.prisma`) makes it easy for all team members to inspect table relationships and avoids hand-writing complex raw SQL joins during rapid MVP development.
- **Trade-off / Limitation:** Adds a small abstraction layer over raw SQL and requires running migration commands carefully when multiple developers update the schema.

### 3. Authentication & Password Security: **JSON Web Tokens (JWT) + bcrypt**
- **Job it performs:** `bcrypt` hashes passwords before storage; JWTs carry signed user ID and role claims (`student`, `landlord`, `admin`) across stateless API requests.
- **Requirement it supports:** Directly fulfills the Non-Functional Security Requirement (hashed passwords and role-based access control) and scales cleanly if more campuses are added later.
- **Why it fits our team:** Lightweight, well-documented, and requires no extra session-store infrastructure (like Redis) for our MVP.
- **Trade-off / Limitation:** Stateless JWTs cannot be instantly revoked before expiry without additional token-blocklist logic, so we will use short token lifetimes and secure HTTPS transport.

### 4. File Upload Handling: **Multer + Cloudinary SDK**
- **Job it performs:** `Multer` parses multipart image/document uploads in memory and enforces file-size/type limits; the Cloudinary SDK uploads approved files to cloud object storage.
- **Requirement it supports:** Supports FR-2 (landlord ID uploads) and FR-4 (listing photos) while optimizing image delivery for students on low-bandwidth mobile connections.
- **Why it fits our team:** Offloads image resizing, compression, and CDN delivery rather than building custom file servers.
- **Trade-off / Limitation:** Introduces a dependency on a third-party media service and free-tier storage/bandwidth caps, which we will manage by restricting upload sizes (e.g., max 5 MB per photo).
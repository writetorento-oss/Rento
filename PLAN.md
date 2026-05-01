# Rento MVP - Comprehensive Implementation Plan

## Information Gathered

### Project Overview
- **Project Name**: Rento - Peer-to-peer rental platform (like Airbnb for products)
- **Tech Stack**: Flutter (mobile) + Node.js/Express (backend) + Firebase (database/auth/storage) + Razorpay (payments)
- **Core Features**: 10 features (Auth, KYC, Product Listing, Browsing, Booking, Payment, Order Lifecycle, OTP, Return, Rating)

### Database Structure (Firestore)
- `users` collection: id, phone, kyc_status, rating, created_at
- `products` collection: id, title, description, price_per_day, deposit, category, images[], owner_id, created_at
- `bookings` collection: id, product_id, renter_id, owner_id, start_date, end_date, total_amount, deposit, status, otp, created_at
- `payments` collection: id, booking_id, razorpay_payment_id, amount, status

### Backend API Endpoints
- Products: POST /products, GET /products, GET /products/:id
- Bookings: POST /bookings, GET /bookings/:userId
- Payments: POST /create-order, POST /verify-payment
- Handover: POST /generate-otp, POST /verify-otp
- Return: POST /return-item
- Ratings: POST /rate-user

### Logic Rules
- Payment must be completed before booking is confirmed
- Deposit must be stored and linked to booking
- OTP must be verified before status = active_rental
- Only owner can confirm return
- Ratings allowed only after completion

---

## Plan: Phase by Phase Implementation

### Phase 1: Project Setup (Priority: HIGH)
1. Create folder structure
2. Initialize package.json with dependencies
3. Create .env template
4. Create server entry point (server.js)

### Phase 2: Firebase Configuration (Priority: HIGH)
1. Create config/firebase.config.js
2. Initialize Firebase Admin SDK
3. Export Firestore database reference

### Phase 3: Razorpay Service (Priority: HIGH)
1. Create services/razorpay.service.js
2. Implement order creation
3. Implement payment verification

### Phase 4: API Routes Implementation (Priority: HIGH)

**4.1 Products Routes**
- POST /products - Create new product listing
- GET /products - Get all products (with optional category filter)
- GET /products/:id - Get single product

**4.2 Bookings Routes**
- POST /bookings - Create new booking
- GET /bookings/:userId - Get bookings for user

**4.3 Payments Routes**
- POST /create-order - Create Razorpay order
- POST /verify-payment - Verify and store payment

**4.4 Handover Routes**
- POST /generate-otp - Generate OTP for pickup
- POST /verify-otp - Verify OTP and update status

**4.5 Return Routes**
- POST /return-item - Process return

**4.6 Ratings Routes**
- POST /rate-user - Rate user after completion

### Phase 5: Middleware (Priority: MEDIUM)
1. Auth middleware for Firebase token verification
2. Error handling middleware

### Phase 6: Test Data & Documentation (Priority: LOW)
1. Sample products data
2. README with API documentation

---

## Implementation Order (Step by Step)

1. **package.json** - Dependencies
2. **.env** - Environment variables template
3. **server.js** - Express server entry
4. **config/firebase.config.js** - Firebase setup
5. **services/razorpay.service.js** - Razorpay integration
6. **middleware/auth.js** - Auth middleware
7. **routes/products.js** - Products API
8. **routes/bookings.js** - Bookings API
9. **routes/payments.js** - Payments API
10. **routes/handover.js** - OTP/Handover API
11. **routes/return.js** - Return API
12. **routes/ratings.js** - Ratings API
13. **README.md** - API Documentation
14. **sample-data.json** - Test data

---

## Dependent Files
- All routes depend on: config/firebase.config.js
- Payments routes depend on: services/razorpay.service.js
- All routes use middleware/auth.js

---

## Followup Steps After Implementation
1. Install dependencies: `npm install`
2. Add Firebase service account JSON to config/
3. Add Razorpay keys to .env
4. Start server: `npm start`
5. Test APIs with Postman/cURL

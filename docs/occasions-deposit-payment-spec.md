# Occasion requests: deposit (عربون) payment (backend spec)

## Idea
- At the end of the occasion flow, the guest pays a deposit (عربون) in the app through Moyasar, the same way bookings are paid today. The deposit is currently 400 SAR.
- Once Moyasar confirms the payment, we mark the request as **deposit paid**.
- The rest of the money is handled outside the app. When the guest pays the rest outside, an admin marks the request as **fully paid** from the dashboard.
- The deposit is 100% refundable until the guest approves the final design. Refunds are done by an admin.

## Request fields (add to occasion request)
- `color_theme`: white | black | pink | baby_blue | lavender | red
- `event_date`: YYYY-MM-DD
- `items`: array, at least 1, of stand | dining | venue | cake
  - stand = ستاند التصوير
  - dining = تنسيق طاولة طعام
  - venue = تنسيق المكان
  - cake = تنسيق طاولة الكيكة
- `estimate_min`, `estimate_max`: SAR, the estimate shown in the app (for the team's reference only)

## Payment fields (returned on the request)
- `payment_status`: awaiting_deposit | deposit_paid | fully_paid | refunded
- `deposit_amount`: SAR, set by the backend from config. Never trust an amount from the app.
- `deposit_paid_at`
- `fully_paid_at`: set when an admin marks it fully paid
- `final_price`: optional, entered by an admin
- `payment_url`: Moyasar hosted page URL, present only while awaiting_deposit

## Endpoints
1. `POST /api/occasion-requests` (existing, extended)
   - Saves the request with payment_status = awaiting_deposit.
   - Creates a Moyasar payment for the deposit.
   - Returns the request with `payment_url`.
   - Use the same return URLs as bookings. The app looks for these exact text pieces in the URL:
     - success: a URL containing `calm-after-payment`
     - back/cancel: a URL containing `calm-back-payment`

2. `GET /api/occasion-requests/{id}/payment-status`
   - Checks with Moyasar directly; Moyasar is the source of truth.
   - If paid, set payment_status = deposit_paid and deposit_paid_at.
   - Returns the request.
   - The app checks every 2s for up to 20s after payment.
   - Also handle the Moyasar webhook, so late payments still get marked paid.

3. `POST /api/occasion-requests/{id}/pay-deposit`
   - Only while awaiting_deposit.
   - Creates a new Moyasar payment and returns a fresh `payment_url`.
   - Used when the guest left the payment page and comes back later from My orders.

4. `GET /api/occasion-requests` (existing)
   - Include the new fields and the payment fields on each row.

## Admin dashboard
- Show payment_status, the deposit amount and date, theme, date, items and the estimate.
- "Mark as fully paid" button: sets payment_status = fully_paid and fully_paid_at. Optionally enter final_price.
- "Refund deposit" button: refunds through Moyasar and sets payment_status = refunded. Only allowed before fully paid.
- Notify the team when a new deposit is paid, since the app promises contact within 24 hours.

## Rules
- One deposit per request. Never charge twice if it's already paid.
- Unpaid (awaiting_deposit) requests are kept as leads; don't delete them.
- Issue a receipt or invoice for the deposit through the existing /api/finance-documents, like bookings.

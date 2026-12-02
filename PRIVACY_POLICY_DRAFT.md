# ShopXpress Privacy Notice — Draft (Not for publication yet)

> **Owner action required:** This is a project-specific draft, not a final legal privacy policy. Replace every `[PLACEHOLDER]`, confirm the actual hosting and Firebase configuration, choose retention periods, add a contact channel, and obtain an appropriate legal review before publishing it or collecting real customer data.

**Last reviewed:** 2 December 2026  
**Service:** ShopXpress  
**Operator / data controller:** [LEGAL NAME OR BUSINESS NAME]  
**Contact:** [PRIVACY CONTACT EMAIL]  
**Business address:** [BUSINESS ADDRESS]  
**Applicable operating jurisdiction(s):** [CONFIRM COUNTRIES / STATES]

## 1. Information the application is designed to handle

Depending on the features a customer uses, ShopXpress may process:

- **Account information:** Firebase user identifier, email address, display name, and account creation/update timestamps.
- **Profile information:** optional phone number and profile image.
- **Shopping information:** cart product identifiers, quantities, product names/prices used for order records, and product reviews/ratings submitted by customers.
- **Order and delivery information:** items ordered, quantity, server-calculated price/tax/shipping/total, delivery recipient name, street address, city, state, postal code, phone number, payment method (currently Cash on Delivery), order status, and order timestamps.
- **Technical/security information:** request metadata processed by the backend, such as IP address for rate limiting and diagnostic status/error codes in hosting logs. The application should not log passwords, Firebase ID tokens, full delivery addresses, or payment credentials.

Only collect fields required for the feature being provided. Do not add analytics, advertising trackers, or additional profiling without a documented purpose and an updated notice.

## 2. How information is used

Information is used to:

- Create and secure customer accounts.
- Authenticate customers and protect customer/admin routes.
- Maintain carts and fulfil orders.
- Contact the customer about delivery or order status using the contact details they provide.
- Maintain product reviews and ratings.
- Prevent abuse, rate-limit requests, troubleshoot failures, and protect the service.
- Meet applicable accounting, consumer-protection, fraud-prevention, and legal obligations where required.

## 3. Payment information

The current checkout supports **Cash on Delivery only**. ShopXpress does not currently provide an online card, UPI, bank-credential, or OTP payment flow. Do not submit card numbers, CVVs, bank passwords, or OTPs to ShopXpress.

If an online payment provider is integrated later, this notice must be updated to identify the provider, the payment data it receives, the verification process, and the applicable retention/sharing arrangements before enabling that payment method.

## 4. Service providers and sharing

The current architecture is designed to use:

- **Firebase Authentication** for account authentication.
- **Firebase Firestore and Firebase Storage** through the server-side Firebase Admin SDK for application data and uploaded images.
- **A separately hosted Node.js backend** to process API requests.
- **A static frontend host** for the browser application. GitHub Pages is the intended frontend host after release readiness checks.

The final provider names, hosting regions, contractual terms, and relevant links must be confirmed here before publication: [CONFIRM PROVIDERS, REGIONS, AND PRIVACY TERMS].

ShopXpress should not sell customer personal information. Access to customer data should be restricted to personnel who need it to operate the service. Do not share customer data with advertisers or unrelated third parties.

## 5. Storage, security, and access

The project implements Firebase ID-token verification, server-side role checks, authenticated cart/order operations, exact-origin CORS, request size limits, rate limiting, and restricted direct Firestore/Storage client access rules in the repository.

These code controls do not guarantee that the production Firebase rules or hosting settings have been deployed correctly. Before launch, verify the live Firebase project, backend secrets, access controls, backups, hosting logs, and administrator access.

Profile/product image access is intended to use short-lived signed URLs. Do not expose permanent public object URLs or service-account credentials.

## 6. Retention and deletion

**Retention periods are not yet defined. Do not publish this section until the operator has selected and documented periods.**

Complete this table before launch:

| Data category | Retention period | Deletion/anonymization rule |
|---|---|---|
| Account and profile data | [SET PERIOD] | [DEFINE ACCOUNT CLOSURE PROCESS] |
| Profile images | [SET PERIOD] | [DELETE STORAGE OBJECT WHEN REPLACED/ACCOUNT CLOSED] |
| Cart data | [SET PERIOD] | [DEFINE EXPIRY/CLEARING RULE] |
| Orders and delivery records | [SET PERIOD; CHECK LEGAL/ACCOUNTING REQUIREMENTS] | [DEFINE WHEN TO DELETE OR ANONYMIZE] |
| Product reviews | [SET PERIOD] | [DEFINE REMOVAL/ANONYMIZATION RULE] |
| Security/hosting logs | [SET PERIOD WITH HOST] | [DEFINE AUTOMATIC LOG EXPIRY] |
| Backups | [SET PERIOD] | [DEFINE BACKUP EXPIRY AFTER DELETION] |

A complete account/data deletion workflow is not yet implemented. Until it exists, do not promise immediate self-service deletion. Before launch, implement a verified request process that authenticates the requester, deletes or anonymizes eligible account/profile/cart/image data, handles order records according to applicable retention requirements, and records completion without retaining unnecessary personal data.

## 7. Customer choices and requests

Customers should be able to request access to, correction of, or deletion of personal information, subject to applicable legal requirements and necessary order-record retention. Provide requests through [PRIVACY CONTACT EMAIL OR IN-APP PROCESS] and define an identity-verification process that does not ask users to send passwords or authentication tokens.

## 8. Children

[DEFINE WHETHER THE SERVICE IS DIRECTED TO CHILDREN OR WHETHER CHILDREN MAY CREATE ACCOUNTS. ADD THE REQUIRED AGE/CONSENT PROCESS FOR THE JURISDICTIONS IN WHICH THE SERVICE OPERATES.]

## 9. Changes to this notice

The operator should update this notice when data collection, processors, payment methods, retention periods, or user rights processes change. Record the effective date and provide notice of material changes as required by applicable law.

## 10. Pre-publication checklist

- [ ] Add legal operator/business name, address, and privacy contact.
- [ ] Confirm intended countries/regions and obtain legal review.
- [ ] Confirm actual Firebase project, data region, backend host, frontend host, and subprocessors.
- [ ] Set retention periods for account, profile, image, cart, order, review, log, and backup data.
- [ ] Implement and test account/data access, correction, and deletion requests.
- [ ] Decide how legally required order records are retained or anonymized after account closure.
- [ ] Verify Firestore/Storage rules and production access controls.
- [ ] Confirm that no analytics/advertising collection is enabled without disclosure and consent where required.
- [ ] Publish this notice at a stable public URL and link it from signup, account, and checkout screens.
- [ ] Re-review this notice whenever a real payment provider or new data processor is added.

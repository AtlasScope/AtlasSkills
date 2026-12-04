# Payment gateway outage, 3 February 2026

The payment gateway was down on 3 February 2026 from 09:12 to 10:47 UTC. We failed to process 1,284 payments in that time.

The certificate that secures our connection to the payment service provider (PSP) expired at 09:12. It is a TLS certificate, the kind that encrypts traffic between two systems. We renewed it by hand because automated renewal was not yet available, and we missed the renewal.

The platform team installed a new certificate at 10:41 and restarted the gateway. If we charged you twice, we will refund you within 5 working days.

What we are changing:

- We now check certificate expiry daily.
- We send alerts 30, 14 and 7 days before a certificate expires.
- The platform team will review all 46 certificates by 20 February 2026.

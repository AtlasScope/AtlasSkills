# Incident Report: Payment Gateway Outage

There was an outage of the payment gateway on 3 February 2026 between 09:12 and 10:47 UTC. During this period a total of 1,284 payments were not processed.

An investigation was conducted by the platform team in order to make a determination of the root cause. It was found that the TLS certificate for the endpoint of the payment service provider (PSP) had expired at 09:12. Prior to the incident, a decision was made to utilize manual renewal for this certificate due to the fact that automated renewal was not yet available. It is not uncommon for manual renewals to be missed.

Subsequent to the identification of the cause, a new certificate was installed at 10:41 and the gateway was restarted. In the event that a customer was charged twice, a refund will be provided within 5 working days.

A number of improvements will be implemented. Monitoring of certificate expiry will be performed on a daily basis. Additional alerts will be sent 30, 14 and 7 days prior to expiry. The team will carry out a review of all 46 certificates by 20 February 2026.

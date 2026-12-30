# ADINFO Market Intelligence — Foundation

## Purpose

Build ADINFO into a demand-led products and services discovery platform. The system should identify what people are searching for, where demand is emerging, and whether ADINFO can responsibly fulfil it directly, through a supplier, or through a verified service partner.

This is **not** a plan to publish a page for every keyword. A demand signal becomes a public ADINFO offer only after supply, service capacity, geography, pricing/quotation process, compliance and customer support are checked.

## Operating model

1. **Discover demand** — collect public, aggregate signals from Google Trends, ADINFO's own Search Console performance, credible market reports and permitted public datasets.
2. **Translate signals into opportunities** — group Tamil and English queries by customer need, category, geography, seasonality and intent.
3. **Score opportunities** — assess demand evidence, competition, contribution margin, sourcing, fulfilment, regulation, capital and support burden.
4. **Verify supply** — classify each opportunity as ADINFO-owned stock/service, supplier-backed, partner-delivered, research-only or rejected.
5. **Publish useful pages** — create one substantial page per real offer/category with accurate availability, service area/delivery coverage, contact, terms, FAQs and suitable structured data.
6. **Measure outcomes** — track impressions, clicks, enquiries, qualified leads, conversions, fulfilment quality and customer feedback.
7. **Review and improve** — update the opportunity register on a weekly/monthly cadence; human approval is required before public claims or publication.

## Data rules

- Use aggregate/anonymized trend information; never attempt to obtain private individual search histories.
- Google Trends is a relative, normalized interest signal, not a count of exact searches. Compare like-for-like terms/topics, geography and time periods.
- Search Console describes how ADINFO's own verified property performs; it is not a complete view of all market searches.
- Respect source terms and rate limits. Do not scrape sites where prohibited.
- Record source URL, date checked, geography, language, time window, method and confidence for every quantitative claim.
- Label estimates and hypotheses clearly. Do not turn a rising trend into a claim that ADINFO currently stocks or provides the item.
- Do not create thin doorway pages, misleading local pages, fake reviews, fake inventory or unsupported guarantees.

## Initial market scope

The first scan is deliberately cross-sector, not limited to the services already on the ADINFO website:

- Fashion and apparel
- Grocery and everyday essentials
- Beauty and personal care
- Home, furniture and household goods
- Consumer electronics and accessories
- Computers, printers and repair
- CCTV and security solutions
- Printing, signage and business supplies
- Digital/document services
- Travel, events and local experiences
- Property and construction-related services
- Financial, insurance and compliance assistance (only through appropriately qualified/authorized providers)
- Education, jobs and application support
- Other categories discovered through ongoing public demand research

These are research lanes, not promises of current availability.

## Opportunity scoring (0–5 each)

- Demand evidence (25%)
- Ability to source / deliver reliably (20%)
- Commercial potential after all costs (20%)
- Competitive position / differentiation (10%)
- Ease and speed of pilot (10%)
- Compliance and operational safety (10%)
- Repeat / referral potential (5%)

A high demand score cannot override a failed compliance, supply or fulfilment check. Keep an explicit "not ready" status until those gates pass.

## First implementation milestone

Create a private, auditable opportunity register; establish a baseline from public sources; then connect ADINFO Search Console data when access/export is available. The initial website already has product/service content and an enquiry-first WhatsApp flow; the register should govern which real offers are expanded next.

## Known website baseline

The current repository contains a homepage, nine individual online/document-support service pages, and a nine-item cotton saree product image set. The website README says enquiries open WhatsApp and are not stored in a server-side database. Therefore, the first MVP should not imply automatic order processing, inventory sync or background market monitoring yet.

## Authoritative starting references

- Google Trends overview: https://developers.google.com/search/docs/monitor-debug/trends-start
- Google Trends associated searches: https://support.google.com/trends/answer/4355000
- Google Trends data FAQ (sampling and normalization): https://support.google.com/trends/answer/4365533
- Search Console performance reports: https://support.google.com/webmasters/answer/7576553
- Redseer India online retail 2026 market update: https://redseer.com/digests/india-online-retail-market-2026/
- Google and Deloitte India commerce outlook (April 2026): https://www.deloitte.com/in/en/about/press-room/indias-e-commerce-market-to-reach--250-billion-by-2030.html

## Important limitations

- No source provides a complete, exact, freely available count of every search across every platform and language.
- Google Trends values are normalized indices, not absolute search volumes.
- Search Console only reports ADINFO's own search visibility and query performance.
- No always-on monitoring has been activated by this document. Scheduled automation requires a tested workflow, credentials where needed, and a human review process.
- Ranking for every generic product/service query cannot be guaranteed. Relevance, genuine fulfilment, location, trust, competition and search engine decisions all matter.

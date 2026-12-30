# Page blueprints

Seven pages, built from the components in this system. Each blueprint lists who the page is for, the sections in order (component names in parentheses), the one primary action, and the content the client still has to supply. The website is built in Lit Fiber, the client's chosen concept, and the finished static pages in the repository (`index.html`, `about/`, `services/`, `safety/`, `careers/`, `subcontractors/`, `contact/`) are the reference for the WordPress build. Home was also explored in Work Light, As-Built and Crew; those concepts are archived.

Site-wide: SiteHeader (island) and SiteFooter on every page; one label per intent ("Contact Us", "Call (503) 858-5234", "View Open Roles", "Start an Inquiry", "Request Our Safety Packet"); stable anchor IDs for deep links; 301 redirects from the live URLs (below). The footer carries the brand line "Fiber and utility construction, from outside plant to the home.", company links, both offices, phone and email, LinkedIn and Instagram, and a contractor licenses line that stays pending until the client supplies the numbers. Inner pages load no GSAP and no three.js.

## Home `/`

- **For**: every audience; route each to the right next step in one screen.
- **Sections**: Hero (`ii-hero--scene`, FiberScene, "Built to carry the signal.") → services `#services` (ServiceIndex bento, five lines, OSP construction first; the lead says in-home work starts in Colorado in 2027) → why partners choose Integrity (CardStack: accurate billing, quality execution, straight answers, crews that grow) → safety teaser (SafetyRecord beside checks, link to Safety) → footprint `#footprint` (CoverageMap) → Ways of BEING (ValuesBand rail, heading visually hidden) → hire, join, partner (AudiencePaths) → what partners say (Testimonial set) → FAQ, including "Do you install internet service inside homes?" → CTABand.
- **Primary action**: Contact Us.
- **Client inputs**: expansion states for the map; any additional reviews with permission to publish.

## About `/about/`

- **For**: subcontractors, job seekers and PE buyers alike: who runs the company, how it works, where it is going.
- **Sections**: PageHeader (the mantra as title; lead: an independent fiber and utility construction company, with dedicated leadership, experienced crews and local operations) → mission `#mission` (FeatureSplit, "Growing People. Connecting Possibilities.") → company at a glance `#company` (SpecPlate: ownership, headquarters, licensed states, founded, safety record, services) → history `#history` (Timeline: founding in 2020, the Colorado headquarters, an independent company; later years pending) → Ways of BEING (static grid, no GSAP) → leadership `#leadership` (three LeaderCards with bios and PhotoSlot portraits) → headquarters `#offices` → AudiencePaths → CTABand.
- **Primary action**: Contact Us; secondary paths to Careers and Subcontractor Inquiry.
- **Client inputs**: milestone years; Jacob Bush's portrait.

## Services `/services/`

- **For**: bid partners, utilities, carriers, builders and public agencies scoping work.
- **Sections**: PageHeader ("Building the infrastructure that connects communities.") → where we build `#route` (RouteDiagram: the five stages, in-home tagged "Colorado, from 2027") → one section per service line with anchors `#osp-construction`, `#network-expansion`, `#fiber-distribution`, `#fiber-to-the-home`, `#in-home` (FeatureSplit alternating with scope checks; PhotoSlot where no photo exists) → CTABand.
- **Primary action**: Contact Us (service links open `/contact/?topic=project#contact-form`).
- **Client inputs**: verification of the 2027 in-home and network expansion copy; expansion states; photos of distribution, home drop and in-home work (the shot list).

## Safety `/safety/`

- **For**: contract and bid partners who ask for the safety record first; also crews and PE buyers.
- **Sections**: PageHeader ("Safety is our top priority.") → commitment statement (leadership sign-off pending) → safety record `#record` (SafetyRecord: EMR, TRIR, DART with the reporting year) → certifications and prequalification `#certifications` (plate cells by category) → field practices `#practices` (checks: job hazard analysis, stop-work authority, 811 locates before any dig, traffic control) → safety packet `#safety-packet` (document list, Notice, "Request Our Safety Packet") → CTABand.
- **Primary action**: Request Our Safety Packet (`/contact/?topic=safety#contact-form`).
- **Client inputs**: current EMR, TRIR and DART rates with the year; certifications and prequalification memberships; insurance minimums; whether to publish the numbers or share on request.

## Careers `/careers/`

- **For**: field technicians, splicers, drill operators, lineworkers, CDL drivers and office staff, mostly on phones.
- **Sections**: PageHeader (people-first, crew photo, "Growing People. Connecting Possibilities..") → why Integrity `#why` (BenefitList: training and coaching, safety, values, pay and benefits pending) → roles we hire `#roles` (trade tags and short descriptions) → open roles `#open-roles` (JobList from the Paylocity feed, with a direct link to the Paylocity board) → hiring process `#hiring` (Timeline as steps) → crew voice (Testimonial slot, pending) → FAQ → CTABand "View Open Roles".
- **Primary action**: View Open Roles, then apply on Paylocity.
- **Client inputs**:  the Paylocity plugin and feed; benefits and pay practices; crew photos and a short quote from a crew member (with permission).
- **Replace**: the live nav's Careers link points to CareerPlug; retire it.

## Subcontractor Inquiry `/subcontractors/`

- **For**: subcontractors who want to partner.
- **Sections**: PageHeader ("Partner with Integrity.") → trades we partner with `#trades` (Tag list) → requirements `#requirements` (SpecPlate: insurance, safety record, licensing, prequalification; values pending) → why partner with Integrity (BenefitList: clear scopes, accurate billing, a safety-first site, steady communication) → inquiry `#inquiry` (SubcontractorForm) → what happens next (Timeline as steps).
- **Primary action**: Start an Inquiry.
- **Client inputs**: insurance minimums and required documents; prequalification steps; the trades they subcontract; who reviews inquiries and how fast.

## Contact `/contact/`

- **For**: anyone ready to talk; the contact form lives here.
- **Sections**: PageHeader → headquarters `#offices` (Sherwood, OR and Centennial, CO with map links) → contact methods (CallLink, email, emergency repair Notice with the after-hours line pending) → contact form at `#contact-form` with a Topic select first (General question, Project inquiry, Safety packet, Careers, Subcontracting), preset from `?topic=` → FAQ `#faq`.
- **Primary action**: Contact Us.
- **Client inputs**: which inbox each topic routes to; office hours; whether there is an after-hours emergency line.

## Redirects from the live site

| Live URL | New URL |
| --- | --- |
| `/` | `/` |
| `/index.php/get-a-quote/` | `/contact/#contact-form` |
| Careers link to `integrity-infrastructure.careerplug.com` | `/careers/` |

## Open items for the client

- Master orange: the site CSS uses `#E87722`, the logo art `#F27C25`.
- Logo: approval of the vector reversed lockup the website uses, a vector full-color lockup without the old third line, and a compact lockup for small sizes.
- The shot list: aerial bucket truck, finished home drop, in-home terminal install, training, Jacob Bush's portrait, and a fleet photo of the company's own trucks.
- Approval of the working tagline "Growing People. Connecting Possibilities.".
- Social profiles: the website links LinkedIn and Instagram only. The live site's Facebook icon pointed to another company's page and is removed.
- Which WordPress theme or page builder will carry the site, and which form plugin will carry the two forms (contact with topics, subcontractor inquiry).

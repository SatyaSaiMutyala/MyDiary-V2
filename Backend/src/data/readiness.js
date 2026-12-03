/**
 * The takeoff checklist for Project Northstar, as the CMD's own working document set it out:
 * 18 departments and 102 activities, 55 of them takeoff gates.
 *
 * It is loaded on request, from the Readiness tab, and only into a project that has no checklist
 * yet — a new project starts empty and is filled in from scratch. Department names are the
 * Department Master's wherever one matches, so the in-charge picker finds that department's staff;
 * the five that exist only on this checklist (Growth & Revenue, B2B Partnerships, Marketing,
 * Product Design, Facilities & Front Office) keep the names the document gave them.
 *
 * `dept` on an activity is the index of its department in `departments`.
 */
export const READINESS_SEED = {
  name: 'Project Northstar',
  departments: [
  {
    "name": "CMD Office",
    "head": "CMD"
  },
  {
    "name": "Growth & Revenue (Sales)",
    "head": "Business Head-Commercials"
  },
  {
    "name": "B2B Partnerships",
    "head": "Business Head-Commercials"
  },
  {
    "name": "Marketing",
    "head": "Business Head-Commercials"
  },
  {
    "name": "Product Design",
    "head": "Business Head-Commercials"
  },
  {
    "name": "Customer Service Desk (CSD)",
    "head": "Business Head-Commercials"
  },
  {
    "name": "Clinical Laboratory",
    "head": "Business Head-Operations"
  },
  {
    "name": "CRM / Home Collections",
    "head": "Business Head-Operations"
  },
  {
    "name": "Logistics",
    "head": "Business Head-Operations"
  },
  {
    "name": "Biomedical (BMO)",
    "head": "Business Head-Operations"
  },
  {
    "name": "Quality (QMS)",
    "head": "CMD Office"
  },
  {
    "name": "HR",
    "head": "Business Head-Corporate Services"
  },
  {
    "name": "Accounts & Finance",
    "head": "Business Head-Corporate Services"
  },
  {
    "name": "Corporate Affairs",
    "head": "Business Head-Corporate Services"
  },
  {
    "name": "Information Technology",
    "head": "Business Head-Corporate Services"
  },
  {
    "name": "Procurement & Material Management",
    "head": "CMD Office"
  },
  {
    "name": "Audit, Risk & Compliance",
    "head": "CMD Office"
  },
  {
    "name": "Facilities & Front Office",
    "head": "Business Head-Corporate Services"
  }
],
  activities: [
  {
    "dept": 0,
    "title": "Pilot approved: 2 Hyderabad clusters, 4 months, ₹60 L → ₹80 L a month",
    "gate": true,
    "evidence": "Signed approval note with scope, budget and month-4 targets",
    "week": 1,
    "remarks": ""
  },
  {
    "dept": 0,
    "title": "Pilot champion appointed at HQ / NRL, accountable for both clusters",
    "gate": true,
    "evidence": "Appointment letter with written mandate and reporting line",
    "week": 1,
    "remarks": ""
  },
  {
    "dept": 0,
    "title": "Roles between TrustLab and LeapRx written down: who owns sales, operations and decisions",
    "gate": true,
    "evidence": "One-page responsibility chart signed by both sides",
    "week": 1,
    "remarks": ""
  },
  {
    "dept": 0,
    "title": "Both cluster locations and boundaries confirmed (Central and West are still TBC)",
    "gate": true,
    "evidence": "Cluster map with localities and the nodes in each",
    "week": 2,
    "remarks": ""
  },
  {
    "dept": 0,
    "title": "Cluster manager named for each cluster",
    "gate": true,
    "evidence": "Name against each cluster; owns the daily review",
    "week": 2,
    "remarks": ""
  },
  {
    "dept": 0,
    "title": "Partner share and incentive structure signed off, with every [__] amount filled",
    "gate": true,
    "evidence": "Approved rate card: partner share by channel, incentive amount by role",
    "week": 2,
    "remarks": ""
  },
  {
    "dept": 0,
    "title": "Every TBC KPI target fixed",
    "gate": true,
    "evidence": "A number and a data source for: samples per node, samples at NRL by cut-off, rejections, TAT, EQAS, complaints, samples per phlebo",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 0,
    "title": "Review cadence running: daily, Monday weekly, first-week monthly",
    "gate": true,
    "evidence": "First weekly review held; monthly date fixed",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 0,
    "title": "Decision taken on the B2B Partnerships Lead (₹20 L a year)",
    "gate": false,
    "evidence": "Decision recorded; hiring opened if approved",
    "week": 1,
    "remarks": ""
  },
  {
    "dept": 0,
    "title": "Go / no-go criteria for Phase 1 agreed in writing",
    "gate": false,
    "evidence": "Month-4 criteria: revenue ₹20 L a month, rejections < 2%, TAT ≥ 95%, loss ≤ ₹7.5 L a month",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 1,
    "title": "6 pricking-point doctors signed, 3 per cluster",
    "gate": true,
    "evidence": "6 signed MoUs, each with the entity",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 1,
    "title": "Sales people allocated to clusters, nodes and doctor lists (2.5 per cluster)",
    "gate": true,
    "evidence": "Allocation sheet: person, cluster, nodes, doctors",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 1,
    "title": "Sales team trained on the partner pitch, price list, MoU terms and Sales Pulse 365 logging",
    "gate": true,
    "evidence": "Training record; each person has logged visits in Sales Pulse 365",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 1,
    "title": "Visit discipline working: 4+ doctor visits a day per person, logged in Sales Pulse 365",
    "gate": true,
    "evidence": "One full week of visit logs before first samples",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 1,
    "title": "Revenue targets set by node, sales person and week",
    "gate": true,
    "evidence": "Target sheet built to added revenue of ₹4 L, ₹9 L and ₹20 L in months 2, 3 and 4",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 1,
    "title": "Referring-doctor list built: 16 per cluster for the collection centres",
    "gate": false,
    "evidence": "32 named doctors with speciality and expected monthly value",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 1,
    "title": "Backup nodes named for each cluster from the 22-node pipeline",
    "gate": false,
    "evidence": "Pipeline list with stage and next action per node",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 1,
    "title": "Doctor onboarding kit ready",
    "gate": false,
    "evidence": "Launch visit plan, sample report, requisition forms, contact numbers",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 2,
    "title": "Partnerships lead in place, or an interim owner named",
    "gate": false,
    "evidence": "Name and start date",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 2,
    "title": "Offer and pricing defined for HLM, corporate wellness and health camps",
    "gate": false,
    "evidence": "One-page offer and price basis for each line",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 2,
    "title": "First camp scheduled in each cluster for month 2 (1 camp a month, ₹1 L each)",
    "gate": false,
    "evidence": "Date, partner site, staffing and follow-up test plan",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 2,
    "title": "Handover to Operations defined for camps and corporate jobs",
    "gate": false,
    "evidence": "Written handover: logistics, phlebos, TAT, reports",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 2,
    "title": "HLM advance policy approved before any advance is paid",
    "gate": false,
    "evidence": "Limits, recovery through test volumes, and security documented",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 3,
    "title": "Branding installed at all 6 pricking points",
    "gate": true,
    "evidence": "Photo of each point with approved branding",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 3,
    "title": "Node and centre branding kit approved",
    "gate": false,
    "evidence": "Approved designs for signage, standees, phlebo uniform and ID",
    "week": 2,
    "remarks": ""
  },
  {
    "dept": 3,
    "title": "Hyperlocal marketing plan per cluster within ₹1 L a month",
    "gate": false,
    "evidence": "Activity plan with spend and expected samples",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 3,
    "title": "Doctor and patient collateral printed",
    "gate": false,
    "evidence": "Test menu, price list and home-collection number in hand at each node",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 3,
    "title": "Signage and interiors designed for the 4 collection centres",
    "gate": false,
    "evidence": "Approved design per centre",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 4,
    "title": "Partner price list and B2B terms approved",
    "gate": true,
    "evidence": "Approved price list issued to sales",
    "week": 2,
    "remarks": ""
  },
  {
    "dept": 4,
    "title": "Test menu for nodes issued with sample type, container, stability and TAT per test",
    "gate": true,
    "evidence": "Node test directory with phlebos and doctors",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 4,
    "title": "Report format agreed for partner doctors",
    "gate": false,
    "evidence": "Sample report approved",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 4,
    "title": "Camp and screening packages defined with prices",
    "gate": false,
    "evidence": "Package sheet approved",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 5,
    "title": "One contact point for partner doctors and nodes, with a named CSD owner",
    "gate": true,
    "evidence": "Number and owner communicated to every node",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 5,
    "title": "TAT-delay and critical-result notification to partner doctors",
    "gate": true,
    "evidence": "Written process; tested once",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 5,
    "title": "Complaint logging with 24-hour closure",
    "gate": true,
    "evidence": "Complaint register live; closure time measurable",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 5,
    "title": "CRM ready for walk-in and home-collection customers from the clusters",
    "gate": false,
    "evidence": "Booking and follow-up flow tested",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 6,
    "title": "NRL capacity confirmed for the added volume",
    "gate": true,
    "evidence": "Capacity note by department: staff, analyser and reagent headroom at ₹20 L a month extra",
    "week": 2,
    "remarks": ""
  },
  {
    "dept": 6,
    "title": "Sample cut-off and report release times set for each rider run",
    "gate": true,
    "evidence": "Cut-off chart shared with Logistics and nodes",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 6,
    "title": "Accessioning ready for node samples",
    "gate": true,
    "evidence": "Node identification, rejection criteria and recollection trigger in place",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 6,
    "title": "TAT committed per test for pilot nodes",
    "gate": true,
    "evidence": "TAT list issued; daily % within TAT reportable",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 6,
    "title": "Dry run from all 6 points to the NRL",
    "gate": true,
    "evidence": "Dry-run log: every point, sample received by cut-off, report within TAT",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 6,
    "title": "Report approval cover matched to the cut-offs",
    "gate": false,
    "evidence": "Doctor roster covering each release slot",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 7,
    "title": "A phlebotomist placed at each of the 6 pricking points (10 in all by month 3)",
    "gate": true,
    "evidence": "Posting list by node",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 7,
    "title": "Phlebos trained and assessed on collection, labelling, centrifuging and packing",
    "gate": true,
    "evidence": "Competency record per phlebo",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 7,
    "title": "Absence cover so every node has a phlebo every day",
    "gate": true,
    "evidence": "Roster with a named reliever",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 7,
    "title": "Each pricking point set up and stocked",
    "gate": true,
    "evidence": "Site checklist signed: consumables, sharps container, labels, forms",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 7,
    "title": "Home-collection process defined for referred patients",
    "gate": false,
    "evidence": "Flow from booking to sample handover",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 7,
    "title": "Piercing complaints and attendance tracked per phlebo",
    "gate": false,
    "evidence": "Monthly figures available for the incentive",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 8,
    "title": "Riders in place (2–3) with a route and run schedule for every node",
    "gate": true,
    "evidence": "Route chart with pickup times",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 8,
    "title": "Cold boxes, temperature checks and a sample handover log on every run",
    "gate": true,
    "evidence": "Handover log format in use on trial runs",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 8,
    "title": "Pickup schedule timed against the NRL cut-offs",
    "gate": true,
    "evidence": "Trial-run timings for every route",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 8,
    "title": "Cover for rider absence or vehicle breakdown",
    "gate": false,
    "evidence": "Named backup and escalation contact",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 8,
    "title": "Lost or damaged sample process",
    "gate": false,
    "evidence": "Escalation and recollection steps written",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 8,
    "title": "Rider cost per sample measurable (target ≤ ₹15)",
    "gate": false,
    "evidence": "Cost and sample count per run captured",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 9,
    "title": "Centrifuge, fridge and cold boxes installed and checked at the 6 pricking points",
    "gate": true,
    "evidence": "Installation and verification record per site",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 9,
    "title": "Biomedical waste authorisation and collection arranged for each site",
    "gate": true,
    "evidence": "Authorisation or partner cover confirmed in writing; pickup arranged",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 9,
    "title": "Clinic registration requirements confirmed for pricking points and collection centres",
    "gate": true,
    "evidence": "Written note of what each site type needs; applications filed",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 9,
    "title": "4 collection centre sites fitted out",
    "gate": false,
    "evidence": "Power, plumbing and equipment complete per site",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 9,
    "title": "Breakdown support for node equipment",
    "gate": false,
    "evidence": "Contact, response time and spare equipment plan",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 10,
    "title": "NABL requirements for the new collection points and centres checked and actioned",
    "gate": true,
    "evidence": "Written confirmation of what NABL needs; action taken",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 10,
    "title": "SOPs issued for node collection, sample transport and centre operations",
    "gate": true,
    "evidence": "Controlled SOPs issued; training records",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 10,
    "title": "Rejections tracked by node with reasons (target < 2%)",
    "gate": true,
    "evidence": "Rejection report by node available daily",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 10,
    "title": "Quality gates for incentives measurable",
    "gate": false,
    "evidence": "Data source named for piercing complaints, rejections and EQAS",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 10,
    "title": "Audit plan for nodes and centres in the first 30 days",
    "gate": false,
    "evidence": "Audit schedule with auditor names",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 10,
    "title": "Incidents and complaints from nodes captured in the QMS",
    "gate": false,
    "evidence": "Reporting route tested",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 11,
    "title": "Hiring plan with dates: 5 sales, 10 phlebos, 2–3 riders, centre staff",
    "gate": true,
    "evidence": "Offer and joining tracker against plan",
    "week": 2,
    "remarks": ""
  },
  {
    "dept": 11,
    "title": "Staff for the 6 pricking points joined before go-live",
    "gate": true,
    "evidence": "100% of go-live posts filled",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 11,
    "title": "Induction and SOP training completed in month 1",
    "gate": true,
    "evidence": "Attendance and assessment records",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 11,
    "title": "Incentive scheme issued in writing to each role",
    "gate": true,
    "evidence": "Scheme letter per role with gates and amounts",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 11,
    "title": "Reporting lines defined: cluster manager, pilot champion, sales head",
    "gate": false,
    "evidence": "Organisation chart for the pilot",
    "week": 2,
    "remarks": ""
  },
  {
    "dept": 11,
    "title": "Backfill plan for phlebo and sales attrition",
    "gate": false,
    "evidence": "Candidate bench or agency arrangement",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 11,
    "title": "Cluster head growth path written",
    "gate": false,
    "evidence": "Criteria: EBITDA-positive or agreed target",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 12,
    "title": "Pilot funds earmarked",
    "gate": true,
    "evidence": "₹35–42 L for two clusters over 4 months (₹38–46 L with a 10% buffer) set aside",
    "week": 1,
    "remarks": ""
  },
  {
    "dept": 12,
    "title": "Patient billing and cash collection at nodes defined",
    "gate": true,
    "evidence": "Who bills, who collects, how cash is deposited and reconciled",
    "week": 3,
    "remarks": "Not covered in the deck"
  },
  {
    "dept": 12,
    "title": "Daily partner payout process ready",
    "gate": true,
    "evidence": "Calculation, approver and payment mode fixed; test run done",
    "week": 3,
    "remarks": "Daily payouts need a daily approver"
  },
  {
    "dept": 12,
    "title": "Node billing reconciled against partner payouts",
    "gate": true,
    "evidence": "Reconciliation format tested on sample data",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 12,
    "title": "TDS and GST treatment of partner share confirmed",
    "gate": true,
    "evidence": "Written advice from the CA",
    "week": 2,
    "remarks": ""
  },
  {
    "dept": 12,
    "title": "Cluster-wise P&L set up",
    "gate": false,
    "evidence": "Revenue, COGS, partner share, running cost and EBITDA per cluster",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 12,
    "title": "Setup spend tracked against the ₹14–18 L budget",
    "gate": false,
    "evidence": "Spend tracker by line item",
    "week": 2,
    "remarks": ""
  },
  {
    "dept": 12,
    "title": "Incentive calculation from MIS data tested",
    "gate": false,
    "evidence": "Trial calculation for each role",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 12,
    "title": "Actual COGS per test measured for pilot tests",
    "gate": false,
    "evidence": "COGS % by test group, against the 40% assumed",
    "week": 4,
    "remarks": "At 20% COGS most of the loss goes"
  },
  {
    "dept": 13,
    "title": "Partner share agreement and MoU template finalised",
    "gate": true,
    "evidence": "Template approved; signed with the entity, not the individual doctor",
    "week": 2,
    "remarks": ""
  },
  {
    "dept": 13,
    "title": "Legal opinion taken on the partner share structure",
    "gate": true,
    "evidence": "Written opinion covering medical council rules on referral commissions",
    "week": 2,
    "remarks": "Take before signing any MoU"
  },
  {
    "dept": 13,
    "title": "Lease agreements for the 4 collection centres",
    "gate": false,
    "evidence": "Signed lease per centre",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 13,
    "title": "Shops and establishments registration for each centre",
    "gate": false,
    "evidence": "Registration in place before opening",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 13,
    "title": "Signed agreements filed and trackable",
    "gate": false,
    "evidence": "Register with partner, share %, start and renewal dates",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 13,
    "title": "Templates ready for camp, corporate and HLM agreements",
    "gate": false,
    "evidence": "Approved templates",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 14,
    "title": "Nodes, spokes, sales people and phlebos set up in Sales Pulse 365",
    "gate": true,
    "evidence": "Master data loaded; node-level tracking visible",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 14,
    "title": "Each node registered in the lab system with its own code and price list",
    "gate": true,
    "evidence": "Test registration done from every node",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 14,
    "title": "MIS dashboard live from Sales Pulse 365, the lab system and AIMS",
    "gate": true,
    "evidence": "Daily, weekly and monthly KPIs showing real data",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 14,
    "title": "Report delivery to partner doctors and patients working",
    "gate": true,
    "evidence": "Test report received through each channel",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 14,
    "title": "Devices, connectivity and barcode labels at each node",
    "gate": true,
    "evidence": "Working set-up checked at all 6 points",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 14,
    "title": "User logins created and users trained",
    "gate": false,
    "evidence": "Login list; training record",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 15,
    "title": "Equipment ordered for the 6 pricking points",
    "gate": true,
    "evidence": "POs approved and delivery dates confirmed",
    "week": 2,
    "remarks": ""
  },
  {
    "dept": 15,
    "title": "Consumables kit defined per node and first stock delivered",
    "gate": true,
    "evidence": "Kit list; delivery acknowledged per node",
    "week": 3,
    "remarks": ""
  },
  {
    "dept": 15,
    "title": "Replenishment cycle for nodes",
    "gate": false,
    "evidence": "Indent-to-dispatch steps and frequency fixed",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 15,
    "title": "Vendors and quotes for collection centre fit-out (₹3–4 L each)",
    "gate": false,
    "evidence": "Quotes compared; vendor selected",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 16,
    "title": "Node and centre stock locations created in AIMS",
    "gate": false,
    "evidence": "Locations live; consumption recordable",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 16,
    "title": "Reagent and consumable forecast revised for the added volume",
    "gate": false,
    "evidence": "Updated forecast shared with Procurement",
    "week": 2,
    "remarks": ""
  },
  {
    "dept": 16,
    "title": "Stock check schedule for nodes and centres",
    "gate": false,
    "evidence": "Schedule for the first 3 months",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 17,
    "title": "Front desk, housekeeping and security arranged for the 4 collection centres",
    "gate": false,
    "evidence": "Staffing or vendor confirmed per centre",
    "week": 4,
    "remarks": ""
  },
  {
    "dept": 17,
    "title": "Centre opening checklist",
    "gate": false,
    "evidence": "Hours, waiting area, cash point and signage checked before opening",
    "week": 4,
    "remarks": ""
  }
],
};

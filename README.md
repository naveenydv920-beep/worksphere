# KeepFlow (WorkSphere) 🚀

A lightweight continuity-risk and smart handover workspace built for modern teams. KeepFlow helps managers spot overload, prevent single-point-of-failure (Bus Factor) risks, reassign work live, simulate unexpected exits, and verify every action through a tamper-evident audit timeline.

## 🌐 Live Demo
•⁠  ⁠*Live App:* https://keepflow.netlify.app
•⁠  ⁠*GitHub Repository:* https://github.com/naveenydv920-beep/worksphere

---

## 🎯 Problem Statement
When a key team member is overloaded or suddenly takes leave, critical tasks get blocked and institutional knowledge gets lost. Spreadsheets and basic task trackers rarely show *who is a continuity risk* or *how to safely rebalance work in seconds*.

## ✨ Key Features

1.⁠ ⁠*5-Tab Clean SaaS Workspace (Floating Bottom Dock)*
   - *Overview* (Health & risks): Quick snapshot cards (Open, Blocked, Critical/High tasks) and a *"Needs Attention"* action strip that jumps directly to Tasks or Transfer.
   - *Team* (Load & backups): Employee profiles, live workload monitoring, Bus Factor tracking with smart backup suggestions, and quick *Add Employee* modal.
   - *Tasks* (Work & blockers): Track task statuses, priorities, and blockers with instant filtering.
   - *Transfer* (Exits & handovers):
     - *Live Task Reassignment* (top)
     - *Transfer Work* quick picker + Handover modal with PDF export (middle)
     - *What-If 5-Day Exit Simulator* (bottom)
   - *Audit* (Logs & settings): Human-readable timeline of every action (Task Blocked, Risk Flag Raised, Status Changed, Work Transferred) with a collapsible *"Show verification hash"* toggle, *Audit Chain Verified* badge, and *Reset Demo Data* control.

2.⁠ ⁠*Tamper-Evident Audit Chain*
   - Cryptographic SHA hash linking keeps stored logs verifiable while displaying clean, plain-English descriptions and timestamps by default.

3.⁠ ⁠*Zero-Setup Persistence*
   - Full ⁠ localStorage ⁠ sync so demos, new employees, handovers, and simulations persist across page refreshes without needing a backend server.

---

## 🛠 Tech Stack
•⁠  ⁠*Frontend:* React, Vite, Tailwind CSS
•⁠  ⁠*State & Storage:* React Hooks + ⁠ localStorage ⁠ sync
•⁠  ⁠*Export & Utilities:* Client-side PDF Handover Export, Audit Hash Verification Chain
•⁠  ⁠*Deployment:* Netlify (auto-deployed from ⁠ main ⁠)

---

## 🚀 Run Locally

```bash
# 1. Clone the repository
git clone [https://github.com/naveenydv920-beep/worksphere.git](https://github.com/naveenydv920-beep/worksphere.git)
cd worksphere/frontend

# 2. Install dependencies
npm install

# 3. Start the dev server
npm run dev
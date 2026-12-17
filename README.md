KIDPRO Frontend (kidpro-fe)

Comprehensive Preschool Management Web Interface Ecosystem for KIDPRO Ecosystem, connecting directly to the Spring Boot 3.3.4 backend (kidpro-be) and integrating user authentication via Supabase OAuth / Supabase Auth.

1. Tech Stack

Core: React 18, TypeScript, Vite.

Authentication: Supabase Auth (@supabase/supabase-js)

Supports Google OAuth (signInWithOAuth({ provider: 'google' })).

Supports Email / Password login.

Automatically attaches Supabase JWT Bearer token to the Header of every request sent to the Backend via Axios Interceptors.

Dev Quick Switcher tool: Allows quick testing of permissions for all 7 Roles (SYSTEM_ADMIN, BGH, GIAO_VU, KE_TOAN, GIAO_VIEN, BEP, PHU_HUYNH).

Styling: Tailwind CSS + PostCSS + Autoprefixer + Lucide React Icons.

Routing & Security: react-router-dom v6 with Role-Based Access Control (RBAC) ProtectedRoute mechanism.

2. Core Business Rules Implemented

Leave Request Deadline (08:00 AM Rule):

Parents submitting same-day leave requests after 08:00 AM will be automatically blocked by the system and reminded to call the homeroom teacher directly to avoid disrupting meal reports.

Kitchen Meal Cutoff (08:30 AM Cutoff Rule):

Every day at exactly 08:30 AM, the meal list for the entire school will automatically be LOCKED.

Formula: $\text{Meals to cook} = \text{Total students} - (\text{Excused absences} + \text{Unexcused absences})$.

Alerts the Kitchen team about students with food allergies categorized by severity (HIGH, MEDIUM).

Dynamic Tuition Billing:

Formula: $\text{Total payment} = \text{Fixed tuition} - (\text{Excused absence days} \times 50,000\text{ VND}) + (\text{Late pickup minutes} \times 1,000\text{ VND})$.

Generates VietQR codes integrated with SePay webhooks for automated reconciliation.

WHO Growth Tracking & Circular 51 Evaluation:

Automatically calculates BMI and classifies status: Normal, Malnutrition, Overweight risk, Obese.

5-domain developmental assessment framework according to Circular 51/2020/TT-BGDĐT.

3. Folder Structure

kidpro-fe/
├── src/
│   ├── api/                 # Axios client auto-attaching Supabase JWT & services
│   ├── config/              # Supabase Client initialization
│   ├── contexts/            # AuthContext (Google OAuth & Role Session)
│   ├── components/
│   │   ├── common/          # StatCard, Button, UI controls
│   │   ├── guard/           # ProtectedRoute (Role & Session verification)
│   │   └── layout/          # MainLayout, Sidebar, Navbar
│   ├── pages/
│   │   ├── auth/            # LoginPage (Google OAuth button & Role switcher)
│   │   ├── dashboard/       # Multi-role DashboardPage
│   │   ├── attendance/      # Bulk class attendance tracking
│   │   ├── kitchen/         # Kitchen meal reporting & Allergy alerts (08:30 AM)
│   │   ├── finance/         # Accounting, Fee schedules, VietQR tuition billing
│   │   ├── health/          # WHO standard BMI health & Class photo diary
│   │   ├── academic/        # Academic affairs, Class transfer approvals, Schedules
│   │   ├── parent/          # Parent Portal (Leave requests & Children's invoices)
│   │   ├── comms/           # School announcements
│   │   └── error/           # 403 Forbidden & 404 Not Found
│   ├── types/               # TypeScript interfaces synced with backend entities
│   ├── utils/               # VND currency formatting, dates, WHO BMI calculations
│   ├── App.tsx              # RBAC Router tree
│   ├── main.tsx             # React entrypoint
│   └── index.css            # Tailwind directives
├── package.json
├── vite.config.ts
├── tailwind.config.js
└── tsconfig.json


4. Getting Started

Step 1: Install Dependencies

Open your terminal in the kidpro-fe directory:

npm install


Step 2: Configure Supabase OAuth (Optional for Production)

Create a .env file in the root kidpro-fe directory with the following content:

VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_API_BASE_URL=http://localhost:8080/api


Note on Google OAuth with Supabase:

Go to Supabase Dashboard -> Select your project -> Authentication -> Providers -> Enable Google.

Enter your Google Client ID & Client Secret from Google Cloud Console.

Configure the Redirect URL: http://localhost:5173.

In the local dev environment, you can immediately use the "Quick Role Switcher" button on the Login page to test each Role's UI directly without needing Supabase keys.

5. Demo Accounts

Default password for all accounts: 123456789

Tài khoản demo:
Board of Directors (BGH): bgh@kidpro.edu.vn
Accountant: ketoan@gmail.com
System Admin: admin@kidpro.edu.vn
Academic Officer: dohainam@gmail.com
Kitchen Staff: bep@kidpro.edu.vn

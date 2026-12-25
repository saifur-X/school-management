# Single Website + Separate Supabase Project Per School (v5.6.0)

**Ektai website** (`https://your-site.vercel.app`) — kono notun Vercel project banate hobe na!
Prottek school nijer **School Code** (ba direct link `/login?school=CODE`) diye login kore **nijer completely alada Supabase Free database**-e kaj korbe!

```text
                    [ ONE Single Website: your-site.vercel.app ]
                                         |
            +----------------------------+----------------------------+
            v                                                         v
   [ Master Supabase DB ]                                  [ Dynamic Browser Router ]
   • developer_controls (Owner Brand & Pass)               lib/supabase.js (Proxy)
   • school_licenses (School Code -> DB URL + Anon Key)               |
   • developer_audit_logs                        +--------------------+--------------------+
                                                 v                                         v
                                    [ School A Free DB ]                      [ School B Free DB ]
                                    500 MB DB + 5 GB Egress                   500 MB DB + 5 GB Egress
                                    (100% Isolated Data!)                     (100% Isolated Data!)
```

### Keno ei architecture-ta super clean?
- **Ektai website URL** — notun school sell korle notun hosting/Vercel setup korte hobe na!
- **Zero data mix-up** — School A sudhu School A-r Supabase project-e connect hoy; School B sudhu School B-r project-e.
- **Alada Free quota** — Prottek school nijer alada `500 MB DB`, `5 GB egress/month`, ar `50,000 MAU` pay!
- **Push 1 time = sob school instant update!**
- **White-label Login** — `/login`-e sobsomoy **apnar Software-er naam & logo** dekhabe; school login korar por **school-er naam & logo** dekhabe.

---

## Step-by-Step Setup

### Part A — Master Supabase DB (Ekbar Matro)
1. Apnar main/existing Supabase project (jeta Vercel-er `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`-te set ache)-e **SQL Editor** open korun.
2. Run korun: **`supabase_v5.6_multi_db_directory.sql`** (safe & additive — zero data loss!).
   - *(Eta `school_licenses` table-e sudhu `supabase_url` ar `supabase_anon_key` add kore.)*

---

### Part B — Notun School Add Kora (3 Minutes Per School)

1. **Notun Free Supabase Project banan:**
   - [supabase.com](https://supabase.com) → **New Project** (Region: `ap-south-1` Mumbai).
   - *(Note: 1-ta Free account-e max 2 active project. 3rd+ school-er jonno school-er nijer Gmail diye Free account khule apnake Admin invite din.)*
2. **Ekta matro Master SQL run korun:**
   - Notun project-er **SQL Editor → New Query**-te paste kore **Run** korun: **`supabase_NEW_SCHOOL_FULL_SETUP.sql`**
   - *(Sob 17-ta table, trigger, fast index & RLS 1 click-ei ready!)*
3. **Auth, Redirect URL & Public Key nin:**
   - **Authentication → URL Configuration**: **Site URL** change kore `http://localhost:3000`-er bodole apnar live website din (e.g. `https://school-management-eight-alpha.vercel.app`) ar **Redirect URLs**-e `https://school-management-eight-alpha.vercel.app/**` add korun! *(Na hole Gmail confirmation link click korle `localhost:3000` error dekhabe!)*
   - **Authentication → Providers → Email**: instant login chaile **"Confirm email"** **OFF** korun.
   - **Project Settings → API** theke copy korun:
     - **Project URL** (`https://xxxx.supabase.co`)
     - **Public `anon` key** *(kokhono `service_role` key paste korben na — app block kore dibe!)*
4. **Apnar `/owner` Panel-e School Register korun:**
   - Open korun `https://your-site.vercel.app/owner` → **Clients & Keys → Onboard New School**.
   - School-er sob details (Name, Logo URL, Address, Board, Principal, UPI ID, **School Admin Email**, Plan, Expiry) fill korun.
   - Niche **"Dedicated Supabase Database"** section-e School-er **Project URL** + **Public Anon Key** paste kore **`Test Connection`** click korun → **`Connected!`** dekhale save korun!
5. **Handover Kit Share korun:**
   - **Activation Kit tab** → WhatsApp-e License Key + School Code + `/activate?key=...` pathan.
     - School activate korlei Admin Email/Password **directly oi school-er nijer Supabase Auth-e** toiri hoye jay ar school profile auto-sync hoy!
   - *Athoba* **Admin Login Credentials tab** → `Generate` → **`Create Auth Account Now`** → WhatsApp-e **`School Code` + Direct Login Link (`/login?school=CODE`) + ID + Temp Password** pathan!

---

## School Students, Teachers & Admins Kibhabe Login Korbe?
- **Easiest (1-tap link):** `https://your-site.vercel.app/login?school=IMS-2026-XXXX` — auto-connected!
- **Normal URL:** `https://your-site.vercel.app/login` open kore upore **School Code** bosiye **Connect** → tarpor **Admin / Teacher / Student** role diye login!
- Phone/PC-te ekbar connect korle save hoye thake (`Change` button diye switch kora jay).

---

## Free DB Auto-Pause Bondho Korun (Optional, ₹0)
Repo-te ready workflow: **`.github/workflows/supabase-keepalive.yml`**
GitHub → **Settings → Secrets → Actions → New secret**:
- Name: `SUPABASE_KEEPALIVE_TARGETS`
- Value (prottek line-e `URL|ANON_KEY`):
  ```text
  https://master-ref.supabase.co|eyJhbGciOi...master_anon
  https://school-a-ref.supabase.co|eyJhbGciOi...school_a_anon
  https://school-b-ref.supabase.co|eyJhbGciOi...school_b_anon
  ```
Prottek 3 din por por automatic lightweight ping kore **sob school DB 24/7 awake rakhbe**.

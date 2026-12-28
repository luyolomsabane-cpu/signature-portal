# Signature operations portal

The day-to-day system for Signature Film & Photo: shoots and jobs, money, business admin, knowledge and growth, with your Google Calendar on the home screen.

Built with React (Vite) and Supabase, hosted on Vercel.

## Who sees what

| Person | Role | Sees |
|---|---|---|
| Business owners | owner | Everything |
| Assistants | assistant | Home, Jobs, Knowledge, Growth (no money totals, no Admin) |

Access is controlled in the database, not only in the app. Only emails in the `team` table can sign in.

## Rules built in

- A job can't move to **Deposit paid** (or later) until a deposit is recorded. This is checked by the database.
- A warning when a month has more than **2 Saturday** shoots.
- Corporate and real estate invoices are flagged when unpaid **7 days** after they were sent.
- The revenue goal counts the financial year, **1 March to end February**. The amount is kept in the database, not in the code.

Change these in `src/config.js`.

## Setting it up (one time)

### 1. Supabase (database and sign-in)

1. Create a free project at https://supabase.com (sign in with GitHub). Region: closest to South Africa.
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, and click **Run**.
3. Add the team, with the Google email each person signs in with:

   ```sql
   insert into public.team (email, name, role) values
     ('owner@…', 'Owner name', 'owner'),
     ('assistant@…', 'Assistant name', 'assistant');
   ```

4. Copy `supabase/private-seed.example.sql` to `supabase/private-seed.sql`, fill in your prices, costs, templates and revenue goal, then paste it into the SQL Editor and run it. Git ignores that file, so it never reaches GitHub.
5. **Project settings → API**: copy the Project URL and the `anon` public key.

### 2. Google sign-in and calendar

1. In https://console.cloud.google.com create a project, then **APIs & Services → Library → Google Calendar API → Enable**.
2. **OAuth consent screen**: External, add the scope `.../auth/calendar.readonly`, and add the team's emails as test users.
3. **Credentials → Create credentials → OAuth client ID → Web application**. Under Authorised redirect URIs add `https://YOUR-PROJECT.supabase.co/auth/v1/callback`.
4. In Supabase: **Authentication → Providers → Google**: turn it on and paste the client ID and secret.
5. In Supabase: **Authentication → URL configuration**: set Site URL to `https://portal.signaturefp.co.za` and add it to Redirect URLs (add your `*.vercel.app` address too).

### 3. Vercel (the website)

1. At https://vercel.com (sign in with GitHub), **Add New → Project**, import `signature-portal`.
2. Add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from step 1.5, then **Deploy**.
3. **Settings → Domains**: add `portal.signaturefp.co.za`. Vercel shows a CNAME record.

### 4. DNS

With your domain host, add the CNAME record Vercel shows: name `portal`, value `cname.vercel-dns.com`. It can take up to a few hours to work.

## Moving your data in

- **Income**: in Pixieset go to Payments → Transactions → Export, then upload the file on the Money tab. Re-uploading skips payments that are already in.
- **Monthly costs** come from your own `private-seed.sql`.
- **Deadlines**: add your CIPC annual return date and SARS dates on the Admin tab.

## Running it locally

```bash
cp .env.example .env   # fill in the two values
npm install
npm run dev
```

## Good to know

- Google only hands over calendar access at sign-in, and it lasts about an hour. When it runs out, the calendar shows a **Connect Google Calendar** button; tapping it signs in again. A future version can refresh this in the background.

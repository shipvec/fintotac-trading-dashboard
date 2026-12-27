# FinTotac Trading Dashboard

i want to build a website thats for trading this website is to be great ans should show chart as well, then the name should be fintotac the theme colour should be blue black and dark purpule

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/df575513-5383-49e3-9446-b501f52b23ba).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Deploy from GitHub to Vercel

This is a TanStack Start application, not a static HTML website. The home page
is `src/routes/index.tsx`; do not add a root `index.html` or a catch-all rewrite
to one. Server rendering, authenticated server functions and the payment webhook
must run on the host. `vercel.json` selects TanStack Start and uses the existing
Bun lockfile. The installed Nitro plugin automatically selects Vercel there;
the existing configuration continues to support Lovable builds.

### Important: private account features are not ready to move

The current account, admin, chat, private picture and contact operations use a
server-only admin client. It requires `SUPABASE_SERVICE_ROLE_KEY`, which is **not
available to export from Lovable Cloud**. Do not substitute a publishable key,
expose a privileged key to the browser, or weaken permissions to work around this.
A successful Vercel build does not mean these features work there.

Before moving the full site, choose an approved backend migration to a service
you control, or a separately designed secure integration that keeps privileged
operations on Lovable Cloud. Neither is included in this hosting configuration.
Any migration must include account data, authentication, private storage, SQL
functions and access rules—not just the public pages.

Card funding currently uses the Lovable connector gateway, and contact email uses
Lovable-managed email. Their managed credentials are not automatically carried
to Vercel. They also need an approved external setup before moving those features.
Card payments remain test-only; deploying to Vercel does not activate live payments.

### Vercel project setup

1. In Vercel, choose **Add New → Project** and import the connected GitHub repository.
2. Use the repository root, **TanStack Start**, and **Node.js 22**.
3. Keep the install and build commands from `vercel.json`. Leave Output Directory
   unset; Nitro generates both the server and static assets. Do not set it to `dist`.
4. Configure environment variables for Production and any Preview environments
   that you intend to use. Browser values must be set before the build:

   | Variable | Purpose |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Public Lovable Cloud API address, or the chosen replacement backend |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Public browser API key |
   | `SUPABASE_URL` | Server API address |
   | `SUPABASE_PUBLISHABLE_KEY` | Public key used to verify signed-in requests |

   Do not put private credentials in GitHub or any `VITE_` variable. The private
   admin-client requirement above remains unresolved for the existing Cloud
   service; these four settings alone are not enough for the full site.
5. After the backend plan is completed, add the Vercel site URL to allowed
   authentication redirects and configure the new sign-in and password-reset
   destinations. Reconfigure payment delivery to
   `/api/public/payments/webhook` only after its external credentials and
   signature verification have been tested; never send test events to a live setup.
6. Deploy to a temporary Vercel URL first. Check Home, refresh on `/about`, sign-up,
   sign-in and password reset, an ordinary member's dashboard, admin access rules,
   text/picture chat, contact delivery and test payment confirmation before moving
   a domain or directing members to it. The external deployment has not been tested.

References: [Lovable external deployment guide](https://docs.lovable.dev/tips-tricks/external-deployment-hosting)
and [TanStack Start on Vercel](https://vercel.com/docs/frameworks/full-stack/tanstack-start).

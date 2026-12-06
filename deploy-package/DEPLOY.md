# WarmPocket — deployment package

Everything needed to publish the web app on your own domain.

## What is in this folder

| File | Purpose |
| --- | --- |
| `index.html` | The whole app. Zero dependencies, zero build step, no API keys. |
| `envelope-styles.css` | The six envelope animation styles (referenced by `index.html`). |
| `envelope-styles.html` | A gallery that previews all six animations. |

Total size: **108 KB**. Upload all three files to the document root of your site.

## Requirements

- **HTTPS is required.** The Adena extension only injects into pages served over
  `https://` or `http://` on a real host. It will not inject into `file://` pages.
- Any static host works: your own web server, Nginx, Caddy, Cloudflare Pages,
  Vercel, Netlify, GitHub Pages, or an object-storage bucket behind a CDN.
- No server-side code, no database, no environment variables.

## Deploying with your own server (Nginx)

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate     /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    root /var/www/warmpocket;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # The claim link uses ?c=<code>, so the query string must reach the app.
    # Static hosting needs no rewrite for that, but keep the default here.
    location = /envelope-styles.css {
        add_header Cache-Control "public, max-age=3600";
    }
}
```

Copy the three files into `/var/www/warmpocket/` and reload Nginx.

## Deploying with Docker (Caddy)

```dockerfile
FROM caddy:2-alpine
COPY . /srv
```

Caddy handles TLS automatically:

```
your-domain.com {
    root * /srv
    file_server
}
```

## Deploying to Cloudflare Pages / Vercel / Netlify

All three accept a folder of static files — upload this folder as-is, no build
command, no output directory to configure beyond the folder itself.

## Verifying the deployment

After the site is live, check each of these:

1. **The page loads over HTTPS** — open `https://your-domain.com/` and confirm
   the WarmPocket hero renders.
2. **The claim link works** — create an envelope, copy the link, and open it.
   It must look like `https://your-domain.com/?c=<code>` and still show the
   envelope.
3. **The animation gallery loads** — open `https://your-domain.com/envelope-styles.html`.
4. **Adena connects** — click *Connect Adena Wallet*. The status panel should
   show the extension as *Detected* and the network as *Onyx testnet*.

If the status panel says the extension is not detected, the page is probably
being served over plain HTTP or from a `file://` path. Both are rejected.

## After deploying

Update the repository so the README points at the live site:

- Add the public URL to `README.md` under **Deployed address**.
- Optionally set it as the GitHub repository homepage so it shows on the repo
  page.

# Mécanique St-René — website

Static, bilingual (French first, English) site for Mécanique St-René (Bumper to Bumper Service auto), 570 boul. Saint-René Ouest, Gatineau.
Plain HTML/CSS with one tiny script. No build step. Hosted on GitHub Pages. **The site contains no price information.**

Layout: dark header with Home, About and a Services drop-down, a red "Book appointment" button at the top right, photo banners with large headlines
(last words in red), service categories with icons, the Bumper to Bumper warranty, reviews, and a full-width call-to-action band. There are no staff pictures.

```
public/                          everything that gets published
  index.html, en/index.html      home (FR /, EN /en/)
  a-propos/, en/about/           about (shop, why choose us, warranty)
  services/, en/services/        services overview
  services/{vidange-huile,freins,suspension-direction,moteur-diagnostic,pneus,air-climatise,pare-brise}/      FR service pages
  en/services/{oil-change,brakes,suspension-steering,engine-diagnostics,tires,air-conditioning,windshield}/   EN service pages
  rendez-vous/, en/book/         booking page (opens the ShopMonkey calendar; phone, address, hours)
  assets/                        css, js, self-hosted fonts, brand/ (official logo), img/ (storefront photo)
  sitemap.xml  robots.txt  llms.txt  404.html
photos-originales/               drop your original photos here (see "Photos")
data/reviews.json                rating, review count and the review cards
scripts/update-reviews.mjs       refreshes the reviews section on every page from Google (optional)
scripts/prepare-photos.py        crops, resizes and converts your photos to the files the pages expect
.github/workflows/deploy.yml     deploys public/ to GitHub Pages (and refreshes reviews every Monday)
```

## Preview locally
```
cd public && python3 -m http.server 8000      # then open http://localhost:8000
```
(Paths start with `/`, so open the site through a local server, not by double-clicking the files.)

## Deploy on GitHub Pages
1. Create a repository and push this whole folder to the `main` branch.
2. Settings > Pages > Build and deployment > Source: **GitHub Actions**.
3. Buy the domain **mecaniquestrene.ca**. In Settings > Pages > Custom domain, enter `mecaniquestrene.ca`. At your registrar add four `A` records for the apex
   (`185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`) and a `CNAME` for `www` pointing to
   `<your-github-username>.github.io` (check these values against GitHub's current "custom domain" help page). When the check passes, tick **Enforce HTTPS**.
4. The domain `mecaniquestrene.ca` is already written into every page (canonical links, language links, social sharing tags, structured data, `sitemap.xml`, `robots.txt`, `llms.txt`).
   If you ever change domain: `grep -rl mecaniquestrene.ca public | xargs sed -i 's/mecaniquestrene\.ca/newdomain.ca/g'`

## Before going live
- [x] All the yellow "to confirm" notes have been resolved with the owner (`grep -rn 'class="todo"' public` returns nothing). If you add new unconfirmed text, highlight it the same way so it is easy to find.
- [ ] **Warranty wording**: taken from Bumper to Bumper's official sources (36 months or 60,000 km on parts and labour, valid in Canada and the United States; conditions apply; link to the official brochure PDF). Roadside assistance is intentionally not mentioned. Check the wording against your banner agreement and the current brochure before launch.
- [ ] **Photos**: the day and night storefront photos are in place. Photos of the interior, tires and parts would give each service its own picture; ask and I will add photo slots. Stock photos could not be downloaded in the build environment: use free-license sites such as Unsplash or Pexels and keep the licence terms.
- [ ] **Logo**: the white logo you supplied is in `public/assets/brand/` (PNG, converted from your GIF). Ask marketing@bumpertobumper.ca for the SVG (sharper), the black version, the B icon for the favicon, and the web "alliance de marques" layout (the guide forbids redrawing the logo).
- [ ] Online booking (ShopMonkey): after publishing, click "Prendre rendez-vous" / "Book appointment" on a real phone and on a computer, in French and in English, and make a test booking. In ShopMonkey (Marketing > Appt Scheduler) check the services offered, the hours and days (Monday to Friday, 8 a.m. to 12 p.m. and 1 p.m. to 5 p.m.), the confirmation emails, and which language the calendar shows to French-speaking customers.
- [ ] Re-read every service page: the content is drafted from general knowledge of the trade and the services shown on the shop's sign (general mechanics, brakes, suspension, alignment, air conditioning). Remove anything the shop does not offer, and confirm the engine work list. The shop works on all makes of cars (confirmed by the owner) and on light trucks.
- [ ] Quebec privacy law (Law 25): the site itself collects nothing (no form, no cookies, no analytics); the ShopMonkey calendar collects the customers' contact details when they book. You decided not to publish a privacy page; confirm that choice with your lawyer.
- [ ] Check the French/English wording rules for commercial websites with your lawyer.

## Photos
Two storefront photos are in `photos-originales/`: `devanture.webp` (day) and `nuit.webp` (evening). The pages alternate between them for the banners (each page uses a different crop),
the call-to-action bands, the About page and the home page. The day photo also feeds the social sharing image (`partage.jpg`).
To replace one: put your new photo in `photos-originales/` as `devanture.jpg` / `nuit.jpg` (or `.webp`/`.png`), run `pip install pillow` then `python3 scripts/prepare-photos.py`.
The script crops without enlarging, converts to WebP/JPEG and strips metadata (including GPS). Larger originals (2000 px wide or more) look sharper. Then check that the `alt` text still describes the photo.
Use photos you own or have permission to use. Photos that customers added to the Google listing belong to them.

## Appointment button (ShopMonkey)
The ShopMonkey scheduler script sits in the `<head>` of every page (it loads the calendar out of sight until a visitor asks for it). Every "Prendre rendez-vous" / "Book appointment"
button and link (header, mobile bar, banners, footers) calls `sm_w_scheduler_open()` through a small handler at the bottom of `public/assets/js/main.js`, and the big button on
`/rendez-vous/` and `/en/book/` does the same. If the calendar cannot load (blocker, offline), the links fall back to the booking page, which shows the phone number and a message.
To change the calendar (new location id, etc.) replace the `<script ... id="sm_w_scheduler">` line in the `<head>` of each page; keep `id="sm_w_scheduler"`.
The call buttons are plain `tel:` links.

## Google reviews
Two separate things, handled differently:
- **Rating and number of reviews (automatic).** Shown in the red summary box. Every Monday (and on every push, or by hand from the Actions tab) the deploy workflow asks Google for
  the current average and review count and rebuilds the pages with them. Only those two numbers are requested from Google; it never receives or changes anything else.
  If there is no API key, or Google does not answer, the site simply keeps the numbers saved in `data/reviews.json` (4.5 and 71 on 2026-11-30) and still deploys.
- **The five review cards (manual, never overwritten).** They live in `data/reviews.json` (`author`, `text`, `lang`, `publishTime`, optional `authorUrl`). Each review also has `translations`
  so the French page shows French text and the English page English text; the card says "traduit de l'anglais" / "translated from French" when the shown text is a translation.
  To change them: edit the file, then run `node scripts/update-reviews.mjs --render-only` and commit the HTML, or just push the change and the workflow rebuilds the pages.

One-time setup for the automatic numbers:
1. Google Cloud Console > create a project > enable "Places API (New)" > create an API key restricted to that API (and set a small budget alert).
2. In GitHub: Settings > Secrets and variables > Actions > New repository secret `GOOGLE_PLACES_API_KEY`.
3. The Place ID is already in `data/reviews.json` (`placeId`, calculated from the listing): confirm it with Google's "Place ID Finder". To override it without editing the file, add a repository variable `GOOGLE_PLACE_ID`.
4. Run the workflow once by hand (Actions > Deploy site > Run workflow) and check the log line "Google : note …, … avis".
GitHub switches off scheduled workflows on a repository with no activity for 60 days: if the numbers stop moving, re-enable the workflow in the Actions tab (any push also re-runs it).
- Review text belongs to the reviewers; keeping hand-picked quotes is your decision, and each card names the reviewer and says "Google review".
- `aggregateRating` markup is deliberately **not** added: Google ignores self-published ratings for rich results.

## Brand rules applied (Bumper to Bumper brand guide v2.0)
- Colours: red #e4002b, black #000000, white #ffffff; greys only for dividers. Web colour combinations follow p. 19 (on black: white titles and text, red button turning white on hover; on red: black button turning white).
- Type: Rubik Bold 700 for titles, Fira Sans for text (both self-hosted, SIL Open Font License). Stratum 2 is reserved for official descriptors and is not used.
- The tagline lock-up is not used and the logo is never redrawn: the supplied white logo is shown unmodified at 56 px high (minimum is 36 px) with clear space around it. The shop name sits next to it in Rubik, like the "alliance de marques" signs.
- French first, as for the signage rules in the guide.

## Google Business Profile (matters as much as the site for AI search)
Claim/complete the profile, keep name, address and phone identical everywhere, collect reviews steadily, and update the listing's website
link to the new domain once it is live (today it points to Bumper to Bumper's local directory page; confirm who manages the listing).
Also complete Yelp, Bing Places and Apple Business Connect.

# Nipaniya Store

## Local chalane ke liye
    node gen-images.js   # (optional) images/ dobara banane ke liye
    node build.js        # dist/index.html banta hai

## Asli photo lagana
Product ki photo `images/` me item ke naam se rakho (lowercase, dash). Example:
`aashirvaad-atta-5-kg.jpg`, `amul-butter-100-g.webp`
Asli photo (jpg/png/webp) ko generated SVG se pehle priority milti hai.
Photo square ~500x500, 100 KB se kam rakho.

## Render (Static Site)
- Build Command: `node build.js`
- Publish Directory: `dist`
- Environment: WHATSAPP (zaroori), SHOP_NAME, AREA, DELIVERY_TIME, CALL_NUMBER, MIN_ORDER, DELIVERY_CHARGE, FREE_ABOVE, CLOSED, CLOSED_MSG, STORE_LINK

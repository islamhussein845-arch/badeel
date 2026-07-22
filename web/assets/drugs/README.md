# Real pack photos (drop-in)

Add real medicine pack photos here and they appear automatically on the matching cards.

**Convention:** name the file after the brand key, lowercase, `.jpg`. A card shows the photo
when its trade name *contains* the key; otherwise it shows the shape-aware illustration.

Wired demo keys (see `DEMO_IMAGES` in `web/app.js`):

```
augmentin.jpg   e-moxclav.jpg   panadol.jpg   zithromax.jpg
brufen.jpg      cataflam.jpg    amoclawin.jpg megamox.jpg
```

Add more by editing the `DEMO_IMAGES` array in `app.js`. Recommended: square-ish images,
~300×300px, transparent PNG or white-background JPG.

**Note on rights:** pack photos are usually the manufacturer's IP. For a public deployment,
use your own photos or images you have permission to use.

# fenerbahcebelgium.be

Website of Belçika Fenerbahçeliler Derneği, the Belgian Fenerbahçe supporters' association.

For now this is the coming soon page: static HTML, CSS and JavaScript in `coming-soon/`, without a build step, cookies or outside requests.

## Run locally

```bash
python3 -m http.server 4173 --directory coming-soon
```

## Hosting

Vercel, with root directory `coming-soon`, framework preset "Other" and no build command. Headers are in `coming-soon/vercel.json`.

## Rights

The name and logo belong to the association and may not be reused. The fonts Barlow Condensed and Inter have the SIL Open Font License, included in `coming-soon/fonts/`.

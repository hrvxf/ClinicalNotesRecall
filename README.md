# Clinical Notes Recall

A phone-first progressive web app for learning foot-health clinical abbreviations and writing faster, more consistent treatment notes. It works through active recall and spaced practice.

## Practice modes

- **Daily session**: due and weaker terms first, plus one or two notes to write
- **Write the shorthand**: see the term and type the abbreviation
- **Read the shorthand**: see the abbreviation and recall what it means
- **Note-writing drill**: turn a plain-English treatment into a clinical note. The app checks which abbreviations you used.
- **Decode a note**: read a shorthand note back in full
- **Name the term**: see a description and recall the clinical term, including terms with no abbreviation
- **Weakest first**: drill the items you miss most

It also has a searchable library and a progress view by section. Progress is stored on the device only, and the app works offline once it's installed on a phone.

## Editing the content

The content lives in two Markdown files:

- `source-terms.md`: one table per section (term, abbreviation, description). Separate alternative abbreviations with ` or `.
- `source-notes.md`: practice notes, each with **Plain**, **Shorthand** and **Uses**.

After editing either file, regenerate the data:

```sh
node generate-data.mjs
```

The generator fails if a note lists an unknown term, or if its model shorthand doesn't contain the abbreviation for every term it uses. The note drill and the generator both use `match.js`, so they mark notes the same way.

## Running locally

```sh
npx serve .
```

Open the URL it prints. The page has to be served over HTTP, not opened as a file, because it loads `data.json`.

## Deploying

GitHub Pages serves the repository root from `main` (Settings → Pages → Deploy from a branch → `main` / root). Pushing to `main` publishes it, so there's no build step. `.nojekyll` makes sure the files are served as they are.

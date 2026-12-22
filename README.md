# EZPZresume

A free resume (CV) builder that runs entirely in the browser. Paste a job ad, fill in your details, see what the ad asks for that your CV doesn't show, and download a 1 to 2 page PDF.

![The EZPZresume front page](preview.jpg)

## What it does

- Reads a job ad and lists its requirements and keywords
- Compares them with your CV, using the ad's own wording
- Checks contact details, dates, headings, length and bullet points
- Makes a one-column PDF with real text, and shows you the text that software reads from it
- Optional AI help that rewrites bullet points and drafts a summary on your own device

## Privacy

There is no server and no account. Your CV is saved in your browser's local storage. The AI model files come from Hugging Face and GitHub, and your CV is not sent to them.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer. There is nothing to install or build.

    npm start     # then open http://localhost:4173
    npm test

## Where things are

| File | What it's for |
| --- | --- |
| `index.html`, `css/style.css` | The page and its look |
| `js/app.js` | The builder screens |
| `js/ats.js` | Job ad reader, comparison and checks |
| `js/skills.js` | The list of known skills. Add your own, one per line |
| `js/doc.js` | PDF layout |
| `js/ai.js`, `js/ai-worker.js` | The in-browser AI (Qwen2.5, run by WebLLM) |
| `vendor/`, `fonts/` | Third-party files, with licences in `vendor/LICENSES.txt` |

## Limits

- The AI needs a browser with WebGPU. Everything else works without it.
- The PDF font covers Latin, Greek and Cyrillic alphabets, but not Arabic, Chinese, Japanese, Korean or Hindi.
- The keyword list is in English.

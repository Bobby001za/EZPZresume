[![EZPZresume: make a job-ready CV for free. Click to open the site.](banner.png)](https://bobby001za.github.io/EZPZresume/)

# EZPZresume

**[Open EZPZresume](https://bobby001za.github.io/EZPZresume/)**

A free resume (CV) builder that runs in your browser. Answer one easy question at a time, tap the suggestions that are true for you, and download a 1 to 2 page PDF.

[![The EZPZresume front page, with a glowing glass CV](preview.jpg)](https://bobby001za.github.io/EZPZresume/)

## What it does

- Suggests duties and skills for common jobs, and helps people who haven't had a job yet
- Reads a job ad and lists its requirements and keywords
- Compares them with your CV, using the ad's own wording
- Checks contact details, dates, headings, length and bullet points
- Makes a one-column PDF with real text, and shows you the text that software reads from it
- Light and dark mode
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
| `js/app.js` | The question screens |
| `js/theme.js` | Loads the saved light or dark choice before the page is drawn |
| `js/dates.js` | Reads dates like "Mar 2022" |
| `js/bg.js` | The liquid background that turns into a CV as you fill it in |
| `js/ideas.js` | Suggested duties, skills and courses. Add your own here |
| `js/summary.js` | Writes the short summary from your answers |
| `js/ats.js` | Job ad reader, comparison and checks |
| `js/skills.js` | The list of known skills. Add your own, one per line |
| `js/doc.js` | PDF layout |
| `js/ai.js`, `js/ai-worker.js` | The in-browser AI (Qwen2.5, run by WebLLM) |
| `vendor/`, `fonts/` | Third-party files, with licences in `vendor/LICENSES.txt` |

## Limits

- The AI needs a browser with WebGPU. Everything else works without it.
- The PDF font covers Latin, Greek and Cyrillic alphabets, but not Arabic, Chinese, Japanese, Korean or Hindi.
- The keyword list is in English.

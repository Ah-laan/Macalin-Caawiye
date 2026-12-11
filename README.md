# Macalin Caawiye — Bare Secondary School

A lightweight, static, browser-based RAG teaching assistant for Grade 9 and Grade 10.

## Features
- Annual Teaching Plan generator
- Daily and weekly Lesson Plan generator
- Teacher Guide Q&A
- Upload PDF, DOCX and TXT documents when needed
- Retrieval from uploaded documents (browser-side text extraction and keyword ranking)
- Editable output and Word-compatible `.doc` download
- Responsive layout for phones and computers

## Run locally
Open `index.html` in a modern browser while connected to the internet. The app loads PDF.js and Mammoth from public CDNs.

For best results, run it with a local static server:
```bash
python -m http.server 8000
```
Then open `http://localhost:8000`.

## Publish with GitHub Pages
1. Create a GitHub repository, for example `bare-secondary-macalin-caawiye`.
2. Upload `index.html`, `style.css`, `app.js`, and this README to the repository root.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**.
5. Select `main` and `/ (root)`, then Save.
6. Open the published Pages URL.

## AI setup and security
- The app does not contain an API key.
- Each teacher enters their own OpenAI API key in the browser when needed. The key is held in JavaScript memory only and is not written to local storage or GitHub.
- This is a prototype suitable for private testing. A public school deployment should use a small serverless/backend proxy with authentication, rate limits and usage controls. Never commit an API key to a public repository or use a shared key on a public computer.
- Only the relevant retrieved text excerpts are sent to the OpenAI API when generating an answer. The full uploaded files are not uploaded by this app.
- Check your provider's current API, privacy and billing terms before use.

## RAG limitations
- PDF text extraction works for text-based PDFs. Scanned/image-only PDFs need OCR and are not supported in this simple version.
- DOCX and TXT are supported. Legacy `.doc` files are not.
- Retrieval is lightweight keyword-based retrieval, not a hosted vector database. This keeps the website static and easy to host.
- The supplied Grade 10 documents are not embedded in the website. Upload the relevant Teacher Guide whenever needed. Grade 9 guides can be uploaded the same way.
- Generated plans must be reviewed by the teacher against the official syllabus, school calendar and actual period allocation.

## Subjects initially listed
English, Geography, History, Information Technology, Citizenship Education, Chemistry, Economics, Mathematics, Biology, Physics, Somali, Amharic and Other.

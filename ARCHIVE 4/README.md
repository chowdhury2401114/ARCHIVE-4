# LearnSphere V4 - Live Public API Prototype

This version connects the prototype to live public APIs from the browser.

## Connected APIs

1. Open Library Search API
   Endpoint used:
   `https://openlibrary.org/search.json?q=QUERY&limit=8`

2. Google Books Volumes API
   Endpoint used:
   `https://www.googleapis.com/books/v1/volumes?q=QUERY&maxResults=8`

3. Wikipedia / MediaWiki API
   Endpoint used:
   `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=QUERY&format=json&origin=*&srlimit=8`

4. Gutendex API for Project Gutenberg metadata
   Endpoint used:
   `https://gutendex.com/books/?search=QUERY`

## How to run

Open `index.html` in a browser and search a term.

## Important notes

- This is a front-end prototype.
- Some API requests may fail because of CORS, quota, rate limits, or local browser restrictions.
- Google Books may require API key for serious production use.
- The site does not host copyrighted PDFs.
- It shows legal discovery sources only.

## Next production upgrade

For a real website, use a backend server:

- Node.js + Express or Django
- PostgreSQL database
- Server-side API requests
- API caching
- Rate limiting
- Admin panel
- OpenAI or another AI API for real answer generation

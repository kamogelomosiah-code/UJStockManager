# Sessions (guided studies): suggested data shape

A **session** is a guided study a reader follows over time through a chapter or set of verses, with meaning and context. Suggested JSON, one file per
session in `public/sessions/<id>.json`, plus an `index.json` listing them (same static approach as the Bible text, so no server is needed to read them):

```json
{
  "id": "john-3-new-birth",
  "title": "Born again",
  "summary": "One line shown on the card",
  "days": [
    {
      "title": "Day 1: A visit at night",
      "passage": { "book": "JHN", "chapter": 3, "from": 1, "to": 8 },
      "context": "Who, where, when, and why it matters.",
      "meaning": "What the passage says and how to understand it.",
      "reflection": "A question to think about"
    }
  ]
}
```

Progress is small: `{ sessionId, dayIndex, completedAt }`, kept on the device and, once signed in, saved in MasterAPI like the reading place.
The home page stays: greeting, verse of the day, Continue reading / Open Bible. A "Sessions" button or a "Today's session" card can go under them.

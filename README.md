# Keni Barwick: 3D CV (preview)

Thrucom-TMBBM

A static site. Scrolling flies a Piper PA-28 through each role. There is no build step.

- `index.html`: content, styles and the three.js scene. Roles are in the `J` array.
- `assets/`: photo and a self-hosted copy of three.js r128 (MIT).

Run locally: `python3 -m http.server`, then open http://localhost:8000

Deploy: import the repository in Vercel, framework preset "Other", no build command.

This is a preview alongside keni.barwick.net, so search engines are told not to index it.
Before it becomes the main site, remove the `robots` meta tag from `index.html` and the
`X-Robots-Tag` header from `vercel.json`. The role-fit and evidence-graph links point to
the current site.

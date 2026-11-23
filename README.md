# jagadish-stack-git.github.io

My site, served by GitHub Pages from `main`. No build step.

- `index.html`, `site.css`, `site.js` are the site. `site.js` handles the theme, scroll progress, reveal-on-scroll, the
  story tabs and the live panel, which reads carelake's published `status.json` and opsboard's `data.js`.
- `img/opsboard.webp`, `img/carelake.webp` are 2x captures of the two live projects, downscaled.
- `img/portrait.jpg` is optional: drop a square photo there and it replaces the JR monogram.
- `resume.html` is my résumé laid out for US Letter; `resume.pdf` is rendered from it.

Refresh the PDF after editing `resume.html` (Windows, Edge):

```powershell
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --no-pdf-header-footer --print-to-pdf="$PWDesume.pdf" "file:///$($PWD -replace '\','/')/resume.html"
```

# jagadish-stack-git.github.io

My professional site, served by GitHub Pages from `main`. No build step, no JavaScript.

- `index.html` and `site.css` are the site.
- `resume.html` is my résumé, laid out for US Letter; `resume.pdf` is rendered from it.

To refresh the PDF after editing `resume.html` (Windows, Edge):

```powershell
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --no-pdf-header-footer --print-to-pdf="$PWD\resume.pdf" "file:///$($PWD -replace '\','/')/resume.html"
```

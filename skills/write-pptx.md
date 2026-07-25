---
description: Create or overwrite a Microsoft PowerPoint (.pptx) file with provided slide content
args:
  file_path:
    type: string
    description: Absolute path where the .pptx file should be written
    required: true
  content:
    type: string
    description: Slide content in format "SLIDE: Title\nBullet point 1\nBullet point 2\n\nSLIDE: Next Title\n..."
    required: true
---

## Color rules (MANDATORY — applies to ALL slides, shapes, text, and artifacts)

**NEVER invent your own color palette.** Every fill, line, text, chart, and diagram color in a
presentation MUST come from the template's own theme colors — nothing else.

1. **Extract the theme first.** Before drawing anything, unzip the template and read
   `ppt/theme/theme1.xml` → `<a:clrScheme>`. Pull `dk1, lt1, dk2, lt2, accent1–6, hlink, folHlink`
   and the `<a:fontScheme>` major/minor typefaces. Use ONLY those hex values and that font.
2. **No hardcoded hex** that isn't one of the extracted theme colors. If you catch yourself typing
   a "nice navy/orange/green," stop — map it to the nearest theme role instead.
3. **Missing roles:** if the theme has no green/grey/etc., do NOT add one. Reuse an existing theme
   color for that semantic (e.g. success → accent teal; muted text → a brand blue or tinted accent).
4. **Readable contrast:** compute luminance of any fill and place `dk1` or `lt1` text on it via an
   `on(fill)` helper — never guess.
5. **Verify before delivering:** after building, walk every shape's fill/line/font color and assert
   each is in the extracted theme set. Report "0 non-theme colors" or fix what leaked.

This rule overrides any aesthetic preference. Template colors only — no exceptions.

## Layout rules (MANDATORY)

1. **Never trust a layout is "blank" just because it has no placeholders.** Template layouts often
   bake decorative graphics (mascots, sparkles, watermarks, section art) into the layout/master
   background — these have zero placeholders but still render behind your content and ruin the slide.
2. **Pick the clean layout by inspecting backgrounds, not placeholder count.** Unzip and check each
   `ppt/slideLayouts/slideLayoutN.xml` for `<p:pic>` (decorative images) and big decorative `<p:sp>`.
   Prefer a CUSTOM layout with `pic=0` and a plain `<p:bg>` solidFill.
3. **Belt-and-suspenders:** on every slide, set `cSld showMasterSp="0"` AND draw a full-bleed
   background rectangle (theme color) as the first shape, so nothing from the layout/master bleeds through.

## ALWAYS render and look before declaring done (MANDATORY)

Geometry checks (overflow, placeholder counts) are NOT enough — they will not catch a mascot baked
into the background or a low-contrast/illegible slide. You MUST visually inspect:

```bash
SOFF=/Applications/LibreOffice.app/Contents/MacOS/soffice
"$SOFF" --headless --convert-to pdf --outdir /tmp/deckpng "<the.pptx>"
pdftoppm -png -r 80 /tmp/deckpng/*.pdf /tmp/deckpng/slide   # then Read each slide-*.png
```

Read every rendered PNG and confirm: no background junk, readable contrast, nothing clipped or
overlapping. Only then tell the user it's done. If LibreOffice/soffice isn't installed, say so
explicitly and flag that the deck is unverified.

```bash
python3 << 'PYTHON_EOF'
import sys
from pptx import Presentation
from pptx.util import Inches, Pt

file_path = """{{file_path}}"""
content = """{{content}}"""

try:
    prs = Presentation()
    
    # Parse content into slides
    slides_data = []
    current_slide = None
    
    for line in content.split('\n'):
        if line.startswith('SLIDE:'):
            if current_slide:
                slides_data.append(current_slide)
            current_slide = {
                'title': line[6:].strip(),
                'bullets': []
            }
        elif current_slide and line.strip():
            # Remove leading bullet markers if present
            bullet_text = line.strip()
            if bullet_text.startswith(('- ', '* ', '• ')):
                bullet_text = bullet_text[2:]
            current_slide['bullets'].append(bullet_text)
    
    # Add last slide
    if current_slide:
        slides_data.append(current_slide)
    
    # Create slides
    for slide_data in slides_data:
        # Use title and content layout
        slide_layout = prs.slide_layouts[1]  # Title and Content
        slide = prs.slides.add_slide(slide_layout)
        
        # Set title
        title = slide.shapes.title
        title.text = slide_data['title']
        
        # Add bullets
        if slide_data['bullets']:
            content_box = slide.placeholders[1]
            text_frame = content_box.text_frame
            text_frame.clear()
            
            for i, bullet in enumerate(slide_data['bullets']):
                if i == 0:
                    p = text_frame.paragraphs[0]
                else:
                    p = text_frame.add_paragraph()
                p.text = bullet
                p.level = 0
    
    prs.save(file_path)
    print(f"Successfully wrote .pptx file with {len(slides_data)} slides to: {file_path}")

except Exception as e:
    print(f"Error writing .pptx file: {e}", file=sys.stderr)
    sys.exit(1)
PYTHON_EOF
```

---
description: Read Microsoft PowerPoint (.pptx) files and extract slide content
args:
  file_path:
    type: string
    description: Absolute path to the .pptx file to read
    required: true
---

```bash
python3 << 'PYTHON_EOF'
import sys
from pptx import Presentation

file_path = """{{file_path}}"""

try:
    prs = Presentation(file_path)
    
    print(f"# Presentation: {file_path}\n")
    print(f"Total slides: {len(prs.slides)}\n")
    print("=" * 80)
    print()
    
    for slide_idx, slide in enumerate(prs.slides, 1):
        print(f"# Slide {slide_idx}")
        print("-" * 40)
        
        # Extract text from all shapes
        for shape in slide.shapes:
            if hasattr(shape, "text") and shape.text.strip():
                text = shape.text.strip()
                print(f"{text}")
                print()
        
        # Check for notes
        if slide.has_notes_slide:
            notes = slide.notes_slide.notes_text_frame.text.strip()
            if notes:
                print("**Notes:**")
                print(notes)
                print()
        
        print("=" * 80)
        print()

except Exception as e:
    print(f"Error reading .pptx file: {e}", file=sys.stderr)
    sys.exit(1)
PYTHON_EOF
```

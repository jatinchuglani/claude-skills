---
description: Create or overwrite a Microsoft Word (.docx) file with provided content
args:
  file_path:
    type: string
    description: Absolute path where the .docx file should be written
    required: true
  content:
    type: string
    description: Markdown-formatted content to write to the document (headings, paragraphs, lists)
    required: true
---

```bash
python3 << 'PYTHON_EOF'
import sys
from docx import Document
from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
import re

file_path = """{{file_path}}"""
content = """{{content}}"""

try:
    doc = Document()
    
    # Parse markdown-like content
    lines = content.split('\n')
    
    for line in lines:
        line_stripped = line.strip()
        
        if not line_stripped:
            continue
        
        # Heading 1
        if line_stripped.startswith('# '):
            heading = doc.add_heading(line_stripped[2:], level=1)
        
        # Heading 2
        elif line_stripped.startswith('## '):
            heading = doc.add_heading(line_stripped[3:], level=2)
        
        # Heading 3
        elif line_stripped.startswith('### '):
            heading = doc.add_heading(line_stripped[4:], level=3)
        
        # Bullet list
        elif line_stripped.startswith('- ') or line_stripped.startswith('* '):
            doc.add_paragraph(line_stripped[2:], style='List Bullet')
        
        # Numbered list
        elif re.match(r'^\d+\.\s', line_stripped):
            text = re.sub(r'^\d+\.\s', '', line_stripped)
            doc.add_paragraph(text, style='List Number')
        
        # Regular paragraph
        else:
            doc.add_paragraph(line_stripped)
    
    doc.save(file_path)
    print(f"Successfully wrote .docx file to: {file_path}")

except Exception as e:
    print(f"Error writing .docx file: {e}", file=sys.stderr)
    sys.exit(1)
PYTHON_EOF
```

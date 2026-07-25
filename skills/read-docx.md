---
description: Read Microsoft Word (.docx) files and extract their text content
args:
  file_path:
    type: string
    description: Absolute path to the .docx file to read
    required: true
---

```bash
python3 << 'PYTHON_EOF'
import sys
from docx import Document

file_path = """{{file_path}}"""

try:
    doc = Document(file_path)
    
    print(f"# Document: {file_path}\n")
    print(f"Total paragraphs: {len(doc.paragraphs)}\n")
    print("=" * 80)
    print()
    
    for i, para in enumerate(doc.paragraphs, 1):
        text = para.text.strip()
        if text:  # Only print non-empty paragraphs
            print(f"{text}")
            print()
    
    # Extract tables if any
    if doc.tables:
        print("\n" + "=" * 80)
        print("# TABLES\n")
        for table_idx, table in enumerate(doc.tables, 1):
            print(f"## Table {table_idx}")
            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells]
                print(" | ".join(cells))
            print()

except Exception as e:
    print(f"Error reading .docx file: {e}", file=sys.stderr)
    sys.exit(1)
PYTHON_EOF
```

---
description: Read Microsoft Excel (.xlsx) files and extract sheet content
args:
  file_path:
    type: string
    description: Absolute path to the .xlsx file to read
    required: true
  sheet_name:
    type: string
    description: Optional sheet name to read (if not provided, reads all sheets)
    required: false
---

```bash
python3 << 'PYTHON_EOF'
import sys
from openpyxl import load_workbook

file_path = """{{file_path}}"""
sheet_name = """{{sheet_name}}""".strip()

try:
    wb = load_workbook(file_path, data_only=True)
    
    print(f"# Workbook: {file_path}\n")
    print(f"Available sheets: {', '.join(wb.sheetnames)}\n")
    print("=" * 80)
    print()
    
    sheets_to_read = [sheet_name] if sheet_name and sheet_name in wb.sheetnames else wb.sheetnames
    
    for sheet_name in sheets_to_read:
        ws = wb[sheet_name]
        print(f"# Sheet: {sheet_name}")
        print(f"Dimensions: {ws.dimensions}")
        print("-" * 40)
        print()
        
        for row in ws.iter_rows(values_only=True):
            # Convert None to empty string and format row
            row_values = [str(cell) if cell is not None else '' for cell in row]
            print(" | ".join(row_values))
        
        print()
        print("=" * 80)
        print()

except Exception as e:
    print(f"Error reading .xlsx file: {e}", file=sys.stderr)
    sys.exit(1)
PYTHON_EOF
```

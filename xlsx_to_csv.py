#!/usr/bin/env python3
"""
Simple XLSX to CSV converter.
Paste the file path when prompted.
"""

import csv
from pathlib import Path
from openpyxl import load_workbook


def convert():
    """Interactive XLSX to CSV converter."""
    print("=" * 50)
    print("XLSX to CSV Converter")
    print("=" * 50)
    
    # Get file path
    xlsx_file = input("\nPaste XLSX file path: ").strip().strip("'\"")
    
    xlsx_path = Path(xlsx_file)
    
    # Validate file
    if not xlsx_path.exists():
        print(f"❌ File not found: {xlsx_file}")
        return
    
    if xlsx_path.suffix.lower() not in ['.xlsx', '.xls']:
        print(f"❌ Not an XLSX file: {xlsx_path.suffix}")
        return
    
    try:
        # Load workbook
        wb = load_workbook(xlsx_path)
        sheets = wb.sheetnames
        
        # Show available sheets
        if len(sheets) > 1:
            print(f"\nFound {len(sheets)} sheets:")
            for i, name in enumerate(sheets, 1):
                print(f"  {i}. {name}")
            
            sheet_choice = input("\nEnter sheet number (default: 1): ").strip() or "1"
            try:
                sheet_idx = int(sheet_choice) - 1
                if sheet_idx < 0 or sheet_idx >= len(sheets):
                    print(f"❌ Invalid choice. Using first sheet.")
                    sheet_idx = 0
            except ValueError:
                sheet_idx = 0
            
            ws = wb[sheets[sheet_idx]]
        else:
            ws = wb.active
        
        # Determine output file
        output_file = input(f"\nOutput CSV file (default: {xlsx_path.stem}.csv): ").strip().strip("'\"") or f"{xlsx_path.stem}.csv"
        output_path = Path(output_file)
        
        # Convert to CSV
        with open(output_path, 'w', newline='', encoding='utf-8') as csvfile:
            csv_writer = csv.writer(csvfile)
            for row in ws.iter_rows(values_only=True):
                csv_writer.writerow(row)
        
        print(f"\n✅ Success!")
        print(f"   Converted: {xlsx_file}")
        print(f"   Saved to:  {output_file}")
        print(f"   Sheet:     {ws.title}")
        print(f"   Rows:      {ws.max_row}")
    
    except Exception as e:
        print(f"❌ Error: {e}")


if __name__ == '__main__':
    convert()

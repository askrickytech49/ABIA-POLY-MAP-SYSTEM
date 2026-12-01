import os
import re

html_path = r"c:\Users\ricky\Downloads\Map\campus-wayfinder.html"
with open(html_path, 'r', encoding='utf-8') as f:
    content = f.read()

style_match = re.search(r'<style>(.*?)</style>', content, re.DOTALL)
script_match = re.search(r'<script>(.*?)</script>', content, re.DOTALL)

if style_match and script_match:
    style_content = style_match.group(1).strip()
    script_content = script_match.group(1).strip()
    
    # Make responsive
    style_content = re.sub(r'(#app\s*\{[^}]*)max-width:\s*640px;', r'\1max-width: 100%;', style_content)
    # The grid or cards might also need max-width adjustment, but max-width on #app is the main restrictor.

    new_html = content[:style_match.start()] + '<link rel="stylesheet" href="style.css">' + content[style_match.end():script_match.start()] + '<script src="script.js"></script>' + content[script_match.end():]

    with open(r"c:\Users\ricky\Downloads\Map\style.css", 'w', encoding='utf-8') as f:
        f.write(style_content)
    with open(r"c:\Users\ricky\Downloads\Map\script.js", 'w', encoding='utf-8') as f:
        f.write(script_content)
    with open(html_path, 'w', encoding='utf-8') as f:
        f.write(new_html)
    print("Files split successfully.")
else:
    print("Could not find style or script tags.")

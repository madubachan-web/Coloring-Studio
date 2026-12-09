#!/usr/bin/env python3
"""Concatenate the modules into the single deliverable ../coloring-studio.html.  Usage: python3 build.py"""
import os
d=os.path.dirname(os.path.abspath(__file__))+'/'
order=['engine.js','detect.js','brushes.js','stage2.js','effects.js','tools.js','illustration.js','color.js','testcore.js','tests4.js','tests5.js','ui.js']
js=''.join(open(d+p).read()+'\n' for p in order)
open(d+'../coloring-studio.html','w').write(open(d+'head5.html').read()+js+'</script></body></html>\n')
print('built ../coloring-studio.html',len(js),'bytes of script')

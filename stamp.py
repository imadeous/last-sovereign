#!/usr/bin/env python3
# Run before every commit: gives each script address a fingerprint, so browsers never mix old and new files.
import re,hashlib,os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
h=lambda b:hashlib.sha256(b).hexdigest()[:8]
s=open('index.html').read()
s=re.sub(r'<script src="(\w+\.js)(?:\?v=\w+)?">',lambda m:'<script src="%s?v=%s">'%(m[1],h(open(m[1],'rb').read())),s)
bare=re.sub(r'(<meta name="build" content=")\w*',r'\1',s)
s=re.sub(r'(<meta name="build" content=")\w*',lambda m:m[1]+h(bare.encode())[:6],s)
open('index.html','w').write(s);print(re.search(r'name="build" content="(\w+)',s)[1])

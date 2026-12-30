---
name: png-optimization
description: "Run the user's PNG optimization pipeline on every PNG image created or changed"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 88ebfb4d-9297-4545-9bfe-05ef8f2b8c11
  modified: 2026-12-30T08:39:17.822Z
---

Optimize every new or changed PNG with this pipeline, in order:

```
pngquant -f --nofs -Q 95 --ext .png "$file"   # or a better quality value
optipng -o7 "$file"
advpng -z -4 "$file"
pngout-static -k0 "$file"
```

**Why:** user asked for it (2026-12-30) when share images came up.
**How to apply:** after writing any PNG (share images, covers, icons), run all four tools, then view the result to check quality. Keep the original under `~/temp/<project>/<topic>/` until checked.

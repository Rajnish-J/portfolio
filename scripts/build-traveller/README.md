# The traveller's model

Bakes `public/journey/traveller/`: the person who walks `/journey`, as a man and as a boy, with his clothes, hair, hat and bones. Run by hand when his looks should change; never part of a deploy.

Everything it reads is MakeHuman's, released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (free for any use, no credit needed):

- the body, its shapes and skeleton: [makehumancommunity/makehuman](https://github.com/makehumancommunity/makehuman) at `a8bc2d54`
- skin, clothes, shoes, hair and hat: the npm package `ara3d-data` (CC0-1.0), which repackages MakeHuman's own. Only MakeHuman's pieces are used, none of the community's.

```bash
git clone https://github.com/makehumancommunity/makehuman.git /tmp/makehuman
npm pack ara3d-data --pack-destination /tmp && tar xzf /tmp/ara3d-data-*.tgz -C /tmp
pip install numpy pillow
python3 build.py /tmp/makehuman /tmp/package/assets ../../public/journey/traveller
```

His age, build and descent are at the top of `build.py` and `shape.py`; his skin's colour is `warm`. Clothes are saved without colour and dyed on the site from `palette.ts`.

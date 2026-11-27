# johnhopedawa.com

My personal portfolio: an interactive 3D site where scrolling moves a camera through a scene made of dots.

**Live:** https://johnhopedawa.com · **Infrastructure showcase:** https://devops.johnhopedawa.com

## Stack

| Layer | Tools |
| --- | --- |
| App | Vite, React, TypeScript |
| 3D and motion | Three.js, React Three Fiber, GSAP, Lenis |
| Serving | nginx (non-root) in a multi-arch Docker image (amd64 + arm64) |
| Delivery | GitHub Actions → Docker Hub → Helm → K3s |
| Edge | Cloudflare → Traefik ingress, www redirects to the root domain (301) |

It runs on my home K3s cluster: two Lenovo m910q mini PCs (amd64) and a Raspberry Pi 4 (arm64), so every image is built for both architectures.

## Run locally

```
cd app
npm install
npm run dev        # http://localhost:5173
```

## Deploy

1. Push to `main`. GitHub Actions builds `johnhopedawa/personal-portfolio-website` for amd64 and arm64, pushes it to Docker Hub, and writes the new `main-<sha>` tag into `helm/portfolio/values.yaml`.
2. Roll it out to the cluster:

```
helm upgrade --install portfolio ./helm/portfolio -n portfolio --create-namespace
```

## Layout

```
app/                 the site (Vite project, Dockerfile, nginx.conf)
helm/portfolio/      Deployment, Service, Ingress, www → root redirect
.github/workflows/   CI: build, push, update the image tag
```

## License

Copyright (c) 2026 John Hope Dawa. All rights reserved. See [LICENSE](LICENSE).

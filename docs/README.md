# ZEVRA Documentation

Welcome to the technical documentation directory for the **ZEVRA AI & Software Development Club** landing page and ecosystem frontend.

## Documentation Index

| Document | Purpose |
|---|---|
| [**Progress & Roadmap**](./PROGRESS_AND_ROADMAP.md) | Full record of completed milestones, component changelog, and pending tasks for future upgradation. |
| [**Architecture & Design System**](./ARCHITECTURE.md) | Technical architecture, Next.js 15 App Router setup, WebGL shader implementations, and CSS styling guidelines. |
| [**Deployment Guide**](./DEPLOYMENT_GUIDE.md) | Step-by-step instructions for deploying to Vercel, Netlify, or Docker, configuring custom domains, and CI/CD. |

---

## Quick Reference

- **Framework**: Next.js 15.1.6 (App Router)
- **UI & Runtime**: React 19, TypeScript 5.7.3
- **Styling**: Pure semantic CSS (`app/globals.css`, modular `.css` companion files) — **Zero Tailwind dependency**
- **Graphics & Visuals**: Custom WebGL 2.0 & Canvas shaders (LaserFlow, Shader Card luminous flames, Rising Lines, NetworkGlobe, HoloMosaic, GradientASCII)
- **Production Build**: `npm run build`
- **Type Checking**: `npm run lint` (`tsc --noEmit`)

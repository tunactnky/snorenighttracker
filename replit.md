# SnoreGuard - Replit Agent Guide

## Overview

SnoreGuard is a sleep tracking mobile application that detects and monitors snoring using the device's microphone. Built with Expo (React Native) for the frontend and Express.js for the backend, it records audio during sleep, analyzes snoring patterns, and presents historical data and insights to users. The app follows a freemium model with onboarding, a paywall, and subscription-based premium features.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend (Expo / React Native)

- **Framework**: Expo SDK 54 with React Native 0.81, using the new architecture (`newArchEnabled: true`)
- **Routing**: `expo-router` v6 with file-based routing and typed routes. The app directory structure defines navigation:
  - `app/index.tsx` — Entry point that redirects based on onboarding/paywall state
  - `app/onboarding.tsx` — First-time user onboarding flow
  - `app/paywall.tsx` — Subscription/paywall screen shown after onboarding
  - `app/(tabs)/` — Main tab navigation with three tabs: Track (index), History, Settings
- **State Management**: React Context (`contexts/AppContext.tsx`) handles all app state including onboarding completion, subscription status, sleep sessions, and sensitivity settings. Data is persisted locally using `@react-native-async-storage/async-storage`.
- **Internationalization (i18n)**: React Context (`contexts/I18nContext.tsx`) manages 7 languages (en, es, zh, ja, ko, fr, de) with JSON translation files in `locales/` directory. Uses nested dot-notation keys (e.g., `t("settings.title")`) with `{{param}}` interpolation. Selected language persisted via AsyncStorage. All user-facing strings use the `t()` function from `useI18n()`. Language picker modal in Settings allows real-time switching.
- **Styling**: Dark theme only (`userInterfaceStyle: "dark"`), with a centralized color palette in `constants/colors.ts`. Uses a navy/dark blue base with teal primary accent (#00D4AA).
- **Animations**: `react-native-reanimated` for smooth animations throughout the UI
- **Fonts**: DM Sans (Regular, Medium, SemiBold, Bold) via `@expo-google-fonts/dm-sans`
- **Audio**: `expo-av` for microphone recording and audio playback to detect snoring events
- **Data Fetching**: `@tanstack/react-query` with a custom API client (`lib/query-client.ts`) configured for the Express backend

### Backend (Express.js)

- **Runtime**: Node.js with TypeScript, compiled via `tsx` for development and `esbuild` for production
- **Server**: Express v5 with CORS configured for Replit domains and localhost
- **Routes**: Defined in `server/routes.ts` — currently minimal with just the HTTP server setup. All routes should be prefixed with `/api`.
- **Storage**: `server/storage.ts` provides a storage interface (`IStorage`) with an in-memory implementation (`MemStorage`). Currently only has user CRUD operations. This is designed to be swappable for a database-backed implementation.
- **Static Serving**: In production, serves the Expo web build from a `dist/` directory. In development, proxies to the Expo Metro bundler.

### Database

- **ORM**: Drizzle ORM configured for PostgreSQL (`drizzle.config.ts`)
- **Schema**: Defined in `shared/schema.ts` — currently has a `users` table with id, username, and password fields. Uses `drizzle-zod` for validation schema generation.
- **Migrations**: Output to `./migrations` directory, pushed with `drizzle-kit push`
- **Note**: The current storage implementation is in-memory (`MemStorage`). The Drizzle schema exists but isn't actively connected to storage yet. When adding database functionality, connect via `DATABASE_URL` environment variable.

### Key Design Patterns

- **Shared Schema**: The `shared/` directory contains schema definitions used by both frontend and backend, ensuring type consistency
- **Path Aliases**: `@/*` maps to project root, `@shared/*` maps to `./shared/*`
- **Responsive Design**: `hooks/useResponsive.ts` provides responsive layout utilities with tablet support (max content width 600px)
- **Error Handling**: Custom `ErrorBoundary` component with a fallback UI that can restart the app
- **App Flow**: Entry → Onboarding → Paywall → Main Tabs (enforced via AppContext state checks)

### Build & Deployment

- **Development**: Two processes needed — `npm run server:dev` for Express backend, `npm run expo:dev` for Expo frontend
- **Production Build**: `npm run expo:static:build` creates a static web build, `npm run server:build` bundles the server, `npm run server:prod` serves everything
- **Database Push**: `npm run db:push` applies Drizzle schema to PostgreSQL

## External Dependencies

- **PostgreSQL**: Required for database (via `DATABASE_URL` env var). Drizzle ORM manages schema and queries.
- **RevenueCat** (`react-native-purchases`): In-app purchase and subscription management for the freemium model
- **Expo Services**: Splash screen, haptics, image picker, location, crypto, linear gradient, blur effects, system UI
- **AsyncStorage**: Local device storage for persisting app state (onboarding, sessions, settings)
- **Google Fonts**: DM Sans font family loaded via `@expo-google-fonts/dm-sans`
- **Replit Environment**: The app is designed to run on Replit, using `REPLIT_DEV_DOMAIN`, `REPLIT_DOMAINS`, and `REPLIT_INTERNAL_APP_DOMAIN` environment variables for URL configuration and CORS
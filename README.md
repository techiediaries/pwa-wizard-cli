# PWA Wizard CLI 🪄

A zero-dependency, interactive command-line tool that instantly converts any HTML file into a fully functional Progressive Web App (PWA).

It automatically scans your directory for HTML files, extracts existing meta tags, generates a `manifest.json`, creates a `sw.js` (Service Worker), and injects the necessary tags into your HTML safely.

## Features

* 🚀 **Zero Dependencies**: Pure Node.js. Extremely fast and lightweight.

* 🤖 **Smart Extraction**: Automatically pulls `<title>`, description, theme color, and language from your existing HTML.

* 🎨 **Auto-Generated Icons**: Automatically generates valid PWA icons using modern placeholder services based on your theme color.

* 🛡️ **Safe Backups**: Creates a `.bak` backup of your HTML file before making any injections.

## Usage

You can run this tool instantly in any directory using `npx`:

```bash
npx pwa-wizard-cli
```


### How it works

1. Navigate to your project folder (where your `index.html` lives).

2. Run the command.

3. Select your target HTML file from the auto-generated list.

4. Confirm or override the extracted PWA properties.

5. Done! Your app is now a PWA.

## Local Installation

If you prefer to install it globally on your machine:

```bash
npm install -g pwa-wizard-cli
pwa-wizard
```

Made by boucode from 10xdev.blog

#!/usr/bin/env node

/**
 * PWA Wizard CLI
 * A zero-dependency tool to generate PWA manifests and Service Workers.
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

// Directories to ignore when scanning for HTML files
const IGNORE_DIRS = ['node_modules', '.git', 'backups', '.next', 'dist', 'build'];

// Setup interactive prompt
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});
const ask = (query) => new Promise(resolve => rl.question(query, resolve));

// Find all HTML files in a directory recursively safely
const findHtmlFiles = (dir, fileList = []) => {
    if (!fs.existsSync(dir)) return fileList;
    
    let files;
    try {
        files = fs.readdirSync(dir);
    } catch (e) {
        return fileList; // Skip if permission denied
    }

    for (const file of files) {
        if (IGNORE_DIRS.includes(file)) continue;

        const filePath = path.join(dir, file);
        let stat;
        try {
            stat = fs.statSync(filePath);
        } catch (e) {
            continue;
        }

        if (stat.isDirectory()) {
            findHtmlFiles(filePath, fileList);
        } else if (file.endsWith('.html')) {
            fileList.push(filePath);
        }
    }
    return fileList;
};

// Helper functions (Zero Dependencies)
const extractTitle = (html) => {
    const match = html.match(/<title[^>]*>(.*?)<\/title>/is);
    return match ? match[1].trim() : '';
};

const extractMeta = (html, name) => {
    const regex1 = new RegExp(`<meta[^>]+name=["']${name}["'][^>]+content=["']([^"']+)["']`, 'is');
    const match1 = html.match(regex1);
    if (match1) return match1[1].trim();

    const regex2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${name}["']`, 'is');
    const match2 = html.match(regex2);
    if (match2) return match2[1].trim();

    return null;
};

const extractLang = (html) => {
    const match = html.match(/<html[^>]+lang=["']([^"']+)["']/i);
    return match ? match[1].trim() : 'en';
};

// Service Worker Templates
const swTemplate = `
const CACHE_NAME = 'pwa-cache-v1';
const urlsToCache = [
    './',
    './index.html',
    './manifest.json'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(urlsToCache))
    );
});

self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => response || fetch(event.request))
    );
});
`;

const swRegistrationScript = `
    <script>
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('./sw.js')
                    .then(reg => console.log('Service Worker registered!'))
                    .catch(err => console.error('Service Worker registration failed: ', err));
            });
        }
    </script>
`;

const run = async () => {
    console.log('\n🪄  Welcome to PWA Wizard CLI!');
    console.log('Scanning current directory for HTML files...\n');

    const cwd = process.cwd();
    const htmlFiles = findHtmlFiles(cwd);

    if (htmlFiles.length === 0) {
        console.error(`❌ No HTML files found in the current directory or subdirectories.`);
        rl.close();
        return;
    }

    htmlFiles.forEach((file, idx) => {
        console.log(`  ${idx + 1}. ${path.relative(cwd, file)}`);
    });

    let selectedIndex = -1;
    while (selectedIndex < 0 || selectedIndex >= htmlFiles.length || isNaN(selectedIndex)) {
        const answer = await ask(`\n👉 Select the HTML file to turn into a PWA (1-${htmlFiles.length}): `);
        selectedIndex = parseInt(answer) - 1;
    }

    const targetHtmlPath = htmlFiles[selectedIndex];
    const targetDir = path.dirname(targetHtmlPath);
    console.log(`\n📄 Selected: ${path.relative(cwd, targetHtmlPath)}`);

    let htmlContent = fs.readFileSync(targetHtmlPath, 'utf-8');
    const originalFileName = path.parse(targetHtmlPath).name;

    // Extract fallbacks
    const extractedTitle = extractTitle(htmlContent) || originalFileName || 'My PWA';
    const extractedDesc = extractMeta(htmlContent, 'description') || `A Progressive Web App.`;
    const extractedColor = extractMeta(htmlContent, 'theme-color') || '#ffffff';
    const extractedLang = extractLang(htmlContent) || 'en';

    console.log('\n✏️  Enter manifest details (Press Enter to keep default):');
    
    const inputTitle = await ask(`Name [${extractedTitle}]: `);
    const title = inputTitle.trim() || extractedTitle;

    const defaultShortName = title.length > 12 ? title.substring(0, 12).trim() : title;
    const inputShortName = await ask(`Short Name [${defaultShortName}]: `);
    const shortName = inputShortName.trim() || defaultShortName;

    const inputDesc = await ask(`Description [${extractedDesc}]: `);
    const description = inputDesc.trim() || extractedDesc;

    const inputColor = await ask(`Theme Color [${extractedColor}]: `);
    const themeColor = inputColor.trim() || extractedColor;

    const inputLang = await ask(`Language [${extractedLang}]: `);
    const lang = inputLang.trim() || extractedLang;

    // Generate Icons
    const bgIconColor = themeColor.replace('#', '') || '000000';
    const rawIconChar = title.trim().charAt(0);
    const iconText = encodeURIComponent(rawIconChar ? rawIconChar.toUpperCase() : 'P');

    const manifest = {
        name: title,
        short_name: shortName,
        description: description,
        start_url: './' + path.basename(targetHtmlPath), 
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: themeColor,
        lang: lang,
        icons: [
            {
                src: `https://placehold.co/192x192/${bgIconColor}/FFFFFF/png?text=${iconText}`,
                sizes: '192x192',
                type: 'image/png',
                purpose: 'any maskable'
            },
            {
                src: `https://placehold.co/512x512/${bgIconColor}/FFFFFF/png?text=${iconText}`,
                sizes: '512x512',
                type: 'image/png',
                purpose: 'any maskable'
            }
        ]
    };

    // --- FILE OPERATIONS ---

    // 1. Backup
    const backupsDir = path.join(cwd, 'backups');
    if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir);
    const backupPath = path.join(backupsDir, `${path.basename(targetHtmlPath)}_${Date.now()}.bak`);
    fs.copyFileSync(targetHtmlPath, backupPath);

    // 2. Inject Manifest & SW
    let updatedHtml = htmlContent;
    if (!updatedHtml.match(/<link[^>]+rel=["']manifest["'][^>]*>/i)) {
        updatedHtml = updatedHtml.replace(/<\/head>/i, '    <link rel="manifest" href="./manifest.json">\n</head>');
    }
    if (!updatedHtml.match(/navigator\.serviceWorker\.register/i)) {
        updatedHtml = updatedHtml.replace(/<\/body>/i, swRegistrationScript + '\n</body>');
    }

    fs.writeFileSync(targetHtmlPath, updatedHtml, 'utf-8');

    // 3. Write Manifest
    fs.writeFileSync(path.join(targetDir, 'manifest.json'), JSON.stringify(manifest, null, 4), 'utf-8');

    // 4. Write SW
    fs.writeFileSync(path.join(targetDir, 'sw.js'), swTemplate.trim(), 'utf-8');

    console.log(`\n🎉 Success!`);
    console.log(`💾 HTML backed up to: ${path.relative(cwd, backupPath)}`);
    console.log(`📝 manifest.json created.`);
    console.log(`⚙️  sw.js created.`);
    console.log(`🔗 Links injected into ${path.basename(targetHtmlPath)}.`);
    
    rl.close();
};

run();
# FURDTK Video Studio 🎬

A premium web-based video creator and animator for the **FURDTK** store. Customize slides, select fresh vegetable and fruit images, preview with synchronized sound effects and background loops, and export directly to `.mp4` video files.

---

## How to Host on GitHub Pages (with your Subdomain)

This is a static HTML5 project, meaning it can be hosted **100% free** on **GitHub Pages** without any backend servers.

### Step 1: Create a GitHub Repository
1. Log in to [GitHub](https://github.com).
2. Create a new repository named `furdtk-video` (set it to **Public**).
3. Do **not** initialize it with a README (this file is already provided).

### Step 2: Push the Code to GitHub
Open your terminal inside this folder (`/Users/hani/.gemini/antigravity/scratch/furdtk-video`) and run:

```bash
# Initialize local git repository
git init

# Add all files (HTML, CSS, JS, and stock images)
git add .

# Create the initial commit
git commit -m "Initial commit: FURDTK Video Studio with Sound Effects and MP4 Exporter"

# Rename branch to main
git branch -M main

# Link to your newly created GitHub repository (replace with your username)
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/furdtk-video.git

# Push the code to GitHub
git push -u origin main
```

### Step 3: Enable GitHub Pages
1. Go to your repository on GitHub.
2. Click **Settings** (⚙️) -> **Pages** (in the left sidebar under Code and automation).
3. Under **Build and deployment**:
   - **Source**: Select `Deploy from a branch`.
   - **Branch**: Select `main` and folders `/ (root)`.
   - Click **Save**.

### Step 4: Configure Your Custom Subdomain
To link your own subdomain (e.g. `video.furdtk.com` or `promo.furdtk.com`):
1. In your domain registrar (GoDaddy, Namecheap, Cloudflare, etc.), add a **CNAME record**:
   - **Name/Host**: `video` (or your chosen subdomain name)
   - **Target/Value**: `YOUR_GITHUB_USERNAME.github.io`
2. Back on the GitHub Pages Settings page:
   - Scroll down to **Custom domain**.
   - Enter your subdomain (e.g. `video.furdtk.com`).
   - Click **Save**. (GitHub will automatically create a `CNAME` file in your repository).
3. Turn on **Enforce HTTPS** (highly recommended for microphone/canvas capture security).

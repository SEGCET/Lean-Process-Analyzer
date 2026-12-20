# Lean Process Analyzer

An AI-powered Lean Manufacturing and Work-Study tool that analyzes process videos into sequential steps, classifies Value-Added / Incidental Waste / Waste (TIMWOODS), provides actionable improvement suggestions, supports click-to-play video segment review, and exports an A4 PDF report.

## How to Run Using Your Own Google Quota

### Option A: Open in Google AI Studio (Recommended for Students)
1. Sign in to **Google AI Studio** with your own Google account.
2. Click **Import from GitHub** and paste this repository's URL.
3. Wait for the app to load—it will run in your own workspace using your own Google API quota.
4. Drag and drop a process video and click **Analyze Video**.

### Option B: Run Locally (Node.js 18+)
1. Clone this repository and install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your own Gemini API key:
   ```bash
   cp .env.example .env
   ```
3. Start the app:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` in your browser.

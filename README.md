# DairyFlow — Daily Milk Delivery Dashboard (React + Google Sheets)

A mobile-friendly React dashboard to record daily milk deliveries to the dairy and analyze monthly totals in Google Sheets.

## Features

1. **Page 1 — New Daily Record**
   - **Date** picker (calendar selection + Today/Yesterday shortcuts)
   - **Litre** input (decimal, e.g. `16.50 L`)
   - **Fat %** input (decimal, e.g. `4.6%`)
   - Instant recent deliveries list & monthly summary cards

2. **Page 2 — Monthly Visuals & Table**
   - **Date Filter** (`From Date` / `To Date` calendar inputs + presets: `All Time`, `This Month`, `Last Month`, `Last 3 Months`, `This Year`)
   - **Monthly Bar Chart** showing total litres delivered per month (with weighted Avg Fat % in tooltip)
   - **Sortable Table View** (`Date`, `Day`, `Litre`, `Fat %`, `Delete`)
   - **TOTAL Footer Row** directly below the table showing total entries, total litres, and weighted average fat %
   - **CSV Export**

3. **Google Sheets (G-Sheet) Storage**
   - Connects directly to your Google Sheet using a free Google Apps Script Web App (`google-apps-script/Code.gs`).
   - Works out-of-the-box in Local Browser Mode until you connect your Google Sheet via **Connect G-Sheet**.

## Local Development

```bash
npm install
npm run dev
```

## Deploy to GitHub Pages (for Mobile & Family Access)

This repository includes `.github/workflows/deploy.yml` to deploy automatically to GitHub Pages (`https://vaibhavkotkar.github.io/Milk/`).

1. **Deploy the Apps Script on your Google Sheet**
   - Open your Google Sheet and go to **Extensions → Apps Script**.
   - Paste `google-apps-script/Code.gs` and save.
   - Click **Deploy → New deployment → Web app** (**Execute as**: `Me`, **Who has access**: `Anyone`).
   - Copy the generated Web App URL (`https://script.google.com/macros/s/.../exec`).

2. **Add the Web App URL to GitHub**
   - Open your GitHub repo **Settings → Secrets and variables → Actions → Variables**.
   - Click **New repository variable**:
     - Name: `VITE_GSHEET_WEBAPP_URL`
     - Value: your `https://script.google.com/macros/s/.../exec` URL

3. **Enable GitHub Pages**
   - Go to **Settings → Pages** in your GitHub repo.
   - Under **Build and deployment → Source**, choose **GitHub Actions**.

4. **Push to `main` (or enable Auto-Push on file changes)**
   - Run the built-in watcher to automatically commit & push whenever any file changes:
     ```powershell
     npm.cmd run auto-push
     ```
     Or double-click `scripts/start-auto-push.bat` to sync existing changes immediately and keep watching.
   - Every push to `main` triggers the workflow and publishes your live dashboard at:
     `https://vaibhavkotkar.github.io/Milk/`
   - Open that URL on any family phone and tap **Add to Home Screen**.

# DairyFlow — Daily Milk Delivery Dashboard (React + Google Sheets)

A clean 2-page React dashboard to record daily milk deliveries to the dairy and analyze monthly totals in Google Sheets.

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
   - Connects directly to any Google Sheet using a free Google Apps Script Web App (`google-apps-script/Code.gs`).
   - Works out-of-the-box in Local Browser Mode with sample data until you connect your Google Sheet via the **Connect G-Sheet** button in the top navbar.

## Setup

```bash
npm install
npm run dev
```

### Connecting Your Google Sheet

1. Create a Google Sheet and open **Extensions → Apps Script**.
2. Copy the code from `google-apps-script/Code.gs` and paste it into the Apps Script editor.
3. Click **Deploy → New deployment → Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
4. Copy the Web App URL.
5. In the dashboard, click **Connect G-Sheet**, paste the URL, and click **Test & Connect G-Sheet** (or add it to `.env` as `VITE_GSHEET_WEBAPP_URL`).


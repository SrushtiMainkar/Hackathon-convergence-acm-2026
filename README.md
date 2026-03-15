# Analyst's Terminal

A living, breathing market terminal built with React — a reactive dashboard where numbers pulse, panels shift, and the system occasionally whispers that something unusual is happening.

## Setup

Uses Alpha Vantage API for real-time stock prices. Your API key is already set in `src/pages/Dashboard.jsx` (free tier: 5 calls/minute, 500/day).

## Running

```sh
npm install
npm run dev
```

Then open: http://localhost:5173

## Features

- **Real-time stock prices** fetched from Alpha Vantage API (AAPL, MSFT, etc.)
- **Mini sparklines** showing price history for each stock
- **Continuous stream** of simulated market data (signal heatmap, order book churn, radar).
- **Multi-page app** with Dashboard, Alerts, Settings, About
- **Draggable panels** that behave like independent instruments.
- **Whisper alerts** that pop up when unusual behavior is detected.
- **Event stream** showing a running log of observations.
- **Alluring UI** with gradients, glows, and smooth animations.

## Pages

- **Dashboard**: Main terminal with live panels
- **Alerts**: Manage notifications
- **Settings**: Configure preferences
- **About**: App information

## Extending

- Add new panels by creating components in `src/components/`
- Add new pages in `src/pages/` and routes in `App.jsx`
- Replace simulated data with more real feeds.

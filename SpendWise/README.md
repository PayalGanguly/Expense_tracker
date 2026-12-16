# SpendWise

SpendWise is a responsive, multi-page personal finance tracker built with HTML, CSS, and vanilla JavaScript. It uses browser LocalStorage for data persistence and Chart.js for charts.

## Run locally

No build step or package installation is required. Open [`index.html`](./index.html) in a browser, or serve the project folder with a static web server.

## Features

- **Dashboard:** monthly income and expense summaries, available balance, savings goals, recent activity, budgets, and charts.
- **Transactions:** create, edit, delete, search, filter, and sort income and expense records.
- **Budgets:** create monthly category budgets, track spending, and identify warning or exceeded limits. Duplicate category/month budgets are prevented.
- **Analytics:** review income, expenses, savings, spending categories, monthly trends, and date-range reports based on saved transactions.
- **Savings goals:** create and edit goals, update saved amounts, and track active and completed goals.
- **Local profile and settings:** create a profile with a name and email, choose INR/USD/EUR/GBP, switch themes, export transaction CSV or application JSON, and reset stored data.

## Project structure

```text
SpendWise/
|-- index.html
|-- transactions.html
|-- add-transaction.html
|-- budgets.html
|-- analytics.html
|-- goals.html
|-- settings.html
|-- README.md
|-- css/
|   `-- style.css
`-- js/
    |-- app.js
    |-- storage.js
    |-- dashboard.js
    |-- transactions.js
    |-- budgets.js
    |-- analytics.js
    |-- goals.js
    `-- settings.js
```

Each HTML file contains its page layout and loads the shared stylesheet and common JavaScript. `storage.js` provides the shared data model and calculations; each page-specific JavaScript file handles that page's interactions.

## Data and privacy

Transactions, budgets, goals, and settings (including the local profile name and email) are stored in this browser under the `spendwise_v1` LocalStorage key. Data remains after refreshing the page, but it is not uploaded or synchronized. Each browser profile and device has its own data. Clearing browser storage or using **Reset all data** permanently removes it.

The name-and-email profile is for personalization only. There is no password, email verification, or secure sign-in. Anyone with access to the same browser profile can access its SpendWise data. Do not use this as a secure multi-user account system or on a shared device.

SpendWise starts with empty records; it does not add demo transactions automatically. Use **Export application data as JSON** to save a backup.

## Publish with GitHub Pages

1. Push the contents of this project folder to a GitHub repository.
2. In the repository, open **Settings > Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Choose the branch containing the project and the folder containing `index.html` (usually `/ (root)`), then save.
5. Open the published Pages URL and share it with users.

GitHub Pages hosts the static website; it does not provide shared accounts or server-side data storage. Each visitor's finance data stays in their own browser.

## External resources

The interface loads Google Fonts and Chart.js from CDNs. An internet connection is needed for those resources; the rest of the app is static.
